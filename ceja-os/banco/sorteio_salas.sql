-- CEJA OS — sorteio diário de salas e lugares nas semanas de prova.
-- Só acrescenta tabelas e funções; a única função existente alterada é sec.backup_tabelas (inclui as tabelas novas na cópia).
-- A família vê apenas a SALA, só de sorteio aprovado e só a partir da véspera. O lugar nunca vai para o aplicativo.

create table public.prova_salas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 40),
  fileiras smallint not null check (fileiras between 1 and 15),
  colunas smallint not null check (colunas between 1 and 12),
  mapa text not null check (mapa ~ '^[01]+$'),
  ativa boolean not null default true,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  check (length(mapa) = fileiras * colunas)
);
create unique index prova_salas_nome on public.prova_salas (escola_id, lower(nome)) where ativa;

create table public.sorteios (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  data date not null,
  titulo text not null check (length(trim(titulo)) between 3 and 80),
  chegada time not null,
  inicio time not null,
  fim time not null,
  versoes smallint not null check (versoes between 1 and 3),
  semente text not null check (semente ~ '^[0-9a-f]{16,64}$'),
  disciplina_ids uuid[] not null default '{}',
  turma_ids uuid[] not null,
  salas jsonb not null,
  status text not null default 'rascunho' check (status in ('rascunho', 'aprovado', 'cancelado')),
  criado_por uuid,
  criado_em timestamptz not null default now(),
  aprovado_por uuid,
  aprovado_em timestamptz,
  check (chegada <= inicio and inicio < fim)
);
create index sorteios_escola_data on public.sorteios (escola_id, data);

create table public.sorteio_lugares (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  sorteio_id uuid not null references public.sorteios(id) on delete cascade,
  matricula_id uuid not null references public.matriculas(id) on delete cascade,
  sala_id uuid not null references public.prova_salas(id),
  fileira smallint not null,
  coluna smallint not null,
  versao smallint not null check (versao between 1 and 3),
  unique (sorteio_id, matricula_id),
  unique (sorteio_id, sala_id, fileira, coluna)
);
create index sorteio_lugares_matricula on public.sorteio_lugares (matricula_id);
create index sorteio_lugares_escola on public.sorteio_lugares (escola_id);
create index sorteio_lugares_sala on public.sorteio_lugares (sala_id);

create table public.sorteio_fiscais (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  sorteio_id uuid not null references public.sorteios(id) on delete cascade,
  sala_id uuid not null references public.prova_salas(id),
  inicio time not null,
  fim time not null,
  professor_id uuid references public.perfis(id) on delete set null,
  check (inicio < fim),
  unique (sorteio_id, sala_id, inicio)
);
create index sorteio_fiscais_professor on public.sorteio_fiscais (professor_id);
create index sorteio_fiscais_escola on public.sorteio_fiscais (escola_id);
create index sorteio_fiscais_sala on public.sorteio_fiscais (sala_id);

alter table public.prova_salas enable row level security;
alter table public.sorteios enable row level security;
alter table public.sorteio_lugares enable row level security;
alter table public.sorteio_fiscais enable row level security;

revoke all on public.prova_salas, public.sorteios, public.sorteio_lugares, public.sorteio_fiscais from anon, authenticated;
grant select on public.prova_salas, public.sorteios, public.sorteio_lugares, public.sorteio_fiscais to authenticated;

-- leitura direta só para a gestão; professor e família passam pelas funções abaixo
create policy prova_salas_sel on public.prova_salas for select to authenticated
  using (escola_id = (select sec.inst()) and (select sec.gestor()));
create policy sorteios_sel on public.sorteios for select to authenticated
  using (escola_id = (select sec.inst()) and (select sec.gestor()) and turma_ids <@ (select sec.turmas_supervisionadas()));
create policy sorteio_lugares_sel on public.sorteio_lugares for select to authenticated
  using (sorteio_id in (select s.id from public.sorteios s));
create policy sorteio_fiscais_sel on public.sorteio_fiscais for select to authenticated
  using (sorteio_id in (select s.id from public.sorteios s));

