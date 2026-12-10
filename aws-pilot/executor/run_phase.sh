#!/usr/bin/env bash
# Executor do IROS DENTRO da VPC do piloto (projeto CodeBuild jairos-pilot-<run>-executor).
# Fases: inventory | deploy-app | tests | teardown-k8s
# Cada fase: confere o estado existente antes de agir (repeticao segura), grava evidencia
# JSON em s3://$EVIDENCE_BUCKET/runs/$RUN_ID/ e imprime "EVIDENCIA <arquivo>" no log.
set -euo pipefail

PHASE="${1:?fase}"
: "${RUN_ID:?}" "${STACK_NAME:?}" "${CLUSTER_NAME:?}" "${EVIDENCE_BUCKET:?}"
REGION="${AWS_REGION:-${AWS_DEFAULT_REGION:?}}"
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
TRAB="$(mktemp -d)"
EVID="$TRAB/evid"; mkdir -p "$EVID" "$TRAB/bin"
export PATH="$TRAB/bin:$PATH"
BUILD="${CODEBUILD_BUILD_ID:-local}"
NS=jairos-pilot
RDS_CA="$RAIZ/app/certs/rds-global-bundle.pem"

KUBECTL_MINOR="${KUBECTL_MINOR:-}"
HELM_VERSION="${HELM_VERSION:-v3.19.0}"
LBC_CHART_VERSION="${LBC_CHART_VERSION:-1.13.4}"   # = controlador v2.13.4 (politica IAM do 10-pilot.yaml)

log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*" >&2; }
saida() { aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
  --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text; }
tag_stack() { aws cloudformation describe-stacks --stack-name "$STACK_NAME" \
  --query "Stacks[0].Tags[?Key=='$1'].Value" --output text; }
publicar() {  # publicar <nome> <arquivo-json>
  local destino="s3://$EVIDENCE_BUCKET/runs/$RUN_ID/$1-$(date -u +%Y%m%dT%H%M%SZ).json"
  aws s3 cp --only-show-errors "$2" "$destino"
  echo "EVIDENCIA $destino"
  echo "EVIDENCIA_JSON $(python3 -c 'import json,sys;print(json.dumps(json.load(open(sys.argv[1]))))' "$2")"
}

baixar_verificado() {  # url sha256-url destino
  curl -fsSL --retry 4 -o "$3" "$1"
  local esperado; esperado="$(curl -fsSL --retry 4 "$2" | awk '{print $1}')"
  echo "$esperado  $3" | sha256sum -c - >/dev/null
}

ferramentas() {
  if [ -z "$KUBECTL_MINOR" ]; then
    KUBECTL_MINOR="$(aws eks describe-cluster --name "$CLUSTER_NAME" --query cluster.version --output text)"
  fi
  local v; v="$(curl -fsSL --retry 4 "https://dl.k8s.io/release/stable-${KUBECTL_MINOR}.txt")"
  baixar_verificado "https://dl.k8s.io/release/$v/bin/linux/amd64/kubectl" \
    "https://dl.k8s.io/release/$v/bin/linux/amd64/kubectl.sha256" "$TRAB/bin/kubectl"
  chmod +x "$TRAB/bin/kubectl"
  baixar_verificado "https://get.helm.sh/helm-$HELM_VERSION-linux-amd64.tar.gz" \
    "https://get.helm.sh/helm-$HELM_VERSION-linux-amd64.tar.gz.sha256sum" "$TRAB/helm.tgz"
  tar -xzf "$TRAB/helm.tgz" -C "$TRAB" linux-amd64/helm && mv "$TRAB/linux-amd64/helm" "$TRAB/bin/helm"
  command -v psql >/dev/null || dnf install -y -q postgresql16 >/dev/null
  aws eks update-kubeconfig --name "$CLUSTER_NAME" --region "$REGION" --kubeconfig "$TRAB/kubeconfig" >/dev/null
  export KUBECONFIG="$TRAB/kubeconfig"
  log "ferramentas: kubectl $v, helm $HELM_VERSION, $(psql --version)"
}

