-- Banco de questões MILITAR — produto comercial (EsPCEx, ESA, EEAR, EFOMM, AFA, EPCAR...).
-- Schema separado de jair_os.questions e banco.questoes de propósito: aqui só entra conteúdo
-- que pode ser vendido. Cada questão declara seus direitos de uso e uma questão com direitos
-- 'bloqueado' ou 'a_verificar' nunca chega a 'publicada' (constraint questoes_publicavel).
--   direitos: oficial_publica (prova de banca pública, citada a fonte), autoral (Jair/JD-003),
--             licenciado (contrato), a_verificar, bloqueado (material de terceiros, ex.: apostilas).
-- Acesso: catálogo público; questões/resoluções 'gratuita' para todos, demais só para assinante
-- ativo (militar.assinaturas, escrita só pelo webhook do Stripe com service role);
-- respostas e tentativas: cada aluno vê só as suas. Correção feita no banco (trigger), não no app.
-- Plano gratuito: só texto aqui; imagens no Storage (bucket militar-questoes), caminho em `imagens`.

create schema if not exists militar;
grant usage on schema militar to anon, authenticated, service_role;

-- ───────────────────────── Catálogo ─────────────────────────
create table militar.concursos (
  id          text primary key,                 -- espcex, esa, eear, efomm, afa, epcar, en, ime, ita
  nome        text not null,
  forca       text not null check (forca in ('exercito','marinha','aeronautica','civil')),
  nivel       text not null check (nivel in ('fundamental','medio','superior')),
  descricao   text,
  ativo       boolean not null default true
);

create table militar.disciplinas (
  id    text primary key,                       -- matematica, fisica, quimica, portugues...
  nome  text not null
);

create table militar.assuntos (
  id             bigint generated always as identity primary key,
  disciplina_id  text not null references militar.disciplinas(id),
  pai_id         bigint references militar.assuntos(id),
  nome           text not null,
  slug           text not null,
  unique (disciplina_id, slug)
);
create index on militar.assuntos (pai_id);

-- Peso de cada assunto no edital / incidência histórica por concurso
create table militar.edital_assuntos (
  concurso_id  text   not null references militar.concursos(id),
  assunto_id   bigint not null references militar.assuntos(id),
  peso         numeric(5,2),                    -- % aproximado da prova
  incidencia   jsonb not null default '{}'::jsonb, -- {"2024": 3, "2025": 2}
  primary key (concurso_id, assunto_id)
);
create index on militar.edital_assuntos (assunto_id);

-- ───────────────────────── Fontes ─────────────────────────
create table militar.fontes (
  id           uuid primary key default gen_random_uuid(),
  tipo         text not null check (tipo in ('prova_oficial','autoral','olimpiada','inep','licenciado')),
  concurso_id  text references militar.concursos(id),
  ano          int,
  fase         text,
  titulo       text not null,
  url_oficial  text,                            -- página da banca (obrigatória para prova_oficial)
  url_gabarito text,
  licenca      text,                            -- termos de uso conferidos
  sha256       text unique,                     -- hash do PDF original (Drive 06_BANCO DE QUESTÕES)
  drive_file_id text,
  criado_em    timestamptz not null default now(),
  constraint fontes_oficial_com_url check (tipo <> 'prova_oficial' or url_oficial is not null)
);
create index on militar.fontes (concurso_id, ano);

