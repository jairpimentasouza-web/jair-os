"""Linha de comando do Robô de Videoaulas.

  python -m robo novo "Segunda lei de Newton" --publico "1ª série EM" --minutos 5
  python -m robo validar exemplos/segunda-lei-newton.yaml
  python -m robo previa exemplos/segunda-lei-newton.yaml --cena experimento
  python -m robo produzir exemplos/segunda-lei-newton.yaml [--rascunho] [--cenas a,b]
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path


def _validar(args) -> int:
    from robo.fala import preparar
    from robo.roteiro import carregar

    r, valores = carregar(args.roteiro)
    falas = {c.id: preparar(c.narracao, r.pronuncia) for c in r.cenas}
    palavras = sum(len(f.palavras) for f in falas.values())
    pausas = [p for f in falas.values() for p in f.pausas.values()]
    pensar = [d for d, tp in pausas if tp == "pensar"]
    ritmo = 135 * r.voz.velocidade  # aula calma
    minutos = palavras / ritmo + sum(d for d, _ in pausas) / 60
    print(f"✅ roteiro válido: {r.titulo}")
    print(f"   {len(r.cenas)} cenas · {palavras} palavras faladas · ~{minutos:.1f} min com pausas "
          f"({len(pausas)} pausas, {len(pensar)} tempos para pensar)")
    print(f"   voz: {r.voz.provedor} {r.voz.voz or ''} · visual: {r.visual.largura}x{r.visual.altura} @{r.visual.fps}fps, tema {r.visual.tema}")
    if valores:
        print("   variáveis: " + ", ".join(f"{k}={v:g}" for k, v in valores.items()))
    if args.fala:
        for c in r.cenas:
            f = falas[c.id]
            partes = []
            for i, w in enumerate(f.palavras + [""]):
                if i in f.pausas:
                    d, tp = f.pausas[i]
                    partes.append(f"⏳{d:g}s" if tp == "pensar" else f"⏸{d:g}s")
                if w:
                    partes.append(w)
            print(f"\n[{c.id}] " + " ".join(partes))
    return 0


def _produzir(args) -> int:
    from robo.pipeline import produzir

    cenas = args.cenas.split(",") if args.cenas else None
    res = produzir(args.roteiro, args.saida, rascunho=args.rascunho, so_cenas=cenas, refinar=args.refinar, workers=args.workers)
    return 0 if res.get("aprovado", True) else 2


def _previa(args) -> int:
    from robo.pipeline import previa

    ts = [float(x) for x in args.t.split(",")] if args.t else None
    for p in previa(args.roteiro, args.cena, ts, args.saida):
        print(p)
    return 0


def _narrar(args) -> int:
    from robo.pipeline import slug
    from robo.roteiro import carregar
    from robo.voz import narrar

    r, _ = carregar(args.roteiro)
    pasta = Path(args.saida or Path("saida") / slug(r.titulo))
    res = narrar(r, pasta, refinar=args.refinar)
    for cid, n in res.items():
        print(f"{cid}: {n.duracao:.1f}s → {n.wav}")
    return 0


def _novo(args) -> int:
    from robo.roteirista import escrever_roteiro

    destino = escrever_roteiro(
        tema=args.tema, publico=args.publico, minutos=args.minutos, destino=args.saida, voz=args.voz,
        tema_visual=args.visual, contexto=Path(args.contexto).read_text(encoding="utf-8") if args.contexto else None,
        revisar=not args.sem_revisao,
    )
    print(f"📝 roteiro salvo em {destino}")
    return 0


def _baixar(args) -> int:
    from robo.voz.kokoro import baixar_modelos

    print(f"modelos em {baixar_modelos()}")
    return 0


def _vozes(args) -> int:
    from robo.fala import preparar
    from robo.roteiro import Voz
    from robo.voz import provedor
    from robo.voz.base import salvar_wav

    texto = args.texto or "Olá! Hoje vamos entender, passo a passo, por que um corpo acelera quando uma força resultante atua sobre ele."
    cfg = Voz(provedor=args.provedor, voz=args.voz, velocidade=args.velocidade, estilo=args.estilo)
    s = provedor(cfg).sintetizar(preparar(texto))
    destino = Path(args.saida or f"amostra-{args.provedor}-{args.voz or 'padrao'}.wav")
    salvar_wav(destino, s.audio)
    print(f"🔊 {destino} ({s.duracao:.1f}s)")
    return 0


def _chaves(args) -> int:
    from robo import chaves

    if args.preparar_envio:
        print(chaves.preparar_envio())
    elif args.importar:
        print("guardadas: " + (", ".join(chaves.importar(args.importar)) or "nenhuma"))
    else:
        return chaves.guardar()
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="robo", description="Robô de Videoaulas do Jair OS")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("validar", help="valida o roteiro e mostra estatísticas")
    p.add_argument("roteiro")
    p.add_argument("--fala", action="store_true", help="mostra o texto exatamente como será falado")
    p.set_defaults(f=_validar)

    p = sub.add_parser("produzir", help="produz a videoaula completa")
    p.add_argument("roteiro")
    p.add_argument("-o", "--saida")
    p.add_argument("--rascunho", action="store_true", help="meia resolução e 15 fps (rápido)")
    p.add_argument("--cenas", help="renderiza só estas cenas (ids separados por vírgula)")
    p.add_argument("--refinar", action=argparse.BooleanOptionalAction, default=None,
                   help="alinha palavra a palavra com faster-whisper (automático se instalado)")
    p.add_argument("--workers", type=int)
    p.set_defaults(f=_produzir)

    p = sub.add_parser("previa", help="salva PNGs de alguns quadros de uma cena")
    p.add_argument("roteiro")
    p.add_argument("--cena", required=True)
    p.add_argument("--t", help="instantes em segundos, ex.: 1,3.5,6")
    p.add_argument("-o", "--saida")
    p.set_defaults(f=_previa)

    p = sub.add_parser("narrar", help="só gera a narração (para ouvir antes de renderizar)")
    p.add_argument("roteiro")
    p.add_argument("-o", "--saida")
    p.add_argument("--refinar", action=argparse.BooleanOptionalAction, default=None)
    p.set_defaults(f=_narrar)

    p = sub.add_parser("novo", help="escreve um roteiro com o Claude a partir de um tema")
    p.add_argument("tema")
    p.add_argument("--publico", default="Ensino Médio")
    p.add_argument("--minutos", type=float, default=5)
    p.add_argument("--voz", default="kokoro")
    p.add_argument("--visual", default="escuro", help="tema visual: escuro, claro, quadro, ceja")
    p.add_argument("--contexto", help="arquivo com material de apoio (plano de aula, apostila…)")
    p.add_argument("--sem-revisao", action="store_true", help="pula a revisão científica")
    p.add_argument("-o", "--saida")
    p.set_defaults(f=_novo)

    p = sub.add_parser("baixar-modelos", help="baixa o modelo de voz local (Kokoro)")
    p.set_defaults(f=_baixar)

    p = sub.add_parser("voz", help="gera uma amostra de voz para comparar provedores")
    p.add_argument("--provedor", default="kokoro", choices=["kokoro", "elevenlabs", "openai", "gemini"])
    p.add_argument("--voz")
    p.add_argument("--velocidade", type=float, default=1.0)
    p.add_argument("--estilo")
    p.add_argument("--texto")
    p.add_argument("-o", "--saida")
    p.set_defaults(f=_vozes)

    p = sub.add_parser("chaves", help="guarda as chaves das IAs sem mostrar na tela")
    p.add_argument("--preparar-envio", action="store_true", help="mostra a chave pública para digitar as chaves em outro PC")
    p.add_argument("--importar", metavar="ARQUIVO", help="guarda as chaves cifradas vindas de outro PC")
    p.set_defaults(f=_chaves)

    args = ap.parse_args(argv)
    if args.cmd != "chaves":
        from robo.chaves import carregar as carregar_chaves

        carregar_chaves()
    try:
        return args.f(args)
    except Exception as e:  # mensagens limpas para quem opera pelo Desktop Commander
        if "--debug" in sys.argv or __import__("os").environ.get("ROBO_DEBUG"):
            raise
        print(f"❌ {type(e).__name__}: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
