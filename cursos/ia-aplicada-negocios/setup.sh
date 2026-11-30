#!/usr/bin/env bash
# Prepara o ambiente de produção (idempotente). Uso: bash cursos/ia-aplicada-negocios/setup.sh
set -e
command -v espeak-ng >/dev/null || (apt-get update -q >/dev/null && apt-get install -y -q espeak-ng >/dev/null)
fc-list | grep -q "Inter" || echo "AVISO: fonte Inter ausente"
if [ ! -x /tmp/claude-0/ttsenv/bin/python ]; then
  mkdir -p /tmp/claude-0 && uv venv -q -p /usr/bin/python3.12 /tmp/claude-0/ttsenv
  . /tmp/claude-0/ttsenv/bin/activate
  uv pip install -q "kokoro>=0.9.4" soundfile torch faster-whisper num2words scipy --index-strategy unsafe-best-match --extra-index-url https://download.pytorch.org/whl/cpu
fi
python3 -c "import markdown" 2>/dev/null || pip install -q markdown
[ -f "$(dirname "$0")/apostila/paged.polyfill.js" ] || curl -sSfL -o "$(dirname "$0")/apostila/paged.polyfill.js" https://unpkg.com/pagedjs@0.4.3/dist/paged.polyfill.js
echo "ambiente ok"
