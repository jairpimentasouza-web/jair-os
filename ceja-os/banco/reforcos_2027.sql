-- CEJA OS — reforços antes do ano letivo: segundo fator, respostas das famílias, retificações, regras de avaliação, pedidos de prova e limites de uso.
-- Não apaga nem altera dados. Depende das migrações anteriores.

-- 1) Quem é da direção ou da coordenação só é reconhecido depois do código do celular, em qualquer função.
create or replace function sec.inst() returns uuid language sql stable security definer set search_path = '' as $$
  select p.escola_id from public.perfis p join public.escolas e on e.id = p.escola_id
   where p.id = auth.uid() and p.ativo and not p.deve_trocar_senha and e.status = 'ativa'
     and (sec.aal2() or not p.papeis && array['diretor', 'coordenador']) and sec.sessao_valida()
$$;
create or replace function sec.tem_papel(p_papel text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfis pf join public.escolas e on e.id = pf.escola_id
     where pf.id = auth.uid() and pf.ativo and not pf.deve_trocar_senha and e.status = 'ativa'
       and p_papel = any (pf.papeis) and (sec.aal2() or not pf.papeis && array['diretor', 'coordenador'])
  ) and sec.sessao_valida()
$$;
alter policy modelos_all on public.aula_modelos using (professor_id = (select auth.uid()) and escola_id = (select sec.inst()));

-- 2) Respostas das famílias: só quem escreveu o item e a gestão (a mesma regra de quem pode responder).
create or replace function sec.escola_conversas(p_tipo text, p_item uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(sec.escola_pode_responder(p_tipo, p_item), false) then raise exception 'SEM_PERMISSAO: item fora do seu acesso'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'familia_id', fc.user_id, 'nome', fc.nome, 'tipo', fc.tipo,
      'estudantes', (select coalesce(jsonb_agg(distinct a.nome), '[]') from public.alunos a
                      where a.id = fc.aluno_id or a.id in (select v.aluno_id from public.familia_vinculos v where v.responsavel_id = fc.user_id)),
      'conversa', sec.conversa(p_tipo, p_item, fc.user_id)) order by fc.nome)
    from public.familia_contas fc where fc.user_id in (select i.familia_id from public.familia_interacoes i where i.item_tipo = p_tipo and i.item_id = p_item)), '[]');
end $$;

-- 3) Retificações: o pedido só entra pela função, que confere tudo; quem decide vê o caso completo.
drop policy retif_ins on public.retificacoes;
revoke insert on public.retificacoes from authenticated;

