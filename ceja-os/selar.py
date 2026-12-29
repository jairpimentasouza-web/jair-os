"""Atualiza versões (?v=), integridade (SRI) e SHA256SUMS.txt do site do CEJA OS. Rode depois de mudar qualquer arquivo."""
import base64, hashlib, pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent / "docs" / "ceja-os"
html = (R / "index.html").read_text(encoding="utf8")
def selo(m):
    b = (R / m[2]).read_bytes()
    r = f'{m[1]}="{m[2]}?v={hashlib.sha256(b).hexdigest()[:10]}"'
    return r + (f' integrity="sha384-{base64.b64encode(hashlib.sha384(b).digest()).decode()}"' if m[3] else "")
html = re.sub(r'(src|href)="([\w./-]+)\?v=\w*"( integrity="[^"]*")?', selo, html)
(R / "index.html").write_text(html, encoding="utf8")
nomes = sorted(str(p.relative_to(R)) for p in R.rglob("*") if p.is_file() and p.name != "SHA256SUMS.txt")
(R / "SHA256SUMS.txt").write_text("".join(f"{hashlib.sha256((R / n).read_bytes()).hexdigest()}  {n}\n" for n in nomes), encoding="utf8")
