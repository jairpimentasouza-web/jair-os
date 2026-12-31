"""Roteirista e revisor científico (Claude).

1. O roteirista escreve o roteiro YAML a partir de um tema, seguindo o
   esquema do robô e o padrão didático do Jair.
2. O robô valida o YAML (esquema, marcas de sincronia, variáveis); se houver
   erro, devolve a mensagem ao roteirista para corrigir.
3. Um revisor independente confere a física/matemática. Problema grave
   bloqueia: o roteiro volta para correção (política do Jair OS).

Credenciais: `ant auth login` (ou ANTHROPIC_API_KEY).
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ValidationError

from robo.calculo import ErroCalculo
from robo.roteiro import de_dados

MODELO = "claude-opus-5-5"
RAIZ = Path(__file__).resolve().parent.parent
BETA_FALLBACK = "server-side-fallback-2026-07-01"

SISTEMA_ROTEIRISTA = """Você é o roteirista de videoaulas animadas do Prof. Jair Pimenta (Física e Matemática, Rio de Janeiro).
Você escreve roteiros no formato YAML do "Robô de Videoaulas", que transforma o roteiro em vídeo animado com voz neural.

Padrão de aula (siga sempre):
- Gancho nos primeiros 10 segundos (situação do cotidiano brasileiro, pergunta intrigante).
- Uma ideia por cena; cenas de 10 a 35 segundos de fala.
- Estrutura: gancho → situação/experimento → conceito/equação → exemplo resolvido passo a passo → erro comum → quiz → exercícios de aplicação → resumo → despedida.
- Exercícios de aplicação (no mínimo 3, de dificuldade crescente): uma cena com o `enunciado` (texto, `dados` em chips, `pergunta`) que termina em
  [[pensar:5]] (5 a 8 s de silêncio com contagem regressiva na tela: o aluno tenta ou pausa o vídeo), seguida de uma cena de resolução com
  `passos` rotulados "1 · dados", "2 · equação", "3 · substituir", "4 · resposta", explicando o porquê de cada passo.
- Todo quiz tem [[pensar:5]] entre a pergunta e a revelação.
- Muita animação: personagens (bonequinhos) reagindo com poses, experimentos simulados, diagramas com objetos que se movem, gráficos que se desenham. Quase toda cena tem algo visual mudando a cada frase.
- Narração em português do Brasil falado, calma, acolhedora e natural, como um professor paciente ao lado do aluno ("a gente", "repare"),
  frases curtas, sem pressa, sem tom de locutor e sem exclamações em excesso; nada de jargão sem explicar.
- Ritmo: use [[pausa]] (1 s) ou [[pausa:0.5]]…[[pausa:2]] depois de perguntas, antes de resultados e entre passos de uma resolução;
  voz.velocidade entre 0.85 e 0.95.
- Escreva a narração como deve ser FALADA: não use símbolos na fala; use as marcas [[nome]] antes da palavra em que algo deve aparecer na tela.
- TODO número de física/matemática vem de `variaveis` e entra no texto como {{nome}} ou {{expr}} — nunca faça conta de cabeça.
- Rigor científico absoluto: unidades SI, vetores quando cabível, sem simplificações erradas.
- Inclusão: personagens diversos; nada que identifique alunos reais.

