"""Cenas em Manim (opcional) para animações matemáticas sofisticadas.

No roteiro:
  - id: derivada
    layout: manim
    manim: { arquivo: cenas_manim/derivada.py, classe: Derivada }
    narracao: "..."

O script Manim lê do ambiente:
  ROBO_DURACAO   duração total da cena (s) — termine a animação nesse tempo
  ROBO_MARCAS    JSON {marca: segundo} — use para sincronizar com a fala
Exemplo:  marcas = json.loads(os.environ["ROBO_MARCAS"]); self.wait(marcas["reta"] - self.renderer.time)
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

from robo.roteiro import Cena, Roteiro
from robo.voz import NarracaoCena


def renderizar_manim(cena: Cena, narr: NarracaoCena, duracao: float, cabeca: float, pasta: Path, roteiro: Roteiro) -> Path:
    if not shutil.which("manim"):
        raise RuntimeError("Manim não instalado (pip install manim) — necessário para cenas com layout: manim")
    if not cena.manim or not cena.manim.get("arquivo") or not cena.manim.get("classe"):
        raise RuntimeError(f"cena {cena.id}: informe manim: {{arquivo, classe}}")
    pasta.mkdir(parents=True, exist_ok=True)
    marcas = {m: round(cabeca + narr.tempo_marca(m), 3) for m in narr.marcas}
    destino = pasta / f"{cena.id}.mp4"
    env = {**os.environ, "ROBO_DURACAO": str(duracao), "ROBO_MARCAS": json.dumps(marcas)}
    v = roteiro.visual
    cmd = ["manim", "render", "-q", "h", "--fps", str(v.fps), "-r", f"{v.largura},{v.altura}", "--media_dir", str(pasta / "midia"),
           "-o", destino.stem, cena.manim["arquivo"], cena.manim["classe"]]
    r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"Manim falhou na cena {cena.id}:\n{r.stderr[-1500:]}")
    gerado = next((pasta / "midia").rglob(f"{destino.stem}.mp4"), None)
    if not gerado:
        raise RuntimeError("Manim não gerou o vídeo esperado")
    shutil.copy(gerado, destino)
    return destino
