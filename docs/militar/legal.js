/* Termos de uso e Política de privacidade. Os dados de quem vende vêm do painel Vendas (v). */
window.LEGAL = (() => {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const REEMBOLSO = 'https://reembolso.kiwify.com.br/';
const link = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
const quem = v => v.nome ? `${esc(v.nome)}${v.documento ? `, CPF/CNPJ ${esc(v.documento)}` : ''}${v.endereco ? `, ${esc(v.endereco)}` : ''}` : '';
const contato = v => v.email ? `<a href="mailto:${esc(v.email)}">${esc(v.email)}</a>` : 'o e-mail de atendimento, que será publicado aqui antes da abertura das assinaturas';
return {
  REEMBOLSO,
  rodape: v => v.nome ? `${quem(v)}${v.email ? ` · ${contato(v)}` : ''}` : '',
  termos: v => `<h2 tabindex="-1" id="titulo">Termos de uso</h2><p class="sobre">Versão de 21/12/2026</p>
<h3>1. Quem oferece o serviço</h3><p>${quem(v) ? `O Treino EsPCEx é oferecido por ${quem(v)}.` : 'A identificação completa de quem oferece o serviço será publicada aqui antes da abertura das assinaturas.'} Atendimento: ${contato(v)}.</p>
<h3>2. O que é o Treino EsPCEx</h3><p>Uma plataforma de estudo pela internet, com questões, correção comentada, simulados e acompanhamento de desempenho. As questões são autorais, escritas no estilo da prova. Não são questões oficiais, e o serviço não tem vínculo com o Exército nem com qualquer banca. Estudar aqui não garante aprovação.</p>
<h3>3. Conta</h3><p>A conta é pessoal. Informe dados verdadeiros e não compartilhe sua senha. Se você tem menos de 18 anos, use o site com autorização de quem é responsável por você. A assinatura deve ser feita por essa pessoa.</p>
<h3>4. Assinatura e preço</h3><p>O plano gratuito dá acesso a uma parte das questões. A assinatura libera todas as questões publicadas enquanto estiver ativa. O preço e a duração de cada plano aparecem antes da compra. O pagamento é processado pela Kiwify.</p>
<p>A assinatura renova no fim de cada período, pelo preço contratado, até ser cancelada.</p>
<h3>5. Cancelamento</h3><p>Você cancela quando quiser, pelo botão de gerenciar assinatura no e-mail “Pagamento de assinatura aprovado”, enviado pela Kiwify, ou pelo nosso atendimento. O cancelamento impede novas cobranças, e o acesso continua até o fim do período já pago.</p>
<h3>6. Arrependimento e devolução</h3><p>Você pode desistir em até 7 dias corridos depois da compra e receber de volta tudo o que pagou, sem precisar explicar o motivo (art. 49 do Código de Defesa do Consumidor). Peça em ${link(REEMBOLSO, 'reembolso.kiwify.com.br')}, com o e-mail usado na compra, ou pelo nosso atendimento. Com a devolução, o acesso de assinante termina.</p>
<p>Cancelar e pedir devolução são pedidos diferentes: só cancelar não devolve o valor pago.</p>
<h3>7. Uso do conteúdo</h3><p>As questões e resoluções são para o seu estudo. Não é permitido copiar o banco de questões, revender ou publicar o conteúdo, nem usar programas para extraí-lo.</p>
<h3>8. Erros e interrupções</h3><p>Se encontrar um erro em uma questão, avise pelo atendimento. Corrigimos a questão e refazemos a correção das respostas já dadas. O site pode ficar fora do ar por manutenção ou falha técnica. Isso não reduz os seus direitos de consumidor.</p>
<h3>9. Mudanças</h3><p>Se estes termos mudarem de forma importante, avisaremos por e-mail ou no site antes de a mudança valer. O período já pago segue as condições da contratação.</p>
<h3>10. Lei aplicável</h3><p>Valem as leis brasileiras. Você pode recorrer ao foro do seu domicílio.</p>`,
  privacidade: v => `<h2 tabindex="-1" id="titulo">Política de privacidade</h2><p class="sobre">Versão de 21/12/2026</p>
<h3>1. Quem responde pelos seus dados</h3><p>${quem(v) ? `O controlador é ${quem(v)}.` : 'A identificação completa do controlador será publicada aqui antes da abertura das assinaturas.'} Pedidos sobre privacidade: ${contato(v)}.</p>
<h3>2. Dados que usamos</h3><ul>
<li><strong>Conta:</strong> nome, e-mail, senha (guardada só em forma cifrada) e o concurso que você escolher.</li>
<li><strong>Estudo:</strong> respostas, tempo por questão, simulados e desempenho.</li>
<li><strong>Assinatura:</strong> e-mail usado na compra, plano, situação e data de fim do acesso. Quem recebe CPF, telefone e dados do cartão é a Kiwify, que os trata pela política dela. Esses dados não são guardados neste site.</li>
<li><strong>Técnicos:</strong> endereço IP e registros de acesso, usados para segurança e funcionamento.</li></ul>
<p>Quem treina sem conta não tem as respostas guardadas.</p>
<h3>3. Para que usamos</h3><p>Para manter sua conta, corrigir as questões, mostrar seu desempenho e liberar a assinatura (execução do contrato), para proteger o site (legítimo interesse) e para cumprir obrigações legais. Não vendemos seus dados nem mostramos anúncios.</p>
<h3>4. Quem trata dados para nós</h3><ul><li>Supabase: banco de dados e login.</li><li>GitHub Pages: hospedagem do site.</li><li>Kiwify: pagamentos.</li><li>Google Fonts e Cloudflare (cdnjs): entregam a fonte e o programa que desenha as fórmulas e recebem o seu IP.</li></ul>
<p>Alguns desses serviços guardam dados fora do Brasil.</p>
<h3>5. Por quanto tempo</h3><p>Enquanto a conta existir. Em “Conta”, você apaga respostas, simulados e perfil na hora. Para excluir também o login, escreva para o atendimento. Registros de compra ficam guardados pelo prazo que a lei exigir.</p>
<h3>6. Armazenamento no aparelho</h3><p>O site guarda no navegador apenas o necessário para manter você conectado e continuar uma compra. Não usa cookies de publicidade.</p>
<h3>7. Adolescentes</h3><p>Parte de quem se prepara para concursos militares tem menos de 18 anos. Pedimos o mínimo de dados e não fazemos publicidade dirigida. Mães, pais e responsáveis podem pedir acesso ou exclusão pelo atendimento.</p>
<h3>8. Seus direitos</h3><p>Pela Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode pedir acesso, correção, cópia ou exclusão dos seus dados e tirar dúvidas sobre o uso deles. Também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>`
};
})();
