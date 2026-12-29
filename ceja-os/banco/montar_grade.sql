-- CEJA OS — montagem da grade: tempos do dia, aulas por semana, disponibilidade dos professores, rascunho e publicação conferida no servidor.
-- Só acrescenta tabelas e funções; a única função existente alterada é sec.backup_tabelas (inclui as tabelas novas na cópia).

create table public.grade_quadros (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  ano integer not null check (ano between 2024 and 2100),
  segmento text not null,
  turno text not null check (turno in ('manha', 'tarde', 'noite', 'integral')),
  tempos jsonb not null,             -- [["07:00","07:50"], ...]
  dias smallint[] not null check (cardinality(dias) = 6 and 0 <= all (dias)),  -- tempos de segunda a sábado
  atualizado_em timestamptz not null default now(),
  unique (escola_id, ano, segmento, turno)
);
create table public.grade_cargas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  td_id uuid not null unique references public.turma_disciplinas(id) on delete cascade,
  aulas smallint not null check (aulas between 0 and 20),
  geminadas smallint not null default 0 check (geminadas between 0 and 5),
  check (geminadas * 2 <= aulas)
);
create index grade_cargas_escola_idx on public.grade_cargas (escola_id);
create table public.grade_professores (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  professor_id uuid not null references public.perfis(id) on delete cascade,
  ano integer not null check (ano between 2024 and 2100),
  bloqueios jsonb not null default '[]',   -- [{"dia":1,"inicio":"07:00","fim":"07:50","tipo":"bloqueado"|"evitar"}]
  max_dia smallint check (max_dia between 1 and 12),
  unique (professor_id, ano)
);
create index grade_professores_escola_idx on public.grade_professores (escola_id);
create table public.grade_rascunhos (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  turma_id uuid not null unique references public.turmas(id) on delete cascade,
  aulas jsonb not null default '[]',       -- [{"td":uuid,"dia":1,"t":0,"fixa":false}]
  versao integer not null default 1,
  atualizado_por uuid,
  atualizado_em timestamptz not null default now()
);
create index grade_rascunhos_escola_idx on public.grade_rascunhos (escola_id);

