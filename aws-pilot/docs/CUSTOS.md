# Piloto AWS: custo estimado vs observado

**Tudo aqui é ESTIMATIVA.** Os números vêm da lista de preços pública e oficial da AWS: as ofertas `pricing.us-east-1.amazonaws.com/offers/v1.0/aws/<Serviço>/current/<região>/index.json`, a oferta AmazonEC2 completa lida em streaming e o mapa público de preços de EC2. Para regenerar:

```bash
python3 aws-pilot/scripts/estimate_cost.py PASTA_DE_PRECOS --horas 3 --saida aws-pilot/evidence/custos-estimativa.json
```

**Custo observado: US$ 0,00.** Nenhum recurso foi criado na AWS, porque não há conta de destino configurada. O custo observado só existe depois, no Cost Explorer e na fatura, que atrasam até 24 h.
Os créditos AWS não puderam ser consultados (é preciso a conta). Verifique em *Billing → Credits* antes da janela paga. Créditos costumam cobrir EKS, EC2, RDS e NAT, mas confira as exclusões.

## Janela paga (us-east-1, 2 nós t3.medium)

| Item | US$/h | Fonte |
|---|---:|---|
| EKS plano de controle (suporte padrão) | 0,100 | AmazonEKS perCluster |
| 2× EC2 t3.medium | 0,0832 | mapa de preços EC2 |
| EBS gp3 2×20 GB | 0,0044 | AmazonEC2 `EBS:VolumeUsage.gp3` (US$ 0,08/GB-mês) |
| NAT Gateway (1 AZ) | 0,045 | AmazonEC2 `NatGateway-Hours` |
| 3 IPv4 públicos (NAT + 2 do ALB) | 0,015 | AmazonVPC `PublicIPv4:InUseAddress` |
| ALB + 1 LCU | 0,0305 | AWSELB (0,0225 + 0,008) |
| RDS db.t4g.micro PostgreSQL Single-AZ | 0,016 | AmazonRDS |
| RDS gp3 20 GB | 0,0032 | AmazonRDS `GP3-Storage` (US$ 0,115/GB-mês) |
| Secrets Manager (senha admin do RDS) | 0,0005 | AWSSecretsManager (US$ 0,40/mês) |
| **Total por hora** | **≈ 0,298** | |

| Item único | US$ | Fonte |
|---|---:|---|
| CodeBuild ~40 min (general1.small) | 0,20 | **não verificado** (tabela pública CodeBuild) |
| Dados via NAT ~3 GB (imagens, pacotes) | 0,135 | `NatGateway-Bytes` US$ 0,045/GB |
| CloudWatch Logs ~0,3 GB (auditoria EKS, executor) | 0,15 | US$ 0,50/GB ingerido |
| CloudFront | 0,00 | nível gratuito permanente (1 TB e 10 milhões de requisições/mês) |
| Bedrock Nova Micro, 1 chamada (~150 tokens de entrada, 60 de saída) | 0,00001 | entrada US$ 0,035/M, saída US$ 0,14/M |

- **Janela de 3 h: ≈ US$ 1,38.**
- **Esquecido por 24 h: ≈ US$ 7,63**. É o pior caso realista se o reaper falhar e o watchdog também.
- **Residual por mês depois do teardown: ≈ US$ 0,01** (ECR ~0,1 GB; S3 de evidências e Lambda do reaper dentro do nível gratuito).

### Riscos de custo que o desenho evita

- **Suporte estendido do EKS custaria US$ 0,60/h**, seis vezes mais. O inventário escolhe a versão mais nova em `STANDARD_SUPPORT`.
- **NAT vs endpoints de interface:**
  - 1 NAT em 1 AZ custa US$ 0,045/h. Os 9 endpoints necessários (ecr.api, ecr.dkr, sts, eks-auth, ec2, elasticloadbalancing, logs, bedrock-runtime, secretsmanager) em 2 AZs custariam US$ 0,18/h.
  - Mesmo com endpoints, o executor ainda precisa sair para o GitHub, para os charts do Helm e para o dnf. Então o NAT continua.
  - Escolha: **1 NAT em 1 AZ**. É uma economia aceitável para homologação, mas não é alta disponibilidade.
  - O banco fica em sub-rede isolada **sem rota de saída**. O S3 usa endpoint *gateway*, que é gratuito.
- **IPv4 público custa US$ 0,005/h cada**. Só o NAT e o ALB têm IP público; nós, pods e RDS ficam sem.

## sa-east-1 (São Paulo), para comparação

US$ 0,436/h e janela de 3 h de **≈ US$ 2,18**: 24 h saem a ≈ US$ 11,34. O NAT custa o dobro (US$ 0,093/h e US$ 0,093/GB), e EC2 e RDS também são mais caros.
O **Nova Micro não aparece na oferta do Bedrock de sa-east-1**. Usá-lo exigiria inferência entre regiões.
**Recomendação: us-east-1.**

## Budget não é teto

O AWS Budgets **só envia alerta**: não para recursos nem limita a cobrança. O teto real é o **encerramento automático**:

- a tag `jairos:expires-at` (TTL de 1 a 8 h, validado pelo contrato da ação);
- o reaper a cada 15 min, com idade máxima de 8 h mesmo se a tag for adulterada;
- o watchdog do GitHub a cada 30 min;
- o teardown explícito.
