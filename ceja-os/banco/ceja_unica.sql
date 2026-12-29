-- CEJA OS exclusivo do Centro de Ensino de Jacarepaguá, com as travas de segurança da informação.
-- Rode numa transação só, depois de publicar as funções "acessos" e "familias" desta mesma versão.
-- ATENÇÃO: apaga as outras escolas do banco (demonstração e testes). Baixe a cópia delas antes.
-- Depende de: provas_no_drive.sql, importar_grade.sql, montar_grade.sql.

-- ---------- 1. Sai tudo o que era de outras escolas ----------
do $$
declare v_velhas uuid[]; v_contas uuid[]; t text;
begin
  select coalesce(array_agg(id), '{}') into v_velhas from public.escolas where codigo <> 'ceja';
  select coalesce(array_agg(id), '{}') into v_contas from (
    select id from public.perfis where escola_id = any (v_velhas) union select user_id from public.familia_contas where escola_id = any (v_velhas)) x;
  set local session_replication_role = replica;  -- a auditoria é imutável e o apagamento em cascata geraria milhares de eventos
  for t in select c.table_name from information_schema.columns c join information_schema.tables b using (table_schema, table_name)
            where c.table_schema = 'public' and c.column_name = 'escola_id' and b.table_type = 'BASE TABLE' loop
    execute format('delete from public.%I where escola_id = any ($1)', t) using v_velhas;
  end loop;
  delete from public.escolas where id = any (v_velhas);
  set local session_replication_role = origin;
  delete from auth.users where id = any (v_contas);  -- sessões e segundo fator saem em cascata
end $$;

-- ---------- 2. A escola ----------
do $$
declare v uuid; a int := 2027;
begin
  if exists (select 1 from public.escolas) then return; end if;
  insert into public.escolas (codigo, nome, sigla, cidade, uf) values ('ceja', 'Centro de Ensino de Jacarepaguá', 'CEJA', 'Rio de Janeiro', 'RJ') returning id into v;
  insert into public.segmentos (escola_id, codigo, nome, ordem, habilitado) values
    (v, 'EI', 'Educação Infantil', 1, false), (v, 'EF1', 'Ensino Fundamental I', 2, false), (v, 'EF2', 'Ensino Fundamental II', 3, true),
    (v, 'EM', 'Ensino Médio', 4, true), (v, 'EJA', 'Educação de Jovens e Adultos', 5, false), (v, 'TEC', 'Cursos Técnicos', 6, false);
  insert into public.periodos (escola_id, ano, nome, ordem, inicio, fim, prazo) values
    (v, a, '1º Trimestre', 1, make_date(a, 2, 11), make_date(a, 5, 14), make_date(a, 5, 21)),
    (v, a, '2º Trimestre', 2, make_date(a, 5, 17), make_date(a, 8, 27), make_date(a, 9, 3)),
    (v, a, '3º Trimestre', 3, make_date(a, 8, 30), make_date(a, 12, 10), make_date(a, 12, 15));
  insert into public.regras_avaliacao (escola_id, segmento, nome, versao, definicao, status, vigencia_inicio, justificativa, aprovado_em)
  values (v, null, 'Regra oficial inicial', 1, sec.regra_padrao(), 'aprovada', make_date(a, 1, 1),
          'Modelo avaliativo informado pela instituição: Teste (0–10) e Avaliação/Prova (0–10); MÉDIA = (TESTE + AVALIAÇÃO) / 2.', now());
  insert into public.disciplinas (escola_id, nome, sigla)
  select v, d.nome, d.sigla from (values ('Língua Portuguesa', 'LPO'), ('Matemática', 'MAT'), ('Física', 'FIS'), ('Química', 'QUI'),
    ('Biologia', 'BIO'), ('História', 'HIS'), ('Geografia', 'GEO'), ('Inglês', 'ING')) d(nome, sigla);
end $$;

-- ---------- 3. O antigo administrador da plataforma vira a primeira conta da direção (mesmo usuário e mesma senha) ----------
do $$
declare a record; v uuid := (select id from public.escolas);
begin
  for a in select * from public.plataforma_admins where ativo loop
    insert into public.perfis (id, escola_id, nome, usuario, papeis, deve_trocar_senha)
    values (a.user_id, v, case when a.nome ilike '%plataforma%' then 'Direção (conta principal)' else a.nome end, a.usuario, '{diretor}', a.deve_trocar_senha);
    update auth.users set email = 'ceja.' || a.usuario || '@acesso.ceja-os.invalid',
      raw_app_meta_data = (coalesce(raw_app_meta_data, '{}') - 'plataforma') || '{"escola":"ceja"}' where id = a.user_id;
    update auth.identities set identity_data = identity_data || jsonb_build_object('email', 'ceja.' || a.usuario || '@acesso.ceja-os.invalid')
     where user_id = a.user_id and provider = 'email';
    delete from auth.sessions where user_id = a.user_id;
  end loop;