-- ───────────────────────── Questões ─────────────────────────
create table militar.questoes (
  id               uuid primary key default gen_random_uuid(),
  codigo           text unique,                 -- ex.: ESPCEX-2024-MAT-07, AUT-FIS-000123
  fonte_id         uuid references militar.fontes(id),
  numero_original  int,
  concurso_id      text references militar.concursos(id),   -- concurso de origem ou estilo
  disciplina_id    text not null references militar.disciplinas(id),
  assunto_id       bigint references militar.assuntos(id),
  tipo             text not null default 'multipla_escolha'
                   check (tipo in ('multipla_escolha','certo_errado','discursiva','numerica')),
  enunciado_md     text not null,               -- Markdown + LaTeX ($...$)
  alternativas     jsonb,                       -- [{"letra":"A","texto_md":"..."}]
  gabarito         text,
  anulada          boolean not null default false,
  dificuldade      smallint check (dificuldade between 1 and 5),
  tri_b            numeric(6,3),                -- parâmetro de dificuldade TRI, quando houver
  imagens          jsonb not null default '[]'::jsonb, -- [{"path":"militar-questoes/...","alt":"..."}]
  origem           text not null check (origem in ('oficial','autoral','variacao','olimpiada')),
  questao_base_id  uuid references militar.questoes(id), -- variação gerada a partir de outra
  direitos         text not null default 'a_verificar'
                   check (direitos in ('oficial_publica','autoral','licenciado','a_verificar','bloqueado')),
  status           text not null default 'rascunho'
                   check (status in ('rascunho','revisao','aprovada','publicada','arquivada')),
  gratuita         boolean not null default false, -- vitrine/degustação
  tags             text[] not null default '{}',
  fingerprint      text unique,                 -- hash do enunciado normalizado (deduplicação)
  busca            tsvector generated always as (
                     to_tsvector('portuguese', coalesce(codigo,'') || ' ' || enunciado_md)) stored,
  criado_em        timestamptz not null default now(),
  atualizado_em    timestamptz not null default now(),
  constraint questoes_publicavel check (
    status <> 'publicada' or direitos in ('oficial_publica','autoral','licenciado')),
  constraint questoes_oficial_com_fonte check (origem <> 'oficial' or fonte_id is not null),
  constraint questoes_me_com_gabarito check (
    status not in ('aprovada','publicada') or tipo = 'discursiva' or gabarito is not null or anulada)
);
create index on militar.questoes (concurso_id, disciplina_id, assunto_id) where status = 'publicada';
create index on militar.questoes (fonte_id);
create index on militar.questoes (assunto_id);
create index on militar.questoes (questao_base_id);
create index on militar.questoes using gin (busca);
create index on militar.questoes using gin (tags);

-- ───────────────────────── Resoluções ─────────────────────────
create table militar.resolucoes (
  id              uuid primary key default gen_random_uuid(),
  questao_id      uuid not null references militar.questoes(id) on delete cascade,
  versao          int not null default 1,
  conteudo_md     text not null,                -- passo a passo
  resumo          text,                         -- "pulo do gato" em 1-2 linhas
  conceitos       text[] not null default '{}',
  erros_comuns    jsonb not null default '{}'::jsonb, -- {"B":"esqueceu de converter km/h"}
  video_url       text,
  autor           text not null default 'jair',
  revisao         text not null default 'pendente'
                  check (revisao in ('pendente','aprovada','reprovada')),
  revisado_em     timestamptz,
  criado_em       timestamptz not null default now(),
  unique (questao_id, versao)
);

-- ───────────────────────── Alunos e assinaturas ─────────────────────────
create table militar.alunos (
  id              uuid primary key references auth.users(id) on delete cascade,
  nome            text,
  concurso_alvo   text references militar.concursos(id),
  ano_alvo        int,
  criado_em       timestamptz not null default now()
);
create index on militar.alunos (concurso_alvo);

create table militar.assinaturas (
  aluno_id                uuid primary key references militar.alunos(id) on delete cascade,
  plano                   text not null,        -- mensal, semestral, anual
  status                  text not null check (status in ('trialing','active','past_due','canceled','incomplete')),
  stripe_customer_id      text unique,
  stripe_subscription_id  text unique,
  periodo_fim             timestamptz,
  atualizado_em           timestamptz not null default now()
);

-- ───────────────────────── Simulados e respostas ─────────────────────────
create table militar.simulados (
  id            uuid primary key default gen_random_uuid(),
  titulo        text not null,
  concurso_id   text references militar.concursos(id),
  duracao_min   int,
  config        jsonb not null default '{}'::jsonb, -- regras de montagem (assuntos, dificuldade)
  publico       boolean not null default false,
  gratuito      boolean not null default false,
  criado_por    uuid references militar.alunos(id) on delete cascade, -- null = simulado oficial do produto
  criado_em     timestamptz not null default now()
);
create index on militar.simulados (criado_por);
create index on militar.simulados (concurso_id);

