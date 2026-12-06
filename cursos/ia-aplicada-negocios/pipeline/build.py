"""Gera uma videoaula completa: slides 1920x1080 (Playwright), narração neural pt-BR (Kokoro),
legendas (ASS embutida + SRT), transições e mixagem final (ffmpeg).
Uso: python build.py aula01_cenas saida_dir
"""
import sys, os, re, json, html, importlib, subprocess, math
import numpy as np, soundfile as sf

mod = importlib.import_module(sys.argv[1]); OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
SR = 24000
VOICE = os.environ.get("VOICE", "pm_alex")
SPEED = float(os.environ.get("SPEED", "1.0"))
D_STEP, D_SCENE = 0.30, 0.60
PAUSA_FRASE, PAUSA_STEP, PAUSA_CENA = 0.28, 0.45, 0.55
TAG = f"{mod.AULA}  ·  Formação em IA Aplicada a Negócios"

# ---------- pronúncia (a legenda mantém a grafia correta) ----------
FALA = [(r"\bIA\b", "I.A."), (r"\bWhatsApp\b", "uótsap"), (r"\bTI\b", "tê í"), (r"\bPython\b", "Páiton"), (r"\bColab\b", "Côlab"), (r"\bprint\b", "prínt"), (r"\b[Ii]f\b", "íf"), (r"\b[Ee]lif\b", "élif"), (r"\b[Ee]lse\b", "élse"), (r"\bwhile\b", "uáil"), (r"\bdef\b", "déf"), (r"\bassert\b", "assért"), (r"\b[Jj][Ss][Oo][Nn]\b", "djêison"), (r"\bdumps\b", "dâmps"), (r"\bloads\b", "lôuds"), (r"\bAPIs\b", "á pê ís"), (r"\bpandas\b", "pândas"), (r"\bCSV\b", "cê ésse vê"), (r"\bitems\b", "áitems"), (r"\breturn\b", "ritârn"), (r"\bround\b", "ráund"),
        (r"\bChatGPT\b", "tchat gê pê tê"), (r"\bFree\b", "Frí"), (r"\bLooker Studio\b", "Lúker Stúdio"), (r"\bData Studio\b", "Dêita Stúdio"), (r"\b[Tt]icket\b", "tíquete"), (r"\bSOMASES\b", "Soma Sés"), (r"\bCONT\.SES\b", "Cont ponto Sés"), (r"\bSES\b", "Sés"), (r"\bPROCX\b", "Próc Xis"), (r"\bPROCV\b", "Próc Vê"), (r"\bNotebook\b", "Nôutbuk"), (r"\bElevenLabs\b", "Iléven Lébs"), (r"\bpodcast\b", "pódquest"), (r"\bHeyGen\b", "Rêi Djén"), (r"\bCapCut\b", "Kép Kât"), (r"\breel\b", "ríl"), (r"\bAleph\b", "Álef"), (r"\bGen\b", "Djén"), (r"\bGemini Omni\b", "Djêmini Ómni"), (r"\bOmni\b", "Ómni"), (r"\bDeepMind\b", "Dípmáind"), (r"\bFlow\b", "Flôu"), (r"\bVeo\b", "Vêo"), (r"\breels\b", "ríls"), (r"\bAPI\b", "á pê í"), (r"\bSora\b", "Sóra"), (r"\bRunway\b", "Rânuei"),  (r"\bAdobe Stock\b", "Adôubi Stók"), (r"\bAdobe\b", "Adôubi"), (r"\bFirefly\b", "Fáierflai"), (r"\bMidjourney\b", "Midijórni"), (r"\bIdeogram\b", "Idiogram"), (r"\bMagic Studio\b", "Méjic Stúdio"), (r"\bMagic Design\b", "Méjic Dizáin"), (r"\bMagic Write\b", "Méjic Ráite"), (r"\bAdobe Firefly\b", "Adôubi Fáierflai"), (r"\bstory\b", "stóri"), (r"\bC2PA\b", "cê dois pê á"), (r"\bNano Banana\b", "Nânou Banâna"), (r"\bSynthID\b", "Sínti ai dí"), (r"\bInstagram\b", "Ínstagram"), (r"\bDeepfakes\b", "dípfeiks"), (r"\b[Dd]eepfake\b", "dípfeik"), (r"\bCNPJ\b", "cê ene pê jota"), (r"\bLGPD\b", "éle gê pê dê"), (r"\bANPD\b", "á ene pê dê"), (r"\bCPF\b", "cê pê éfe"), (r"draw\.io", "dróu ponto ió"), (r"\bMiro\b", "Míro"), (r"\bCanva\b", "Kênva"), (r"\bmarkup\b", "márcap"), (r"\bPix\b", "Píx"), (r"\bNotebookLM\b", "Nôutbuk éle ême"), (r"\bOneDrive\b", "Uân Dráive"), (r"\bDrive\b", "Dráive"), (r"\bSuperGrok\b", "Súper Grók"), (r"\bTwitter\b", "Tuíter"), (r"\bxAI\b", "écs êi ai"), (r"\bGrok\b", "Grók"), (r"\bMax\b", "Méks"), (r"\bPersonal\b", "Pérsonal"), (r"\bFamily\b", "Fémili"), (r"\bPerplexity\b", "Perpléksiti"), (r"\bOffice\b", "Ófis"), (r"copilot\.microsoft\.com", "côpailót ponto máicrosoft ponto com"), (r"\bWord\b", "Uórd"), (r"\bExcel\b", "Écsel"), (r"\bOutlook\b", "Áutluk"), (r"\bHotmail\b", "Rótmeil"), (r"\bPowerPoint\b", "Páuer Póint"), (r"\bCopilot\b", "Côpailót"), (r"\bMicrosoft\b", "Máicrosoft"), (r"\bWindows\b", "Uíndous"), (r"\bEdge\b", "Édj"), (r"\bAI\b", "êi ai"), (r"\bOne\b", "Uân"), (r"\bPlay\b", "Plêi"), (r"gemini\.google\.com", "djêmini ponto gúgol ponto com"), (r"\bGemini\b", "Djêmini"), (r"\bGems\b", "Djéms"), (r"\bGoogle\b", "Gúgol"), (r"\bGmail\b", "Djimêil"), (r"\bAndroid\b", "Andróid"), (r"\bWorkspace\b", "Uôrkspeis"), (r"\bBusiness\b", "Bíznes"), (r"\bPlus\b", "Plâs"), (r"\bGo\b", "Gôu"), (r"chatgpt\.com/pricing", "tchat gê pê tê ponto com barra práicin"), (r"\bGPTs\b", "gê pê tês"), (r"\bGPT\b", "gê pê tê"), (r"\bOpenAI\b", "Ópen êi ai"), (r"chatgpt\.com", "tchat gê pê tê ponto com"), (r"\bfew-shot\b", "fiu xót"), (r"\bTeam\b", "Tím"), (r"\bEnterprise\b", "Énterpraiz"), (r"\bpricing\b", "práicin"), (r"\bPremium\b", "Prímium"), (r"\bUltra\b", "Últra"), (r"\bBAIRRO\b", "Bairro"), (r"R\$ ?(\d+)", r"\1 reais")]
