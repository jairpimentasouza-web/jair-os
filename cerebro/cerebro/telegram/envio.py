"""``enviar_telegram``: manda uma mensagem ao Jair pelo bot do Jair OS.

Reutilizável por qualquer parte do Jarvis (lembretes, resumo do dia, alertas)::

    from cerebro.telegram import enviar_telegram
    enviar_telegram("Lembrete: ligar para a coordenação")
    enviar_telegram("Posso publicar?", botoes=[("✅ Sim", "sim"), ("✖️ Não", "não")])

Caminhos, nesta ordem:

1. **Dispositivo pareado** (padrão): a porta de entrada do Telegram no Jair OS envia pelo bot atual
   para o chat do dono do dispositivo. O PC não guarda token do bot.
2. **Token direto** (alternativa): ``JARVIS_TELEGRAM_TOKEN`` + ``JARVIS_TELEGRAM_CHAT_ID`` nas
   variáveis de ambiente, chamando a API do Telegram. Útil fora do Jair OS. Nunca coloque o token
   no Git: o repositório é público.

Os botões respondem como se o Jair tivesse digitado "Jarvis, <texto>".
"""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, Optional, Sequence, Tuple

LIMITE = 3800


class ErroTelegram(RuntimeError):
    pass


def partir(texto: str, limite: int = LIMITE):
    """Divide em pedaços que cabem numa mensagem, preferindo quebrar em fim de linha."""
    resto = str(texto or "").strip()
    while resto:
        corte = min(limite, len(resto))
        if len(resto) > limite:
            n = resto.rfind("\n", 0, limite)
            if n > limite // 2:
                corte = n
        yield resto[:corte]
        resto = resto[corte:].lstrip()


def _direto(texto: str, token: str, chat_id: str, botoes) -> Dict[str, Any]:
    pedacos = list(partir(texto)) or ["…"]
    ids = []
    for i, p in enumerate(pedacos):
        corpo: Dict[str, Any] = {"chat_id": chat_id, "text": p, "disable_web_page_preview": True}
        if botoes and i == len(pedacos) - 1:
            corpo["reply_markup"] = {"inline_keyboard": [[{"text": r[:40], "callback_data": ("jv:" + t)[:64]}
                                                           for r, t in botoes]]}
        req = urllib.request.Request("https://api.telegram.org/bot%s/sendMessage" % token,
                                     data=json.dumps(corpo).encode(), headers={"content-type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                x = json.loads(r.read().decode() or "{}")
        except urllib.error.HTTPError as e:
            try:
                x = json.loads(e.read().decode() or "{}")
            except ValueError:
                x = {}
            raise ErroTelegram("Telegram recusou: %s" % (x.get("description") or e.code)) from None
        except (urllib.error.URLError, OSError) as e:
            raise ErroTelegram("Telegram inacessível: %s" % e) from None
        ids.append((x.get("result") or {}).get("message_id"))
    return {"ok": True, "caminho": "token", "mensagens": ids}


def enviar_telegram(texto: str, botoes: Optional[Sequence[Tuple[str, str]]] = None, *, fila=None,
                    pasta: Optional[Path] = None, token: Optional[str] = None,
                    chat_id: Optional[str] = None) -> Dict[str, Any]:
    """Envia ``texto`` ao Jair no Telegram. Levanta ``ErroTelegram`` se nenhum caminho funcionar."""
    texto = str(texto or "").strip()
    if not texto:
        raise ErroTelegram("texto vazio")
    token = token if token is not None else os.environ.get("JARVIS_TELEGRAM_TOKEN", "")
    chat_id = chat_id if chat_id is not None else os.environ.get("JARVIS_TELEGRAM_CHAT_ID", "")
    if token and chat_id:
        return _direto(texto, token, chat_id, list(botoes or []))
    if fila is None:
        from ..config import PASTA
        from .fila import cliente_padrao
        fila = cliente_padrao(pasta or PASTA)
    if not fila.disp.pareado:
        raise ErroTelegram("Jarvis sem caminho para o Telegram: pareie o PC (python -m cerebro telegram parear CODIGO) "
                           "ou defina JARVIS_TELEGRAM_TOKEN e JARVIS_TELEGRAM_CHAT_ID")
    try:
        r = fila.enviar(texto, list(botoes or []))
    except Exception as e:  # noqa: BLE001
        raise ErroTelegram(str(e)) from None
    return {"ok": True, "caminho": "jair_os", **r}