admin_psql() {  # executa SQL como usuario ADMIN (segredo gerenciado pelo RDS) com TLS verify-full
  local seg host; seg="$(aws secretsmanager get-secret-value --secret-id "$DB_SECRET_ARN" --query SecretString --output text)"
  host="$(saida DbEndpoint)"
  PGPASSWORD="$(python3 -c 'import json,sys;print(json.loads(sys.argv[1])["password"])' "$seg")" \
  PGUSER="$(python3 -c 'import json,sys;print(json.loads(sys.argv[1])["username"])' "$seg")" \
    psql "host=$host port=5432 dbname=jairos_pilot sslmode=verify-full sslrootcert=$RDS_CA connect_timeout=10" \
    -v ON_ERROR_STOP=1 -X -q "$@"
}

no_pod() {  # GET dentro de um pod da aplicacao (rede do cluster)
  kubectl -n "$NS" exec deploy/jairos-pilot -c app -- python -c \
    'import sys,urllib.request;print(urllib.request.urlopen(sys.argv[1],timeout=30).read().decode())' \
    "http://127.0.0.1:8080$1"
}

albs_do_cluster() {
  local arns; arns="$(aws elbv2 describe-load-balancers --query 'LoadBalancers[].LoadBalancerArn' --output text)"
  [ -z "$arns" ] && return 0
  for a in $arns; do
    aws elbv2 describe-tags --resource-arns "$a" \
      --query "TagDescriptions[?Tags[?Key=='elbv2.k8s.aws/cluster' && Value=='$CLUSTER_NAME']].ResourceArn" --output text
  done | grep -v '^$' || true
}

# ------------------------------------------------------------------------------------------
fase_inventory() {
  ferramentas
  local ep host_ep ip_ep vpc cidr db_host ip_db
  ep="$(aws eks describe-cluster --name "$CLUSTER_NAME" --query cluster.endpoint --output text)"
  host_ep="${ep#https://}"
  ip_ep="$(getent hosts "$host_ep" | awk '{print $1; exit}')"
  db_host="$(saida DbEndpoint)"; ip_db="$(getent hosts "$db_host" | awk '{print $1; exit}')"
  cidr="$(saida VpcCidr)"
  local readyz; readyz="$(kubectl get --raw /readyz 2>&1 || true)"
  local tls_db; tls_db="$(admin_psql -t -A -c "SELECT ssl||','||version FROM pg_stat_ssl WHERE pid=pg_backend_pid()" 2>&1 || true)"
  aws eks describe-cluster --name "$CLUSTER_NAME" --query 'cluster.{versao:version,publico:resourcesVpcConfig.endpointPublicAccess,privado:resourcesVpcConfig.endpointPrivateAccess,autenticacao:accessConfig.authenticationMode,suporte:upgradePolicy.supportType}' > "$TRAB/eks.json"
  aws sts get-caller-identity --output json > "$TRAB/sts.json"
  aws ec2 describe-route-tables --route-table-ids "$(saida IsolatedRouteTable)" \
    --query 'RouteTables[0].Routes[].DestinationCidrBlock' --output json > "$TRAB/rotas.json"
  aws rds describe-db-instances --db-instance-identifier "jairos-pilot-$RUN_ID" --query 'DBInstances[0].{publico:PubliclyAccessible,criptografado:StorageEncrypted,iam:IAMDatabaseAuthenticationEnabled,backup_dias:BackupRetentionPeriod,motor:EngineVersion,classe:DBInstanceClass,ca:CACertificateIdentifier}' > "$TRAB/rds.json"
  CIDR="$cidr" IP_EP="$ip_ep" IP_DB="$ip_db" READYZ="$readyz" TLS_DB="$tls_db" T="$TRAB" \
  python3 - "$EVID/inventory.json" <<'PY'
import ipaddress, json, os, sys
E = os.environ; T = E["T"]
cidr = ipaddress.ip_network(E["CIDR"])
def dentro(ip):
    try: return ipaddress.ip_address(ip) in cidr
    except ValueError: return False
r = {
  "fase": "inventory", "run_id": E["RUN_ID"], "build": E.get("CODEBUILD_BUILD_ID", "local"),
  "regiao": E.get("AWS_REGION"), "stack": E["STACK_NAME"],
  "identidade": json.load(open(T + "/sts.json")),
  "eks": json.load(open(T + "/eks.json")),
  "eks_endpoint_ip": E["IP_EP"], "eks_endpoint_privado_na_vpc": dentro(E["IP_EP"]),
  "eks_readyz_pelo_executor": E["READYZ"].strip(),
  "rds": json.load(open(T + "/rds.json")),
  "rds_endpoint_ip": E["IP_DB"], "rds_endpoint_privado_na_vpc": dentro(E["IP_DB"]),
  "rds_tls_admin_verify_full": E["TLS_DB"].strip(),
  "rotas_camada_isolada": json.load(open(T + "/rotas.json")),
}
r["criterios"] = {
  "eks_somente_privado": r["eks"]["publico"] is False and r["eks"]["privado"] is True,
  "executor_alcanca_api_privada": r["eks_readyz_pelo_executor"] == "ok" and r["eks_endpoint_privado_na_vpc"],
  "rds_nao_publico": r["rds"]["publico"] is False and r["rds_endpoint_privado_na_vpc"],
  "rds_tls_verificado": r["rds_tls_admin_verify_full"].startswith("t,"),
  "isolada_sem_rota_padrao": "0.0.0.0/0" not in r["rotas_camada_isolada"],
  "rds_criptografado_iam_backup": bool(r["rds"]["criptografado"] and r["rds"]["iam"] and r["rds"]["backup_dias"] >= 1),
}
r["ok"] = all(r["criterios"].values())
json.dump(r, open(sys.argv[1], "w"), ensure_ascii=False, indent=2)
print(json.dumps(r["criterios"]))
PY
  publicar inventory "$EVID/inventory.json"
  python3 -c 'import json,sys;sys.exit(0 if json.load(open(sys.argv[1]))["ok"] else 1)' "$EVID/inventory.json"
}