def fala(t):
    for a, b in FALA: t = re.sub(a, b, t)
    return t
def frases(t):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", t) if s.strip()]

# ---------- HTML dos slides ----------
CSS = """
*{margin:0;padding:0;box-sizing:border-box}
body{width:1920px;height:1080px;font-family:Inter,sans-serif;color:#14213D;background:#F6F8FA;overflow:hidden}
.bar{position:absolute;left:0;top:0;width:22px;height:1080px;background:#0F8B8D}
.tag{position:absolute;right:70px;top:46px;font-size:24px;color:#6B7684;font-weight:500}
h1{position:absolute;left:110px;top:86px;right:110px;font-size:66px;font-weight:800;letter-spacing:-1px;line-height:1.1}
.ul{position:absolute;left:112px;top:178px;width:150px;height:9px;background:#E76F51;border-radius:5px}
.body{position:absolute;left:110px;right:110px;top:250px;bottom:190px}
.h{visibility:hidden}
ul.l{list-style:none} ul.l li{font-size:44px;line-height:1.3;margin:0 0 26px 0;padding-left:58px;position:relative;font-weight:500}
ul.l li:before{content:'';position:absolute;left:6px;top:22px;width:20px;height:20px;border-radius:50%;background:#0F8B8D}
ol.n{list-style:none;counter-reset:c} ol.n li{counter-increment:c;font-size:44px;line-height:1.3;margin:0 0 30px 0;padding-left:92px;position:relative;font-weight:500}
ol.n li:before{content:counter(c);position:absolute;left:0;top:-2px;width:62px;height:62px;border-radius:50%;background:#0F8B8D;color:#fff;font-weight:800;font-size:36px;display:flex;align-items:center;justify-content:center}
.box{background:#E6F1F2;border-left:10px solid #0F8B8D;border-radius:14px;padding:30px 40px;font-size:44px;font-weight:700;color:#0B5E60}
.grid{display:flex;gap:40px;height:100%}
.card{flex:1;background:#fff;border-radius:22px;box-shadow:0 6px 24px rgba(20,33,61,.08);padding:40px 36px;display:flex;flex-direction:column}
.num{font-size:120px;font-weight:800;color:#0F8B8D;text-align:center;line-height:1.1}
.cd{font-size:36px;text-align:center;margin-top:22px;line-height:1.3;font-weight:500}
.fonte{position:absolute;left:110px;bottom:200px;font-size:22px;color:#6B7684}
.concl{position:absolute;left:110px;right:110px;bottom:215px;background:#14213D;color:#fff;border-radius:22px;padding:30px 40px;font-size:40px;font-weight:700;text-align:center;white-space:nowrap;box-shadow:0 10px 40px rgba(0,0,0,.25)}
.brow{display:flex;align-items:center;height:96px;margin-bottom:14px}
.blab{width:560px;text-align:right;padding-right:30px;font-size:38px;font-weight:600}
.btr{position:relative;flex:1;height:64px}
.bfill{position:absolute;top:0;height:64px;border-radius:10px;background:#0F8B8D}
.bval{position:absolute;top:8px;font-size:40px;font-weight:800}
.c3 h3{font-size:40px;color:#0F8B8D;font-weight:800;margin-bottom:26px}
.c3 .p{font-size:32px;color:#5B6470;line-height:1.35;margin-bottom:26px} .c3 .s{font-size:34px;font-weight:700;line-height:1.35}
.c3 b{color:#E76F51}
.nota{position:absolute;left:110px;right:110px;bottom:200px;font-size:30px;color:#0B5E60;font-weight:600}
.mod h3{font-size:40px;font-weight:800;margin-bottom:12px} .mod .t{font-size:36px;font-weight:500;margin-bottom:auto;line-height:1.3}
.mod .c{font-size:28px;font-weight:700;color:#0F8B8D;line-height:1.3} .mod.on{background:#0F8B8D;color:#fff} .mod.on .c{color:#CFF1F1}
.cyc{display:flex;justify-content:space-between;align-items:center;margin-top:60px}
.circ{width:270px;height:270px;border-radius:50%;background:#E6F1F2;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
.circ .k{font-size:84px;font-weight:800;color:#0F8B8D} .circ .v{font-size:32px;font-weight:700;padding:0 20px}
.circ.last{background:#0F8B8D} .circ.last .k,.circ.last .v{color:#fff}
.arr{font-size:60px;color:#9AA4B2}
.big{display:flex;gap:70px;align-items:center;height:100%}
.bigb{width:720px;background:#fff;border-radius:26px;box-shadow:0 6px 24px rgba(20,33,61,.08);padding:60px;text-align:center}
.bigb .g{font-size:150px;font-weight:800;color:#0F8B8D;line-height:1} .bigb .lg{font-size:36px;margin-top:24px;font-weight:500}
.regra{background:#14213D;color:#fff;border-radius:22px;padding:44px 52px;font-size:52px;font-weight:800;line-height:1.25;margin-bottom:56px}
.chatw{display:flex;flex-direction:column;gap:30px;background:#E9EEF2;border-radius:26px;padding:36px 44px;height:100%}
.who{font-size:24px;font-weight:700;color:#6B7684;margin-bottom:8px}
.bub{border-radius:22px;padding:24px 32px;font-size:33px;line-height:1.38;max-width:1350px}
.me{align-self:flex-end;background:#D7F5DD} .ai{align-self:flex-start;background:#fff;box-shadow:0 4px 16px rgba(0,0,0,.06)}
.me.long{font-size:27px}
.cod{background:#1E2430;color:#E6EDF3;border-radius:22px;padding:40px 48px;font:500 40px/1.5 "DejaVu Sans Mono",monospace;white-space:pre;margin-bottom:36px}
.cod .pr{color:#7EE787}
.saida{background:#fff;border-left:10px solid #0F8B8D;border-radius:14px;padding:28px 40px;font:500 38px/1.45 "DejaVu Sans Mono",monospace;white-space:pre;box-shadow:0 4px 16px rgba(0,0,0,.06)}
.saida .who{font-family:sans-serif}
.cnota{font-size:34px;font-weight:600;margin-top:34px;color:#B5431F}
.aviso{font-size:30px;font-weight:700;padding:14px 26px;border-radius:12px;align-self:flex-start}
.aviso.laranja{background:#FDE3DA;color:#B5431F} .aviso.verde{background:#DDF3E4;color:#1F7A3A}
.lt{display:grid;grid-template-columns:1fr 1fr 1fr;gap:36px}
.let{background:#fff;border-radius:22px;box-shadow:0 6px 24px rgba(20,33,61,.08);padding:40px 36px;min-height:250px;display:flex;gap:28px;align-items:center}
.let .L{min-width:130px;height:130px;border-radius:20px;background:#0F8B8D;color:#fff;font-size:72px;font-weight:800;display:flex;align-items:center;justify-content:center}
.let .w{font-size:44px;font-weight:800} .let .q{font-size:32px;color:#5B6470;margin-top:6px;line-height:1.3}
.capa{background:#14213D;color:#fff}
.capa .k{position:absolute;left:120px;top:190px;font-size:30px;letter-spacing:4px;color:#8FD3D4;font-weight:700}
.capa .t{position:absolute;left:120px;top:260px;font-size:120px;font-weight:800;letter-spacing:-2px}
.capa .s{position:absolute;left:120px;right:200px;top:420px;font-size:64px;font-weight:600;line-height:1.2}
.capa .line{position:absolute;left:0;right:0;top:700px;height:12px;background:#E76F51}
.tb{width:100%;border-collapse:separate;border-spacing:0;background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 6px 24px rgba(20,33,61,.08)}
.tb th{background:#14213D;color:#fff;font-weight:700;text-align:left;padding:16px 22px}
.tb td{padding:12px 22px;border-top:1px solid #E3E8EE;font-weight:500}
.tb tr.mk td{background:#FDE3DA;color:#B5431F;font-weight:700}
.tb tr.ok td{background:#DDF3E4;color:#1F7A3A;font-weight:700}
.capa .r{position:absolute;left:120px;top:740px;font-size:32px;color:#C9D3DD}
"""
def e(t): return html.escape(t)
def vis(i, s): return "" if i <= s else " h"

