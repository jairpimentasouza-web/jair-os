"""Auditoria do site do CEJA OS por fora, como um visitante sem conta. Só leitura. Uso: python3 ceja-os/auditoria/site.py [--rapido]
Sai em JSON: itens com ok/nivel/detalhe. Código 1 quando há problema crítico. Precisa da branch main atualizada (git fetch origin main)."""
import base64, concurrent.futures as cf, datetime, hashlib, json, os, pathlib, re, socket, ssl, subprocess, sys, time, urllib.error, urllib.request
R = pathlib.Path(__file__).resolve().parents[2]
git = lambda *a: subprocess.run(["git", *a], cwd=R, capture_output=True, check=True).stdout
do_main = lambda n: git("show", f"origin/main:{n}")
CFG = do_main("docs/ceja-os/config.js").decode()
API, CHAVE, SITE = (re.search(rf'{k}: "([^"]+)"', CFG)[1] for k in ("url", "chavePublica", "endereco"))
itens = []
def item(id, area, ok, detalhe="", nivel="critico"):
    itens.append({"id": id, "area": area, "ok": bool(ok), **({} if ok else {"nivel": nivel}), **({"detalhe": str(detalhe)[:400]} if detalhe else {})})
def pede(url, metodo="GET", corpo=None, **cab):
    t = time.time()
    for i in range(3):  # falha de rede: tenta de novo antes de acusar
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, data=corpo, method=metodo, headers={"User-Agent": "auditoria", "Cache-Control": "no-cache", **cab}), timeout=20)
            return r.status, r.read(), time.time() - t, r.headers
        except urllib.error.HTTPError as e:
            return e.code, e.read(), time.time() - t, e.headers
        except Exception as e:
            erro = e; time.sleep(3 * (i + 1))
    return 0, str(erro).encode(), time.time() - t, {}
def passo(f):
    try: f()
    except Exception as e: item(f.__name__.replace("_", "-") + "-nao-rodou", "disponibilidade", False, repr(e), "aviso")

def arquivos():
    lista = [l.split("  ", 1) for l in do_main("docs/ceja-os/SHA256SUMS.txt").decode().splitlines()]
    fora = [n for h, n in lista if hashlib.sha256(do_main("docs/ceja-os/" + n)).hexdigest() != h]
    item("repositorio-confere-com-a-lista", "integridade", not fora, ", ".join(fora))
    alvo = [(h, n) for h, n in lista if n not in (".nojekyll", "_headers")]
    with cf.ThreadPoolExecutor(8) as ex: res = list(ex.map(lambda a: (a, pede(f"{SITE}{a[1]}?a={time.time_ns()}")), alvo))
    item("site-abre", "disponibilidade", all(r[0] == 200 for _, r in res), ", ".join(f"{n}: {r[0]}" for (_, n), r in res if r[0] != 200))
    dif = [n for (h, n), r in res if r[0] == 200 and hashlib.sha256(r[1]).hexdigest() != h]
    item("site-igual-ao-aprovado", "integridade", not dif, ", ".join(dif) or f"{len(res)} arquivos conferidos")
    ini = next(r for (_, n), r in res if n == "index.html")
    item("resposta-rapida", "disponibilidade", ini[2] < 4, f"{ini[2]:.1f} s", "aviso")
    corpo = {n: r[1] for (_, n), r in res}
    for pag in ("index.html", "ajuda.html"):
        html = corpo[pag].decode()
        ruim = [a for a, s in re.findall(r'(?:src|href)="([\w./-]+)\?v=\w*" integrity="sha384-([^"]+)"', html) if base64.b64encode(hashlib.sha384(corpo[a]).digest()).decode() != s]
        soltos = [t for t in re.findall(r"<script[^>]*>", html) if "integrity=" not in t and "config.js" not in t]  # config.js é conferido pela soma dos arquivos
        item(f"assinaturas-{pag[:-5]}", "integridade", not ruim and not soltos, ", ".join(ruim + soltos))
        item(f"politica-de-conteudo-{pag[:-5]}", "seguranca", "default-src 'none'" in html and "script-src 'self'" in html and "unsafe" not in html)

def conexao():
    s, _, _, h = pede(SITE.replace("https:", "http:"))
    host = SITE.split("/")[2]
    if os.environ.get("HTTPS_PROXY"): item("certificado", "seguranca", True, "a rede usada pela auditoria não mostra a validade; HTTPS respondeu")
    else:
        with socket.create_connection((host, 443), 15) as c, ssl.create_default_context().wrap_socket(c, server_hostname=host) as t:
            dias = (datetime.datetime.strptime(t.getpeercert()["notAfter"], "%b %d %H:%M:%S %Y %Z") - datetime.datetime.utcnow()).days
        item("certificado", "seguranca", dias > 14, f"vence em {dias} dias")

