#!/usr/bin/env bash
# Orquestrador do piloto no runner do GitHub Actions (credenciais AWS temporarias via OIDC).
# Uso: gha.sh inventory|provision|test|bedrock|teardown|watchdog
# Entradas (ambiente): RUN_ID, AWS_REGION, TTL_HOURS, VPC_CIDR, ACM_CERT_ARN, GIT_SHA, OUT (pasta de evidencias)
# Toda operacao confere o estado existente antes de agir (repetir e seguro) e grava $OUT/<op>.json.
set -euo pipefail

OP="${1:?operacao}"
RUN_ID="${RUN_ID:-}"
REGION="${AWS_REGION:?}"
OUT="${OUT:-$PWD/evid}"; mkdir -p "$OUT"
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
CFN="$RAIZ/infra/cloudformation"
STACK="jairos-pilot-${RUN_ID}"
EDGE="${STACK}-edge"
BOOT="${BOOTSTRAP_STACK:-jairos-pilot-bootstrap}"

log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >&2; }
need_run() { [[ "$RUN_ID" =~ ^[a-z0-9]{2,10}$ ]] || { echo "RUN_ID invalido" >&2; exit 2; }; }
out_boot() { aws cloudformation describe-stacks --stack-name "$BOOT" --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text; }
out_stack() { aws cloudformation describe-stacks --stack-name "$1" --query "Stacks[0].Outputs[?OutputKey=='$2'].OutputValue" --output text 2>/dev/null || true; }
status_stack() { aws cloudformation describe-stacks --stack-name "$1" --query 'Stacks[0].StackStatus' --output text 2>/dev/null || echo NAO_EXISTE; }

build() {  # build <fase> [VAR=valor...]  -> executa no CodeBuild DENTRO da VPC e espera
  local fase="$1"; shift
  local proj="${STACK}-executor"
  python3 -c 'import json,sys;print(json.dumps([{"name":k,"value":v,"type":"PLAINTEXT"} for k,v in (a.split("=",1) for a in sys.argv[1:])]))' \
    "PHASE=$fase" "GIT_SHA=${GIT_SHA:?}" "$@" > "$OUT/.env-$fase.json"
  local id; id="$(aws codebuild start-build --project-name "$proj" --environment-variables-override "file://$OUT/.env-$fase.json" --query build.id --output text)"
  rm -f "$OUT/.env-$fase.json"
  log "CodeBuild $fase: $id"
  local st=IN_PROGRESS
  while [ "$st" = IN_PROGRESS ]; do sleep 20; st="$(aws codebuild batch-get-builds --ids "$id" --query 'builds[0].buildStatus' --output text)"; done
  log "CodeBuild $fase terminou: $st"
  local bucket; bucket="$(out_boot EvidenceBucket)"
  local chave; chave="$(aws s3api list-objects-v2 --bucket "$bucket" --prefix "runs/$RUN_ID/$fase" \
                  --query 'sort_by(Contents,&LastModified)[-1].Key' --output text 2>/dev/null || true)"
  [ -n "$chave" ] && [ "$chave" != None ] && aws s3 cp --only-show-errors "s3://$bucket/$chave" "$OUT/$fase.json" || true
  echo "{\"build\":\"$id\",\"status\":\"$st\",\"evidencia\":\"s3://$bucket/$chave\"}" > "$OUT/$fase.build.json"
  [ "$st" = SUCCEEDED ]
}

tcp_fecha() {  # tcp_fecha host porta -> "fechado" se NAO conecta em 6 s (prova de nao exposicao)
  if timeout 6 bash -c "exec 3<>/dev/tcp/$1/$2" 2>/dev/null; then echo aberto; else echo fechado; fi
}