create trigger prova_salas_auditoria after insert or update or delete on public.prova_salas for each row execute function sec.auditar();
create trigger sorteios_auditoria after insert or update or delete on public.sorteios for each row execute function sec.auditar();
create trigger sorteio_fiscais_auditoria after update on public.sorteio_fiscais for each row execute function sec.auditar();

-- quem faz a prova: matrículas ativas das turmas na data
create function sec.sorteio_matriculas(p_turmas uuid[], p_data date) returns setof uuid
language sql stable security definer set search_path to '' as $$
  select m.id from public.matriculas m
   where m.turma_id = any (p_turmas) and m.status = 'ativa' and m.inicio <= p_data and (m.fim is null or m.fim >= p_data)
$$;

create function sec.sorteio_meu(p_id uuid) returns public.sorteios
language plpgsql stable security definer set search_path to '' as $$
declare s public.sorteios;
begin
  select * into s from public.sorteios where id = p_id and escola_id = sec.inst();
  if s.id is null or not sec.gestor() or not (s.turma_ids <@ sec.turmas_supervisionadas()) then
    raise exception 'SEM_PERMISSAO: sorteio fora do seu acesso';
  end if;
  return s;
end $$;

-- professor que leciona alguma das disciplinas da prova não pode fiscalizar
create function sec.sorteio_fiscal_ok(p_escola uuid, p_professor uuid, p_disciplinas uuid[]) returns boolean
language sql stable security definer set search_path to '' as $$
  select exists (select 1 from public.perfis p where p.id = p_professor and p.escola_id = p_escola and p.ativo and 'professor' = any (p.papeis))
     and not exists (select 1 from public.turma_disciplinas td where td.escola_id = p_escola and td.professor_id = p_professor and td.ativo
                      and td.disciplina_id = any (p_disciplinas))
$$;

create function sec.prova_sala_salvar(p jsonb) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_escola uuid := sec.inst(); v_id uuid := nullif(p ->> 'id', '')::uuid; v_nome text := trim(coalesce(p ->> 'nome', ''));
  v_f int := (p ->> 'fileiras')::int; v_c int := (p ->> 'colunas')::int; v_mapa text := p ->> 'mapa';
begin
  if v_escola is null or not sec.gestor() then raise exception 'SEM_PERMISSAO: só a coordenação e a direção cadastram salas'; end if;
  if length(v_nome) not between 1 and 40 then raise exception 'DADOS_INVALIDOS: dê um nome à sala (até 40 letras)'; end if;
  if v_f is null or v_c is null or v_f not between 1 and 15 or v_c not between 1 and 12 or v_mapa is null
     or v_mapa !~ '^[01]+$' or length(v_mapa) <> v_f * v_c or position('1' in v_mapa) = 0 then
    raise exception 'DADOS_INVALIDOS: mapa da sala inválido';
  end if;
  if exists (select 1 from public.prova_salas where escola_id = v_escola and ativa and lower(nome) = lower(v_nome) and id is distinct from v_id) then
    raise exception 'DUPLICADO: já existe uma sala com este nome';
  end if;
  if v_id is null then
    insert into public.prova_salas (escola_id, nome, fileiras, colunas, mapa, criado_por) values (v_escola, v_nome, v_f, v_c, v_mapa, auth.uid()) returning id into v_id;
  else
    update public.prova_salas set nome = v_nome, fileiras = v_f, colunas = v_c, mapa = v_mapa where id = v_id and escola_id = v_escola and ativa;
    if not found then raise exception 'NAO_ENCONTRADO: sala não encontrada'; end if;
  end if;
  return v_id;
end $$;

create function sec.prova_sala_remover(p_id uuid) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if sec.inst() is null or not sec.gestor() then raise exception 'SEM_PERMISSAO: só a coordenação e a direção removem salas'; end if;
  update public.prova_salas set ativa = false where id = p_id and escola_id = sec.inst() and ativa;
  if not found then raise exception 'NAO_ENCONTRADO: sala não encontrada'; end if;
end $$;

