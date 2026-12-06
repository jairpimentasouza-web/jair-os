"""Gera o roteiro de gravação com o tempo de cada passo igual à narração.
Uso: python roteiro.py ../gravacoes/C1_base.json /tmp/claude-0/out/C1/plano.json saida.json"""
import sys, json
base = json.load(open(sys.argv[1], encoding="utf-8")); plano = json.load(open(sys.argv[2], encoding="utf-8"))
alvo = {}
for c in plano["cenas"]:
    if c["tipo"] == "tela" and c["gravacao"] == base["id"]:
        for p, d in zip(c["passos"], c["durs"]): alvo[p] = d
def est(a):  # tempo aproximado gasto pelas ações
    if "digitar" in a: return 1.6 + len(a["digitar"]) * 0.045
    if "passar" in a or "clicar" in a: return 1.8
    if "mover" in a: return 0.5
    if "tecla" in a: return 0.8
    if "rolar" in a: return 1.0
    if "esperar" in a: return a["esperar"]
    return 0
for i, p in enumerate(base["passos"]):
    gasto = sum(est(a) for a in p["acoes"]) if not any("esperar_parar" in a for a in p["acoes"]) else 99
    p["segura"] = round(max(1.0, alvo.get(i, 3) - gasto), 1) if gasto < 99 else 1.5
    p["narracao_s"] = round(alvo.get(i, 0), 1)
json.dump(base, open(sys.argv[3], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print([(i, p["narracao_s"], p["segura"]) for i, p in enumerate(base["passos"])])
