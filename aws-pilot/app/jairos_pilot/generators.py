"""Geradores de texto, sempre identificados na resposta.

  deterministico — regra em código, sem modelo (custo zero).
  local          — modelo local compatível com a API do Ollama (custo zero).
  bedrock        — Amazon Bedrock (Converse), pago: só com exceção do piloto.

Toda chamada de modelo devolve: tipo, modelo, id de requisição, tokens, latência.
"""

from __future__ import annotations

import json
import os
import threading
import time
import urllib.request
import uuid

from .summary import Contagens, prompt_para_ia, texto_deterministico

MAX_OUTPUT_TOKENS_TETO = 200


class GeradorIndisponivel(RuntimeError):
    pass


def deterministico(c: Contagens) -> dict:
    return {
        "tipo": "deterministico",
        "modelo": "regra:texto_deterministico@1",
        "request_id": f"det-{uuid.uuid4()}",
        "tokens": {"entrada": 0, "saida": 0},
        "custo_usd": 0.0,
        "texto": texto_deterministico(c),
    }


def local(c: Contagens) -> dict:
    url = os.environ.get("LOCAL_AI_URL")
    modelo = os.environ.get("LOCAL_AI_MODEL", "qwen2.5:3b")
    if not url:
        raise GeradorIndisponivel("LOCAL_AI_URL não configurada")
    sistema, usuario = prompt_para_ia(c)
    corpo = json.dumps(
        {
            "model": modelo,
            "system": sistema,
            "prompt": usuario,
            "stream": False,
            "options": {"temperature": 0, "num_predict": MAX_OUTPUT_TOKENS_TETO},
        }
    ).encode()
    req = urllib.request.Request(url.rstrip("/") + "/api/generate", data=corpo, headers={"Content-Type": "application/json"})
    t0 = time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=float(os.environ.get("LOCAL_AI_TIMEOUT", "30"))) as r:
            dados = json.load(r)
    except Exception as e:  # rede, timeout, modelo ausente
        raise GeradorIndisponivel(f"IA local indisponível: {type(e).__name__}") from e
    return {
        "tipo": "local",
        "modelo": dados.get("model", modelo),
        "request_id": f"local-{uuid.uuid4()}",
        "tokens": {"entrada": dados.get("prompt_eval_count", 0), "saida": dados.get("eval_count", 0)},
        "custo_usd": 0.0,
        "latencia_ms": int((time.monotonic() - t0) * 1000),
        "texto": (dados.get("response") or "").strip(),
    }


class _OrcamentoBedrock:
    """Limite por processo, além do limite da governança no IROS."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self.usadas = 0

    def reservar(self, maximo: int) -> None:
        with self._lock:
            if self.usadas >= maximo:
                raise GeradorIndisponivel(f"limite de {maximo} chamadas Bedrock deste pod atingido")
            self.usadas += 1


ORCAMENTO_BEDROCK = _OrcamentoBedrock()


def bedrock(c: Contagens) -> dict:
    if os.environ.get("BEDROCK_ENABLED", "false").lower() != "true":
        raise GeradorIndisponivel("Bedrock desabilitado (política zero_api; exige exceção do piloto)")
    modelo = os.environ.get("BEDROCK_MODEL_ID", "amazon.nova-micro-v1:0")
    max_tokens = min(int(os.environ.get("BEDROCK_MAX_OUTPUT_TOKENS", "120")), MAX_OUTPUT_TOKENS_TETO)
    ORCAMENTO_BEDROCK.reservar(int(os.environ.get("BEDROCK_MAX_CALLS_PER_POD", "3")))
    import boto3

    cliente = boto3.client("bedrock-runtime", region_name=os.environ.get("AWS_REGION"))
    sistema, usuario = prompt_para_ia(c)
    t0 = time.monotonic()
    resp = cliente.converse(
        modelId=modelo,
        system=[{"text": sistema}],
        messages=[{"role": "user", "content": [{"text": usuario}]}],
        inferenceConfig={"maxTokens": max_tokens, "temperature": 0},
    )
    uso = resp.get("usage", {})
    texto = "".join(p.get("text", "") for p in resp["output"]["message"]["content"]).strip()
    return {
        "tipo": "bedrock",
        "modelo": modelo,
        "request_id": resp["ResponseMetadata"]["RequestId"],
        "tokens": {"entrada": uso.get("inputTokens", 0), "saida": uso.get("outputTokens", 0)},
        "stop_reason": resp.get("stopReason"),
        "latencia_ms": int((time.monotonic() - t0) * 1000),
        "max_output_tokens": max_tokens,
        "texto": texto,
    }


GERADORES = {"deterministico": deterministico, "local": local, "bedrock": bedrock}
