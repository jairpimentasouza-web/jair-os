import sys, re, importlib, unicodedata, soundfile as sf, scipy.signal as ss, difflib
from faster_whisper import WhisperModel
mod = importlib.import_module(sys.argv[1]); wav = sys.argv[2]
ref = " ".join(s for c in mod.CENAS for s in c["steps"])
a, sr = sf.read(wav, dtype="float32"); a = ss.resample_poly(a, 2, 3)
m = WhisperModel("small", device="cpu", compute_type="int8")
segs, _ = m.transcribe(a, language="pt", vad_filter=True)
hyp = " ".join(s.text for s in segs)
def norm(t):
    t = unicodedata.normalize("NFKD", t.lower()); t = "".join(ch for ch in t if not unicodedata.combining(ch))
    t = re.sub(r"chatgpt", "chat gpt", t)
    t = re.sub(r"\bproc ?([xv])\b", r"proc\1", t)
    t = re.sub(r"\b(k[eê]nva|kenva|canvas?)\b", "canva", t)
    t = re.sub(r"\bcap ?c[aâ]t\b", "capcut", t)
    t = re.sub(r"\bse nao\b", "senao", t)
    t = re.sub(r"\b(elf|eleif)\b", "elif", t)
    t = re.sub(r"\b(elsi|elce|elze)\b", "else", t)
    t = re.sub(r"\b(t[ií]quete|ticat|tiquet)\b", "ticket", t)
    t = re.sub(r"\b(duz|trez|quatroc|quinh|seisc|setec|oitoc|novec)entas\b", r"\1entos", t)
    t = re.sub(r"\b[sc][eé]s\b", "ses", t)
    t = re.sub(r"\bsoma ses\b", "somases", t)
    t = re.sub(r"\bconte? (ponto )?ses\b", "cont ponto ses", t)
    from num2words import num2words
    t = re.sub(r"e-?mail", "e mail", t)
    t = re.sub(r"r\$ ?(\d+),(\d\d)", lambda m: f"{m.group(1)} reais e {int(m.group(2))} centavos", t)
    t = re.sub(r"(\d)\.(\d{3})", r"\1\2", t)
    t = re.sub(r"(\d+),(\d+)", r"\1 vírgula \2", t)
    t = t.replace("%", " por cento").replace(" e meio por cento", " vírgula cinco por cento")
    t = re.sub(r"\d+", lambda m: num2words(int(m.group()), lang="pt_BR"), t)
    t = unicodedata.normalize("NFKD", t); t = "".join(ch for ch in t if not unicodedata.combining(ch))
    return re.sub(r"[^a-z% ]", " ", t).split()
R, H = norm(ref), norm(hyp)
sm = difflib.SequenceMatcher(None, R, H, autojunk=False)
ok = sum(b.size for b in sm.get_matching_blocks())
print(f"palavras no roteiro: {len(R)} | reconhecidas iguais: {ok} | acerto: {100*ok/len(R):.1f}%")
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag != "equal" and (i2 - i1) + (j2 - j1) > 0:
        print(tag, " ".join(R[i1:i2]), "=>", " ".join(H[j1:j2]))
