"""Guarda as chaves fora do repositório, num arquivo que só o dono lê.

``python -m robo chaves`` pergunta cada uma sem mostrar na tela. O arquivo não é
criptografado: a proteção é a permissão (600) e estar fora da pasta do código.
Não usa o Chaveiro do macOS porque ele recusa acesso quando o robô roda sem
sessão gráfica (Mac na tela de login).
"""

from __future__ import annotations

import getpass
import os
import re
import sys
from pathlib import Path

#            variável               pergunta                              segredo
CAMPOS = (
    ("ELEVENLABS_API_KEY", "Chave da ElevenLabs", True),
    ("ROBO_ELEVENLABS_VOZ", "ID da sua voz na ElevenLabs", False),
    ("HEYGEN_API_KEY", "Chave da API do HeyGen", True),
    ("ROBO_HEYGEN_AVATAR", "ID do seu avatar no HeyGen", False),
)
VALOR_VALIDO = re.compile(r"[A-Za-z0-9_\-.=+/]+")


def arquivo() -> Path:
    return Path(os.environ.get("ROBO_CHAVES") or Path.home() / ".config" / "robo-videoaulas" / "chaves.env")


def ler() -> dict[str, str]:
    caminho = arquivo()
    if not caminho.exists():
        return {}
    linhas = caminho.read_text(encoding="utf-8").splitlines()
    return dict(linha.split("=", 1) for linha in linhas if "=" in linha and not linha.startswith("#"))


def carregar() -> None:
    """Põe no ambiente o que ainda não estiver lá (variável já definida ou .env têm prioridade)."""
    for nome, valor in ler().items():
        if valor and not os.environ.get(nome):
            os.environ[nome] = valor


def _salvar(valores: dict[str, str]) -> None:
    caminho = arquivo()
    caminho.parent.mkdir(parents=True, exist_ok=True)
    os.chmod(caminho.parent, 0o700)
    provisorio = caminho.with_suffix(".parcial")
    provisorio.unlink(missing_ok=True)
    fd = os.open(provisorio, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.writelines(f"{k}={v}\n" for k, v in valores.items())
    provisorio.replace(caminho)


def guardar() -> int:
    if not sys.stdin.isatty():
        print("❌ abra num Terminal do próprio Mac: aqui a chave apareceria na tela ou em registro.", file=sys.stderr)
        return 1
    valores = ler()
    print("Cole cada valor e aperte Enter. Nas chaves, NADA aparece enquanto você cola: é normal.")
    print("Enter vazio mantém o que já está guardado (ou pula).\n")
    for nome, pergunta, segredo in CAMPOS:
        estado = "já guardado" if valores.get(nome) else "ainda vazio"
        while True:
            digitado = (getpass.getpass if segredo else input)(f"{pergunta} ({estado}): ").strip()
            if not digitado:
                break
            if VALOR_VALIDO.fullmatch(digitado):
                valores[nome] = digitado
                _salvar(valores)  # salva a cada campo: fechar a janela não perde os anteriores
                print(f"  ✅ guardado ({len(digitado)} caracteres)")
                break
            print("  ⚠️  tem espaço ou caractere estranho; copie de novo só o código")
    print("\nSituação:")
    for nome, pergunta, _ in CAMPOS:
        print(f"  {'✅' if valores.get(nome) else '—'} {pergunta}")
    return 0
