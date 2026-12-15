-- Configuração do banco de questões (só o service role lê; RLS sem políticas).
-- A linha carga_token_sha256 guarda o SHA-256 do token usado por `bq.py sincronizar`
-- e pela função banco-questoes-carga. O valor é gravado fora das migrações:
--   insert into banco.config(chave, valor) values ('carga_token_sha256', '<sha256 do token>')
--   on conflict (chave) do update set valor = excluded.valor, atualizado_em = now();
create table if not exists banco.config (
  chave text primary key,
  valor text not null,
  atualizado_em timestamptz not null default now()
);
alter table banco.config enable row level security;
