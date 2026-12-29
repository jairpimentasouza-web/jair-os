-- Só para testes: estudantes, diário e notas 100% inventados. Não existe em produção.

create or replace function public.teste_popular(p_escola uuid, p_ids jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_ano int; v_ref date; p1 public.periodos;
  nomes text[] := array['Alice','Arthur','Beatriz','Bernardo','Bianca','Caio','Camila','Davi','Eduarda','Enzo','Felipe','Gabriela','Gustavo',
    'Heitor','Helena','Isabela','Igor','Júlia','João Pedro','Kauã','Laura','Lorenzo','Luana','Lucas','Manuela','Marina','Mateus','Melissa',
    'Miguel','Nicole','Otávio','Pietra','Rafael','Rebeca','Samuel','Sofia','Theo','Valentina','Vitória','Yasmin'];
  sobren text[] := array['Almeida','Andrade','Araújo','Barbosa','Barros','Cardoso','Carvalho','Castro','Cavalcanti','Correia','Costa','Dias',
    'Duarte','Farias','Fernandes','Freitas','Gomes','Lima','Lopes','Macedo','Machado','Martins','Medeiros','Mendes','Monteiro','Moraes',
    'Moreira','Nascimento','Nogueira','Pacheco','Pereira','Pinheiro','Ramos','Rezende','Rocha','Sampaio','Siqueira','Teixeira','Vasconcelos','Vieira'];
  tempos time[] := array['07:00','07:50','08:40','09:50','10:40','11:30','12:20']::time[];
  turmas_def text[][] := array[['1801','8º ano','EF2'],['1901','9º ano','EF2'],['2101','1ª série','EM'],['2102','1ª série','EM'],['2201','2ª série','EM'],['2301','3ª série','EM']];
  conteudos jsonb := '{"Física":["Grandezas físicas","Movimento uniforme","Movimento uniformemente variado","Equação de Torricelli","Queda livre","Vetores","Leis de Newton","Força de atrito","Plano inclinado","Trabalho e energia","Conservação da energia","Revisão para o Teste","Impulso e quantidade de movimento","Colisões","Revisão para a Avaliação"],"Matemática":["Conjuntos numéricos","Função afim","Inequações do 1º grau","Função quadrática","Estudo do sinal","Função exponencial","Logaritmos","Revisão para o Teste","Progressão aritmética","Progressão geométrica","Revisão para a Avaliação"],"Língua Portuguesa":["Crônica","Coesão e coerência","Concordância verbal","Concordância nominal","Interpretação de texto","Texto dissertativo","Regência","Crase","Revisão para o Teste","Figuras de linguagem","Revisão para a Avaliação"],"Química":["Matéria e transformações","Modelos atômicos","Tabela periódica","Ligações químicas","Ácidos e bases","Reações químicas","Revisão para o Teste","Estequiometria","Revisão para a Avaliação"],"Biologia":["Membrana plasmática","Organelas","Mitose","Meiose","1ª Lei de Mendel","Revisão para o Teste","Cadeias alimentares","Revisão para a Avaliação"]}';
  v_tid uuid; v_aid uuid; i int; k int; n int; v_nome text; v_seq int := 1; v_ini date; v_fim date; v_status text;
  td record; s record; v_aula uuid; v_cont text; v_k int; v_reg boolean; v_av uuid; v_t1 uuid; v_t2 uuid; v_nf int;
  v_turma_ids jsonb := '{}'; v_disc jsonb := '{}'; v_tds jsonb := '[]'; v_h jsonb;
begin
  -- a auditoria fica ligada: é ela que os testes de backup e de selo conferem
  perform setseed(0.2027);
  v_ref := '2027-05-12'; v_ano := 2027;
  select * into p1 from public.periodos where escola_id = p_escola and ano = v_ano and ordem = 1;

  insert into public.calendario (escola_id, data, tipo, descricao) values
    (p_escola, make_date(v_ano, 3, 26), 'feriado', 'Sexta-feira Santa (calendário provisório)'),
    (p_escola, make_date(v_ano, 4, 21), 'feriado', 'Tiradentes (calendário provisório)'),
    (p_escola, make_date(v_ano, 4, 22), 'recesso', 'Recesso (calendário provisório)'),
    (p_escola, make_date(v_ano, 4, 23), 'feriado', 'Dia de São Jorge — RJ (calendário provisório)')
  on conflict do nothing;

  select jsonb_object_agg(nome, id) into v_disc from public.disciplinas where escola_id = p_escola;

  for i in 1 .. array_length(turmas_def, 1) loop
    insert into public.turmas (escola_id, ano, codigo, serie, segmento) values (p_escola, v_ano, turmas_def[i][1], turmas_def[i][2], turmas_def[i][3])
    returning id into v_tid;
    v_turma_ids := v_turma_ids || jsonb_build_object(turmas_def[i][1], v_tid);
    n := 26 + floor(random() * 5)::int;
    for k in 1 .. n loop
      v_nome := nomes[1 + floor(random() * 40)::int] || ' ' || sobren[1 + floor(random() * 40)::int] || ' ' || sobren[1 + floor(random() * 40)::int];
      insert into public.alunos (escola_id, nome, matricula, fonte) values (p_escola, v_nome, v_ano::text || lpad(v_seq::text, 4, '0'), 'manual')
      returning id into v_aid;
      v_seq := v_seq + 1;
      v_ini := p1.inicio; v_fim := null; v_status := 'ativa';
      if turmas_def[i][1] = '2101' and k = 4 then v_fim := make_date(v_ano, 4, 1); v_status := 'transferida'; end if;
      if turmas_def[i][1] = '2101' and k = n then v_ini := make_date(v_ano, 3, 15); end if;
      insert into public.matriculas (escola_id, aluno_id, turma_id, numero, inicio, fim, status) values (p_escola, v_aid, v_tid, k, v_ini, v_fim, v_status);
    end loop;
  end loop;
  update public.matriculas m set numero = x.rn from (
    select m2.id, row_number() over (partition by m2.turma_id order by a.nome) as rn from public.matriculas m2 join public.alunos a on a.id = m2.aluno_id
     where m2.escola_id = p_escola) x where x.id = m.id;

  v_tds := jsonb_build_array(
    jsonb_build_array('2101','Física','ana','[[3,1,1],[1,1,1]]'), jsonb_build_array('2102','Física','ana','[[3,2,1],[1,2,1]]'),
    jsonb_build_array('2201','Física','ana','[[3,3,1],[1,3,1]]'), jsonb_build_array('2301','Física','ana','[[3,4,1],[1,4,1]]'),
    jsonb_build_array('2101','Matemática','bruno','[[2,1,2],[4,1,1]]'), jsonb_build_array('2102','Matemática','bruno','[[2,3,2],[4,2,1]]'),
    jsonb_build_array('2201','Matemática','bruno','[[2,5,2],[4,3,1]]'), jsonb_build_array('2301','Matemática','bruno','[[5,1,2],[4,4,1]]'),
    jsonb_build_array('1801','Língua Portuguesa','carla','[[1,1,1],[4,5,1]]'), jsonb_build_array('1901','Língua Portuguesa','carla','[[1,2,1],[4,6,1]]'),
    jsonb_build_array('2101','Língua Portuguesa','carla','[[1,5,1],[4,3,1]]'), jsonb_build_array('2102','Língua Portuguesa','carla','[[1,6,1],[4,4,1]]'),
    jsonb_build_array('2201','Química','diego','[[3,5,1],[5,3,1]]'), jsonb_build_array('2301','Química','diego','[[3,6,1],[5,4,1]]'),
    jsonb_build_array('1801','Biologia','diego','[[2,1,1],[5,5,1]]'), jsonb_build_array('1901','Biologia','diego','[[2,2,1],[5,6,1]]'));
  for td in select value as v from jsonb_array_elements(v_tds) loop
    insert into public.turma_disciplinas (escola_id, turma_id, disciplina_id, professor_id)
    values (p_escola, (v_turma_ids ->> (td.v ->> 0))::uuid, (v_disc ->> (td.v ->> 1))::uuid, (p_ids ->> (td.v ->> 2))::uuid)
    returning id into v_tid;
    for v_h in select * from jsonb_array_elements((td.v ->> 3)::jsonb) loop
      insert into public.horarios (escola_id, td_id, dia, inicio, fim, tempos)
      values (p_escola, v_tid, (v_h ->> 0)::int, tempos[(v_h ->> 1)::int], tempos[(v_h ->> 1)::int + (v_h ->> 2)::int], (v_h ->> 2)::int);
    end loop;
  end loop;

  for td in select x.id, x.turma_id, x.professor_id, d.nome as disc, t.codigo from public.turma_disciplinas x
              join public.disciplinas d on d.id = x.disciplina_id join public.turmas t on t.id = x.turma_id where x.escola_id = p_escola loop
    v_k := 0;
    for s in
      select g::date as dia, h.inicio, h.tempos,
             row_number() over (order by g::date desc, h.inicio desc) as de_tras
        from generate_series(p1.inicio, v_ref - 1, interval '1 day') g
        join public.horarios h on h.td_id = td.id and h.dia = extract(isodow from g)::int
       where not exists (select 1 from public.calendario c where c.escola_id = p_escola and c.data = g::date and c.tipo <> 'evento')
       order by g::date, h.inicio
    loop
      if td.disc = 'Física' and td.codigo = '2201' and s.de_tras <= 2 then continue; end if;
      if td.professor_id <> (p_ids ->> 'ana')::uuid and random() < 0.06 then continue; end if;
      v_reg := not (td.disc = 'Física' and td.codigo = '2102' and s.de_tras = 1) and (td.professor_id = (p_ids ->> 'ana')::uuid or random() > 0.08);
      v_cont := conteudos -> td.disc ->> least(v_k, jsonb_array_length(conteudos -> td.disc) - 1);
      if random() < 0.8 then v_k := v_k + 1; end if;
      insert into public.aulas (escola_id, td_id, periodo_id, data, hora, tempos, campos, chamada_em, registrada_em, professor_id)
      values (p_escola, td.id, p1.id, s.dia, s.inicio, s.tempos,
              case when v_reg then jsonb_build_object('conteudo', v_cont, 'objetivos', 'Compreender e aplicar: ' || lower(v_cont) || '.',
                                                      'metodologia', 'Aula expositiva dialogada', 'atividades', 'Exercícios do livro', 'recursos', 'Quadro e livro didático')
                   else '{}'::jsonb end,
              s.dia + time '12:00', case when v_reg then s.dia + time '12:05' end, td.professor_id)
      returning id into v_aula;
      insert into public.frequencias (escola_id, td_id, aula_id, matricula_id, status, justificativa)
      select p_escola, td.id, v_aula, m.id,
             case when r < (case when hashtext(m.id::text) % 14 = 0 then 0.3 else 0.04 end) then
                    case when r < 0.004 then 'J' else 'F' end
                  when r < (case when hashtext(m.id::text) % 14 = 0 then 0.32 else 0.06 end) then 'A' else 'P' end,
             case when r < 0.004 then 'Atestado médico apresentado' end
        from (select m.id, random() as r from public.matriculas m
               where m.turma_id = td.turma_id and m.inicio <= s.dia and (m.fim is null or m.fim >= s.dia)) m;
    end loop;
    if td.disc = 'Física' and td.codigo = '2101' then
      insert into public.aulas (escola_id, td_id, periodo_id, data, hora, tempos, campos, professor_id)
      select p_escola, td.id, p1.id, v_ref, h.inicio, h.tempos, jsonb_build_object('conteudo', 'Colisões: coeficiente de restituição'), td.professor_id
        from public.horarios h where h.td_id = td.id and h.dia = extract(isodow from v_ref)::int limit 1;
    end if;

    insert into public.avaliacoes (escola_id, periodo_id, td_id, nome, componente, data, prazo, criado_por)
    values (p_escola, p1.id, td.id, 'Teste 1', 'TESTE', make_date(v_ano, 3, 10), p1.prazo, (p_ids ->> 'coord_em')::uuid) returning id into v_t1;
    insert into public.avaliacoes (escola_id, periodo_id, td_id, nome, componente, data, prazo, criado_por)
    values (p_escola, p1.id, td.id, 'Teste 2', 'TESTE', make_date(v_ano, 4, 7), p1.prazo, (p_ids ->> 'coord_em')::uuid) returning id into v_t2;
    insert into public.avaliacoes (escola_id, periodo_id, td_id, nome, componente, data, prazo, criado_por)
    values (p_escola, p1.id, td.id, 'Avaliação', 'AVALIACAO', make_date(v_ano, 5, 5), p1.prazo, (p_ids ->> 'coord_em')::uuid) returning id into v_av;
    for v_aid, v_ini in select * from (values (v_t1, make_date(v_ano, 3, 10)), (v_t2, make_date(v_ano, 4, 7)), (v_av, make_date(v_ano, 5, 5))) z(a, d) loop
      if v_aid = v_t2 and td.disc = 'Matemática' and td.codigo = '2301' then continue; end if;
      if v_aid = v_av and not ((td.professor_id = (p_ids ->> 'ana')::uuid and td.codigo <> '2301')
                               or (td.disc = 'Matemática' and td.codigo in ('2101', '2102')) or td.disc = 'Língua Portuguesa'
                               or (td.disc = 'Química' and td.codigo = '2201')) then continue; end if;
      v_nf := case when v_aid = v_av and td.codigo = '2201' and td.disc in ('Física', 'Química') then 2 else 0 end;
      insert into public.notas (escola_id, td_id, avaliacao_id, matricula_id, valor, situacao, lancado_por)
      select p_escola, td.id, v_aid, m.id,
             case when m.rn % 9 = 4 and m.rn / 9 < v_nf then null
                  else least(10, greatest(0, round((6.8 + (abs(hashtext(m.id::text)) % 25) / 10.0 + (random() - 0.5) * 3) * 2) / 2)) end,
             case when m.rn % 9 = 4 and m.rn / 9 < v_nf then 'falta' else 'lancada' end,
             td.professor_id
        from (select m.id, row_number() over (order by m.numero) as rn from public.matriculas m
               where m.turma_id = td.turma_id and m.inicio <= v_ini and (m.fim is null or m.fim >= v_ini)) m;
    end loop;
    if td.disc = 'Química' and td.codigo = '2201' then
      insert into public.avaliacoes (escola_id, periodo_id, td_id, nome, componente, tipo, data, prazo, substitui_id)
      values (p_escola, p1.id, td.id, '2ª chamada — Avaliação', 'AVALIACAO', 'segunda_chamada', v_ref, p1.prazo, v_av);
    end if;
    if td.disc = 'Física' and td.codigo = '2101' then
      insert into public.avaliacoes (escola_id, periodo_id, td_id, nome, componente, tipo, data, prazo)
      values (p_escola, p1.id, td.id, 'Feira de Ciências', 'PROJETO', 'especial', make_date(v_ano, 4, 30), p1.prazo);
    end if;
  end loop;
  return jsonb_build_object('alunos', (select count(*) from public.alunos where escola_id = p_escola),
                            'aulas', (select count(*) from public.aulas where escola_id = p_escola),
                            'frequencias', (select count(*) from public.frequencias where escola_id = p_escola));
end $$;
