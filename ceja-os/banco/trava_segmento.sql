-- CEJA OS — turma com médias em período encerrado ou homologado não troca de segmento (o segmento escolhe a regra de avaliação).
-- Não apaga nem altera dados. Depende das migrações anteriores.
create function sec.turma_tem_periodo_fechado(p_turma uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.medias m join public.turma_disciplinas td on td.id = m.td_id join public.periodos p on p.id = m.periodo_id
                  where td.turma_id = p_turma and p.status <> 'aberto')
$$;
create function sec.travar_segmento() returns trigger language plpgsql set search_path = '' as $$
begin
  if sec.sessao_usuario() and new.segmento is distinct from old.segmento and sec.turma_tem_periodo_fechado(old.id) then
    raise exception 'PERIODO_ENCERRADO: a turma tem médias em período encerrado e não pode trocar de segmento' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger turmas_trava_segmento before update on public.turmas for each row execute function sec.travar_segmento();
revoke all on function sec.turma_tem_periodo_fechado(uuid), sec.travar_segmento() from public, anon;
grant execute on function sec.turma_tem_periodo_fechado(uuid) to authenticated;
