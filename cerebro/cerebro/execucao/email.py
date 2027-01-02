"""E-mail de verdade pelo Gmail: enviar (SMTP) e ler os não lidos (IMAP).

Usa uma **senha de app** do Google (myaccount.google.com/apppasswords), guardada só
no ``~/.jos-cerebro/config.yaml`` do computador. Sem ela, o Jarvis continua abrindo
o rascunho no Gmail para você enviar.

Enviar é sempre R3: o Jarvis lê em voz alta para quem vai, o assunto e o texto, e só
envia depois do "sim".
"""
from __future__ import annotations

import email
import email.header
import email.utils
import imaplib
import re
import smtplib
import ssl
from email.message import EmailMessage
from typing import Any, Dict, List, Optional

_RX_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")

# Como as pessoas ditam um endereço: "joao ponto silva arroba gmail ponto com"
_DITADO = [
    (r"\s*\barroba\b\s*", "@"),
    (r"\s*\bponto com ponto br\b", ".com.br"),
    (r"\s*\bponto com\b", ".com"),
    (r"\s*\bponto br\b", ".br"),
    (r"\s*\bponto org\b", ".org"),
    (r"\s*\bponto edu\b", ".edu"),
    (r"\s*\bponto gov\b", ".gov"),
    (r"\s*\bponto net\b", ".net"),
    (r"\s*\bponto\b\s*", "."),
    (r"\s*\b(?:underline|underscore|sublinhado)\b\s*", "_"),
    (r"\s*\b(?:hifen|traco|tracinho)\b\s*", "-"),
]
_DOMINIOS_FALADOS = {"g mail": "gmail", "gemail": "gmail", "jimeil": "gmail", "hotmeil": "hotmail", "hot mail": "hotmail",
                     "out look": "outlook", "iahu": "yahoo", "yarru": "yahoo"}


def email_ditado(texto: str) -> str:
    """Extrai um endereço de e-mail escrito ou ditado ("rafa arroba gmail ponto com")."""
    s = str(texto or "").strip()
    m = _RX_EMAIL.search(s)
    if m:
        return m.group(0).lower()
    s = s.lower()
    if "arroba" not in s and "@" not in s:
        return ""
    for falado, certo in _DOMINIOS_FALADOS.items():
        s = s.replace(falado, certo)
    for rx, troca in _DITADO:
        s = re.sub(rx, troca, s)
    # "para o rafa.moura@gmail.com" → usuário é a última palavra antes do @
    antes, _, depois = s.partition("@")
    palavras = antes.split()
    usuario = palavras[-1] if palavras else ""
    dominio = re.split(r"\s", depois.strip(), maxsplit=1)[0] if depois.strip() else ""
    cand = "%s@%s" % (usuario, dominio)
    m = _RX_EMAIL.fullmatch(cand)
    return cand if m else ""


_PALAVRAS_SOLTAS = {"a", "o", "as", "os", "as", "de", "do", "da", "dos", "das", "e", "que", "com", "em", "no", "na", "para",
                    "pra", "pro", "por", "um", "uma", "ao", "aos", "mas", "se", "porque", "meu", "minha"}


def dobrar_simples(p: str) -> str:
    import unicodedata
    s = unicodedata.normalize("NFD", p.lower().strip(".,;:!?"))
    return "".join(c for c in s if unicodedata.category(c) != "Mn")


def _sem_que(s: str) -> str:
    return re.sub(r"^(?:que|de que)\s+", "", s.strip(), flags=re.I)


def separar_assunto(texto: str) -> Dict[str, str]:
    """"assunto reunião de sexta dizendo que vou atrasar" → assunto + corpo."""
    t = str(texto or "").strip()
    m = re.match(r"^(?:com o |o )?assunto[:\s]+(.+?)\s+(?:dizendo|falando|e o texto|com o texto|texto|e diz|que diz)[:\s]+(.+)$", t, re.I)
    if m:
        return {"assunto": _maiuscula(m.group(1)), "corpo": _maiuscula(_sem_que(m.group(2)))}
    m = re.match(r"^(?:com o |o )?assunto[:\s]+(.+)$", t, re.I)
    if m:
        return {"assunto": _maiuscula(m.group(1)), "corpo": ""}
    corpo = _maiuscula(_sem_que(t))
    palavras = corpo.split()[:7]
    while len(palavras) > 2 and dobrar_simples(palavras[-1]) in _PALAVRAS_SOLTAS:
        palavras.pop()
    assunto = " ".join(palavras)
    return {"assunto": assunto.rstrip(".,;:!?"), "corpo": corpo}


def _maiuscula(s: str) -> str:
    s = s.strip()
    return s[:1].upper() + s[1:] if s else s


