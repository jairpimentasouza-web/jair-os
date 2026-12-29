-- Auditoria do banco do CEJA OS. SOMENTE LEITURA: não altera nada e não devolve dados de pessoas, só contagens e nomes de objetos.
-- Rode no SQL do Supabase (papel postgres). Devolve {ok, problemas, itens:[{id,area,ok,nivel,detalhe}], digitais:{...}, numeros:{...}}.
with fn as (select p.*, n.nspname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'sec')),
tb as (select c.* from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')),
selos as (select s.*, lag(s.selo) over w anterior, lag(s.ate) over w fim_anterior from public.auditoria_selos s window w as (partition by s.escola_id order by s.ate)),
hoje as (select (now() at time zone 'America/Sao_Paulo')::date d),
bk as (select * from public.backup_execucoes where status = 'concluido'),
itens(id, area, nivel, n, detalhe) as (
  -- segurança: n é a quantidade de problemas; 0 = tudo certo
  select 'tabela-sem-rls', 'seguranca', 'critico', count(*), string_agg(relname, ', ') from tb where not relrowsecurity
  union all select 'visitante-alcanca-tabela', 'seguranca', 'critico', count(*), string_agg(relname, ', ') from pg_class c where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm') and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert') or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))
  union all select 'visitante-executa-funcao', 'seguranca', 'critico', count(*), string_agg(nspname || '.' || proname, ', ') from fn where has_function_privilege('anon', oid, 'execute')
  union all select 'funcao-privilegiada-sem-caminho-fixo', 'seguranca', 'critico', count(*), string_agg(nspname || '.' || proname, ', ') from fn where prosecdef and not exists (select 1 from unnest(coalesce(proconfig, '{}')) c where c like 'search_path=%')
  union all select 'pasta-de-arquivos-publica', 'seguranca', 'critico', count(*), string_agg(id, ', ') from storage.buckets where public
  union all select 'trava-de-contas-desligada', 'seguranca', 'critico', 1 - count(*), null from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'ceja_conta_autorizada' and tgenabled = 'O'
  union all select 'gatilho-desligado', 'seguranca', 'critico', count(*), string_agg(tgname::text, ', ') from pg_trigger t join tb on tb.oid = t.tgrelid where not tgisinternal and tgenabled = 'D'
  union all select 'login-sem-cadastro', 'seguranca', 'critico', count(*), null from auth.users u where not exists (select 1 from public.perfis p where p.id = u.id) and not exists (select 1 from public.familia_contas f where to_jsonb(f) ->> 'user_id' = u.id::text or to_jsonb(f) ->> 'id' = u.id::text)
  union all select 'gestao-sem-segundo-fator', 'seguranca', 'aviso', count(*), null from public.perfis p where ativo and papeis && array['diretor', 'coordenador']::text[] and not exists (select 1 from auth.mfa_factors m where m.user_id = p.id and m.status = 'verified')
  union all select 'conta-desativada-com-sessao', 'seguranca', 'critico', count(*), null from public.perfis p where not ativo and exists (select 1 from auth.sessions s where s.user_id = p.id)
  union all select 'senha-provisoria-antiga', 'seguranca', 'aviso', count(*), null from public.perfis where ativo and deve_trocar_senha and criado_em < now() - interval '15 days'
  union all select 'mais-de-3-na-direcao', 'seguranca', 'aviso', greatest(count(*) - 3, 0), null from public.perfis where ativo and 'diretor' = any (papeis)
  -- integridade
  union all select 'selo-da-auditoria-violado', 'integridade', 'critico', count(*), string_agg(s.ate::date::text, ', ') from selos s, lateral sec.auditoria_resumo(s.escola_id, s.de, s.ate, s.anterior) r where r.selo <> s.selo or r.linhas <> s.linhas or s.de <> coalesce(s.fim_anterior, '-infinity')
  union all select 'selo-da-auditoria-atrasado', 'integridade', 'critico', case when max(criado_em) > now() - interval '26 hours' then 0 else 1 end, 'último: ' || coalesce(max(criado_em)::text, 'nenhum') from public.auditoria_selos
  union all select 'regra-do-banco-nao-validada', 'integridade', 'aviso', count(*), string_agg(conname::text, ', ') from pg_constraint where connamespace = 'public'::regnamespace and not convalidated
  union all select 'indice-invalido', 'integridade', 'aviso', count(*), string_agg(indexrelid::regclass::text, ', ') from pg_index where not indisvalid
  union all select 'estudante-em-duas-turmas', 'integridade', 'aviso', count(*), null from (select m.aluno_id from public.matriculas m join public.turmas t on t.id = m.turma_id where m.status = 'ativa' group by m.aluno_id, t.ano having count(*) > 1) x
  union all select 'mais-de-uma-escola', 'integridade', 'critico', abs(count(*) - 1), null from public.escolas
  -- disponibilidade
  union all select 'escola-suspensa', 'disponibilidade', 'critico', count(*), null from public.escolas where status <> 'ativa'
  union all select 'sem-backup-hoje', 'disponibilidade', 'critico', case when exists (select 1 from bk, hoje where dia >= case when extract(hour from now() at time zone 'America/Sao_Paulo') < 4 then d - 1 else d end) then 0 else 1 end, 'último: ' || coalesce((select max(concluido_em)::text from bk), 'nenhum')
  union all select 'sem-backup-completo-recente', 'disponibilidade', 'critico', case when max(concluido_em) > now() - interval '9 days' then 0 else 1 end, 'último completo: ' || coalesce(max(concluido_em)::text, 'nenhum') from bk where tipo = 'completa'
  union all select 'backup-sem-arquivos', 'disponibilidade', 'critico', count(*), string_agg(dia::text, ', ') from (select * from bk order by concluido_em desc limit 10) b where (select count(*) from storage.objects o where o.bucket_id = 'backups' and o.name like b.pasta || '/%' and coalesce((o.metadata ->> 'size')::bigint, 0) > 0) < b.total_partes
  union all select 'backup-com-erro', 'disponibilidade', 'aviso', count(*), string_agg(dia::text, ', ') from public.backup_execucoes where status not in ('concluido', 'em_andamento', 'removido') and criado_em > now() - interval '3 days'
  union all select 'tarefa-automatica-desligada', 'disponibilidade', 'critico', 3 - count(*), null from cron.job where active and jobname in ('ceja-backup-diario', 'ceja-selo-auditoria', 'ceja-backup-vigia')
  union all select 'tarefa-automatica-com-falha', 'disponibilidade', 'aviso', count(*), string_agg(distinct j.jobname, ', ') from cron.job_run_details r join cron.job j using (jobid) where r.status = 'failed' and r.start_time > now() - interval '26 hours'
  union all select 'banco-acima-de-70-por-cento-de-500-mb', 'disponibilidade', 'aviso', case when pg_database_size(current_database()) > 350 * 1048576::bigint then 1 else 0 end, pg_size_pretty(pg_database_size(current_database()))
  union all select 'arquivos-acima-de-70-por-cento-de-1-gb', 'disponibilidade', 'aviso', case when coalesce(sum((metadata ->> 'size')::bigint), 0) > 700 * 1048576::bigint then 1 else 0 end, pg_size_pretty(coalesce(sum((metadata ->> 'size')::bigint), 0)) from storage.objects
  union all select 'consulta-lenta', 'funcionalidade', 'aviso', count(*), string_agg(left(regexp_replace(query, '\s+', ' ', 'g'), 70), ' | ') from (select query from extensions.pg_stat_statements where userid = 'authenticated'::regrole and calls > 4 and mean_exec_time > 1500 order by mean_exec_time desc limit 5) x
),
digitais as (select jsonb_build_object(
  'funcoes', (select md5(string_agg(pg_get_functiondef(oid) || coalesce(proacl::text, ''), '' order by oid::regprocedure::text collate "C")) from fn where prokind = 'f'),
  'politicas', (select md5(string_agg(concat_ws('|', schemaname, tablename, policyname, permissive, roles::text, cmd, qual, with_check), '' order by concat(schemaname, tablename, policyname) collate "C")) from pg_policies where schemaname in ('public', 'storage')),
  'permissoes', (select md5(string_agg(relname || coalesce(relacl::text, ''), '' order by relname collate "C")) from tb),
  'colunas', (select md5(string_agg(concat_ws('|', table_name, column_name, udt_name, is_nullable, column_default), '' order by table_name collate "C", ordinal_position)) from information_schema.columns where table_schema = 'public'),
  'gatilhos', (select md5(string_agg(pg_get_triggerdef(t.oid) || t.tgenabled::text, '' order by t.tgrelid::regclass::text collate "C", t.tgname::text collate "C")) from pg_trigger t join pg_class c on c.oid = t.tgrelid where not t.tgisinternal and (c.relnamespace = 'public'::regnamespace or c.oid = 'auth.users'::regclass)),
  'regras', (select md5(string_agg(conrelid::regclass::text || conname || pg_get_constraintdef(oid), '' order by conrelid::regclass::text collate "C", conname::text collate "C")) from pg_constraint where connamespace = 'public'::regnamespace),
  'tarefas', (select md5(string_agg(jobname || schedule || command, '' order by jobname collate "C")) from cron.job)) j)
select jsonb_build_object('em', now(), 'problemas', (select count(*) from itens where n > 0),
  'itens', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id, 'area', area, 'ok', n = 0, 'nivel', case when n > 0 then nivel end, 'n', nullif(n, 0), 'detalhe', case when n > 0 or detalhe like 'último%' then detalhe end)) order by n = 0, id) from itens),
  'digitais', (select j from digitais),
  'numeros', jsonb_build_object('tabelas', (select count(*) from tb), 'funcoes', (select count(*) from fn), 'logins', (select count(*) from auth.users), 'estudantes', (select count(*) from public.alunos), 'turmas', (select count(*) from public.turmas),
    'banco_mb', round(pg_database_size(current_database()) / 1048576.0, 1), 'mudancas_24h', (select count(*) from public.auditoria where criado_em > now() - interval '24 hours'), 'migracao', (select max(version) from supabase_migrations.schema_migrations))) as auditoria;
