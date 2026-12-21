-- Gabarito e resolução só saem depois da resposta.
-- App: ler questões listando colunas (select=* falha de propósito, pois `gabarito` não é legível);
--      responder  -> rpc militar.responder ; rever -> rpc militar.ver_correcao ;
--      encerrar simulado -> rpc militar.finalizar_tentativa.

-- 1) Questões: leitura por coluna. `gabarito` e `fingerprint` ficam de fora;
--    coluna nova nasce fechada até receber grant explícito.
revoke select on militar.questoes from anon, authenticated;
grant select (id, codigo, fonte_id, numero_original, concurso_id, disciplina_id, assunto_id, tipo,
              enunciado_md, alternativas, anulada, dificuldade, imagens, origem, status, gratuita,
              tags, busca, criado_em, atualizado_em)
  on militar.questoes to anon, authenticated;

-- 2) Resoluções: sem leitura direta (erros_comuns também entrega a letra certa)
drop policy resolucoes_leitura on militar.resolucoes;
revoke select on militar.resolucoes from anon, authenticated;

-- 3) Respostas e tentativas: gravação só pelas funções; aluno lê o próprio histórico
drop policy respostas_proprias on militar.respostas;
create policy respostas_leitura on militar.respostas for select to authenticated
  using (aluno_id = (select auth.uid()));
revoke insert, update, delete on militar.respostas from authenticated;
create unique index respostas_tentativa_questao_key on militar.respostas (tentativa_id, questao_id);

drop policy tentativas_proprias on militar.tentativas;
create policy tentativas_leitura on militar.tentativas for select to authenticated
  using (aluno_id = (select auth.uid()));
create policy tentativas_ins on militar.tentativas for insert to authenticated
  with check (aluno_id = (select auth.uid())
              and exists (select 1 from militar.simulados s where s.id = simulado_id)); -- herda RLS
revoke insert, update, delete on militar.tentativas from authenticated;
grant insert (aluno_id, simulado_id) on militar.tentativas to authenticated;

-- 4) `correta` fica nula enquanto o simulado está aberto (senão entregaria a resposta)
create or replace function militar.corrigir_resposta()
returns trigger language plpgsql security definer set search_path = '' as $$
declare g text; anul boolean;
begin
  if new.tentativa_id is not null and exists (
       select 1 from militar.tentativas t where t.id = new.tentativa_id and t.finalizada_em is null) then
    new.correta := null;
    return new;
  end if;
  select q.gabarito, q.anulada into g, anul from militar.questoes q where q.id = new.questao_id;
  new.correta := case when anul then true
                      when g is null then null
                      else upper(trim(new.resposta)) = upper(trim(g)) end;
  return new;
end $$;

-- 5) Monta a correção. Interna: quem chama já verificou o acesso.
create function militar.montar_correcao(p_questao_id uuid, p_resposta text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'questao_id', q.id,
    'resposta', p_resposta,
    'correta', case when q.anulada then true when q.gabarito is null then null
                    else upper(trim(p_resposta)) = upper(trim(q.gabarito)) end,
    'anulada', q.anulada,
    'gabarito', q.gabarito,
    'resolucao', (select jsonb_build_object('conteudo_md', r.conteudo_md, 'resumo', r.resumo,
                         'conceitos', r.conceitos, 'erros_comuns', r.erros_comuns, 'video_url', r.video_url)
                  from militar.resolucoes r
                  where r.questao_id = q.id and r.revisao = 'aprovada'
                  order by r.versao desc limit 1))
  from militar.questoes q where q.id = p_questao_id;
$$;

