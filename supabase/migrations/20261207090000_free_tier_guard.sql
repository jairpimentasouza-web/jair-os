-- Plano gratuito em dois bancos: Firebase (app ProfGestor) + Supabase (hub Jair OS).
-- 1) Telemetria técnica guardada por 30 dias em detalhe; antes de apagar, vira resumo diário
--    em jair_os.telemetry_daily_rollups (a tendência histórica não se perde).
-- 2) Guarda de cotas: alerta no Jair OS (observability_alerts) quando o banco do Supabase
--    passa de 80% dos 500 MB ou quando o Firestore responde "cota esgotada" (429).
-- Retenções anteriores (substituídas): service_slo_measurements 180 dias,
-- system_contract_test_runs 90 dias, observability_snapshots 90 dias, jairo_desktop_events sem limite.

create table if not exists jair_os.telemetry_daily_rollups (
  fonte    text   not null,  -- slo | contract_runs | observability | desktop_events
  dia      date   not null,
  chave    text   not null,  -- service_key | suite | 'geral' | event_type
  amostras bigint not null,
  metricas jsonb  not null default '{}'::jsonb,
  primary key (fonte, dia, chave)
);
alter table jair_os.telemetry_daily_rollups enable row level security; -- só service role
comment on table jair_os.telemetry_daily_rollups is 'Resumo diário da telemetria apagada pela retenção de 30 dias (rollup_and_prune_telemetry).';

create or replace function jair_os.rollup_and_prune_telemetry(p_keep_days int default 30)
returns jsonb language plpgsql security definer set search_path = jair_os, public, pg_temp as $$
declare
  v_cut timestamptz := date_trunc('day', now() - make_interval(days => greatest(p_keep_days, 7)));
  r jsonb := '{}'::jsonb; n bigint;
begin
  insert into telemetry_daily_rollups(fonte, dia, chave, amostras, metricas)
  with b as (
    select measured_at::date dia, coalesce(service_key, '?') k, coalesce(status, '?') st, count(*) c,
           avg(availability_pct) av, min(availability_pct) mn, sum(request_count) rq, sum(failure_count) fl, max(p95_latency_ms) p95
    from service_slo_measurements where measured_at < v_cut group by 1, 2, 3)
  select 'slo', dia, k, sum(c), jsonb_build_object(
           'disponibilidade_media', round(sum(av * c) / nullif(sum(c) filter (where av is not null), 0), 3),
           'disponibilidade_min', min(mn), 'requisicoes', sum(rq), 'falhas', sum(fl), 'p95_max_ms', max(p95),
           'status', jsonb_object_agg(st, c))
  from b group by dia, k
  on conflict do nothing;
  delete from service_slo_measurements where measured_at < v_cut; get diagnostics n = row_count; r := r || jsonb_build_object('slo', n);

  insert into telemetry_daily_rollups(fonte, dia, chave, amostras, metricas)
  select 'contract_runs', executed_at::date, coalesce(suite, '?'), count(*), jsonb_build_object(
           'aprovados', count(*) filter (where passed), 'reprovados', count(*) filter (where not passed),
           'testes_reprovados', (array_agg(distinct test_key) filter (where not passed))[1:20])
  from system_contract_test_runs where executed_at < v_cut group by 2, 3
  on conflict do nothing;
  delete from system_contract_test_runs where executed_at < v_cut; get diagnostics n = row_count; r := r || jsonb_build_object('contract_runs', n);

  insert into telemetry_daily_rollups(fonte, dia, chave, amostras, metricas)
  with b as (
    select captured_at::date dia, coalesce(health_state, '?') st, count(*) c, avg(health_score) hs, min(health_score) mn
    from observability_snapshots where captured_at < v_cut group by 1, 2)
  select 'observability', dia, 'geral', sum(c), jsonb_build_object(
           'saude_media', round(sum(hs * c) / nullif(sum(c) filter (where hs is not null), 0), 2),
           'saude_min', min(mn), 'estados', jsonb_object_agg(st, c))
  from b group by dia
  on conflict do nothing;
  delete from observability_snapshots where captured_at < v_cut; get diagnostics n = row_count; r := r || jsonb_build_object('observability', n);

  insert into telemetry_daily_rollups(fonte, dia, chave, amostras, metricas)
  select 'desktop_events', created_at::date, coalesce(event_type, '?'), count(*), jsonb_build_object('tarefas', count(distinct task_id))
  from public.jairo_desktop_events where created_at < v_cut group by 2, 3
  on conflict do nothing;
  delete from public.jairo_desktop_events where created_at < v_cut; get diagnostics n = row_count; r := r || jsonb_build_object('desktop_events', n);

  return r || jsonb_build_object('corte', v_cut);
