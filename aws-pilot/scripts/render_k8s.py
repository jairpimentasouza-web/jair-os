#!/usr/bin/env python3
"""Renderiza os manifestos do piloto para 'kind' (local) ou 'eks'.

Regras:
  - No EKS a imagem PRECISA ser referenciada por digest (repo@sha256:...), o mesmo
    digest lido no ECR. Tag sozinha é recusada.
  - HTTPS no EKS: com ACM_CERT_ARN o ALB termina TLS (443); sem ele, o ALB escuta
    só HTTP:80 restrito ao prefix list de origem do CloudFront, e o CloudFront
    entrega HTTPS com certificado válido (stack 20-edge).

Uso: render_k8s.py --alvo eks --saida DIR VAR=valor ...
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re
import string
import sys

RAIZ = pathlib.Path(__file__).resolve().parent.parent / "k8s"
DIGEST = re.compile(r"^[a-z0-9.\-/:]+@sha256:[0-9a-f]{64}$")

PADROES = {
    "kind": {
        "DB_AUTH": "password", "DB_SSLROOTCERT": "/certs/ca.pem", "AWS_REGION": "",
        "GERADORES_PERMITIDOS": "deterministico,local", "BEDROCK_ENABLED": "false",
        "BEDROCK_MODEL_ID": "", "LOCAL_AI_URL": "", "IMAGE_PULL_POLICY": "Never",
    },
    "eks": {
        "DB_AUTH": "iam", "DB_SSLROOTCERT": "/app/certs/rds-global-bundle.pem",
        "GERADORES_PERMITIDOS": "deterministico", "BEDROCK_ENABLED": "false",
        "BEDROCK_MODEL_ID": "amazon.nova-micro-v1:0", "LOCAL_AI_URL": "",
        "IMAGE_PULL_POLICY": "IfNotPresent", "ACM_CERT_ARN": "",
    },
}

KIND_EXTRA_ENV = """            - name: DB_PASSWORD
              valueFrom: {secretKeyRef: {name: jairos-pilot-db-local, key: password}}"""
KIND_MOUNTS = """          volumeMounts:
            - {name: ca-local, mountPath: /certs, readOnly: true}"""
KIND_VOLUMES = """      volumes:
        - name: ca-local
          configMap: {name: jairos-pilot-ca-local}"""


def render(alvo: str, vals: dict[str, str]) -> dict[str, str]:
    v = {**PADROES[alvo], **vals}
    if alvo == "eks":
        if not DIGEST.match(v.get("IMAGE", "")):
            sys.exit("ERRO: no EKS a imagem deve ser repo@sha256:<digest> (lido do ECR)")
        v["IMAGE_DIGEST"] = v["IMAGE"].split("@", 1)[1]
        v.setdefault("EXTRA_ENV", "")
        v.setdefault("EXTRA_VOLUME_MOUNTS", "")
        v.setdefault("EXTRA_VOLUMES", "")
        if v.get("ACM_CERT_ARN"):
            v["ALB_LISTEN_PORTS"] = json.dumps([{"HTTP": 80}, {"HTTPS": 443}])
            v.setdefault("ORIGIN_SECRET", "")
        else:
            v["ALB_LISTEN_PORTS"] = json.dumps([{"HTTP": 80}])
            if not re.fullmatch(r"[A-Za-z0-9]{24,64}", v.get("ORIGIN_SECRET", "")):
                sys.exit("ERRO: sem ACM_CERT_ARN e preciso ORIGIN_SECRET (24-64 alfanumericos) para o CloudFront")
    else:
        v.setdefault("IMAGE_DIGEST", "local-dev")
        v["EXTRA_ENV"] = KIND_EXTRA_ENV
        v["EXTRA_VOLUME_MOUNTS"] = KIND_MOUNTS
        v["EXTRA_VOLUMES"] = KIND_VOLUMES
    pastas = [RAIZ / "base"] + ([RAIZ / "eks"] if alvo == "eks" else [])
    saida = {}
    for pasta in pastas:
        for arq in sorted(pasta.glob("*.yaml")):
            texto = string.Template(arq.read_text()).substitute(v)
            if alvo == "eks" and not v.get("ACM_CERT_ARN"):
                texto = "\n".join(
                    l for l in texto.splitlines()
                    if "certificate-arn" not in l and "ssl-redirect" not in l and "ssl-policy" not in l
                )
            if alvo == "eks" and v.get("ACM_CERT_ARN"):
                texto = "\n".join(l for l in texto.splitlines() if "conditions.jairos-pilot" not in l
                                   and "Sem dominio: so atende" not in l)
            texto = "\n".join(l for l in texto.splitlines() if l.strip() != "") + "\n"
            saida[arq.name] = texto
    return saida


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--alvo", choices=["kind", "eks"], required=True)
    ap.add_argument("--saida", required=True)
    ap.add_argument("vars", nargs="*")
    a = ap.parse_args()
    vals = dict(x.split("=", 1) for x in a.vars)
    out = pathlib.Path(a.saida)
    out.mkdir(parents=True, exist_ok=True)
    for nome, texto in render(a.alvo, vals).items():
        (out / nome).write_text(texto)
        print(out / nome)


if __name__ == "__main__":
    main()