create function sec.retificacao_solicitar(p jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_escola uuid := sec.inst(); v_tipo text := p ->> 'tipo'; a public.avaliacoes; au public.aulas; v_td uuid; v_per uuid; v_ant jsonb; v_dados jsonb;
  v_regra public.regras_avaliacao; v_txt text; v_id uuid; v_mat uuid := nullif(p ->> 'matricula_id', '')::uuid; v_alvo uuid;
begin
  if v_escola is null then raise exception 'SEM_PERMISSAO: entre novamente'; end if;
  if coalesce(length(trim(p ->> 'justificativa')), 0) not between 10 and 1000 then raise exception 'MOTIVO_OBRIGATORIO: descreva o motivo da correção (de 10 a 1.000 caracteres)'; end if;
  if v_tipo = 'nota' then
    select * into a from public.avaliacoes where id = (p ->> 'avaliacao_id')::uuid and escola_id = v_escola;
    if a.id is null or not a.td_id = any (sec.tds_visiveis()) then raise exception 'NAO_ENCONTRADO: avaliação'; end if;
    v_td := a.td_id; v_per := a.periodo_id; v_alvo := a.id;
    if coalesce(p ->> 'situacao', '') not in ('lancada', 'falta', 'dispensado', 'remover') then raise exception 'DADOS_INVALIDOS: situação inválida'; end if;
    if p ->> 'situacao' = 'dispensado' and not sec.supervisiona_td(v_td) then raise exception 'SEM_PERMISSAO: dispensa só pode ser solicitada pela coordenação/direção'; end if;
    if p ->> 'situacao' = 'lancada' then
      v_regra := sec.regra_vigente(v_td, (select inicio from public.periodos where id = v_per));
      v_txt := trim(replace(coalesce(p ->> 'valor', ''), ',', '.'));
      if v_txt !~ '^\d{1,2}(\.\d+)?$' or v_txt::numeric > a.nota_maxima
         or length(coalesce(split_part(v_txt, '.', 2), '')) > coalesce((v_regra.definicao ->> 'casas_decimais_lancamento')::int, 2) then
        raise exception 'NOTA_INVALIDA: informe uma nota entre 0 e %', a.nota_maxima;
      end if;
    end if;
    select to_jsonb(n) into v_ant from public.notas n where n.avaliacao_id = a.id and n.matricula_id = v_mat;
    v_dados := jsonb_build_object('avaliacao_id', a.id, 'matricula_id', v_mat, 'situacao', p ->> 'situacao',
                                  'valor', case when p ->> 'situacao' = 'lancada' then v_txt::numeric end);
  elsif v_tipo = 'frequencia' then
    select * into au from public.aulas where id = (p ->> 'aula_id')::uuid and escola_id = v_escola;
    if au.id is null or not au.td_id = any (sec.tds_visiveis()) then raise exception 'NAO_ENCONTRADO: aula'; end if;
    v_td := au.td_id; v_per := au.periodo_id; v_alvo := au.id;
    if coalesce(p ->> 'status', '') not in ('P', 'F', 'A', 'J') then raise exception 'DADOS_INVALIDOS: situação inválida'; end if;
    if p ->> 'status' = 'J' and coalesce(trim(p ->> 'justificativa_falta'), '') = '' then raise exception 'JUSTIFICATIVA_OBRIGATORIA: falta justificada exige justificativa'; end if;
    select to_jsonb(f) into v_ant from public.frequencias f where f.aula_id = au.id and f.matricula_id = v_mat;
    v_dados := jsonb_build_object('aula_id', au.id, 'matricula_id', v_mat, 'status', p ->> 'status', 'justificativa', left(p ->> 'justificativa_falta', 500));
  else
    raise exception 'DADOS_INVALIDOS: tipo inválido';
  end if;
  if not exists (select 1 from public.matriculas m join public.turma_disciplinas td on td.turma_id = m.turma_id where m.id = v_mat and td.id = v_td) then
    raise exception 'VINCULO_INVALIDO: estudante não pertence a esta turma';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_alvo::text || v_mat::text, 0));
  if exists (select 1 from public.retificacoes r where r.td_id = v_td and r.status = 'pendente' and r.tipo = v_tipo
              and r.dados ->> 'matricula_id' = v_mat::text and coalesce(r.dados ->> 'avaliacao_id', r.dados ->> 'aula_id') = v_alvo::text) then
    raise exception 'JA_PENDENTE: já existe um pedido aguardando decisão para este lançamento';
  end if;
  insert into public.retificacoes (escola_id, tipo, td_id, periodo_id, dados, anterior, justificativa, solicitado_por)
  values (v_escola, v_tipo, v_td, v_per, v_dados, v_ant, trim(p ->> 'justificativa'), auth.uid()) returning id into v_id;
  return v_id;
end $$;
create or replace function public.retificacao_solicitar(p jsonb) returns uuid language sql set search_path = '' as $$ select sec.retificacao_solicitar(p) $$;

