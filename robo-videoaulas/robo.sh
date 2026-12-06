#!/usr/bin/env bash
# Atalho para rodar o robô no Mac: carrega .env e o ambiente virtual.
#   ./robo.sh produzir roteiros/aula.yaml
#   ./robo.sh instalar      (primeira vez)
set -euo pipefail
cd "$(dirname "$0")"

if [[ "${1:-}" == "instalar" ]]; then
  command -v ffmpeg >/dev/null || { echo "instale o ffmpeg: brew install ffmpeg"; exit 1; }
  command -v node >/dev/null || { echo "instale o Node.js 20+: brew install node"; exit 1; }
  python3 -m venv .venv
  .venv/bin/pip install -q --upgrade pip
  .venv/bin/pip install -q -r requirements.txt
  npm install --no-audit --no-fund
  npx playwright install chromium
  .venv/bin/python -m robo baixar-modelos
  echo "✅ robô instalado. Teste: ./robo.sh produzir exemplos/segunda-lei-newton.yaml --rascunho"
  exit 0
fi

if [[ -f .env ]]; then set -a; source .env; set +a; fi
exec .venv/bin/python -m robo "$@"
