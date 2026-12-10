"""'Resuma as aulas de hoje': totais calculados no banco, texto conferido.

Regra central: as contagens vêm do SQL. O gerador de texto (regra, IA local ou
Bedrock) recebe somente o mínimo — data e quatro números — e a frase final é
conferida: se algum número não for preservado, o texto gerado é descartado e a
regra determinística responde no lugar, com o motivo registrado.
"""

from __future__ import annotations

import datetime as dt
import re
from dataclasses import asdict, dataclass
from zoneinfo import ZoneInfo

TZ = ZoneInfo("America/Sao_Paulo")

COUNT_SQL = """
SELECT count(*)                                        AS total,
       count(*) FILTER (WHERE status = 'concluida')    AS concluidas,
       count(*) FILTER (WHERE status = 'agendada')     AS agendadas,
       count(*) FILTER (WHERE status = 'cancelada')    AS canceladas
  FROM pilot.aulas
 WHERE (inicio AT TIME ZONE 'America/Sao_Paulo')::date = CAST(:dia AS date)
"""


@dataclass(frozen=True)
class Contagens:
    data: str
    total: int
    concluidas: int
    agendadas: int
    canceladas: int

    def minimo_para_ia(self) -> dict:
        """Único conteúdo que sai do banco para um gerador de texto."""
        return asdict(self)


def hoje() -> dt.date:
    return dt.datetime.now(TZ).date()


def contar(conn, dia: dt.date) -> Contagens:
    rows = conn.run(COUNT_SQL, dia=dia.isoformat())
    total, concluidas, agendadas, canceladas = (int(v) for v in rows[0])
    return Contagens(dia.isoformat(), total, concluidas, agendadas, canceladas)


def _plural(n: int, singular: str, plural: str) -> str:
    return f"{n} {singular if n == 1 else plural}"


def texto_deterministico(c: Contagens) -> str:
    dia = dt.date.fromisoformat(c.data).strftime("%d/%m/%Y")
    if c.total == 0:
        return f"Não há aulas registradas para {dia}."
    partes = [
        _plural(c.concluidas, "concluída", "concluídas"),
        _plural(c.agendadas, "agendada", "agendadas"),
    ]
    if c.canceladas:
        partes.append(_plural(c.canceladas, "cancelada", "canceladas"))
    lista = ", ".join(partes[:-1]) + " e " + partes[-1]
    return f"Hoje, {dia}, há {_plural(c.total, 'aula', 'aulas')}: {lista}."


def prompt_para_ia(c: Contagens) -> tuple[str, str]:
    sistema = (
        "Você redige uma única frase curta em português do Brasil para um professor. "
        "Use exatamente os números fornecidos, escritos com algarismos. "
        "Não invente nomes, horários, matérias nem outros números."
    )
    usuario = (
        "Resuma as aulas de hoje com estes totais calculados no banco: "
        f"data={c.data}; total={c.total}; concluidas={c.concluidas}; "
        f"agendadas={c.agendadas}; canceladas={c.canceladas}."
    )
    return sistema, usuario


_NUM = re.compile(r"\d+")
# número seguido (até 3 palavras curtas depois) do rótulo da categoria
_ROTULOS = {
    "total": r"aulas?\b",
    "concluidas": r"conclu[íi]d[ao]s?\b",
    "agendadas": r"agendad[ao]s?\b",
    "canceladas": r"cancelad[ao]s?\b",
}


def _numeros_do_rotulo(texto: str, rotulo: str) -> list[int]:
    padrao = re.compile(r"(\d+)\s+(?:[a-zà-ú]{1,12}\s+){0,3}?" + rotulo, re.IGNORECASE)
    return [int(n) for n in padrao.findall(texto)]


def numeros_preservados(c: Contagens, texto: str) -> tuple[bool, str]:
    """Confere a frase gerada contra as contagens do banco.

    1. Cada contagem positiva aparece em algarismos junto do seu rótulo
       (ex.: "2 concluídas"); número diferente junto ao rótulo reprova.
    2. Nenhum número fora das contagens e da data pode aparecer.
    """
    for nome, rotulo in _ROTULOS.items():
        valor = getattr(c, nome)
        achados = _numeros_do_rotulo(texto, rotulo)
        errados = [n for n in achados if n != valor]
        if errados:
            return False, f"'{nome}' escrito como {errados[0]}, banco diz {valor}"
        if valor > 0 and not achados:
            return False, f"contagem '{nome}'={valor} ausente do texto"
    encontrados = [int(n) for n in _NUM.findall(texto)]
    d = dt.date.fromisoformat(c.data)
    permitidos = {c.total, c.concluidas, c.agendadas, c.canceladas, d.day, d.month, d.year, d.year % 100}
    estranhos = sorted({n for n in encontrados if n not in permitidos})
    if estranhos:
        return False, f"números não fornecidos pelo banco: {estranhos}"
    return True, "ok"