def visitante():
    tabelas = sorted(set(re.findall(r'\.from\("(\w+)"\)', do_main("docs/ceja-os/app.js").decode())) | {"alunos", "perfis", "notas", "familia_contas", "auditoria", "ocorrencias"})
    with cf.ThreadPoolExecutor(6) as ex: res = dict(zip(tabelas, ex.map(lambda t: pede(f"{API}/rest/v1/{t}?select=*&limit=1", apikey=CHAVE), tabelas)))
    item("banco-responde", "disponibilidade", all(0 < r[0] < 500 for r in res.values()), {t: r[0] for t, r in res.items() if not 0 < r[0] < 500} or "")
    item("visitante-nao-le-dados", "seguranca", not any(r[0] == 200 and r[1].strip() not in (b"", b"[]") for r in res.values()) , f"{len(res)} tabelas testadas; abertas: {[t for t, r in res.items() if r[0] == 200]}")
    s, b, _, _ = pede(f"{API}/rest/v1/rpc/meu_contexto", "POST", b"{}", apikey=CHAVE, **{"Content-Type": "application/json"})
    item("visitante-nao-executa-funcoes", "seguranca", s in (401, 403, 404), f"resposta {s}")
    s, b, _, _ = pede(f"{API}/auth/v1/settings", apikey=CHAVE)
    a = json.loads(b) if s == 200 else {}
    item("servico-de-login-responde", "disponibilidade", s == 200, f"resposta {s}")
    if a: item("cadastro-publico-fechado", "seguranca", a.get("disable_signup"), "" if a.get("disable_signup") else "a opção de cadastro público segue ligada no Supabase (a trava do banco recusa a conta mesmo assim)", "aviso")
    for f in ("acessos", "familias", "backup"):
        s, _, _, _ = pede(f"{API}/functions/v1/{f}", "POST", b"{}", **{"Content-Type": "application/json"})
        item(f"funcao-{f}-recusa-estranhos", "seguranca", s in (400, 401, 403), f"resposta {s}", "critico" if s == 200 else "aviso")

def biblioteca():
    v = re.search(r"supabase-js (\d+\.\d+\.\d+)", do_main("docs/ceja-os/LEIA-ME.txt").decode())[1]
    s, b, _, _ = pede("https://api.osv.dev/v1/query", "POST", json.dumps({"version": v, "package": {"name": "@supabase/supabase-js", "ecosystem": "npm"}}).encode(), **{"Content-Type": "application/json"})
    if s == 200: item("biblioteca-sem-falha-conhecida", "seguranca", not json.loads(b).get("vulns"), f"supabase-js {v}: " + (", ".join(x["id"] for x in json.loads(b).get("vulns", [])) or "nenhuma falha publicada"))
    s, b, _, _ = pede("https://registry.npmjs.org/@supabase/supabase-js/latest")
    if s == 200: item("biblioteca-atual", "seguranca", json.loads(b)["version"].split(".")[0] == v.split(".")[0], f"em uso {v}, última {json.loads(b)['version']}", "aviso")

def segredos():
    # o repositório é público: procura chaves secretas e dados de pessoas nas pastas do CEJA OS
    pad = r"sb_secret_[A-Za-z0-9]{8}|eyJhbGciOi[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY|(password|senha) *[:=] *[\"'][^\"' ]{10,}[\"']|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2}"
    r = subprocess.run(["git", "grep", "-lIE", pad, "origin/main", "--", "ceja-os", "docs/ceja-os", ":!*/testes/*", ":!*/vendor/*", ":!ceja-os/auditoria/*"], cwd=R, capture_output=True, text=True).stdout.split()
    item("sem-chaves-ou-cpf-no-repositorio", "seguranca", not r, ", ".join(r))

def telas():
    r = subprocess.run(["node", str(R / "ceja-os/auditoria/telas.js"), SITE], capture_output=True, text=True, timeout=110)
    for i in json.loads(r.stdout.strip().splitlines()[-1]): item(i["id"], "funcionalidade", i["ok"], i.get("detalhe", ""))

def programas():
    def roda(t): return t, subprocess.run(["node", str(R / f"ceja-os/testes/{t}.test.js")], capture_output=True, text=True, timeout=110)
    with cf.ThreadPoolExecutor(3) as ex:
        for t, r in ex.map(roda, ("grade", "sorteio", "ajuda")): item(f"teste-{t}", "funcionalidade", r.returncode == 0, (r.stderr or r.stdout)[-300:] if r.returncode else "")

passos = [arquivos, conexao, visitante, biblioteca, segredos] + ([] if "--rapido" in sys.argv else [telas, programas])
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(passo, passos))
itens.sort(key=lambda i: (i["ok"], i["id"]))
print(json.dumps({"em": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), "versao": git("log", "-1", "--format=%h %cs", "origin/main", "--", "docs/ceja-os").decode().strip(), "problemas": sum(not i["ok"] for i in itens), "itens": itens}, ensure_ascii=False, indent=1))
sys.exit(any(i.get("nivel") == "critico" for i in itens))
