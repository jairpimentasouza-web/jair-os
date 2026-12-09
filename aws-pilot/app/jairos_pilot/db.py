"""Conexão com o PostgreSQL do piloto.

Modos de autenticação (DB_AUTH):
  - password: somente para testes locais (DB_PASSWORD).
  - iam: token temporário do RDS (rds-db:connect) obtido com a identidade do
    workload (EKS Pod Identity). Nenhuma senha fica guardada no cluster.

TLS (DB_SSLMODE):
  - verify-full: valida a cadeia com DB_SSLROOTCERT e o nome do host.
  - disable: somente para o PostgreSQL local de teste.
"""

from __future__ import annotations

import os
import ssl
from dataclasses import dataclass

import pg8000.native


@dataclass(frozen=True)
class DbConfig:
    host: str
    port: int
    name: str
    user: str
    auth: str
    password: str | None
    sslmode: str
    sslrootcert: str | None
    region: str | None
    connect_timeout: float

    @classmethod
    def from_env(cls) -> "DbConfig":
        return cls(
            host=os.environ.get("DB_HOST", "127.0.0.1"),
            port=int(os.environ.get("DB_PORT", "5432")),
            name=os.environ.get("DB_NAME", "jairos_pilot"),
            user=os.environ.get("DB_USER", "pilot_app"),
            auth=os.environ.get("DB_AUTH", "password"),
            password=os.environ.get("DB_PASSWORD"),
            sslmode=os.environ.get("DB_SSLMODE", "verify-full"),
            sslrootcert=os.environ.get("DB_SSLROOTCERT", "/app/certs/rds-global-bundle.pem"),
            region=os.environ.get("AWS_REGION") or os.environ.get("AWS_DEFAULT_REGION"),
            connect_timeout=float(os.environ.get("DB_CONNECT_TIMEOUT", "3")),
        )


def _ssl_context(cfg: DbConfig) -> ssl.SSLContext | bool:
    # pg8000: None = tenta TLS SEM verificar (inseguro); False = sem TLS.
    if cfg.sslmode == "disable":
        return False
    if cfg.sslmode != "verify-full":
        raise ValueError("DB_SSLMODE aceita apenas verify-full ou disable")
    ctx = ssl.create_default_context(cafile=cfg.sslrootcert)
    ctx.check_hostname = True
    ctx.verify_mode = ssl.CERT_REQUIRED
    ctx.minimum_version = ssl.TLSVersion.TLSv1_2
    return ctx


def _password(cfg: DbConfig) -> str | None:
    if cfg.auth == "password":
        return cfg.password
    if cfg.auth == "iam":
        import boto3  # importado só quando necessário

        rds = boto3.client("rds", region_name=cfg.region)
        return rds.generate_db_auth_token(
            DBHostname=cfg.host, Port=cfg.port, DBUsername=cfg.user, Region=cfg.region
        )
    raise ValueError("DB_AUTH aceita apenas password ou iam")


def connect(cfg: DbConfig | None = None) -> pg8000.native.Connection:
    cfg = cfg or DbConfig.from_env()
    if cfg.auth == "iam" and cfg.sslmode != "verify-full":
        raise ValueError("autenticação IAM exige TLS verify-full")
    conn = pg8000.native.Connection(
        user=cfg.user,
        host=cfg.host,
        port=cfg.port,
        database=cfg.name,
        password=_password(cfg),
        ssl_context=_ssl_context(cfg),
        timeout=cfg.connect_timeout,
        application_name="jairos-aws-pilot",
    )
    # A aplicação nunca escreve: a sessão também é somente leitura.
    conn.run("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY")
    conn.run("SET statement_timeout = 3000")
    return conn
