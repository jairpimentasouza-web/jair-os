# source mk.sh; mk a57 "A57 - Titulo" BLOCO TEMA <<'E' ... E   (gera roteiro_a57.py e valida)
H=$(sed -n 2,4p roteiro_a04.py)
mk(){ { echo "# $2. Bloco $3 (Claude anonimo). Tutor de Tela v1.0."; echo "$H"; cat; echo "json.dump({\"padrao\":\"1.0\",\"plataforma\":\"Claude\",\"tema\":\"$4\",\"blocos\":BLOCOS,\"cenas\":C},sys.stdout,ensure_ascii=False)"; } > roteiro_$1.py; python3 roteiro_$1.py > /tmp/x.json && python3 validar.py /tmp/x.json | sed "s/^/$1: /"; }
