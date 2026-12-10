#!/usr/bin/env bash
# Validacao gratuita do piloto (nenhuma chamada a AWS, nenhum custo).
# Uso: FERRAMENTAS=/dir/com/bin VENV=/dir/venv PG_ENV=arquivo.env TLS=/dir/tls bash validar_local.sh > saida.txt
#  - FERRAMENTAS/bin: kubeconform, deno ; VENV: python com cfn-lint e psycopg ; PG_ENV: APP_PW=... (Postgres local)
set -uo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(cd "$RAIZ/.." && pwd)"
BIN="${FERRAMENTAS:?}/bin"; PY="${VENV:?}/bin/python"
falhas=0
etapa() { echo; echo "=== $1"; }
ok() { if [ "$1" -eq 0 ]; then echo "RESULTADO: OK"; else echo "RESULTADO: FALHOU ($1)"; falhas=$((falhas+1)); fi; }

etapa "commit"; git -C "$REPO" rev-parse HEAD; git -C "$REPO" status --short -- aws-pilot .github | sed 's/^/  /'

etapa "sintaxe bash (executor)"
r=0; for f in "$RAIZ"/executor/*.sh "$RAIZ"/scripts/*.sh; do bash -n "$f" || r=1; echo "  $f"; done; ok $r

etapa "cfn-lint (3 templates)"
"${VENV}/bin/cfn-lint" "$RAIZ"/infra/cloudformation/*.yaml; ok $?

etapa "reaper (logica extraida do template, boto3 simulado)"
"$PY" -m unittest -v "$RAIZ/infra/tests/test_reaper.py" 2>&1 | tail -8; ok "${PIPESTATUS[0]}"

etapa "app: testes unitarios + TLS verify-full contra Postgres local"
# shellcheck disable=SC1090
set -a; . "${PG_ENV:?}"; set +a
( cd "$RAIZ/app" && PILOT_PG_HOST=127.0.0.1 PILOT_APP_PASSWORD="$APP_PW" PILOT_PG_TLS_CA="${TLS:?}/ca.pem" \
  PILOT_PG_TLS_OTHER_CA="$TLS/other-ca.pem" "$PY" -m unittest discover -s tests 2>&1 | tail -4 ); ok $?

etapa "render k8s (eks) + kubeconform"
T="$(mktemp -d)"
"$PY" "$RAIZ/scripts/render_k8s.py" --alvo eks --saida "$T/eks" \
  "IMAGE=123456789012.dkr.ecr.us-east-1.amazonaws.com/jairos-pilot@sha256:$(printf '%064d' 0)" \
  DB_HOST=db.exemplo.invalid AWS_REGION=us-east-1 ALB_SECURITY_GROUP=sg-0123456789abcdef0 RUN_ID=val01 \
  EXPIRES_AT=2026-12-09T12:00:00Z ORIGIN_SECRET=abcdefabcdefabcdefabcdef01 GERADORES_PERMITIDOS=deterministico \
  BEDROCK_ENABLED=false BEDROCK_MODEL_ID=amazon.nova-micro-v1:0 >/dev/null
"$BIN/kubeconform" -strict -summary -ignore-missing-schemas "$T/eks"; ok $?
etapa "render recusa tag sem digest e Ingress sem ACM nem segredo de origem"
r=0
"$PY" "$RAIZ/scripts/render_k8s.py" --alvo eks --saida "$T/x" IMAGE=repo:latest DB_HOST=x AWS_REGION=us-east-1 \
  ALB_SECURITY_GROUP=sg-1 RUN_ID=val01 EXPIRES_AT=x ORIGIN_SECRET=abcdefabcdefabcdefabcdef01 >/dev/null 2>&1 && r=1
"$PY" "$RAIZ/scripts/render_k8s.py" --alvo eks --saida "$T/y" \
  "IMAGE=r.example/x@sha256:$(printf '%064d' 0)" DB_HOST=x AWS_REGION=us-east-1 ALB_SECURITY_GROUP=sg-1 \
  RUN_ID=val01 EXPIRES_AT=x >/dev/null 2>&1 && r=1
ok $r; rm -rf "$T"

etapa "worker IROS (deno check)"
( cd "$RAIZ/iros/edge/jair-os-aws-pilot-worker" && "$BIN/deno" check index.ts ); ok $?

etapa "workflow YAML"
"$PY" - "$REPO/.github/workflows/aws-pilot.yml" <<'PY'
import sys, yaml
w = yaml.safe_load(open(sys.argv[1]))
jobs = w["jobs"]
assert w["permissions"] == {"id-token": "write", "contents": "read"}, w["permissions"]
for nome, j in jobs.items():
    for s in j.get("steps", []):
        u = s.get("uses")
        assert not u or "@" in u and len(u.split("@")[1]) == 40, f"acao sem SHA fixo: {u}"
print("jobs:", ", ".join(jobs))
PY
ok $?

etapa "resumo"
echo "falhas: $falhas"
exit "$falhas"