# ------------------------------------------------------------------------------------------
imagem() {  # constroi e publica no ECR (tag imutavel); se a tag ja existe, reutiliza o digest
  local tag="${RUN_ID}-${GIT_SHA:0:12}" repo_nome="${ECR_URI##*/}" registro="${ECR_URI%%/*}" dig
  dig="$(aws ecr describe-images --repository-name "$repo_nome" --image-ids imageTag="$tag" \
        --query 'imageDetails[0].imageDigest' --output text 2>/dev/null || true)"
  if [[ "$dig" == sha256:* ]]; then
    log "imagem $tag ja existe no ECR ($dig) - reutilizando"
  else
    aws ecr get-login-password | docker login --username AWS --password-stdin "$registro" >/dev/null
    docker build --platform linux/amd64 -t "$ECR_URI:$tag" "$RAIZ/app" >&2
    docker push "$ECR_URI:$tag" >&2
    dig="$(aws ecr describe-images --repository-name "$repo_nome" --image-ids imageTag="$tag" \
          --query 'imageDetails[0].imageDigest' --output text)"
    local local_dig; local_dig="$(docker inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$ECR_URI:$tag" | grep -o 'sha256:[0-9a-f]*' | head -1)"
    [ "$local_dig" = "$dig" ] || { log "ERRO digest local $local_dig != ECR $dig"; exit 1; }
  fi
  echo "$tag $dig"
}

