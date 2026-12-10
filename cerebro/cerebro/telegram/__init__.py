"""Jarvis no Telegram, pelo bot que o Jair OS já tem.

O bot do Jair OS recebe as mensagens num webhook do Supabase (``jair-os-telegram-v8-bootstrap``).
Mensagens que começam com "Jarvis, …" (ou ``/jarvis …``) entram na fila de computadores do Jair OS
(``jairo_desktop_tasks``) com a ação ``jarvis_command``. Este pacote faz o PC que roda o Jarvis
aparecer como mais um computador pareado: busca os pedidos na fila, passa pelo Cérebro e devolve a
resposta, que a porta de entrada manda no chat.

    fila.py    cliente da API de dispositivos (parear, buscar pedido, devolver resultado) + rotina e envio
    agente.py  laço que atende os pedidos do Telegram com o Cérebro
    envio.py   enviar_telegram(texto): função reutilizável para mandar avisos ao Jair
"""
from .envio import ErroTelegram, enviar_telegram  # noqa: F401
