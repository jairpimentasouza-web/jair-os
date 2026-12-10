"""Cliente da fila de computadores do Jair OS (``jairo-desktop-agent-api``) para o Jarvis.

O PC do Jarvis é pareado uma vez (código de pareamento do Jair OS) e guarda o próprio
``device_id`` e ``device_token`` em ``~/.jos-cerebro/dispositivo_jarvis.json``. Nada disso vai
para o Git. Com essas credenciais ele:

* busca pedidos (``op=poll``; o servidor segura a conexão por até 10 s quando não há nada);
* devolve o resultado (``op=result``) e avisa a porta de entrada do Telegram (callback);
* lê a rotina do dia e manda avisos ao Jair (ações ``jarvis_rotina`` e ``jarvis_enviar`` da porta
  de entrada), sem precisar do token do bot nem de segredo interno do Jair OS no PC.
"""
from __future__ import annotations

import json
import os
import platform
import socket
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

BASE_PADRAO = "https://zfbcvoaxgswjsgbavobp.supabase.co/functions/v1"
AGENTE = "JairoOSDesktop/2.0 jos-cerebro-jarvis/1.0"   # a API exige um agente "moderno" (2.x)
CAPACIDADES = ["jarvis_command"]
VERSAO = "jarvis-telegram-1.0.0"


class ErroFila(RuntimeError):
    pass


def _base() -> str:
    return (os.environ.get("JOS_FUNCOES_URL") or BASE_PADRAO).rstrip("/")


def _http(metodo: str, url: str, corpo: Optional[Dict[str, Any]] = None, cab: Optional[Dict[str, str]] = None,
          timeout: float = 30.0) -> Tuple[int, Any]:
    dados = json.dumps(corpo).encode() if corpo is not None else None
    h = {"user-agent": AGENTE, "accept": "application/json"}
    if dados is not None:
        h["content-type"] = "application/json"
    h.update(cab or {})
    req = urllib.request.Request(url, data=dados, headers=h, method=metodo)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            bruto = r.read().decode("utf-8", "replace")
            status = r.status
    except urllib.error.HTTPError as e:
        bruto = e.read().decode("utf-8", "replace")
        status = e.code
    except (urllib.error.URLError, OSError) as e:
        raise ErroFila("Jair OS inacessível: %s" % e) from e
    try:
        return status, json.loads(bruto) if bruto.strip() else {}
    except ValueError:
        return status, {"bruto": bruto[:300]}


class Dispositivo:
    """Credenciais do PC do Jarvis na fila do Jair OS."""

    def __init__(self, arquivo: Path, device_id: str = "", device_token: str = "", api_url: str = "",
                 nome: str = "") -> None:
        self.arquivo = Path(arquivo)
        self.device_id = device_id
        self.device_token = device_token
        self.api_url = api_url or (_base() + "/jairo-desktop-agent-api")
        self.nome = nome

    @property
    def pareado(self) -> bool:
        return bool(self.device_id and self.device_token)

    @property
    def porta_url(self) -> str:
        """Porta de entrada do Telegram (mesmo projeto da API de dispositivos)."""
        return self.api_url.rsplit("/", 1)[0] + "/jair-os-telegram-v8-bootstrap"

    @classmethod
    def carregar(cls, arquivo: Path) -> "Dispositivo":
        arquivo = Path(arquivo)
        d: Dict[str, Any] = {}
        if arquivo.exists():
            try:
                d = json.loads(arquivo.read_text(encoding="utf-8-sig"))
            except ValueError:
                d = {}
        return cls(arquivo, str(d.get("device_id") or ""), str(d.get("device_token") or ""),
                   str(d.get("api_url") or ""), str(d.get("nome") or ""))

    def salvar(self) -> None:
        self.arquivo.parent.mkdir(parents=True, exist_ok=True)
        self.arquivo.write_text(json.dumps({"device_id": self.device_id, "device_token": self.device_token,
                                            "api_url": self.api_url, "nome": self.nome}, indent=2), encoding="utf-8")
        try:
            os.chmod(self.arquivo, 0o600)
        except OSError:
            pass

    def cabecalhos(self) -> Dict[str, str]:
        if not self.pareado:
            raise ErroFila("Jarvis ainda não pareado com o Jair OS (rode: python -m cerebro telegram parear CODIGO)")
        return {"x-jairo-device-id": self.device_id, "x-jairo-device-token": self.device_token}


