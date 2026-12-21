-- Plataforma militar: treino com filtros, simulados com tempo, desempenho e painel de revisão.
-- A lógica fica no schema militar. O site usa só as funções public.militar_* (security invoker):
-- assim o schema militar não precisa ser exposto na Data API.

-- 1) Equipe: quem revisa e publica questões. Linhas inseridas à mão; sem acesso pelo cliente.
create table militar.equipe (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  criado_em  timestamptz not null default now()
);
alter table militar.equipe enable row level security;
revoke all on militar.equipe from anon, authenticated;
grant all on militar.equipe to service_role;

create function militar.eh_equipe()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from militar.equipe e where e.usuario_id = (select auth.uid()));
$$;

-- Equipe enxerga o conteúdo de assinante
create or replace function militar.assinante_ativo()
returns boolean language sql stable security definer set search_path = '' as $$
  select militar.eh_equipe() or exists (
    select 1 from militar.assinaturas a
    where a.aluno_id = (select auth.uid())
      and a.status in ('active','trialing')
      and (a.periodo_fim is null or a.periodo_fim > now()));
$$;

-- 2) Prazo do simulado e questão "presa" em simulado aberto
create function militar.prazo(p_tentativa_id uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select t.iniciada_em + make_interval(mins => s.duracao_min)
  from militar.tentativas t join militar.simulados s on s.id = t.simulado_id
  where t.id = p_tentativa_id;   -- nulo = sem limite de tempo
$$;

-- Verdadeiro se a questão está num simulado em andamento do aluno: aí a correção não pode sair por fora
create function militar.em_simulado_aberto(p_questao_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from militar.tentativas t
    join militar.simulado_questoes sq on sq.simulado_id = t.simulado_id
    where t.aluno_id = (select auth.uid()) and t.finalizada_em is null and sq.questao_id = p_questao_id
      and coalesce(militar.prazo(t.id) > now(), true));
$$;

create or replace function militar.responder(p_questao_id uuid, p_resposta text,
                                             p_tempo_seg int default null, p_tentativa_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  resp text := upper(trim(coalesce(p_resposta, '')));
  q record;
  sim uuid;
begin
  select x.tipo, x.alternativas into q from militar.questoes x
   where x.id = p_questao_id and x.status = 'publicada'
     and (x.gratuita or militar.assinante_ativo());
  if not found then
    raise exception 'questão indisponível' using errcode = 'P0002';
  end if;
  if resp = '' or length(resp) > 10000
     or (q.tipo = 'multipla_escolha' and not exists (
           select 1 from jsonb_array_elements(q.alternativas) a where upper(a->>'letra') = resp)) then
    raise exception 'resposta inválida' using errcode = '22023';
  end if;
  if q.tipo = 'discursiva' then resp := trim(p_resposta); end if;

  if p_tentativa_id is not null then
    select t.simulado_id into sim from militar.tentativas t
     where t.id = p_tentativa_id and t.aluno_id = uid and t.finalizada_em is null
     for share;
    if not found or not exists (select 1 from militar.simulado_questoes sq
                                 where sq.simulado_id = sim and sq.questao_id = p_questao_id) then
      raise exception 'tentativa inválida ou encerrada' using errcode = '22023';
    end if;
    -- 15 s de folga para a resposta marcada no último instante
    if militar.prazo(p_tentativa_id) + interval '15 seconds' < now() then
      raise exception 'tempo esgotado' using errcode = '22023';
    end if;
    insert into militar.respostas (aluno_id, questao_id, tentativa_id, resposta, tempo_seg)
    values (uid, p_questao_id, p_tentativa_id, resp, greatest(p_tempo_seg, 0))
    on conflict (tentativa_id, questao_id)
      do update set resposta = excluded.resposta, tempo_seg = excluded.tempo_seg, respondida_em = now();
    return jsonb_build_object('questao_id', p_questao_id, 'resposta', resp, 'salva', true);
  end if;

  if uid is not null then
    if militar.em_simulado_aberto(p_questao_id) then
      raise exception 'questão em simulado aberto' using errcode = '22023';
    end if;
    insert into militar.alunos (id) values (uid) on conflict (id) do nothing;
    insert into militar.respostas (aluno_id, questao_id, resposta, tempo_seg)
    values (uid, p_questao_id, resp, greatest(p_tempo_seg, 0));
  end if;
  return militar.montar_correcao(p_questao_id, resp) || jsonb_build_object('salva', uid is not null);
end $$;

create or replace function militar.ver_correcao(p_questao_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select militar.montar_correcao(r.questao_id, r.resposta)
  from militar.respostas r
  join militar.questoes q on q.id = r.questao_id
  left join militar.tentativas t on t.id = r.tentativa_id
  where r.questao_id = p_questao_id and r.aluno_id = (select auth.uid())
    and (r.tentativa_id is null or t.finalizada_em is not null)
    and not militar.em_simulado_aberto(p_questao_id)
    and q.status = 'publicada' and (q.gratuita or militar.assinante_ativo())
  order by r.respondida_em desc limit 1;
$$;

-- 3) O que o site recebe de uma questão (nunca o gabarito)
create function militar.questao_publica(q militar.questoes)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', q.id, 'codigo', q.codigo, 'disciplina_id', q.disciplina_id,
    'dificuldade', q.dificuldade, 'enunciado_md', q.enunciado_md, 'alternativas', q.alternativas,
    'imagens', q.imagens, 'gratuita', q.gratuita, 'concurso_id', q.concurso_id,
    'assunto', (select a.nome from militar.assuntos a where a.id = q.assunto_id),
    'fonte', (select f.titulo from militar.fontes f where f.id = q.fonte_id and f.tipo <> 'autoral'));
$$;

create function militar.catalogo()
returns jsonb language sql stable security definer set search_path = '' as $$
  with pub as (select q.concurso_id, q.disciplina_id, q.assunto_id, q.gratuita
               from militar.questoes q where q.status = 'publicada' and q.tipo = 'multipla_escolha')
  select jsonb_build_object(
    'perfil', jsonb_build_object('logado', (select auth.uid()) is not null, 'equipe', militar.eh_equipe(),
       'assinante', militar.assinante_ativo(),
       'nome', (select a.nome from militar.alunos a where a.id = (select auth.uid())),
       'concurso_alvo', (select a.concurso_alvo from militar.alunos a where a.id = (select auth.uid()))),
    'total', (select count(*) from pub),
    'gratuitas', (select count(*) from pub where gratuita),
    'concursos', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome,
                    'total', (select count(*) from pub where pub.concurso_id = c.id)) order by c.nome), '[]')
                  from militar.concursos c where c.ativo),
    'disciplinas', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'nome', d.nome, 'total', n) order by d.nome), '[]')
                    from (select disciplina_id, count(*) n from pub group by 1) x
                    join militar.disciplinas d on d.id = x.disciplina_id),
    'assuntos', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome,
                   'disciplina_id', a.disciplina_id, 'total', n, 'gratuitas', g) order by a.nome), '[]')
                 from (select assunto_id, count(*) n, count(*) filter (where gratuita) g from pub group by 1) x
                 join militar.assuntos a on a.id = x.assunto_id));
