# aws-pilot: homologação AWS do Jair OS

Piloto curto e autodestrutivo: EKS privado, RDS PostgreSQL isolado e ALB/CloudFront com HTTPS. A aplicação resume aulas **fictícias**. Tudo é comandado pelo IROS.
Leia primeiro [docs/RUNBOOK.md](docs/RUNBOOK.md) (passo a passo e estado) e [docs/CUSTOS.md](docs/CUSTOS.md) (estimativa e teto).

| Pasta | Conteúdo |
|---|---|
| `app/` | serviço `jairos_pilot`: números só do banco, gerador determinístico, local ou Bedrock, verificação dos números; 31 testes |
| `sql/` | papéis (admin ≠ `pilot_app` somente leitura via IAM), schema e 3 aulas fictícias |
| `infra/cloudformation/` | `00-bootstrap` (OIDC, papéis, boundary, ECR, evidências, budget, reaper), `10-pilot` (VPC, EKS, RDS, executor), `20-edge` (CloudFront) |
| `k8s/` | Deployment com probes, recursos, HPA, PDB e Ingress do ALB, com a imagem sempre por digest |
| `executor/` | `gha.sh` (GitHub Actions) e `run_phase.sh` (CodeBuild dentro da VPC), `demos.py`, `iros.py` (claim/complete no worker) |
| `iros/` | migração que registrou a capacidade (ações desabilitadas) e o worker OIDC (Edge Function) |
| `scripts/` | `render_k8s.py`, `estimate_cost.py`, `validar_local.sh` |
| `evidence/` | resultados locais: validação, resumo das aulas, imagem OCI, estado do IROS, custos |

Validação gratuita, sem AWS:

```bash
FERRAMENTAS=... VENV=... PG_ENV=... TLS=... bash aws-pilot/scripts/validar_local.sh
```