do $$ declare t text; begin
  foreach t in array array['grade_quadros', 'grade_cargas', 'grade_professores', 'grade_rascunhos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    -- o rascunho muda a cada clique: a auditoria registra a publicação, não cada passo
    if t <> 'grade_rascunhos' then
      execute format('create trigger %1$s_auditoria after insert or update or delete on public.%1$I for each row execute function sec.auditar()', t);
    end if;
  end loop;
end $$;
create policy grade_quadros_sel on public.grade_quadros for select to authenticated using (escola_id = (select sec.inst()) and (select sec.gestor()));
create policy grade_professores_sel on public.grade_professores for select to authenticated using (escola_id = (select sec.inst()) and (select sec.gestor()));
create policy grade_cargas_sel on public.grade_cargas for select to authenticated using (td_id = any ((select sec.tds_supervisionadas())::uuid[]));
create policy grade_rascunhos_sel on public.grade_rascunhos for select to authenticated using (turma_id = any ((select sec.turmas_supervisionadas())::uuid[]));

create function sec.grade_exige_gestor() returns uuid language plpgsql stable security definer set search_path to '' as $$
begin
  if sec.inst() is null or not sec.gestor() then raise exception 'SEM_PERMISSAO: a grade é montada pela coordenação ou direção'; end if;
  return sec.inst();
end $$;

create function sec.grade_quadro_salvar(p_ano int, p_segmento text, p_turno text, p_tempos jsonb, p_dias int[]) returns void
language plpgsql security definer set search_path to '' as $$
declare v_escola uuid := sec.grade_exige_gestor(); x jsonb; v_ant time; v_n int;
begin
  if not (sec.tem_papel('diretor') or p_segmento = any (sec.escopos())) then raise exception 'SEM_PERMISSAO: segmento fora do seu escopo'; end if;
  if not exists (select 1 from public.segmentos where escola_id = v_escola and codigo = p_segmento) then raise exception 'DADOS_INVALIDOS: segmento inexistente'; end if;
  v_n := case when jsonb_typeof(p_tempos) = 'array' then jsonb_array_length(p_tempos) else 0 end;
  if v_n not between 1 and 12 then raise exception 'DADOS_INVALIDOS: informe de 1 a 12 tempos'; end if;
  for x in select * from jsonb_array_elements(p_tempos) loop
    if coalesce(x ->> 0, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or coalesce(x ->> 1, '') !~ '^([01]\d|2[0-3]):[0-5]\d$' then raise exception 'DADOS_INVALIDOS: horários no formato 07:00'; end if;
    if (x ->> 1)::time <= (x ->> 0)::time or (x ->> 0)::time < v_ant then raise exception 'DADOS_INVALIDOS: os tempos devem estar em ordem e sem sobreposição'; end if;
    v_ant := (x ->> 1)::time;
  end loop;
  if p_dias is null or cardinality(p_dias) <> 6 or not (0 <= all (p_dias) and v_n >= all (p_dias) and 1 <= any (p_dias)) then raise exception 'DADOS_INVALIDOS: confira quantos tempos há em cada dia'; end if;
  insert into public.grade_quadros (escola_id, ano, segmento, turno, tempos, dias) values (v_escola, p_ano, p_segmento, p_turno, p_tempos, p_dias)
  on conflict (escola_id, ano, segmento, turno) do update set tempos = excluded.tempos, dias = excluded.dias, atualizado_em = now();
end $$;

create function sec.grade_cargas_salvar(p_itens jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare v_escola uuid := sec.grade_exige_gestor();
begin
  if exists (select 1 from jsonb_array_elements(p_itens) x where not (x ->> 'td')::uuid = any (sec.tds_supervisionadas())) then raise exception 'SEM_PERMISSAO: disciplina fora do seu escopo'; end if;
  if exists (select 1 from jsonb_array_elements(p_itens) x where (x ->> 'aulas')::int not between 0 and 20 or (x ->> 'geminadas')::int not between 0 and 5 or (x ->> 'geminadas')::int * 2 > (x ->> 'aulas')::int) then
    raise exception 'DADOS_INVALIDOS: confira as aulas por semana (as duplas contam duas aulas cada)';
  end if;
  insert into public.grade_cargas (escola_id, td_id, aulas, geminadas)
  select v_escola, (x ->> 'td')::uuid, (x ->> 'aulas')::int, (x ->> 'geminadas')::int from jsonb_array_elements(p_itens) x
  on conflict (td_id) do update set aulas = excluded.aulas, geminadas = excluded.geminadas
   where (public.grade_cargas.aulas, public.grade_cargas.geminadas) is distinct from (excluded.aulas, excluded.geminadas);
end $$;

create function sec.grade_professor_salvar(p_ano int, p_professor uuid, p_bloqueios jsonb, p_max_dia int) returns void language plpgsql security definer set search_path to '' as $$
declare v_escola uuid := sec.grade_exige_gestor();
begin
  if not exists (select 1 from public.perfis where id = p_professor and escola_id = v_escola and 'professor' = any (papeis)) then raise exception 'DADOS_INVALIDOS: professor inexistente nesta escola'; end if;
  if jsonb_typeof(p_bloqueios) is distinct from 'array' or jsonb_array_length(p_bloqueios) > 200 or exists (
    select 1 from jsonb_array_elements(p_bloqueios) x where coalesce(x ->> 'dia', '') !~ '^[1-6]$' or coalesce(x ->> 'tipo', '') not in ('bloqueado', 'evitar')
       or coalesce(x ->> 'inicio', '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or coalesce(x ->> 'fim', '') !~ '^([01]\d|2[0-3]):[0-5]\d$' or (x ->> 'fim') <= (x ->> 'inicio')) then
    raise exception 'DADOS_INVALIDOS: confira os horários bloqueados';
  end if;
  insert into public.grade_professores (escola_id, professor_id, ano, bloqueios, max_dia) values (v_escola, p_professor, p_ano,
    (select coalesce(jsonb_agg(jsonb_build_object('dia', (x ->> 'dia')::int, 'inicio', x ->> 'inicio', 'fim', x ->> 'fim', 'tipo', x ->> 'tipo')), '[]') from jsonb_array_elements(p_bloqueios) x), p_max_dia)
  on conflict (professor_id, ano) do update set bloqueios = excluded.bloqueios, max_dia = excluded.max_dia;
end $$;

-- aulas de turmas que a pessoa não coordena (outro segmento): só professor, horário e código da turma
create function sec.grade_ocupacao(p_ano int) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare v_escola uuid := sec.grade_exige_gestor();
begin
  return (
    select coalesce(jsonb_agg(jsonb_build_object('professor', z.professor_id, 'dia', z.dia, 'inicio', z.ini, 'fim', z.fim, 'turma', z.codigo)), '[]') from (
      select td.professor_id, h.dia, to_char(h.inicio, 'HH24:MI') ini, to_char(h.fim, 'HH24:MI') fim, t.codigo
        from public.horarios h join public.turma_disciplinas td on td.id = h.td_id and td.ativo join public.turmas t on t.id = td.turma_id
       where t.escola_id = v_escola and t.ano = p_ano and td.professor_id is not null and not t.id = any (sec.turmas_supervisionadas())
         and not exists (select 1 from public.grade_rascunhos r where r.turma_id = t.id)
      union all
      select td.professor_id, (a ->> 'dia')::int, q.tempos -> (a ->> 't')::int ->> 0, q.tempos -> (a ->> 't')::int ->> 1, t.codigo
        from public.grade_rascunhos r join public.turmas t on t.id = r.turma_id
        join public.grade_quadros q on q.escola_id = t.escola_id and q.ano = t.ano and q.segmento = t.segmento and q.turno = t.turno
        cross join jsonb_array_elements(r.aulas) a join public.turma_disciplinas td on td.id = (a ->> 'td')::uuid and td.ativo
       where t.escola_id = v_escola and t.ano = p_ano and td.professor_id is not null and not t.id = any (sec.turmas_supervisionadas())
         and (a ->> 't')::int < jsonb_array_length(q.tempos)) z);
end $$;

-- p_itens: [{turma, aulas, versao}]; versao é a que a pessoa abriu (0 = não havia rascunho)
create function sec.grade_rascunho_salvar(p_itens jsonb) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_escola uuid := sec.grade_exige_gestor(); x jsonb; v_turma uuid; v_atual int; r jsonb := '{}';
begin
  for x in select * from jsonb_array_elements(p_itens) order by value ->> 'turma' loop
    v_turma := (x ->> 'turma')::uuid;
    if not coalesce(sec.supervisiona_turma(v_turma), false) then raise exception 'SEM_PERMISSAO: turma fora do seu escopo'; end if;
    if jsonb_typeof(x -> 'aulas') is distinct from 'array' or jsonb_array_length(x -> 'aulas') > 120 or exists (
      select 1 from jsonb_array_elements(x -> 'aulas') a where coalesce(a ->> 'dia', '') !~ '^[1-6]$' or coalesce(a ->> 't', '') !~ '^([0-9]|1[01])$'
         or not exists (select 1 from public.turma_disciplinas td where td.id = (a ->> 'td')::uuid and td.turma_id = v_turma)) then
      raise exception 'DADOS_INVALIDOS: rascunho da grade inválido';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('grade:' || v_turma::text, 0));
    select versao into v_atual from public.grade_rascunhos where turma_id = v_turma;
    if coalesce(v_atual, 0) <> (x ->> 'versao')::int then raise exception 'GRADE_ALTERADA: outra pessoa mudou esta grade. Reabra a tela para ver a versão atual'; end if;
    insert into public.grade_rascunhos (escola_id, turma_id, aulas, atualizado_por) values (v_escola, v_turma, x -> 'aulas', auth.uid())
    on conflict (turma_id) do update set aulas = excluded.aulas, versao = public.grade_rascunhos.versao + 1, atualizado_por = auth.uid(), atualizado_em = now();
    r := r || jsonb_build_object(v_turma::text, coalesce(v_atual, 0) + 1);
  end loop;
  return r;
end $$;

create function sec.grade_descartar(p_turmas uuid[]) returns void language plpgsql security definer set search_path to '' as $$
begin
  perform sec.grade_exige_gestor();
  delete from public.grade_rascunhos where turma_id = any (p_turmas) and turma_id = any (sec.turmas_supervisionadas());
end $$;

-- Publica: o servidor refaz toda a conferência. Horário que não mudou é mantido; só entra e sai o que for diferente.
create function sec.grade_publicar(p_ano int, p_turmas uuid[]) returns jsonb language plpgsql security definer set search_path to '' as $$
declare v_escola uuid := sec.grade_exige_gestor(); v_erros text[]; v_novo jsonb; v_sai int; v_entra int;
begin
  if coalesce(cardinality(p_turmas), 0) = 0 or exists (select 1 from unnest(p_turmas) i where not i = any (sec.turmas_supervisionadas())) then raise exception 'SEM_PERMISSAO: turma fora do seu escopo'; end if;
  if (select count(*) from public.grade_rascunhos r join public.turmas t on t.id = r.turma_id where r.turma_id = any (p_turmas) and t.ano = p_ano) <> (select count(distinct i) from unnest(p_turmas) i) then
    raise exception 'DADOS_INVALIDOS: há turma sem rascunho de grade neste ano';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('grade:' || v_escola::text, 0));

  with a as (
    select r.turma_id, t.codigo, td.id td_id, d.nome, td.professor_id, p.nome prof, (x ->> 'dia')::int dia, (x ->> 't')::int t, q.dias,
           (q.tempos -> (x ->> 't')::int ->> 0)::time ini, (q.tempos -> (x ->> 't')::int ->> 1)::time fim, row_number() over () n
      from public.grade_rascunhos r join public.turmas t on t.id = r.turma_id
      left join public.grade_quadros q on q.escola_id = t.escola_id and q.ano = t.ano and q.segmento = t.segmento and q.turno = t.turno
      cross join jsonb_array_elements(r.aulas) x join public.turma_disciplinas td on td.id = (x ->> 'td')::uuid and td.turma_id = r.turma_id and td.ativo
      join public.disciplinas d on d.id = td.disciplina_id left join public.perfis p on p.id = td.professor_id
     where r.turma_id = any (p_turmas)),
  problemas as (
    select 1 o, format('%s · %s: tempo que não existe no horário da turma', codigo, nome) m from a where ini is null or t >= dias[dia]
    union all
    select 2, format('Turma %s com duas aulas na %s às %s', a.codigo, (array['segunda','terça','quarta','quinta','sexta','sábado'])[a.dia], to_char(a.ini, 'HH24:MI'))
      from a join a b on b.turma_id = a.turma_id and b.dia = a.dia and b.t = a.t and b.n > a.n
    union all
    select 3, format('%s em duas turmas na %s às %s: %s e %s', a.prof, (array['segunda','terça','quarta','quinta','sexta','sábado'])[a.dia], to_char(a.ini, 'HH24:MI'), a.codigo, b.codigo)
      from a join a b on b.professor_id = a.professor_id and b.turma_id <> a.turma_id and b.dia = a.dia and b.ini < a.fim and b.fim > a.ini and b.n > a.n
    union all
    select 4, format('%s já tem aula na turma %s na %s às %s', a.prof, t.codigo, (array['segunda','terça','quarta','quinta','sexta','sábado'])[a.dia], to_char(h.inicio, 'HH24:MI'))
      from a join public.turma_disciplinas o on o.professor_id = a.professor_id and o.ativo and not o.turma_id = any (p_turmas)
      join public.turmas t on t.id = o.turma_id and t.ano = p_ano join public.horarios h on h.td_id = o.id and h.dia = a.dia and h.inicio < a.fim and h.fim > a.ini
    union all
    select 5, format('%s não pode na %s às %s (turma %s)', a.prof, (array['segunda','terça','quarta','quinta','sexta','sábado'])[a.dia], to_char(a.ini, 'HH24:MI'), a.codigo)
      from a join public.grade_professores g on g.professor_id = a.professor_id and g.ano = p_ano cross join jsonb_array_elements(g.bloqueios) b
     where b ->> 'tipo' = 'bloqueado' and (b ->> 'dia')::int = a.dia and (b ->> 'inicio')::time < a.fim and (b ->> 'fim')::time > a.ini)
  select array_agg(m order by o, m) into v_erros from (select distinct o, m from problemas) z;
  if v_erros is not null then return jsonb_build_object('publicado', false, 'erros', to_jsonb(v_erros[1:50])); end if;

  -- tempos seguidos da mesma disciplina, sem intervalo no meio, viram um horário só
  with a as (
    select td.id td_id, (x ->> 'dia')::int dia, (q.tempos -> (x ->> 't')::int ->> 0)::time ini, (q.tempos -> (x ->> 't')::int ->> 1)::time fim
      from public.grade_rascunhos r join public.turmas t on t.id = r.turma_id
      join public.grade_quadros q on q.escola_id = t.escola_id and q.ano = t.ano and q.segmento = t.segmento and q.turno = t.turno
      cross join jsonb_array_elements(r.aulas) x join public.turma_disciplinas td on td.id = (x ->> 'td')::uuid and td.ativo
     where r.turma_id = any (p_turmas)),
  m as (select *, case when lag(fim) over w = ini then 0 else 1 end novo from a window w as (partition by td_id, dia order by ini)),
  g as (select *, sum(novo) over (partition by td_id, dia order by ini) grupo from m)
  select coalesce(jsonb_agg(z), '[]') into v_novo from (select td_id, dia, min(ini) inicio, max(fim) fim, count(*) tempos from g group by td_id, dia, grupo) z;

  delete from public.horarios h using public.turma_disciplinas td where td.id = h.td_id and td.turma_id = any (p_turmas) and td.ativo
     and not exists (select 1 from jsonb_to_recordset(v_novo) as n(td_id uuid, dia int, inicio time, fim time, tempos int)
                      where n.td_id = h.td_id and n.dia = h.dia and n.inicio = h.inicio and n.fim = h.fim and n.tempos = h.tempos);
  get diagnostics v_sai = row_count;
  insert into public.horarios (escola_id, td_id, dia, inicio, fim, tempos)
  select v_escola, n.td_id, n.dia, n.inicio, n.fim, n.tempos from jsonb_to_recordset(v_novo) as n(td_id uuid, dia int, inicio time, fim time, tempos int)
   where not exists (select 1 from public.horarios h where h.td_id = n.td_id and h.dia = n.dia and h.inicio = n.inicio);
  get diagnostics v_entra = row_count;
  delete from public.grade_rascunhos where turma_id = any (p_turmas);
  perform sec.registrar_evento('grade_publicada', 'turmas', null, jsonb_build_object('ano', p_ano, 'turmas', to_jsonb(p_turmas), 'entraram', v_entra, 'sairam', v_sai));
  return jsonb_build_object('publicado', true, 'entraram', v_entra, 'sairam', v_sai);
end $$;

-- Aviso de choque para o cadastro avulso: um horário novo (dia informado) ou a troca de professor (dia nulo: usa os horários da disciplina)
create function sec.grade_choques(p_td uuid, p_professor uuid, p_dia int, p_inicio time, p_fim time) returns text[] language plpgsql stable security definer set search_path to '' as $$
declare v_td public.turma_disciplinas; v_ano int;
begin
  perform sec.grade_exige_gestor();
  if not p_td = any (sec.tds_supervisionadas()) then raise exception 'SEM_PERMISSAO: disciplina fora do seu escopo'; end if;
  select * into v_td from public.turma_disciplinas where id = p_td; select ano into v_ano from public.turmas where id = v_td.turma_id;
  return (
    with alvo as (
      select p_dia dia, p_inicio ini, p_fim fim where p_dia is not null
      union all select h.dia, h.inicio, h.fim from public.horarios h where h.td_id = p_td and p_dia is null)
    select coalesce(array_agg(distinct m), '{}') from (
      select format('%s, %s às %s (%s)', t.codigo || ' · ' || d.nome, to_char(h.inicio, 'HH24:MI'), to_char(h.fim, 'HH24:MI'), (array['segunda','terça','quarta','quinta','sexta','sábado'])[h.dia]) m
        from alvo join public.horarios h on h.dia = alvo.dia and h.inicio < alvo.fim and h.fim > alvo.ini and h.td_id <> p_td
        join public.turma_disciplinas x on x.id = h.td_id and x.ativo join public.turmas t on t.id = x.turma_id and t.ano = v_ano join public.disciplinas d on d.id = x.disciplina_id
       where t.escola_id = v_td.escola_id and (x.professor_id = coalesce(p_professor, v_td.professor_id) or (x.turma_id = v_td.turma_id and p_dia is not null))
      union all
      select format('%s está com horário bloqueado na %s, %s às %s', p.nome, (array['segunda','terça','quarta','quinta','sexta','sábado'])[alvo.dia], b ->> 'inicio', b ->> 'fim')
        from alvo join public.grade_professores g on g.professor_id = coalesce(p_professor, v_td.professor_id) and g.ano = v_ano join public.perfis p on p.id = g.professor_id
        cross join jsonb_array_elements(g.bloqueios) b
       where b ->> 'tipo' = 'bloqueado' and (b ->> 'dia')::int = alvo.dia and (b ->> 'inicio')::time < alvo.fim and (b ->> 'fim')::time > alvo.ini) z);
end $$;

create function public.grade_quadro_salvar(p_ano int, p_segmento text, p_turno text, p_tempos jsonb, p_dias int[]) returns void language sql security invoker set search_path to '' as $$ select sec.grade_quadro_salvar(p_ano, p_segmento, p_turno, p_tempos, p_dias) $$;
create function public.grade_cargas_salvar(p_itens jsonb) returns void language sql security invoker set search_path to '' as $$ select sec.grade_cargas_salvar(p_itens) $$;
create function public.grade_professor_salvar(p_ano int, p_professor uuid, p_bloqueios jsonb, p_max_dia int) returns void language sql security invoker set search_path to '' as $$ select sec.grade_professor_salvar(p_ano, p_professor, p_bloqueios, p_max_dia) $$;
create function public.grade_ocupacao(p_ano int) returns jsonb language sql stable security invoker set search_path to '' as $$ select sec.grade_ocupacao(p_ano) $$;
create function public.grade_rascunho_salvar(p_itens jsonb) returns jsonb language sql security invoker set search_path to '' as $$ select sec.grade_rascunho_salvar(p_itens) $$;
create function public.grade_descartar(p_turmas uuid[]) returns void language sql security invoker set search_path to '' as $$ select sec.grade_descartar(p_turmas) $$;
create function public.grade_publicar(p_ano int, p_turmas uuid[]) returns jsonb language sql security invoker set search_path to '' as $$ select sec.grade_publicar(p_ano, p_turmas) $$;
create function public.grade_choques(p_td uuid, p_professor uuid, p_dia int, p_inicio time, p_fim time) returns text[] language sql stable security invoker set search_path to '' as $$ select sec.grade_choques(p_td, p_professor, p_dia, p_inicio, p_fim) $$;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace in ('public'::regnamespace, 'sec'::regnamespace) and p.proname like 'grade\_%' loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

create or replace function sec.backup_tabelas() returns text[] language sql immutable set search_path to '' as $$
  select array['perfis', 'segmentos', 'periodos', 'calendario', 'disciplinas', 'turmas', 'alunos', 'matriculas', 'turma_disciplinas', 'horarios',
    'aulas', 'frequencias', 'aula_modelos', 'regras_avaliacao', 'avaliacoes', 'notas', 'medias', 'retificacoes', 'prova_pedidos', 'prova_envios',
    'familia_contas', 'familia_vinculos', 'recados', 'ocorrencias', 'familia_interacoes', 'implantacao_marcas',
    'prova_salas', 'sorteios', 'sorteio_lugares', 'sorteio_fiscais', 'drive_pastas',
    'grade_quadros', 'grade_cargas', 'grade_professores', 'grade_rascunhos', 'auditoria']
$$;
