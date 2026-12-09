import os
import unittest
from unittest import mock

from jairos_pilot import generators
from jairos_pilot.summary import Contagens, numeros_preservados, prompt_para_ia, texto_deterministico

C = Contagens("2026-12-09", 3, 2, 1, 0)


class TextoDeterministico(unittest.TestCase):
    def test_tres_aulas(self):
        self.assertEqual(texto_deterministico(C), "Hoje, 09/12/2026, há 3 aulas: 2 concluídas e 1 agendada.")

    def test_sem_aulas(self):
        self.assertEqual(texto_deterministico(Contagens("2026-12-09", 0, 0, 0, 0)), "Não há aulas registradas para 09/12/2026.")

    def test_com_canceladas(self):
        t = texto_deterministico(Contagens("2026-12-09", 4, 2, 1, 1))
        self.assertIn("1 cancelada", t)
        self.assertTrue(numeros_preservados(Contagens("2026-12-09", 4, 2, 1, 1), t)[0])

    def test_deterministico_sempre_preserva(self):
        for total in range(0, 6):
            for conc in range(0, total + 1):
                c = Contagens("2026-01-31", total, conc, total - conc, 0)
                self.assertTrue(numeros_preservados(c, texto_deterministico(c))[0], c)


class Conferencia(unittest.TestCase):
    def test_aceita_frase_correta(self):
        self.assertTrue(numeros_preservados(C, "Hoje há 3 aulas: 2 concluídas e 1 agendada.")[0])

    def test_rejeita_numero_trocado(self):
        ok, motivo = numeros_preservados(C, "Hoje há 3 aulas: 1 concluída e 2 agendadas.")
        self.assertFalse(ok)
        self.assertIn("concluidas", motivo)

    def test_aceita_palavras_entre_numero_e_rotulo(self):
        self.assertTrue(numeros_preservados(C, "Você tem 3 aulas hoje; 2 já foram concluídas e 1 está agendada.")[0])

    def test_rejeita_cancelada_inventada(self):
        self.assertFalse(numeros_preservados(C, "3 aulas: 2 concluídas, 1 agendada e 1 cancelada.")[0])

    def test_rejeita_numero_inventado(self):
        ok, motivo = numeros_preservados(C, "Hoje há 4 aulas: 2 concluídas e 1 agendada.")
        self.assertFalse(ok)
        self.assertIn("4", motivo)

    def test_rejeita_contagem_ausente(self):
        ok, motivo = numeros_preservados(C, "Hoje há três aulas, duas concluídas e uma agendada.")
        self.assertFalse(ok)
        self.assertIn("ausente", motivo)

    def test_aceita_data_no_texto(self):
        self.assertTrue(numeros_preservados(C, "Em 09/12/2026 há 3 aulas: 2 concluídas e 1 agendada.")[0])


class MinimoParaIA(unittest.TestCase):
    def test_somente_data_e_numeros(self):
        self.assertEqual(set(C.minimo_para_ia()), {"data", "total", "concluidas", "agendadas", "canceladas"})
        _, usuario = prompt_para_ia(C)
        self.assertNotIn("Aluno", usuario)
        self.assertNotIn("Física", usuario)


class Geradores(unittest.TestCase):
    def test_deterministico_identificado(self):
        g = generators.deterministico(C)
        self.assertEqual(g["tipo"], "deterministico")
        self.assertEqual(g["custo_usd"], 0.0)

    def test_bedrock_desligado_por_padrao(self):
        with mock.patch.dict(os.environ, {"BEDROCK_ENABLED": "false"}):
            with self.assertRaises(generators.GeradorIndisponivel):
                generators.bedrock(C)

    def test_local_sem_url(self):
        with mock.patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(generators.GeradorIndisponivel):
                generators.local(C)

    def test_bedrock_limita_tokens_e_registra_request_id(self):
        resposta = {
            "ResponseMetadata": {"RequestId": "req-123"},
            "output": {"message": {"content": [{"text": "Hoje há 3 aulas: 2 concluídas e 1 agendada."}]}},
            "usage": {"inputTokens": 80, "outputTokens": 14},
            "stopReason": "end_turn",
        }
        cliente = mock.Mock()
        cliente.converse.return_value = resposta
        boto3 = mock.Mock()
        boto3.client.return_value = cliente
        env = {"BEDROCK_ENABLED": "true", "BEDROCK_MAX_OUTPUT_TOKENS": "9999", "BEDROCK_MAX_CALLS_PER_POD": "100", "AWS_REGION": "us-east-1"}
        with mock.patch.dict(os.environ, env), mock.patch.dict("sys.modules", {"boto3": boto3}):
            g = generators.bedrock(C)
        kwargs = cliente.converse.call_args.kwargs
        self.assertEqual(kwargs["inferenceConfig"]["maxTokens"], generators.MAX_OUTPUT_TOKENS_TETO)
        self.assertEqual(g["request_id"], "req-123")
        self.assertEqual(g["tokens"], {"entrada": 80, "saida": 14})
        self.assertNotIn("Aluno", str(kwargs))

    def test_bedrock_orcamento_por_pod(self):
        orc = generators._OrcamentoBedrock()
        orc.reservar(1)
        with self.assertRaises(generators.GeradorIndisponivel):
            orc.reservar(1)


if __name__ == "__main__":
    unittest.main()
