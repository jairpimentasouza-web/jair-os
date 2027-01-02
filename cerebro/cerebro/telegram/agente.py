"""Laço que atende os pedidos "Jarvis, …" vindos do Telegram.

Para cada tarefa ``jarvis_command`` da fila: passa o texto pelo Cérebro (mesma sessão por chat,
então "e amanhã?" e "sim" funcionam), devolve ``{texto, botoes, estado, intencao}`` como resultado
e chama o callback da porta de entrada, que responde no chat. Outras ações são recusadas
(``denied``): este dispositivo só sabe conversar.
"""
from __future__ import annotations

import logging
import threading
import time
from typing import Any, Callable, Dict, List, Optional, Tuple

from .fila import ClienteFila, ErroFila

log = logging.getLogger("jarvis.telegram")

SIM_NAO = [("✅ Sim", "sim"), ("✖️ Não", "não")]
ORDINAIS = ["primeira", "segunda", "terceira"]


def botoes_da_resposta(r) -> List[Tuple[str, str]]:
    if r.estado == "confirmacao":
        return list(SIM_NAO)
    if r.estado == "desambiguacao" and r.hipoteses:
        return [("%dª opção" % (i + 1), ORDINAIS[i]) for i in range(min(2, len(r.hipoteses)))]
    return []


def texto_da_resposta(r) -> str:
    """O que vai no chat: o detalhe completo (ex.: a visão do dia) quando houver, senão a fala."""
    detalhe = (getattr(r, "detalhe", "") or "").strip()
    fala = (r.fala or "").strip()
    if detalhe:
        if fala and r.estado in ("confirmacao", "pergunta"):
            return detalhe + "\n\n" + fala
        return detalhe
    if r.estado == "ignorado" or not fala:
        return "🤖 Não entendi nada nessa mensagem."
    return fala


def atender(cerebro, tarefa: Dict[str, Any]) -> Dict[str, Any]:
    p = tarefa.get("payload") or {}
    texto = str(p.get("texto") or "").strip() or "jarvis"
    sessao = str(p.get("sessao") or "telegram")[:80]
    r = cerebro.processar(texto, sessao=sessao, executar=True)
    return {"texto": texto_da_resposta(r), "botoes": [list(b) for b in botoes_da_resposta(r)],
            "estado": r.estado, "intencao": r.intencao, "fala": r.fala}


class AgenteTelegram:
    def __init__(self, cerebro, fila: ClienteFila, registro: Optional[Callable[[str], None]] = None,
                 intervalo_batimento: float = 60.0) -> None:
        self.cerebro = cerebro
        self.fila = fila
        self.registro = registro or log.info
        self.intervalo_batimento = intervalo_batimento
        self._parar = threading.Event()
        self._ultimo_batimento = 0.0
        self.atendidos = 0

    def parar(self) -> None:
        self._parar.set()

    def uma_vez(self) -> bool:
        """Busca e atende no máximo uma tarefa. Devolve True se atendeu alguma."""
        agora = time.time()
        if agora - self._ultimo_batimento >= self.intervalo_batimento:
            self.fila.batimento()
            self._ultimo_batimento = agora
        tarefa = self.fila.proximo()
        if not tarefa:
            return False
        acao = tarefa.get("action")
        if acao != "jarvis_command":
            self.fila.resultado(tarefa, "denied", None, "o Jarvis só atende jarvis_command, não %s" % acao)
            return True
        try:
            res = atender(self.cerebro, tarefa)
            self.fila.resultado(tarefa, "succeeded", res)
            self.registro("Telegram › %s → %s" % ((tarefa.get("payload") or {}).get("texto", ""), res["fala"]))
        except Exception as e:  # noqa: BLE001 - qualquer erro vira resposta no chat
            log.exception("falha ao atender")
            self.fila.resultado(tarefa, "failed", None, "%s: %s" % (type(e).__name__, e))
        try:
            self.fila.avisar_porta(tarefa)
        except ErroFila as e:
            self.registro("callback do Telegram falhou: %s" % e)
        self.atendidos += 1
        return True

    def rodar(self) -> None:
        espera = 2.0
        self.registro("Jarvis no Telegram: ouvindo a fila do Jair OS como %s" % (self.fila.disp.nome or self.fila.disp.device_id))
        while not self._parar.is_set():
            try:
                self.uma_vez()
                espera = 2.0
            except ErroFila as e:
                self.registro("fila do Jair OS: %s (nova tentativa em %ds)" % (e, int(espera)))
                if self._parar.wait(espera):
                    break
                espera = min(espera * 2, 120.0)

    def iniciar(self) -> threading.Thread:
        t = threading.Thread(target=self.rodar, name="jarvis-telegram", daemon=True)
        t.start()
        return t
