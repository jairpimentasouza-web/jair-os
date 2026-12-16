"""Jarvis no Telegram pelo bot do Jair OS: fila, agente, rotina e envio (sem rede)."""
from cerebro.config import Config
from cerebro.execucao.desktop import DesktopSimulado
from cerebro.execucao.jos import JOSSimulado
from cerebro.execucao.rotina import RotinaSimulada, agenda_falada, secao
from cerebro.lexico import Lexico
from cerebro.avaliacao import LOCAL_EXEMPLO
from cerebro.nucleo import Cerebro
from cerebro.telegram import ErroTelegram, enviar_telegram
from cerebro.telegram.agente import AgenteTelegram, atender, botoes_da_resposta
from cerebro.telegram.envio import partir
from cerebro.telegram.fila import ClienteFila, Dispositivo

from conftest import AGORA

AMANHA = ("🗓️ Amanhã — quinta-feira, 19 de novembro\n\n📅 Agenda\n🕗 07:30 CEJA — Física 2101\n"
          "🎓 19:00 Aula particular Bruno (R$ 120,00)\n(Google Agenda indisponível agora: x)\n\n"
          "✅ Tarefas · 1 com prazo\n🕒 12:00 Entregar notas\n\n💰 Dinheiro\nMês: +R$ 0,00")


def _cerebro(tmp_path, rotina=None):
    lx = Lexico.carregar(LOCAL_EXEMPLO, aprendido=tmp_path / "aprendido.yaml")
    cfg = Config.carregar(str(tmp_path / "x.yaml"), pasta=tmp_path, modo_desktop="simulado", modo_jos="simulado",
                          usar_llm=False)
    return Cerebro(cfg, lexico=lx, desktop=DesktopSimulado(), jos=JOSSimulado(), llm=None,
                   relogio=lambda: AGORA, semente=7, usar_cache=False, rotina=rotina)


class FilaFalsa:
    def __init__(self, tarefas):
        self.tarefas = list(tarefas)
        self.resultados = []
        self.callbacks = []
        self.enviados = []
        self.disp = Dispositivo("/tmp/nao-usado.json", "d1", "t" * 64, nome="Jarvis teste")

    def batimento(self):
        return {"ok": True}

    def proximo(self):
        return self.tarefas.pop(0) if self.tarefas else None

    def resultado(self, tarefa, status, resultado=None, erro=""):
        self.resultados.append((tarefa["id"], status, resultado, erro))
        return {"ok": True}

    def avisar_porta(self, tarefa):
        self.callbacks.append(tarefa["id"])
        return {"ok": True}

    def enviar(self, texto, botoes=None):
        self.enviados.append((texto, botoes))
        return {"ok": True, "sent": True}


def _tarefa(i, texto, chat=42, acao="jarvis_command"):
    return {"id": "t%d" % i, "action": acao, "claim_token": "c%d" % i,
            "payload": {"texto": texto, "sessao": "telegram:%d" % chat, "callback_url": "https://x/cb",
                        "callback_token": "k%d" % i}}


def test_agente_atende_e_avisa_a_porta(tmp_path):
    fila = FilaFalsa([_tarefa(1, "abre o chrome")])
    ag = AgenteTelegram(_cerebro(tmp_path), fila, registro=lambda m: None)
    assert ag.uma_vez() is True
    tid, status, res, _ = fila.resultados[0]
    assert (tid, status) == ("t1", "succeeded")
    assert res["intencao"] == "app.abrir" and res["texto"]
    assert fila.callbacks == ["t1"]
    assert ag.uma_vez() is False


def test_agente_recusa_outras_acoes(tmp_path):
    fila = FilaFalsa([_tarefa(1, "x", acao="delete_file")])
    AgenteTelegram(_cerebro(tmp_path), fila, registro=lambda m: None).uma_vez()
    assert fila.resultados[0][1] == "denied"
    assert fila.callbacks == []


def test_confirmacao_vira_botoes_e_sim_continua_na_mesma_sessao(tmp_path):
    c = _cerebro(tmp_path)
    r1 = atender(c, _tarefa(1, "posta um aviso na 2101 dizendo que a prova foi adiada"))
    assert r1["estado"] == "confirmacao"
    assert r1["botoes"] == [["✅ Sim", "sim"], ["✖️ Não", "não"]]
    r2 = atender(c, _tarefa(2, "sim"))
    assert r2["estado"] == "ok"
    # outro chat não herda a confirmação pendente
    c2 = _cerebro(tmp_path)
    atender(c2, _tarefa(3, "posta um aviso na 2101 dizendo que a prova foi adiada"))
    assert atender(c2, _tarefa(4, "sim", chat=99))["estado"] != "ok"


def test_nao_cancela_a_confirmacao(tmp_path):
    c = _cerebro(tmp_path)
    atender(c, _tarefa(1, "posta um aviso na 2101 dizendo que a prova foi adiada"))
    r = atender(c, _tarefa(2, "não"))
    assert r["estado"] == "cancelado"


def test_agenda_de_amanha_vem_da_central(tmp_path):
    rot = RotinaSimulada({(1, "view"): AMANHA})
    c = _cerebro(tmp_path, rotina=rot)
    r = c.processar("o que eu tenho amanhã?", sessao="telegram:42")
    assert rot.chamadas == [(1, "view")]
    assert r.estado == "ok"
    assert "2 compromissos" in r.fala and "07:30 CEJA" in r.fala
    assert r.detalhe.startswith("🗓️ Amanhã")
    assert atender(c, _tarefa(1, "o que eu tenho amanhã"))["texto"] == AMANHA