create or replace function sec.retificacao_decidir(p_id uuid, p_aprovar boolean, p_parecer text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.retificacoes; v_mat uuid; v_td uuid; v_per uuid; v_atual jsonb; v_campos text[];
begin
  select * into r from public.retificacoes where id = p_id and escola_id = sec.inst() for update;
  if r.id is null or r.status <> 'pendente' then raise exception 'ESTADO_INVALIDO: retificação inexistente ou já decidida'; end if;
  if not sec.supervisiona_td(r.td_id) then raise exception 'SEM_PERMISSAO: fora do seu escopo de supervisão'; end if;
  if r.solicitado_por = auth.uid() then raise exception 'SEM_PERMISSAO: quem solicita não pode decidir a própria retificação'; end if;
  if p_aprovar is null then raise exception 'DADOS_INVALIDOS: informe a decisão'; end if;
  if coalesce(length(trim(p_parecer)), 0) not between 5 and 1000 then raise exception 'PARECER_OBRIGATORIO: registre o parecer da decisão'; end if;
  v_mat := (r.dados ->> 'matricula_id')::uuid;
  -- disciplina e período vêm do lançamento de verdade, nunca do pedido
  if r.tipo = 'nota' then
    select a.td_id, a.periodo_id into v_td, v_per from public.avaliacoes a where a.id = (r.dados ->> 'avaliacao_id')::uuid and a.escola_id = r.escola_id;
    select to_jsonb(n) into v_atual from public.notas n where n.avaliacao_id = (r.dados ->> 'avaliacao_id')::uuid and n.matricula_id = v_mat for update;
    v_campos := array['valor', 'situacao'];
  else
    select a.td_id, a.periodo_id into v_td, v_per from public.aulas a where a.id = (r.dados ->> 'aula_id')::uuid and a.escola_id = r.escola_id;
    select to_jsonb(f) into v_atual from public.frequencias f where f.aula_id = (r.dados ->> 'aula_id')::uuid and f.matricula_id = v_mat for update;
    v_campos := array['status', 'justificativa'];
  end if;
  if (select status from public.periodos where id = coalesce(v_per, r.periodo_id)) = 'homologado' and not sec.tem_papel('diretor') then
    raise exception 'SEM_PERMISSAO: período homologado — retificação exige a direção';
  end if;
  if p_aprovar then
    if v_td is distinct from r.td_id or v_per is distinct from r.periodo_id
       or not exists (select 1 from public.matriculas m join public.turma_disciplinas td on td.turma_id = m.turma_id where m.id = v_mat and td.id = v_td) then
      raise exception 'VINCULO_INVALIDO: o pedido não confere com o lançamento; rejeite e peça um novo';
    end if;
    if exists (select 1 from unnest(v_campos) c where v_atual -> c is distinct from r.anterior -> c) then
      raise exception 'PEDIDO_DESATUALIZADO: o lançamento mudou depois do pedido; rejeite e peça um novo';
    end if;
    if r.tipo = 'nota' then
      if r.dados ->> 'situacao' = 'remover' then
        delete from public.notas where avaliacao_id = (r.dados ->> 'avaliacao_id')::uuid and matricula_id = v_mat;
      else
        insert into public.notas (escola_id, td_id, avaliacao_id, matricula_id, valor, situacao, lancado_por)
        values (r.escola_id, v_td, (r.dados ->> 'avaliacao_id')::uuid, v_mat, (r.dados ->> 'valor')::numeric, r.dados ->> 'situacao', auth.uid())
        on conflict (avaliacao_id, matricula_id) do update set valor = excluded.valor, situacao = excluded.situacao, lancado_por = auth.uid();
      end if;
    else
      insert into public.frequencias (escola_id, td_id, aula_id, matricula_id, status, justificativa, registrado_por)
      values (r.escola_id, v_td, (r.dados ->> 'aula_id')::uuid, v_mat, r.dados ->> 'status', nullif(r.dados ->> 'justificativa', ''), auth.uid())
      on conflict (aula_id, matricula_id) do update set status = excluded.status, justificativa = excluded.justificativa, registrado_por = auth.uid();
    end if;
  end if;
  update public.retificacoes set status = case when p_aprovar then 'aplicada' else 'rejeitada' end,
         decidido_por = auth.uid(), decidido_em = now(), parecer = trim(p_parecer) where id = r.id;
end $$;

-- Lista para a tela, com as permissões de quem consulta: estudante, avaliação ou aula, período e o valor que está valendo agora.
create function public.retificacoes_lista() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(x.j order by x.pendente desc, x.em desc), '[]') from (
    select r.status = 'pendente' as pendente, r.solicitado_em as em, jsonb_build_object(
      'id', r.id, 'tipo', r.tipo, 'td_id', r.td_id, 'dados', r.dados, 'anterior', r.anterior, 'justificativa', r.justificativa, 'status', r.status,
      'solicitado_por', r.solicitado_por, 'solicitado_em', r.solicitado_em, 'parecer', r.parecer,
      'estudante', (select a.nome from public.matriculas m join public.alunos a on a.id = m.aluno_id where m.id = (r.dados ->> 'matricula_id')::uuid),
      'numero', (select m.numero from public.matriculas m where m.id = (r.dados ->> 'matricula_id')::uuid),
      'periodo', (select jsonb_build_object('nome', p.nome, 'ano', p.ano, 'status', p.status) from public.periodos p where p.id = r.periodo_id),
      'avaliacao', (select v.nome from public.avaliacoes v where v.id = (r.dados ->> 'avaliacao_id')::uuid),
      'aula', (select jsonb_build_object('data', u.data, 'hora', u.hora) from public.aulas u where u.id = (r.dados ->> 'aula_id')::uuid),
      'atual', case when r.tipo = 'nota'
        then (select jsonb_build_object('valor', n.valor, 'situacao', n.situacao) from public.notas n where n.avaliacao_id = (r.dados ->> 'avaliacao_id')::uuid and n.matricula_id = (r.dados ->> 'matricula_id')::uuid)
        else (select jsonb_build_object('status', f.status, 'justificativa', f.justificativa) from public.frequencias f where f.aula_id = (r.dados ->> 'aula_id')::uuid and f.matricula_id = (r.dados ->> 'matricula_id')::uuid) end) as j
    from (select * from public.retificacoes order by (status = 'pendente') desc, solicitado_em desc limit 300) r) x