create function sec.sorteio_salvar(p jsonb) returns uuid
language plpgsql security definer set search_path to '' as $$
declare
  v_escola uuid := sec.inst(); v_id uuid; v_data date := (p ->> 'data')::date;
  v_ini time := (p ->> 'inicio')::time; v_fim time := (p ->> 'fim')::time; v_cheg time := (p ->> 'chegada')::time;
  v_versoes int := (p ->> 'versoes')::int; v_semente text := p ->> 'semente'; v_titulo text := trim(coalesce(p ->> 'titulo', ''));
  v_turmas uuid[] := array(select distinct x::uuid from jsonb_array_elements_text(coalesce(p -> 'turma_ids', '[]')) x);
  v_discs uuid[] := array(select distinct x::uuid from jsonb_array_elements_text(coalesce(p -> 'disciplina_ids', '[]')) x);
  v_sids uuid[] := array(select distinct x::uuid from jsonb_array_elements_text(coalesce(p -> 'sala_ids', '[]')) x);
  v_salas jsonb;
begin
  if v_escola is null or not sec.gestor() then raise exception 'SEM_PERMISSAO: só a coordenação e a direção fazem o sorteio'; end if;
  if cardinality(v_turmas) = 0 or not (v_turmas <@ sec.turmas_supervisionadas()) then raise exception 'SEM_PERMISSAO: turma fora do seu acesso'; end if;
  if v_data is null or v_data < sec.hoje() then raise exception 'DADOS_INVALIDOS: a data da prova já passou'; end if;
  if v_cheg is null or v_ini is null or v_fim is null or v_cheg > v_ini or v_ini >= v_fim then raise exception 'DADOS_INVALIDOS: confira os horários'; end if;
  if length(v_titulo) not between 3 and 80 then raise exception 'DADOS_INVALIDOS: título de 3 a 80 caracteres'; end if;
  if v_versoes is null or v_versoes not between 1 and 3 or v_semente is null or v_semente !~ '^[0-9a-f]{16,64}$' then raise exception 'DADOS_INVALIDOS: sorteio inválido'; end if;
  if exists (select 1 from unnest(v_discs) d where not exists (select 1 from public.disciplinas x where x.id = d and x.escola_id = v_escola)) then
    raise exception 'DADOS_INVALIDOS: disciplina inválida';
  end if;
  -- uma gravação de cada vez por escola: evita dois sorteios simultâneos para a mesma turma ou sala
  perform pg_advisory_xact_lock(hashtextextended('sorteio:' || v_escola::text, 0));

  select jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'fileiras', fileiras, 'colunas', colunas, 'mapa', mapa) order by nome) into v_salas
    from public.prova_salas where id = any (v_sids) and escola_id = v_escola and ativa;
  if v_salas is null or jsonb_array_length(v_salas) <> cardinality(v_sids) then raise exception 'DADOS_INVALIDOS: escolha as salas'; end if;

  if exists (select 1 from public.sorteios s where s.escola_id = v_escola and s.data = v_data and s.status = 'aprovado' and s.turma_ids && v_turmas) then
    raise exception 'JA_APROVADO: já existe sorteio aprovado para uma destas turmas neste dia. Cancele-o antes de sortear de novo';
  end if;
  if exists (select 1 from public.sorteios s, jsonb_array_elements(s.salas) x where s.escola_id = v_escola and s.data = v_data and s.status <> 'cancelado'
               and not (s.turma_ids && v_turmas) and s.inicio < v_fim and v_ini < s.fim and (x ->> 'id')::uuid = any (v_sids)) then
    raise exception 'SALA_OCUPADA: uma destas salas já está em outro sorteio no mesmo horário';
  end if;
  if exists (select 1 from public.sorteios s where s.escola_id = v_escola and s.data = v_data and s.status = 'rascunho' and s.turma_ids && v_turmas
               and not (s.turma_ids <@ sec.turmas_supervisionadas())) then
    raise exception 'SEM_PERMISSAO: já há um rascunho neste dia com turmas de outro segmento';
  end if;
  delete from public.sorteios s where s.escola_id = v_escola and s.data = v_data and s.status = 'rascunho' and s.turma_ids && v_turmas;

  insert into public.sorteios (escola_id, data, titulo, chegada, inicio, fim, versoes, semente, disciplina_ids, turma_ids, salas, criado_por)
  values (v_escola, v_data, v_titulo, v_cheg, v_ini, v_fim, v_versoes, v_semente, v_discs, v_turmas, v_salas, auth.uid()) returning id into v_id;

  insert into public.sorteio_lugares (escola_id, sorteio_id, matricula_id, sala_id, fileira, coluna, versao)
  select v_escola, v_id, l.matricula_id, l.sala_id, l.fileira, l.coluna, l.versao
    from jsonb_to_recordset(coalesce(p -> 'lugares', '[]')) l(matricula_id uuid, sala_id uuid, fileira smallint, coluna smallint, versao smallint);

  if exists (select matricula_id from public.sorteio_lugares where sorteio_id = v_id except select sec.sorteio_matriculas(v_turmas, v_data))
     or exists (select sec.sorteio_matriculas(v_turmas, v_data) except select matricula_id from public.sorteio_lugares where sorteio_id = v_id) then
    raise exception 'LISTA_MUDOU: a lista de estudantes mudou. Faça o sorteio de novo';
  end if;
  if exists (select 1 from public.sorteio_lugares l left join public.prova_salas s on s.id = l.sala_id and s.id = any (v_sids)
              where l.sorteio_id = v_id and (s.id is null or l.fileira not between 1 and s.fileiras or l.coluna not between 1 and s.colunas or l.versao > v_versoes
                 or substr(s.mapa, (l.fileira - 1) * s.colunas + l.coluna, 1) <> '1')) then
    raise exception 'DADOS_INVALIDOS: há estudante em lugar que não existe na sala';
  end if;
  -- regra principal: nenhum dos 8 vizinhos tem a mesma prova (mesma série e mesma versão)
  if exists (
    with g as (select l.sala_id, l.fileira f, l.coluna c, l.versao v, t.segmento || '|' || coalesce(t.serie, '') serie
                 from public.sorteio_lugares l join public.matriculas m on m.id = l.matricula_id join public.turmas t on t.id = m.turma_id where l.sorteio_id = v_id)
    select 1 from g a join g b on b.sala_id = a.sala_id and b.serie = a.serie and b.v = a.v
       and abs(a.f - b.f) <= 1 and abs(a.c - b.c) <= 1 and (a.f, a.c) <> (b.f, b.c)) then
    raise exception 'VIZINHOS: há vizinhos com a mesma prova. Faça o sorteio de novo';
  end if;

  insert into public.sorteio_fiscais (escola_id, sorteio_id, sala_id, inicio, fim, professor_id)
  select v_escola, v_id, x.sala_id, x.inicio, x.fim, x.professor_id
    from jsonb_to_recordset(coalesce(p -> 'fiscais', '[]')) x(sala_id uuid, inicio time, fim time, professor_id uuid);
  if exists (select 1 from public.sorteio_fiscais x where x.sorteio_id = v_id and (not (x.sala_id = any (v_sids))
               or (x.professor_id is not null and not sec.sorteio_fiscal_ok(v_escola, x.professor_id, v_discs)))) then
    raise exception 'FISCAL: professor da disciplina não pode fiscalizar a própria prova';
  end if;
  perform sec.sorteio_fiscal_choque(v_id);
  return v_id;
