-- CEJA OS — avaliação de período encerrado ou homologado não muda: a mesma trava das notas, aulas e frequências passa a valer para avaliações.
-- Não apaga nem altera dados. Depende das migrações anteriores.
create or replace function sec.travar_periodo() returns trigger
language plpgsql set search_path = '' as $$
declare v_periodo uuid; v_status text; r record;
begin
  if not sec.sessao_usuario() then return coalesce(new, old); end if;
  r := coalesce(new, old);
  if tg_table_name in ('aulas', 'avaliacoes') then v_periodo := r.periodo_id;
  elsif tg_table_name = 'frequencias' then v_periodo := sec.periodo_de_aula(r.aula_id);
  else v_periodo := (select i.periodo_id from sec.avaliacao_info(r.avaliacao_id) i);
  end if;
  v_status := sec.periodo_status(v_periodo);
  if v_status is distinct from 'aberto' then
    raise exception 'PERIODO_ENCERRADO: o período está % e não aceita alterações sem retificação autorizada', v_status using errcode = 'P0001';
  end if;
  if tg_table_name in ('aulas', 'avaliacoes') and tg_op = 'UPDATE' then
    if sec.periodo_status(old.periodo_id) is distinct from 'aberto' then
      raise exception 'PERIODO_ENCERRADO: o registro é de um período encerrado' using errcode = 'P0001';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger aval_trava before insert or update or delete on public.avaliacoes for each row execute function sec.travar_periodo();
