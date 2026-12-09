"""Estimativa de custo do piloto a partir da LISTA DE PRECOS PUBLICA da AWS (sem conta, sem custo).

    python estimate_cost.py PASTA_DOS_ARQUIVOS [--horas 3] [--saida custos.json]

PASTA contem os arquivos baixados de
  https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/<Servico>/current/<regiao>/index.json
  (AmazonEKS, AmazonVPC, AWSELB, AmazonRDS, AmazonCloudWatch, AmazonECR, AWSSecretsManager, AmazonBedrock)
o mapa publico da pagina de precos (b0.p.awsstatic.com) para instancias EC2 (ec2-<regiao>.json) e o extrato
NAT/EBS gp3 da oferta oficial AmazonEC2 (ec2-nat-ebs-<regiao>.json, gerado em streaming).
Cada preco vem com a sua origem; o que nao estiver na lista publica sai como "nao_verificado".
E ESTIMATIVA: o custo observado so existe depois, no Cost Explorer/fatura.
"""
from __future__ import annotations

import argparse
import json
import pathlib

REG = {"us-east-1": ("US East (N. Virginia)", "USE1"), "sa-east-1": ("South America (Sao Paulo)", "SAE1")}


def oferta(pasta: pathlib.Path, servico: str, regiao: str) -> dict:
    return json.loads((pasta / f"{servico}-{regiao}.json").read_text())


def precos(of: dict, filtro) -> list[tuple[str, float, str, dict]]:
    out = []
    for sku, p in of["products"].items():
        a = p.get("attributes", {})
        if not filtro(a, p):
            continue
        for o in of["terms"].get("OnDemand", {}).get(sku, {}).values():
            for d in o["priceDimensions"].values():
                usd = float(d["pricePerUnit"].get("USD", "nan"))
                out.append((d["unit"], usd, d["description"], a))
    return out


def um(lista, onde: str, positivo: bool = True) -> tuple[float, str]:
    vals = [(u, v, desc) for u, v, desc, _ in lista if (v > 0 or not positivo)]
    if not vals:
        return float("nan"), f"nao_encontrado:{onde}"
    vals.sort(key=lambda x: x[1])
    u, v, desc = vals[-1]  # precos em faixas: a primeira faixa (a mais cara) e a que se aplica a um piloto pequeno
    return v, f"{onde}: {desc[:90]} [{u}]"