Responda SOMENTE com o YAML completo, dentro de um bloco ```yaml.
"""

SISTEMA_REVISOR = """Você é revisor científico e pedagógico de videoaulas de Física e Matemática do Ensino Médio brasileiro.
Revise o roteiro (YAML) procurando: erros conceituais, contas erradas, unidades erradas, afirmações imprecisas,
vetores/sinais incoerentes, gabarito de quiz errado, gráfico incoerente com a fala, e trechos que confundiriam um aluno.
Confira também a pedagogia: exercícios de aplicação com tempo para pensar ([[pensar:N]]) antes da resolução, resolução que explica
cada passo, e ritmo calmo (pausas nos momentos-chave).
Os números calculados estão listados em 'Valores calculados'. Problemas de estilo são 'leve'.
'grave' = erro científico ou de gabarito que não pode ir ao ar.
"""


class Problema(BaseModel):
    cena: str
    gravidade: Literal["grave", "moderado", "leve"]
    descricao: str
    correcao: str


class Revisao(BaseModel):
    aprovado: bool
    problemas: list[Problema]
    parecer: str


def _cliente():
    try:
        import anthropic
    except ImportError as e:
        raise SystemExit("instale o SDK: pip install anthropic") from e
    return anthropic.Anthropic()


def _referencia() -> str:
    doc = (RAIZ / "docs" / "ROTEIRO.md").read_text(encoding="utf-8")
    padrao = (RAIZ / "docs" / "PADRAO-APROVADO.md").read_text(encoding="utf-8")
    exemplo = (RAIZ / "exemplos" / "segunda-lei-newton.yaml").read_text(encoding="utf-8")
    return (
        f"# Padrão de aula aprovado pelo professor (siga sempre)\n\n{padrao}\n\n"
        f"# Referência do formato\n\n{doc}\n\n# Exemplo completo de roteiro aprovado\n\n```yaml\n{exemplo}\n```"
    )


def _texto(msg) -> str:
    if msg.stop_reason == "refusal":
        raise RuntimeError("o modelo recusou o pedido")
    return "".join(b.text for b in msg.content if b.type == "text")


def _yaml(texto: str) -> str:
    m = re.search(r"```(?:yaml)?\s*\n(.*?)```", texto, re.S)
    return (m.group(1) if m else texto).strip()


def _chamar(cliente, sistema: list[dict], mensagens: list[dict]):
    with cliente.beta.messages.stream(
        model=MODELO,
        max_tokens=64000,
        system=sistema,
        messages=mensagens,
        thinking={"type": "adaptive"},
        output_config={"effort": "high"},
        betas=[BETA_FALLBACK],
        fallbacks="default",
    ) as s:
        return s.get_final_message()


def escrever_roteiro(
    tema: str,
    publico: str = "Ensino Médio",
    minutos: float = 5,
    destino: str | Path | None = None,
    voz: str = "kokoro",
    tema_visual: str = "escuro",
    contexto: str | None = None,
    revisar: bool = True,
    tentativas: int = 3,
) -> Path:
    cliente = _cliente()
    sistema = [
        {"type": "text", "text": SISTEMA_ROTEIRISTA},
        {"type": "text", "text": _referencia(), "cache_control": {"type": "ephemeral"}},
    ]
    pedido = (
        f"Tema: {tema}\nPúblico: {publico}\nDuração-alvo: {minutos:g} minutos (~{int(minutos * 115)} palavras de narração; o resto é pausa e tempo para pensar)\n"
        f"Voz: provedor {voz}\nTema visual: {tema_visual}\n"
    )
    if contexto:
        pedido += f"\nMaterial de apoio do professor (use como base):\n<material>\n{contexto}\n</material>\n"
    mensagens: list[dict] = [{"role": "user", "content": pedido}]

    bruto = None
    for rodada in range(tentativas + 2):
        print(f"✍️  roteirista: rodada {rodada + 1}")
        resp = _chamar(cliente, sistema, mensagens)
        mensagens.append({"role": "assistant", "content": resp.content})
        texto_yaml = _yaml(_texto(resp))
        try:
            bruto = yaml.safe_load(texto_yaml)
            roteiro, valores = de_dados(bruto)
        except (yaml.YAMLError, ValidationError, ErroCalculo, ValueError) as e:
            if rodada >= tentativas:
                raise RuntimeError(f"roteiro inválido após {tentativas} correções: {e}") from e
            mensagens.append({"role": "user", "content": f"O robô rejeitou o roteiro:\n{e}\n\nCorrija e devolva o YAML completo."})
            continue
        if not revisar:
            break
        rev = revisar_roteiro(texto_yaml, valores, cliente)
        graves = [p for p in rev.problemas if p.gravidade == "grave"]
        print(f"🔬 revisor: {'aprovado' if rev.aprovado and not graves else 'reprovado'} ({len(rev.problemas)} apontamento(s))")
        if rev.aprovado and not graves:
            break
        if rodada >= tentativas:
            _salvar(texto_yaml, rev, destino, tema, bloqueado=True)
            raise RuntimeError("o revisor científico reprovou o roteiro; veja o arquivo .revisao.json")
        lista = "\n".join(f"- [{p.gravidade}] cena {p.cena}: {p.descricao} → {p.correcao}" for p in rev.problemas)
        mensagens.append({"role": "user", "content": f"A revisão científica apontou:\n{lista}\n\nCorrija tudo e devolva o YAML completo."})
    return _salvar(texto_yaml, rev if revisar else None, destino, tema)


def revisar_roteiro(texto_yaml: str, valores: dict, cliente=None) -> Revisao:
    cliente = cliente or _cliente()
    resp = cliente.beta.messages.parse(
        model=MODELO,
        max_tokens=16000,
        system=SISTEMA_REVISOR,
        messages=[{"role": "user", "content": f"Valores calculados: {json.dumps(valores, ensure_ascii=False)}\n\n```yaml\n{texto_yaml}\n```"}],
        thinking={"type": "adaptive"},
        output_config={"effort": "high"},
        output_format=Revisao,
        betas=[BETA_FALLBACK],
        fallbacks="default",
    )
    if resp.stop_reason == "refusal" or resp.parsed_output is None:
        raise RuntimeError("o revisor não retornou uma revisão válida")
    return resp.parsed_output


def _salvar(texto_yaml: str, rev: Revisao | None, destino, tema: str, bloqueado: bool = False) -> Path:
    from robo.pipeline import slug

    caminho = Path(destino or Path("roteiros") / f"{slug(tema)}.yaml")
    caminho.parent.mkdir(parents=True, exist_ok=True)
    cabecalho = "# Roteiro gerado pelo roteirista (Claude) e validado pelo robô.\n"
    if rev:
        cabecalho += f"# Revisão científica: {'BLOQUEADO' if bloqueado else 'aprovado'} — {rev.parecer[:200].replace(chr(10), ' ')}\n"
        caminho.with_suffix(".revisao.json").write_text(rev.model_dump_json(indent=2), encoding="utf-8")
    caminho.write_text(cabecalho + texto_yaml + "\n", encoding="utf-8")
    return caminho