end $$;
revoke all on function jair_os.rollup_and_prune_telemetry(int) from public, anon, authenticated;

create or replace function jair_os.free_tier_guard()
returns jsonb language plpgsql security definer set search_path = jair_os, public, pg_temp as $$
declare
  v_owner uuid := (select owner_id from jair_os.agent_registry where owner_id is not null limit 1);
  v_db_mb numeric := pg_database_size(current_database()) / 1048576.0;
  v_db_pct numeric := round(v_db_mb / 500 * 100, 1);
  v_fs_429 int; v_fs_leituras bigint;
begin
  -- leituras do Firestore feitas pela sincronização nas últimas 24 h (consulta vazia conta 1 leitura)
  select coalesce(sum(greatest(coalesce((counts->>'aulas')::int, 0), 1) + greatest(coalesce((counts->>'alunos')::int, 0), 1)
                    + greatest(coalesce((counts->>'despesas')::int, 0), 1)), 0)
    into v_fs_leituras from pg_sync_runs where ok and started_at > now() - interval '24 hours';
  select count(*) into v_fs_429 from pg_sync_runs where not ok and error like 'firestore_429%' and started_at > now() - interval '1 hour';

  if v_owner is not null then
    perform set_platform_alert(v_owner, 'free_tier_supabase_db', v_db_pct >= 80,
      case when v_db_pct >= 90 then 'critical' else 'warning' end,
      format('Banco do Supabase em %s%% do plano gratuito (%s MB de 500 MB). Acima de 500 MB o projeto fica somente leitura.', v_db_pct, round(v_db_mb)),
      jsonb_build_object('db_mb', round(v_db_mb), 'limite_mb', 500));
    perform set_platform_alert(v_owner, 'free_tier_firestore_quota', v_fs_429 >= 3, 'critical',
      'Cota diária gratuita do Firestore esgotada: o ProfGestor e o /aulas ficam fora até 05:00 (Brasília).',
      jsonb_build_object('falhas_429_ultima_hora', v_fs_429, 'leituras_sync_24h', v_fs_leituras));
    perform set_platform_alert(v_owner, 'free_tier_firestore_sync_reads', v_fs_leituras > 10000, 'warning',
      format('A sincronização ProfGestor leu %s documentos do Firestore em 24 h (meta: < 10 mil de 50 mil).', v_fs_leituras),
      jsonb_build_object('leituras_sync_24h', v_fs_leituras));
  end if;
  return jsonb_build_object('supabase_db_mb', round(v_db_mb), 'supabase_db_pct', v_db_pct,
                            'firestore_leituras_sync_24h', v_fs_leituras, 'firestore_429_1h', v_fs_429);
end $$;
revoke all on function jair_os.free_tier_guard() from public, anon, authenticated;

-- Agenda: substitui as três retenções longas por uma só (30 dias + resumo), e vigia as cotas de hora em hora.
do $$ begin
  perform cron.unschedule(jobname) from cron.job
   where jobname in ('jair-os-slo-retention-daily', 'jair-os-contract-test-retention-daily', 'jair-os-observability-retention-daily');
end $$;
select cron.schedule('jair-os-telemetry-rollup-retention-daily', '50 5 * * *', $$select jair_os.rollup_and_prune_telemetry(30)$$);
select cron.schedule('jair-os-free-tier-guard-hourly', '19 * * * *', $$select jair_os.free_tier_guard()$$);

-- net._http_response (respostas do pg_net) acumulava 60 MB de espaço morto sem nenhuma linha viva.
select cron.schedule('ops-net-http-response-vacuum-weekly', '29 4 * * 0', $$vacuum full net._http_response$$);

-- Executado uma vez na aplicação (07/12/2026): rollup_and_prune_telemetry(30) apagou 222.189 linhas
-- (resumidas em 1.226 linhas diárias) e VACUUM FULL nas tabelas afetadas: banco de 418 MB para 282 MB.