$$;

-- 4) Regra de avaliação: conferida de novo na aprovação, nunca alcança período encerrado, e cada média mudada fica na auditoria.
-- (as mensagens de erro quebravam em vez de explicar o problema)
create or replace function sec.validar_regra(d jsonb) returns text[] language plpgsql immutable set search_path = '' as $$
declare e text[] := '{}'; c jsonb; v_cods text[] := '{}';
begin
  if jsonb_typeof(d) is distinct from 'object' then return array['definição inválida']; end if;
  if not coalesce((d ->> 'nota_maxima')::numeric between 0.01 and 10, false) then e := array_append(e, 'nota_maxima deve estar entre 0 e 10'); end if;
  if coalesce((d ->> 'casas_decimais_lancamento')::int, -1) not between 0 and 2 then e := array_append(e, 'casas_decimais_lancamento deve ser 0, 1 ou 2'); end if;
  if jsonb_typeof(d -> 'componentes') is distinct from 'array' or jsonb_array_length(d -> 'componentes') = 0 then
    e := array_append(e, 'a regra precisa de ao menos um componente');
  else
    for c in select * from jsonb_array_elements(d -> 'componentes') loop
      if coalesce(c ->> 'codigo', '') !~ '^[A-Z_]{2,30}$' then e := e || format('código inválido: %s', c ->> 'codigo'); end if;
      if c ->> 'codigo' = any (v_cods) then e := e || format('componente duplicado: %s', c ->> 'codigo'); end if;
      v_cods := v_cods || (c ->> 'codigo');
      if not coalesce((c ->> 'peso')::numeric > 0, false) then e := e || format('peso inválido em %s', c ->> 'codigo'); end if;
      if coalesce(c ->> 'composicao', '') not in ('media_aritmetica', 'unica', 'soma_pontos') then e := e || format('composição inválida em %s', c ->> 'codigo'); end if;
    end loop;
  end if;
  if coalesce(d -> 'arredondamento' ->> 'modo', '') not in ('meio_para_cima', 'truncar', 'multiplo_meio_para_cima') then
    e := array_append(e, 'modo de arredondamento inválido');
  elsif d -> 'arredondamento' ->> 'modo' <> 'multiplo_meio_para_cima' and coalesce((d -> 'arredondamento' ->> 'casas')::int, -1) not between 0 and 2 then
    e := array_append(e, 'arredondamento: casas deve ser 0, 1 ou 2');
  elsif d -> 'arredondamento' ->> 'modo' = 'multiplo_meio_para_cima' and not coalesce((d -> 'arredondamento' ->> 'multiplo')::numeric between 0.01 and 1, false) then
    e := array_append(e, 'arredondamento: múltiplo inválido');
  end if;
  if coalesce(d -> 'recuperacao' ->> 'modo', '') not in ('nenhuma', 'substitui_se_maior') then e := array_append(e, 'modo de recuperação inválido'); end if;
  return e;
