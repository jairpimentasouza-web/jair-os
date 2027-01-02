import pytest

from robo.calculo import ErroCalculo, avaliar, avaliar_variaveis, formatar, substituir_texto
from robo.fala import numero_falado, por_extenso, preparar
from robo.roteiro import de_dados


def test_extenso():
    assert por_extenso(0) == "zero"
    assert por_extenso(100) == "cem"
    assert por_extenso(101) == "cento e um"
    assert por_extenso(1100) == "mil e cem"
    assert por_extenso(1234) == "mil duzentos e trinta e quatro"
    assert por_extenso(2_000_000) == "dois milhões"
    assert por_extenso(2, fem=True) == "duas"
    assert numero_falado("9,8") == "nove vírgula oito"
    assert numero_falado("0,05") == "zero vírgula zero cinco"
    assert numero_falado("-3") == "menos três"
    assert numero_falado("1.500") == "mil e quinhentos"


def test_fala_unidades_e_genero():
    f = preparar("Em 2 h, andou 1 km a 9,8 m/s².")
    assert f.texto == "Em duas horas, andou um quilômetro a nove vírgula oito metros por segundo ao quadrado."
    assert len(f.mapa) == len(f.palavras)


def test_marcas_apontam_para_palavra_certa():
    f = preparar("A força [[f]]F vale [[v]]6 N.")
    assert f.palavras[f.marcas["f"]] == "éfe"
    assert f.palavras[f.marcas["v"]] == "seis"
    # a legenda continua com o texto original
    assert f.exibicao[f.mapa[f.marcas["v"]]] == "6"


def test_calculo_seguro():
    assert avaliar("2*pi") == pytest.approx(6.283185, rel=1e-6)
    assert avaliar_variaveis({"a": "F/m", "F": 6, "m": 2}) == {"F": 6, "m": 2, "a": 3}
    with pytest.raises(ErroCalculo):
        avaliar("__import__('os')")
    with pytest.raises(ErroCalculo):
        avaliar_variaveis({"a": "b", "b": "a"})
    assert formatar(9.8) == "9,8"
    assert formatar(12000) == "12.000"
    assert substituir_texto("a = {{F/m:.2f}} m/s²", {"F": 6, "m": 4}) == "a = 1,50 m/s²"


def test_roteiro_rejeita_marca_inexistente():
    base = {"titulo": "x", "cenas": [{"id": "a", "narracao": "Olá [[um]] mundo", "elementos": [{"tipo": "texto", "texto": "oi", "em": "dois"}]}]}
    with pytest.raises(Exception, match="dois"):
        de_dados(base)
    base["cenas"][0]["elementos"][0]["em"] = "um"
    r, _ = de_dados(base)
    assert r.cenas[0].marcas() == ["um"]


def test_exemplo_valido():
    from pathlib import Path

    from robo.roteiro import carregar

    r, v = carregar(Path(__file__).parent.parent / "exemplos" / "segunda-lei-newton.yaml")
    assert v["a"] == 3 and v["v"] == 12
    assert "{{" not in r.model_dump_json()


def test_pausas_e_tempo_para_pensar():
    from robo.fala import preparar

    f = preparar("[[pausa]] Olá [[a]]turma. Qual é a resposta? [[pensar:5]] É quatro. [[pausa:1,5]]")
    assert f.pausas[0] == (1.0, "pausa")
    assert f.pausas[len(f.palavras)] == (1.5, "pausa")
    assert (5.0, "pensar") in f.pausas.values()
    assert "a" in f.marcas and "pausa" not in f.marcas and "pensar" not in f.marcas
    # a frase quebra exatamente na pausa
    assert any(b in f.pausas for _, b in f.frases)


def test_sintese_insere_silencio_das_pausas():
    import numpy as np

    from robo.fala import preparar
    from robo.roteiro import Voz
    from robo.voz.base import TAXA, Provedor

    class Falso(Provedor):
        nome = "falso"

        def _frase(self, texto):
            return np.full(int(0.5 * TAXA), 0.3, dtype=np.float32)

    f = preparar("Primeira frase. Qual é? [[pensar:5]] Resposta.")
    s = Falso(Voz(provedor="kokoro")).sintetizar(f)
    assert len(s.pausas) == 1 and s.pausas[0][1] == 5.0 and s.pausas[0][2] == "pensar"
    ini = s.pausas[0][0]
    # nenhuma palavra é falada durante o tempo para pensar
    assert all(not (ini + 0.01 < a < ini + 4.99) for a, _ in s.tempos)
    assert s.duracao > 5.0 + 3 * 0.5


def test_linha_do_tempo_em_quadros_inteiros(monkeypatch):
    from types import SimpleNamespace

    from robo import pipeline, render

    monkeypatch.setattr(render, "duracao_cena", lambda *a: 3.033)
    roteiro = SimpleNamespace(cenas=[SimpleNamespace(id=f"c{i}") for i in range(20)], visual=SimpleNamespace(fps=15))
    linha = pipeline._linha_do_tempo(roteiro, {f"c{i}": None for i in range(20)})
    quadros = sum(round(d * 15) for _, _, d in linha)
    assert sum(d for _, _, d in linha) == pytest.approx(quadros / 15, abs=1e-9)


def test_tags_de_interpretacao_nao_aparecem_na_legenda():
    from robo.fala import preparar
    from robo.voz.elevenlabs import _tempos_por_palavra

    f = preparar("[excited] Fala, povo! [[a]][laughs] Mentira.")
    assert f.texto == "Fala, povo! Mentira."
    assert f.exibicao == ["Fala,", "povo!", "Mentira."]
    assert f.marcas["a"] == 2
    assert f.com_tags() == "[excited] Fala, povo! [laughs] Mentira."
    falado = "[sighs] a"  # a letra "a" dentro da tag não pode contar
    alin = {
        "characters": list(falado),
        "character_start_times_seconds": list(range(len(falado))),
        "character_end_times_seconds": list(range(1, len(falado) + 1)),
    }
    assert _tempos_por_palavra(["a"], alin) == [(8, 9)]
