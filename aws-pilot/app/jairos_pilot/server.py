"""Servidor HTTP do piloto (biblioteca padrão + pg8000).

GET /healthz                 vivacidade (não toca no banco)
GET /readyz                  prontidão (SELECT 1 no banco; 503 ao encerrar)
GET /metrics                 métricas no formato Prometheus
GET /v1/info                 pod, versão e digest da imagem
GET /v1/db/identidade         usuário, TLS e servidor da sessão no banco (prova de identidade)
GET /v1/aulas/resumo         "Resuma as aulas de hoje" (?data=AAAA-MM-DD&gerador=...)
GET /v1/carga?ms=N           trabalho de CPU limitado (demonstração de escala)
"""

from __future__ import annotations

import datetime as dt
import json
import os
import signal
import socket
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

from . import VERSION
from .db import connect
from .generators import GERADORES, GeradorIndisponivel, deterministico
from .summary import contar, hoje, numeros_preservados

POD = os.environ.get("POD_NAME", socket.gethostname())
IMAGE_DIGEST = os.environ.get("IMAGE_DIGEST", "desconhecido")
GERADORES_PERMITIDOS = [g.strip() for g in os.environ.get("GERADORES_PERMITIDOS", "deterministico,local").split(",") if g.strip()]
GERADOR_PADRAO = os.environ.get("GERADOR_PADRAO", "deterministico")
CARGA_MAX_MS = 200


class Metricas:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.req: dict[tuple[str, int], int] = {}
        self.lat_soma: dict[str, float] = {}
        self.lat_n: dict[str, int] = {}
        self.geracoes: dict[str, int] = {}
        self.tokens: dict[tuple[str, str], int] = {}
        self.inicio = time.time()

    def registrar(self, rota: str, status: int, seg: float) -> None:
        with self._lock:
            self.req[(rota, status)] = self.req.get((rota, status), 0) + 1
            self.lat_soma[rota] = self.lat_soma.get(rota, 0.0) + seg
            self.lat_n[rota] = self.lat_n.get(rota, 0) + 1

    def geracao(self, tipo: str, tokens: dict) -> None:
        with self._lock:
            self.geracoes[tipo] = self.geracoes.get(tipo, 0) + 1
            for sentido in ("entrada", "saida"):
                k = (tipo, sentido)
                self.tokens[k] = self.tokens.get(k, 0) + int(tokens.get(sentido, 0) or 0)

    def texto(self, pronto: bool) -> str:
        with self._lock:
            linhas = [
                "# TYPE jairos_pilot_info gauge",
                f'jairos_pilot_info{{pod="{POD}",version="{VERSION}",image_digest="{IMAGE_DIGEST}"}} 1',
                "# TYPE jairos_pilot_ready gauge",
                f"jairos_pilot_ready {1 if pronto else 0}",
                "# TYPE jairos_pilot_uptime_seconds gauge",
                f"jairos_pilot_uptime_seconds {time.time() - self.inicio:.1f}",
                "# TYPE jairos_pilot_requests_total counter",
            ]
            linhas += [f'jairos_pilot_requests_total{{route="{r}",status="{s}"}} {n}' for (r, s), n in sorted(self.req.items())]
            linhas.append("# TYPE jairos_pilot_request_seconds summary")
            for r in sorted(self.lat_n):
                linhas.append(f'jairos_pilot_request_seconds_sum{{route="{r}"}} {self.lat_soma[r]:.6f}')
                linhas.append(f'jairos_pilot_request_seconds_count{{route="{r}"}} {self.lat_n[r]}')
            linhas.append("# TYPE jairos_pilot_generations_total counter")
            linhas += [f'jairos_pilot_generations_total{{generator="{g}"}} {n}' for g, n in sorted(self.geracoes.items())]
            linhas.append("# TYPE jairos_pilot_tokens_total counter")
            linhas += [f'jairos_pilot_tokens_total{{generator="{g}",direction="{d}"}} {n}' for (g, d), n in sorted(self.tokens.items())]
            return "\n".join(linhas) + "\n"


METRICAS = Metricas()
ENCERRANDO = threading.Event()


def log(evento: str, **campos) -> None:
    campos.update(evento=evento, pod=POD, ts=dt.datetime.now(dt.timezone.utc).isoformat())
    print(json.dumps(campos, ensure_ascii=False, default=str), flush=True)


def banco_pronto() -> tuple[bool, str]:
    try:
        conn = connect()
        try:
            conn.run("SELECT 1")
        finally:
            conn.close()
        return True, "ok"
    except Exception as e:
        return False, type(e).__name__


IDENTIDADE_SQL = """
SELECT current_user, session_user, s.ssl, s.version, s.cipher,
       host(inet_server_addr()), current_setting('default_transaction_read_only'),
       current_setting('server_version')
  FROM pg_stat_ssl s WHERE s.pid = pg_backend_pid()
"""


def identidade_banco() -> dict:
    from .db import DbConfig
    cfg = DbConfig.from_env()
    conn = connect()
    try:
        u, su, ssl_on, ver, cifra, srv, ro, pgv = conn.run(IDENTIDADE_SQL)[0]
    finally:
        conn.close()
    return {
        "usuario": u, "usuario_sessao": su, "autenticacao": cfg.auth, "sslmode_cliente": cfg.sslmode,
        "tls": bool(ssl_on), "tls_versao": ver, "tls_cifra": cifra, "servidor_ip": srv,
        "somente_leitura": ro == "on", "postgres": pgv, "host": cfg.host, "pod": POD,
    }


