"""Ferramentas de demonstração, executadas DENTRO do cluster com a mesma imagem.

  python -m jairos_pilot.loadtools sonda  --url URL --segundos 90 --intervalo 0.2
      Disponibilidade contínua: registra cada resposta (pod, status, latência).
  python -m jairos_pilot.loadtools carga  --url URL --segundos 180 --workers 8
      Carga limitada por tempo e por concorrência (demonstração do HPA).

Ambas terminam sozinhas e imprimem um resumo JSON na última linha.
"""

from __future__ import annotations

import argparse
import collections
import json
import threading
import time
import urllib.error
import urllib.request


def _get(url: str, timeout: float) -> tuple[int, str]:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            r.read()
            return r.status, r.headers.get("X-Pod", "?")
    except urllib.error.HTTPError as e:
        return e.code, e.headers.get("X-Pod", "?") if e.headers else "?"
    except Exception:
        return 0, "-"


def sonda(url: str, segundos: float, intervalo: float) -> dict:
    fim = time.time() + segundos
    eventos = []
    while time.time() < fim:
        t0 = time.time()
        status, pod = _get(url, 2.0)
        eventos.append({"t": round(t0, 3), "status": status, "pod": pod, "ms": int((time.time() - t0) * 1000)})
        print(json.dumps(eventos[-1]), flush=True)
        time.sleep(max(0.0, intervalo - (time.time() - t0)))
    ok = sum(1 for e in eventos if e["status"] == 200)
    falhas = [e for e in eventos if e["status"] != 200]
    return {
        "tipo": "sonda", "url": url, "requisicoes": len(eventos), "sucesso": ok,
        "disponibilidade_pct": round(100.0 * ok / max(1, len(eventos)), 3),
        "falhas": falhas[:20], "pods_que_responderam": sorted({e["pod"] for e in eventos if e["status"] == 200}),
    }


def carga(url: str, segundos: float, workers: int) -> dict:
    workers = max(1, min(workers, 32))
    segundos = max(5.0, min(segundos, 600.0))
    fim = time.time() + segundos
    cont = collections.Counter()
    lock = threading.Lock()

    def trabalhar():
        while time.time() < fim:
            status, _ = _get(url, 5.0)
            with lock:
                cont[status] += 1

    ths = [threading.Thread(target=trabalhar, daemon=True) for _ in range(workers)]
    for t in ths:
        t.start()
    while any(t.is_alive() for t in ths):
        time.sleep(10)
        with lock:
            print(json.dumps({"t": round(time.time(), 1), "parcial": dict(cont)}), flush=True)
    total = sum(cont.values())
    return {"tipo": "carga", "url": url, "segundos": segundos, "workers": workers, "requisicoes": total,
            "por_status": {str(k): v for k, v in cont.items()}}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("modo", choices=["sonda", "carga"])
    ap.add_argument("--url", required=True)
    ap.add_argument("--segundos", type=float, default=60)
    ap.add_argument("--intervalo", type=float, default=0.2)
    ap.add_argument("--workers", type=int, default=8)
    a = ap.parse_args()
    res = sonda(a.url, a.segundos, a.intervalo) if a.modo == "sonda" else carga(a.url, a.segundos, a.workers)
    print("RESULTADO " + json.dumps(res, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