end $$;

-- ninguém em duas salas ao mesmo tempo
create function sec.sorteio_fiscal_choque(p_id uuid) returns void
language plpgsql stable security definer set search_path to '' as $$
begin
  if exists (select 1 from public.sorteio_fiscais a join public.sorteios s on s.id = a.sorteio_id
               join public.sorteios s2 on s2.escola_id = s.escola_id and s2.data = s.data and s2.status <> 'cancelado'
               join public.sorteio_fiscais b on b.sorteio_id = s2.id and b.professor_id = a.professor_id and b.id <> a.id
                and a.inicio < b.fim and b.inicio < a.fim
              where a.sorteio_id = p_id) then
    raise exception 'FISCAL: o mesmo professor está em duas salas no mesmo horário';
  end if;
end $$;

create function sec.sorteio_fiscal_trocar(p_id uuid, p_professor uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare v_sorteio uuid; s public.sorteios;
begin
  select sorteio_id into v_sorteio from public.sorteio_fiscais where id = p_id;
  s := sec.sorteio_meu(v_sorteio);
  if s.status = 'cancelado' or s.data < sec.hoje() then raise exception 'ENCERRADO: este sorteio não pode mais ser alterado'; end if;
  if p_professor is not null and not sec.sorteio_fiscal_ok(s.escola_id, p_professor, s.disciplina_ids) then
    raise exception 'FISCAL: professor da disciplina não pode fiscalizar a própria prova';
  end if;
  update public.sorteio_fiscais set professor_id = p_professor where id = p_id;
  perform sec.sorteio_fiscal_choque(s.id);
end $$;

create function sec.sorteio_aprovar(p_id uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare s public.sorteios := sec.sorteio_meu(p_id);
begin
  if s.status <> 'rascunho' then raise exception 'ENCERRADO: este sorteio já foi aprovado ou cancelado'; end if;
  if s.data < sec.hoje() then raise exception 'DADOS_INVALIDOS: a data da prova já passou'; end if;
  if exists (select sec.sorteio_matriculas(s.turma_ids, s.data) except select matricula_id from public.sorteio_lugares where sorteio_id = s.id)
     or exists (select matricula_id from public.sorteio_lugares where sorteio_id = s.id except select sec.sorteio_matriculas(s.turma_ids, s.data)) then
    raise exception 'LISTA_MUDOU: a lista de estudantes mudou depois do sorteio. Faça o sorteio de novo';
  end if;
  update public.sorteios set status = 'aprovado', aprovado_por = auth.uid(), aprovado_em = now() where id = s.id;
end $$;

create function sec.sorteio_cancelar(p_id uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare s public.sorteios := sec.sorteio_meu(p_id);
begin
  if s.status = 'cancelado' then return; end if;
  if s.data < sec.hoje() then raise exception 'ENCERRADO: a prova já aconteceu; o registro fica guardado'; end if;
  if s.status = 'rascunho' then delete from public.sorteios where id = s.id;
  else update public.sorteios set status = 'cancelado' where id = s.id; end if;
end $$;

-- família/estudante: só a sala, da véspera até o dia da prova
create function sec.familia_sorteio(p_aluno uuid) returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare f public.familia_contas := sec.familia(); v_hoje date;
begin
  if f.user_id is null or p_aluno is null or not (p_aluno = any (sec.familia_alunos())) then
    raise exception 'SEM_PERMISSAO: estudante fora do seu acesso';
  end if;
  v_hoje := sec.hoje_escola(f.escola_id);
  return coalesce((select jsonb_agg(jsonb_build_object('data', s.data, 'titulo', s.titulo, 'chegada', s.chegada, 'inicio', s.inicio, 'fim', s.fim,
      'sala', (select x ->> 'nome' from jsonb_array_elements(s.salas) x where (x ->> 'id')::uuid = l.sala_id),
      'disciplinas', (select coalesce(jsonb_agg(d.nome order by d.nome), '[]') from public.disciplinas d where d.id = any (s.disciplina_ids))) order by s.data, s.inicio)
    from public.sorteios s join public.sorteio_lugares l on l.sorteio_id = s.id join public.matriculas m on m.id = l.matricula_id
   where m.aluno_id = p_aluno and s.escola_id = f.escola_id and s.status = 'aprovado' and v_hoje between s.data - 1 and s.data), '[]');
end $$;

-- professor fiscal: a sala na véspera; o mapa com os nomes só no dia
create function sec.sorteio_fiscal_agenda() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
declare v_escola uuid := sec.inst(); v_hoje date := sec.hoje();
begin
  if v_escola is null then raise exception 'SEM_PERMISSAO: entre novamente'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('data', s.data, 'titulo', s.titulo, 'chegada', s.chegada, 'inicio', x.inicio, 'fim', x.fim, 'versoes', s.versoes,
      'prova_inicio', s.inicio, 'prova_fim', s.fim,
      'sala', (select y from jsonb_array_elements(s.salas) y where (y ->> 'id')::uuid = x.sala_id),
      'lugares', case when s.data = v_hoje then (select coalesce(jsonb_agg(jsonb_build_object('nome', a.nome, 'turma', t.codigo, 'serie', t.serie, 'numero', m.numero,
            'fileira', l.fileira, 'coluna', l.coluna, 'versao', l.versao) order by a.nome), '[]')
          from public.sorteio_lugares l join public.matriculas m on m.id = l.matricula_id join public.alunos a on a.id = m.aluno_id join public.turmas t on t.id = m.turma_id
         where l.sorteio_id = s.id and l.sala_id = x.sala_id) end) order by s.data, x.inicio)
    from public.sorteio_fiscais x join public.sorteios s on s.id = x.sorteio_id
   where x.professor_id = auth.uid() and s.escola_id = v_escola and s.status = 'aprovado' and v_hoje between s.data - 1 and s.data), '[]');
