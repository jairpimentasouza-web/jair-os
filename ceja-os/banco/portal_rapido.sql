-- CEJA OS — painel inicial, Recados e Ocorrências conferem a permissão uma vez por tela, e não mais a cada mensagem, recado ou ocorrência.
-- Só troca o miolo de três funções: quem vê, quem responde, os números e as permissões continuam iguais. Não apaga nem altera dados.
-- As regras por item continuam em sec.escola_ve_recado, sec.escola_pode_responder e sec.gestor_do_aluno; quem mudar uma delas muda aqui também (ceja-os/testes/portal.test.js compara).

create or replace function sec.escola_pendencias_portal() returns jsonb language sql stable security definer set search_path = '' as $$
  with eu as materialized (select sec.inst() as escola, auth.uid() as id, sec.gestor() as gestor, sec.turmas_supervisionadas() as turmas),
  alunos as materialized (select distinct m.aluno_id as id from public.matriculas m where m.status = 'ativa' and m.turma_id = any ((select e.turmas from eu e)::uuid[])),
  itens as materialized (   -- o que esta conta pode responder
    select 'recado'::text as tipo, r.id from public.recados r, eu e
     where r.escola_id = e.escola and (r.autor_id = e.id or (e.gestor and (r.alvo = 'escola' or (r.alvo = 'turma' and r.turma_id = any (e.turmas))
        or (r.alvo = 'aluno' and r.aluno_id in (select a.id from alunos a)))))
    union all
    select 'ocorrencia', o.id from public.ocorrencias o, eu e where o.escola_id = e.escola and (o.autor_id = e.id or o.aluno_id in (select a.id from alunos a))),
  ult as materialized (   -- última mensagem de cada conversa
    select distinct on (i.item_tipo, i.item_id, i.familia_id) i.item_tipo, i.item_id, i.autor_escola
      from public.familia_interacoes i where i.escola_id = (select e.escola from eu e) and i.tipo = 'resposta'
     order by i.item_tipo, i.item_id, i.familia_id, i.id desc)
  select jsonb_build_object(
    'ocorrencias_aguardando', (select count(*) from public.ocorrencias o where o.escola_id = (select e.escola from eu e) and o.status = 'aguardando' and o.aluno_id in (select a.id from alunos a)),
    'mensagens_sem_resposta', (select count(*) from ult u join itens x on x.tipo = u.item_tipo and x.id = u.item_id where u.autor_escola is null))
$$;

create or replace function sec.escola_recados() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_escola uuid := sec.inst(); v_eu uuid := auth.uid(); v_turmas uuid[] := sec.turmas_supervisionadas();
begin
  if v_escola is null then raise exception 'SEM_PERMISSAO: entre novamente'; end if;
  return coalesce((
    with lista as materialized (
      select r.* from public.recados r
       where r.escola_id = v_escola and (r.autor_id = v_eu or r.alvo = 'escola' or (r.alvo = 'turma' and r.turma_id = any (v_turmas))
          or (r.alvo = 'aluno' and r.aluno_id in (select m.aluno_id from public.matriculas m where m.status = 'ativa' and m.turma_id = any (v_turmas))))
       order by r.criado_em desc, r.id limit 200),
    unicos as materialized (select distinct on (l.alvo, l.turma_id, l.aluno_id) l.id, l.alvo, l.turma_id, l.aluno_id from lista l order by l.alvo, l.turma_id, l.aluno_id, l.id),
    destinos as materialized (   -- recados para o mesmo destino alcançam as mesmas famílias: conta uma vez por destino
      select u.alvo, u.turma_id, u.aluno_id, (select count(*) from sec.destinatarios_recado(q)) as familias from unicos u join public.recados q on q.id = u.id)
    select jsonb_agg(jsonb_build_object(
        'id', r.id, 'titulo', r.titulo, 'texto', r.texto, 'alvo', r.alvo, 'criado_em', r.criado_em, 'permite_resposta', r.permite_resposta,
        'autor', sec.rotulo_autor(r.autor_id), 'meu', r.autor_id = v_eu,
        'turma', (select t.codigo from public.turmas t where t.id = r.turma_id),
        'aluno', (select a.nome from public.alunos a where a.id = r.aluno_id),
        'familias', d.familias, 'cientes', n.cientes, 'respostas', n.respostas) order by r.criado_em desc, r.id)
      from lista r
      join destinos d on d.alvo = r.alvo and d.turma_id is not distinct from r.turma_id and d.aluno_id is not distinct from r.aluno_id
      cross join lateral (select count(*) filter (where i.tipo = 'ciente') as cientes, count(*) filter (where i.tipo = 'resposta' and i.autor_escola is null) as respostas
                            from public.familia_interacoes i where i.item_tipo = 'recado' and i.item_id = r.id) n), '[]');
end $$;

create or replace function sec.escola_ocorrencias(p_status text default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_escola uuid := sec.inst(); v_eu uuid := auth.uid(); v_turmas uuid[] := sec.turmas_supervisionadas();
begin
  if v_escola is null then raise exception 'SEM_PERMISSAO: entre novamente'; end if;
  return coalesce((
    with geridos as materialized (select distinct m.aluno_id as id from public.matriculas m where m.status = 'ativa' and m.turma_id = any (v_turmas))
    select jsonb_agg(jsonb_build_object(
        'id', o.id, 'tipo', o.tipo, 'data', o.data, 'titulo', o.titulo, 'descricao', o.descricao, 'providencias', o.providencias, 'status', o.status,
        'aluno', jsonb_build_object('id', a.id, 'nome', a.nome), 'turma', (select t.codigo from public.turmas t where t.id = o.turma_id),
        'disciplina', (select d.nome from public.turma_disciplinas td join public.disciplinas d on d.id = td.disciplina_id where td.id = o.td_id),
        'autor', sec.rotulo_autor(o.autor_id), 'meu', o.autor_id = v_eu, 'pode_revisar', g.id is not null,
        'revisado_por', sec.rotulo_autor(o.revisado_por), 'revisado_em', o.revisado_em, 'criado_em', o.criado_em,
        'familias', (select count(*) from sec.contas_do_aluno(o.aluno_id)),
        'cientes', n.cientes, 'respostas', n.respostas) order by (o.status = 'aguardando') desc, o.data desc, o.criado_em desc, o.id)
      from public.ocorrencias o
      join public.alunos a on a.id = o.aluno_id
      left join geridos g on g.id = o.aluno_id
      cross join lateral (select count(*) filter (where i.tipo = 'ciente') as cientes, count(*) filter (where i.tipo = 'resposta' and i.autor_escola is null) as respostas
                            from public.familia_interacoes i where i.item_tipo = 'ocorrencia' and i.item_id = o.id) n
     where o.escola_id = v_escola and (o.autor_id = v_eu or g.id is not null) and (p_status is null or o.status = p_status)), '[]');
end $$;
