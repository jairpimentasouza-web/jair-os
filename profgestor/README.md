# ProfGestor

Sistema de gestão das aulas particulares (agenda, alunos, financeiro, pacotes,
pós-aula, CRM, portal da família). Publicado em Firebase Hosting no projeto
`gestao-aulas-jair`; dados no Firestore; espelhado no Jair OS pela edge function
`supabase/functions/jair-os-telegram-v3` (profgestor-sync).

Relatório de auditoria e roteiro: [AUDITORIA.md](AUDITORIA.md).

## Estrutura

```
public/
  index.html               telas (Bootstrap 5, FullCalendar)
  src/app.js               núcleo: Firebase, listeners, CRUD; expõe window.__pg
  src/v4.js                telas V4 (aulas, pedagógico, comunicação)
  src/v4-features.js       rotina V5: Hoje, A receber, Saúde, fechamento, CRM, ficha 360
  src/pix.js               Pix BR Code (EMV + CRC16) sem servidor
  sw.js, manifest.webmanifest, assets/icons/   PWA
firebase.json              hosting, cabeçalhos e cache
tests/pix.test.js          node tests/pix.test.js
tests/e2e/run.mjs          node tests/e2e/run.mjs <pasta-das-capturas>  (Playwright + Firestore simulado)
```

## Contrato de dados (não quebrar — o Jair OS depende dele)

Coleção `aulas`: `alunoId`, `alunoNome`, `title`, `start`/`end` em horário local
`YYYY-MM-DDTHH:MM:SS`, `valor`, `status` (`pendente`|`pago`), `statusAula`
(`agendada`|`realizada`|`cancelada`|`remarcada`|`faltou`), `forma`, `pagoEm`,
`modalidade`, `local`, `obs`, `organizationId`, `createdAt`, **`updatedAt` em toda
escrita** (a sincronização incremental depende dele).

## Publicar

Automático: secret `FIREBASE_SERVICE_ACCOUNT_GESTAO_AULAS_JAIR` no GitHub e merge em
`main` (workflow `.github/workflows/profgestor-deploy.yml`). Manual: `firebase deploy
--only hosting` dentro desta pasta. Ao mudar JS/CSS, suba o `?v=` no `index.html` e o
`CACHE` do `sw.js`.