def corpo(c, s):
    t = c["tipo"]
    if t == "capa":
        return f'<div class="k">{e(c["kicker"])}</div><div class="t">{e(c["titulo"])}</div><div class="s">{e(c["sub"])}</div><div class="line"></div><div class="r">{e(c["rodape"])}</div>'
    h = f'<div class="bar"></div><div class="tag">{e(TAG)}</div><h1>{e(c["titulo"])}</h1><div class="ul"></div>'
    if t == "lista":
        st = c.get("step_itens") or [i + 1 for i in range(len(c["itens"]))]
        tagn = "ol class='n'" if c.get("numerada") else "ul class='l'"
        li = "".join(f'<li class="{vis(st[i], s)}">{e(x)}</li>' for i, x in enumerate(c["itens"]))
        d = ""
        if c.get("destaque"):
            d = f'<div class="box{vis(c["step_destaque"], s)}" style="margin-top:40px">{e(c["destaque"])}</div>'
        return h + f'<div class="body"><{tagn}>{li}</{tagn.split()[0]}>{d}</div>'
    if t == "numeros":
        cards = "".join(f'<div class="card{vis(i + 1, s)}" style="justify-content:center"><div class="num">{e(n)}</div><div class="cd">{e(d)}</div></div>' for i, (n, d) in enumerate(c["cards"]))
        concl = f'<div class="concl">{e(c["conclusao"])}</div>' if s >= 4 else ""
        return h + f'<div class="body" style="bottom:430px"><div class="grid">{cards}</div></div><div class="fonte" style="bottom:388px">{e(c["fonte"])}</div>' + concl
    if t == "barras":
        mx = max(abs(v) for _, v in c["barras"]); rows = ""
        for lab, v in c["barras"]:
            neg = v < 0; step = 1 if neg else 0
            w = abs(v) / mx * 78; z = 4
            fill = f'left:{z - w:.2f}%;width:{w:.2f}%;background:#E76F51' if neg else f'left:{z}%;width:{w:.2f}%'
            val = ("+" if v > 0 else "−") + f"{abs(v)}%"
            vpos = f'left:{z + 1.5}%' if neg else f'left:{z + w + 1.5:.2f}%'
            col = "#E76F51" if neg else "#14213D"
            rows += f'<div class="brow{vis(step, s)}"><div class="blab" style="{"color:#E76F51;font-weight:800" if neg else ""}">{e(lab)}</div><div class="btr"><div class="bfill" style="{fill}"></div><div class="bval" style="{vpos};color:{col}">{val}</div></div></div>'
        return h + f'<div class="body" style="top:270px">{rows}</div><div class="fonte">{e(c["fonte"])}</div>'
    if t == "definicao":
        li = "".join(f'<li>{e(x)}</li>' for x in c["itens"])
        return h + f'<div class="body"><div class="box" style="font-weight:600;font-size:42px;line-height:1.35">{e(c["definicao"])}</div><ul class="l{vis(1, s)}" style="margin-top:56px">{li}</ul></div>'
    if t == "cards3":
        r1, r2 = c.get("rotulos", ["Problema:", "Solução:"])
        cards = "".join(f'<div class="card c3{vis(i + 1, s)}"><h3>{e(n)}</h3><div class="p"><b>{e(r1)}</b> {e(p)}</div><div class="s">{e(r2)} {e(so)}</div></div>' for i, (n, p, so) in enumerate(c["cards"]))
        return h + f'<div class="body" style="bottom:290px"><div class="grid">{cards}</div></div><div class="nota{vis(4, s)}">{e(c["nota"])}</div>'
    if t == "modulos":
        cards = "".join(f'<div class="card mod{" on" if s == i + 1 else ""}{vis(i + 1, s)}"><h3>{e(m)}</h3><div class="t">{e(tt)}</div><div class="c">{e(cc)}</div></div>' for i, (m, tt, cc) in enumerate(c["cards"]))
        return h + f'<div class="body"><div class="grid">{cards}</div></div>'
    if t == "ciclo":
        parts = []
        for i, p in enumerate(c["passos"]):
            if i: parts.append(f'<div class="arr{vis(i + 1, s)}">›</div>')
            parts.append(f'<div class="circ{" last" if i == 4 else ""}{vis(i + 1, s)}"><div class="k">{i + 1}</div><div class="v">{e(p)}</div></div>')
        return h + f'<div class="body"><div class="cyc">{"".join(parts)}</div></div><div class="nota{vis(6, s)}" style="font-size:38px">{e(c["nota"])}</div>'
    if t == "grande":
        li = "".join(f'<li>{e(x)}</li>' for x in c["itens"])
        return h + f'<div class="body"><div class="big"><div class="bigb"><div class="g">{e(c["grande"])}</div><div class="lg">{e(c["legenda"])}</div></div><ul class="l{vis(1, s)}">{li}</ul></div></div>'
    if t == "regra":
        li = "".join(f'<li>{e(x)}</li>' for x in c["itens"])
        return h + f'<div class="body"><div class="regra">{e(c["frase"])}</div><ul class="l{vis(1, s)}">{li}</ul></div>'
    if t == "chat":
        long = " long" if len(c["pedido"]) > 160 else ""
        return h + (f'<div class="body" style="top:240px;bottom:180px"><div class="chatw">'
                    f'<div class="me bub{long}"><div class="who">Você</div>{e(c["pedido"])}</div>'
                    f'<div class="ai bub{vis(1, s)}"><div class="who">Assistente de IA · exemplo de resposta gerada por IA</div>{e(c["resposta"])}</div>'
                    f'<div class="aviso {c["cor"]}{vis(1, s)}">{e(c["aviso"])}</div></div></div>')
    if t == "codigo":
        sd = f'<div class="saida{vis(c.get("step_saida", 1), s)}"><div class="who">{e(c.get("rot_saida", "Resultado"))}</div>{e(c["saida"])}</div>' if c.get("saida") else ""
        nt = f'<div class="cnota{vis(c.get("step_nota", 2), s)}">{e(c["nota"])}</div>' if c.get("nota") else ""
        cs = ' style="font-size:31px;padding:28px 44px;margin-bottom:24px"' if c["codigo"].count("\n") >= 7 or max(len(x) for x in c["codigo"].split("\n")) > 62 else ""
        return h + f'<div class="body"><div class="cod"{cs}>{e(c["codigo"])}</div>{sd}{nt}</div>'
    if t == "bairro":
        cells = "".join(f'<div class="let{vis(1 if i < 3 else 2, s)}"><div class="L">{e(L)}</div><div><div class="w">{e(w)}</div><div class="q">{e(q)}</div></div></div>' for i, (L, w, q) in enumerate(c["letras"]))
        return h + f'<div class="body" style="top:270px"><div class="lt">{cells}</div></div>'
    if t == "barras2":
        def col(tt, xs, cor, bg, st):
            li = "".join(f'<li style="margin-bottom:22px">{e(x)}</li>' for x in xs)
            return f'<div class="card{vis(st, s)}" style="background:{bg}"><h3 style="font-size:46px;font-weight:800;color:{cor};margin-bottom:28px">{tt}</h3><ul class="l" style="font-size:38px">{li}</ul></div>'
        return h + f'<div class="body"><div class="grid">{col(c.get("titulos", ["✔ Faz bem", "✘ Faz mal"])[0], c["bem"], *(("#B5431F", "#FDEEE9") if c.get("inverter") else ("#1F7A3A", "#EEF8F1")), 0)}{col(c.get("titulos", ["✔ Faz bem", "✘ Faz mal"])[1], c["mal"], *(("#1F7A3A", "#EEF8F1") if c.get("inverter") else ("#B5431F", "#FDEEE9")), 1)}</div></div>'
    if t == "tabela":
        n = len(c["linhas"]); fs = 34 if n <= 5 else (31 if n <= 8 else 26)
        th = "".join(f"<th>{e(x)}</th>" for x in c["cabecalho"])
        mk = c.get("marcar", []); ok = c.get("ok", []); sm = c.get("step_marcar", 1)
        def cls(i):
            if i in mk and s >= sm: return ' class="mk"'
            if i in ok and s >= sm: return ' class="ok"'
            return ""
        trs = "".join(f"<tr{cls(i)}>" + "".join(f"<td>{e(str(v))}</td>" for v in row) + "</tr>" for i, row in enumerate(c["linhas"]))
        nota = f'<div class="nota{vis(c.get("step_nota", 1), s)}" style="font-size:32px">{e(c["nota"])}</div>' if c.get("nota") else ""
        return h + f'<div class="body" style="top:230px"><table class="tb" style="font-size:{fs}px">{"<tr>" + th + "</tr>"}{trs}</table></div>' + nota
    raise ValueError(t)