fase_deploy_app() {
  ferramentas
  read -r TAG DIGEST < <(imagem)
  log "imagem: $ECR_URI:$TAG = $DIGEST"

  log "banco: esquema, papeis e dados FICTICIOS (idempotente) como admin via TLS verify-full"
  admin_psql -v DBNAME=jairos_pilot -f "$RAIZ/sql/00_roles_schema.sql"
  admin_psql -f "$RAIZ/sql/10_seed_ficticio.sql"

  log "AWS Load Balancer Controller $LBC_CHART_VERSION (Pod Identity; sem WAF/Shield; sem SG de backend)"
  helm repo add eks https://aws.github.io/eks-charts >/dev/null 2>&1 || true
  helm repo update eks >/dev/null
  helm upgrade --install aws-load-balancer-controller eks/aws-load-balancer-controller \
    --namespace kube-system --version "$LBC_CHART_VERSION" --wait --timeout 10m \
    --set clusterName="$CLUSTER_NAME" --set region="$REGION" --set vpcId="$(saida VpcId)" \
    --set serviceAccount.create=true --set serviceAccount.name=aws-load-balancer-controller \
    --set enableShield=false --set enableWaf=false --set enableWafv2=false \
    --set enableBackendSecurityGroup=false --set replicaCount=1 \
    --set resources.requests.cpu=50m --set resources.requests.memory=96Mi >&2

  # Segredo de origem: sem um novo, reaproveita o do Ingress atual (o CloudFront ja o envia).
  if [ -z "${ORIGIN_SECRET:-}" ] && [ -z "${ACM_CERT_ARN:-}" ]; then
    ORIGIN_SECRET="$(kubectl -n "$NS" get ingress jairos-pilot -o json 2>/dev/null | python3 -c 'import json,sys
try:
  a=json.load(sys.stdin)["metadata"]["annotations"]["alb.ingress.kubernetes.io/conditions.jairos-pilot"]
  print(json.loads(a)[0]["httpHeaderConfig"]["values"][0])
except Exception: pass')"
  fi
  local geradores=deterministico
  [ "${BEDROCK_ENABLED:-false}" = "true" ] && geradores="deterministico,bedrock"
  local anterior; anterior="$(kubectl -n "$NS" get deploy jairos-pilot -o jsonpath='{.metadata.annotations.jairos\.dev/image-digest}' 2>/dev/null || true)"
  python3 "$RAIZ/scripts/render_k8s.py" --alvo eks --saida "$TRAB/k8s" \
    "IMAGE=$ECR_URI@$DIGEST" "DB_HOST=$(saida DbEndpoint)" "AWS_REGION=$REGION" \
    "ALB_SECURITY_GROUP=$(saida AlbSecurityGroupId)" "RUN_ID=$RUN_ID" "EXPIRES_AT=$(tag_stack jairos:expires-at)" \
    "ORIGIN_SECRET=${ORIGIN_SECRET:-}" "ACM_CERT_ARN=${ACM_CERT_ARN:-}" \
    "GERADORES_PERMITIDOS=$geradores" "BEDROCK_ENABLED=${BEDROCK_ENABLED:-false}" \
    "BEDROCK_MODEL_ID=${BEDROCK_MODEL_ID:-amazon.nova-micro-v1:0}" >&2
  kubectl apply -f "$TRAB/k8s" >&2
  kubectl -n "$NS" rollout status deploy/jairos-pilot --timeout 6m >&2

  log "conferindo digest em execucao nos pods"
  local ids; ids="$(kubectl -n "$NS" get pods -l app=jairos-pilot -o jsonpath='{range .items[*]}{.status.containerStatuses[0].imageID}{"\n"}{end}')"

  log "aguardando o ALB (Ingress)"
  local alb=""
  for _ in $(seq 1 60); do
    alb="$(kubectl -n "$NS" get ingress jairos-pilot -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || true)"
    [ -n "$alb" ] && break; sleep 10
  done
  no_pod /v1/db/identidade > "$TRAB/ident.json"
  no_pod /v1/aulas/resumo > "$TRAB/resumo.json"
  IDS="$ids" TAG="$TAG" DIGEST="$DIGEST" ANTERIOR="$anterior" ALB="$alb" T="$TRAB" \
  python3 - "$EVID/deploy.json" <<'PY'
import json, os, sys
E = os.environ; T = E["T"]; DIGEST = E["DIGEST"]
ids = [l for l in E["IDS"].splitlines() if l.strip()]
r = {
  "fase": "deploy-app", "run_id": E["RUN_ID"], "build": E.get("CODEBUILD_BUILD_ID", "local"), "git_sha": E.get("GIT_SHA"),
  "imagem": {"repositorio": E["ECR_URI"], "tag": E["TAG"], "digest_ecr": DIGEST, "digest_anterior_para_rollback": E["ANTERIOR"] or None},
  "pods_image_id": ids,
  "alb_dns": E["ALB"],
  "identidade_banco_pelo_pod": json.load(open(T + "/ident.json")),
  "resumo_deterministico_pelo_pod": json.load(open(T + "/resumo.json")),
  "rollback": "kubectl -n jairos-pilot rollout undo deploy/jairos-pilot  (ou novo deploy com o digest anterior)",
}
i = r["identidade_banco_pelo_pod"]
r["criterios"] = {
  "digest_ecr_igual_em_todos_os_pods": bool(ids) and all(x.endswith(DIGEST) for x in ids),
  "pod_usa_usuario_runtime_via_iam_e_tls": i["usuario"] == "pilot_app" and i["autenticacao"] == "iam" and i["tls"] and i["sslmode_cliente"] == "verify-full",
  "sessao_somente_leitura": i["somente_leitura"],
  "alb_criado": bool(r["alb_dns"]),
  "contagens_3_2_1": [r["resumo_deterministico_pelo_pod"]["contagens"][k] for k in ("total","concluidas","agendadas")] == [3,2,1],
}
r["ok"] = all(r["criterios"].values())
json.dump(r, open(sys.argv[1], "w"), ensure_ascii=False, indent=2)
print(json.dumps(r["criterios"]))
PY
  publicar deploy-app "$EVID/deploy.json"
  python3 -c 'import json,sys;sys.exit(0 if json.load(open(sys.argv[1]))["ok"] else 1)' "$EVID/deploy.json"
}

