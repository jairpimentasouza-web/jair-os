"""Prepara a narração para a voz neural (pt-BR).

Converte o texto escrito em texto falável sem perder o vínculo com o que é
exibido na legenda:  "g = 9,8 m/s²"  é falado como "gê igual a nove vírgula
oito metros por segundo ao quadrado", mas a legenda continua mostrando
"g = 9,8 m/s²", acesa palavra por palavra no ritmo da fala.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

from robo.roteiro import MARCA_RE, PAUSA_RE

# ---------------------------------------------------------------- números ---
_UNID = "zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove".split()
_UNID_F = {1: "uma", 2: "duas"}
_DEZ = "_ _ vinte trinta quarenta cinquenta sessenta setenta oitenta noventa".split()
_CEM = "_ cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos".split()
_CEM_F = "_ cento duzentas trezentas quatrocentas quinhentas seiscentas setecentas oitocentas novecentas".split()


def _ate_mil(n: int, fem: bool = False) -> str:
    if n == 0:
        return ""
    if n == 100:
        return "cem"
    partes = []
    c, r = divmod(n, 100)
    if c:
        partes.append((_CEM_F if fem else _CEM)[c])
    if r:
        if r < 20:
            partes.append(_UNID_F.get(r, _UNID[r]) if fem else _UNID[r])
        else:
            d, u = divmod(r, 10)
            partes.append(_DEZ[d] + (" e " + (_UNID_F.get(u, _UNID[u]) if fem else _UNID[u]) if u else ""))
    return " e ".join(partes)


def por_extenso(n: int, fem: bool = False) -> str:
    """Número inteiro por extenso em pt-BR (até trilhões)."""
    if n < 0:
        return "menos " + por_extenso(-n, fem)
    if n == 0:
        return "zero"
    grupos = []
    while n:
        n, g = divmod(n, 1000)
        grupos.append(g)
    nomes = [("", ""), ("mil", "mil"), ("milhão", "milhões"), ("bilhão", "bilhões"), ("trilhão", "trilhões")]
    partes: list[tuple[int, str]] = []
    for i in range(len(grupos) - 1, -1, -1):
        g = grupos[i]
        if not g:
            continue
        if i == 0:
            txt = _ate_mil(g, fem)
        elif i == 1:
            txt = "mil" if g == 1 else f"{_ate_mil(g, fem)} mil"
        else:
            txt = f"{_ate_mil(g)} {nomes[i][0] if g == 1 else nomes[i][1]}"
        partes.append((g, txt))
    if len(partes) == 1:
        return partes[0][1]
    # "e" antes do último grupo quando ele é < 100 ou centena redonda
    saida = " ".join(t for _, t in partes[:-1])
    g_ult, t_ult = partes[-1]
    lig = " e " if (g_ult < 100 or g_ult % 100 == 0) else " "
    return saida + lig + t_ult


_ORD = {
    1: "primeir", 2: "segund", 3: "terceir", 4: "quart", 5: "quint", 6: "sext", 7: "sétim", 8: "oitav", 9: "non",
    10: "décim", 20: "vigésim", 30: "trigésim",
}


def ordinal(n: int, fem: bool) -> str:
    suf = "a" if fem else "o"
    if n in _ORD:
        return _ORD[n] + suf
    d, u = divmod(n, 10)
    if d * 10 in _ORD and u in _ORD:
        return f"{_ORD[d * 10]}{suf} {_ORD[u]}{suf}"
    return por_extenso(n, fem)


def numero_falado(txt: str, fem: bool = False) -> str:
    """'9,8' → 'nove vírgula oito'; '1.500' → 'mil e quinhentos'; '-0,05' → 'menos zero vírgula zero cinco'."""
    neg = txt.startswith(("-", "−"))
    txt = txt.lstrip("-−+")
    inteiro, _, dec = txt.partition(",")
    inteiro = inteiro.replace(".", "")
    falado = por_extenso(int(inteiro or "0"), fem and not dec)
    if dec:
        zeros = len(dec) - len(dec.lstrip("0"))
        resto = dec.lstrip("0")
        falado += " vírgula " + " ".join(["zero"] * zeros + ([por_extenso(int(resto))] if resto else []))
    return ("menos " if neg else "") + falado


# ------------------------------------------------------------------ unidades
# (singular, plural, feminino?)
UNIDADES: dict[str, tuple[str, str, bool]] = {
    "kg·m/s": ("quilograma metro por segundo", "quilogramas metro por segundo", False),
    "kg.m/s": ("quilograma metro por segundo", "quilogramas metro por segundo", False),
    "N·s": ("newton segundo", "newtons segundo", False),
    "m/s²": ("metro por segundo ao quadrado", "metros por segundo ao quadrado", False),
    "m/s2": ("metro por segundo ao quadrado", "metros por segundo ao quadrado", False),
    "m/s": ("metro por segundo", "metros por segundo", False),
    "km/h": ("quilômetro por hora", "quilômetros por hora", False),
    "km": ("quilômetro", "quilômetros", False),
    "cm": ("centímetro", "centímetros", False),
    "mm": ("milímetro", "milímetros", False),
    "m²": ("metro quadrado", "metros quadrados", False),
    "m³": ("metro cúbico", "metros cúbicos", False),
    "m": ("metro", "metros", False),
    "kg": ("quilograma", "quilogramas", False),
    "g": ("grama", "gramas", False),
    "s": ("segundo", "segundos", False),
    "min": ("minuto", "minutos", False),
    "h": ("hora", "horas", True),
    "N": ("newton", "newtons", False),
    "J": ("joule", "joules", False),
    "kJ": ("quilojoule", "quilojoules", False),
    "W": ("watt", "watts", False),
    "kW": ("quilowatt", "quilowatts", False),
    "kWh": ("quilowatt-hora", "quilowatts-hora", False),
    "Pa": ("pascal", "pascals", False),
    "atm": ("atmosfera", "atmosferas", True),
    "Hz": ("hertz", "hertz", False),
    "V": ("volt", "volts", False),
    "A": ("ampère", "ampères", False),
    "Ω": ("ohm", "ohms", False),
    "C": ("coulomb", "coulombs", False),
    "°C": ("grau Celsius", "graus Celsius", False),
    "K": ("kelvin", "kelvins", False),
    "°": ("grau", "graus", False),
    "%": ("por cento", "por cento", False),
    "L": ("litro", "litros", False),
    "mL": ("mililitro", "mililitros", False),
    "cal": ("caloria", "calorias", True),
    "kcal": ("quilocaloria", "quilocalorias", True),
    "N·m": ("newton-metro", "newtons-metro", False),
    "kg/m³": ("quilograma por metro cúbico", "quilogramas por metro cúbico", False),
    "g/cm³": ("grama por centímetro cúbico", "gramas por centímetro cúbico", False),
}

SIMBOLOS = {
    "=": "igual a", "≈": "aproximadamente", "≠": "diferente de", "×": "vezes", "·": "vezes", "÷": "dividido por",
    "+": "mais", "−": "menos", "→": "", "⇒": "então", "≥": "maior ou igual a", "≤": "menor ou igual a",
    ">": "maior que", "<": "menor que", "Δ": "delta", "π": "pi", "√": "raiz de", "α": "alfa", "β": "beta",
    "θ": "teta", "λ": "lâmbda", "μ": "mi", "ω": "ômega", "ρ": "rô", "Σ": "somatório", "±": "mais ou menos",
}

LETRAS = {
    "a": "á", "b": "bê", "c": "cê", "d": "dê", "e": "é", "f": "éfe", "g": "gê", "h": "agá", "i": "i", "j": "jota",
    "k": "cá", "l": "éle", "m": "ême", "n": "êne", "o": "ó", "p": "pê", "q": "quê", "r": "érre", "s": "ésse",
    "t": "tê", "u": "u", "v": "vê", "w": "dáblio", "x": "xis", "y": "ípsilon", "z": "zê",
}

_NUM_RE = re.compile(r"^[-−+]?\d{1,3}(?:\.\d{3})+(?:,\d+)?$|^[-−+]?\d+(?:,\d+)?$")
_ORD_RE = re.compile(r"^(\d+)([ºª°])$")
_POT_RE = re.compile(r"^(\d+(?:,\d+)?)(?:\^|\*\*)?([⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+|\^-?\d+)$")
_SUPER = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹⁻", "0123456789-")
_PONT_FIM = ".,;:!?…)»”\"'"
_PONT_INI = "(«“\"'"


@dataclass
class Fala:
    exibicao: list[str] = field(default_factory=list)  # tokens mostrados na legenda
    palavras: list[str] = field(default_factory=list)  # palavras enviadas à voz
    mapa: list[int] = field(default_factory=list)  # palavra falada → token exibido
    marcas: dict[str, int] = field(default_factory=dict)  # marca → índice da palavra falada
    frases: list[tuple[int, int]] = field(default_factory=list)  # [ini, fim) em palavras faladas
    pausas: dict[int, tuple[float, str]] = field(default_factory=dict)  # antes da palavra i: (segundos, "pausa"|"pensar")
    tags: dict[int, str] = field(default_factory=dict)  # antes da palavra i: "[laughs] "

    @property
    def texto(self) -> str:
        return " ".join(self.palavras)

    def com_tags(self, a: int = 0, b: int | None = None) -> str:
        """Texto falado com as indicações de interpretação (só para vozes que as entendem)."""
        b = len(self.palavras) if b is None else b
        return " ".join(self.tags.get(i, "") + self.palavras[i] for i in range(a, b))

    def texto_frase(self, i: int) -> str:
        a, b = self.frases[i]
        return " ".join(self.palavras[a:b])


def _falar_token(tok: str, anterior_num: str | None, pronuncia: dict[str, str]) -> list[str]:
    """Converte um token exibido em uma ou mais palavras faladas."""
    pre = ""
    while tok and tok[0] in _PONT_INI:
        pre, tok = pre + tok[0], tok[1:]
    pos = ""
    while tok and tok[-1] in _PONT_FIM:
        pos, tok = tok[-1] + pos, tok[:-1]
    if not tok:
        return [pre + pos] if (pre + pos).strip() else []

    if tok in pronuncia:
        falado = pronuncia[tok]
    elif tok.lower() in pronuncia:
        falado = pronuncia[tok.lower()]
    elif _NUM_RE.match(tok):
        falado = numero_falado(tok)
    elif m := _ORD_RE.match(tok):
        falado = ordinal(int(m.group(1)), fem=m.group(2) == "ª")
    elif m := _POT_RE.match(tok):
        exp = m.group(2).translate(_SUPER).lstrip("^")
        base = numero_falado(m.group(1))
        falado = f"{base} ao quadrado" if exp == "2" else f"{base} ao cubo" if exp == "3" else f"{base} elevado a {numero_falado(exp)}"
    elif anterior_num is not None and tok in UNIDADES:
        sing, plur, _ = UNIDADES[tok]
        um = anterior_num.lstrip("+") in ("1", "1,0", "-1")
        falado = sing if um else plur
    elif tok in SIMBOLOS:
        falado = SIMBOLOS[tok]
    elif len(tok) == 1 and tok.isalpha() and tok.lower() in LETRAS and tok not in ("a", "e", "o", "A", "E", "O"):
        # variável isolada: "F", "m", "a" — 'a', 'e', 'o' minúsculos são artigos/conjunções
        falado = LETRAS[tok.lower()]
    else:
        falado = tok
    partes = [p for p in falado.split() if p] or [tok]
    partes[0] = pre + partes[0]
    partes[-1] = partes[-1] + pos
    return partes


def _tokenizar(texto: str) -> list[str]:
    # separa símbolos matemáticos colados: "F=m·a" → "F = m · a"
    texto = re.sub(r"(?<=\S)([=≈≠×÷→⇒≥≤±])(?=\S)", r" \1 ", texto)
    return texto.split()


# indicação de interpretação para vozes expressivas: [laughs], [sarcastic]… (colchete simples, em inglês)
TAG_RE = re.compile(r"(?<!\[)\[[a-z][a-z ]{1,30}\](?!\])")
_DIVISOR_RE = re.compile(f"({MARCA_RE.pattern}|{PAUSA_RE.pattern}|{TAG_RE.pattern})")


def preparar(narracao: str, pronuncia: dict[str, str] | None = None) -> Fala:
    pronuncia = pronuncia or {}
    f = Fala()
    marca_pendente: list[str] = []
    pos = 0
    trechos: list[tuple[str, str]] = []  # (tipo, conteúdo)
    for m in _DIVISOR_RE.finditer(narracao):
        trechos.append(("texto", narracao[pos : m.start()]))
        trechos.append(("marca", m.group(0)))
        pos = m.end()
    trechos.append(("texto", narracao[pos:]))

    for tipo, pedaco in trechos:
        if tipo == "marca" and TAG_RE.fullmatch(pedaco):
            f.tags[len(f.palavras)] = f.tags.get(len(f.palavras), "") + pedaco + " "
            continue
        if tipo == "marca":
            if mp := PAUSA_RE.fullmatch(pedaco):
                dur = float((mp.group(2) or ("5" if mp.group(1) == "pensar" else "1")).replace(",", "."))
                antiga = f.pausas.get(len(f.palavras), (0.0, "pausa"))
                f.pausas[len(f.palavras)] = (antiga[0] + dur, "pensar" if "pensar" in (mp.group(1), antiga[1]) else "pausa")
            else:
                marca_pendente.append(MARCA_RE.fullmatch(pedaco).group(1))
            continue
        tokens = _tokenizar(pedaco)
        anterior_num: str | None = None
        ini_num = 0
        for tok in tokens:
            idx_exib = len(f.exibicao)
            f.exibicao.append(tok)
            nucleo = tok.strip(_PONT_INI + _PONT_FIM)
            faladas = _falar_token(tok, anterior_num, pronuncia)
            if anterior_num is not None and nucleo in UNIDADES and UNIDADES[nucleo][2]:
                # unidade feminina: "2 h" → "duas horas" — refala o número no feminino
                refalado = numero_falado(anterior_num, fem=True).split()
                idx_num = f.mapa[ini_num]
                f.palavras[ini_num:] = refalado
                f.mapa[ini_num:] = [idx_num] * len(refalado)
            if _NUM_RE.match(nucleo):
                anterior_num, ini_num = nucleo, len(f.palavras)
            else:
                anterior_num = None
            if not faladas:
                continue
            for nome in marca_pendente:
                f.marcas[nome] = len(f.palavras)
            marca_pendente.clear()
            for p in faladas:
                f.palavras.append(p)
                f.mapa.append(idx_exib)
    for nome in marca_pendente:  # marca no fim da narração
        f.marcas[nome] = len(f.palavras)

    # frases: corta após . ! ? … e também onde houver pausa explícita
    ini = 0
    for j, p in enumerate(f.palavras):
        fim_frase = p.endswith((".", "!", "?", "…")) or p.endswith(('."', '!"', '?"'))
        if fim_frase or (j + 1) in f.pausas or j == len(f.palavras) - 1:
            f.frases.append((ini, j + 1))
            ini = j + 1
    return f