$$;

-- 4) Treino. p_situacao: todas | novas (nunca respondidas) | erradas (a última resposta foi errada)
create function militar.treino(p_concurso text default null, p_disciplina text default null,
                               p_assunto bigint default null, p_dificuldade int default null,
                               p_situacao text default 'todas', p_limite int default 10)
returns jsonb language sql volatile security definer set search_path = '' as $$
  select coalesce(jsonb_agg(militar.questao_publica(s.q)), '[]')
  from (
    select q from militar.questoes q
    left join lateral (
      select r.correta from militar.respostas r
      where r.questao_id = q.id and r.aluno_id = (select auth.uid()) and r.correta is not null
      order by r.respondida_em desc, r.id desc limit 1) u on true
    where q.status = 'publicada' and q.tipo = 'multipla_escolha'
      and (q.gratuita or (select militar.assinante_ativo()))
      and (p_concurso is null or q.concurso_id = p_concurso)
      and (p_disciplina is null or q.disciplina_id = p_disciplina)
      and (p_assunto is null or q.assunto_id = p_assunto)
      and (p_dificuldade is null or q.dificuldade = p_dificuldade)
      and case p_situacao when 'novas' then u.correta is null when 'erradas' then u.correta is false else true end
      and not militar.em_simulado_aberto(q.id)
    order by random() limit least(greatest(coalesce(p_limite, 10), 1), 30)) s;