# ------------------------------------------------------------------------------------------
fase_tests() {
  ferramentas
  local img; img="$(kubectl -n "$NS" get deploy jairos-pilot -o jsonpath='{.spec.template.spec.containers[0].image}')"
  local url="${PUBLIC_URL:-}"
  local top_antes; top_antes="$(kubectl top pods -n "$NS" --no-headers 2>&1 || true)"
  python3 "$RAIZ/executor/demos.py" recuperacao --image "$img" --saida "$EVID/demo-recuperacao.json" ${url:+--url-externa "$url"} >&2 || true
  python3 "$RAIZ/executor/demos.py" escala --image "$img" --saida "$EVID/demo-escala.json" >&2 || true
  local top_depois; top_depois="$(kubectl top pods -n "$NS" --no-headers 2>&1 || true)"
  echo null > "$TRAB/bedrock.json"; echo null > "$TRAB/externo.json"
  if [ "${BEDROCK_ENABLED:-false}" = "true" ]; then
    no_pod '/v1/aulas/resumo?gerador=bedrock' > "$TRAB/bedrock.json" || echo null > "$TRAB/bedrock.json"
  fi
  if [ -n "$url" ]; then
    curl -fsS --max-time 20 "$url/v1/aulas/resumo" > "$TRAB/externo.json" || echo null > "$TRAB/externo.json"
  fi
  IMG="$img" URL="$url" ANTES="$top_antes" DEPOIS="$top_depois" T="$TRAB" \
  python3 - "$EVID" <<'PY'
import json, os, sys
E = os.environ; T = E["T"]
d = sys.argv[1]
def ler(n):
    p = os.path.join(d, n)
    return json.load(open(p)) if os.path.exists(p) else {"ok": False, "erro": "demo nao gerou evidencia"}
r = {
  "fase": "tests", "run_id": E["RUN_ID"], "build": E.get("CODEBUILD_BUILD_ID", "local"), "imagem": E["IMG"],
  "url_publica": E["URL"] or None,
  "metricas_antes": E["ANTES"].splitlines(), "metricas_depois": E["DEPOIS"].splitlines(),
  "recuperacao": ler("demo-recuperacao.json"), "escala": ler("demo-escala.json"),
  "resumo_https_externo": json.load(open(T + "/externo.json")), "bedrock": json.load(open(T + "/bedrock.json")),
}
b = r["bedrock"]
r["criterios"] = {
  "recuperacao_ok": r["recuperacao"].get("ok") is True,
  "escala_ok": r["escala"].get("ok") is True,
  "https_externo_ok": r["url_publica"] is None or (isinstance(r["resumo_https_externo"], dict) and r["resumo_https_externo"].get("numeros_preservados") is True),
}
if E.get("BEDROCK_ENABLED", "false") == "true":
    g = (b or {}).get("gerado_por", {})
    r["criterios"]["bedrock_request_id_e_tokens"] = g.get("tipo") == "bedrock" and bool(g.get("request_id")) and (g.get("tokens") or {}).get("saida", 0) > 0 and b.get("numeros_preservados") is True
r["ok"] = all(r["criterios"].values())
json.dump(r, open(os.path.join(d, "tests.json"), "w"), ensure_ascii=False, indent=2)
print(json.dumps(r["criterios"]))
PY
  publicar tests "$EVID/tests.json"
  python3 -c 'import json,sys;sys.exit(0 if json.load(open(sys.argv[1]))["ok"] else 1)' "$EVID/tests.json"
}