class ClienteFila:
    def __init__(self, dispositivo: Dispositivo, http=_http) -> None:
        self.disp = dispositivo
        self._http = http

    # ------------------------------------------------------------ pareamento
    def parear(self, codigo: str, nome: str = "") -> Dispositivo:
        nome = nome or "Jarvis — %s" % (socket.gethostname() or platform.node() or "PC")
        status, r = self._http("POST", self.disp.api_url + "?op=fleet_pair", {
            "code": codigo.strip().upper(), "device_name": nome[:120],
            "platform": {"Darwin": "macos", "Windows": "windows"}.get(platform.system(), "linux"),
            "agent_version": VERSAO, "capabilities": CAPACIDADES, "installer_version": VERSAO,
            "hostname": socket.gethostname()})
        if status != 200 or not r.get("device_token"):
            raise ErroFila("pareamento recusado: %s" % (r.get("error") or status))
        self.disp.device_id = str(r["device_id"])
        self.disp.device_token = str(r["device_token"])
        self.disp.nome = str(r.get("device_name") or nome)
        # O fleet_pair devolve a URL interna do runtime (http://<ref>.supabase.co/<slug>, sem /functions/v1),
        # que não funciona de fora: só aceita uma URL pública https completa.
        api = str(r.get("api_url") or "")
        if api.startswith("https://") and "/functions/v1/" in api:
            self.disp.api_url = api
        self.disp.salvar()
        return self.disp

    # ------------------------------------------------------------------ fila
    def batimento(self) -> Dict[str, Any]:
        status, r = self._http("POST", self.disp.api_url + "?op=heartbeat",
                               {"agent_version": VERSAO, "metadata": {"jarvis": True}}, self.disp.cabecalhos())
        if status != 200:
            raise ErroFila("heartbeat recusado: %s" % (r.get("error") or status))
        return r

    def proximo(self) -> Optional[Dict[str, Any]]:
        status, r = self._http("GET", self.disp.api_url + "?op=poll", None, self.disp.cabecalhos(), timeout=40.0)
        if status == 401:
            raise ErroFila("dispositivo recusado pelo Jair OS (token revogado?): pareie de novo")
        if status != 200:
            raise ErroFila("poll falhou: %s" % (r.get("error") or status))
        return r.get("task")

    def resultado(self, tarefa: Dict[str, Any], status: str, resultado: Any = None, erro: str = "") -> Dict[str, Any]:
        corpo = {"task_id": tarefa["id"], "status": status, "result": resultado, "error": erro or None,
                 "claim_token": tarefa.get("claim_token")}
        st, r = self._http("POST", self.disp.api_url + "?op=result", corpo, self.disp.cabecalhos())
        if st != 200:
            raise ErroFila("resultado recusado: %s" % (r.get("error") or st))
        return r

    def avisar_porta(self, tarefa: Dict[str, Any]) -> Dict[str, Any]:
        """Chama o callback da porta de entrada, que manda a resposta no chat."""
        p = tarefa.get("payload") or {}
        url, tok = p.get("callback_url"), p.get("callback_token")
        if not url or not tok:
            return {"ok": False, "motivo": "sem callback"}
        st, r = self._http("POST", url, {"task_id": tarefa["id"], "callback_token": tok})
        if st != 200:
            raise ErroFila("callback recusado: %s" % (r.get("error") or st))
        return r

    # ------------------------------------------------- rotina e envio (porta)
    def _porta(self, corpo: Dict[str, Any]) -> Dict[str, Any]:
        st, r = self._http("POST", self.disp.porta_url, corpo, self.disp.cabecalhos(), timeout=40.0)
        if st != 200 or not r.get("ok"):
            raise ErroFila("Jair OS recusou %s: %s" % (corpo.get("action"), r.get("error") or st))
        return r

    def rotina(self, deslocamento: int = 0, modo: str = "view") -> str:
        """Visão do dia da Central do Jair OS: agenda (Google + ProfGestor), tarefas, contas."""
        return str(self._porta({"action": "jarvis_rotina", "offset": int(deslocamento), "mode": modo}).get("text") or "")

    def encaminhar(self, maquina: str, texto: str) -> Dict[str, Any]:
        """Põe o pedido na fila do Jarvis de outro computador ("imac" ou "asus")."""
        st, r = self._http("POST", self.disp.porta_url, {"action": "jarvis_encaminhar", "maquina": maquina, "texto": texto},
                           self.disp.cabecalhos(), timeout=20.0)
        if st == 200 and r.get("ok"):
            return r
        return {"ok": False, "erro": r.get("erro") or r.get("error") or "HTTP %s" % st}

    def enviar(self, texto: str, botoes: Optional[Sequence[Sequence[str]]] = None) -> Dict[str, Any]:
        corpo: Dict[str, Any] = {"action": "jarvis_enviar", "texto": texto}
        if botoes:
            corpo["botoes"] = [list(b) for b in botoes]
        return self._porta(corpo)


def encaminhador(fila: "ClienteFila"):
    """Gancho ``Ambiente.encaminhar(maquina, pedido)``: manda o pedido ao Jarvis de outro PC do Jair."""
    def encaminhar(maquina: str, pedido: str) -> Dict[str, Any]:
        try:
            return fila.encaminhar(maquina, pedido)
        except ErroFila as e:
            return {"ok": False, "erro": str(e)}
    return encaminhar


def cliente_padrao(pasta: Path) -> ClienteFila:
    return ClienteFila(Dispositivo.carregar(Path(pasta) / "dispositivo_jarvis.json"))


def lista_botoes(botoes: Optional[List[Tuple[str, str]]]) -> List[List[str]]:
    return [[r, t] for r, t in (botoes or [])]