def taxas(pasta: pathlib.Path, regiao: str) -> dict:
    loc, pre = REG[regiao]
    t: dict[str, tuple[float, str]] = {}
    eks = oferta(pasta, "AmazonEKS", regiao)
    t["eks_cluster_h"] = um(precos(eks, lambda a, p: a.get("usagetype", "") == f"{pre}-AmazonEKS-Hours:perCluster"), "AmazonEKS perCluster")
    t["eks_suporte_estendido_h"] = um(precos(eks, lambda a, p: a.get("usagetype", "").endswith("AmazonEKS-Hours:extendedSupport")), "AmazonEKS extendedSupport")
    vpc = oferta(pasta, "AmazonVPC", regiao)
    t["ipv4_publico_h"] = um(precos(vpc, lambda a, p: a.get("usagetype", "") == f"{pre}-PublicIPv4:InUseAddress"), "AmazonVPC PublicIPv4 InUse")
    t["endpoint_interface_h_por_az"] = um(precos(vpc, lambda a, p: a.get("usagetype", "") == f"{pre}-VpcEndpoint-Hours"), "AmazonVPC VpcEndpoint-Hours")
    t["endpoint_interface_gb"] = um(precos(vpc, lambda a, p: a.get("usagetype", "") == f"{pre}-VpcEndpoint-Bytes"), "AmazonVPC VpcEndpoint-Bytes")
    elb = oferta(pasta, "AWSELB", regiao)
    t["alb_h"] = um(precos(elb, lambda a, p: p.get("productFamily") == "Load Balancer-Application" and a.get("usagetype", "") in ("LoadBalancerUsage", f"{pre}-LoadBalancerUsage")), "AWSELB ALB hora")
    t["alb_lcu_h"] = um(precos(elb, lambda a, p: p.get("productFamily") == "Load Balancer-Application" and a.get("usagetype", "") in ("LCUUsage", f"{pre}-LCUUsage")), "AWSELB ALB LCU")
    rds = oferta(pasta, "AmazonRDS", regiao)
    t["rds_t4g_micro_h"] = um(precos(rds, lambda a, p: a.get("instanceType") == "db.t4g.micro" and a.get("databaseEngine") == "PostgreSQL"
                                     and a.get("deploymentOption") == "Single-AZ" and "InstanceUsage" in a.get("usagetype", "")), "AmazonRDS db.t4g.micro PG Single-AZ")
    t["rds_gp3_gb_mes"] = um(precos(rds, lambda a, p: a.get("volumeType") == "General Purpose-GP3" and a.get("databaseEngine") == "PostgreSQL"
                                    and a.get("deploymentOption") == "Single-AZ" and a.get("usagetype", "").endswith("GP3-Storage")), "AmazonRDS gp3 PostgreSQL Single-AZ")
    cw = oferta(pasta, "AmazonCloudWatch", regiao)
    t["logs_ingestao_gb"] = um(precos(cw, lambda a, p: a.get("usagetype", "") == f"{pre}-DataProcessing-Bytes"), "CloudWatch Logs ingestao")
    t["logs_armazenamento_gb_mes"] = um(precos(cw, lambda a, p: a.get("usagetype", "") == f"{pre}-TimedStorage-ByteHrs"), "CloudWatch Logs armazenamento")
    ecr = oferta(pasta, "AmazonECR", regiao)
    t["ecr_gb_mes"] = um(precos(ecr, lambda a, p: "TimedStorage" in a.get("usagetype", "")), "AmazonECR armazenamento")
    sm = oferta(pasta, "AWSSecretsManager", regiao)
    t["segredo_mes"] = um(precos(sm, lambda a, p: p.get("productFamily") == "Secret"), "SecretsManager segredo")
    try:
        br = oferta(pasta, "AmazonBedrock", regiao)
        nova = lambda tipo: (lambda a, p: "nova micro" in json.dumps(a).lower() and tipo in a.get("usagetype", "").lower()
                             and "batch" not in a.get("usagetype", "").lower() and "cache" not in a.get("usagetype", "").lower())
        t["nova_micro_entrada_1k"] = um(precos(br, nova("input-tokens")), "Bedrock Nova Micro entrada")
        t["nova_micro_saida_1k"] = um(precos(br, nova("output-tokens")), "Bedrock Nova Micro saida")
    except FileNotFoundError:
        pass
    # EC2 e NAT: mapas publicos da pagina de precos (a oferta completa do EC2 tem ~500 MB)
    ec2 = json.loads((pasta / f"ec2-{regiao}.json").read_text())["regions"][loc]
    for tipo in ("t3.medium", "t3.small", "t4g.medium"):
        v = [float(x["price"]) for x in ec2.values() if x.get("Instance Type") == tipo]
        t[f"ec2_{tipo}_h"] = (v[0], f"pagina de precos EC2 Linux sob demanda {tipo}") if v else (float("nan"), "nao_encontrado")
    # NAT e EBS gp3: extraidos em streaming da oferta oficial AmazonEC2 (ec2-nat-ebs-<regiao>.json)
    ne = json.loads((pasta / f"ec2-nat-ebs-{regiao}.json").read_text())

    def chave(sufixo: str, rotulo: str) -> tuple[float, str]:
        for k, v in ne.items():
            if k.endswith(sufixo) and "Regional" not in k:
                return float(v[0][0]), f"oferta AmazonEC2 {k}: {v[0][1][:80]}"
        return float("nan"), f"nao_encontrado:{rotulo}"

    t["nat_h"] = chave("NatGateway-Hours", "NAT hora")
    t["nat_gb"] = chave("NatGateway-Bytes", "NAT dados")
    t["ebs_gp3_gb_mes"] = chave("EBS:VolumeUsage.gp3", "EBS gp3")
    # Fora da lista publica baixada aqui: marcado explicitamente
    t["codebuild_small_min"] = (0.005 if regiao == "us-east-1" else 0.008, "nao_verificado: tabela publica CodeBuild general1.small (conferir)")
    return {k: {"usd": (v if v == v else None), "origem": o} for k, (v, o) in t.items()}