# ------------------------------------------------------------------------------------------
fase_teardown_k8s() {  # remove Ingress (=> ALB) e o controlador ANTES de apagar o cluster
  if ! aws eks describe-cluster --name "$CLUSTER_NAME" >/dev/null 2>&1; then
    echo '{"fase":"teardown-k8s","cluster":"inexistente","ok":true}' > "$EVID/teardown-k8s.json"
  else
    ferramentas
    kubectl -n "$NS" delete ingress jairos-pilot --ignore-not-found --wait=true --timeout=5m >&2 || true
    local restantes=""
    for _ in $(seq 1 30); do
      restantes="$(albs_do_cluster)"; [ -z "$restantes" ] && break; sleep 10
    done
    helm uninstall aws-load-balancer-controller -n kube-system --wait >&2 2>/dev/null || true
    kubectl delete namespace "$NS" --ignore-not-found --wait=true --timeout=5m >&2 || true
    RESTANTES="$restantes" python3 - "$EVID/teardown-k8s.json" <<'PY'
import json, os, sys
E = os.environ
rest = [l for l in E["RESTANTES"].split() if l]
r = {"fase": "teardown-k8s", "run_id": E["RUN_ID"], "build": E.get("CODEBUILD_BUILD_ID", "local"), "albs_restantes": rest, "ok": not rest}
json.dump(r, open(sys.argv[1], "w"), indent=2); print(json.dumps(r))
PY
  fi
  publicar teardown-k8s "$EVID/teardown-k8s.json"
  python3 -c 'import json,sys;sys.exit(0 if json.load(open(sys.argv[1]))["ok"] else 1)' "$EVID/teardown-k8s.json"
}

# ------------------------------------------------------------------------------------------
fase_bedrock() {  # UMA requisicao paga, so dentro da janela de excecao (permissao IAM ligada so agora)
  ferramentas
  no_pod '/v1/aulas/resumo?gerador=bedrock' > "$TRAB/bedrock.json"
  python3 - "$TRAB/bedrock.json" "$EVID/bedrock.json" <<'PY'
import json, sys
b = json.load(open(sys.argv[1])); g = b.get("gerado_por", {})
r = {"fase": "bedrock", "gerado_por": g, "texto": b.get("texto"), "contagens": b.get("contagens"),
     "enviado_ao_gerador": b.get("enviado_ao_gerador"), "numeros_preservados": b.get("numeros_preservados"),
     "fallback": b.get("fallback"), "request_id": g.get("request_id"), "tokens": g.get("tokens")}
r["criterios"] = {"gerador_bedrock": g.get("tipo") == "bedrock", "request_id_real": bool(g.get("request_id")) and not str(g.get("request_id")).startswith("det-"),
                  "tokens_registrados": (g.get("tokens") or {}).get("saida", 0) > 0, "numeros_preservados": b.get("numeros_preservados") is True,
                  "saida_limitada": (g.get("tokens") or {}).get("saida", 999) <= 120}
r["ok"] = all(r["criterios"].values())
json.dump(r, open(sys.argv[2], "w"), ensure_ascii=False, indent=2); print(json.dumps(r["criterios"]))
PY
  publicar bedrock "$EVID/bedrock.json"
  python3 -c 'import json,sys;sys.exit(0 if json.load(open(sys.argv[1]))["ok"] else 1)' "$EVID/bedrock.json"
}

case "$PHASE" in
  bedrock) fase_bedrock ;;
  inventory) fase_inventory ;;
  deploy-app) fase_deploy_app ;;
  tests) fase_tests ;;
  teardown-k8s) fase_teardown_k8s ;;
  *) echo "fase desconhecida: $PHASE" >&2; exit 2 ;;
esac