$$;

-- 5) Simulados
create function militar.criar_simulado(p_disciplinas text[], p_quantidade int, p_duracao_min int,
                                       p_concurso text default null)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := (select auth.uid()); sim uuid; tent uuid; n int;
begin
  if uid is null then raise exception 'entre na sua conta' using errcode = '42501'; end if;
  if p_quantidade not between 1 and 60 or p_quantidade is null
     or p_duracao_min not between 1 and 300 then   -- duração nula = sem limite
    raise exception 'quantidade ou duração inválida' using errcode = '22023';
  end if;
  insert into militar.alunos (id) values (uid) on conflict (id) do nothing;
  -- Um simulado por vez: serializa cliques repetidos do mesmo aluno
  perform 1 from militar.alunos where id = uid for update;
  select t.id into tent from militar.tentativas t
   where t.aluno_id = uid and t.finalizada_em is null and coalesce(militar.prazo(t.id) > now(), true) limit 1;
  if found then raise exception 'você já tem um simulado aberto' using errcode = '22023'; end if;

  insert into militar.simulados (titulo, concurso_id, duracao_min, criado_por, config)
  values ('Simulado', p_concurso, p_duracao_min, uid,
          jsonb_build_object('disciplinas', p_disciplinas, 'quantidade', p_quantidade))
  returning id into sim;
  insert into militar.simulado_questoes (simulado_id, questao_id, ordem)
  select sim, x.id, row_number() over (order by x.disciplina_id desc, x.sorte)
  from (select q.id, q.disciplina_id, random() as sorte from militar.questoes q
        where q.status = 'publicada' and q.tipo = 'multipla_escolha'
          and (q.gratuita or militar.assinante_ativo())
          and (p_concurso is null or q.concurso_id = p_concurso)
          and (coalesce(cardinality(p_disciplinas), 0) = 0 or q.disciplina_id = any(p_disciplinas))
        order by 3 limit p_quantidade) x;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'nenhuma questão disponível para essas escolhas' using errcode = 'P0002'; end if;
  insert into militar.tentativas (aluno_id, simulado_id, total) values (uid, sim, n) returning id into tent;
  return tent;
end $$;

