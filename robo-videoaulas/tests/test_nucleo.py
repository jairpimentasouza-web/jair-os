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