end $$;

drop function public.plataforma_escola_criar(jsonb), public.plataforma_listar_escolas(), public.plataforma_escola_status(uuid, text, boolean),
  public.plataforma_demo_popular(uuid, jsonb), public.plataforma_admin_criar(uuid, text, text), public.plataforma_uso_painel(), sec.plataforma_uso_painel(),
  public.plataforma_uso(), public.plataforma_perfil(uuid);
drop table public.plataforma_admins;
alter function public.plataforma_perfil_criar(uuid, uuid, text, text, text[], text[], text, uuid) rename to acesso_perfil_criar;
alter function public.plataforma_perfil_atualizar(uuid, jsonb) rename to acesso_perfil_atualizar;
alter function public.plataforma_registrar(uuid, uuid, text, jsonb) rename to acesso_registrar;
alter function public.plataforma_equipe(uuid) rename to acesso_equipe;
alter function public.plataforma_encerrar_sessoes(uuid) rename to acesso_encerrar_sessoes;

-- ---------- 4. Autenticidade: sessão com prazo no servidor e segundo fator sempre exigido da gestão ----------
create or replace function sec.sessao_ok(p_user uuid, p_sessao uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.sessions s left join public.perfis p on p.id = s.user_id
     where s.id = p_sessao and s.user_id = p_user and (s.not_after is null or s.not_after > now())
       and s.created_at > now() - case when p.id is null then interval '30 days'
                                       when p.papeis && array['diretor', 'coordenador'] then interval '12 hours' else interval '7 days' end)
$$;
create or replace function sec.sessao_valida() returns boolean
language sql stable security definer set search_path = '' as $$
  select sec.sessao_ok(auth.uid(), nullif(auth.jwt() ->> 'session_id', '')::uuid)
$$;
create or replace function sec.tem_papel(p_papel text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfis pf join public.escolas e on e.id = pf.escola_id
     where pf.id = auth.uid() and pf.ativo and not pf.deve_trocar_senha and e.status = 'ativa'
       and p_papel = any (pf.papeis) and (p_papel = 'professor' or sec.aal2())
  ) and sec.sessao_valida()
$$;
create or replace function sec.hoje() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create or replace function sec.hoje_escola(p_escola uuid) returns date language sql stable set search_path = '' as $$ select sec.hoje() $$;

create or replace function sec.meu_contexto() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when not sec.sessao_valida() then jsonb_build_object('sessao_valida', false) else coalesce(
    (select jsonb_build_object(
       'sessao_valida', true, 'usuario_id', p.id, 'nome', p.nome, 'usuario', p.usuario, 'papeis', p.papeis, 'escopos', p.escopos,
       'ativo', p.ativo, 'deve_trocar_senha', p.deve_trocar_senha,
       'escola', jsonb_build_object('id', e.id, 'codigo', e.codigo, 'nome', e.nome, 'sigla', e.sigla, 'status', e.status),
       'hoje', sec.hoje(), 'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'), 'precisa_mfa', p.papeis && array['diretor', 'coordenador'])
       from public.perfis p join public.escolas e on e.id = p.escola_id where p.id = auth.uid()),
    (select jsonb_build_object(
       'sessao_valida', true, 'usuario_id', f.user_id, 'nome', f.nome, 'usuario', f.usuario, 'papeis', '[]'::jsonb, 'familia', true, 'tipo_familia', f.tipo,
       'ativo', f.ativo, 'deve_trocar_senha', f.deve_trocar_senha,
       'escola', jsonb_build_object('id', e.id, 'codigo', e.codigo, 'nome', e.nome, 'sigla', e.sigla, 'status', e.status),
       'hoje', sec.hoje(), 'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'), 'precisa_mfa', false)
       from public.familia_contas f join public.escolas e on e.id = f.escola_id where f.user_id = auth.uid()),
    jsonb_build_object('sessao_valida', true, 'usuario_id', auth.uid(), 'sem_perfil', true)) end
$$;

