"""Rotina do dia lida da Central do Jair OS (a mesma visão do /hoje do bot).

A Central junta Google Agenda, aulas do ProfGestor, tarefas com prazo, dinheiro e contas. O Jarvis
pede essa visão pela porta de entrada do Telegram, autenticado como dispositivo pareado, e a usa
para responder "o que eu tenho amanhã?" e "bom dia" por voz e no Telegram.
"""
from __future__ import annotations

import re
from typing import List, Optional

_SIMBOLOS = re.compile(r"^[^\wÀ-ÿ(]+", re.UNICODE)
_EMOJI = re.compile("[\U0001F000-\U0001FAFF☀-➿️‍]")


class RotinaSimulada:
    """Para testes e modo seco."""

    configurado = True

    def __init__(self, textos: Optional[dict] = None) -> None:
        self.textos = textos or {}
        self.chamadas: List[tuple] = []

    def dia(self, deslocamento: int = 0, modo: str = "view") -> str:
        self.chamadas.append((deslocamento, modo))
        return self.textos.get((deslocamento, modo)) or self.textos.get(deslocamento) or (
            "🗓️ Hoje — quarta-feira, 18 de novembro\n\n📅 Agenda\n🕗 08:00 CEJA — Física 2101\n"
            "🎓 18:00 Aula particular Ana\n\n✅ Tarefas · 1 com prazo\n🕒 23:59 Corrigir as provas da 2101")


class RotinaJOS:
    def __init__(self, fila) -> None:
        self.fila = fila

    @property
    def configurado(self) -> bool:
        return bool(self.fila and self.fila.disp.pareado)

    def dia(self, deslocamento: int = 0, modo: str = "view") -> str:
        return self.fila.rotina(deslocamento, modo)


def limpar_linha(linha: str) -> str:
    return _EMOJI.sub("", _SIMBOLOS.sub("", linha)).strip(" ·-")


def secao(texto: str, titulo: str) -> List[str]:
    """Linhas de uma seção da visão do dia ("Agenda", "Tarefas"…), sem emojis."""
    linhas = str(texto or "").splitlines()
    dentro = False
    out: List[str] = []
    for ln in linhas:
        limpo = limpar_linha(ln)
        if not dentro:
            if limpo.lower().startswith(titulo.lower()):
                dentro = True
            continue
        if not ln.strip():
            break
        if limpo:
            out.append(limpo)
    return out


def agenda_falada(texto: str, quando_desc: str = "hoje") -> str:
    itens = [x for x in secao(texto, "Agenda") if not x.startswith("(")]
    if not itens or (len(itens) == 1 and itens[0].lower().startswith("agenda livre")):
        return "Sua agenda de %s está livre." % quando_desc
    n = len(itens)
    frase = "Para %s você tem %d compromisso%s: %s." % (quando_desc, n, "" if n == 1 else "s", "; ".join(itens[:5]))
    if n > 5:
        frase += " E mais %d." % (n - 5)
    return frase


def tarefas_faladas(texto: str) -> str:
    itens = [x for x in secao(texto, "Tarefas") if not x.lower().startswith("nada com prazo")]
    if not itens:
        return ""
    return " Tarefas com prazo: %s." % "; ".join(re.sub(r"^\d{1,2}:\d{2}\s+", "", x) for x in itens[:3])