end $$;

create function public.prova_sala_salvar(p jsonb) returns uuid language sql set search_path to '' as $$ select sec.prova_sala_salvar(p) $$;
create function public.prova_sala_remover(p_id uuid) returns void language sql set search_path to '' as $$ select sec.prova_sala_remover(p_id) $$;
create function public.sorteio_salvar(p jsonb) returns uuid language sql set search_path to '' as $$ select sec.sorteio_salvar(p) $$;
create function public.sorteio_fiscal_trocar(p_id uuid, p_professor uuid) returns void language sql set search_path to '' as $$ select sec.sorteio_fiscal_trocar(p_id, p_professor) $$;
create function public.sorteio_aprovar(p_id uuid) returns void language sql set search_path to '' as $$ select sec.sorteio_aprovar(p_id) $$;
create function public.sorteio_cancelar(p_id uuid) returns void language sql set search_path to '' as $$ select sec.sorteio_cancelar(p_id) $$;
create function public.familia_sorteio(p_aluno uuid) returns jsonb language sql stable set search_path to '' as $$ select sec.familia_sorteio(p_aluno) $$;
create function public.sorteio_fiscal_agenda() returns jsonb language sql stable set search_path to '' as $$ select sec.sorteio_fiscal_agenda() $$;

-- auxiliares: ninguém chama direto (as funções acima rodam como dono)
revoke all on function sec.sorteio_matriculas(uuid[], date), sec.sorteio_meu(uuid), sec.sorteio_fiscal_ok(uuid, uuid, uuid[]), sec.sorteio_fiscal_choque(uuid)
  from public, anon, authenticated;
