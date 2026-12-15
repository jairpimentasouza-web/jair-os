-- Resoluções comentadas (passo a passo) das questões do banco.
-- O texto fica em banco-questoes/resolucoes/<prova>/<qNNN>.md (fonte de verdade); aqui ficam os
-- metadados e uma cópia do conteúdo para buscas e para apps.
create table if not exists banco.resolucoes (
  questao_id   text primary key references banco.questoes(id) on delete cascade,
  resposta     text not null,                         -- precisa bater com o gabarito oficial
  assunto      text,
  nivel        smallint check (nivel between 1 and 5),
  conceitos    text[] not null default '{}',
  conteudo_md  text,                                  -- Markdown com fórmulas em $...$
  autor        text,
  revisao      text not null default 'pendente' check (revisao in ('pendente', 'revisada', 'com_problema')),
  arquivo      text,
  criado_em    timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
alter table banco.resolucoes enable row level security;

create or replace view banco.resolucoes_divergentes with (security_invoker = true) as
  select r.questao_id, r.resposta, q.gabarito
  from banco.resolucoes r join banco.questoes q on q.id = r.questao_id
  where not q.anulada and upper(r.resposta) is distinct from upper(q.gabarito);