def resumo(params: dict, request_id: str) -> tuple[int, dict]:
    pedido = params.get("gerador", [GERADOR_PADRAO])[0]
    if pedido not in GERADORES:
        return 400, {"erro": f"gerador desconhecido: {pedido}"}
    if pedido not in GERADORES_PERMITIDOS:
        return 403, {"erro": f"gerador '{pedido}' não permitido pela política deste ambiente", "permitidos": GERADORES_PERMITIDOS}
    try:
        dia = dt.date.fromisoformat(params["data"][0]) if "data" in params else hoje()
    except ValueError:
        return 400, {"erro": "data inválida; use AAAA-MM-DD"}

    conn = connect()
    try:
        contagens = contar(conn, dia)
    finally:
        conn.close()

    fallback = None
    try:
        geracao = GERADORES[pedido](contagens)
    except GeradorIndisponivel as e:
        fallback = {"gerador_pedido": pedido, "motivo": str(e)}
        geracao = deterministico(contagens)
    ok, motivo = numeros_preservados(contagens, geracao["texto"])
    if not ok:
        fallback = {"gerador_pedido": geracao["tipo"], "motivo": motivo, "texto_descartado": geracao["texto"], "geracao_descartada": {k: v for k, v in geracao.items() if k != "texto"}}
        geracao = deterministico(contagens)
        ok, motivo = numeros_preservados(contagens, geracao["texto"])
    METRICAS.geracao(geracao["tipo"], geracao.get("tokens", {}))
    corpo = {
        "request_id": request_id,
        "pedido": "Resuma as aulas de hoje",
        "fonte_dos_numeros": "postgres:pilot.aulas (COUNT no banco)",
        "contagens": contagens.minimo_para_ia(),
        "enviado_ao_gerador": contagens.minimo_para_ia(),
        "texto": geracao["texto"],
        "gerado_por": {k: v for k, v in geracao.items() if k != "texto"},
        "numeros_preservados": ok,
        "verificacao": motivo,
        "fallback": fallback,
        "pod": POD,
        "image_digest": IMAGE_DIGEST,
    }
    log("resumo", request_id=request_id, gerado_por=corpo["gerado_por"], contagens=corpo["contagens"], numeros_preservados=ok, fallback=bool(fallback))
    return 200, corpo


class Handler(BaseHTTPRequestHandler):
    server_version = "jairos-pilot/" + VERSION
    protocol_version = "HTTP/1.1"

    def log_message(self, *args) -> None:  # silencia o log padrão; usamos JSON
        pass

    def _enviar(self, status: int, corpo, tipo: str = "application/json; charset=utf-8") -> None:
        dados = corpo.encode() if isinstance(corpo, str) else json.dumps(corpo, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(dados)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Pod", POD)
        self.end_headers()
        self.wfile.write(dados)

    def do_GET(self) -> None:  # noqa: N802
        t0 = time.monotonic()
        url = urlparse(self.path)
        params = parse_qs(url.query)
        request_id = self.headers.get("X-Request-Id") or str(uuid.uuid4())
        rota = url.path
        status = 500
        try:
            if rota == "/healthz":
                status, corpo = 200, {"ok": True, "pod": POD}
            elif rota == "/readyz":
                if ENCERRANDO.is_set():
                    status, corpo = 503, {"pronto": False, "motivo": "encerrando"}
                else:
                    ok, motivo = banco_pronto()
                    status, corpo = (200 if ok else 503), {"pronto": ok, "banco": motivo, "pod": POD}
            elif rota == "/metrics":
                status = 200
                self._enviar(200, METRICAS.texto(not ENCERRANDO.is_set()), "text/plain; version=0.0.4")
                return
            elif rota == "/v1/info":
                status, corpo = 200, {"pod": POD, "versao": VERSION, "image_digest": IMAGE_DIGEST, "geradores_permitidos": GERADORES_PERMITIDOS}
            elif rota == "/v1/db/identidade":
                status, corpo = 200, identidade_banco()
            elif rota == "/v1/aulas/resumo":
                status, corpo = resumo(params, request_id)
            elif rota == "/v1/carga":
                ms = max(1, min(int(params.get("ms", ["50"])[0]), CARGA_MAX_MS))
                fim = time.monotonic() + ms / 1000
                x = 0
                while time.monotonic() < fim:
                    x = (x * 31 + 7) % 1000003
                status, corpo = 200, {"pod": POD, "ms": ms}
            else:
                status, corpo = 404, {"erro": "rota não encontrada"}
        except Exception as e:
            log("erro", request_id=request_id, rota=rota, erro=type(e).__name__, detalhe=str(e)[:200])
            status, corpo = 500, {"erro": "falha interna", "request_id": request_id}
        finally:
            METRICAS.registrar(rota if rota in {"/healthz", "/readyz", "/metrics", "/v1/info", "/v1/db/identidade", "/v1/aulas/resumo", "/v1/carga"} else "outra", status, time.monotonic() - t0)
        self._enviar(status, corpo)


def main() -> None:
    porta = int(os.environ.get("PORT", "8080"))
    srv = ThreadingHTTPServer(("0.0.0.0", porta), Handler)
    srv.daemon_threads = True
    atraso = float(os.environ.get("SHUTDOWN_DELAY_SECONDS", "5"))

    def encerrar(signum, _frame):
        ENCERRANDO.set()
        log("sinal", sinal=signum, atraso_s=atraso)

        def parar():
            time.sleep(atraso)  # tempo para o balanceador retirar o pod
            srv.shutdown()

        threading.Thread(target=parar, daemon=True).start()

    signal.signal(signal.SIGTERM, encerrar)
    signal.signal(signal.SIGINT, encerrar)
    log("inicio", porta=porta, versao=VERSION, image_digest=IMAGE_DIGEST, geradores=GERADORES_PERMITIDOS)
    srv.serve_forever()
    log("fim")
    sys.exit(0)


if __name__ == "__main__":
    main()