create function militar.tentativa(p_tentativa_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare t militar.tentativas;
begin
  select * into t from militar.tentativas x where x.id = p_tentativa_id and x.aluno_id = (select auth.uid());
  if not found then raise exception 'tentativa não encontrada' using errcode = 'P0002'; end if;
  if t.finalizada_em is null and militar.prazo(t.id) + interval '15 seconds' < now() then
    perform militar.finalizar_tentativa(t.id);
    select * into t from militar.tentativas x where x.id = t.id;
  end if;
  return jsonb_build_object('id', t.id, 'iniciada_em', t.iniciada_em, 'finalizada_em', t.finalizada_em,
    'acertos', t.acertos, 'total', t.total,
    -- segundos restantes calculados aqui: não depende do relógio do aparelho
    -- (nulo = sem limite; o teste do prazo é necessário porque greatest() ignora nulos)
    'restante_seg', case when t.finalizada_em is null and militar.prazo(t.id) is not null
                         then greatest(0, extract(epoch from militar.prazo(t.id) - now()))::int end,
    'questoes', (select coalesce(jsonb_agg(militar.questao_publica(q) || jsonb_build_object('marcada', r.resposta,
          'correcao', case when t.finalizada_em is not null
                           then militar.montar_correcao(q.id, r.resposta)
                                || jsonb_build_object('correta', coalesce(r.correta, false)) end) order by sq.ordem), '[]')
       from militar.simulado_questoes sq join militar.questoes q on q.id = sq.questao_id
       left join militar.respostas r on r.tentativa_id = t.id and r.questao_id = q.id
       where sq.simulado_id = t.simulado_id));
end $$;

-- 6) Desempenho: só respostas já corrigidas
create function militar.desempenho()
returns jsonb language sql stable security definer set search_path = '' as $$
  with r as (select x.*, q.assunto_id, q.disciplina_id from militar.respostas x
             join militar.questoes q on q.id = x.questao_id
             where x.aluno_id = (select auth.uid()) and x.correta is not null),
  ult as (select distinct on (questao_id) questao_id, correta from r order by questao_id, respondida_em desc, id desc)
  select jsonb_build_object(
    'respondidas', (select count(*) from r), 'acertos', (select count(*) from r where correta),
    'a_refazer', (select count(*) from ult u join militar.questoes q on q.id = u.questao_id
                  where not u.correta and q.status = 'publicada' and (q.gratuita or militar.assinante_ativo())),
    'assuntos', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'nome', a.nome,
                    'disciplina_id', a.disciplina_id, 'respondidas', n, 'acertos', k) order by k::numeric / n, n desc), '[]')
                 from (select assunto_id, count(*) n, count(*) filter (where correta) k from r group by 1) s
                 join militar.assuntos a on a.id = s.assunto_id),
    'simulados', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'iniciada_em', t.iniciada_em,
                    'finalizada_em', t.finalizada_em, 'acertos', t.acertos, 'total', t.total) order by t.iniciada_em desc), '[]')
                  from (select * from militar.tentativas where aluno_id = (select auth.uid())
                        order by iniciada_em desc limit 20) t));
$$;

-- 7) Conta
create function militar.salvar_perfil(p_nome text, p_concurso text)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'entre na sua conta' using errcode = '42501'; end if;
  insert into militar.alunos (id, nome, concurso_alvo)
  values ((select auth.uid()), left(nullif(trim(p_nome), ''), 80), nullif(p_concurso, ''))
  on conflict (id) do update set nome = excluded.nome, concurso_alvo = excluded.concurso_alvo;
end $$;

create function militar.excluir_meus_dados()
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if exists (select 1 from militar.assinaturas a where a.aluno_id = (select auth.uid())
             and a.status in ('active','trialing','past_due')) then
    raise exception 'cancele a assinatura antes de excluir os dados' using errcode = '22023';
  end if;
  delete from militar.alunos where id = (select auth.uid());  -- cascata: respostas, tentativas, simulados
end $$;

-- 8) Painel de revisão (equipe)
create function militar.fila_revisao(p_status text default 'revisao')
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not militar.eh_equipe() then raise exception 'acesso restrito' using errcode = '42501'; end if;
  return (select coalesce(jsonb_agg(militar.questao_publica(q) || jsonb_build_object(
      'status', q.status, 'gabarito', q.gabarito, 'direitos', q.direitos,
      'resolucao', (select jsonb_build_object('conteudo_md', r.conteudo_md, 'resumo', r.resumo,
                       'erros_comuns', r.erros_comuns, 'revisao', r.revisao)
                    from militar.resolucoes r where r.questao_id = q.id order by r.versao desc limit 1))
      order by q.codigo), '[]')
    from militar.questoes q where q.status = p_status);
end $$;

