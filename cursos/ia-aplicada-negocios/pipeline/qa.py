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
    W = {"0":"zero","1":"um","2":"dois","3":"tres","4":"quatro","5":"cinco","6":"seis","7":"sete","8":"oito","9":"nove","10":"dez","20":"vinte","30":"trinta","50":"cinquenta","100":"cem"}
    return [W.get(w, w) for w in re.sub(r"[^a-z0-9% ]", " ", t).split()]
R, H = norm(ref), norm(hyp)
sm = difflib.SequenceMatcher(None, R, H, autojunk=False)
ok = sum(b.size for b in sm.get_matching_blocks())
print(f"palavras no roteiro: {len(R)} | reconhecidas iguais: {ok} | acerto: {100*ok/len(R):.1f}%")
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag != "equal" and (i2 - i1) + (j2 - j1) > 0:
        print(tag, " ".join(R[i1:i2]), "=>", " ".join(H[j1:j2]))