def test_sem_rotina_continua_abrindo_a_agenda(tmp_path):
    c = _cerebro(tmp_path)
    r = c.processar("o que eu tenho amanhã")
    assert r.planos[0]["passos"][0]["acao"] == "open_url"
    assert r.detalhe == ""


def test_bom_dia_usa_a_visao_da_manha(tmp_path):
    rot = RotinaSimulada()
    c = _cerebro(tmp_path, rotina=rot)
    r = c.processar("bom dia jarvis")
    assert rot.chamadas == [(0, "morning")]
    assert "Bom dia" in r.fala and "Corrigir as provas" in r.fala
    assert "📅 Agenda" in r.detalhe


def test_secoes_e_agenda_falada():
    assert secao(AMANHA, "Tarefas") == ["12:00 Entregar notas"]
    assert agenda_falada("🗓️ Hoje\n\n📅 Agenda\nAgenda livre. 🎉\n") == "Sua agenda de hoje está livre."


def test_botoes_de_desambiguacao():
    class R:
        estado = "desambiguacao"
        hipoteses = [{}, {}]
    assert botoes_da_resposta(R()) == [("1ª opção", "primeira"), ("2ª opção", "segunda")]


def test_enviar_telegram_pela_fila_e_erros(monkeypatch):
    monkeypatch.delenv("JARVIS_TELEGRAM_TOKEN", raising=False)
    monkeypatch.delenv("JARVIS_TELEGRAM_CHAT_ID", raising=False)
    fila = FilaFalsa([])
    r = enviar_telegram("Resumo do dia", botoes=[("Ver", "o que tenho hoje")], fila=fila)
    assert r["caminho"] == "jair_os" and fila.enviados == [("Resumo do dia", [("Ver", "o que tenho hoje")])]
    fila.disp.device_token = ""
    try:
        enviar_telegram("x", fila=fila)
        assert False
    except ErroTelegram as e:
        assert "parear" in str(e)


def test_partir_respeita_limite():
    texto = "\n".join("linha %d " % i + "x" * 50 for i in range(200))
    partes = list(partir(texto, 1000))
    assert all(len(p) <= 1000 for p in partes) and len(partes) > 5
    assert "".join(p.replace("\n", "") for p in partes) == texto.replace("\n", "")


def test_parear_salva_credenciais_fora_do_git(tmp_path):
    chamadas = []

    def http(metodo, url, corpo=None, cab=None, timeout=30.0):
        chamadas.append((metodo, url, corpo, cab))
        if "fleet_pair" in url:
            return 200, {"ok": True, "device_id": "11111111-1111-4111-8111-111111111111", "device_token": "a" * 64,
                         "device_name": corpo["device_name"], "api_url": "https://exemplo/functions/v1/jairo-desktop-agent-api"}
        return 200, {"ok": True, "text": "🗓️ Hoje"}

    arq = tmp_path / "dispositivo_jarvis.json"
    cli = ClienteFila(Dispositivo(arq), http=http)
    cli.parear("abcd-1234", "Jarvis — Asus")
    assert chamadas[0][2]["code"] == "ABCD-1234" and chamadas[0][2]["capabilities"] == ["jarvis_command"]
    d = Dispositivo.carregar(arq)
    assert d.pareado and d.porta_url == "https://exemplo/functions/v1/jair-os-telegram-v8-bootstrap"
    assert ClienteFila(d, http=http).rotina(0) == "🗓️ Hoje"
    assert chamadas[-1][2] == {"action": "jarvis_rotina", "offset": 0, "mode": "view"}
    assert chamadas[-1][3]["x-jairo-device-token"] == "a" * 64


def test_parear_ignora_api_url_interna_do_runtime(tmp_path):
    def http(metodo, url, corpo=None, cab=None, timeout=30.0):
        return 200, {"ok": True, "device_id": "11111111-1111-4111-8111-111111111111", "device_token": "a" * 64,
                     "api_url": "http://exemplo.supabase.co/jairo-desktop-agent-api"}
    d = Dispositivo(tmp_path / "d.json", api_url="https://exemplo.supabase.co/functions/v1/jairo-desktop-agent-api")
    ClienteFila(d, http=http).parear("ABCD-1234")
    assert Dispositivo.carregar(tmp_path / "d.json").api_url == "https://exemplo.supabase.co/functions/v1/jairo-desktop-agent-api"


def test_encaminhar_para_outro_pc(tmp_path):
    from cerebro.execucao.rotina import RotinaJOS
    from cerebro.telegram.fila import encaminhador
    chamadas = []

    def http(metodo, url, corpo=None, cab=None, timeout=30.0):
        chamadas.append(corpo)
        if corpo.get("maquina") == "imac":
            return 200, {"ok": True, "task_id": "t1", "maquina": "imac"}
        return 409, {"ok": False, "erro": "o Jarvis do Asus não está ligado"}

    fila = ClienteFila(Dispositivo(tmp_path / "d.json", "11111111-1111-4111-8111-111111111111", "a" * 64), http=http)
    enc = encaminhador(fila)
    assert enc("imac", "toca post punk")["ok"] is True
    assert chamadas[-1] == {"action": "jarvis_encaminhar", "maquina": "imac", "texto": "toca post punk"}
    assert enc("asus", "abre o chrome") == {"ok": False, "erro": "o Jarvis do Asus não está ligado"}
    c = _cerebro(tmp_path, rotina=RotinaJOS(fila))
    assert c.amb.encaminhar is not None
    assert _cerebro(tmp_path).amb.encaminhar is None