create table militar.simulado_questoes (
  simulado_id  uuid not null references militar.simulados(id) on delete cascade,
  questao_id   uuid not null references militar.questoes(id),
  ordem        int not null,
  primary key (simulado_id, questao_id)
);
create index on militar.simulado_questoes (questao_id);

create table militar.tentativas (
  id           uuid primary key default gen_random_uuid(),
  aluno_id     uuid not null references militar.alunos(id) on delete cascade,
  simulado_id  uuid not null references militar.simulados(id) on delete cascade,
  iniciada_em  timestamptz not null default now(),
  finalizada_em timestamptz,
  acertos      int,
  total        int
);
create index on militar.tentativas (aluno_id);
create index on militar.tentativas (simulado_id);

create table militar.respostas (
  id            bigint generated always as identity primary key,
  aluno_id      uuid not null references militar.alunos(id) on delete cascade,
  questao_id    uuid not null references militar.questoes(id),
  tentativa_id  uuid references militar.tentativas(id) on delete cascade,
  resposta      text not null,
  correta       boolean,                        -- preenchida pelo trigger, nunca pelo app
  tempo_seg     int check (tempo_seg >= 0),
  respondida_em timestamptz not null default now()
);
create index on militar.respostas (aluno_id, respondida_em desc);
create index on militar.respostas (questao_id);
create index on militar.respostas (tentativa_id);

-- ───────────────────────── Funções ─────────────────────────
create or replace function militar.assinante_ativo()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from militar.assinaturas a
    where a.aluno_id = (select auth.uid())
      and a.status in ('active','trialing')
      and (a.periodo_fim is null or a.periodo_fim > now()));
$$;

create or replace function militar.corrigir_resposta()
returns trigger language plpgsql security definer set search_path = '' as $$
declare g text; anul boolean;
begin
  select q.gabarito, q.anulada into g, anul from militar.questoes q where q.id = new.questao_id;
  new.correta := case when anul then true
                      when g is null then null
                      else upper(trim(new.resposta)) = upper(trim(g)) end;
  return new;
end $$;
create trigger respostas_corrigir before insert or update of resposta on militar.respostas
  for each row execute function militar.corrigir_resposta();

create or replace function militar.tocar_atualizado_em()
returns trigger language plpgsql set search_path = '' as $$
begin new.atualizado_em := now(); return new; end $$;
create trigger questoes_atualizado before update on militar.questoes
  for each row execute function militar.tocar_atualizado_em();

-- ───────────────────────── Views de análise ─────────────────────────
-- Estatística por questão (taxa de acerto, tempo, alternativa mais marcada) — só service role.
create view militar.questao_estatisticas with (security_invoker = true) as
select r.questao_id,
       count(*)                                         as respostas,
       round(avg(r.correta::int) * 100, 1)              as pct_acerto,
       round(avg(r.tempo_seg))                          as tempo_medio_seg,
       jsonb_object_agg(r.resposta, r.n) filter (where r.resposta is not null) as distribuicao
from (select questao_id, correta, tempo_seg, resposta,
             count(*) over (partition by questao_id, resposta) n
      from militar.respostas) r
group by r.questao_id;

-- Cobertura do banco: quantas questões publicadas por concurso/disciplina/assunto e direitos.
create view militar.cobertura with (security_invoker = true) as
select q.concurso_id, q.disciplina_id, a.nome as assunto, q.direitos, q.status, count(*) as questoes,
       count(*) filter (where exists (select 1 from militar.resolucoes r
                                       where r.questao_id = q.id and r.revisao = 'aprovada')) as com_resolucao
from militar.questoes q left join militar.assuntos a on a.id = q.assunto_id
group by 1, 2, 3, 4, 5;