# --------------------------------------------------------------------------------------------
op_inventory() {
  aws sts get-caller-identity > "$OUT/sts.json"
  aws cloudformation describe-stacks --stack-name "$BOOT" --query 'Stacks[0].{status:StackStatus,outputs:Outputs}' > "$OUT/bootstrap.json"
  aws ec2 describe-vpcs --query 'Vpcs[].{id:VpcId,cidr:CidrBlock,cidrs:CidrBlockAssociationSet[].CidrBlock}' > "$OUT/vpcs.json"
  aws eks describe-cluster-versions --version-status STANDARD_SUPPORT --query 'clusterVersions[].{v:clusterVersion,fim:endOfStandardSupportDate}' > "$OUT/eks_versions.json" 2>/dev/null || echo '[]' > "$OUT/eks_versions.json"
  aws bedrock get-foundation-model --model-identifier amazon.nova-micro-v1:0 --query 'modelDetails.{id:modelId,status:modelLifecycle.status,inferencia:inferenceTypesSupported}' > "$OUT/bedrock.json" 2>/dev/null || echo '{"erro":"modelo indisponivel ou sem permissao nesta regiao"}' > "$OUT/bedrock.json"
  aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE CREATE_IN_PROGRESS DELETE_IN_PROGRESS DELETE_FAILED ROLLBACK_COMPLETE \
    --query "StackSummaries[?starts_with(StackName,'jairos-pilot-')].{n:StackName,s:StackStatus,t:CreationTime}" > "$OUT/stacks.json"
  aws resourcegroupstaggingapi get-resources --tag-filters Key=jairos:pilot,Values=aws-homolog --query 'ResourceTagMappingList[].ResourceARN' > "$OUT/tagged.json" 2>/dev/null || echo '[]' > "$OUT/tagged.json"
  aws ssm get-parameter --name /jairos-pilot/reaper/last-run --query Parameter.Value --output text > "$OUT/reaper.txt" 2>/dev/null || echo '' > "$OUT/reaper.txt"
  VPC_CIDR="${VPC_CIDR:-10.231.0.0/16}" python3 - "$OUT" <<'PY'
import ipaddress, json, os, sys, datetime as D
d = sys.argv[1]; L = lambda n: json.load(open(os.path.join(d, n)))
alvo = ipaddress.ip_network(os.environ["VPC_CIDR"])
conflitos = []
for v in L("vpcs.json"):
    for c in set([v["cidr"]] + (v.get("cidrs") or [])):
        if ipaddress.ip_network(c).overlaps(alvo): conflitos.append({"vpc": v["id"], "cidr": c})
versoes = L("eks_versions.json")
reaper = open(os.path.join(d, "reaper.txt")).read().strip()
try: rj = json.loads(reaper); idade = (D.datetime.now(D.timezone.utc) - D.datetime.fromisoformat(rj["t"])).total_seconds() / 60
except Exception: rj, idade = None, None
b = L("bootstrap.json")
r = {"fase": "inventory-externo", "identidade": L("sts.json"), "bootstrap": b, "vpc_alvo": str(alvo),
     "conflitos_cidr_na_conta": conflitos, "eks_suporte_padrao": versoes, "bedrock_modelo": L("bedrock.json"),
     "stacks_piloto": L("stacks.json"), "recursos_marcados": L("tagged.json"), "reaper_ultima_execucao": rj,
     "reaper_minutos_desde": idade}
r["eks_versao_escolhida"] = max((v["v"] for v in versoes), key=lambda s: tuple(map(int, s.split("."))), default=None)
r["criterios"] = {
  "identidade_aws_temporaria": ":assumed-role/jairos-pilot-gha-" in r["identidade"]["Arn"],
  "bootstrap_ok": b.get("status") in ("CREATE_COMPLETE", "UPDATE_COMPLETE"),
  "sem_conflito_cidr": not conflitos,
  "eks_versao_padrao_disponivel": r["eks_versao_escolhida"] is not None,
  "reaper_ativo": idade is not None and idade < 40,
}
r["ok"] = all(r["criterios"].values())
json.dump(r, open(os.path.join(d, "inventory.json"), "w"), ensure_ascii=False, indent=2)
print(json.dumps(r["criterios"]))
PY
}