do $$
declare d text := pg_get_functiondef('sec.implantacao_status(integer)'::regprocedure);
  velho text := '(select e.exige_mfa_gestao from public.escolas e where e.id = v_escola)';
begin
  if position(velho in d) = 0 then raise exception 'sec.implantacao_status mudou: revise a troca'; end if;
  execute replace(d, velho, 'true');
end $$;

-- A carga da escola de demonstração tinha um interruptor que desligava a auditoria: some junto com ela
do $$
declare d text := pg_get_functiondef('sec.auditar()'::regprocedure);
  velho text := 'if current_setting(''sec.carga_demo'', true) = ''sim'' then return null; end if;';
begin
  if position(velho in d) = 0 then raise exception 'sec.auditar mudou: revise a troca'; end if;
  execute replace(d, velho, '');
end $$;
alter table public.alunos drop constraint alunos_fonte_check, add constraint alunos_fonte_check check (fonte in ('manual', 'csv_secretaria', 'edutec', 'geekie'));
alter table public.escolas drop column demonstracao, drop column data_referencia, drop column exige_mfa_gestao;

-- Quem é e o que pode a pessoa que chama a função "acessos" (confere também o prazo da sessão)
create function public.acesso_perfil(p_user uuid, p_sessao uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('perfil', (select to_jsonb(p) from public.perfis p where p.id = p_user),
                            'escola', (select to_jsonb(e) from public.escolas e),
                            'sessao_ok', p_sessao is not null and sec.sessao_ok(p_user, p_sessao))
$$;

-- Conta nova só nasce se a própria escola a autorizou segundos antes: o cadastro público do Auth fica sem efeito
create table public.acesso_autorizacoes (email text primary key, criado_em timestamptz not null default now());
alter table public.acesso_autorizacoes enable row level security;
revoke all on public.acesso_autorizacoes from public, anon, authenticated, service_role;
create function public.acesso_autorizar(p_email text) returns void
language sql security definer set search_path = '' as $$
  delete from public.acesso_autorizacoes where criado_em < now() - interval '10 minutes';
  insert into public.acesso_autorizacoes (email) values (lower(p_email)) on conflict (email) do update set criado_em = now()
$$;
create function sec.conta_autorizada() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.acesso_autorizacoes where email = lower(new.email) and criado_em > now() - interval '10 minutes';
  if not found then raise exception 'CADASTRO_FECHADO: as contas do CEJA OS são criadas pela escola'; end if;
  return new;
end $$;
create trigger ceja_conta_autorizada before insert on auth.users for each row execute function sec.conta_autorizada();

-- ---------- 5. Uma escola só, e sempre alguém na direção ----------
alter table public.escolas add constraint escolas_so_ceja check (codigo = 'ceja');
create unique index escolas_unica on public.escolas ((true));
create function sec.escola_permanente() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'ESCOLA_PERMANENTE: o cadastro do CEJA não pode ser apagado'; end $$;
create trigger escola_permanente before delete on public.escolas for each row execute function sec.escola_permanente();

create function sec.direcao_presente() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.ativo and 'diretor' = any (old.papeis) and (tg_op = 'DELETE' or not new.ativo or not 'diretor' = any (new.papeis)) then
    perform 1 from public.escolas for update;  -- duas pessoas não conseguem tirar uma à outra ao mesmo tempo
    if not exists (select 1 from public.perfis where ativo and 'diretor' = any (papeis) and id <> old.id) then
      raise exception 'ULTIMA_DIRECAO: a escola precisa ter ao menos uma conta da direção ativa';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger direcao_presente before update or delete on public.perfis for each row execute function sec.direcao_presente();

-- ---------- 6. Integridade e não repúdio: a auditoria só recebe linhas, e cada dia é selado sobre o anterior ----------
revoke update, delete, truncate on public.auditoria from service_role, authenticated;
create function sec.auditoria_sem_truncar() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'AUDITORIA_IMUTAVEL: registros de auditoria não podem ser alterados ou excluídos'; end $$;
create trigger auditoria_sem_truncar before truncate on public.auditoria for each statement execute function sec.auditoria_sem_truncar();

create table public.auditoria_selos (
  id bigint generated always as identity primary key,
  escola_id uuid not null references public.escolas on delete cascade,
  de timestamptz not null,
  ate timestamptz not null unique,
  linhas bigint not null,
  selo text not null,
  criado_em timestamptz not null default now()
);
create index auditoria_selos_escola on public.auditoria_selos (escola_id);
create index if not exists auditoria_escola_data on public.auditoria (escola_id, criado_em);
alter table public.auditoria_selos enable row level security;
revoke all on public.auditoria_selos from public, anon, authenticated, service_role;
grant select on public.auditoria_selos to authenticated, service_role;
create policy selos_sel on public.auditoria_selos for select to authenticated using (escola_id = (select sec.inst()) and (select sec.tem_papel('diretor')));
create trigger selos_imutaveis before update or delete on public.auditoria_selos for each row execute function sec.auditoria_sem_truncar();
create trigger selos_sem_truncar before truncate on public.auditoria_selos for each statement execute function sec.auditoria_sem_truncar();

-- 9.2500 e 9.25 são o mesmo número: sem isso, uma restauração de backup acusaria mudança onde não houve
create function sec.texto_estavel(p jsonb) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(p::text, '(\.[0-9]*[1-9])0+([^0-9]|$)', '\1\2', 'g'), '\.0+([^0-9]|$)', '\1', 'g')
$$;
create function sec.auditoria_resumo(p_escola uuid, p_de timestamptz, p_ate timestamptz, p_anterior text, out linhas bigint, out selo text)
language sql stable security definer set search_path = '' as $$
  select count(*), encode(sha256(convert_to(coalesce(p_anterior, '') || coalesce(string_agg(encode(sha256(convert_to(jsonb_build_array(a.id, a.usuario_id, a.acao, a.tabela,
      a.registro_id, a.td_id, sec.texto_estavel(a.antes), sec.texto_estavel(a.depois), (extract(epoch from a.criado_em) * 1000000)::bigint)::text, 'UTF8')), 'hex'), '' order by a.id), ''), 'UTF8')), 'hex')
    from public.auditoria a where a.escola_id = p_escola and a.criado_em >= p_de and a.criado_em < p_ate
