"""Montagem final de uma aula com gravação real de tela (roda no Asus; só Python + ffmpeg).
Entrada (pasta da aula): plano.json, slides sNN_k.png, narracao.wav, legenda.ass, selo.png (opcional), fonts/
Gravações: <GRAV>/<id>.mp4 e <id>_marcas.json (gerados por gravar3.js).
Uso: python compor.py <pasta_da_aula> <pasta_gravacoes>
Cada passo da tela usa o trecho [ini, fim] da gravação, ajustado à duração da narração:
acelera um pouco se a gravação for mais longa; congela o último quadro se for mais curta.
"""
import sys, os, json, subprocess

AULA, GRAV = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
os.chdir(AULA)
P = json.load(open("plano.json", encoding="utf-8"))
D_STEP, D_SCENE = P["D_STEP"], P["D_SCENE"]
log = open("compor.log", "w", encoding="utf-8")
def run(cmd):
    r = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    if r.returncode: log.write("ERRO " + " ".join(cmd)[:300] + "\n" + r.stderr[-1500:] + "\n"); log.flush(); raise SystemExit(1)
ENC = ["-c:v", "libx264", "-preset", "medium", "-crf", "14", "-pix_fmt", "yuv420p", "-r", "30"]

def parado_desde(src, ini, v):
    """Instante (relativo a ini) em que a tela parou de mudar até o fim do trecho, ou None.
    Usado quando a IA demora a responder: corta a espera parada em vez de acelerar demais."""
    r = subprocess.run(["ffmpeg", "-ss", f"{ini:.3f}", "-t", f"{v:.3f}", "-i", src, "-vf", "scale=480:-1,freezedetect=n=0.002:d=1.5",
                        "-an", "-f", "null", "-"], stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding="utf-8", errors="replace")
    ult, fim_ult = None, None
    for ln in r.stderr.splitlines():
        if "freeze_start:" in ln: ult, fim_ult = float(ln.split("freeze_start:")[1].split()[0]), None
        elif "freeze_end:" in ln: fim_ult = float(ln.split("freeze_end:")[1].split()[0])
    return ult if ult is not None and fim_ult is None else None
selo = os.path.exists("selo.png")
NARR = "narracao.flac" if os.path.exists("narracao.flac") else "narracao.wav"

clips, scene_len = [], []
for ci, c in enumerate(P["cenas"]):
    dr = c["durs"]; n = len(dr); out = f"c{ci:02d}.mp4"
    if c["tipo"] == "slides":
        ins = []
        for i, f in enumerate(c["imgs"]):
            ln = dr[i] + (D_STEP if i < n - 1 else D_SCENE)
            ins += ["-loop", "1", "-framerate", "30", "-t", f"{ln:.3f}", "-i", f]
        if n == 1: flt = "[0:v]format=yuv420p[v]"
        else:
            parts, prev, off = [], "[0:v]", 0.0
            for i in range(1, n):
                off += dr[i - 1]; lab = f"[x{i}]"
                parts.append(f"{prev}[{i}:v]xfade=transition=fade:duration={D_STEP}:offset={off:.3f}{lab}"); prev = lab
            flt = ";".join(parts) + f";{prev}format=yuv420p[v]"
        run(["ffmpeg", "-y", *ins, "-filter_complex", flt, "-map", "[v]", *ENC, out])
    else:
        M = json.load(open(os.path.join(GRAV, c["gravacao"] + "_marcas.json"), encoding="utf-8"))
        src = os.path.join(GRAV, c["gravacao"] + ".mp4"); partes = []
        for i, p in enumerate(c["passos"]):
            m = M["marcas"][p]; v = max(m["fim"] - m["ini"], 0.2)
            ln = dr[i] + (D_SCENE if i == n - 1 else 0.0)
            if v > 1.6 * ln:  # espera longa: corta o trecho final parado (mantém 1 s do resultado pronto)
                pz = parado_desde(src, m["ini"], v)
                if pz is not None and pz + 1.0 < v:
                    log.write(f"cena {ci} passo {p}: parado desde {pz:.1f}s de {v:.1f}s\n"); v = max(pz + 1.0, 0.5)
                    # corta até 2,5 s de "pensando" no começo, para a resposta já estar na tela quando a narração a comenta
                    pula = min(2.5, max(0.0, pz - 2.5)); m = dict(m, ini=m["ini"] + pula); v = max(v - pula, 0.5)
            if v > ln: f = f"setpts=PTS*{ln / v:.5f}"
            else: f = f"tpad=stop_mode=clone:stop_duration={ln - v + 0.2:.3f}"
            log.write(f"cena {ci} passo {p}: gravacao {v:.1f}s narracao {ln:.1f}s fator {v / ln:.2f}\n")
            o = f"t{ci:02d}_{i}.mp4"
            run(["ffmpeg", "-y", "-ss", f"{m['ini']:.3f}", "-t", f"{v:.3f}", "-i", src, "-vf", f"{f},fps=30,format=yuv420p", "-t", f"{ln:.3f}", "-an", *ENC, o])
            partes.append(o)
        open(f"t{ci:02d}.txt", "w").write("".join(f"file '{x}'\n" for x in partes))
        if c.get("moldura"):  # padrão do curso: gravação dentro da janela arredondada, sobre o fundo com chip e título
            run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", f"t{ci:02d}.txt", "-i", c["moldura"],
                 "-filter_complex", "[0:v]scale=1536:864:flags=lanczos,pad=1920:1080:192:104:black[r];[r][1:v]overlay=0:0,format=yuv420p[v]", "-map", "[v]", *ENC, out])
        elif selo:
            run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", f"t{ci:02d}.txt", "-i", "selo.png",
                 "-filter_complex", "[0:v][1:v]overlay=0:0,format=yuv420p[v]", "-map", "[v]", *ENC, out])
        else:
            run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", f"t{ci:02d}.txt", *ENC, out])
    clips.append(out); scene_len.append(sum(dr)); log.write(f"clipe {out} ok\n"); log.flush()

ins = []
for f in clips: ins += ["-i", f]
parts, prev, off = [], "[0:v]", 0.0
for i in range(1, len(clips)):
    off += scene_len[i - 1]; lab = f"[y{i}]"
    parts.append(f"{prev}[{i}:v]xfade=transition=fade:duration={D_SCENE}:offset={off:.3f}{lab}"); prev = lab
na = len(clips)
AUD = f";[{na}:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]"
FIM = ["-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", "17", "-pix_fmt", "yuv420p", "-profile:v", "high",
       "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart"]
run(["ffmpeg", "-y", *ins, "-i", NARR, "-filter_complex", ";".join(parts) + f";{prev}subtitles=legenda.ass:fontsdir=fonts[v]" + AUD, *FIM, "final_legendado.mp4"])
run(["ffmpeg", "-y", *ins, "-i", NARR, "-filter_complex", ";".join(parts) + f";{prev}null[v]" + AUD, *FIM, "final_sem_legenda.mp4"])
log.write(f"FIM {sum(scene_len) + D_SCENE:.1f}s\n"); log.close()
print("FIM")
