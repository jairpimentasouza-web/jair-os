-- Regra do Jair OS: nada de WhatsApp automático para responsáveis. As 8 regras (audience=guardian:
-- confirmação 24 h, lembrete 2 h, cancelamento, cobrança -3d/hoje/+3d, pagamento recebido, relatório
-- mensal) estavam ligadas, mas nunca enviaram (fila vazia, sem conexão de WhatsApp). Desligadas e crons pausados.
-- Para reativar uma regra: update public.profgestor_automation_rules set enabled = true where event_key = '...';
update public.profgestor_automation_rules
   set enabled = false, updated_at = now(),
       settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('desligado_em', now(), 'motivo', 'sem envio automatico a responsaveis (decisao do Jair, 07/12/2026)')
 where channel = 'whatsapp' and enabled;
select cron.alter_job(jobid, active := false) from cron.job where jobname in ('profgestor-message-scheduler', 'profgestor-whatsapp-dispatch');