$$;
create function sec.auditoria_selar(p_ate timestamptz default (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')) returns bigint
language plpgsql security definer set search_path = '' as $$
declare e uuid := (select id from public.escolas); u public.auditoria_selos; r record; v_de timestamptz;
begin
  if p_ate > clock_timestamp() then raise exception 'só se sela o que já passou'; end if;
  perform pg_advisory_xact_lock(20270101);
  select * into u from public.auditoria_selos where escola_id = e order by ate desc limit 1;
  v_de := coalesce(u.ate, '-infinity');
  if v_de >= p_ate then return 0; end if;
  select * into r from sec.auditoria_resumo(e, v_de, p_ate, u.selo);
  insert into public.auditoria_selos (escola_id, de, ate, linhas, selo) values (e, v_de, p_ate, r.linhas, r.selo);
  return r.linhas;
end $$;
-- Refaz a conta de um pedaço da corrente (a tela confere em blocos, para caber no tempo de cada consulta)
create function sec.auditoria_conferir(p_pular int, p_quantos int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare s record; r record; v_n int := 0; v_l bigint := 0; v_erro timestamptz;
begin
  if not sec.tem_papel('diretor') then raise exception 'SEM_PERMISSAO: só a direção confere a auditoria'; end if;
  for s in select * from (select x.*, lag(x.selo) over w anterior, lag(x.ate) over w fim_anterior from public.auditoria_selos x where x.escola_id = sec.inst() window w as (order by x.ate)) y
            order by ate offset greatest(p_pular, 0) limit least(greatest(p_quantos, 1), 60) loop
    select * into r from sec.auditoria_resumo(s.escola_id, s.de, s.ate, s.anterior);
    v_n := v_n + 1; v_l := v_l + r.linhas;
    if r.selo <> s.selo or r.linhas <> s.linhas or s.de <> coalesce(s.fim_anterior, '-infinity') then v_erro := s.ate - interval '1 day'; exit; end if;
  end loop;
  return jsonb_build_object('conferidos', v_n, 'linhas', v_l, 'violado', (v_erro at time zone 'America/Sao_Paulo')::date,
    'total', (select count(*) from public.auditoria_selos where escola_id = sec.inst()));
end $$;
create function public.auditoria_conferir(p_pular int, p_quantos int) returns jsonb language sql stable set search_path = '' as $$ select sec.auditoria_conferir(p_pular, p_quantos) $$;

do $$
declare d text := pg_get_functiondef('sec.backup_tabelas()'::regprocedure);
begin
  if position('''auditoria'']' in d) = 0 then raise exception 'sec.backup_tabelas mudou: revise a troca'; end if;
  execute replace(d, '''auditoria'']', '''auditoria'', ''auditoria_selos'']');
end $$;

-- ---------- 7. Disponibilidade: o backup que falhar é refeito no mesmo dia, e a direção vê a situação ----------
create function sec.backup_vigiar() returns text
language plpgsql security definer set search_path = '' as $$
declare v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if exists (select 1 from public.backup_execucoes where dia = v_hoje and status = 'concluido') then return 'ok'; end if;
  if exists (select 1 from public.backup_execucoes where dia = v_hoje and status = 'em_andamento' and criado_em > now() - interval '30 minutes') then return 'gravando'; end if;
  perform sec.disparar_backups();
  return 'refeito';
end $$;

create function sec.protecao_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v uuid := sec.inst();
begin
  if not sec.tem_papel('diretor') then raise exception 'SEM_PERMISSAO: só a direção vê a situação da proteção'; end if;
  return (with cfg as (select chave, valor from public.plataforma_config),
  arq as (select o.bucket_id, sum(coalesce((o.metadata ->> 'size')::bigint, 0)) bytes, count(*) n from storage.objects o group by 1)
  select jsonb_build_object('medido_em', now(),
    'direcoes', (select count(*) from public.perfis where ativo and 'diretor' = any (papeis)),
    'ultimo_backup', (select max(concluido_em) from public.backup_execucoes where status = 'concluido'),
    'ultima_copia_manual', (select max(criado_em) from public.auditoria where escola_id = v and acao = 'documento_emitido' and tabela = 'backup_manual'),
    'chave_em', (select atualizado_em from public.plataforma_config where chave = 'chave_mestra_sha256'),
    'selo', (select jsonb_build_object('ate', s.ate, 'selo', s.selo) from public.auditoria_selos s where s.escola_id = v order by s.ate desc limit 1),
    'plano', (select valor from cfg where chave = 'plano_supabase'),
    'banco', jsonb_build_object('usado', pg_database_size(current_database()), 'limite', (select valor::bigint from cfg where chave = 'limite_banco_bytes')),
    'arquivos', jsonb_build_object('usado', (select coalesce(sum(bytes), 0) from arq), 'limite', (select valor::bigint from cfg where chave = 'limite_arquivos_bytes'),
                                   'depositos', (select coalesce(jsonb_object_agg(bucket_id, jsonb_build_object('bytes', bytes, 'arquivos', n)), '{}') from arq)),
    'trafego', jsonb_build_object('backups_mes', (select coalesce(sum((a.depois ->> 'bytes_lidos')::bigint), 0) from public.auditoria a
                                                   where a.acao = 'backup_automatico' and a.criado_em >= date_trunc('month', now())),
                                  'limite', (select valor::bigint from cfg where chave = 'limite_trafego_bytes'))));
end $$;
create function public.protecao_status() returns jsonb language sql stable set search_path = '' as $$ select sec.protecao_status() $$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    execute $c$select cron.schedule('ceja-selo-auditoria', '5 6 * * *', 'select sec.auditoria_selar()')$c$;
    execute $c$select cron.schedule('ceja-backup-vigia', '47 6,9,12,18 * * *', 'select sec.backup_vigiar()')$c$;
  end if;
end $$;

-- ---------- 8. Menor privilégio ----------
drop policy if exists ceja_provas_ler on storage.objects;  -- as provas estão no Drive; o depósito antigo fica fechado
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'sec'::regnamespace loop
    if has_function_privilege('authenticated', f, 'execute') then execute format('grant execute on function %s to authenticated', f); end if;
    execute format('revoke execute on function %s from public, anon', f);
  end loop;
end $$;
revoke execute on function sec.auditoria_selar(timestamptz), sec.auditoria_resumo(uuid, timestamptz, timestamptz, text), sec.backup_vigiar(), sec.sessao_ok(uuid, uuid) from authenticated;
revoke execute on function public.acesso_perfil(uuid, uuid), public.acesso_autorizar(text), public.auditoria_conferir(int, int), public.protecao_status()
  from public, anon, authenticated;
grant execute on function public.acesso_perfil(uuid, uuid), public.acesso_autorizar(text) to service_role;
grant execute on function public.auditoria_conferir(int, int), public.protecao_status() to authenticated;

insert into public.auditoria (escola_id, acao, tabela, registro_id) select id, 'sistema_exclusivo_ceja', 'escolas', id from public.escolas;
