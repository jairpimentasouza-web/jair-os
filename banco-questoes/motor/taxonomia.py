"""Classificação por assunto (primeira passada por palavras-chave; revisão humana ou por IA depois).

Cada assunto tem termos; vence o assunto com mais ocorrências no texto do OCR.
"""
from __future__ import annotations

import re
import unicodedata

TAXONOMIA: dict[str, dict[str, list[str]]] = {
    "Matemática": {
        "Conjuntos e funções": ["funcao", "dominio", "imagem", "injetora", "bijec", "sobrejetora", "conjunto"],
        "Polinômios e equações algébricas": ["polinomio", "raizes", "raiz", "grau", "coeficiente"],
        "Números complexos": ["complexo", "imaginaria", "argumento", "modulo de z", "conjugado"],
        "Progressões": ["progressao", "razao", "termo geral", "p.a", "p.g"],
        "Análise combinatória e probabilidade": ["probabilidade", "permutac", "combinac", "arranjo", "maneiras", "quantidade de", "anagrama", "sorteio", "bijecoes"],
        "Geometria plana": ["triangulo", "circunferencia", "poligono", "area", "angulo", "quadrilatero", "inscrito", "circunscrito"],
        "Geometria espacial": ["prisma", "piramide", "cilindro", "cone", "esfera", "volume", "tetraedro", "cubo"],
        "Geometria analítica": ["reta", "parabola", "elipse", "hiperbole", "coordenadas", "vertice", "tangente", "plano cartesiano"],
        "Trigonometria": ["seno", "cosseno", "tangente", "tan", "sen", "cos", "sec", "trigonometr"],
        "Matrizes e determinantes": ["matriz", "determinante", "sistema linear", "inversa"],
        "Logaritmos e exponenciais": ["logaritmo", "log", "exponencial"],
        "Estatística": ["media", "mediana", "moda", "desvio padrao", "frequencia"],
        "Matemática financeira": ["juros", "montante", "porcentagem", "desconto", "capital"],
    },
    "Física": {
        "Cinemática": ["velocidade", "aceleracao", "trajetoria", "lancamento", "movimento uniforme", "queda livre"],
        "Dinâmica e leis de Newton": ["forca", "atrito", "newton", "plano inclinado", "tracao", "normal"],
        "Trabalho, energia e momento": ["energia", "trabalho", "potencia", "colisao", "quantidade de movimento", "impulso", "conservacao"],
        "Gravitação": ["gravitac", "orbita", "satelite", "kepler", "planeta"],
        "Estática e hidrostática": ["equilibrio", "torque", "empuxo", "pressao", "fluido", "densidade", "hidrostat"],
        "Termologia e termodinâmica": ["temperatura", "calor", "termodin", "gas ideal", "entropia", "dilatacao", "ciclo", "isoterm", "adiabat"],
        "Ondulatória e acústica": ["onda", "frequencia", "comprimento de onda", "som", "interferencia", "difracao", "harmonico", "doppler"],
        "Óptica": ["lente", "espelho", "refracao", "reflexao", "luz", "indice de refracao", "imagem", "optic", "microscopio"],
        "Eletrostática": ["carga", "campo eletrico", "potencial eletrico", "capacitor", "coulomb"],
        "Eletrodinâmica": ["corrente", "resistor", "resistencia", "circuito", "tensao", "ohm", "gerador"],
        "Magnetismo e indução": ["campo magnetico", "inducao", "fluxo magnetico", "faraday", "lorentz", "solenoide", "ima"],
        "Física moderna": ["fotoeletr", "foton", "relativ", "quant", "eletron", "nucleo", "radioativ", "planck", "de broglie"],
    },
    "Química": {
        "Atomística e tabela periódica": ["atomo", "eletron", "orbital", "periodic", "isotopo", "configuracao eletronica"],
        "Ligações e geometria molecular": ["ligacao", "polaridade", "geometria molecular", "intermolecular", "hibridiz"],
        "Estequiometria": ["mol", "massa molar", "estequiom", "rendimento", "reagente limitante"],
        "Soluções e propriedades coligativas": ["solucao", "concentracao", "molaridade", "coligativ", "solubilidade", "diluicao"],
        "Termoquímica": ["entalpia", "termoquim", "calor de", "hess", "exotermic", "endotermic"],
        "Cinética química": ["velocidade da reacao", "catalisador", "energia de ativacao", "constante de velocidade", "ordem de reacao", "cinetic"],
        "Equilíbrio químico": ["equilibrio", "kc", "kp", "le chatelier", "ph", "poh", "tampao", "kps", "acido", "base"],
        "Eletroquímica": ["pilha", "eletrolise", "potencial de reducao", "oxirreducao", "faraday", "eletrodo", "anodo", "catodo"],
        "Química orgânica": ["organic", "carbono", "isomeria", "alcano", "alceno", "aromatic", "funcao organica", "ester", "alcool", "polimero"],
        "Gases": ["gas", "pressao parcial", "volume molar", "clapeyron"],
    },
    "Português": {
        "Interpretação de texto": ["texto", "autor", "infere", "depreende", "sentido", "argumenta"],
        "Gramática": ["concordancia", "regencia", "crase", "pronome", "verbo", "sintax", "oracao", "pontuacao"],
        "Literatura": ["romance", "poema", "modernismo", "romantismo", "realismo", "barroco", "parnasian"],
    },
    "Inglês": {
        "Interpretação de texto": ["text", "according", "author", "passage", "infer", "texto", "afirmar", "depreende"],
        "Vocabulário e gramática": ["word", "synonym", "meaning", "refers to", "refers", "verb", "tense", "substitu", "significado", "sentido"],
    },
}


def _plano(s: str) -> str:
    s = "".join(c for c in unicodedata.normalize("NFD", s.lower()) if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s)


def classificar(disciplina: str | None, texto: str) -> dict:
    """{'assunto': melhor assunto ou None, 'topicos': assuntos com pontuação}."""
    if not disciplina or disciplina not in TAXONOMIA:
        return {"assunto": None, "topicos": []}
    t = _plano(texto)
    notas = []
    for assunto, termos in TAXONOMIA[disciplina].items():
        n = sum(len(re.findall(r"\b" + re.escape(termo), t)) for termo in termos)
        if n:
            notas.append((n, assunto))
    notas.sort(reverse=True)
    return {"assunto": notas[0][1] if notas else None, "topicos": [a for _, a in notas[:3]]}