def pagina(c, s):
    if c["tipo"] == "tela":  # prévia apenas: no vídeo final entra a gravação real da interface
        return (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body style="background:#14213D;color:#fff">'
                f'<div style="position:absolute;left:110px;top:120px;font-size:30px;color:#9FD9DA;font-weight:700">GRAVAÇÃO REAL · {e(c["site"])} · passo {c["passos"][s]}</div>'
                f'<div style="position:absolute;left:110px;top:190px;right:110px;font-size:58px;font-weight:800">{e(c["titulo"])}</div>'
                f'<div style="position:absolute;left:110px;top:330px;right:110px;font-size:36px;line-height:1.45;color:#DDE3EA">{e(c["steps"][s])}</div></body></html>')
    cls = "capa" if c["tipo"] == "capa" else ""
    return f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body class="{cls}">{corpo(c, s)}</body></html>'

# ---------- 1) slides ----------
imgs = []; man = []
for ci, c in enumerate(mod.CENAS):
    row = []
    for si in range(len(c["steps"])):
        f = f"{OUT}/s{ci:02d}_{si}"; open(f + ".html", "w", encoding="utf-8").write(pagina(c, si)); row.append(f + ".png"); man.append(f)
    imgs.append(row)
json.dump(man, open(f"{OUT}/man.json", "w"))
subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "shot.js"), f"{OUT}/man.json"], check=True)
print("slides ok", sum(len(r) for r in imgs))
if os.environ.get("PREVIEW"): sys.exit(0)

