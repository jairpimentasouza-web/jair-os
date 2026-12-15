-- Banco universal de questões (sem vínculo com colégio): provas oficiais, textos-base/dados e questões.
-- Os arquivos não ficam no banco: cada questão guarda a URL oficial, o hash do PDF e as coordenadas
-- do recorte, e o motor (banco-questoes/) refaz o recorte vetorial a partir da prova original.
create schema if not exists banco;
comment on schema banco is 'Banco universal de questões oficiais (vestibulares, militares, concursos). Carga pelo motor banco-questoes.';

create table if not exists banco.provas (
  id            text primary key,                 -- ex.: ita-2026-f1
  banca         text not null,                    -- ITA, IME, Cebraspe, FGV, Vunesp, INEP...
  instituicao   text,
  segmento      text,                             -- vestibular | vestibular-militar | concurso-militar | concurso-policial | concurso-fiscal ...
  orgao         text,                             -- PF, PRF, PMERJ, Receita Federal...
  cargo         text,
  nivel         text,                             -- médio | superior | praça | oficial
  ano           int  not null,
  fase          text,
  url_prova     text not null,
  url_gabarito  text,
  fonte_sha256  text,
  paginas       int,
  processado_em timestamptz,
  avisos        jsonb not null default '[]'::jsonb,
  criado_em     timestamptz not null default now()
);

create table if not exists banco.estimulos (
  id         text primary key,                   -- ex.: ita-2026-f1-e04
  prova_id   text not null references banco.provas(id) on delete cascade,
  tipo       text not null check (tipo in ('texto', 'dados')),
  titulo     text,
  disciplina text,
  alcance    int[],                               -- [primeira, última] questão
  segmentos  jsonb not null,                      -- [{pagina, bbox, mascaras?}]
  rotulo     jsonb,
  texto_ocr  text
);
create index if not exists estimulos_prova_idx on banco.estimulos(prova_id);

create table if not exists banco.questoes (
  id            text primary key,                -- ex.: ita-2026-f1-q013
  prova_id      text not null references banco.provas(id) on delete cascade,
  numero        int  not null,
  disciplina    text,
  assunto       text,
  topicos       text[] not null default '{}',
  tipo          text not null default 'multipla_escolha',
  gabarito      text,
  anulada       boolean not null default false,
  estimulos     text[] not null default '{}',
  dados         text[] not null default '{}',
  segmentos     jsonb not null,
  rotulo        jsonb,
  texto_ocr     text,
  dificuldade   smallint check (dificuldade between 1 and 5),
  revisao       text not null default 'automatica' check (revisao in ('automatica', 'revisada', 'com_problema')),
  observacoes   text,
  busca         tsvector generated always as (to_tsvector('portuguese', coalesce(disciplina, '') || ' ' || coalesce(assunto, '') || ' ' || coalesce(texto_ocr, ''))) stored,
  atualizado_em timestamptz not null default now(),
  unique (prova_id, numero)
);
create index if not exists questoes_filtro_idx on banco.questoes(disciplina, assunto);
create index if not exists questoes_prova_idx on banco.questoes(prova_id);
create index if not exists questoes_busca_idx on banco.questoes using gin(busca);

-- cadernos montados (produtos): quais questões, em que ordem, com que filtros
create table if not exists banco.cadernos (
  id         uuid primary key default gen_random_uuid(),
  titulo     text not null,
  publico    text,                                 -- concurso/curso alvo
  filtros    jsonb not null default '{}'::jsonb,
  questoes   text[] not null,
  criado_em  timestamptz not null default now()
);

alter table banco.provas    enable row level security;  -- só service role
alter table banco.estimulos enable row level security;
alter table banco.questoes  enable row level security;
alter table banco.cadernos  enable row level security;

create or replace view banco.resumo with (security_invoker = true) as
select p.segmento, p.banca, q.disciplina, q.assunto, count(*) as questoes,
       count(*) filter (where q.revisao = 'revisada') as revisadas, min(p.ano) as de, max(p.ano) as ate
from banco.questoes q join banco.provas p on p.id = q.prova_id
where not q.anulada
group by 1, 2, 3, 4;
