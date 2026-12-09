"""TLS verify-full contra PostgreSQL real com CA de teste.

Requer PILOT_PG_TLS_CA (CA que assinou o certificado de 'localhost'),
PILOT_PG_TLS_OTHER_CA (uma CA que NÃO assinou) e PILOT_APP_PASSWORD.
"""

import os
import ssl
import unittest

from jairos_pilot.db import DbConfig, connect

CA = os.environ.get("PILOT_PG_TLS_CA")


def cfg(host: str, ca: str) -> DbConfig:
    return DbConfig(host=host, port=5432, name="jairos_pilot", user="pilot_app", auth="password",
                    password=os.environ.get("PILOT_APP_PASSWORD"), sslmode="verify-full",
                    sslrootcert=ca, region=None, connect_timeout=3)


@unittest.skipUnless(CA, "CA de teste não configurada")
class TlsVerifyFull(unittest.TestCase):
    def test_aceita_certificado_e_nome_corretos(self):
        conn = connect(cfg("localhost", CA))
        try:
            self.assertEqual(conn.run("SELECT ssl FROM pg_stat_ssl WHERE pid = pg_backend_pid()")[0][0], True)
        finally:
            conn.close()

    def test_recusa_nome_de_host_divergente(self):
        with self.assertRaises(ssl.SSLCertVerificationError):
            connect(cfg("127.0.0.1", CA))

    def test_recusa_ca_desconhecida(self):
        with self.assertRaises(ssl.SSLCertVerificationError):
            connect(cfg("localhost", os.environ["PILOT_PG_TLS_OTHER_CA"]))

    def test_rota_identidade_prova_usuario_tls_e_leitura(self):
        from unittest import mock
        from jairos_pilot import server
        env = {"DB_HOST": "localhost", "DB_PORT": "5432", "DB_NAME": "jairos_pilot", "DB_USER": "pilot_app",
               "DB_AUTH": "password", "DB_PASSWORD": os.environ["PILOT_APP_PASSWORD"],
               "DB_SSLMODE": "verify-full", "DB_SSLROOTCERT": CA}
        with mock.patch.dict(os.environ, env):
            r = server.identidade_banco()
        self.assertEqual(r["usuario"], "pilot_app")
        self.assertTrue(r["tls"])
        self.assertIn(r["tls_versao"], {"TLSv1.2", "TLSv1.3"})
        self.assertTrue(r["somente_leitura"])
        self.assertEqual(r["sslmode_cliente"], "verify-full")
        self.assertNotIn("senha", str(r).lower())
        self.assertNotIn(os.environ["PILOT_APP_PASSWORD"], str(r))

    def test_iam_exige_tls(self):
        c = DbConfig(host="localhost", port=5432, name="x", user="x", auth="iam", password=None,
                     sslmode="disable", sslrootcert=None, region="us-east-1", connect_timeout=1)
        with self.assertRaises(ValueError):
            connect(c)


if __name__ == "__main__":
    unittest.main()