# ---------- 2) narração ----------
from kokoro import KPipeline
pipe = KPipeline(lang_code="p", repo_id="hexgrad/Kokoro-82M")
def sil(sec): return np.zeros(int(sec * SR), dtype=np.float32)
audio = []; t = 0.0; cues = []; durs = []
for ci, c in enumerate(mod.CENAS):
    dr = []
    for si, txt in enumerate(c["steps"]):
        seg = []
        for fr in frases(txt):
            a = np.concatenate([x.numpy() for _, _, x in pipe(fala(fr), voice=VOICE, speed=SPEED)]).astype(np.float32)
            cues.append((t, t + len(a) / SR, fr)); seg += [a, sil(PAUSA_FRASE)]; t += len(a) / SR + PAUSA_FRASE
        extra = PAUSA_CENA if si == len(c["steps"]) - 1 else PAUSA_STEP
        seg.append(sil(extra)); t += extra
        a = np.concatenate(seg); audio.append(a); dr.append(len(a) / SR)
    durs.append(dr)
audio.append(sil(D_SCENE + 0.4))
full = np.concatenate(audio); sf.write(f"{OUT}/narracao.wav", full, SR)
print("audio ok", round(len(full) / SR, 1), "s")

# ---------- 3) legendas ----------
def ts_srt(x): h = int(x // 3600); m = int(x % 3600 // 60); s_ = x % 60; return f"{h:02d}:{m:02d}:{int(s_):02d},{int(round((s_ % 1) * 1000)) % 1000:03d}"
def ts_ass(x): h = int(x // 3600); m = int(x % 3600 // 60); s_ = x % 60; return f"{h}:{m:02d}:{s_:05.2f}"
def partes(fr, n=84):
    w = fr.split(); out = []; cur = ""
    for x in w:
        if len(cur) + len(x) + 1 > n and cur: out.append(cur); cur = x
        else: cur = (cur + " " + x).strip()
    out.append(cur); return out
subs = []
for a, b, fr in cues:
    ps = partes(fr); tot = sum(len(x) for x in ps); cur = a
    for x in ps:
        d = (b - a) * len(x) / tot; subs.append((cur, cur + d, x)); cur += d
with open(f"{OUT}/legenda.srt", "w", encoding="utf-8") as f:
    for i, (a, b, x) in enumerate(subs, 1): f.write(f"{i}\n{ts_srt(a)} --> {ts_srt(b)}\n{x}\n\n")
ASS = ("[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\nWrapStyle: 0\n\n[V4+ Styles]\n"
       "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
       "Style: L,Inter SemiBold,46,&H00FFFFFF,&H00FFFFFF,&H403D2114,&H403D2114,0,0,0,0,100,100,0,0,3,14,0,2,220,220,42,1\n\n"
       "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n")
with open(f"{OUT}/legenda.ass", "w", encoding="utf-8") as f:
    f.write(ASS)
    for a, b, x in subs: f.write(f"Dialogue: 0,{ts_ass(a)},{ts_ass(b)},L,,0,0,0,,{x}\n")

# ---------- aula com gravação real de tela: a montagem final roda no Asus (compor.py) ----------
if any(c["tipo"] == "tela" for c in mod.CENAS):
    plano = {"aula": mod.AULA, "D_STEP": D_STEP, "D_SCENE": D_SCENE, "selo": getattr(mod, "SELO", ""), "cenas": []}
    for ci, c in enumerate(mod.CENAS):
        if c["tipo"] == "tela":
            mold = f"moldura{ci:02d}.png"
            subprocess.run(["/usr/local/bin/python3", os.path.join(os.path.dirname(os.path.abspath(__file__)), "moldura.py"), f"{OUT}/{mold}",
                            c.get("chip", getattr(mod, "CHIP", "INTERFACE REAL")), c["titulo"]], check=True)
            plano["cenas"].append({"tipo": "tela", "gravacao": c["gravacao"], "passos": c["passos"], "durs": durs[ci], "moldura": mold})
        else:
            plano["cenas"].append({"tipo": "slides", "imgs": [os.path.basename(x) for x in imgs[ci]], "durs": durs[ci]})
    json.dump(plano, open(f"{OUT}/plano.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("PLANO", round(sum(sum(d) for d in durs) + D_SCENE, 1), "s")
    sys.exit(0)

# ---------- 4) vídeo ----------
def run(cmd): subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
clips = []; scene_len = []
for ci, row in enumerate(imgs):
    dr = durs[ci]; n = len(row); out = f"{OUT}/c{ci:02d}.mp4"
    ins = []
    for i, f in enumerate(row):
        ln = dr[i] + (D_STEP if i < n - 1 else D_SCENE)
        ins += ["-loop", "1", "-framerate", "30", "-t", f"{ln:.3f}", "-i", f]
    if n == 1:
        flt = "[0:v]format=yuv420p[v]"
    else:
        parts = []; prev = "[0:v]"; off = 0.0
        for i in range(1, n):
            off += dr[i - 1]; lab = f"[x{i}]"
            parts.append(f"{prev}[{i}:v]xfade=transition=fade:duration={D_STEP}:offset={off:.3f}{lab}"); prev = lab
        flt = ";".join(parts) + f";{prev}format=yuv420p[v]"
    run(["ffmpeg", "-y", *ins, "-filter_complex", flt, "-map", "[v]", "-r", "30", "-c:v", "libx264", "-preset", "medium", "-crf", "14", out])
    clips.append(out); scene_len.append(sum(dr))
print("clips ok")
ins = []
for f in clips: ins += ["-i", f]
parts = []; prev = "[0:v]"; off = 0.0
for i in range(1, len(clips)):
    off += scene_len[i - 1]; lab = f"[y{i}]"
    tr = "fade"
    parts.append(f"{prev}[{i}:v]xfade=transition={tr}:duration={D_SCENE}:offset={off:.3f}{lab}"); prev = lab
ass = os.path.abspath(f"{OUT}/legenda.ass").replace(":", r"\:")
flt = ";".join(parts) + f";{prev}subtitles='{ass}'[v]"
na = len(clips)
run(["ffmpeg", "-y", *ins, "-i", f"{OUT}/narracao.wav", "-filter_complex", flt + f";[{na}:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]",
     "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-profile:v", "high",
     "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", f"{OUT}/final_legendado.mp4"])
flt2 = ";".join(parts) + f";{prev}null[v]"
run(["ffmpeg", "-y", *ins, "-i", f"{OUT}/narracao.wav", "-filter_complex", flt2 + f";[{na}:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]",
     "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-profile:v", "high",
     "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", f"{OUT}/final_sem_legenda.mp4"])
json.dump({"scene_len": scene_len, "durs": durs}, open(f"{OUT}/tempos.json", "w"))
print("FIM", round(sum(scene_len) + D_SCENE, 1), "s")
