-- CEJA OS — importa a grade do ano numa planilha só: turmas, disciplinas, professor de cada disciplina e horários.
-- Só acrescenta e completa: nunca apaga turma, vínculo ou horário. Respeita as permissões de quem importa (RLS).

create function sec.sem_acento(t text) returns text language sql immutable set search_path to '' as $$
  select regexp_replace(translate(lower(trim(coalesce(t, ''))), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '\s+', ' ', 'g')
$$;

create function public.importar_grade(p_linhas jsonb, p_ano int, p_simular boolean) returns jsonb
language plpgsql security invoker set search_path to '' as $$
declare
  res jsonb; e jsonb; v_t public.turmas; v_d public.disciplinas; v_td public.turma_disciplinas; v_seg text; v_turno text; v_prof uuid; v_n int; v_dia int; v_ini time; v_fim time;
  v_cod text; v_disc text; v_p text; v_txt text; v_mudou boolean; v_choque text; v_sigla text; v_antes jsonb;
  c_tur int := 0; c_dis text[] := '{}'; c_vin int := 0; c_tro int := 0; c_hor int := 0; c_sem int := 0; v_erros jsonb := '[]';
begin
  if not sec.gestor() then raise exception 'SEM_PERMISSAO: importação é atribuição da coordenação ou direção'; end if;
  if p_ano is null or p_ano not between 2024 and 2100 then raise exception 'DADOS_INVALIDOS: ano letivo inválido'; end if;
  if jsonb_typeof(p_linhas) is distinct from 'array' or jsonb_array_length(p_linhas) not between 1 and 3000 then
    raise exception 'DADOS_INVALIDOS: a planilha deve ter de 1 a 3000 linhas';
  end if;
  begin
    for e in select * from jsonb_array_elements(p_linhas) loop
      begin
        v_mudou := false; v_choque := null; v_antes := jsonb_build_array(c_tur, c_vin, c_tro, c_hor, cardinality(c_dis));
        v_cod := trim(coalesce(e ->> 'turma', '')); v_disc := regexp_replace(trim(coalesce(e ->> 'disciplina', '')), '\s+', ' ', 'g');
        if v_cod !~ '^[A-Za-z0-9-]{1,12}$' then raise exception 'Turma ausente ou inválida.'; end if;
        select * into v_t from public.turmas where escola_id = sec.inst() and ano = p_ano and codigo = v_cod;
        if v_t.id is null then
          v_txt := sec.sem_acento(e ->> 'segmento');
          select s.codigo into v_seg from public.segmentos s where s.escola_id = sec.inst() and s.habilitado and v_txt in (lower(s.codigo), sec.sem_acento(s.nome));
          if v_seg is null then raise exception 'Turma % não existe no seu segmento. Se for nova, informe um segmento usado pela escola (ex.: EM ou EF2).', v_cod; end if;
          if length(trim(coalesce(e ->> 'serie', ''))) not between 2 and 40 then raise exception 'Turma % é nova: informe a série.', v_cod; end if;
          v_turno := coalesce(nullif(sec.sem_acento(e ->> 'turno'), ''), 'manha');
          if v_turno not in ('manha', 'tarde', 'noite', 'integral') then raise exception 'Turno inválido: use manhã, tarde, noite ou integral.'; end if;
          insert into public.turmas (codigo, serie, segmento, turno, ano) values (v_cod, trim(e ->> 'serie'), v_seg, v_turno, p_ano);
          select * into v_t from public.turmas where escola_id = sec.inst() and ano = p_ano and codigo = v_cod;
          c_tur := c_tur + 1; v_mudou := true;
        end if;
        if not sec.supervisiona_turma(v_t.id) then raise exception 'Turma % fora do seu segmento.', v_cod; end if;
        if length(v_disc) = 0 then
          if trim(concat(e ->> 'professor', e ->> 'dia', e ->> 'inicio')) <> '' then raise exception 'Informe a disciplina.'; end if;
          if not v_mudou then c_sem := c_sem + 1; end if;
          continue;
        end if;
        if length(v_disc) not between 2 and 80 then raise exception 'Nome de disciplina inválido.'; end if;
        select * into v_d from public.disciplinas where escola_id = sec.inst() and sec.sem_acento(nome) = sec.sem_acento(v_disc);
        if v_d.id is null then
          v_sigla := upper(left(regexp_replace(sec.sem_acento(v_disc), '[^a-z0-9]', '', 'g'), 3));
          if v_sigla = '' then raise exception 'Nome de disciplina inválido.'; end if;
          insert into public.disciplinas (nome, sigla) values (v_disc, v_sigla);
          select * into v_d from public.disciplinas where escola_id = sec.inst() and nome = v_disc;
          c_dis := c_dis || v_disc; v_mudou := true;
        end if;

        v_prof := null; v_p := sec.sem_acento(e ->> 'professor');
        if v_p <> '' then
          select count(*), min(p.id::text)::uuid into v_n, v_prof from public.perfis p
           where p.escola_id = sec.inst() and p.ativo and 'professor' = any (p.papeis) and (p.usuario = v_p or sec.sem_acento(p.nome) = v_p);
          if v_n = 0 then raise exception 'Professor(a) “%” não está em Equipe e acessos.', e ->> 'professor'; end if;
          if v_n > 1 then raise exception 'Há mais de uma pessoa chamada “%”: use o usuário no lugar do nome.', e ->> 'professor'; end if;
        end if;
        select * into v_td from public.turma_disciplinas where turma_id = v_t.id and disciplina_id = v_d.id;
        if v_td.id is null then
          insert into public.turma_disciplinas (turma_id, disciplina_id, professor_id) values (v_t.id, v_d.id, v_prof);
          select * into v_td from public.turma_disciplinas where turma_id = v_t.id and disciplina_id = v_d.id;
          c_vin := c_vin + 1; v_mudou := true;
        elsif v_prof is not null and v_td.professor_id is distinct from v_prof then
          if v_td.professor_id is not null then c_tro := c_tro + 1; end if;
          update public.turma_disciplinas set professor_id = v_prof where id = v_td.id;
          v_td.professor_id := v_prof; v_mudou := true;
        end if;

        v_txt := sec.sem_acento(e ->> 'dia');
        if v_txt <> '' or coalesce(trim(e ->> 'inicio'), '') <> '' then
          v_dia := case when v_txt ~ '^[1-6]$' then v_txt::int
                        else array_position(array['seg', 'ter', 'qua', 'qui', 'sex', 'sab'], left(v_txt, 3)) end;
          if v_dia is null then raise exception 'Dia inválido: use segunda a sábado.'; end if;
          v_ini := nullif(trim(e ->> 'inicio'), '')::time; v_fim := nullif(trim(e ->> 'fim'), '')::time;
          if v_ini is null or v_fim is null or v_fim <= v_ini then raise exception 'Confira o início e o fim da aula.'; end if;
          v_n := coalesce(nullif(trim(e ->> 'tempos'), '')::int, 1);
          if v_n not between 1 and 6 then raise exception 'Tempos: de 1 a 6.'; end if;
          if not exists (select 1 from public.horarios h where h.td_id = v_td.id and h.dia = v_dia and h.inicio = v_ini and h.fim = v_fim) then
            select t.codigo || ' · ' || d.nome into v_choque from public.horarios h join public.turma_disciplinas x on x.id = h.td_id and x.ativo
              join public.turmas t on t.id = x.turma_id and t.ano = p_ano join public.disciplinas d on d.id = x.disciplina_id
             where h.dia = v_dia and h.inicio < v_fim and h.fim > v_ini and (x.turma_id = v_t.id or x.professor_id = v_td.professor_id) limit 1;
            if v_choque is not null then raise exception 'Choque de horário com %.', v_choque; end if;
            insert into public.horarios (td_id, dia, inicio, fim, tempos) values (v_td.id, v_dia, v_ini, v_fim, v_n);
            c_hor := c_hor + 1; v_mudou := true;
          end if;
        end if;
        if not v_mudou then c_sem := c_sem + 1; end if;
      exception when others then
        -- a linha foi desfeita: os contadores voltam junto
        c_tur := v_antes ->> 0; c_vin := v_antes ->> 1; c_tro := v_antes ->> 2; c_hor := v_antes ->> 3; c_dis := c_dis[1:(v_antes ->> 4)::int];
        v_erros := v_erros || jsonb_build_object('linha', e -> 'linha', 'erro', case
          when sqlstate in ('22007', '22008') then 'Horário inválido: use HH:MM.' when sqlstate = '22P02' then 'Valor numérico inválido.'
          when sqlstate = '42501' then 'Fora do seu segmento.' else regexp_replace(sqlerrm, '^[A-Z_]+: ', '') end);
      end;
    end loop;
    res := jsonb_build_object('simulacao', p_simular, 'linhas', jsonb_array_length(p_linhas), 'turmas', c_tur, 'disciplinas', to_jsonb(c_dis), 'vinculos', c_vin,
                              'trocas', c_tro, 'horarios', c_hor, 'sem_alteracao', c_sem, 'erros', v_erros);
    if p_simular is distinct from false then raise exception using errcode = 'CJ001'; end if;
    -- a grade só é gravada inteira: com erro, nada fica pela metade
    if jsonb_array_length(v_erros) > 0 then raise exception using errcode = 'CJ001'; end if;
  exception when sqlstate 'CJ001' then
    return res || jsonb_build_object('gravado', false);
  end;
  perform sec.registrar_evento('importacao_grade', 'turmas', null, res);
  return res || jsonb_build_object('gravado', true);
end $$;
revoke all on function public.importar_grade(jsonb, int, boolean) from public, anon;
grant execute on function public.importar_grade(jsonb, int, boolean) to authenticated;
