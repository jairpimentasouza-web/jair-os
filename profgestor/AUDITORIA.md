# Auditoria do ProfGestor (gestao-aulas-jair.web.app) — dezembro/2026

Objetivo: tirar o sistema de aulas particulares do "funciona quando dá" para uma
ferramenta confiável, que resolve a rotina em poucos toques e que possa virar a
peça de aulas do Jair OS (o hub que unifica contas, rotina e trabalho).

Método: leitura do código publicado (versionado no commit `f1103d0`), leitura dos
espelhos do Firestore no Jair OS (`jair_os.pg_*`), histórico de sincronização
(`jair_os.pg_sync_runs`) e testes automatizados no navegador sobre um Firestore
simulado (`tests/e2e`).

---

## 1. Diagnóstico — o que estava errado

Severidade: **Crítica** (sistema fora do ar ou dado errado), **Alta** (função
principal quebrada), **Média** (atrito diário / risco), **Baixa** (polimento).

### Críticas

| # | Problema | Efeito | Status |
|---|----------|--------|--------|
| C1 | **Cota do Firestore estourando todo dia.** A sincronização com o Jair OS lia *todas* as coleções a cada 10 min (≈ 144 execuções × ~450 documentos ≈ 65 mil leituras/dia; o plano gratuito dá 50 mil). | Quando a cota acaba (normalmente de madrugada/manhã), o **próprio app para de carregar** até 05:00 (horário de Brasília) e o `/aulas` do Telegram fica desatualizado. | **Corrigido e publicado** (sync 1.2.0: lê só o que mudou desde a última execução; leitura completa a cada 6 h para detectar exclusões). |
| C2 | **`src/v4-features.js` não existia** no site publicado (404), mas o `index.html` dependia dele. | Início sem "Hoje", Sala da Aula vazia, CRM e ficha 360 sem funcionar, botões mortos. | Corrigido (arquivo reescrito). |
| C3 | **Formulário do CRM recarregava a página** (sem `preventDefault`). | Contato digitado era perdido. | Corrigido. |
| C4 | **Pix chamava uma Cloud Function que não existe** (404). | Botão de Pix não gerava nada. | Corrigido: BR Code (padrão do Banco Central) gerado no próprio aparelho + QR Code, sem servidor. |

### Altas

| # | Problema | Status |
|---|----------|--------|
| A1 | `snap.exists` (propriedade do SDK antigo) em vez de `snap.exists()` no SDK modular: perfil, convite e configuração eram sempre tratados como existentes. | Corrigido |
| A2 | Tela de login abria por cima do sistema após 4,5 s mesmo com o usuário já autenticado (conexão lenta). | Corrigido |
| A3 | Créditos de pacote somados com ler-e-gravar (não atômico): dois aparelhos ao mesmo tempo perdiam crédito. | Corrigido com `increment()` atômico |
| A4 | Fechamento de aula gravava presença, status, pagamento e crédito em escritas separadas — falha no meio deixava aula inconsistente. Falta justificada não estornava crédito. | Corrigido: `registrarPosAula` em lote atômico, com estorno |
| A5 | Renomear aluno atualizava as aulas uma a uma (centenas de escritas). | Corrigido com `writeBatch` (só aulas que mudam) |
| A6 | Escritas sem `updatedAt` (sincronização com Google Agenda, etc.) ficavam invisíveis para a sincronização incremental. | Corrigido |
| A7 | Service worker nunca era registrado; sem ícones → não instalava como app no celular. | Corrigido (PWA instalável, atalhos "Nova aula" e "A receber") |

### Médias

| # | Problema | Status |
|---|----------|--------|
| M1 | Atalho `N` abria "Nova aula" enquanto se digitava em modal/Ctrl+N. | Corrigido |
| M2 | `new bootstrap.Modal(...)` a cada abertura → instâncias e fundos escuros duplicados. | Corrigido (`getOrCreateInstance`) |
| M3 | Financeiro com laço O(n²) e reescrita do DOM a cada linha. | Corrigido |
| M4 | Configurações (chave Pix, valores) só no `localStorage`: trocar de aparelho perdia tudo. | Corrigido: salvas na conta (`usuarios/{uid}.preferencias`) |
| M5 | Contagem de "alunos" incluía todo mundo que já passou: **28 cadastrados, ~12 realmente ativos**. | Corrigido: ativo = aula nos últimos 60 dias; filtro e badge "inativo" |
| M6 | Cache HTTP de 1 h: correções demoravam a chegar. | Corrigido (`firebase.json` com `no-cache` em html/js/css + cabeçalhos de segurança) |
| M7 | Links de material no portal da família aceitavam qualquer esquema (`javascript:`). | Corrigido (só http/https) |
| M8 | `vincularAulas` falhava logo após criar o aluno (snapshot ainda não chegou). | Corrigido (busca direta no Firestore) |

### Qualidade dos dados (encontrado nos espelhos)

- **R$ 2.730 a receber** em aulas já dadas e não marcadas como pagas — parte é cobrança real, parte é aula paga sem registro. A tela Início agora mostra isso agrupado por aluno com botões *WhatsApp*, *Pix* e *Recebi*.
- **Aulas órfãs** (aluno apagado), **"pago" sem data** e **aulas passadas ainda "agendadas"**: o painel *Saúde dos dados* lista e corrige com um clique (recriar/vincular aluno, preencher data, marcar dada).
- **Só 1 de 398 aulas tem registro pedagógico.** O registro existia mas custava 4 telas. Agora é o *fechamento de aula*: presença, conteúdo, tarefa, evolução, próximo passo e "Recebi" num único modal, com opção de enviar o resumo ao responsável pelo WhatsApp (sempre com o Jair apertando *enviar* — nada sai automaticamente).