end
$$;
create or replace function sec.regra_aprovar(p_regra uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r public.regras_avaliacao; x record; v_err text[]; v_per text; v_antes jsonb; v_mud jsonb;
begin
  if not sec.tem_papel('diretor') then raise exception 'SEM_PERMISSAO: aprovação de regra de avaliação exige a direção'; end if;
  select * into r from public.regras_avaliacao where id = p_regra and escola_id = sec.inst() for update;
  if r.id is null or r.status <> 'rascunho' then raise exception 'ESTADO_INVALIDO: somente rascunhos podem ser aprovados'; end if;
  v_err := sec.validar_regra(r.definicao);
  if cardinality(v_err) > 0 then raise exception 'REGRA_INVALIDA: %', array_to_string(v_err, '; '); end if;
  perform 1 from public.periodos where escola_id = r.escola_id for share;  -- ninguém encerra período no meio da aprovação
  select string_agg(distinct p.nome || ' de ' || p.ano, ', ') into v_per
    from public.periodos p where p.escola_id = r.escola_id and p.status <> 'aberto' and p.inicio >= r.vigencia_inicio
     and exists (select 1 from public.medias m join public.turma_disciplinas td on td.id = m.td_id join public.turmas t on t.id = td.turma_id
                  where m.periodo_id = p.id and (r.segmento is null or r.segmento = t.segmento)
                    and not (r.segmento is null and exists (select 1 from public.regras_avaliacao e where e.escola_id = r.escola_id and e.status = 'aprovada'
                      and e.segmento = t.segmento and e.vigencia_inicio <= p.inicio and (e.vigencia_fim is null or e.vigencia_fim >= p.inicio))));
  if v_per is not null then
    raise exception 'REGRA_RETROATIVA: a data de início alcança período já encerrado (%). Proponha a regra com início em um período ainda aberto', v_per;
  end if;
  update public.regras_avaliacao set vigencia_fim = r.vigencia_inicio - 1
   where escola_id = r.escola_id and status = 'aprovada' and segmento is not distinct from r.segmento
     and vigencia_inicio < r.vigencia_inicio and (vigencia_fim is null or vigencia_fim >= r.vigencia_inicio);
  update public.regras_avaliacao set status = 'aprovada', aprovado_por = auth.uid(), aprovado_em = now() where id = r.id;
  for x in select distinct a.td_id, a.periodo_id from public.avaliacoes a join public.periodos p on p.id = a.periodo_id
            where p.escola_id = r.escola_id and p.status = 'aberto' and p.inicio >= r.vigencia_inicio loop
    select jsonb_object_agg(m.matricula_id, m.media) into v_antes from public.medias m where m.td_id = x.td_id and m.periodo_id = x.periodo_id;
    perform sec.recalcular_medias(x.td_id, x.periodo_id);
    select jsonb_agg(jsonb_build_object('matricula_id', m.matricula_id, 'antes', v_antes -> m.matricula_id::text, 'depois', m.media)) into v_mud
      from public.medias m where m.td_id = x.td_id and m.periodo_id = x.periodo_id
       and (v_antes ->> m.matricula_id::text)::numeric is distinct from m.media;
    if v_mud is not null then
      insert into public.auditoria (escola_id, usuario_id, acao, tabela, registro_id, td_id, depois)
      values (r.escola_id, auth.uid(), 'medias_recalculadas', 'medias', r.id, x.td_id, jsonb_build_object('regra_id', r.id, 'periodo_id', x.periodo_id, 'medias', v_mud));
    end if;
  end loop;
end $$;

-- 5) Pedido de prova: faltava poder regravar o tipo ao mudar prazo ou encerrar. Quem pode continua sendo só a gestão.
grant update (categoria) on public.prova_pedidos to authenticated;