# --------------------------------------------------------------------------------------------
op_provision() {
  need_run
  op_inventory || true
  local versao; versao="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["eks_versao_escolhida"] or "")' "$OUT/inventory.json")"
  [ -n "$versao" ] || { log "sem versao EKS em suporte padrao"; exit 1; }
  python3 -c 'import json,sys;r=json.load(open(sys.argv[1]));sys.exit(0 if r["criterios"]["sem_conflito_cidr"] and r["criterios"]["reaper_ativo"] and r["criterios"]["bootstrap_ok"] else 1)' "$OUT/inventory.json" \
    || { log "pre-condicoes falharam (CIDR, reaper ou bootstrap) - nada criado"; exit 1; }
  local cfn_role; cfn_role="$(out_boot CfnExecutionRoleArn)"
  local st; st="$(status_stack "$STACK")"
  if [ "$st" = NAO_EXISTE ]; then
    local expira; expira="$(date -u -d "+${TTL_HOURS:-4} hours" +%Y-%m-%dT%H:%M:%SZ)"
    local pl=""; [ -z "${ACM_CERT_ARN:-}" ] && pl="$(aws ec2 describe-managed-prefix-lists --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing --query 'PrefixLists[0].PrefixListId' --output text)"
    log "criando $STACK (EKS $versao, expira $expira)"
    aws cloudformation create-stack --stack-name "$STACK" --template-body "file://$CFN/10-pilot.yaml" \
      --role-arn "$cfn_role" --capabilities CAPABILITY_NAMED_IAM --on-failure DELETE \
      --tags Key=jairos:pilot,Value=aws-homolog Key=jairos:run-id,Value="$RUN_ID" Key=jairos:expires-at,Value="$expira" \
      --parameters ParameterKey=RunId,ParameterValue="$RUN_ID" ParameterKey=KubernetesVersion,ParameterValue="$versao" \
        ParameterKey=VpcCidr,ParameterValue="${VPC_CIDR:-10.231.0.0/16}" \
        ParameterKey=CloudFrontOriginPrefixListId,ParameterValue="$pl" \
        ParameterKey=AlbPublicHttps,ParameterValue="$([ -n "${ACM_CERT_ARN:-}" ] && echo true || echo false)" \
        ParameterKey=BedrockEnabled,ParameterValue=false >/dev/null
  else
    log "$STACK ja existe ($st) - reutilizando, sem recriar"
  fi
  aws cloudformation wait stack-create-complete --stack-name "$STACK" || { status_stack "$STACK"; exit 1; }

  build inventory || { log "inventario dentro da VPC falhou"; exit 1; }
  local segredo; segredo="$(openssl rand -hex 16)"
  build deploy-app "ORIGIN_SECRET=$segredo" "ACM_CERT_ARN=${ACM_CERT_ARN:-}" || { log "deploy-app falhou"; exit 1; }
  local alb; alb="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["alb_dns"])' "$OUT/deploy-app.json")"

  local url=""
  if [ -z "${ACM_CERT_ARN:-}" ]; then
    if [ "$(status_stack "$EDGE")" = NAO_EXISTE ]; then
      aws cloudformation create-stack --stack-name "$EDGE" --template-body "file://$CFN/20-edge.yaml" --role-arn "$cfn_role" \
        --tags Key=jairos:pilot,Value=aws-homolog Key=jairos:run-id,Value="$RUN_ID" \
               Key=jairos:expires-at,Value="$(aws cloudformation describe-stacks --stack-name "$STACK" --query "Stacks[0].Tags[?Key=='jairos:expires-at'].Value" --output text)" \
        --parameters ParameterKey=RunId,ParameterValue="$RUN_ID" ParameterKey=AlbDnsName,ParameterValue="$alb" ParameterKey=OriginSecret,ParameterValue="$segredo" >/dev/null
    else
      log "$EDGE ja existe: atualizando segredo de origem para o novo deploy"
      aws cloudformation update-stack --stack-name "$EDGE" --use-previous-template --role-arn "$cfn_role" \
        --parameters ParameterKey=RunId,UsePreviousValue=true ParameterKey=AlbDnsName,ParameterValue="$alb" ParameterKey=OriginSecret,ParameterValue="$segredo" >/dev/null 2>&1 || true
      aws cloudformation wait stack-update-complete --stack-name "$EDGE" || true
    fi
    aws cloudformation wait stack-create-complete --stack-name "$EDGE" 2>/dev/null || true
    url="$(out_stack "$EDGE" PublicUrl)"
  fi
  # Prova externa: HTTPS valido funciona; ALB direto, RDS e API do EKS NAO respondem da internet.
  local db_host eks_host; db_host="$(out_stack "$STACK" DbEndpoint)"; eks_host="$(out_stack "$STACK" ClusterEndpoint)"; eks_host="${eks_host#https://}"
  local resumo='null'
  for _ in $(seq 1 30); do resumo="$(curl -fsS --max-time 15 "$url/v1/aulas/resumo" 2>/dev/null)" && break; resumo='null'; sleep 20; done
  echo "$resumo" > "$OUT/https_resumo.json"
  local cert; cert="$(echo | openssl s_client -connect "${url#https://}:443" -servername "${url#https://}" -verify_return_error 2>/dev/null | openssl x509 -noout -subject -issuer -enddate 2>/dev/null | tr '\n' ';')"
  URL="$url" CERT="$cert" ALB_DIRETO="$(tcp_fecha "$alb" 80)" DB_EXT="$(tcp_fecha "$db_host" 5432)" EKS_EXT="$(tcp_fecha "$eks_host" 443)" \
  DB_IP="$(getent hosts "$db_host" | awk '{print $1;exit}')" EKS_IP="$(getent hosts "$eks_host" | awk '{print $1;exit}')" \
  STACK="$STACK" python3 - "$OUT" <<'PY'
import json, os, sys
d = sys.argv[1]; E = os.environ
L = lambda n: json.load(open(os.path.join(d, n))) if os.path.exists(os.path.join(d, n)) else None
res = L("https_resumo.json")
dep = L("deploy-app.json") or {}
inv = L("inventory.json") or {}
r = {"fase": "provision", "stack": E["STACK"], "url_https": E["URL"] or None, "certificado": E["CERT"],
     "resumo_via_https": res, "alb_direto_porta80_da_internet": E["ALB_DIRETO"],
     "rds_5432_da_internet": E["DB_EXT"], "rds_ip_publico_resolvido": E["DB_IP"],
     "eks_api_443_da_internet": E["EKS_EXT"], "eks_ip_resolvido": E["EKS_IP"],
     "inventario_vpc": L("inventory.build.json"), "deploy": dep, "inventario_externo": inv.get("criterios")}
r["criterios"] = {
  "https_valido_responde": bool(res) and res.get("numeros_preservados") is True and bool(E["CERT"]),
  "alb_nao_acessivel_direto": E["ALB_DIRETO"] == "fechado",
  "rds_nao_exposto": E["DB_EXT"] == "fechado",
  "api_k8s_nao_exposta": E["EKS_EXT"] == "fechado",
  "deploy_ok": dep.get("ok") is True,
}
r["ok"] = all(r["criterios"].values())
json.dump(r, open(os.path.join(d, "provision.json"), "w"), ensure_ascii=False, indent=2)
print(json.dumps(r["criterios"]))
sys.exit(0 if r["ok"] else 1)
PY
}

op_test() {
  need_run
  local url; url="$(out_stack "$EDGE" PublicUrl)"
  build tests "PUBLIC_URL=$url" "BEDROCK_ENABLED=false"
  cp "$OUT/tests.json" "$OUT/test.json" 2>/dev/null || true
}

op_bedrock() {  # UMA janela paga e isolada: liga permissao -> chama -> desliga
  need_run
  local cfn_role; cfn_role="$(out_boot CfnExecutionRoleArn)"
  local params="ParameterKey=RunId,UsePreviousValue=true ParameterKey=KubernetesVersion,UsePreviousValue=true ParameterKey=VpcCidr,UsePreviousValue=true ParameterKey=CloudFrontOriginPrefixListId,UsePreviousValue=true ParameterKey=AlbPublicHttps,UsePreviousValue=true"
  liga() {  # shellcheck disable=SC2086
    aws cloudformation update-stack --stack-name "$STACK" --use-previous-template --role-arn "$cfn_role" --capabilities CAPABILITY_NAMED_IAM \
      --parameters $params ParameterKey=BedrockEnabled,ParameterValue="$1" >/dev/null 2>&1 || true
    aws cloudformation wait stack-update-complete --stack-name "$STACK" || true
  }
  liga true
  local rc=0
  build deploy-app "BEDROCK_ENABLED=true" "ORIGIN_SECRET=${ORIGIN_SECRET:-}" || rc=1
  [ $rc = 0 ] && { build bedrock || rc=1; }
  liga false                                   # permissao removida mesmo se falhou
  build deploy-app "BEDROCK_ENABLED=false" "ORIGIN_SECRET=${ORIGIN_SECRET:-}" || true
  return $rc
}

# --------------------------------------------------------------------------------------------
op_teardown() {
  need_run
  if [ "$(status_stack "$STACK")" != NAO_EXISTE ] && aws codebuild batch-get-projects --names "${STACK}-executor" --query 'projects[0].name' --output text 2>/dev/null | grep -q executor; then
    build teardown-k8s || log "teardown-k8s falhou; o reaper limpa o ALB por etiqueta"
  fi
  local fn; fn="$(out_boot ReaperFunction)"
  for i in $(seq 1 75); do
    local a b; a="$(status_stack "$EDGE")"; b="$(status_stack "$STACK")"
    log "tentativa $i: $EDGE=$a $STACK=$b"
    [ "$a" = NAO_EXISTE ] && [ "$b" = NAO_EXISTE ] && break
    aws lambda invoke --function-name "$fn" --cli-binary-format raw-in-base64-out \
      --payload "{\"forcar_run_id\":\"$RUN_ID\"}" "$OUT/reaper-$i.json" >/dev/null 2>&1 || true
    sleep 60
  done
  # Verificacao independente de residuos (por etiqueta e por nome)
  aws resourcegroupstaggingapi get-resources --tag-filters Key=jairos:run-id,Values="$RUN_ID" --query 'ResourceTagMappingList[].ResourceARN' > "$OUT/tag_restantes.json" 2>/dev/null || echo '[]' > "$OUT/tag_restantes.json"
  aws ec2 describe-nat-gateways --filter Name=tag:jairos:run-id,Values="$RUN_ID" Name=state,Values=pending,available,deleting --query 'NatGateways[].NatGatewayId' > "$OUT/nat.json"
  aws ec2 describe-addresses --filters Name=tag:jairos:run-id,Values="$RUN_ID" --query 'Addresses[].PublicIp' > "$OUT/eips.json"
  aws ec2 describe-volumes --filters Name=tag:jairos:run-id,Values="$RUN_ID" --query 'Volumes[].VolumeId' > "$OUT/volumes.json"
  aws rds describe-db-instances --query "DBInstances[?DBInstanceIdentifier=='$STACK'].DBInstanceIdentifier" > "$OUT/rds.json"
  aws rds describe-db-snapshots --query "DBSnapshots[?starts_with(DBInstanceIdentifier,'$STACK')].DBSnapshotIdentifier" > "$OUT/snapshots.json"
  aws logs describe-log-groups --log-group-name-prefix "/aws/eks/$STACK" --query 'logGroups[].logGroupName' > "$OUT/logs_eks.json"
  aws logs describe-log-groups --log-group-name-prefix "/jairos-pilot/$RUN_ID" --query 'logGroups[].logGroupName' > "$OUT/logs_exec.json"
  aws elbv2 describe-load-balancers --query 'LoadBalancers[].LoadBalancerArn' > "$OUT/albs_all.json"
  aws ecr describe-images --repository-name jairos-pilot --query 'imageDetails[].{tags:imageTags,digest:imageDigest,bytes:imageSizeInBytes}' > "$OUT/ecr.json" 2>/dev/null || echo '[]' > "$OUT/ecr.json"
  STACK="$STACK" EDGE="$EDGE" ST1="$(status_stack "$STACK")" ST2="$(status_stack "$EDGE")" python3 - "$OUT" <<'PY'
import json, os, sys
d = sys.argv[1]; E = os.environ; L = lambda n: json.load(open(os.path.join(d, n)))
rest = {k: L(f + ".json") for k, f in [("etiquetados","tag_restantes"),("nat","nat"),("ips_publicos","eips"),("volumes","volumes"),
        ("rds","rds"),("snapshots","snapshots"),("logs_eks","logs_eks"),("logs_executor","logs_exec")]}
r = {"fase": "teardown", "stacks_restantes": [s for s, st in ((E["STACK"], E["ST1"]), (E["EDGE"], E["ST2"])) if st != "NAO_EXISTE"],
     "recursos_restantes": {k: v for k, v in rest.items() if v},
     "retidos_por_projeto": {"ecr_imagens": L("ecr.json"), "s3_evidencias": "bucket jairos-pilot-evidence-* (expira em 90 dias)",
                             "logs_reaper": "/jairos-pilot/reaper (14 dias)", "stack_bootstrap": "mantida (custo ~0)"}}
r["criterios"] = {"stacks_apagadas": not r["stacks_restantes"], "sem_recursos_cobraveis": not r["recursos_restantes"]}
r["ok"] = all(r["criterios"].values())
json.dump(r, open(os.path.join(d, "teardown.json"), "w"), ensure_ascii=False, indent=2)
print(json.dumps(r["criterios"]))
sys.exit(0 if r["ok"] else 1)
PY
}

op_watchdog() {  # vigia agendado: o reaper esta vivo? ha stack vencida? (aciona o reaper se preciso)
  aws ssm get-parameter --name /jairos-pilot/reaper/last-run --query Parameter.Value --output text > "$OUT/reaper.txt" 2>/dev/null || echo '' > "$OUT/reaper.txt"
  aws cloudformation describe-stacks --query "Stacks[?starts_with(StackName,'jairos-pilot-') && StackName!='$BOOT'].{n:StackName,s:StackStatus,tags:Tags}" > "$OUT/stacks.json"
  python3 - "$OUT" <<'PY'
import json, os, sys, datetime as D
d = sys.argv[1]; now = D.datetime.now(D.timezone.utc)
try: rj = json.loads(open(os.path.join(d, "reaper.txt")).read()); idade = (now - D.datetime.fromisoformat(rj["t"])).total_seconds() / 60
except Exception: rj, idade = None, None
venc = []
for s in json.load(open(os.path.join(d, "stacks.json"))):
    t = {x["Key"]: x["Value"] for x in (s.get("tags") or [])}
    try:
        if now > D.datetime.fromisoformat(t["jairos:expires-at"].replace("Z", "+00:00")) + D.timedelta(minutes=30): venc.append(s["n"])
    except Exception: venc.append(s["n"])
r = {"stacks": [s["n"] for s in json.load(open(os.path.join(d, "stacks.json")))], "vencidas": venc,
     "reaper_minutos_desde": idade, "reaper_atrasado": idade is None or idade > 40}
json.dump(r, open(os.path.join(d, "watchdog.json"), "w"), indent=2); print(json.dumps(r))
PY
}

case "$OP" in
  inventory) op_inventory ;;
  provision) op_provision ;;
  test) op_test ;;
  bedrock) op_bedrock ;;
  teardown) op_teardown ;;
  watchdog) op_watchdog ;;
  *) echo "operacao desconhecida: $OP" >&2; exit 2 ;;
esac