---

## 2. O que mudou na rotina (V5)

1. **Início = o dia**: KPIs, *Hoje* (aulas do dia + o que ficou para fechar), *A receber* por aluno, *Saúde dos dados*.
2. **Fechar aula em 10 segundos**: botão *Dada / Faltou / Recebi / Pós-aula* em qualquer lista.
3. **Cobrança pronta**: mensagem itemizada (datas e valores) + Pix copia-e-cola + QR Code. Configure a chave em *Configurações → Chave Pix*.
4. **Agendar sem digitar**: escolher o aluno preenche valor, duração, modalidade e local da última aula.
5. **Ficha 360 do aluno**: próxima aula, frequência, financeiro, pacote, e botões *Agendar / Cobrar / Editar / Arquivar*.
6. **CRM funcional**: lead → experimental → proposta → *Converter* (cria o aluno e abre a ficha).
7. **App no celular**: "Adicionar à tela inicial"; atalhos `?acao=nova-aula` e `?acao=receber`.

Testes automatizados: `tests/pix.test.js` (BR Code validado com o exemplo do Banco Central) e
`tests/e2e/run.mjs` (33 verificações no navegador, todas passando).

---

## 3. Publicação

| Peça | Situação |
|------|----------|
| Sincronização Firestore → Jair OS (Supabase) | **Publicada** (v1.2.1). |
| App web (Firebase Hosting) | **Publicado em 07/12/2026** (V5, PR #13). Verificado no navegador: bibliotecas com SRI, service worker ativo, sem erros. |
| Regras do Firestore | **Versionadas** em `profgestor/firestore.rules` (cópia exata das regras em produção, de 07/09/2026). |
| Plano gratuito (Supabase) | Migrações em `supabase/migrations/` aplicadas. |

Próximas publicações:

- **Automático:** no GitHub → *Settings → Secrets and variables → Actions*, crie `FIREBASE_SERVICE_ACCOUNT_GESTAO_AULAS_JAIR` com o JSON da conta de serviço. Daí em diante, todo merge em `main` que mexa em `profgestor/` roda os testes e publica; PRs ganham uma URL de pré-visualização.
- **Manual:** dentro de `profgestor/`, `firebase deploy --only hosting` (ou `--only firestore:rules` para as regras).

Quem já usa o app no celular recebe a versão nova ao recarregar (o service worker novo assume na segunda carga).

---

## 4. Riscos que continuam abertos

1. **Plano gratuito do Firestore.** Decisão: continuar no gratuito, dividindo o trabalho entre Firebase e Supabase (ver [`docs/plano-gratuito-firebase-supabase.md`](../docs/plano-gratuito-firebase-supabase.md)). A sincronização incremental derruba o consumo de ~49 mil para ~2,5 mil leituras/dia; o app ao abrir lê as coleções, mas fica bem abaixo das 50 mil. Um vigia de hora em hora (`jair_os.free_tier_guard`) abre alerta no Jair OS se a cota do Firestore ou o espaço do Supabase chegarem perto do limite.
2. **Regras de segurança do Firestore** — agora versionadas e revisadas: negação por padrão, escrita só de professor/admin, família lê apenas o próprio aluno (materiais só se publicados). Ponto de atenção: a criação do primeiro admin só é segura enquanto `sistema/configuracao` existir; não apague esse documento.
3. **Séries recorrentes**: aulas novas ganham `serieId`, mas ainda não há "editar todas as próximas da série".
4. **Mensagens ao responsável** continuam manuais (abrem o WhatsApp para você enviar), por decisão de segurança.

---

## 5. Roteiro — do ProfGestor ao Jair OS como centro de tudo

**Fase 1 — Estabilizar (agora)**
- ~~Publicar a V5~~ (feito); ~~versionar `firestore.rules`~~ (feito); acompanhar os alertas de cota gratuita.
- Limpar dados pelo painel *Saúde* e zerar o "a receber" que já foi pago.

**Fase 2 — Integrar (próximas semanas)**
- Telegram do Jair OS como controle remoto: `/fechar` (pós-aula pelo chat), `/cobrar <aluno>` (gera texto + Pix para você encaminhar), resumo diário às 7h com aulas do dia e pendências.
- Receitas do ProfGestor já entram no financeiro do Jair OS (gatilho pendente→pago); somar despesas e metas mensais num painel único.
- Google Agenda: sincronização de mão dupla pelo Jair OS (servidor), sem depender do token no navegador.

**Fase 3 — Unificar (meses)**
- Jair OS (Supabase) como fonte da verdade; ProfGestor vira uma "tela" dele. Migração coleção a coleção, mantendo o contrato atual dos campos (`alunoId`, `start/end` em horário local, `status`, `statusAula`…) para não quebrar nada.
- Painel único: aulas particulares + CEJA + consultoria + conteúdo + contas pessoais, com a mesma lógica de "Hoje / A receber / Saúde".
- Relatórios mensais automáticos por aluno (evolução a partir dos registros de pós-aula) para enviar às famílias com sua revisão.
