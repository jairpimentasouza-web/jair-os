"""Catálogo de provas e download das fontes oficiais (com cache e hash)."""
from __future__ import annotations

import hashlib
import pathlib
import urllib.request

import yaml

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CATALOGO = RAIZ / "catalogo"
CACHE = RAIZ / ".cache" / "fontes"


def carregar_catalogo() -> dict[str, dict]:
    """Devolve {prova_id: prova} com os dados da banca embutidos em cada prova."""
    provas: dict[str, dict] = {}
    for arq in sorted(CATALOGO.glob("*.yaml")):
        banca = yaml.safe_load(arq.read_text(encoding="utf-8"))
        base = {k: v for k, v in banca.items() if k != "provas"}
        for p in banca.get("provas", []):
            if p["id"] in provas:
                raise ValueError(f"prova repetida no catálogo: {p['id']}")
            provas[p["id"]] = {**base, **p, "catalogo": arq.name}
    return provas


def sha256(caminho: pathlib.Path) -> str:
    h = hashlib.sha256()
    with caminho.open("rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


def baixar(url: str) -> pathlib.Path:
    """Baixa a URL oficial para o cache (uma vez) e devolve o caminho local."""
    CACHE.mkdir(parents=True, exist_ok=True)
    nome = hashlib.sha1(url.encode()).hexdigest()[:12] + "_" + url.rsplit("/", 1)[-1]
    destino = CACHE / nome
    if destino.exists() and destino.stat().st_size > 0:
        return destino
    req = urllib.request.Request(url, headers={"User-Agent": "banco-questoes/0.1"})
    tmp = destino.with_suffix(destino.suffix + ".part")
    with urllib.request.urlopen(req, timeout=180) as r, tmp.open("wb") as f:
        while bloco := r.read(1 << 20):
            f.write(bloco)
    tmp.rename(destino)
    return destino