-- ───────────────────────── RLS ─────────────────────────
alter table militar.concursos         enable row level security;
alter table militar.disciplinas       enable row level security;
alter table militar.assuntos          enable row level security;
alter table militar.edital_assuntos   enable row level security;
alter table militar.fontes            enable row level security;
alter table militar.questoes          enable row level security;
alter table militar.resolucoes        enable row level security;
alter table militar.alunos            enable row level security;
alter table militar.assinaturas       enable row level security;
alter table militar.simulados         enable row level security;
alter table militar.simulado_questoes enable row level security;
alter table militar.tentativas        enable row level security;
alter table militar.respostas         enable row level security;

-- Catálogo: leitura pública
create policy catalogo_leitura on militar.concursos       for select to anon, authenticated using (ativo);
create policy catalogo_leitura on militar.disciplinas     for select to anon, authenticated using (true);
create policy catalogo_leitura on militar.assuntos        for select to anon, authenticated using (true);
create policy catalogo_leitura on militar.edital_assuntos for select to anon, authenticated using (true);
create policy fontes_leitura   on militar.fontes          for select to anon, authenticated
  using (tipo in ('prova_oficial','inep','olimpiada'));

-- Questões: publicadas; gratuitas para todos, o resto para assinante
create policy questoes_gratuitas on militar.questoes for select to anon, authenticated
  using (status = 'publicada' and gratuita);
create policy questoes_assinante on militar.questoes for select to authenticated
  using (status = 'publicada' and (select militar.assinante_ativo()));

create policy resolucoes_leitura on militar.resolucoes for select to anon, authenticated
  using (revisao = 'aprovada' and exists (
    select 1 from militar.questoes q where q.id = questao_id and q.status = 'publicada'
      and (q.gratuita or (select militar.assinante_ativo()))));

-- Aluno: próprio perfil
create policy alunos_proprio on militar.alunos for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy assinatura_propria on militar.assinaturas for select to authenticated
  using (aluno_id = (select auth.uid()));

-- Simulados: oficiais públicos (gratuitos ou para assinante) e os criados pelo próprio aluno
create policy simulados_leitura on militar.simulados for select to anon, authenticated
  using ((publico and (gratuito or (select militar.assinante_ativo())))
         or criado_por = (select auth.uid()));
create policy simulados_proprios on militar.simulados for insert to authenticated
  with check (criado_por = (select auth.uid()) and not publico);
create policy simulados_proprios_alt on militar.simulados for update to authenticated
  using (criado_por = (select auth.uid())) with check (criado_por = (select auth.uid()) and not publico);
create policy simulados_proprios_del on militar.simulados for delete to authenticated
  using (criado_por = (select auth.uid()));

create policy simulado_questoes_leitura on militar.simulado_questoes for select to anon, authenticated
  using (exists (select 1 from militar.simulados s where s.id = simulado_id));  -- herda RLS de simulados
create policy simulado_questoes_proprias on militar.simulado_questoes for all to authenticated
  using (exists (select 1 from militar.simulados s where s.id = simulado_id and s.criado_por = (select auth.uid())))
  with check (exists (select 1 from militar.simulados s where s.id = simulado_id and s.criado_por = (select auth.uid())));

create policy tentativas_proprias on militar.tentativas for all to authenticated
  using (aluno_id = (select auth.uid())) with check (aluno_id = (select auth.uid()));
-- Só responde questão que consegue ver (senão a correção vazaria o gabarito de questão paga)
create policy respostas_proprias on militar.respostas for all to authenticated
  using (aluno_id = (select auth.uid()))
  with check (aluno_id = (select auth.uid())
              and exists (select 1 from militar.questoes q where q.id = questao_id));

-- Grants (RLS decide as linhas). Escritas de conteúdo/assinatura: só service role.
grant select on all tables in schema militar to anon, authenticated;
grant insert, update, delete on militar.alunos, militar.simulados, militar.simulado_questoes,
  militar.tentativas, militar.respostas to authenticated;
