"""E-mail com confirmação, leitura de não lidos, música (gênero, volume, máquina) e a interface."""
import pytest

from cerebro.execucao.construtores import analisar_musica
from cerebro.execucao.email import EmailSimulado, email_ditado, separar_assunto


@pytest.fixture()
def com_email(cerebro):
    em = EmailSimulado([{"de": "Coordenação CEJA", "email": "c@ceja.br", "assunto": "Reunião pedagógica"},
                        {"de": "Ana", "email": "ana@x.com", "assunto": "Notas do 3º bimestre"}])
    cerebro.amb.email = em
    cerebro.amb.maquina = "asus"
    return cerebro, em


def test_email_ditado():
    assert email_ditado("rafa arroba gmail ponto com") == "rafa@gmail.com"
    assert email_ditado("para o joao ponto silva arroba hotmail ponto com ponto br") == "joao.silva@hotmail.com.br"
    assert email_ditado("manda pra Ana.Souza@Exemplo.com já") == "ana.souza@exemplo.com"
    assert email_ditado("sem endereço nenhum") == ""


def test_separar_assunto():
    assert separar_assunto("assunto Reunião dizendo que vou atrasar") == {"assunto": "Reunião", "corpo": "Vou atrasar"}
    p = separar_assunto("que a aula de sexta mudou para às 15h")
    assert p["corpo"] == "A aula de sexta mudou para às 15h" and p["assunto"] == "A aula de sexta mudou"


def test_email_contato_confirma_e_envia(com_email):
    c, em = com_email
    r = c.processar("manda um e-mail para a coordenação dizendo que vou me atrasar 15 minutos.")
    assert r.estado == "confirmacao"
    assert "coordenacao@exemplo.com" in r.fala and "Confirma o envio" in r.fala
    assert em.enviados == []  # nada sai antes do "sim"
    r = c.processar("sim")
    assert r.estado == "ok" and r.fala == "E-mail enviado para Coordenação."
    assert em.enviados == [{"para": "coordenacao@exemplo.com", "assunto": "Vou me atrasar 15 minutos",
                            "corpo": "Vou me atrasar 15 minutos."}]


def test_email_cancelado_nao_envia(com_email):
    c, em = com_email
    assert c.processar("manda um email para joao@exemplo.com dizendo oi joão, tudo bem?").estado == "confirmacao"
    assert c.processar("não").estado == "cancelado"
    assert em.enviados == []


def test_email_pede_endereco_ditado(com_email):
    c, em = com_email
    r = c.processar("escreve pro Juca um email dizendo que a prova será na quinta")
    assert r.estado == "pergunta" and "e-mail de Juca" in r.fala
    r = c.processar("juca ponto lima arroba gmail ponto com")
    assert r.estado == "confirmacao" and "juca.lima@gmail.com" in r.fala
    c.processar("sim")
    assert em.enviados[0]["para"] == "juca.lima@gmail.com"
    assert em.enviados[0]["corpo"] == "A prova será na quinta"


def test_email_sem_senha_abre_rascunho(cerebro):
    cerebro.amb.email = None
    r = cerebro.processar("manda um email para a coordenação dizendo que vou atrasar")
    assert r.estado == "ok" and "rascunho" in r.fala
    assert r.execucao[0]["passo"]["acao"] == "open_url"


def test_ler_emails(com_email):
    c, _ = com_email
    r = c.processar("tenho email novo?")
    assert r.intencao == "gmail.ler"
    assert r.fala.startswith("Você tem 2 e-mails não lidos.") and "Coordenação CEJA: Reunião pedagógica" in r.fala
    assert c.processar("abre o gmail").intencao == "site.abrir"


@pytest.mark.parametrize("frase,busca,volume,maquina", [
    ("um post punk", "post punk playlist", None, None),
    ("post-punk para dormir no volume reduzido", "post punk playlist para dormir", 20, None),
    ("um post punk pra dormir com volume baixo no imac", "post punk playlist para dormir", 20, "imac"),
    ("jazz baixinho", "jazz playlist", 20, None),
    ("legiao urbana no volume 30", "legiao urbana", 30, None),
    ("alice in chains down in a hole", "alice in chains down in a hole", None, None),
])
def test_analisar_musica(frase, busca, volume, maquina):
    a = analisar_musica(frase)
    assert (a["busca"], a["volume"], a["maquina"]) == (busca, volume, maquina)


def test_musica_com_volume(com_email):
    c, _ = com_email
    r = c.processar("Jarvis, coloca um pós punk para dormir no volume reduzido")
    assert r.intencao == "youtube.tocar" and r.estado == "ok"
    passos = [(x["passo"]["acao"], x["passo"]["payload"]) for x in r.execucao]
    assert passos[0] == ("system_volume", {"level": 20})
    assert passos[1][0] == "youtube_play" and passos[1][1]["query"] == "post punk playlist para dormir"


def test_musica_em_outra_maquina(com_email):
    c, _ = com_email
    r = c.processar("toca um post punk no imac")
    assert "não alcanço o iMac" in r.fala and not r.execucao
    enviados = []
    c.amb.encaminhar = lambda maquina, pedido: enviados.append((maquina, pedido)) or {"ok": True}
    r = c.processar("toca um post punk no imac")
    assert enviados == [("imac", "toca um post punk")] and "Mandei para o iMac" in r.fala


def test_email_nao_vira_musica(cerebro):
    r = cerebro.processar("manda um email para a coordenacao com o assunto reuniao dizendo que vou atrasar", executar=False)
    assert r.intencao == "gmail.escrever"


def test_interface_cerebro(cerebro):
    pytest.importorskip("fastapi")
    from fastapi.testclient import TestClient

    from cerebro.api import criar_app

    cli = TestClient(criar_app(cerebro, com_voz=False))
    html = cli.get("/").text
    assert "<canvas id=\"cerebro\"" in html and "/v1/falar" in html
    assert "Jarvis" in cli.get("/classico").text
    s = cli.get("/v1/saude").json()
    assert "email" in s["executores"] and s["usuario"] == "Jair"


def test_hotwords_priorizam_vocabulario(lexico):
    h = lexico.hotwords()
    assert h[:2] == ["Jarvis", "Jair OS"]
    assert "ProfGestor" in h[:10] and "Coordenação" in h[:15]
    assert "Ajustes do Sistema" not in h  # nomes de apps no viés viravam alucinação
