# Caderninho do fiado (nome provisório)

Caderninho digital de fiado para comércio de bairro e autônomos das classes C/D.
Ele substitui o caderno de papel e cobra com educação pelo WhatsApp, com Pix.

## Por que este produto

Oportunidades avaliadas em 21/12/2026, em ordem de prioridade:

1. **Fiado e cobrança pelo WhatsApp** (este app). Nos negócios de favela, menos de 30% aceitam cartão. O Pix é o meio de pagamento dominante nas classes C/D, e 25% dos pequenos negócios ainda controlam as contas em caderno.
2. **MEI em dia**: lembrete do DAS, controle do teto e declaração anual. Atende o mesmo cliente e entra como segundo módulo.
3. **"Quanto sobrou hoje"** para entregadores e motoristas de aplicativo.
4. **Agenda e cobrança** para beleza e alimentação: mercado concorrido, só entra se for bem mais simples.
5. **Conferência do split payment** para escritórios de contabilidade: fica para o 2º semestre de 2027, quando o split começa (opcional e só entre empresas).

Os apps de fiado que já existem (Fiado Fácil, Pindureta, Minha Loja) exigem baixar o app e lembrar de cobrar.
O diferencial aqui: a cobrança sai pronta no WhatsApp e no dia em que o cliente recebe. O cliente ganha um extrato com Pix, e nada precisa ser instalado.

## O que já funciona (versão 0.1)

- Anotar fiado em 3 toques, com soma rápida (+2, +5, +10…), e registrar pagamento total ou parcial.
- Total na rua, quem está devendo, histórico por cliente, busca e "desfazer" em toda alteração.
- **Cobrar hoje**: sugere só quem já passou do dia em que recebe (dia do mês, dia 5 e 20, ou toda sexta). O intervalo mínimo entre lembretes é de 3 dias, em respeito ao art. 42 do Código de Defesa do Consumidor (cobrança sem constranger).
- Mensagem educada pronta no WhatsApp (link `wa.me`): sai do número do próprio comerciante, sem custo e sem risco de banimento.
- **Extrato do cliente** com Pix copia-e-cola (BR Code estático com valor, CRC conferido com o exemplo do manual do Banco Central).
  - Os dados vão no próprio link, depois do `#`: não passam por servidor.
- O Pix cai direto na chave do comerciante. O app **nunca toca no dinheiro**, o que dispensa autorização do Banco Central.
- Funciona sem internet. Os dados ficam no aparelho (localStorage), com backup por texto ou arquivo.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Página e estilos |
| `core.js` | Lógica pura: dinheiro, datas, saldo, quem cobrar, Pix, extrato, mensagem |
| `app.js` | Telas e interação |
| `test/core.test.js` | Testes da lógica: `node --test fiado/test/core.test.js` |

Para rodar: sirva a pasta em qualquer hospedagem estática com HTTPS.
O link do extrato usa o endereço onde o app está publicado. Se ele estiver dentro de outra página, informe o endereço em Ajustes.

## Próximos passos

1. **Validação (2 semanas)**: 15 a 20 entrevistas com comerciantes no Rio, mais 5 comerciantes usando o app.
   - Meta: pelo menos 3 de 5 aceitando pagar.
2. Hospedagem própria com HTTPS e domínio, para o link do extrato.
3. Lançar por áudio ou mensagem pelo bot do WhatsApp (API oficial da Meta, exige MEI e verificação da empresa).
4. Baixa automática do Pix (Asaas ou similar, cerca de R$ 1,99 por Pix) e Pix Automático para cliente fixo.
5. Calendário do Bolsa Família nos dias de cobrança.
6. Módulo MEI em dia.

Não fazer: emprestar dinheiro ou dar crédito, que é atividade regulada; nem expor devedor em grupo.