-- p_acao: publicar | devolver | arquivar | gratuita | salvar (p_dados com os campos editados)
create function militar.revisar(p_questao_id uuid, p_acao text, p_dados jsonb default '{}')
returns void language plpgsql volatile security definer set search_path = '' as $$
declare q militar.questoes; res uuid; novo text;
begin
  if not militar.eh_equipe() then raise exception 'acesso restrito' using errcode = '42501'; end if;
  select * into q from militar.questoes x where x.id = p_questao_id for update;
  if not found then raise exception 'questão não encontrada' using errcode = 'P0002'; end if;
  select r.id into res from militar.resolucoes r where r.questao_id = q.id order by r.versao desc limit 1;

  if p_acao = 'publicar' then
    if res is null then raise exception 'questão sem resolução' using errcode = '22023'; end if;
    update militar.resolucoes set revisao = 'aprovada', revisado_em = now() where id = res;
    update militar.questoes set status = 'publicada' where id = q.id;
  elsif p_acao = 'devolver' then
    update militar.questoes set status = 'revisao', gratuita = false where id = q.id;
  elsif p_acao = 'arquivar' then
    update militar.questoes set status = 'arquivada', gratuita = false where id = q.id;
  elsif p_acao = 'gratuita' then
    update militar.questoes set gratuita = coalesce((p_dados->>'gratuita')::boolean, false) where id = q.id;
  elsif p_acao = 'salvar' then
    novo := upper(trim(p_dados->>'gabarito'));
    if coalesce(trim(p_dados->>'enunciado_md'), '') = '' or coalesce(trim(p_dados->>'conteudo_md'), '') = ''
       or jsonb_typeof(p_dados->'alternativas') is distinct from 'array'
       or (select array_agg(a->>'letra' order by a->>'letra') from jsonb_array_elements(p_dados->'alternativas') a)
          is distinct from
          (select array_agg(a->>'letra' order by a->>'letra') from jsonb_array_elements(q.alternativas) a)
       or exists (select 1 from jsonb_array_elements(p_dados->'alternativas') a where coalesce(trim(a->>'texto_md'), '') = '')
       or not exists (select 1 from jsonb_array_elements(q.alternativas) a where a->>'letra' = novo) then
      raise exception 'preencha enunciado, alternativas, gabarito e resolução' using errcode = '22023';
    end if;
    update militar.questoes set enunciado_md = trim(p_dados->>'enunciado_md'), gabarito = novo,
      alternativas = (select jsonb_agg(jsonb_build_object('letra', a->>'letra', 'texto_md', trim(a->>'texto_md')) order by a->>'letra')
                      from jsonb_array_elements(p_dados->'alternativas') a)
     where id = q.id;
    update militar.resolucoes set conteudo_md = trim(p_dados->>'conteudo_md'), resumo = nullif(trim(p_dados->>'resumo'), '')
     where id = res;
    if novo is distinct from q.gabarito then  -- gabarito mudou: recorrige o que já foi respondido
      update militar.respostas set resposta = resposta where questao_id = q.id;
      update militar.tentativas t set acertos = (select count(*) from militar.respostas r where r.tentativa_id = t.id and r.correta)
       where t.finalizada_em is not null
         and exists (select 1 from militar.respostas r where r.tentativa_id = t.id and r.questao_id = q.id);
    end if;
  else
    raise exception 'ação desconhecida' using errcode = '22023';
  end if;
end $$;

-- 9) Porta de entrada do site: funções finas em public, sem privilégio próprio
create function public.militar_catalogo() returns jsonb language sql stable set search_path = ''
  as $$ select militar.catalogo() $$;
create function public.militar_treino(p_concurso text default null, p_disciplina text default null,
  p_assunto bigint default null, p_dificuldade int default null, p_situacao text default 'todas', p_limite int default 10)
  returns jsonb language sql volatile set search_path = ''
  as $$ select militar.treino(p_concurso, p_disciplina, p_assunto, p_dificuldade, p_situacao, p_limite) $$;
create function public.militar_responder(p_questao_id uuid, p_resposta text, p_tempo_seg int default null, p_tentativa_id uuid default null)
  returns jsonb language sql volatile set search_path = ''
  as $$ select militar.responder(p_questao_id, p_resposta, p_tempo_seg, p_tentativa_id) $$;