-- 6) Limites: documentos emitidos só da lista, só do que a pessoa vê; respostas das famílias com teto diário.
create index auditoria_documentos_idx on public.auditoria (usuario_id, criado_em) where acao = 'documento_emitido';
create index familia_interacoes_dia_idx on public.familia_interacoes (familia_id, criado_em) where tipo = 'resposta' and autor_escola is null;

create function sec.registrar_documento(p_tipo text, p_referencia uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_escola uuid := sec.inst(); v_ok boolean;
begin
  if v_escola is null then raise exception 'SEM_PERMISSAO: entre novamente'; end if;
  v_ok := case
    when p_tipo in ('relatorio_notas', 'relatorio_frequencia', 'relatorio_diario') then p_referencia = any (sec.tds_visiveis())
    when p_tipo = 'backup_baixado' then sec.tem_papel('diretor') and exists (select 1 from public.backup_execucoes b where b.id = p_referencia and b.escola_id = v_escola)
    when p_tipo = 'backup_manual' then sec.tem_papel('diretor') and p_referencia is null
    else false end;
  if not coalesce(v_ok, false) then raise exception 'SEM_PERMISSAO: documento fora do seu acesso'; end if;
  perform pg_advisory_xact_lock(hashtextextended('documento' || auth.uid()::text, 0));
  if (select count(*) from public.auditoria where usuario_id = auth.uid() and acao = 'documento_emitido' and criado_em > now() - interval '1 day') >= 300 then
    raise exception 'LIMITE_DIARIO: muitos documentos emitidos em 24 horas';
  end if;
  perform sec.registrar_evento('documento_emitido', p_tipo, p_referencia, jsonb_build_object('tipo', p_tipo));
end $$;
create or replace function public.registrar_documento(p_tipo text, p_referencia uuid) returns void language sql set search_path = '' as $$ select sec.registrar_documento(p_tipo, p_referencia) $$;

create or replace function sec.familia_responder(p_tipo text, p_item uuid, p_texto text) returns void language plpgsql security definer set search_path = '' as $$
declare f public.familia_contas := sec.familia();
begin
  if f.user_id is null or not sec.familia_ve_item(p_tipo, p_item) then raise exception 'SEM_PERMISSAO: item fora do seu acesso'; end if;
  if p_tipo = 'recado' and not (select permite_resposta from public.recados where id = p_item) then
    raise exception 'SEM_RESPOSTA: este recado não aceita respostas';
  end if;
  if length(trim(coalesce(p_texto, ''))) not between 1 and 2000 then raise exception 'DADOS_INVALIDOS: escreva a mensagem (até 2.000 caracteres)'; end if;
  perform pg_advisory_xact_lock(hashtextextended('resposta' || f.user_id::text, 0));
  if (select count(*) from public.familia_interacoes i where i.familia_id = f.user_id and i.tipo = 'resposta' and i.autor_escola is null and i.criado_em > now() - interval '1 day') >= 30 then
    raise exception 'LIMITE_DIARIO: você já enviou 30 mensagens em 24 horas. Se for urgente, ligue para a escola';
  end if;
  insert into public.familia_interacoes (escola_id, item_tipo, item_id, familia_id, tipo, texto)
  values (f.escola_id, p_tipo, p_item, f.user_id, 'resposta', trim(p_texto));
  -- responder também conta como ciente
  insert into public.familia_interacoes (escola_id, item_tipo, item_id, familia_id, tipo)
  values (f.escola_id, p_tipo, p_item, f.user_id, 'ciente')
  on conflict (item_tipo, item_id, familia_id) where tipo = 'ciente' do nothing;
end $$;

revoke all on function sec.retificacao_solicitar(jsonb), public.retificacoes_lista(), sec.registrar_documento(text, uuid) from public, anon;
grant execute on function sec.retificacao_solicitar(jsonb), public.retificacoes_lista(), sec.registrar_documento(text, uuid) to authenticated;
