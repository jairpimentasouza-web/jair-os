"""Integração com PostgreSQL real: leitura permitida, escrita e DDL recusadas.

Requer PILOT_PG_HOST/PORT e a senha local do pilot_app em PILOT_APP_PASSWORD.
Sem essas variáveis, os testes são pulados (nunca simulados).
"""

import datetime as dt
import os
import unittest

import pg8000.native

from jairos_pilot.db import DbConfig, connect
from jairos_pilot.summary import contar, hoje

HOST = os.environ.get("PILOT_PG_HOST")


def cfg() -> DbConfig:
    return DbConfig(
        host=HOST, port=int(os.environ.get("PILOT_PG_PORT", "5432")), name="jairos_pilot",
        user="pilot_app", auth="password", password=os.environ.get("PILOT_APP_PASSWORD"),
        sslmode="disable", sslrootcert=None, region=None, connect_timeout=3,
    )


def app_bruto() -> pg8000.native.Connection:
    """Conexão sem o SET READ ONLY da aplicação: prova que o bloqueio é do banco."""
    c = cfg()
    return pg8000.native.Connection(user=c.user, host=c.host, port=c.port, database=c.name, password=c.password)


@unittest.skipUnless(HOST, "PostgreSQL local não configurado")
class PermissoesDoBanco(unittest.TestCase):
    def test_leitura_tres_aulas_ficticias(self):
        conn = connect(cfg())
        try:
            c = contar(conn, hoje())
        finally:
            conn.close()
        self.assertEqual((c.total, c.concluidas, c.agendadas, c.canceladas), (3, 2, 1, 0))

    def test_outro_dia_sem_aulas(self):
        conn = connect(cfg())
        try:
            c = contar(conn, hoje() - dt.timedelta(days=400))
        finally:
            conn.close()
        self.assertEqual(c.total, 0)

    def _recusa(self, sql: str, esperado: str):
        conn = app_bruto()
        try:
            conn.run("SET default_transaction_read_only = off")  # tenta contornar: o GRANT ainda barra
            with self.assertRaises(pg8000.exceptions.DatabaseError) as ctx:
                conn.run(sql)
            self.assertIn(esperado, str(ctx.exception).lower())
        finally:
            conn.close()

    def test_recusa_insert(self):
        self._recusa("INSERT INTO pilot.aulas VALUES (99,1,'X',now(),'agendada',true)", "permission denied")

    def test_recusa_update(self):
        self._recusa("UPDATE pilot.aulas SET status='cancelada'", "permission denied")

    def test_recusa_delete(self):
        self._recusa("DELETE FROM pilot.aulas", "permission denied")

    def test_recusa_create_no_schema_pilot(self):
        self._recusa("CREATE TABLE pilot.x (id int)", "permission denied")

    def test_recusa_create_em_public(self):
        self._recusa("CREATE TABLE public.x (id int)", "permission denied")

    def test_nao_le_apelidos(self):
        self._recusa("SELECT apelido FROM pilot.alunos_ficticios", "permission denied")

    def test_sessao_da_aplicacao_e_somente_leitura(self):
        conn = connect(cfg())
        try:
            self.assertEqual(conn.run("SHOW transaction_read_only")[0][0], "on")
        finally:
            conn.close()


if __name__ == "__main__":
    unittest.main()
