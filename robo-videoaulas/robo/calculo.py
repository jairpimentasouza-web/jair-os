"""Cálculo determinístico: variáveis do roteiro e expressões ``{{...}}``.

Regra de ouro do Jair OS para física: todo número que aparece na tela ou na
fala sai daqui, de uma conta reprodutível, e não da imaginação de um modelo.
"""

from __future__ import annotations

import ast
import math
import operator
import re
from typing import Any

_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
    ast.Mod: operator.mod,
    ast.FloorDiv: operator.floordiv,
    ast.USub: operator.neg,
    ast.UAdd: operator.pos,
}

_FUNCS: dict[str, Any] = {
    n: getattr(math, n)
    for n in (
        "sin cos tan asin acos atan atan2 sinh cosh tanh exp log log10 log2 sqrt "
        "floor ceil degrees radians hypot fabs"
    ).split()
}
_FUNCS.update({"abs": abs, "min": min, "max": max, "round": round, "sen": math.sin, "tg": math.tan, "ln": math.log})
_CONST = {"pi": math.pi, "e": math.e, "g0": 9.80665}


class ErroCalculo(ValueError):
    pass


def avaliar(expr: str | float | int, nomes: dict[str, Any] | None = None) -> float:
    """Avalia uma expressão aritmética com segurança (sem eval)."""
    if isinstance(expr, (int, float)):
        return expr
    ambiente = {**_CONST, **(nomes or {})}
    try:
        arvore = ast.parse(str(expr).replace("^", "**"), mode="eval")
    except SyntaxError as e:
        raise ErroCalculo(f"expressão inválida {expr!r}: {e.msg}") from None

    def ev(n: ast.AST) -> Any:
        if isinstance(n, ast.Expression):
            return ev(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, (int, float)):
            return n.value
        if isinstance(n, ast.Name):
            if n.id in ambiente:
                return ambiente[n.id]
            raise ErroCalculo(f"nome desconhecido {n.id!r} em {expr!r}")
        if isinstance(n, ast.BinOp) and type(n.op) in _OPS:
            return _OPS[type(n.op)](ev(n.left), ev(n.right))
        if isinstance(n, ast.UnaryOp) and type(n.op) in _OPS:
            return _OPS[type(n.op)](ev(n.operand))
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in _FUNCS and not n.keywords:
            return _FUNCS[n.func.id](*[ev(a) for a in n.args])
        raise ErroCalculo(f"construção não permitida em {expr!r}")

    return ev(arvore)


def avaliar_variaveis(defs: dict[str, Any]) -> dict[str, float]:
    """Resolve variáveis que podem depender umas das outras, em qualquer ordem."""
    pendentes = dict(defs)
    valores: dict[str, float] = {}
    for _ in range(len(pendentes) + 1):
        progresso = False
        for nome, expr in list(pendentes.items()):
            try:
                valores[nome] = avaliar(expr, valores)
            except ErroCalculo as e:
                if "nome desconhecido" in str(e):
                    continue
                raise
            del pendentes[nome]
            progresso = True
        if not pendentes:
            return valores
        if not progresso:
            break
    raise ErroCalculo(f"não consegui resolver as variáveis: {sorted(pendentes)} (dependência circular ou nome inexistente)")


def formatar(valor: float, fmt: str | None = None) -> str:
    """Formata no padrão brasileiro: vírgula decimal, sem zeros inúteis."""
    if fmt:
        s = format(valor, fmt)
    elif float(valor).is_integer():
        s = str(int(valor))
    else:
        s = f"{valor:.4g}" if abs(valor) < 1e5 else f"{valor:.6g}"
        if "e" in s:
            s = f"{valor:.3f}".rstrip("0").rstrip(".")
    # milhar com ponto só quando não é notação científica
    if "e" not in s and "," not in s:
        inteiro, _, dec = s.partition(".")
        sinal = "-" if inteiro.startswith("-") else ""
        inteiro = inteiro.lstrip("-")
        if len(inteiro) > 4:
            inteiro = f"{int(inteiro):,}".replace(",", ".")
        s = sinal + inteiro + ("," + dec if dec else "")
    return s


_SUB_RE = re.compile(r"\{\{\s*([^{}:]+?)\s*(?::\s*([^{}]+?)\s*)?\}\}")


def substituir_texto(texto: str, valores: dict[str, float]) -> str:
    def troca(m: re.Match[str]) -> str:
        return formatar(avaliar(m.group(1), valores), m.group(2))

    return _SUB_RE.sub(troca, texto)


def substituir_variaveis(dado: Any, valores: dict[str, float]) -> Any:
    """Aplica ``{{expr}}`` / ``{{expr:.2f}}`` recursivamente em strings.

    Campos chamados ``expr`` (funções de gráfico) ficam intactos: são
    avaliados depois, ponto a ponto.
    """
    if isinstance(dado, str):
        return substituir_texto(dado, valores)
    if isinstance(dado, list):
        return [substituir_variaveis(x, valores) for x in dado]
    if isinstance(dado, dict):
        return {
            k: (v if k in ("expr", "variaveis") else substituir_variaveis(v, valores)) for k, v in dado.items()
        }
    return dado


def amostrar(expr: str, var: str, ini: float, fim: float, valores: dict[str, float], n: int = 240) -> list[list[float]]:
    """Amostra y = f(var) para o gráfico. Pontos indefinidos viram quebras (None)."""
    pts: list[list[float]] = []
    for i in range(n + 1):
        x = ini + (fim - ini) * i / n
        try:
            y = float(avaliar(expr, {**valores, var: x}))
            if math.isnan(y) or math.isinf(y):
                raise ValueError
            pts.append([x, y])
        except (ValueError, ZeroDivisionError, OverflowError):
            pts.append([x, None])  # type: ignore[list-item]
    return pts
