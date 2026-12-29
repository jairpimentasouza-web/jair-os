-- CEJA OS — provas entregues no Google Drive. O sistema guarda só o registro da entrega (quem, quando, situação e link), nunca o arquivo.
-- Também amplia a guarda dos backups: últimos 7 dias + uma cópia completa por semana (8 semanas) + uma por mês (13 meses).

alter table public.prova_pedidos add column categoria text not null default 'prova'
  check (categoria in ('teste', 'prova', 'simulado', 'segunda_chamada', 'recuperacao', 'recuperacao_semestral', 'prova_final', 'outra'));

alter table public.prova_envios
  alter column arquivo drop not null, alter column nome_arquivo drop not null, alter column tamanho drop not null, alter column tipo drop not null,
  add column link text check (link is null or (length(link) <= 500 and link ~ '^https://(drive|docs)\.google\.com/[A-Za-z0-9/_?=&.%#-]+$'));

-- pasta de cada professor; professor_id nulo = pasta geral da escola (só a gestão vê)
create table public.drive_pastas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  professor_id uuid references public.perfis(id) on delete cascade,
  url text not null check (length(url) <= 300 and url ~ '^https://drive\.google\.com/drive/([a-z0-9/]+/)?folders/[A-Za-z0-9_-]{10,}([?][A-Za-z0-9_=&-]*)?$'),
  atualizado_por uuid,
  atualizado_em timestamptz not null default now(),
  unique nulls not distinct (escola_id, professor_id)
);
create index drive_pastas_professor on public.drive_pastas (professor_id);
alter table public.drive_pastas enable row level security;
revoke all on public.drive_pastas from anon, authenticated;
grant select on public.drive_pastas to authenticated;
create policy drive_pastas_sel on public.drive_pastas for select to authenticated
  using (escola_id = (select sec.inst()) and ((select sec.gestor()) or professor_id = (select auth.uid())));
create trigger drive_pastas_auditoria after insert or update or delete on public.drive_pastas for each row execute function sec.auditar();

create function sec.drive_pasta_salvar(p_professor uuid, p_url text) returns void
language plpgsql security definer set search_path to '' as $$
declare v_escola uuid := sec.inst(); v_url text := trim(coalesce(p_url, ''));
begin
  if v_escola is null or not sec.gestor() then raise exception 'SEM_PERMISSAO: só a coordenação e a direção cadastram as pastas'; end if;
  if p_professor is null and not sec.tem_papel('diretor') then raise exception 'SEM_PERMISSAO: só a direção muda a pasta geral da escola'; end if;
  if p_professor is not null and not exists (select 1 from public.perfis p where p.id = p_professor and p.escola_id = v_escola) then
    raise exception 'NAO_ENCONTRADO: professor não encontrado nesta escola';
  end if;
  if v_url = '' then
    delete from public.drive_pastas where escola_id = v_escola and professor_id is not distinct from p_professor;
    return;
  end if;
  if length(v_url) > 300 or v_url !~ '^https://drive\.google\.com/drive/([a-z0-9/]+/)?folders/[A-Za-z0-9_-]{10,}([?][A-Za-z0-9_=&-]*)?$' then
    raise exception 'DADOS_INVALIDOS: cole o endereço de uma pasta do Google Drive';
  end if;
  if exists (select 1 from public.drive_pastas d where d.escola_id = v_escola and d.professor_id is distinct from p_professor
               and substring(d.url from 'folders/([A-Za-z0-9_-]+)') = substring(v_url from 'folders/([A-Za-z0-9_-]+)')) then
    raise exception 'DUPLICADO: esta pasta já está cadastrada para outra pessoa';
  end if;
  insert into public.drive_pastas (escola_id, professor_id, url, atualizado_por) values (v_escola, p_professor, v_url, auth.uid())
  on conflict (escola_id, professor_id) do update set url = excluded.url, atualizado_por = excluded.atualizado_por, atualizado_em = now();
end $$;

