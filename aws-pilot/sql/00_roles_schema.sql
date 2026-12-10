-- Jair OS — piloto AWS: papéis e esquema.
-- Executado pelo usuário ADMINISTRATIVO (no RDS: o usuário mestre, com senha
-- gerenciada pelo Secrets Manager e usada só pelo executor administrativo).
-- Idempotente: pode ser repetido após interrupção.

\set ON_ERROR_STOP on

-- Dono dos objetos: não faz login.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pilot_owner') THEN
    CREATE ROLE pilot_owner NOLOGIN;
  END IF;
  -- Usuário de execução da aplicação: login, somente leitura.
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pilot_app') THEN
    CREATE ROLE pilot_app LOGIN NOINHERIT CONNECTION LIMIT 50;
  END IF;
  -- No RDS a aplicação autentica com token IAM temporário (sem senha guardada).
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'rds_iam') THEN
    GRANT rds_iam TO pilot_app;
  END IF;
END $$;

GRANT pilot_owner TO CURRENT_USER;

ALTER ROLE pilot_app SET default_transaction_read_only = on;
ALTER ROLE pilot_app SET statement_timeout = '3s';
ALTER ROLE pilot_app SET search_path = pilot;

-- Ninguém além do dono cria objetos em public.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON DATABASE :"DBNAME" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"DBNAME" TO pilot_app;

CREATE SCHEMA IF NOT EXISTS pilot AUTHORIZATION pilot_owner;
REVOKE ALL ON SCHEMA pilot FROM PUBLIC;
GRANT USAGE ON SCHEMA pilot TO pilot_app;

SET ROLE pilot_owner;

CREATE TABLE IF NOT EXISTS pilot.alunos_ficticios (
  id       integer PRIMARY KEY,
  apelido  text NOT NULL,
  ficticio boolean NOT NULL DEFAULT true CHECK (ficticio)
);

CREATE TABLE IF NOT EXISTS pilot.aulas (
  id        integer PRIMARY KEY,
  aluno_id  integer NOT NULL REFERENCES pilot.alunos_ficticios(id),
  materia   text NOT NULL,
  inicio    timestamptz NOT NULL,
  status    text NOT NULL CHECK (status IN ('agendada', 'concluida', 'cancelada')),
  ficticio  boolean NOT NULL DEFAULT true CHECK (ficticio)
);

CREATE INDEX IF NOT EXISTS aulas_inicio_idx ON pilot.aulas (inicio);

RESET ROLE;

-- Menor privilégio: a aplicação só lê a tabela de aulas (não lê apelidos).
REVOKE ALL ON ALL TABLES IN SCHEMA pilot FROM pilot_app;
GRANT SELECT ON pilot.aulas TO pilot_app;
