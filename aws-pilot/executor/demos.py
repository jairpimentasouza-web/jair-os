#!/usr/bin/env python3
"""Demonstrações no EKS, com evidências antes/durante/depois.

  demos.py recuperacao --image REPO@sha256:... --saida evid.json [--url-externa https://...]
  demos.py escala      --image REPO@sha256:... --saida evid.json

Os Jobs de sonda/carga usam a MESMA imagem (mesmo digest) e terminam sozinhos
(activeDeadlineSeconds). Nada aqui roda indefinidamente.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
import threading
import time
import urllib.request

NS = "jairos-pilot"
SVC = f"http://jairos-pilot.{NS}.svc.cluster.local"


def kc(*args: str, entrada: str | None = None, checar: bool = True) -> str:
    r = subprocess.run(["kubectl", "-n", NS, *args], input=entrada, capture_output=True, text=True)
    if checar and r.returncode != 0:
        raise RuntimeError(f"kubectl {' '.join(args)}: {r.stderr.strip()}")
    return r.stdout


def kj(*args: str) -> dict:
    return json.loads(kc(*args, "-o", "json"))


def agora() -> float:
    return round(time.time(), 3)


def pods() -> list[dict]:
    out = []
    for p in kj("get", "pods", "-l", "app=jairos-pilot")["items"]:
        conds = {c["type"]: c["status"] for c in p["status"].get("conditions", [])}
        out.append({
            "nome": p["metadata"]["name"],
            "no": p["spec"].get("nodeName"),
            "fase": p["status"].get("phase"),
            "pronto": conds.get("Ready") == "True",
            "encerrando": bool(p["metadata"].get("deletionTimestamp")),
            "imagem": p["spec"]["containers"][0]["image"],
            "image_id": (p["status"].get("containerStatuses") or [{}])[0].get("imageID"),
        })
    return out


def deploy() -> dict:
    d = kj("get", "deployment", "jairos-pilot")
    s = d["status"]
    return {"desejadas": d["spec"]["replicas"], "prontas": s.get("readyReplicas", 0), "disponiveis": s.get("availableReplicas", 0)}


def hpa() -> dict:
    h = kj("get", "hpa", "jairos-pilot")
    s = h["status"]
    cpu = None
    for m in s.get("currentMetrics") or []:
        if m.get("resource", {}).get("name") == "cpu":
            cpu = m["resource"]["current"].get("averageUtilization")
    return {"atuais": s.get("currentReplicas"), "desejadas": s.get("desiredReplicas"), "cpu_pct": cpu,
            "min": h["spec"]["minReplicas"], "max": h["spec"]["maxReplicas"]}


def job(nome: str, image: str, args: list[str], prazo_s: int) -> None:
    kc("delete", "job", nome, "--ignore-not-found", "--wait=true")
    manifesto = {
        "apiVersion": "batch/v1", "kind": "Job",
        "metadata": {"name": nome, "namespace": NS, "labels": {"jairos.dev/pilot": "aws-homolog"}},
        "spec": {
            "backoffLimit": 0, "activeDeadlineSeconds": prazo_s, "ttlSecondsAfterFinished": 3600,
            "template": {"spec": {
                "restartPolicy": "Never", "automountServiceAccountToken": False,
                "securityContext": {"runAsNonRoot": True, "runAsUser": 10001, "seccompProfile": {"type": "RuntimeDefault"}},
                "containers": [{
                    "name": "t", "image": image, "command": ["python", "-m", "jairos_pilot.loadtools", *args],
                    "resources": {"requests": {"cpu": "100m", "memory": "64Mi"}, "limits": {"cpu": "1", "memory": "128Mi"}},
                    "securityContext": {"allowPrivilegeEscalation": False, "readOnlyRootFilesystem": True, "capabilities": {"drop": ["ALL"]}},
                }],
            }},
        },
    }
    kc("apply", "-f", "-", entrada=json.dumps(manifesto))


def resultado_job(nome: str, espera_s: int) -> dict:
    kc("wait", f"job/{nome}", "--for=condition=complete", f"--timeout={espera_s}s", checar=False)
    log = kc("logs", f"job/{nome}", checar=False)
    for linha in reversed(log.splitlines()):
        if linha.startswith("RESULTADO "):
            return json.loads(linha[len("RESULTADO "):])
    return {"erro": "job sem RESULTADO", "log_final": log[-500:]}


def sonda_externa(url: str, segundos: float, saida: list) -> None:
    fim = time.time() + segundos
    while time.time() < fim:
        t0 = time.time()
        try:
            with urllib.request.urlopen(url, timeout=3) as r:
                r.read()
                saida.append({"t": round(t0, 3), "status": r.status, "pod": r.headers.get("X-Pod")})
        except Exception as e:
            saida.append({"t": round(t0, 3), "status": getattr(e, "code", 0), "erro": type(e).__name__})
        time.sleep(max(0.0, 0.5 - (time.time() - t0)))


def recuperacao(image: str, url_externa: str | None) -> dict:
    ev = {"demo": "recuperacao_de_pod", "image": image, "antes": {"t": agora(), "deploy": deploy(), "pods": pods()}}
    if ev["antes"]["deploy"]["prontas"] < 2:
        raise SystemExit("pré-condição: são necessárias 2 réplicas prontas antes de remover uma")
    job("sonda-recuperacao", image, ["sonda", "--url", f"{SVC}/v1/aulas/resumo", "--segundos", "90", "--intervalo", "0.2"], 150)
    externo: list = []
    th = None
    if url_externa:
        th = threading.Thread(target=sonda_externa, args=(url_externa + "/v1/aulas/resumo", 90, externo), daemon=True)
        th.start()
    time.sleep(15)
    alvo = next(p for p in ev["antes"]["pods"] if p["pronto"] and not p["encerrando"])
    nomes_antes = {p["nome"] for p in ev["antes"]["pods"]}
    t_del = agora()
    kc("delete", "pod", alvo["nome"], "--wait=false")
    ev["remocao"] = {"t": t_del, "pod_removido": alvo["nome"], "no": alvo["no"]}
    durante, substituto, t_pronto = [], None, None
    while time.time() - t_del < 120:
        ps, d = pods(), deploy()
        durante.append({"t": agora(), "deploy": d, "pods": [(p["nome"], p["pronto"], p["encerrando"]) for p in ps]})
        novos = [p for p in ps if p["nome"] not in nomes_antes and p["pronto"]]
        if novos and d["prontas"] >= d["desejadas"]:
            substituto, t_pronto = novos[0], agora()
            break
        time.sleep(1)
    ev["durante"] = durante
    ev["substituto"] = substituto
    ev["segundos_ate_substituto_pronto"] = round(t_pronto - t_del, 1) if t_pronto else None
    ev["sonda_interna"] = resultado_job("sonda-recuperacao", 150)
    if th:
        th.join(timeout=100)
        ok = sum(1 for e in externo if e["status"] == 200)
        ev["sonda_externa_https"] = {"url": url_externa, "requisicoes": len(externo), "sucesso": ok,
                                     "disponibilidade_pct": round(100.0 * ok / max(1, len(externo)), 3),
                                     "falhas": [e for e in externo if e["status"] != 200][:20]}
    ev["depois"] = {"t": agora(), "deploy": deploy(), "pods": pods()}
    disp = ev["sonda_interna"].get("disponibilidade_pct", 0)
    ev["aprovado"] = bool(substituto) and disp >= 99.0 and ev["depois"]["deploy"]["prontas"] >= 2
    ev["criterio"] = "substituto pronto, 2 réplicas prontas depois, disponibilidade interna >= 99%"
    return ev


def escala(image: str) -> dict:
    ev = {"demo": "escala_horizontal", "image": image, "antes": {"t": agora(), "hpa": hpa(), "deploy": deploy(), "pods": pods()}}
    minimo = ev["antes"]["hpa"]["min"]
    duracao = 180
    job("carga-hpa", image, ["carga", "--url", f"{SVC}/v1/carga?ms=150", "--segundos", str(duracao), "--workers", "16"], duracao + 60)
    t0 = time.time()
    serie, fim_carga = [], None
    while time.time() - t0 < duracao + 420:
        h = hpa()
        fase = "carga" if fim_carga is None else "pos_carga"
        serie.append({"t": agora(), "fase": fase, **h})
        print(json.dumps(serie[-1]), flush=True)
        if fim_carga is None:
            st = kj("get", "job", "carga-hpa")["status"]
            if st.get("succeeded") or st.get("failed"):
                fim_carga = agora()
        elif (h["atuais"] or 0) <= minimo and time.time() - fim_carga > 30:
            break
        time.sleep(15)
    ev["serie"] = serie
    ev["carga"] = resultado_job("carga-hpa", 30)
    pico = max((s["atuais"] or 0) for s in serie)
    final = serie[-1]["atuais"]
    ev["depois"] = {"t": agora(), "hpa": hpa(), "deploy": deploy(), "pods": pods()}
    ev["resumo"] = {"minimo": minimo, "pico_replicas": pico, "replicas_finais": final, "fim_da_carga": fim_carga}
    ev["aprovado"] = pico > minimo and final is not None and final <= minimo
    ev["criterio"] = "réplicas sobem acima do mínimo sob carga e voltam ao mínimo depois"
    return ev


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("demo", choices=["recuperacao", "escala"])
    ap.add_argument("--image", required=True)
    ap.add_argument("--saida", required=True)
    ap.add_argument("--url-externa")
    a = ap.parse_args()
    if "@sha256:" not in a.image:
        sys.exit("a imagem das demos deve ser referenciada por digest")
    ev = recuperacao(a.image, a.url_externa) if a.demo == "recuperacao" else escala(a.image)
    with open(a.saida, "w") as f:
        json.dump(ev, f, ensure_ascii=False, indent=2)
    print(json.dumps({"demo": ev["demo"], "aprovado": ev["aprovado"]}))
    sys.exit(0 if ev["aprovado"] else 1)


if __name__ == "__main__":
    main()