def _decodificar(valor: Optional[str]) -> str:
    if not valor:
        return ""
    partes = []
    for bruto, cod in email.header.decode_header(valor):
        if isinstance(bruto, bytes):
            partes.append(bruto.decode(cod or "utf-8", errors="replace"))
        else:
            partes.append(bruto)
    return re.sub(r"\s+", " ", "".join(partes)).strip()


class ServicoEmail:
    def __init__(self, usuario: str = "", senha_app: str = "", nome: str = "", smtp: str = "smtp.gmail.com",
                 porta_smtp: int = 465, imap: str = "imap.gmail.com", assinatura: str = "", timeout: float = 25.0) -> None:
        self.usuario = (usuario or "").strip()
        self.senha = re.sub(r"\s+", "", senha_app or "")  # o Google mostra a senha de app em blocos de 4
        self.nome = nome
        self.smtp = smtp
        self.porta_smtp = int(porta_smtp)
        self.imap = imap
        self.assinatura = assinatura
        self.timeout = timeout

    @classmethod
    def da_config(cls, cfg) -> "ServicoEmail":
        return cls(cfg.email_usuario, cfg.email_senha_app, cfg.email_nome or cfg.nome_usuario, cfg.email_smtp,
                   cfg.email_porta_smtp, cfg.email_imap, cfg.email_assinatura)

    @property
    def configurado(self) -> bool:
        return bool(self.usuario and self.senha)

    def montar(self, para: str, assunto: str, corpo: str) -> EmailMessage:
        msg = EmailMessage()
        msg["From"] = email.utils.formataddr((self.nome, self.usuario)) if self.nome else self.usuario
        msg["To"] = para
        msg["Subject"] = assunto or "(sem assunto)"
        msg["Date"] = email.utils.formatdate(localtime=True)
        msg["Message-ID"] = email.utils.make_msgid(domain=self.usuario.split("@")[-1] or None)
        texto = corpo.strip()
        if self.assinatura:
            texto += "\n\n" + self.assinatura
        msg.set_content(texto + "\n")
        return msg

    def enviar(self, para: str, assunto: str, corpo: str) -> Dict[str, Any]:
        if not self.configurado:
            raise RuntimeError("e-mail não configurado (rode: python -m cerebro configurar-email)")
        if not _RX_EMAIL.fullmatch(para or ""):
            raise RuntimeError("endereço inválido: %s" % para)
        msg = self.montar(para, assunto, corpo)
        with smtplib.SMTP_SSL(self.smtp, self.porta_smtp, context=ssl.create_default_context(), timeout=self.timeout) as s:
            s.login(self.usuario, self.senha)
            s.send_message(msg)
        return {"ok": True, "para": para, "assunto": msg["Subject"], "id": msg["Message-ID"]}

    def nao_lidos(self, limite: int = 5) -> Dict[str, Any]:
        if not self.configurado:
            raise RuntimeError("e-mail não configurado")
        with imaplib.IMAP4_SSL(self.imap, ssl_context=ssl.create_default_context(), timeout=self.timeout) as m:
            m.login(self.usuario, self.senha)
            m.select("INBOX", readonly=True)  # só olha: não marca nada como lido
            _, dados = m.search(None, "UNSEEN")
            ids = (dados[0] or b"").split()
            itens: List[Dict[str, str]] = []
            for i in reversed(ids[-limite:]):
                _, partes = m.fetch(i, "(BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE)])")
                bruto = next((p[1] for p in partes if isinstance(p, tuple)), b"")
                cab = email.message_from_bytes(bruto)
                nome, endereco = email.utils.parseaddr(_decodificar(cab.get("From")))
                itens.append({"de": nome or endereco, "email": endereco, "assunto": _decodificar(cab.get("Subject"))})
        return {"ok": True, "total": len(ids), "itens": itens}

    def testar(self) -> None:
        with smtplib.SMTP_SSL(self.smtp, self.porta_smtp, context=ssl.create_default_context(), timeout=self.timeout) as s:
            s.login(self.usuario, self.senha)


class EmailSimulado(ServicoEmail):
    """Para testes: guarda o que seria enviado."""

    def __init__(self, nao_lidos: Optional[List[Dict[str, str]]] = None) -> None:
        super().__init__("jarvis@exemplo.com", "senha", "Jair")
        self.enviados: List[Dict[str, str]] = []
        self._nao_lidos = nao_lidos or []

    def enviar(self, para: str, assunto: str, corpo: str) -> Dict[str, Any]:
        self.enviados.append({"para": para, "assunto": assunto, "corpo": corpo})
        return {"ok": True, "para": para, "assunto": assunto}

    def nao_lidos(self, limite: int = 5) -> Dict[str, Any]:
        return {"ok": True, "total": len(self._nao_lidos), "itens": self._nao_lidos[:limite]}