create function sec.prova_entregar(p_pedido uuid, p_td uuid, p_modalidade text, p_link text) returns uuid
language plpgsql security definer set search_path to '' as $$
declare v_escola uuid := sec.inst(); pp public.prova_pedidos; v_link text := nullif(trim(coalesce(p_link, '')), ''); v_id uuid; v_sit text;
begin
  if v_escola is null or p_td is null or not sec.leciona(p_td) then raise exception 'SEM_PERMISSAO: esta turma não é sua'; end if;
  select * into pp from public.prova_pedidos where id = p_pedido and escola_id = v_escola for share;
  if pp.id is null or not (p_td = any (pp.td_ids)) then raise exception 'NAO_ENCONTRADO: pedido não encontrado para esta turma'; end if;
  if pp.status <> 'aberto' or now() > pp.prazo then raise exception 'PRAZO: o prazo terminou ou o pedido foi encerrado. Fale com a coordenação'; end if;
  if p_modalidade is null or p_modalidade not in ('comum', 'adaptada') or (p_modalidade = 'adaptada' and not pp.pede_adaptada) then
    raise exception 'DADOS_INVALIDOS: tipo de prova inválido';
  end if;
  if v_link is not null and (length(v_link) > 500 or v_link !~ '^https://(drive|docs)\.google\.com/[A-Za-z0-9/_?=&.%#-]+$') then
    raise exception 'DADOS_INVALIDOS: o link precisa ser do Google Drive';
  end if;
  if v_link is null and not exists (select 1 from public.drive_pastas where escola_id = v_escola and professor_id = auth.uid()) then
    raise exception 'SEM_PASTA: a sua pasta do Drive ainda não foi cadastrada. Cole o link do arquivo ou fale com a coordenação';
  end if;
  select situacao into v_sit from public.prova_envios where pedido_id = p_pedido and td_id = p_td and modalidade = p_modalidade order by enviado_em desc limit 1;
  if v_sit = 'aprovada' then raise exception 'APROVADA: esta prova já foi aprovada. Para trocar, fale com a coordenação'; end if;
  insert into public.prova_envios (escola_id, pedido_id, td_id, modalidade, link, enviado_por)
  values (v_escola, p_pedido, p_td, p_modalidade, v_link, auth.uid()) returning id into v_id;
  return v_id;
end $$;

create function public.drive_pasta_salvar(p_professor uuid, p_url text) returns void language sql set search_path to '' as $$ select sec.drive_pasta_salvar(p_professor, p_url) $$;
create function public.prova_entregar(p_pedido uuid, p_td uuid, p_modalidade text, p_link text) returns uuid language sql set search_path to ''
  as $$ select sec.prova_entregar(p_pedido, p_td, p_modalidade, p_link) $$;
revoke all on function public.drive_pasta_salvar(uuid, text), public.prova_entregar(uuid, uuid, text, text) from public, anon;
grant execute on function public.drive_pasta_salvar(uuid, text), public.prova_entregar(uuid, uuid, text, text) to authenticated;

-- ninguém mais envia arquivo de prova para dentro do sistema
drop policy ceja_provas_enviar on storage.objects;
drop function public.prova_registrar_envio(text, text);
drop function sec.prova_registrar_envio(text, text);
drop function sec.prova_envio_permitido(text);

-- pedido com categoria
create or replace function public.prova_pedido_salvar(p jsonb) returns uuid
language plpgsql set search_path to '' as $$
declare v_id uuid := nullif(p ->> 'id', '')::uuid; v_titulo text := trim(coalesce(p ->> 'titulo', '')); v_prazo timestamptz := nullif(p ->> 'prazo', '')::timestamptz;
        v_tds uuid[]; v_per uuid := nullif(p ->> 'periodo_id', '')::uuid; v_cat text := nullif(p ->> 'categoria', '');
