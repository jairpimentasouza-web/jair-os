-- Painel de revisão: 'salvar' também ajusta a dificuldade (o check 1 a 5 da tabela continua valendo).
create or replace function militar.revisar(p_questao_id uuid, p_acao text, p_dados jsonb default '{}')
returns void language plpgsql volatile security definer set search_path = '' as $$
declare q militar.questoes; res uuid; novo text;
begin
  if not militar.eh_equipe() then raise exception 'acesso restrito' using errcode = '42501'; end if;
  select * into q from militar.questoes x where x.id = p_questao_id for update;
  if not found then raise exception 'questão não encontrada' using errcode = 'P0002'; end if;
  select r.id into res from militar.resolucoes r where r.questao_id = q.id order by r.versao desc limit 1;

  if p_acao = 'publicar' then
    if res is null then raise exception 'questão sem resolução' using errcode = '22023'; end if;
    update militar.resolucoes set revisao = 'aprovada', revisado_em = now() where id = res;
    update militar.questoes set status = 'publicada' where id = q.id;
  elsif p_acao = 'devolver' then
    update militar.questoes set status = 'revisao', gratuita = false where id = q.id;
  elsif p_acao = 'arquivar' then
    update militar.questoes set status = 'arquivada', gratuita = false where id = q.id;
  elsif p_acao = 'gratuita' then
    update militar.questoes set gratuita = coalesce((p_dados->>'gratuita')::boolean, false) where id = q.id;
  elsif p_acao = 'salvar' then
    novo := upper(trim(p_dados->>'gabarito'));
    if coalesce(trim(p_dados->>'enunciado_md'), '') = '' or coalesce(trim(p_dados->>'conteudo_md'), '') = ''
       or jsonb_typeof(p_dados->'alternativas') is distinct from 'array'
       or (select array_agg(a->>'letra' order by a->>'letra') from jsonb_array_elements(p_dados->'alternativas') a)
          is distinct from
          (select array_agg(a->>'letra' order by a->>'letra') from jsonb_array_elements(q.alternativas) a)
       or exists (select 1 from jsonb_array_elements(p_dados->'alternativas') a where coalesce(trim(a->>'texto_md'), '') = '')
       or not exists (select 1 from jsonb_array_elements(q.alternativas) a where a->>'letra' = novo) then
      raise exception 'preencha enunciado, alternativas, gabarito e resolução' using errcode = '22023';
    end if;
    update militar.questoes set enunciado_md = trim(p_dados->>'enunciado_md'), gabarito = novo,
      dificuldade = coalesce((p_dados->>'dificuldade')::smallint, dificuldade),
      alternativas = (select jsonb_agg(jsonb_build_object('letra', a->>'letra', 'texto_md', trim(a->>'texto_md')) order by a->>'letra')
                      from jsonb_array_elements(p_dados->'alternativas') a)
     where id = q.id;
    update militar.resolucoes set conteudo_md = trim(p_dados->>'conteudo_md'), resumo = nullif(trim(p_dados->>'resumo'), '')
     where id = res;
    if novo is distinct from q.gabarito then  -- gabarito mudou: recorrige o que já foi respondido
      update militar.respostas set resposta = resposta where questao_id = q.id;
      update militar.tentativas t set acertos = (select count(*) from militar.respostas r where r.tentativa_id = t.id and r.correta)
       where t.finalizada_em is not null
         and exists (select 1 from militar.respostas r where r.tentativa_id = t.id and r.questao_id = q.id);
    end if;
  else
    raise exception 'ação desconhecida' using errcode = '22023';
  end if;
end $$;