create function public.militar_criar_simulado(p_disciplinas text[], p_quantidade int, p_duracao_min int, p_concurso text default null)
  returns uuid language sql volatile set search_path = ''
  as $$ select militar.criar_simulado(p_disciplinas, p_quantidade, p_duracao_min, p_concurso) $$;
create function public.militar_tentativa(p_tentativa_id uuid) returns jsonb language sql volatile set search_path = ''
  as $$ select militar.tentativa(p_tentativa_id) $$;
create function public.militar_finalizar(p_tentativa_id uuid) returns jsonb language sql volatile set search_path = ''
  as $$ select militar.finalizar_tentativa(p_tentativa_id) $$;
create function public.militar_desempenho() returns jsonb language sql stable set search_path = ''
  as $$ select militar.desempenho() $$;
create function public.militar_salvar_perfil(p_nome text, p_concurso text) returns void language sql volatile set search_path = ''
  as $$ select militar.salvar_perfil(p_nome, p_concurso) $$;
create function public.militar_excluir_meus_dados() returns void language sql volatile set search_path = ''
  as $$ select militar.excluir_meus_dados() $$;
create function public.militar_fila_revisao(p_status text default 'revisao') returns jsonb language sql stable set search_path = ''
  as $$ select militar.fila_revisao(p_status) $$;
create function public.militar_revisar(p_questao_id uuid, p_acao text, p_dados jsonb default '{}') returns void language sql volatile set search_path = ''
  as $$ select militar.revisar(p_questao_id, p_acao, p_dados) $$;

-- 10) Permissões: fecha tudo e abre função por função
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'militar' or (n.nspname = 'public' and p.proname like 'militar\_%') loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  -- visitante e aluno
  for f in select unnest(array[
      'militar.assinante_ativo()', 'militar.catalogo()', 'militar.treino(text,text,bigint,int,text,int)',
      'militar.responder(uuid,text,int,uuid)', 'public.militar_catalogo()',
      'public.militar_treino(text,text,bigint,int,text,int)', 'public.militar_responder(uuid,text,int,uuid)']::regprocedure[]) loop
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
  -- só com login (as da equipe conferem a permissão por dentro)
  for f in select unnest(array[
      'militar.ver_correcao(uuid)', 'militar.finalizar_tentativa(uuid)', 'militar.criar_simulado(text[],int,int,text)',
      'militar.tentativa(uuid)', 'militar.desempenho()', 'militar.salvar_perfil(text,text)', 'militar.excluir_meus_dados()',
      'militar.fila_revisao(text)', 'militar.revisar(uuid,text,jsonb)',
      'public.militar_criar_simulado(text[],int,int,text)', 'public.militar_tentativa(uuid)', 'public.militar_finalizar(uuid)',
      'public.militar_desempenho()', 'public.militar_salvar_perfil(text,text)', 'public.militar_excluir_meus_dados()',
      'public.militar_fila_revisao(text)', 'public.militar_revisar(uuid,text,jsonb)']::regprocedure[]) loop
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- 11) Aluno militar não vira "teacher" em public.users (mesma exceção que o Escala 5x2 já usa)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare requested_role text;
begin
  if coalesce(new.raw_user_meta_data->>'app','') in ('escala5x2','militar') then
    return new;
  end if;
  requested_role:=coalesce(new.raw_app_meta_data->>'role','teacher');
  if requested_role not in ('manager','coordinator','teacher') then requested_role:='teacher'; end if;
  insert into public.users(id,email,name,role)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'name','Novo Usuário'),requested_role)
  on conflict(id) do update set email=excluded.email,name=coalesce(excluded.name,public.users.name);
  -- JOS só para contas autorizadas (jair_os.tenant_allowlist); as demais ficam apenas no produto em que se cadastraram.
  perform jair_os.provision_tenant_if_allowed(new.id);
  return new;
end;
$function$;
