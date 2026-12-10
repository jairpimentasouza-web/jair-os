# Piloto AWS do Jair OS: runbook

Todo o piloto passa pelo IROS: action-bus → policy → action_registry → worker (GitHub Actions OIDC) → evidência → auditoria.
Não há chave AWS guardada em lugar nenhum. O GitHub recebe credenciais temporárias por OIDC, e você entra no console com MFA.

## 0. Estado atual (09/12/2026)

| Peça | Estado |
|---|---|
| Código e workflow | em `main` (0750427); disparo manual validado no GitHub (run 48248790633): `resolve` OK, jobs pagos pulados por falta de conta |
| Mudança `aws_pilot_homologation` | **aprovada** pelo dono (09/12/2026); capacidade segue `planned` até um job real passar com evidência |
| Ações `aws.pilot.*` no `action_registry` | registradas, **todas `enabled=false`** até os portões abaixo |
| Políticas | inventário e teardown: `audit_allow`; provisionar, testar e Bedrock: `requires_approval` |
| Exceção paga do Bedrock | registrada **desabilitada** (no máximo 3 chamadas, 120 tokens e US$ 0,01) |
| Worker `jair-os-aws-pilot-worker` | código pronto (deno check ok), **não publicado**: limite de funções do plano Supabase. Há 17 funções candidatas a remoção no audit event `aws.pilot.worker.slot_candidates`; atenção, várias "-once" e "smoketest" **estão em uso** |
| Environments do GitHub | **não criados**: a API é bloqueada pelo proxy da sessão; crie pela interface (passo 2) |
| Stack bootstrap na AWS | **não criada**: falta a conta de destino |

Portões para habilitar as ações: worker publicado, com `worker_health` ok; bootstrap criado e `AWS_PILOT_ACCOUNT_ID` definido; environments criados.

## 1. Bootstrap (uma vez, você no console com MFA)

1. Entre no console AWS com usuário com MFA (não use a raiz no dia a dia). Região: **us-east-1**.
2. CloudFormation → *Create stack* → *Upload a template file* → `aws-pilot/infra/cloudformation/00-bootstrap.yaml`.
   - Nome da stack: `jairos-pilot-bootstrap`.
   - `GitHubRepository` = `jairpimentasouza-web/jair-os`.
   - `CreateGitHubOidcProvider` = `true`. Use `false` se a conta já tem o provedor `token.actions.githubusercontent.com`.
   - `BudgetEmail` = seu e-mail. `MonthlyBudgetUsd` = `10`. `MaxPilotAgeHours` = `8`.
   - Marque *I acknowledge that AWS CloudFormation might create IAM resources with custom names*.
3. O que a stack cria (sem custo fixo relevante):
   - o provedor OIDC;
   - quatro papéis: inventário, deploy, teardown e execução do CloudFormation, este preso ao permissions boundary `jairos-pilot-boundary`;
   - o ECR privado `jairos-pilot`, com tags imutáveis e scan;
   - o bucket de evidências, com retenção de 90 dias;
   - o Budget, que **alerta, mas não corta**;
   - a Lambda **reaper**, que roda a cada 15 minutos e não depende desta conversa.

## 2. GitHub (uma vez)

- *Settings → Secrets and variables → Actions → Variables*:
  - `AWS_PILOT_ACCOUNT_ID` = ID da conta (12 dígitos);
  - `AWS_PILOT_REGION` = `us-east-1`.
  - Nenhum segredo é necessário.
- *Settings → Environments*:
  - `aws-pilot-inventory`, sem revisor;
  - `aws-pilot-deploy`, **com você como revisor obrigatório** e branch `main`;
  - `aws-pilot-teardown`, sem revisor, para o encerramento nunca ficar travado.
- (Feito: o código já está em `main`, onde valem a confiança OIDC e o agendamento.)

## 3. IROS: ligar o worker e a capacidade

1. Libere uma vaga de Edge Function: remova uma função obsoleta que você escolher ou faça upgrade. Depois publique `aws-pilot/iros/edge/jair-os-aws-pilot-worker/index.ts` com `verify_jwt=false`. O worker verifica o JWT OIDC do GitHub por conta própria: emissor, audiência `jair-os-aws-pilot`, repositório, workflow em `main` e recusa de `pull_request`.
2. (Mudança já aprovada.) Habilite as ações **uma por vez**, começando por `aws.pilot.inventory.read.v1` e `aws.pilot.teardown.v1`.

