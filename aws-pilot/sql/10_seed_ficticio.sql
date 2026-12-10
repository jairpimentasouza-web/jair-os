-- Três aulas FICTÍCIAS para "hoje" no fuso de São Paulo:
-- duas concluídas e uma agendada. Nenhum dado real de aluno.
-- Idempotente (ON CONFLICT): uma repetição não duplica linhas.

\set ON_ERROR_STOP on
SET ROLE pilot_owner;

INSERT INTO pilot.alunos_ficticios (id, apelido) VALUES
  (1, 'Aluno Fictício A'),
  (2, 'Aluno Fictício B'),
  (3, 'Aluno Fictício C')
ON CONFLICT (id) DO NOTHING;

WITH dia AS (SELECT (now() AT TIME ZONE 'America/Sao_Paulo')::date AS d)
INSERT INTO pilot.aulas (id, aluno_id, materia, inicio, status)
SELECT v.id, v.aluno_id, v.materia,
       ((SELECT d FROM dia) + v.hora) AT TIME ZONE 'America/Sao_Paulo',
       v.status
  FROM (VALUES
    (1, 1, 'Física',     time '08:00', 'concluida'),
    (2, 2, 'Matemática', time '10:00', 'concluida'),
    (3, 3, 'Física',     time '23:00', 'agendada')
  ) AS v(id, aluno_id, materia, hora, status)
ON CONFLICT (id) DO UPDATE
   SET inicio = EXCLUDED.inicio, status = EXCLUDED.status;

RESET ROLE;
