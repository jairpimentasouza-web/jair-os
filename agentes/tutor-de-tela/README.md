# Tutor de Tela

Agente que grava a tela de um site real e produz a aula narrada, com tarjas e humor na medida. Regras em [PADRAO.md](PADRAO.md); instruções do agente em [`.claude/skills/tutor-de-tela`](../../.claude/skills/tutor-de-tela/SKILL.md).

Precisa de Node com Playwright, Python 3.10+, ffmpeg e internet (voz). `pip install -r requirements.txt`

```bash
node gravar.js aulas/geogebra-primeiros-passos/roteiro.json saida/geogebra
```
```bash
python montar.py aulas/geogebra-primeiros-passos/roteiro.json saida/geogebra
```
```bash
python certificar.py aulas/geogebra-primeiros-passos/roteiro.json saida/geogebra
```

`gravar.js`: `--perfil PASTA` usa um perfil logado, `--visivel` abre a janela, `--canal chrome` usa o Chrome instalado, `--cenas 6,7` ensaia só algumas cenas, `--nitido` grava a tela em dobro (use em aula com zoom; todas as partes de uma aula precisam do mesmo tamanho). `--conectar http://127.0.0.1:9333` grava em um Chrome já aberto e logado (`--remote-debugging-port=9333 --user-data-dir=PASTA`); use no Mac, onde reabrir o perfil com `--perfil` apaga o login. `juntar.py` une gravações parciais feitas com `--cenas`, até de computadores diferentes.
Variáveis opcionais: `FFMPEG` (caminho do executável, útil no Windows).

## Roteiro (JSON)
- Aula: `plataforma`, `tema`, `titulo`, `url`, `blocos`, `cenas`; opcionais `rodape`, `preparo`, `zoom` (`true` liga a câmera automática), `mascaras` (`{alvo, modo: borrar|esconder}` ou `{alvo, trocar: "texto"}`), `permitidos`.
- Cena: `bloco`, `falas`; opcionais `papel` (gancho, desafio, despedida), `acoes`, `acao_na_fala`, `verificar`, `zoom` (`false` desliga na cena; `[x,y,l,a]` escolhe o enquadramento).
- Fala: `texto`; opcionais `leve`, `conferido`, `sem_destaque` (motivo), `destaque` = `{palavra, alvo, simbolo, nome, funcao}`.
- `alvo`: seletor, `[x,y,l,a]` ou `{js: "expressão que devolve [x,y,l,a]"}` (gráficos e canvas).
- Ações: `ir`, `mover`, `clicar`, `digitar`, `tecla`, `rolar`, `esperar`, `esperar_por`, `esperar_sumir`, `esperar_parar`, `js`, `colar` (texto, no campo ativo), `arrastar` (`[de, para]`), `fora` (lista que acontece sem aparecer no vídeo).

Símbolos: [Lucide](https://lucide.dev), licença ISC em `simbolos/LICENSE-lucide.txt`.
