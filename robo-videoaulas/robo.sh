#!/usr/bin/env bash
# Atalho para rodar o robô no Mac: carrega .env e o ambiente virtual.
#   ./robo.sh produzir roteiros/aula.yaml
#   ./robo.sh instalar      (primeira vez)
set -euo pipefail
cd "$(dirname "$0")"

export PATH="$PWD/bin:$PATH"   # ffmpeg/ffprobe locais, quando o sistema não tem
if [[ -d bin/navegador ]]; then  # navegador sem janela próprio do robô (macOS antigo)
  ROBO_CHROMIUM="$(find "$PWD/bin/navegador" -type f -name chrome-headless-shell | head -1)"
  export ROBO_CHROMIUM
fi

if [[ "${1:-}" == "instalar" ]]; then
  command -v node >/dev/null || { echo "instale o Node.js 20+"; exit 1; }
  if [[ "$(uname -s)-$(uname -m)" == "Darwin-x86_64" ]]; then
    # Mac Intel: o onnxruntime novo não existe para ele; usa Python 3.12 e a versão 1.19.2
    python3 -m venv .uv
    .uv/bin/pip install -q uv
    .uv/bin/uv venv -q --clear --python 3.12 --python-preference only-managed .venv
    echo "onnxruntime==1.19.2" > .uv/override.txt
    instalar_py() { .uv/bin/uv pip install -q --python .venv/bin/python --override .uv/override.txt "$@"; }
  else
    python3 -m venv .venv
    .venv/bin/pip install -q --upgrade pip
    instalar_py() { .venv/bin/pip install -q "$@"; }
  fi
  instalar_py -r requirements.txt
  if ! command -v ffmpeg >/dev/null || ! command -v ffprobe >/dev/null; then
    instalar_py static-ffmpeg
    mkdir -p bin
    .venv/bin/python -c 'import os, shutil
from static_ffmpeg import run
for p in run.get_or_fetch_platform_executables_else_raise():
    shutil.copy(p, os.path.join("bin", os.path.basename(p)))'
  fi
  npm install --no-audit --no-fund
  if ! npx playwright install chromium; then
    # macOS antigo: baixa o Chrome sem janela na mesma versão do Chrome instalado
    chrome="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    versao=stable
    [[ -x "$chrome" ]] && versao="$("$chrome" --version | awk '{print $3}')"
    npx -y @puppeteer/browsers install "chrome-headless-shell@$versao" --path "$PWD/bin/navegador"
  fi
  .venv/bin/python -m robo baixar-modelos
  echo "✅ robô instalado. Teste: ./robo.sh produzir exemplos/segunda-lei-newton.yaml --rascunho"
  exit 0
fi

if [[ -f .env ]]; then set -a; source .env; set +a; fi
exec .venv/bin/python -m robo "$@"