begin
  if not sec.gestor() then raise exception 'SEM_PERMISSAO: pedidos de provas são feitos pela coordenação ou direção'; end if;
  if length(v_titulo) not between 3 and 120 then raise exception 'DADOS_INVALIDOS: informe um título entre 3 e 120 caracteres'; end if;
  if v_prazo is null then raise exception 'DADOS_INVALIDOS: informe o prazo de entrega'; end if;
  select coalesce(array_agg(distinct (x #>> '{}')::uuid), '{}') into v_tds from jsonb_array_elements(coalesce(p -> 'td_ids', '[]'::jsonb)) x;
  if cardinality(v_tds) = 0 then raise exception 'DADOS_INVALIDOS: selecione ao menos uma turma/disciplina'; end if;
  if not (v_tds <@ sec.tds_supervisionadas()) then raise exception 'SEM_PERMISSAO: uma das turmas está fora do seu escopo'; end if;
  if v_id is null then
    if v_prazo <= now() then raise exception 'DADOS_INVALIDOS: o prazo deve ser uma data futura'; end if;
    if not exists (select 1 from public.periodos where id = v_per and escola_id = sec.inst()) then raise exception 'DADOS_INVALIDOS: período inválido'; end if;
    insert into public.prova_pedidos (periodo_id, titulo, instrucoes, prazo, pede_adaptada, td_ids, categoria)
    values (v_per, v_titulo, nullif(left(trim(coalesce(p ->> 'instrucoes', '')), 2000), ''), v_prazo, coalesce((p ->> 'pede_adaptada')::boolean, true), v_tds, coalesce(v_cat, 'prova'))
    returning id into v_id;
  else
    update public.prova_pedidos set titulo = v_titulo, instrucoes = nullif(left(trim(coalesce(p ->> 'instrucoes', '')), 2000), ''), prazo = v_prazo,
           pede_adaptada = coalesce((p ->> 'pede_adaptada')::boolean, pede_adaptada), td_ids = v_tds, categoria = coalesce(v_cat, categoria),
           status = coalesce(nullif(p ->> 'status', ''), status)
     where id = v_id;
    if not found then raise exception 'NAO_ENCONTRADO: pedido fora do seu escopo'; end if;
  end if;
  return v_id;
end $$;

create or replace function public.backup_retencao(p_escola uuid) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_corte date := v_hoje - 7; v_base date;
begin
  update public.backup_execucoes set status = 'falhou', erro = coalesce(erro, 'não concluído')
   where escola_id = p_escola and status = 'em_andamento' and criado_em < now() - interval '1 day';
  select max(dia) into v_base from public.backup_execucoes
   where escola_id = p_escola and tipo = 'completa' and status = 'concluido' and dia <= v_corte;
  return coalesce((
    with guardar as (
      -- completas das últimas 8 semanas e a primeira completa de cada mês nos últimos 13 meses
      select b.id from public.backup_execucoes b
       where b.escola_id = p_escola and b.tipo = 'completa' and b.status = 'concluido'
         and (b.dia >= v_hoje - 56 or (b.dia >= (v_hoje - interval '13 months')::date and b.dia = (
           select min(m.dia) from public.backup_execucoes m where m.escola_id = p_escola and m.tipo = 'completa' and m.status = 'concluido'
              and date_trunc('month', m.dia) = date_trunc('month', b.dia))))),
    velhas as (
      select b.id from public.backup_execucoes b
       where b.escola_id = p_escola and b.id not in (select id from guardar)
         and ((v_base is not null and b.dia < v_base) or (b.status = 'falhou' and b.dia < v_corte)))
    select jsonb_agg(jsonb_build_object('id', b.id, 'pasta', b.pasta) order by b.dia, b.criado_em)
      from public.backup_execucoes b
     where b.escola_id = p_escola and (b.id in (select id from velhas) or b.base_id in (select id from velhas))), '[]');
end $$;

create or replace function sec.backup_tabelas() returns text[] language sql immutable set search_path to '' as $$
  select array['perfis', 'segmentos', 'periodos', 'calendario', 'disciplinas', 'turmas', 'alunos', 'matriculas', 'turma_disciplinas', 'horarios',
    'aulas', 'frequencias', 'aula_modelos', 'regras_avaliacao', 'avaliacoes', 'notas', 'medias', 'retificacoes', 'prova_pedidos', 'prova_envios',
    'familia_contas', 'familia_vinculos', 'recados', 'ocorrencias', 'familia_interacoes', 'implantacao_marcas',
    'prova_salas', 'sorteios', 'sorteio_lugares', 'sorteio_fiscais', 'drive_pastas', 'auditoria']
$$;
