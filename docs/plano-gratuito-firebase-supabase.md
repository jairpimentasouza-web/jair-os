# Plano gratuito em dois bancos: Firebase + Supabase

Decisão (dez/2026): não pagar por banco agora. Cada serviço fica com o que faz bem
dentro da cota gratuita, e um vigia avisa no Jair OS antes de qualquer limite estourar.

## Quem guarda o quê

| | **Firebase (plano Spark, gratuito)** | **Supabase (plano Free)** |
|---|---|---|
| Papel | O **app do dia a dia** (ProfGestor) | O **cérebro** (Jair OS) |
| Site | Hosting de `gestao-aulas-jair.web.app` | — |
| Login | Firebase Auth (professor e portal da família) | Auth do Jair OS |
| Dados vivos | Firestore: alunos, aulas, pacotes, leads, solicitações, materiais, convites | Telegram, agentes, tarefas, memória, financeiro, CEJA, automações |
| Cópia | — | `jair_os.pg_*`: espelho do ProfGestor a cada 10 min (serve de backup do Firestore) |
| Histórico/relatórios | — | SQL sobre o espelho + `telemetry_daily_rollups` |

Regra de ouro: **o app escreve no Firestore; o Jair OS lê do espelho.** O Telegram só
escreve no Firestore pelas operações da função `profgestor-sync`
(`patch_aula`, `create_aula`, `pay_aulas`…), que gravam `updatedAt`, para a próxima
sincronização trazer a mudança.

## Orçamento de cada cota

| Limite gratuito | Uso previsto | Folga |
|---|---|---|
| Firestore: 50 mil leituras/dia | sync incremental ~2,5 mil + app ~15 a 20 mil | ~55% |
| Firestore: 20 mil gravações/dia | dezenas | enorme |
| Firestore: 1 GiB armazenado | < 5 MB | enorme |
| Firebase Hosting: 10 GB / 360 MB por dia de tráfego | site estático < 2 MB | enorme |
| Supabase: banco de 500 MB | 282 MB após a limpeza | 44% |
| Supabase: 500 mil chamadas de função/mês | ~30 mil (crons) + Telegram | grande |
| Supabase: 5 GB de tráfego/mês | baixo | grande |

Antes da correção, só a sincronização lia ~49 mil documentos por dia do Firestore, e o
app saía do ar quase todo dia.

## O que mantém isso de pé (automático)

- **`profgestor-sync` 1.2.0**: lê do Firestore só o que mudou (`updatedAt`); leitura
  completa a cada 6 h para detectar exclusões.
- **`jair_os.free_tier_guard()`**, de hora em hora: abre alertas em
  `observability_alerts` quando
  - `free_tier_supabase_db`: o banco passa de 80% dos 500 MB (crítico acima de 90%);
  - `free_tier_firestore_quota`: o Firestore responde "cota esgotada" 3 vezes em 1 h;
  - `free_tier_firestore_sync_reads`: a sincronização lê mais de 10 mil documentos em 24 h.
- **`jair_os.rollup_and_prune_telemetry(30)`**, diária: a telemetria técnica (SLO, testes
  de contrato, observabilidade, eventos do desktop) fica 30 dias em detalhe; o que sai vira
  resumo diário em `jair_os.telemetry_daily_rollups`.
- **Compactação semanal** de `net._http_response` (respostas do pg_net acumulavam espaço morto).

Para conferir a qualquer momento: `select jair_os.free_tier_guard();`

## Cuidados para continuar no gratuito

1. **Toda gravação no Firestore precisa de `updatedAt`**, senão o espelho não vê a mudança.
2. **Não criar ouvintes (`onSnapshot`) novos sem filtro** no app: cada abertura relê a coleção inteira.
3. **Tabela nova de log no Supabase já nasce com retenção** (ou entra em `rollup_and_prune_telemetry`).
4. **Crons de 20 segundos ou de 1 minuto** pesam no histórico do `cron.job_run_details`
   (limpo a cada 3 dias). Prefira 5 a 15 minutos quando der.
5. **Backups:** nenhum dos dois planos gratuitos oferece backup para baixar. O espelho
   `pg_*` é a cópia do Firestore. Próximo passo sugerido: exportação semanal das tabelas
   essenciais do Jair OS para o Google Drive (15 GB gratuitos).

## Se um dia sobrar dinheiro

O primeiro gasto que vale a pena é o plano Blaze do Firebase com alerta de orçamento:
na prática ele continua custando zero nesse volume e elimina o risco de o app sair do ar
por cota.