## 4. Validação gratuita (sem recurso pago)

- Pelo IROS: despache `aws.pilot.inventory.read.v1` com `{"run_id":"h1","region":"us-east-1"}`. O agendamento, aos minutos :11 e :41 de cada hora, reivindica o job e devolve `inventory.json` com:
  - a identidade STS;
  - os outputs do bootstrap;
  - a checagem de conflito de CIDR;
  - a versão do EKS em suporte padrão;
  - o acesso ao modelo do Bedrock;
  - o frescor do reaper.
- Ou, manualmente, no GitHub: *Actions → aws-pilot → Run workflow → operation=inventory*. O disparo manual só aceita `inventory` e `teardown`. Operações pagas só entram pelo IROS.

## 5. Janela paga curta (precisa da sua aprovação no IROS)

1. Despache `aws.pilot.provision.v1` com `{"run_id":"h1","region":"us-east-1","ttl_hours":3}`. A ação exige aprovação: o action-bus cria um `approval_requests`, e o job só fica `dispatched` depois que você aprova. O GitHub ainda pede sua aprovação no environment `aws-pilot-deploy`. O fluxo:
   - cria a stack `jairos-pilot-h1` com as tags `jairos:pilot`, `jairos:run-id` e `jairos:expires-at`;
   - a stack leva VPC em 2 AZs, EKS com endpoint privado, RDS isolado e o executor CodeBuild dentro da VPC;
   - constrói a imagem, faz push com tag imutável e confere que o digest local é igual ao do ECR e ao dos pods;
   - instala o LBC, cria o ALB e coloca o CloudFront na frente, com HTTPS e certificado válido;
   - faz os testes negativos (ALB:80, RDS:5432 e EKS:443 inacessíveis de fora).
2. Despache `aws.pilot.test.v1`. Ele roda a demo 1 (apaga um pod e mede a recuperação) e a demo 2 (carga limitada e HPA), com dados de antes, durante e depois.
3. Bedrock, opcional: você liga `cost_governor.exception.aws_pilot_bedrock.v1` (`enabled=true`, `expires_at` em poucas horas, `approved_by`). Depois despache `aws.pilot.bedrock.invoke.v1`. O fluxo liga o Bedrock, faz 1 chamada, volta `BedrockEnabled=false` e entrega `request_id` e tokens.
4. Despache `aws.pilot.teardown.v1`, ou deixe o TTL vencer. A ordem é Ingress/ALB → edge (CloudFront) → stack do piloto. Depois vem a lista de residuais: NAT, EIP, volumes, RDS, snapshots e log groups.

Rollback de imagem: a anotação `jairos.dev/image-digest` guarda o digest anterior. Reaplicar o deploy com aquele digest volta a versão, e o ECR mantém as 5 últimas.

## 6. Encerramento automático (independe desta conversa)

- **Reaper (Lambda, a cada 15 minutos)**: apaga toda stack `jairos-pilot-*` vencida (`jairos:expires-at`), sem tag válida ou com mais de `MaxPilotAgeHours`. Antes, remove CloudFront, ALB, TG e SG criados pelo LBC.
- **Watchdog (GitHub, a cada 30 minutos)**: confere se o reaper está vivo e se ficou stack vencida. Se ficou, invoca o reaper pelo papel de teardown.
- **Budget**: só alerta. **Não é teto rígido.**

## 7. O que fica depois do teardown (de propósito)

- O ECR `jairos-pilot`, com no máximo 5 imagens (~0,06 GB cada, cerca de US$ 0,006 por mês por imagem).
- O bucket de evidências: JSON pequeno, expira em 90 dias.
- O log group `/jairos-pilot/reaper` (14 dias) e a stack bootstrap.
- Para remover tudo: esvazie o ECR e o bucket e apague `jairos-pilot-bootstrap`.
- O RDS é apagado **sem snapshot final**, porque só tem dados fictícios, e os backups automáticos são removidos junto.
