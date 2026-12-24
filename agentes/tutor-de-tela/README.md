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

`gravar.js`: `--perfil PASTA` usa um perfil logado, `--visivel` abre a janela, `--canal chrome` usa o Chrome instalado, `--cenas 6,7` ensaia só algumas cenas.
Variáveis opcionais: `FFMPEG` (caminho do executável, útil no Windows).

## Roteiro (JSON)
- Aula: `plataforma`, `tema`, `titulo`, `url`, `blocos`, `cenas`; opcionais `rodape`, `preparo`, `mascaras` (`{alvo, modo: borrar|esconder}` ou `{alvo, trocar: "texto"}`), `permitidos`.
- Cena: `bloco`, `falas`; opcionais `papel` (gancho, desafio, despedida), `acoes`, `acao_na_fala`, `verificar`.
- Fala: `texto`; opcionais `leve`, `conferido`, `sem_destaque` (motivo), `destaque` = `{palavra, alvo, simbolo, nome, funcao}`.
- `alvo`: seletor, `[x,y,l,a]` ou `{js: "expressão que devolve [x,y,l,a]"}` (gráficos e canvas).
- Ações: `ir`, `mover`, `clicar`, `digitar`, `tecla`, `rolar`, `esperar`, `esperar_por`, `esperar_sumir`, `esperar_parar`, `js`, `fora` (lista que acontece sem aparecer no vídeo).

Símbolos: [Lucide](https://lucide.dev), licença ISC em `simbolos/LICENSE-lucide.txt`.