revoke all on function public.prova_sala_salvar(jsonb), public.prova_sala_remover(uuid), public.sorteio_salvar(jsonb), public.sorteio_fiscal_trocar(uuid, uuid),
  public.sorteio_aprovar(uuid), public.sorteio_cancelar(uuid), public.familia_sorteio(uuid), public.sorteio_fiscal_agenda() from public, anon;
grant execute on function public.prova_sala_salvar(jsonb), public.prova_sala_remover(uuid), public.sorteio_salvar(jsonb), public.sorteio_fiscal_trocar(uuid, uuid),
  public.sorteio_aprovar(uuid), public.sorteio_cancelar(uuid), public.familia_sorteio(uuid), public.sorteio_fiscal_agenda() to authenticated;

create or replace function sec.backup_tabelas() returns text[] language sql immutable set search_path to '' as $$
  select array['perfis', 'segmentos', 'periodos', 'calendario', 'disciplinas', 'turmas', 'alunos', 'matriculas', 'turma_disciplinas', 'horarios',
    'aulas', 'frequencias', 'aula_modelos', 'regras_avaliacao', 'avaliacoes', 'notas', 'medias', 'retificacoes', 'prova_pedidos', 'prova_envios',
    'familia_contas', 'familia_vinculos', 'recados', 'ocorrencias', 'familia_interacoes', 'implantacao_marcas',
    'prova_salas', 'sorteios', 'sorteio_lugares', 'sorteio_fiscais', 'auditoria']
$$;
