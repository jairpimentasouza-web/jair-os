"""Guarda as chaves fora do repositório, num arquivo que só o dono lê.

``python -m robo chaves`` pergunta cada uma sem mostrar na tela. O arquivo não é
criptografado: a proteção é a permissão (600) e estar fora da pasta do código.
Não usa o Chaveiro do macOS porque ele recusa acesso quando o robô roda sem
sessão gráfica (Mac na tela de login).
"""

from __future__ import annotations

import base64
import getpass
import os
import re
import subprocess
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


# ------------------------------------------- chaves digitadas em outro PC ---
# O outro computador cifra com a chave pública; só este Mac tem a privada.

def _par() -> Path:
    return arquivo().with_name("transporte.pem")


def preparar_envio() -> str:
    """Cria o par (uma vez) e devolve a chave pública no formato do .NET/PowerShell."""
    par = _par()
    if not par.exists():
        par.parent.mkdir(parents=True, exist_ok=True)
        os.chmod(par.parent, 0o700)
        antes = os.umask(0o077)
        try:
            subprocess.run(["openssl", "genrsa", "-out", str(par), "3072"], check=True, capture_output=True)
        finally:
            os.umask(antes)
    r = subprocess.run(["openssl", "rsa", "-in", str(par), "-noout", "-modulus"], check=True, capture_output=True, text=True)
    modulo = base64.b64encode(bytes.fromhex(r.stdout.strip().split("=", 1)[1])).decode()
    return f"<RSAKeyValue><Modulus>{modulo}</Modulus><Exponent>AQAB</Exponent></RSAKeyValue>"


def importar(caminho: str | Path) -> list[str]:
    """Decifra o arquivo vindo do outro PC, junta às chaves guardadas e apaga o arquivo."""
    caminho = Path(caminho)
    nomes = {nome for nome, _, _ in CAMPOS}
    valores, novos = ler(), []
    for linha in caminho.read_text(encoding="utf-8-sig").split():
        nome, _, cifrado = linha.partition("=")
        if nome not in nomes:
            continue
        r = subprocess.run(["openssl", "pkeyutl", "-decrypt", "-inkey", str(_par()), "-pkeyopt", "rsa_padding_mode:oaep"],
                           input=base64.b64decode(cifrado), capture_output=True)
        texto = r.stdout.decode("utf-8", errors="replace")
        if r.returncode != 0 or not VALOR_VALIDO.fullmatch(texto):
            raise ValueError(f"não consegui abrir {nome}: refaça o envio")
        valores[nome] = texto
        novos.append(nome)
    _salvar(valores)
    caminho.unlink()
    return novos