def cenario(tx: dict, horas: float, nos: int = 2) -> dict:
    g = lambda k: float("nan") if tx[k]["usd"] is None else tx[k]["usd"]
    hora = {
        "eks_plano_de_controle": g("eks_cluster_h"),
        f"ec2_{nos}x_t3.medium": nos * g("ec2_t3.medium_h"),
        "ebs_nos_2x20GB": nos * 20 * g("ebs_gp3_gb_mes") / 730,
        "nat_gateway_1az": g("nat_h"),
        "ipv4_publicos(NAT+2 ALB)": 3 * g("ipv4_publico_h"),
        "alb(+1 LCU)": g("alb_h") + g("alb_lcu_h"),
        "rds_db.t4g.micro": g("rds_t4g_micro_h"),
        "rds_gp3_20GB": 20 * g("rds_gp3_gb_mes") / 730,
        "segredo_admin_rds": g("segredo_mes") / 730,
    }
    unico = {
        "codebuild_~40min": 40 * g("codebuild_small_min"),
        "nat_dados_~3GB(imagens,pacotes)": 3 * g("nat_gb"),
        "logs_~0.3GB": 0.3 * g("logs_ingestao_gb"),
        "cloudfront": 0.0,  # nivel gratuito permanente: 1 TB e 10 mi req/mes
        "bedrock_1_chamada(~150 in/60 out)": (0.15 * g("nova_micro_entrada_1k") + 0.06 * g("nova_micro_saida_1k")) if (tx.get("nova_micro_entrada_1k") or {}).get("usd") is not None else None,
    }
    residual_mes = {"ecr_~0.1GB": 0.1 * g("ecr_gb_mes"), "s3_evidencias": 0.0, "reaper_lambda": 0.0}
    por_hora = sum(hora.values())
    total = por_hora * horas + sum(v for v in unico.values() if v)
    return {"horas": horas, "por_hora": round(por_hora, 4), "itens_por_hora": {k: round(v, 5) for k, v in hora.items()},
            "itens_unicos": {k: (round(v, 5) if v is not None else None) for k, v in unico.items()},
            "total_janela": round(total, 3), "residual_mes_apos_encerrar": {k: round(v, 4) for k, v in residual_mes.items()},
            "eks_suporte_estendido_seria_h": round(g("eks_cluster_h") + g("eks_suporte_estendido_h"), 3)}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("pasta")
    ap.add_argument("--horas", type=float, default=3)
    ap.add_argument("--saida")
    a = ap.parse_args()
    pasta = pathlib.Path(a.pasta)
    r = {}
    for reg in REG:
        tx = taxas(pasta, reg)
        nat_vs = {"nat_1az_h": tx["nat_h"]["usd"],
                  "endpoints_9x2az_h": 9 * 2 * tx["endpoint_interface_h_por_az"]["usd"],
                  "endpoints_necessarios": "ecr.api, ecr.dkr, sts, eks-auth, ec2, elasticloadbalancing, logs, bedrock-runtime, secretsmanager (+ S3 gateway gratis)",
                  "observacao": "endpoints nao dao acesso ao GitHub/charts: o executor ainda precisaria de saida -> NAT continua necessario"}
        r[reg] = {"taxas": tx, "janela": cenario(tx, a.horas), "dia_esquecido_24h": cenario(tx, 24)["total_janela"],
                  "nat_vs_endpoints": nat_vs}
    txt = json.dumps(r, ensure_ascii=False, indent=2, allow_nan=False)
    if a.saida:
        pathlib.Path(a.saida).write_text(txt)
    for reg, v in r.items():
        j = v["janela"]
        print(f"{reg}: US$ {j['por_hora']}/h | janela {j['horas']}h = US$ {j['total_janela']} | 24h esquecido = US$ {v['dia_esquecido_24h']}")
        print(f"   NAT 1 AZ US$ {v['nat_vs_endpoints']['nat_1az_h']}/h vs 9 endpoints x 2 AZ US$ {round(v['nat_vs_endpoints']['endpoints_9x2az_h'], 3)}/h")
        faltas = [k for k, x in v["taxas"].items() if x["usd"] is None or x["origem"].startswith("nao_")]
        print("   sem verificacao/nao encontrados:", faltas)


if __name__ == "__main__":
    main()
