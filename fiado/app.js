/* Caderninho — interface. Depende de core.js (window.Core).
   Os dados ficam neste aparelho (localStorage) e podem ser copiados como backup. */
{
  const C = window.Core;
  const KEY = 'caderninho.v1';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hoje = () => C.ymd(new Date());
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const diaRel = n => { const d = new Date(); d.setDate(d.getDate() + n); return C.ymd(d); };

  let DB = null;
  const state = { view: 'caderno', cliente: null, busca: '', extrato: null };
  const undo = [];

  /* ---------- dados ---------- */
  function exemplo() {
    const cli = (nome, fone, dia) => ({ id: uid(), nome, fone, dia, cobradoEm: null });
    const a = cli('Dona Cida Ferreira', '(21) 95555-0101', { t: 'mes', d: 5 });
    const b = cli('Seu Juarez', '(21) 95555-0102', { t: 'sexta' });
    const c = cli('Carla da esquina', '(21) 95555-0103', { t: 'quinzena' });
    const d = cli('Marcos motoboy', '(21) 95555-0104', { t: 'nenhum' });
    const e = cli('Patrícia', '', { t: 'mes', d: 10 });
    let ts = 1;
    const l = (cid, dias, tipo, cents, desc) => ({ id: uid(), cid, tipo, cents, desc, data: diaRel(dias), ts: ts++ });
    return {
      exemplo: true,
      cfg: { negocio: 'Mercearia da Esquina', nome: 'Antonio Silva', cidade: 'Rio de Janeiro', tipo: 'email', chave: 'pix@exemplo.com', base: '' },
      clientes: [a, b, c, d, e],
      lanc: [
        l(a.id, -24, 'f', 4500, 'Compras do mês'), l(a.id, -18, 'p', 4500, ''), l(a.id, -16, 'f', 3890, 'Arroz, feijão e óleo'), l(a.id, -12, 'f', 1250, 'Pão e leite'),
        l(b.id, -9, 'f', 3200, 'Cerveja e tira-gosto'), l(b.id, -3, 'f', 1100, 'Refrigerante 2 L'),
        l(c.id, -8, 'f', 5490, 'Fralda e leite'), l(c.id, -4, 'p', 2000, ''),
        l(d.id, -10, 'f', 1800, 'Lanche'),
        l(e.id, -30, 'f', 2000, 'Café e açúcar'), l(e.id, -25, 'p', 2000, '')
      ]
    };
  }
  const vazio = () => ({ exemplo: false, cfg: { negocio: '', nome: '', cidade: 'Rio de Janeiro', tipo: 'tel', chave: '', base: '' }, clientes: [], lanc: [] });
  function valido(o) { return o && Array.isArray(o.clientes) && Array.isArray(o.lanc) && o.cfg && typeof o.cfg === 'object'; }
  function carregar(snap) {
    try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (valido(o)) return o; } catch (e) { }
    if (snap && valido(snap.db)) return snap.db;
    return exemplo();
  }
  function salvar() {
    try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { }
  }
  function mudar(msg, fn) {
    undo.push(JSON.stringify(DB)); if (undo.length > 30) undo.shift();
    fn(); salvar(); render(); aviso(msg, true);
  }
  const lancsDe = cid => DB.lanc.filter(l => l.cid === cid);
  const cliente = cid => DB.clientes.find(c => c.id === cid);
  const saldoDe = cid => C.saldo(lancsDe(cid));
  const porNome = nome => DB.clientes.find(c => c.nome.trim().toLowerCase() === nome.trim().toLowerCase());
  function diaTexto(d) {
    if (!d || d.t === 'nenhum') return 'sem dia de pagamento';
    if (d.t === 'mes') return 'recebe todo dia ' + d.d;
    if (d.t === 'quinzena') return 'recebe dia 5 e dia 20';
    return 'recebe toda sexta';
  }
  function aCobrar() {
    const h = hoje();
    return DB.clientes.map(c => ({ c, motivo: C.motivoCobrar(c, lancsDe(c.id), h), s: saldoDe(c.id) }))
      .filter(x => x.motivo).sort((a, b) => b.s - a.s);
  }

  /* ---------- link do extrato e WhatsApp ---------- */
  function emArtefato() {
    try { if (window.top !== window.self) return true; } catch (e) { return true; }
    return /claude\.ai$|claudeusercontent\.com$/.test(location.hostname);
  }
  function baseLink() {
    const b = (DB.cfg.base || '').trim();
    if (/^https:\/\/\S+$/.test(b)) return b.replace(/#.*$/, '');
    if (!emArtefato() && /^https?:$/.test(location.protocol)) return location.origin + location.pathname;
    return null;
  }
  function extratoDe(c) { return C.montarExtrato(DB.cfg, c, lancsDe(c.id), hoje()); }
  function linkExtrato(c) { const b = baseLink(); return b ? b + '#' + C.codificarExtrato(extratoDe(c)) : null; }
  function hrefCobrar(c) { return C.linkWhats(c.fone, C.mensagemCobranca(DB.cfg, c, saldoDe(c.id), linkExtrato(c))); }

  /* ---------- cabeçalho ---------- */
  function cabecalho() {
    const devendo = DB.clientes.filter(c => saldoDe(c.id) > 0);
    const rua = devendo.reduce((t, c) => t + saldoDe(c.id), 0);
    const n = aCobrar().length;
    $('neg').textContent = DB.cfg.negocio || '';
    $('figs').innerHTML = [
      ['big', C.fmt(rua), 'na rua'],
      ['', devendo.length, devendo.length === 1 ? 'cliente devendo' : 'clientes devendo'],
      ['', n, 'para cobrar hoje']
    ].map(([k, b, s]) => `<div class="fig ${k}"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
    $('nbadge').hidden = !n; $('nbadge').textContent = n;
    document.querySelectorAll('#nav a').forEach(a => a.toggleAttribute('aria-current', a.dataset.v === state.view && !state.cliente));
    document.querySelectorAll('#nav a').forEach(a => { if (a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'page'); });
  }

  /* ---------- telas ---------- */
  function linhaCliente(c) {
    const s = saldoDe(c.id), ab = C.emAberto(lancsDe(c.id)), ult = ab[ab.length - 1];
    const info = s > 0 ? 'desde ' + C.dataCurta(ab[0].data) + (ult && ult.desc ? ' · ' + ult.desc : '') : 'em dia';
    return `<button type="button" class="row" data-c="${esc(c.id)}"><span class="who"><b>${esc(c.nome)}</b><small>${esc(info)}</small></span><span class="val ${s > 0 ? 'deve' : 'emdia'}">${esc(C.fmt(Math.max(s, 0)))}</span></button>`;
  }
  function telaCaderno() {
    const q = state.busca.trim().toLowerCase();
    const lista = DB.clientes.filter(c => !q || c.nome.toLowerCase().includes(q));
    const dev = lista.filter(c => saldoDe(c.id) > 0).sort((a, b) => saldoDe(b.id) - saldoDe(a.id));
    const ok = lista.filter(c => saldoDe(c.id) <= 0).sort((a, b) => a.nome.localeCompare(b.nome));
    return (DB.exemplo ? `<div class="note ex"><span>Você está vendo <b>dados de exemplo</b>.</span><button type="button" class="btn small" data-a="zerar">Começar meu caderno</button></div>` : '') +
      `<label for="busca">Procurar cliente</label><input id="busca" type="search" placeholder="Nome do cliente" value="${esc(state.busca)}" autocomplete="off">` +
      `<section class="folha"><h2>Devendo</h2>${dev.map(linhaCliente).join('') || `<p class="empty">${DB.clientes.length ? 'Ninguém devendo. Que beleza!' : 'Nenhum fiado anotado ainda. Toque em “+ Anotar fiado”.'}</p>`}</section>` +
      (ok.length ? `<section class="folha"><h2>Em dia</h2>${ok.map(linhaCliente).join('')}</section>` : '');
  }
  function telaCliente(c) {
    const ls = lancsDe(c.id).slice().sort((a, b) => a.data < b.data ? 1 : a.data > b.data ? -1 : b.ts - a.ts);
    const s = saldoDe(c.id);
    const linhas = ls.map(l => `<div class="row"><span class="who"><b>${esc(l.desc || (l.tipo === 'f' ? 'Fiado' : 'Pagamento'))}</b><small>${esc(C.dataCurta(l.data))} · ${l.tipo === 'f' ? 'levou' : 'pagou'}</small></span><span class="val ${l.tipo === 'f' ? 'deve' : 'pago'}">${l.tipo === 'f' ? '' : '− '}${esc(C.fmt(l.cents))}</span><button type="button" class="btn small danger" data-a="apagar" data-l="${esc(l.id)}" aria-label="Apagar lançamento">Apagar</button></div>`).join('');
    return `<button type="button" class="back" data-a="voltar">← Voltar ao caderno</button>
      <div class="card"><h3>${esc(c.nome)}</h3><p class="hint">${esc(c.fone || 'sem WhatsApp')} · ${esc(diaTexto(c.dia))}${c.cobradoEm ? ' · cobrado em ' + esc(C.dataCurta(c.cobradoEm)) : ''}</p>
        <div class="saldo"><span>${s > 0 ? 'Deve' : 'Em dia'}</span><span class="val ${s > 0 ? 'deve' : 'emdia'}">${esc(C.fmt(Math.max(s, 0)))}</span></div>
        ${s < 0 ? `<p class="hint">Tem ${esc(C.fmt(-s))} de crédito (pagou a mais).</p>` : ''}
        <div class="actions">
          <button type="button" class="btn primary" data-a="fiado">+ Anotar fiado</button>
          <button type="button" class="btn" data-a="pagar" ${s > 0 ? '' : 'disabled'}>Recebi pagamento</button>
        </div>
        ${s > 0 ? `<div class="actions"><a class="btn whats" data-a="cobrar" data-c="${esc(c.id)}" href="${esc(hrefCobrar(c))}" target="_blank" rel="noopener">Cobrar no WhatsApp</a><button type="button" class="btn" data-a="extrato">Ver extrato do cliente</button></div>` : ''}
        <div class="actions"><button type="button" class="btn small" data-a="editar">Editar cliente</button><button type="button" class="btn small danger" data-a="excluir">Excluir cliente</button></div>
      </div>
      <section class="folha"><h2>Histórico</h2>${linhas || '<p class="empty">Sem lançamentos.</p>'}</section>`;
  }
  function telaCobrar() {
    const lista = aCobrar();
    return `<div class="note">O caderninho só sugere quem já passou do dia em que costuma receber, e nunca mais de uma cobrança a cada ${C.INTERVALO_MIN} dias. Cobre sempre em conversa particular, com educação: a lei proíbe expor ou constranger quem deve.</div>
      <section class="folha"><h2>Para cobrar hoje</h2>${lista.map(({ c, motivo, s }) => `<div class="row"><span class="who"><b>${esc(c.nome)}</b><small>${esc(motivo)}</small></span><span class="val deve">${esc(C.fmt(s))}</span></div><div class="row" style="min-height:0;padding-top:0"><a class="btn whats small" data-a="cobrar" data-c="${esc(c.id)}" href="${esc(hrefCobrar(c))}" target="_blank" rel="noopener">Cobrar no WhatsApp</a><button type="button" class="btn small" data-c="${esc(c.id)}" data-a="abrir">Ver conta</button></div>`).join('') || '<p class="empty">Ninguém para cobrar hoje.</p>'}</section>`;
  }
  function telaAjustes() {
    const f = DB.cfg, artefato = emArtefato();
    const tipos = [['tel', 'Celular'], ['cpf', 'CPF'], ['cnpj', 'CNPJ'], ['email', 'E-mail'], ['aleatoria', 'Chave aleatória']];
    return `<form class="card" id="fcfg"><h3>Seu negócio e seu Pix</h3>
      <label for="cNeg">Nome do negócio</label><input id="cNeg" value="${esc(f.negocio)}" placeholder="Ex.: Mercearia da Esquina">
      <div class="two"><div><label for="cNome">Nome de quem recebe o Pix</label><input id="cNome" value="${esc(f.nome)}" autocomplete="name"></div>
      <div><label for="cCidade">Cidade</label><input id="cCidade" value="${esc(f.cidade)}"></div></div>
      <div class="two"><div><label for="cTipo">Tipo de chave Pix</label><select id="cTipo">${tipos.map(([v, t]) => `<option value="${v}" ${f.tipo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label for="cChave">Chave Pix</label><input id="cChave" value="${esc(f.chave)}" autocomplete="off"></div></div>
      <p class="err" id="cErr"></p>
      <label for="cBase">Endereço público do app (opcional)</label><input id="cBase" value="${esc(f.base)}" placeholder="https://..." inputmode="url">
      <p class="hint">É o endereço onde este app está publicado. Com ele, a cobrança leva um link de extrato com o Pix. Sem ele, a mensagem leva só a chave Pix.</p>
      <div class="actions"><button class="btn primary" type="submit">Salvar ajustes</button><button class="btn" type="button" data-a="testarpix">Copiar Pix de teste (R$ 1,00)</button></div>
      <p class="hint">Cole o Pix de teste no app do seu banco: ele deve mostrar o seu nome e R$ 1,00. Não precisa pagar.</p></form>
      <div class="card"><h3>Backup</h3><p class="hint">Os dados ficam só neste aparelho. Faça backup toda semana e guarde no seu WhatsApp ou e-mail.</p>
        <div class="actions"><button type="button" class="btn" data-a="copiarbkp">Copiar backup</button>${artefato ? '' : '<button type="button" class="btn" data-a="baixarbkp">Baixar arquivo de backup</button>'}</div>
        <label for="rTxt">Restaurar backup</label><textarea id="rTxt" placeholder="Cole aqui o texto do backup"></textarea>
        <label for="rFile">ou escolha o arquivo</label><input id="rFile" type="file" accept=".json,application/json,text/plain">
        <div class="actions"><button type="button" class="btn" data-a="restaurar">Restaurar</button></div><p class="err" id="rErr"></p></div>
      <div class="card"><h3>Recomeçar</h3><div class="actions"><button type="button" class="btn danger" data-a="zerar">Apagar tudo e começar do zero</button><button type="button" class="btn small" data-a="exemplo">Ver dados de exemplo</button></div></div>`;
  }
  function telaExtrato(ex, previa) {
    const s = ex.s;
    const pix = ex.p && s > 0 ? C.pixCopiaECola({ chave: ex.p.k, tipo: ex.p.t, nome: ex.p.r, cidade: ex.p.ci }, s) : '';
    const linhas = (ex.i || []).map(([data, tipo, cents, desc]) => `<div class="row"><span class="who"><b>${esc(desc || (tipo === 'f' ? 'Compra' : 'Pagamento'))}</b><small>${esc(C.dataCurta(data))}</small></span><span class="val ${tipo === 'f' ? 'deve' : 'pago'}">${tipo === 'f' ? '' : '− '}${esc(C.fmt(cents))}</span></div>`).join('');
    return (previa ? `<button type="button" class="back" data-a="voltarcli">← Voltar</button><div class="note">Prévia do que o cliente vê ao abrir o link.${baseLink() ? '' : ' Para enviar este extrato por link, informe o endereço público do app em Ajustes.'}</div>` : '') +
      `<div class="card"><h3>Extrato de ${esc(ex.c)}</h3><p class="hint">${esc(ex.n || '')} · atualizado em ${esc(C.dataCurta(ex.h))}</p>
        <div class="saldo"><span>${s > 0 ? 'Total em aberto' : 'Tudo pago'}</span><span class="val ${s > 0 ? 'deve' : 'emdia'}">${esc(C.fmt(Math.max(s, 0)))}</span></div>
        ${pix ? `<div class="actions"><button type="button" class="btn primary" data-a="copiarpix">Copiar código Pix de ${esc(C.fmt(s))}</button></div><p class="hint">Abra o app do seu banco, escolha “Pix copia e cola” e cole o código.</p><code class="pix" id="pixcode">${esc(pix)}</code>` : ''}
      </div>
      <section class="folha"><h2>O que está em aberto</h2>${ex.x ? `<p class="empty">e mais ${esc(ex.x)} lançamentos anteriores</p>` : ''}${linhas || '<p class="empty">Nada em aberto.</p>'}</section>
      <p class="hint">Se você já pagou, desconsidere. Dúvidas, fale direto com ${esc(ex.n || 'a loja')}.</p>`;
  }

  function render() {
    if (state.extrato && !state.extrato.previa) { // modo cliente: só o extrato
      document.body.classList.add('extrato');
      $('nav').hidden = true; $('fab').hidden = true;
      $('neg').textContent = state.extrato.ex.n || '';
      $('figs').innerHTML = '';
      $('main').innerHTML = telaExtrato(state.extrato.ex, false);
      return;
    }
    cabecalho();
    const c = state.cliente && cliente(state.cliente);
    if (state.cliente && !c) state.cliente = null;
    $('main').innerHTML = state.extrato ? telaExtrato(state.extrato.ex, true)
      : c ? telaCliente(c)
        : state.view === 'cobrar' ? telaCobrar()
          : state.view === 'ajustes' ? telaAjustes() : telaCaderno();
    $('fab').hidden = state.view === 'ajustes' && !c;
  }

  /* ---------- diálogos ---------- */
  let onOk = null;
  function dialogo(html, fn) {
    $('dform').innerHTML = html; onOk = fn;
    try { $('dlg').showModal(); } catch (e) { $('dlg').setAttribute('open', ''); }
    const first = $('dform').querySelector('[autofocus]') || $('dform').querySelector('input,select');
    if (first) setTimeout(() => first.focus(), 30);
  }
  function fechar() { try { $('dlg').close(); } catch (e) { $('dlg').removeAttribute('open'); } onOk = null; }
  const botoes = ok => `<div class="actions"><button class="btn" value="cancel" type="submit" formnovalidate>Cancelar</button><button class="btn primary" value="ok" type="submit">${esc(ok)}</button></div>`;
  function confirmar(titulo, texto, ok, fn) {
    dialogo(`<h2>${esc(titulo)}</h2><p>${esc(texto)}</p>${botoes(ok)}`, () => { fn(); return true; });
  }

  function dlgFiado(c) {
    const nomes = DB.clientes.map(x => `<option value="${esc(x.nome)}">`).join('');
    dialogo(`<h2>Anotar fiado</h2>
      <label for="fCli">Cliente</label><input id="fCli" list="dlCli" value="${esc(c ? c.nome : '')}" ${c ? '' : 'autofocus'} autocomplete="off" placeholder="Nome do cliente"><datalist id="dlCli">${nomes}</datalist>
      <label for="fVal">Valor</label><input id="fVal" class="money" inputmode="decimal" placeholder="0,00" ${c ? 'autofocus' : ''} autocomplete="off">
      <div class="chips">${[2, 5, 10, 20, 50].map(v => `<button type="button" data-soma="${v}">+ ${v}</button>`).join('')}</div>
      <label for="fDesc">O que levou (opcional)</label><input id="fDesc" placeholder="Ex.: pão e leite" autocomplete="off">
      <div class="two"><div><label for="fData">Data</label><input id="fData" type="date" value="${hoje()}"></div>
      <div><label for="fFone">WhatsApp (cliente novo)</label><input id="fFone" inputmode="tel" placeholder="(21) 9...." autocomplete="off"></div></div>
      <p class="err" id="fErr"></p>${botoes('Anotar')}`, () => {
      const nome = $('fCli').value.trim(), cents = C.parseCents($('fVal').value), data = $('fData').value || hoje();
      if (!nome) return erro('fErr', 'Escreva o nome do cliente.');
      if (!(cents > 0)) return erro('fErr', 'Escreva um valor maior que zero.');
      let alvo = porNome(nome);
      const fone = $('fFone').value.trim();
      mudar('Fiado anotado.', () => {
        if (!alvo) { alvo = { id: uid(), nome, fone, dia: { t: 'nenhum' }, cobradoEm: null }; DB.clientes.push(alvo); }
        else if (fone && !alvo.fone) alvo.fone = fone;
        DB.lanc.push({ id: uid(), cid: alvo.id, tipo: 'f', cents, desc: $('fDesc').value.trim(), data, ts: Date.now() });
      });
      return true;
    });
  }
  function dlgPagar(c) {
    const s = saldoDe(c.id);
    dialogo(`<h2>Recebi pagamento</h2><p class="hint">${esc(c.nome)} deve ${esc(C.fmt(s))}.</p>
      <label for="pVal">Valor recebido</label><input id="pVal" class="money" inputmode="decimal" value="${esc((s / 100).toFixed(2).replace('.', ','))}" autofocus autocomplete="off">
      <label for="pData">Data</label><input id="pData" type="date" value="${hoje()}">
      <p class="err" id="pErr"></p>${botoes('Registrar')}`, () => {
      const cents = C.parseCents($('pVal').value);
      if (!(cents > 0)) return erro('pErr', 'Escreva um valor maior que zero.');
      mudar(cents >= s ? 'Conta quitada.' : 'Pagamento registrado.', () => {
        DB.lanc.push({ id: uid(), cid: c.id, tipo: 'p', cents, desc: '', data: $('pData').value || hoje(), ts: Date.now() });
      });
      return true;
    });
  }
  function dlgEditar(c) {
    const d = c.dia || { t: 'nenhum' };
    dialogo(`<h2>Editar cliente</h2>
      <label for="eNome">Nome</label><input id="eNome" value="${esc(c.nome)}">
      <label for="eFone">WhatsApp</label><input id="eFone" inputmode="tel" value="${esc(c.fone)}" placeholder="(21) 9....">
      <label for="eDiaT">Quando costuma receber</label><select id="eDiaT">
        ${[['nenhum', 'Não sei / sem dia certo'], ['mes', 'Todo mês, num dia certo'], ['quinzena', 'Dia 5 e dia 20'], ['sexta', 'Toda sexta']].map(([v, t]) => `<option value="${v}" ${d.t === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <div id="eDiaBox" ${d.t === 'mes' ? '' : 'hidden'}><label for="eDiaD">Dia do mês</label><input id="eDiaD" type="number" min="1" max="31" inputmode="numeric" value="${esc(d.d || 5)}"></div>
      <p class="hint">O caderninho só sugere cobrar depois desse dia.</p><p class="err" id="eErr"></p>${botoes('Salvar')}`, () => {
      const nome = $('eNome').value.trim(), t = $('eDiaT').value, dd = Math.min(31, Math.max(1, parseInt($('eDiaD').value, 10) || 5));
      if (!nome) return erro('eErr', 'O nome não pode ficar vazio.');
      const outro = porNome(nome); if (outro && outro.id !== c.id) return erro('eErr', 'Já existe um cliente com esse nome.');
      mudar('Cliente atualizado.', () => { c.nome = nome; c.fone = $('eFone').value.trim(); c.dia = t === 'mes' ? { t, d: dd } : { t }; });
      return true;
    });
  }
  function erro(id, msg) { $(id).textContent = msg; return false; }

  /* ---------- copiar e avisos ---------- */
  function copiar(texto, msgOk) {
    const falha = () => dialogo(`<h2>Copie o texto</h2><p class="hint">Toque no texto, selecione tudo e copie.</p><textarea id="cpTxt" readonly>${esc(texto)}</textarea><div class="actions"><button class="btn primary" value="cancel" type="submit">Fechar</button></div>`, () => true);
    try { navigator.clipboard.writeText(texto).then(() => aviso(msgOk), falha); } catch (e) { falha(); }
  }
  let tTimer = 0;
  function aviso(msg, comDesfazer) {
    $('tmsg').textContent = msg; $('tundo').hidden = !comDesfazer || !undo.length;
    $('toast').classList.add('on'); clearTimeout(tTimer);
    tTimer = setTimeout(() => $('toast').classList.remove('on'), 5000);
  }

  /* ---------- ações ---------- */
  function lerBackup(txt) {
    try { const o = JSON.parse(txt); return valido(o) ? o : null; } catch (e) { return null; }
  }
  function acao(a, el) {
    const c = state.cliente && cliente(state.cliente);
    switch (a) {
      case 'voltar': state.cliente = null; render(); scrollTo(0, 0); break;
      case 'abrir': state.cliente = el.dataset.c; render(); scrollTo(0, 0); break;
      case 'fiado': dlgFiado(c); break;
      case 'pagar': dlgPagar(c); break;
      case 'editar': dlgEditar(c); break;
      case 'excluir': confirmar('Excluir cliente?', `${c.nome} e todo o histórico dele saem do caderno.`, 'Excluir', () => mudar('Cliente excluído.', () => {
        DB.clientes = DB.clientes.filter(x => x.id !== c.id); DB.lanc = DB.lanc.filter(l => l.cid !== c.id); state.cliente = null;
      })); break;
      case 'apagar': mudar('Lançamento apagado.', () => { DB.lanc = DB.lanc.filter(l => l.id !== el.dataset.l); }); break;
      case 'extrato': state.extrato = { ex: extratoDe(c), previa: true }; render(); scrollTo(0, 0); break;
      case 'voltarcli': state.extrato = null; render(); break;
      case 'copiarpix': copiar($('pixcode').textContent, 'Código Pix copiado.'); break;
      case 'cobrar': { // o link abre o WhatsApp; depois marcamos a data da cobrança
        const id = el.dataset.c;
        setTimeout(() => mudar('Cobrança marcada como enviada.', () => { const x = cliente(id); if (x) x.cobradoEm = hoje(); }), 400);
        break;
      }
      case 'testarpix': {
        salvarAjustes(true);
        if (!C.validarChave(DB.cfg.chave, DB.cfg.tipo)) break;
        copiar(C.pixCopiaECola(DB.cfg, 100, 'TESTE'), 'Pix de teste copiado. Cole no app do banco.');
        break;
      }
      case 'copiarbkp': copiar(JSON.stringify(DB), 'Backup copiado. Cole numa conversa sua do WhatsApp.'); break;
      case 'baixarbkp': {
        const url = URL.createObjectURL(new Blob([JSON.stringify(DB)], { type: 'application/json' }));
        const lnk = document.createElement('a'); lnk.href = url; lnk.download = 'caderninho-backup-' + hoje() + '.json';
        document.body.appendChild(lnk); lnk.click(); lnk.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
        break;
      }
      case 'restaurar': {
        const usar = txt => {
          const o = lerBackup(txt);
          if (!o) return erro('rErr', 'Esse texto não é um backup do Caderninho.');
          confirmar('Restaurar backup?', `O caderno atual será trocado pelo backup (${o.clientes.length} clientes).`, 'Restaurar', () => mudar('Backup restaurado.', () => { DB = o; state.cliente = null; }));
        };
        const f = $('rFile').files && $('rFile').files[0];
        if (f) f.text().then(usar); else usar($('rTxt').value);
        break;
      }
      case 'zerar': confirmar('Começar do zero?', DB.exemplo ? 'Os dados de exemplo serão apagados.' : 'Todos os clientes e lançamentos serão apagados. Faça um backup antes.', 'Apagar tudo', () => mudar('Caderno zerado.', () => {
        const cfg = DB.exemplo ? vazio().cfg : DB.cfg; DB = vazio(); DB.cfg = cfg; state.cliente = null; state.view = 'ajustes'; location.hash = 'ajustes';
      })); break;
      case 'exemplo': confirmar('Ver dados de exemplo?', 'O caderno atual será trocado pelo exemplo. Você pode desfazer logo em seguida.', 'Ver exemplo', () => mudar('Exemplo carregado.', () => { DB = exemplo(); state.cliente = null; })); break;
    }
  }
  function salvarAjustes(silencioso) {
    const cfg = { negocio: $('cNeg').value.trim(), nome: $('cNome').value.trim(), cidade: $('cCidade').value.trim(), tipo: $('cTipo').value, chave: $('cChave').value.trim(), base: $('cBase').value.trim() };
    if (cfg.chave && !C.validarChave(cfg.chave, cfg.tipo)) { erro('cErr', 'Essa chave não parece ser do tipo escolhido. Confira.'); return false; }
    if (cfg.base && !/^https:\/\/\S+$/.test(cfg.base)) { erro('cErr', 'O endereço precisa começar com https://'); return false; }
    $('cErr').textContent = '';
    const mudou = JSON.stringify(cfg) !== JSON.stringify(DB.cfg);
    if (mudou) { undo.push(JSON.stringify(DB)); DB.cfg = cfg; DB.exemplo = false; salvar(); cabecalho(); }
    if (!silencioso) aviso(mudou ? 'Ajustes salvos.' : 'Nada mudou.', mudou);
    return true;
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const soma = e.target.closest('[data-soma]');
    if (soma) { const v = C.parseCents($('fVal').value) || 0; $('fVal').value = ((v + +soma.dataset.soma * 100) / 100).toFixed(2).replace('.', ','); return; }
    const row = e.target.closest('button.row[data-c]');
    if (row) { state.cliente = row.dataset.c; render(); scrollTo(0, 0); return; }
    const el = e.target.closest('[data-a]');
    if (el && $('main').contains(el) || el && el.dataset.a === 'cobrar') acao(el.dataset.a, el);
  });
  $('main').addEventListener('input', e => {
    if (e.target.id === 'busca') {
      state.busca = e.target.value; const pos = e.target.selectionStart;
      render(); const b = $('busca'); b.focus(); try { b.setSelectionRange(pos, pos); } catch (x) { }
    }
  });
  $('main').addEventListener('submit', e => { if (e.target.id === 'fcfg') { e.preventDefault(); salvarAjustes(false); } });
  $('dform').addEventListener('submit', e => {
    if (e.submitter && e.submitter.value === 'cancel') { onOk = null; return; }
    e.preventDefault();
    if (!onOk || onOk() !== false) fechar();
  });
  $('dform').addEventListener('change', e => { if (e.target.id === 'eDiaT') $('eDiaBox').hidden = e.target.value !== 'mes'; });
  $('fab').addEventListener('click', () => dlgFiado(state.cliente && cliente(state.cliente)));
  $('tundo').addEventListener('click', () => {
    const prev = undo.pop(); if (!prev) return;
    DB = JSON.parse(prev); salvar(); render(); $('toast').classList.remove('on');
  });
  const VIEWS = ['caderno', 'cobrar', 'ajustes'];
  function lerHash() {
    const ex = C.decodificarExtrato(location.hash);
    if (ex) { state.extrato = { ex, previa: false }; return; }
    const v = location.hash.replace('#', '');
    if (VIEWS.includes(v)) { state.view = v; state.cliente = null; state.extrato = null; }
  }
  addEventListener('hashchange', () => { lerHash(); render(); });
  document.querySelectorAll('#nav a').forEach(a => a.addEventListener('click', () => {
    state.view = a.dataset.v; state.cliente = null; state.extrato = null; render(); scrollTo(0, 0);
  }));
  addEventListener('claude:export', e => e.detail.setRows('#main', DB.clientes.map(c => ({
    Cliente: c.nome, WhatsApp: c.fone || '', 'Quando recebe': diaTexto(c.dia), Saldo: C.fmt(saldoDe(c.id))
  }))));

  /* ---------- início ---------- */
  function start(snap) {
    DB = carregar(snap || {});
    if (snap && VIEWS.includes(snap.view)) state.view = snap.view;
    lerHash(); render();
    window.claude?.hot?.snapshot?.(() => ({ db: DB, view: state.view }));
  }
  window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
}
