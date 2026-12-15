-- Check-ins de aula no Telegram: lembrete único para aulas perguntadas e sem resposta (v4 2.1.0).
-- Já aplicada no projeto em 15/12/2026.
alter table jair_os.pg_checkins add column if not exists nudged_at timestamptz;
comment on column jair_os.pg_checkins.nudged_at is 'Quando o lembrete único de aula sem resposta foi enviado pelo Telegram.';