grant all on all tables in schema militar to service_role;
grant usage, select on all sequences in schema militar to authenticated, service_role;
revoke select on militar.questao_estatisticas, militar.cobertura from anon, authenticated;
revoke execute on function militar.corrigir_resposta(), militar.tocar_atualizado_em() from public, anon, authenticated;
grant execute on function militar.assinante_ativo() to anon, authenticated;

-- ───────────────────────── Dados iniciais ─────────────────────────
insert into militar.concursos (id, nome, forca, nivel, descricao) values
  ('espcex','EsPCEx — Escola Preparatória de Cadetes do Exército','exercito','medio','Formação de oficiais combatentes (AMAN)'),
  ('esa',   'ESA — Escola de Sargentos das Armas','exercito','medio','Formação de sargentos do Exército'),
  ('eear',  'EEAR — Escola de Especialistas de Aeronáutica','aeronautica','medio','CFS — sargentos da FAB'),
  ('afa',   'AFA — Academia da Força Aérea','aeronautica','medio','CFOAV/CFOINT/CFOINF'),
  ('epcar', 'EPCAR — Escola Preparatória de Cadetes do Ar','aeronautica','fundamental','CPCAR'),
  ('efomm', 'EFOMM — Escola de Formação de Oficiais da Marinha Mercante','marinha','medio','Oficiais da Marinha Mercante'),
  ('en',    'Escola Naval','marinha','medio','Formação de oficiais da Marinha'),
  ('eam',   'EAM — Escola de Aprendizes-Marinheiros','marinha','fundamental','Marinheiros'),
  ('cn',    'Colégio Naval','marinha','fundamental','Ensino médio militar da Marinha'),
  ('ime',   'IME — Instituto Militar de Engenharia','exercito','medio','Engenharia militar'),
  ('ita',   'ITA — Instituto Tecnológico de Aeronáutica','aeronautica','medio','Engenharia');

insert into militar.disciplinas (id, nome) values
  ('matematica','Matemática'), ('fisica','Física'), ('quimica','Química'),
  ('portugues','Língua Portuguesa'), ('ingles','Língua Inglesa'), ('historia','História'),
  ('geografia','Geografia'), ('redacao','Redação'), ('biologia','Biologia');

insert into militar.assuntos (disciplina_id, nome, slug) values
  ('fisica','Cinemática','cinematica'), ('fisica','Dinâmica','dinamica'),
  ('fisica','Trabalho e Energia','energia'), ('fisica','Quantidade de Movimento','momento'),
  ('fisica','Gravitação','gravitacao'), ('fisica','Estática e Hidrostática','estatica-hidrostatica'),
  ('fisica','Termologia','termologia'), ('fisica','Óptica','optica'),
  ('fisica','Ondulatória','ondulatoria'), ('fisica','Eletrostática','eletrostatica'),
  ('fisica','Eletrodinâmica','eletrodinamica'), ('fisica','Magnetismo e Indução','magnetismo'),
  ('fisica','Física Moderna','fisica-moderna'),
  ('matematica','Conjuntos e Lógica','conjuntos-logica'), ('matematica','Funções','funcoes'),
  ('matematica','Exponencial e Logaritmo','exp-log'), ('matematica','Progressões','progressoes'),
  ('matematica','Trigonometria','trigonometria'), ('matematica','Matrizes e Sistemas','matrizes-sistemas'),
  ('matematica','Análise Combinatória','combinatoria'), ('matematica','Probabilidade e Estatística','prob-estatistica'),
  ('matematica','Geometria Plana','geometria-plana'), ('matematica','Geometria Espacial','geometria-espacial'),
  ('matematica','Geometria Analítica','geometria-analitica'), ('matematica','Números Complexos','complexos'),
  ('matematica','Polinômios','polinomios'), ('matematica','Aritmética','aritmetica');

comment on schema militar is 'Banco de questões militar (produto comercial). Só conteúdo com direitos liberados é publicável.';
comment on column militar.questoes.direitos is 'oficial_publica | autoral | licenciado | a_verificar | bloqueado. Publicação exige um dos três primeiros.';
