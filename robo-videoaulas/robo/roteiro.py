"""Esquema do roteiro de uma videoaula e carregamento/validação.

O roteiro é um YAML legível por humanos e gerável por IA. Ele separa:
  * o que é FALADO (``narracao``, com marcas de sincronia ``[[nome]]``);
  * o que é MOSTRADO (``elementos``, que entram no instante de uma marca);
  * os NÚMEROS (``variaveis``), calculados pelo robô — nunca inventados pela IA.
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from robo.calculo import avaliar_variaveis, substituir_variaveis

MARCA_RE = re.compile(r"\[\[(?!pausa\b|pensar\b)([a-zA-Z0-9_\-]+)\]\]")
# pausas: [[pausa]] (1 s), [[pausa:2.5]], [[pensar:5]] (silêncio + contagem regressiva na tela)
PAUSA_RE = re.compile(r"\[\[(pausa|pensar)(?::\s*(\d+(?:[.,]\d+)?))?\]\]")

TIPOS_ELEMENTO = {
    "titulo": {"texto"},
    "texto": {"texto"},
    "topicos": {"itens"},
    "formula": {"latex"},
    "passos": {"linhas"},
    "grafico": {"funcoes"},
    "diagrama": {"formas"},
    "destaque": {"valor"},
    "quiz": {"pergunta", "alternativas", "correta"},
    "imagem": set(),
    "video": {"arquivo"},
    "codigo": {"codigo"},
    "personagem": set(),
    "experimento": {"modelo"},
    "enunciado": {"texto"},
}


class Voz(BaseModel):
    model_config = ConfigDict(extra="forbid")
    provedor: Literal["kokoro", "elevenlabs", "openai", "gemini"] = "kokoro"
    voz: str | None = None
    modelo: str | None = None
    velocidade: float = 1.0
    estilo: str | None = Field(
        default=None,
        description="Instrução de interpretação (OpenAI/Gemini) ou tag de emoção (ElevenLabs v3+).",
    )
    estabilidade: float | None = None
    similaridade: float | None = None
    exagero: float | None = Field(default=None, description="'style' da ElevenLabs, 0–1")
    pausa_entre_frases: float = Field(default=0.5, description="respiro entre frases (s)")
    pausa_pergunta: float = Field(default=0.9, description="respiro depois de uma pergunta (s)")
    pausa_dois_pontos: float = Field(default=0.6, description="respiro depois de ':' (s)")


class Visual(BaseModel):
    model_config = ConfigDict(extra="forbid")
    tema: Literal["escuro", "claro", "quadro", "ceja"] = "escuro"
    cor_destaque: str = "#FFB020"
    cor_secundaria: str = "#4FD1C5"
    largura: int = 1920
    altura: int = 1080
    fps: int = 30
    legendas: bool = True
    marca: str | None = Field(default=None, description="Texto discreto no canto (ex.: Prof. Jair Pimenta)")
    logo: str | None = None
    fonte: str = "Inter"


class Audio(BaseModel):
    model_config = ConfigDict(extra="forbid")
    musica: str | None = None
    volume_musica: float = 0.10
    alvo_lufs: float = -14.0
    folga_inicio: float = 0.45
    folga_fim: float = 0.85


class Elemento(BaseModel):
    """Um elemento visual. Campos específicos de cada tipo ficam como extras."""

    model_config = ConfigDict(extra="allow")
    tipo: str
    em: str | float | None = Field(default=None, description="Marca [[nome]] ou segundos da cena")
    ate: str | float | None = None
    area: Literal["centro", "esquerda", "direita", "cheio", "topo", "baixo"] = "centro"
    anim: str | None = None
    id: str | None = None

    @model_validator(mode="after")
    def _campos_do_tipo(self) -> "Elemento":
        if self.tipo not in TIPOS_ELEMENTO:
            raise ValueError(f"tipo de elemento desconhecido: {self.tipo!r} (use {sorted(TIPOS_ELEMENTO)})")
        faltando = TIPOS_ELEMENTO[self.tipo] - set((self.model_extra or {}).keys())
        if faltando:
            raise ValueError(f"elemento {self.tipo!r} sem campo(s) obrigatório(s): {sorted(faltando)}")
        if self.tipo == "imagem" and not ({"arquivo", "gerar"} & set((self.model_extra or {}).keys())):
            raise ValueError("elemento 'imagem' precisa de 'arquivo' ou 'gerar'")
        return self

    def extra(self, chave: str, padrao: Any = None) -> Any:
        return (self.model_extra or {}).get(chave, padrao)


class Cena(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    titulo: str | None = None
    layout: Literal["padrao", "titulo", "secao", "dividido", "cheio", "manim"] = "padrao"
    selo: str | None = Field(default=None, description="Etiqueta curta acima do título (ex.: EXPERIMENTO)")
    subtitulo: str | None = None
    narracao: str
    elementos: list[Elemento] = Field(default_factory=list)
    fundo: str | None = None
    avatar: bool = Field(default=False, description="Mostra o avatar do professor nesta cena (pago; só na versão final)")
    duracao_minima: float | None = None
    manim: dict[str, Any] | None = Field(default=None, description="{arquivo, classe} para layout manim")
    notas: str | None = None

    @field_validator("id")
    @classmethod
    def _id_valido(cls, v: str) -> str:
        if not re.fullmatch(r"[a-z0-9][a-z0-9_\-]*", v):
            raise ValueError("id da cena deve usar só minúsculas, números, '-' e '_'")
        return v

    def marcas(self) -> list[str]:
        return MARCA_RE.findall(self.narracao)


class Roteiro(BaseModel):
    model_config = ConfigDict(extra="forbid")
    titulo: str
    subtitulo: str | None = None
    autor: str | None = None
    disciplina: str | None = None
    publico: str | None = None
    voz: Voz = Field(default_factory=Voz)
    visual: Visual = Field(default_factory=Visual)
    audio: Audio = Field(default_factory=Audio)
    pronuncia: dict[str, str] = Field(default_factory=dict)
    variaveis: dict[str, Any] = Field(default_factory=dict)
    cenas: list[Cena]

    @model_validator(mode="after")
    def _consistencia(self) -> "Roteiro":
        ids = [c.id for c in self.cenas]
        dup = {i for i in ids if ids.count(i) > 1}
        if dup:
            raise ValueError(f"ids de cena repetidos: {sorted(dup)}")
        for c in self.cenas:
            marcas = c.marcas()
            dup_m = {m for m in marcas if marcas.count(m) > 1}
            if dup_m:
                raise ValueError(f"cena {c.id}: marca(s) repetida(s) {sorted(dup_m)}")
            for el in c.elementos:
                for ref in _refs_de_marca(el):
                    if ref not in marcas:
                        raise ValueError(
                            f"cena {c.id}: elemento {el.tipo!r} usa a marca [[{ref}]], que não aparece na narração"
                        )
        return self


def _refs_de_marca(el: Elemento) -> list[str]:
    refs = []
    for v in (el.em, el.ate):
        if isinstance(v, str):
            refs.append(v)
    # sub-itens com marca própria (topicos, passos, destaques de fórmula, formas, revelar)
    for chave in ("itens", "linhas", "destacar", "formas", "pontos", "funcoes", "poses", "baloes", "eventos", "dados"):
        for item in el.extra(chave, []) or []:
            if isinstance(item, dict):
                for k in ("em", "ate"):
                    if isinstance(item.get(k), str):
                        refs.append(item[k])
    for chave in ("revelar_em", "iniciar_em", "pergunta_em"):
        if isinstance(el.extra(chave), str):
            refs.append(el.extra(chave))
    return refs


def carregar(caminho: str | Path) -> tuple[Roteiro, dict[str, Any]]:
    """Lê o YAML, calcula as variáveis e substitui ``{{expr}}`` em todo o texto.

    Retorna o roteiro validado e o dicionário de variáveis calculadas.
    """
    caminho = Path(caminho)
    bruto = yaml.safe_load(caminho.read_text(encoding="utf-8"))
    return de_dados(bruto, base=caminho.parent)


def de_dados(bruto: dict[str, Any], base: Path | None = None) -> tuple[Roteiro, dict[str, Any]]:
    valores = avaliar_variaveis(bruto.get("variaveis") or {})
    tratado = substituir_variaveis(bruto, valores)
    roteiro = Roteiro.model_validate(tratado)
    if base is not None:
        _resolver_caminhos(roteiro, base)
    return roteiro, valores


def _resolver_caminhos(r: Roteiro, base: Path) -> None:
    def abs_(p: str | None) -> str | None:
        if not p or p.startswith(("http://", "https://")) or Path(p).is_absolute():
            return p
        return str((base / p).resolve())

    r.audio.musica = abs_(r.audio.musica)
    r.visual.logo = abs_(r.visual.logo)
    for c in r.cenas:
        c.fundo = abs_(c.fundo) if c.fundo and not c.fundo.startswith("#") else c.fundo
        if c.manim and c.manim.get("arquivo"):
            c.manim["arquivo"] = abs_(c.manim["arquivo"])
        for el in c.elementos:
            if el.model_extra and el.model_extra.get("arquivo"):
                el.model_extra["arquivo"] = abs_(el.model_extra["arquivo"])