-- 6) Responder. Avulsa: devolve a correção na hora (visitante responde as gratuitas sem gravar).
--    Em simulado: grava ou troca a resposta e não revela nada até finalizar.
create function militar.responder(p_questao_id uuid, p_resposta text,
                                  p_tempo_seg int default null, p_tentativa_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  resp text := upper(trim(coalesce(p_resposta, '')));
  q record;
  sim uuid;
begin
  select x.tipo, x.alternativas into q from militar.questoes x
   where x.id = p_questao_id and x.status = 'publicada'
     and (x.gratuita or militar.assinante_ativo());
  if not found then
    raise exception 'questão indisponível' using errcode = 'P0002';
  end if;
  if resp = '' or length(resp) > 10000
     or (q.tipo = 'multipla_escolha' and not exists (
           select 1 from jsonb_array_elements(q.alternativas) a where upper(a->>'letra') = resp)) then
    raise exception 'resposta inválida' using errcode = '22023';
  end if;
  if q.tipo = 'discursiva' then resp := trim(p_resposta); end if;

  if p_tentativa_id is not null then
    select t.simulado_id into sim from militar.tentativas t
     where t.id = p_tentativa_id and t.aluno_id = uid and t.finalizada_em is null
     for share;
    if not found or not exists (select 1 from militar.simulado_questoes sq
                                 where sq.simulado_id = sim and sq.questao_id = p_questao_id) then
      raise exception 'tentativa inválida ou encerrada' using errcode = '22023';
    end if;
    insert into militar.respostas (aluno_id, questao_id, tentativa_id, resposta, tempo_seg)
    values (uid, p_questao_id, p_tentativa_id, resp, p_tempo_seg)
    on conflict (tentativa_id, questao_id)
      do update set resposta = excluded.resposta, tempo_seg = excluded.tempo_seg, respondida_em = now();
    return jsonb_build_object('questao_id', p_questao_id, 'resposta', resp, 'salva', true);
  end if;

  if uid is not null then
    insert into militar.alunos (id) values (uid) on conflict (id) do nothing;
    insert into militar.respostas (aluno_id, questao_id, resposta, tempo_seg)
    values (uid, p_questao_id, resp, p_tempo_seg);
  end if;
  return militar.montar_correcao(p_questao_id, resp) || jsonb_build_object('salva', uid is not null);
end $$;

-- 7) Rever a correção de questão já respondida (avulsa ou de simulado encerrado). Nulo se não respondeu.
create function militar.ver_correcao(p_questao_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select militar.montar_correcao(r.questao_id, r.resposta)
  from militar.respostas r
  join militar.questoes q on q.id = r.questao_id
  left join militar.tentativas t on t.id = r.tentativa_id
  where r.questao_id = p_questao_id and r.aluno_id = (select auth.uid())
    and (r.tentativa_id is null or t.finalizada_em is not null)
    and q.status = 'publicada' and (q.gratuita or militar.assinante_ativo())
  order by r.respondida_em desc limit 1;
$$;

-- 8) Encerrar simulado: corrige tudo e grava a nota
create function militar.finalizar_tentativa(p_tentativa_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t militar.tentativas; a int; n int;
begin
  select * into t from militar.tentativas x
   where x.id = p_tentativa_id and x.aluno_id = (select auth.uid()) for update;
  if not found then
    raise exception 'tentativa não encontrada' using errcode = 'P0002';
  end if;
  if t.finalizada_em is null then
    update militar.tentativas set finalizada_em = now() where id = t.id;
    update militar.respostas set resposta = resposta where tentativa_id = t.id; -- dispara a correção
    select count(*) filter (where correta) into a from militar.respostas where tentativa_id = t.id;
    select count(*) into n from militar.simulado_questoes where simulado_id = t.simulado_id;
    update militar.tentativas set acertos = a, total = n where id = t.id returning * into t;
  end if;
  return jsonb_build_object('tentativa_id', t.id, 'acertos', t.acertos, 'total', t.total,
                            'finalizada_em', t.finalizada_em);
end $$;

revoke execute on function militar.montar_correcao(uuid, text),
  militar.responder(uuid, text, int, uuid), militar.ver_correcao(uuid),
  militar.finalizar_tentativa(uuid) from public, anon, authenticated;
grant execute on function militar.responder(uuid, text, int, uuid) to anon, authenticated;
grant execute on function militar.ver_correcao(uuid), militar.finalizar_tentativa(uuid) to authenticated;
