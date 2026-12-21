-- Ajustes no schema militar após os advisors do Supabase.
-- 1) FK sem índice
create index if not exists questoes_disciplina_id_idx on militar.questoes (disciplina_id);

-- 2) Uma política de leitura por tabela/role (multiple_permissive_policies)
drop policy questoes_gratuitas on militar.questoes;
drop policy questoes_assinante on militar.questoes;
create policy questoes_leitura on militar.questoes for select to anon, authenticated
  using (status = 'publicada' and (gratuita or (select militar.assinante_ativo())));

drop policy simulado_questoes_proprias on militar.simulado_questoes;
create policy simulado_questoes_ins on militar.simulado_questoes for insert to authenticated
  with check (exists (select 1 from militar.simulados s where s.id = simulado_id and s.criado_por = (select auth.uid())));
create policy simulado_questoes_upd on militar.simulado_questoes for update to authenticated
  using (exists (select 1 from militar.simulados s where s.id = simulado_id and s.criado_por = (select auth.uid())))
  with check (exists (select 1 from militar.simulados s where s.id = simulado_id and s.criado_por = (select auth.uid())));
create policy simulado_questoes_del on militar.simulado_questoes for delete to authenticated
  using (exists (select 1 from militar.simulados s where s.id = simulado_id and s.criado_por = (select auth.uid())));

-- 3) Tabelas de aluno não ficam nem visíveis para anônimo (RLS já bloqueava as linhas)
revoke select on militar.alunos, militar.assinaturas, militar.tentativas, militar.respostas from anon;
