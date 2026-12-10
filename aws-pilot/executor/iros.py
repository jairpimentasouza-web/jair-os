"""Cliente do worker IROS (jair-os-aws-pilot-worker) usado pelo workflow do GitHub.

Autentica com um JWT OIDC do proprio GitHub Actions (audience jair-os-aws-pilot): nenhum segredo.
    python iros.py claim                -> imprime linhas k=v para $GITHUB_OUTPUT (op, run_id, ...)
    python iros.py complete ARQ.json    -> envia o resultado (JOB_ID, CLAIM_ID, STATUS no ambiente)
    python iros.py watchdog ARQ.json    -> registra o relatorio do vigia
Se o worker nao estiver publicado/acessivel, nao falha o workflow: imprime o motivo (o resultado
continua no artefato do GitHub e em S3) - mas um job do IROS nunca e marcado sem o worker.
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request

WORKER = os.environ.get("IROS_WORKER_URL", "https://zfbcvoaxgswjsgbavobp.supabase.co/functions/v1/jair-os-aws-pilot-worker")
AUDIENCE = "jair-os-aws-pilot"
OPS = {"aws.pilot.inventory.read.v1": "inventory", "aws.pilot.provision.v1": "provision",
       "aws.pilot.test.v1": "test", "aws.pilot.bedrock.invoke.v1": "bedrock", "aws.pilot.teardown.v1": "teardown"}


def token() -> str:
    url, bearer = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL"), os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not url or not bearer:
        raise RuntimeError("sem permissao id-token no job")
    req = urllib.request.Request(f"{url}&audience={AUDIENCE}", headers={"Authorization": f"bearer {bearer}"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)["value"]


def chamar(corpo: dict) -> tuple[int, dict]:
    req = urllib.request.Request(WORKER, data=json.dumps(corpo).encode(), method="POST",
                                 headers={"Authorization": f"Bearer {token()}", "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.load(e)
        except Exception:
            return e.code, {"erro": "resposta nao-JSON"}
    except Exception as e:  # rede/DNS
        return 0, {"erro": type(e).__name__}


def main() -> None:
    cmd = sys.argv[1]
    if cmd == "claim":
        st, r = chamar({"op": "worker_claim"})
        if st != 200 or not r.get("claimed"):
            print(f"source=none\nmotivo={json.dumps(r.get('error') or r.get('erro') or 'fila vazia')}")
            print(f"IROS claim: HTTP {st} {r}", file=sys.stderr)
            return
        job, inp = r["job"], r["job"].get("input") or {}
        op = OPS.get(job["action_key"])
        if not op:
            print("source=none\nmotivo=\"acao desconhecida\"")
            return
        print(f"source=iros\nop={op}\njob_id={job['id']}\nclaim_id={r['claim_id']}")
        for k in ("run_id", "region", "ttl_hours", "vpc_cidr", "acm_cert_arn"):
            v = str(inp.get(k, "")).replace("\n", " ")
            print(f"{k}={v}")
        return
    arq = sys.argv[2]
    dados = json.load(open(arq)) if os.path.exists(arq) else {"ok": False, "erro": f"evidencia ausente: {arq}"}
    if cmd == "complete":
        job, claim = os.environ.get("JOB_ID", ""), os.environ.get("CLAIM_ID", "")
        if not job:
            print("execucao manual: nada a reportar ao IROS (evidencia segue no artefato)")
            return
        status = "succeeded" if os.environ.get("STATUS") == "success" and dados.get("ok") is True else "failed"
        st, r = chamar({"op": "worker_complete", "job_id": job, "claim_id": claim, "status": status,
                        "output": dados, "error": None if status == "succeeded" else "ver output.criterios"})
        print(f"IROS complete: HTTP {st} {r}")
        if st != 200:
            sys.exit(1)
    elif cmd == "watchdog":
        st, r = chamar({"op": "watchdog_report", "report": dados})
        print(f"IROS watchdog: HTTP {st} {r}")


if __name__ == "__main__":
    main()
