/* ProfGestor V4 — telas operacionais: Hoje, A receber, Saúde dos dados, Sala da Aula,
   Fechamento de aula, CRM, Ficha 360° e autopreenchimento do agendamento.
   Lê o estado de window.__gestaoV4 e grava pelas ações de window.__pg (app.js), que usam lotes atômicos. */
(function () {
  'use strict';

  const S = () => window.__gestaoV4?.getState?.() || { alunos: [], eventos: [], despesas: [], pacotes: [], solicitacoes: [], leads: [] };
  const P = () => window.__pg;
  const $ = (id) => document.getElementById(id);

  // ---------- utilitários ----------
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c]);
  const money = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (iso) => {
    if (!iso) return null;
    const [dp, tp = '00:00:00'] = String(iso).split('T');
    const [y, m, d] = dp.split('-').map(Number); const [hh = 0, mm = 0, ss = 0] = tp.split(':').map(Number);
    return y && m && d ? new Date(y, m - 1, d, hh, mm, ss) : null;
  };
  const hhmm = (iso) => (String(iso || '').split('T')[1] || '').slice(0, 5);
  const ddmm = (iso) => { const d = parse(iso); return d ? d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', '') : '—'; };
  const sit = (a) => a.statusAula || 'agendada';
  const ativa = (a) => sit(a) !== 'cancelada';
  const tel = (t) => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('55') && d.length > 11) d = d.slice(2); return d; };
  const wa = (t, text) => `https://wa.me/55${tel(t)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
  const initials = (n = '') => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase() || 'AL';
  const toast = (m, t = 'info', d) => (P()?.showToast ? P().showToast(m, t, d) : console.log(m));
  const confirmar = (titulo, msg, ok, tipo = 'warning') => (P()?.showConfirm ? P().showConfirm(titulo, msg, ok, tipo) : window.confirm(new DOMParser().parseFromString(String(msg), 'text/html').body.textContent || '') && ok());
  const precisaFechar = (a, agora = new Date()) => {
    const fim = parse(a.end) || parse(a.start);
    return fim && fim < agora && ativa(a) && (sit(a) === 'agendada' || ((sit(a) === 'realizada' || sit(a) === 'faltou') && !String(a.conteudo || '').trim() && !a.presenca));
  };
  const recentes = (dias) => { const d = new Date(); d.setDate(d.getDate() - dias); return d; };
  const aulasEmAberto = (alunoId) => P()?.aulasEmAberto ? P().aulasEmAberto(alunoId) : [];

  async function acao(fn, okMsg) {
    try { const r = await fn(); if (okMsg) toast(typeof okMsg === 'function' ? okMsg(r) : okMsg, 'success'); return r; }
    catch (e) { console.error(e); toast(e?.message && !/permission|insufficient/i.test(e.message) ? e.message : 'Não foi possível gravar. Verifique a conexão.', 'error', 6000); }
  }

  function botoesAula(a, { compacto = false } = {}) {
    const fechar = precisaFechar(a) || parse(a.start) <= new Date();
    const b = [];
    if (ativa(a) && sit(a) === 'agendada' && parse(a.start) <= new Date()) b.push(`<button class="btn btn-sm btn-success" data-pg="dada" data-id="${a.id}" title="Aula dada"><i class="fas fa-check"></i>${compacto ? '' : ' Dada'}</button>`);
    if (ativa(a) && sit(a) === 'agendada') b.push(`<button class="btn btn-sm btn-ghost" data-pg="faltou" data-id="${a.id}" title="Aluno faltou"><i class="fas fa-user-xmark"></i>${compacto ? '' : ' Faltou'}</button>`);
    if (ativa(a) && a.status !== 'pago') b.push(`<button class="btn btn-sm btn-ghost" data-pg="pagar" data-id="${a.id}" title="Recebi o pagamento"><i class="fas fa-sack-dollar text-success"></i>${compacto ? '' : ' Recebi'}</button>`);
    if (fechar && ativa(a)) b.push(`<button class="btn btn-sm btn-ghost" data-pg="fechar" data-id="${a.id}" title="Registrar pós-aula"><i class="fas fa-clipboard-check text-primary"></i>${compacto ? '' : ' Pós-aula'}</button>`);
    b.push(`<button class="btn btn-sm btn-ghost" data-pg="editar" data-id="${a.id}" title="Editar aula"><i class="fas fa-pen"></i></button>`);
    return `<div class="pg-actions">${b.join('')}</div>`;
  }
  const chipSit = (a) => `<span class="badge-status ${esc(sit(a))}">${esc(sit(a))}</span>`;
  const chipPag = (a) => {
    const atrasado = a.status !== 'pago' && ativa(a) && (parse(a.start) || new Date()) < new Date();
    return atrasado ? '<span class="badge-status atrasado">em aberto</span>' : `<span class="badge-status ${esc(a.status || 'pendente')}">${esc(a.status || 'pendente')}</span>`;
  };

  // ---------- INÍCIO: KPIs, Hoje, A receber, Saúde dos dados ----------
  function renderKpisInicio() {
    const s = S(); const hoje = ymd(new Date()); const mes = hoje.slice(0, 7);
    const hojeAulas = s.eventos.filter((e) => String(e.start || '').startsWith(hoje) && ativa(e));
    const aberto = aulasEmAberto().reduce((t, a) => t + Number(a.valor || 0), 0);
    const despMes = s.despesas.filter((d) => String(d.data || '').startsWith(mes)).reduce((t, d) => t + Number(d.valor || 0), 0);
    const recebMes = s.eventos.filter((e) => String(e.start || '').startsWith(mes) && e.status === 'pago' && ativa(e)).reduce((t, e) => t + Number(e.valor || 0), 0);
    const pendRel = s.eventos.filter((e) => precisaFechar(e) && (parse(e.start) || 0) >= recentes(14)).length;
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set('v4TodayLessons', hojeAulas.length); set('v4OverdueAmount', money(aberto)); set('v4ExpensesMonth', money(despMes));
    set('v4NetMonth', money(recebMes - despMes)); set('v4ReportsPending', pendRel);
    set('v4HeroDate', new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }).format(new Date()));
    const badge = $('pgBadgeSala'); if (badge) { badge.textContent = pendRel; badge.style.display = pendRel ? '' : 'none'; }
  }

  function renderHoje() {
    const box = $('pgHoje'); if (!box) return;
    const s = S(); const agora = new Date(); const hoje = ymd(agora);
    const amanha = new Date(agora); amanha.setDate(amanha.getDate() + 1); const am = ymd(amanha);
    const doDia = s.eventos.filter((e) => String(e.start || '').startsWith(hoje) && ativa(e)).sort((a, b) => (parse(a.start) || 0) - (parse(b.start) || 0));
    const atrasadas = s.eventos.filter((e) => sit(e) === 'agendada' && precisaFechar(e) && !String(e.start || '').startsWith(hoje) && (parse(e.start) || 0) >= recentes(14)).sort((a, b) => (parse(a.start) || 0) - (parse(b.start) || 0));
    const nAmanha = s.eventos.filter((e) => String(e.start || '').startsWith(am) && ativa(e)).length;
    const item = (a, extra = '') => {
      const aluno = s.alunos.find((x) => x.id === a.alunoId);
      const lembrete = aluno?.tel && sit(a) === 'agendada' && parse(a.start) > agora ? `<a class="btn btn-sm btn-ghost" target="_blank" rel="noopener noreferrer" href="${esc(wa(aluno.tel, P()?.mensagemParaAluno?.(aluno, 'lembrete') || ''))}" title="Lembrete pelo WhatsApp"><i class="fab fa-whatsapp text-success"></i></a>` : '';
      return `<div class="pg-row"><div class="pg-row-main"><strong>${esc(hhmm(a.start))}–${esc(hhmm(a.end))} · ${esc(a.alunoNome || 'Aluno')}</strong><div class="small text-muted">${extra}${esc(a.modalidade || 'aula')}${a.local ? ' · ' + esc(a.local) : ''} · ${money(a.valor)} ${chipSit(a)} ${chipPag(a)}</div></div><div class="d-flex gap-1 flex-wrap">${lembrete}${botoesAula(a, { compacto: true })}</div></div>`;
    };
    box.innerHTML = `<div class="panel"><div class="panel-header"><span class="panel-title"><i class="fas fa-sun me-2 text-warning"></i>Hoje</span><span class="filter-count">${doDia.length} aula(s) hoje · ${nAmanha} amanhã</span></div><div class="panel-body">
      ${doDia.length ? doDia.map((a) => item(a)).join('') : '<div class="text-muted small">Nenhuma aula hoje. <button class="btn btn-link btn-sm p-0" data-pg="nova">Agendar aula</button></div>'}
      ${atrasadas.length ? `<div class="pg-subtitle mt-3"><i class="fas fa-hourglass-end me-1"></i>Aulas que já passaram e ainda estão como "agendada" (${atrasadas.length})</div>${atrasadas.slice(0, 6).map((a) => item(a, `${esc(ddmm(a.start))} · `)).join('')}${atrasadas.length > 6 ? `<button class="btn btn-link btn-sm" data-pg="ir-sala">Ver todas na Sala da Aula</button>` : ''}` : ''}
    </div></div>`;
  }

  function renderReceber() {
    const box = $('dashPendentes'); if (!box) return;
    const s = S(); const grupos = new Map();
    aulasEmAberto().forEach((a) => { const g = grupos.get(a.alunoId) || { alunoId: a.alunoId, nome: a.alunoNome || 'Aluno', aulas: [], total: 0 }; g.aulas.push(a); g.total += Number(a.valor || 0); grupos.set(a.alunoId, g); });
    const lista = [...grupos.values()].sort((a, b) => b.total - a.total);
    const total = lista.reduce((t, g) => t + g.total, 0);
    const tot = $('dashReceberTotal'); if (tot) tot.textContent = total ? money(total) : '';
    if (!lista.length) { box.innerHTML = '<div class="empty-state"><i class="fas fa-check-double"></i><p>Todas as aulas dadas estão pagas.</p></div>'; return; }
    box.innerHTML = lista.map((g) => {
      const aluno = s.alunos.find((x) => x.id === g.alunoId);
      const desde = g.aulas[0]?.start;
      const zap = aluno?.tel ? `<a class="btn btn-sm btn-ghost" target="_blank" rel="noopener noreferrer" href="${esc(wa(aluno.tel, P()?.mensagemParaAluno?.(aluno, 'pendencia') || ''))}" title="Cobrar pelo WhatsApp"><i class="fab fa-whatsapp text-success"></i></a>` : '';
      return `<div class="pg-row"><div class="pg-row-main"><strong>${esc(g.nome)}</strong><div class="small text-muted">${g.aulas.length} aula(s) desde ${esc(ddmm(desde))}</div></div><div class="d-flex align-items-center gap-1"><strong class="me-1" style="color:var(--warning)">${money(g.total)}</strong>${zap}<button class="btn btn-sm btn-ghost" data-pg="pix-aluno" data-aluno="${esc(g.alunoId)}" title="Gerar Pix"><i class="fas fa-qrcode text-primary"></i></button><button class="btn btn-sm btn-success" data-pg="receber-tudo" data-aluno="${esc(g.alunoId)}" title="Marcar todas como pagas">Recebi</button></div></div>`;
    }).join('');
  }

  let saudeAberta = true;
  document.addEventListener('toggle', (ev) => { if (ev.target?.classList?.contains('pg-saude')) saudeAberta = ev.target.open; }, true);
  function renderSaude() {
    const box = $('pgSaude'); if (!box) return;
    const s = S(); const ids = new Set(s.alunos.map((a) => a.id)); const agora = new Date();
    const orfas = s.eventos.filter((e) => !ids.has(e.alunoId));
    const gruposOrfas = new Map(); orfas.forEach((e) => { const k = String(e.alunoNome || 'Sem nome').trim(); gruposOrfas.set(k, [...(gruposOrfas.get(k) || []), e]); });
    const pagoSemData = s.eventos.filter((e) => e.status === 'pago' && !e.pagoEm);
    const agendadasVelhas = s.eventos.filter((e) => sit(e) === 'agendada' && (parse(e.end) || parse(e.start) || agora) < new Date(agora.getTime() - 86400000));
    const problemas = gruposOrfas.size + (pagoSemData.length ? 1 : 0) + (agendadasVelhas.length ? 1 : 0);
    if (!problemas) { box.innerHTML = ''; return; }
    const opcoesAlunos = s.alunos.slice().sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR')).map((a) => `<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join('');
    const linhas = [];
    gruposOrfas.forEach((lista, nome) => linhas.push(`<div class="pg-row"><div class="pg-row-main"><strong>${lista.length} aula(s) de "${esc(nome)}" sem aluno cadastrado</strong><div class="small text-muted">O cadastro foi excluído; essas aulas somem dos filtros, da ficha e dos relatórios.</div></div><div class="d-flex gap-1 flex-wrap"><button class="btn btn-sm btn-primary" data-pg="orfa-recriar" data-nome="${esc(nome)}">Recriar aluno</button><select class="form-select form-select-sm" style="width:auto" data-orfa-select="${esc(nome)}"><option value="">Vincular a…</option>${opcoesAlunos}</select></div></div>`));
    if (pagoSemData.length) linhas.push(`<div class="pg-row"><div class="pg-row-main"><strong>${pagoSemData.length} aula(s) paga(s) sem data de pagamento</strong><div class="small text-muted">Atrapalha o caixa por mês. Corrigir usa a data da própria aula.</div></div><button class="btn btn-sm btn-ghost" data-pg="corrigir-pagoem">Corrigir</button></div>`);
    if (agendadasVelhas.length) linhas.push(`<div class="pg-row"><div class="pg-row-main"><strong>${agendadasVelhas.length} aula(s) no passado ainda como "agendada"</strong><div class="small text-muted">Se foram dadas, marque como realizadas (a cobrança não muda).</div></div><div class="d-flex gap-1"><button class="btn btn-sm btn-ghost" data-pg="ir-sala-pend">Revisar</button><button class="btn btn-sm btn-ghost" data-pg="marcar-realizadas">Todas realizadas</button></div></div>`);
    box.innerHTML = `<details class="panel pg-saude"${saudeAberta ? ' open' : ''}><summary class="panel-header"><span class="panel-title"><i class="fas fa-stethoscope me-2 text-danger"></i>Saúde dos dados</span><span class="filter-count">${problemas} ponto(s) para revisar</span></summary><div class="panel-body">${linhas.join('')}</div></details>`;
  }

  window.pgRenderDashboard = function () { try { renderKpisInicio(); renderHoje(); renderReceber(); renderSaude(); } catch (e) { console.error('Início V4', e); } };

  // ---------- SALA DA AULA ----------
  window.renderAulasOperacao = function () {
    const body = $('v4AulasOperacaoBody'); if (!body) return;
    const s = S(); const agora = new Date(); const hoje = ymd(agora);
    const filtro = $('v4AulaFiltro')?.value || 'proximas';
    const fimSemana = new Date(agora); fimSemana.setDate(fimSemana.getDate() + 7);
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set('v4AulasHoje', s.eventos.filter((e) => String(e.start || '').startsWith(hoje) && ativa(e)).length);
    set('v4AulasSemana', s.eventos.filter((e) => { const d = parse(e.start); return d && d >= agora && d <= fimSemana && ativa(e); }).length);
    set('v4AulasRelPend', s.eventos.filter((e) => precisaFechar(e) && (parse(e.start) || 0) >= recentes(14)).length);
    let lista;
    if (filtro === 'hoje') lista = s.eventos.filter((e) => String(e.start || '').startsWith(hoje));
    else if (filtro === 'pendentes') lista = s.eventos.filter((e) => precisaFechar(e) && (parse(e.start) || 0) >= recentes(30));
    else if (filtro === 'todas') lista = s.eventos.filter((e) => (parse(e.start) || 0) >= recentes(60));
    else { const lim = new Date(agora); lim.setDate(lim.getDate() + 14); lista = s.eventos.filter((e) => { const d = parse(e.end) || parse(e.start); return d && d >= agora && (parse(e.start) || 0) <= lim && ativa(e); }); }
    const desc = filtro === 'todas' || filtro === 'pendentes';
    lista.sort((a, b) => ((parse(a.start) || 0) - (parse(b.start) || 0)) * (desc ? -1 : 1));
    if (!lista.length) { body.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i class="fas fa-mug-hot"></i><p>${filtro === 'pendentes' ? 'Nenhuma aula esperando fechamento.' : 'Nenhuma aula neste filtro.'}</p></div></td></tr>`; return; }
    body.innerHTML = lista.slice(0, 200).map((a) => `<tr>
      <td style="white-space:nowrap"><strong>${esc(ddmm(a.start))}</strong><div class="small text-muted">${esc(hhmm(a.start))}–${esc(hhmm(a.end))}</div></td>
      <td><a href="#" class="aluno-link" data-pg="ficha" data-aluno="${esc(a.alunoId)}">${esc(a.alunoNome || 'Aluno')}</a><div class="small text-muted">${esc(a.modalidade || '')}${a.local ? ' · ' + esc(a.local) : ''}</div></td>
      <td>${chipSit(a)}</td><td>${chipPag(a)}<div class="small text-muted">${money(a.valor)}</div></td>
      <td class="small">${a.conteudo ? `<span title="${esc(a.conteudo)}">${esc(String(a.conteudo).slice(0, 48))}${String(a.conteudo).length > 48 ? '…' : ''}</span>` : precisaFechar(a) ? '<span class="text-warning"><i class="fas fa-circle-exclamation me-1"></i>sem registro</span>' : '<span class="text-muted">—</span>'}</td>
      <td class="text-end">${botoesAula(a, { compacto: true })}</td></tr>`).join('');
  };

  // ---------- FECHAMENTO DA AULA (pós-aula em um toque) ----------
  function garantirModalFechar() {
    if ($('pgModalFechar')) return;
    const w = document.createElement('div');
    w.innerHTML = `<div class="modal fade" id="pgModalFechar" tabindex="-1" aria-labelledby="pgFecharTitulo"><div class="modal-dialog modal-dialog-centered"><div class="modal-content">
      <div class="modal-header"><h5 class="modal-title" id="pgFecharTitulo"><i class="fas fa-clipboard-check me-2 text-primary"></i>Fechar aula</h5><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button></div>
      <div class="modal-body"><input type="hidden" id="pgFecharId"><p class="small text-muted mb-3" id="pgFecharInfo"></p>
        <div class="pg-seg mb-3" role="radiogroup" aria-label="Presença">
          <label><input type="radio" name="pgPresenca" value="presente" checked><span>Presente</span></label>
          <label><input type="radio" name="pgPresenca" value="falta_cobrada"><span>Faltou (cobrar)</span></label>
          <label><input type="radio" name="pgPresenca" value="falta_justificada"><span>Faltou (não cobrar)</span></label>
        </div>
        <div class="mb-2"><label class="form-label" for="pgFecharConteudo">O que foi trabalhado</label><textarea id="pgFecharConteudo" class="form-control" rows="2" placeholder="Ex.: Cinemática — MRUV, gráficos v×t; resolveu 6 exercícios"></textarea></div>
        <div class="row g-2 mb-2"><div class="col-7"><label class="form-label" for="pgFecharTarefa">Tarefa</label><input id="pgFecharTarefa" class="form-control" placeholder="Lista 3, questões 1–10"></div><div class="col-5"><label class="form-label" for="pgFecharProgresso">Evolução</label><select id="pgFecharProgresso" class="form-select"><option value="excelente">Excelente</option><option value="boa" selected>Boa</option><option value="atencao">Precisa de atenção</option></select></div></div>
        <div class="mb-3"><label class="form-label" for="pgFecharProxima">Próximo passo</label><input id="pgFecharProxima" class="form-control" placeholder="Revisar MRUV e iniciar queda livre"></div>
        <div class="d-flex align-items-center gap-2 flex-wrap"><div class="form-check form-switch m-0"><input class="form-check-input" type="checkbox" id="pgFecharPago"><label class="form-check-label" for="pgFecharPago">Recebi o pagamento</label></div><select id="pgFecharForma" class="form-select form-select-sm" style="width:auto"><option value="pix">Pix</option><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option></select></div>
      </div>
      <div class="modal-footer"><button type="button" class="btn btn-ghost" data-bs-dismiss="modal">Cancelar</button><button type="button" class="btn btn-outline-success" id="pgFecharZap"><i class="fab fa-whatsapp me-1"></i>Salvar e enviar resumo</button><button type="button" class="btn btn-primary" id="pgFecharSalvar"><i class="fas fa-save me-1"></i>Salvar</button></div>
    </div></div></div>`;
    document.body.appendChild(w.firstElementChild);
    $('pgFecharSalvar').addEventListener('click', () => salvarFechamento(false));
    $('pgFecharZap').addEventListener('click', () => salvarFechamento(true));
  }

  function abrirFechamento(id, presencaPadrao = 'presente') {
    garantirModalFechar();
    const a = S().eventos.find((x) => x.id === id); if (!a) return;
    $('pgFecharId').value = id;
    $('pgFecharInfo').textContent = `${a.alunoNome || 'Aluno'} · ${ddmm(a.start)} ${hhmm(a.start)}–${hhmm(a.end)} · ${money(a.valor)}${a.status === 'pago' ? ' · já pago' : ''}`;
    const presenca = a.presenca || presencaPadrao;
    document.querySelectorAll('input[name="pgPresenca"]').forEach((r) => { r.checked = r.value === presenca; });
    $('pgFecharConteudo').value = a.conteudo || ''; $('pgFecharTarefa').value = a.tarefa || ''; $('pgFecharProxima').value = a.proximaAcao || '';
    $('pgFecharProgresso').value = a.progresso || 'boa';
    $('pgFecharPago').checked = a.status === 'pago'; $('pgFecharPago').disabled = a.status === 'pago';
    if (a.forma && a.forma !== '-') $('pgFecharForma').value = a.forma;
    bootstrap.Modal.getOrCreateInstance($('pgModalFechar')).show();
    setTimeout(() => $('pgFecharConteudo')?.focus(), 250);
  }

  async function salvarFechamento(enviarResumo) {
    const id = $('pgFecharId').value; const s = S(); const a = s.eventos.find((x) => x.id === id); if (!a) return;
    const presenca = document.querySelector('input[name="pgPresenca"]:checked')?.value || 'presente';
    const conteudo = $('pgFecharConteudo').value.trim(), tarefa = $('pgFecharTarefa').value.trim(), proximaAcao = $('pgFecharProxima').value.trim();
    const aluno = s.alunos.find((x) => x.id === a.alunoId);
    // a janela do WhatsApp precisa abrir no clique (bloqueadores de pop-up)
    const janela = enviarResumo && aluno?.tel ? window.open('about:blank', '_blank') : null;
    const r = await acao(() => P().registrarPosAula(id, { presenca, progresso: $('pgFecharProgresso').value, conteudo, tarefa, proximaAcao, pago: $('pgFecharPago').checked && a.status !== 'pago', forma: $('pgFecharForma').value }),
      (res) => `Aula fechada${res?.credito > 0 ? ' · 1 crédito do pacote consumido' : res?.credito < 0 ? ' · crédito estornado' : ''}.`);
    if (!r) { janela?.close(); return; }
    bootstrap.Modal.getInstance($('pgModalFechar'))?.hide();
    if (janela) {
      const cfg = P().getConfig();
      const texto = `Olá! Resumo da aula de ${aluno.nome} (${ddmm(a.start)}):\n\n${presenca === 'presente' ? '' : 'O aluno não compareceu.\n'}${conteudo ? `Conteúdo: ${conteudo}\n` : ''}${tarefa ? `Tarefa: ${tarefa}\n` : ''}${proximaAcao ? `Próximo passo: ${proximaAcao}\n` : ''}\n${cfg.professor || ''}`;
      janela.location.href = wa(aluno.tel, texto.trim());
    } else if (enviarResumo) toast('Aluno sem WhatsApp cadastrado.', 'warning');
  }

  // ---------- CRM ----------
  const ETAPAS = { lead: 'Lead', experimental: 'Aula experimental', proposta: 'Proposta', convertido: 'Convertido', perdido: 'Perdido' };
  window.renderCRM = function () {
    const body = $('v4CrmBody'); if (!body) return;
    const leads = S().leads || []; const filtro = $('v4CrmFiltro')?.value || 'todos';
    const n = (e) => leads.filter((l) => (l.etapa || 'lead') === e).length;
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set('v4CrmOpen', n('lead') + n('experimental') + n('proposta')); set('v4CrmTrial', n('experimental')); set('v4CrmProposal', n('proposta')); set('v4CrmWon', n('convertido'));
    const lista = leads.filter((l) => filtro === 'todos' || (l.etapa || 'lead') === filtro).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
    if (!lista.length) { body.innerHTML = `<tr><td colspan="5"><div class="empty-state"><i class="fas fa-user-plus"></i><p>${leads.length ? 'Nenhum contato nesta etapa.' : 'Cadastre aqui quem pediu informação sobre aulas.'}</p></div></td></tr>`; return; }
    body.innerHTML = lista.map((l) => {
      const etapa = l.etapa || 'lead';
      const opts = Object.entries(ETAPAS).map(([k, v]) => `<option value="${k}"${k === etapa ? ' selected' : ''}>${v}</option>`).join('');
      const msg = `Olá, ${String(l.nome || '').split(' ')[0]}! Aqui é o ${P()?.getConfig?.().professor || 'professor'}. Vi seu interesse em aulas${l.interesse ? ` de ${l.interesse}` : ''}. Podemos combinar um horário?`;
      return `<tr><td><strong>${esc(l.nome)}</strong>${l.tel ? `<div class="small"><a target="_blank" rel="noopener noreferrer" href="${esc(wa(l.tel, msg))}"><i class="fab fa-whatsapp text-success me-1"></i>${esc(tel(l.tel))}</a></div>` : ''}</td>
        <td>${esc(l.interesse || '—')}</td><td>${esc(l.origem || '—')}</td>
        <td><select class="form-select form-select-sm" data-lead-etapa="${esc(l.id)}">${opts}</select></td>
        <td class="text-end" style="white-space:nowrap">${etapa !== 'convertido' ? `<button class="btn btn-sm btn-success" data-pg="lead-converter" data-id="${esc(l.id)}" title="Virar aluno"><i class="fas fa-user-check"></i></button>` : l.alunoId ? `<button class="btn btn-sm btn-ghost" data-pg="ficha" data-aluno="${esc(l.alunoId)}" title="Ficha do aluno"><i class="fas fa-id-card"></i></button>` : ''}<button class="btn btn-sm btn-ghost" data-pg="lead-excluir" data-id="${esc(l.id)}" title="Excluir"><i class="fas fa-trash text-danger"></i></button></td></tr>`;
    }).join('');
  };

  // ---------- FICHA 360° ----------
  window.abrirAluno360 = function (alunoId) {
    const s = S(); const aluno = s.alunos.find((a) => a.id === alunoId); if (!aluno) return;
    const aulas = s.eventos.filter((e) => e.alunoId === alunoId).sort((a, b) => (parse(a.start) || 0) - (parse(b.start) || 0));
    const agora = new Date();
    const futuras = aulas.filter((e) => (parse(e.start) || 0) >= agora && ativa(e));
    const dadas = aulas.filter((e) => e.presenca || sit(e) === 'realizada' || sit(e) === 'faltou');
    const presentes = dadas.filter((e) => e.presenca === 'presente' || (sit(e) === 'realizada' && !e.presenca));
    const freq = dadas.length ? Math.round((presentes.length / dadas.length) * 100) : null;
    const aberto = aulasEmAberto(alunoId); const totAberto = aberto.reduce((t, a) => t + Number(a.valor || 0), 0);
    const pago = aulas.filter((e) => e.status === 'pago').reduce((t, a) => t + Number(a.valor || 0), 0);
    const creditos = (s.pacotes || []).filter((p) => p.alunoId === alunoId && P()?.pacoteValido?.(p)).reduce((t, p) => t + (P()?.pacoteSaldo?.(p) || 0), 0);
    const ativo = P()?.alunoAtivo?.(aluno);
    $('v4StudentAvatar').textContent = initials(aluno.nome);
    $('v4StudentName').textContent = aluno.nome;
    $('v4StudentMeta').textContent = [aluno.materia || 'Disciplina não informada', aluno.tel ? tel(aluno.tel) : 'sem WhatsApp', aluno.valorAula ? `${money(aluno.valorAula)}/aula` : null, aluno.responsavel ? `resp.: ${aluno.responsavel}` : null, ativo ? 'ativo' : 'inativo'].filter(Boolean).join(' · ');
    $('v4StudentNext').textContent = futuras[0] ? `${ddmm(futuras[0].start)} ${hhmm(futuras[0].start)}` : 'Sem agenda';
    $('v4StudentAttendance').textContent = freq === null ? '—' : `${freq}%`;
    $('v4StudentFinance').innerHTML = totAberto ? `<span style="color:var(--warning)">${money(totAberto)} em aberto</span>` : `${money(pago)} pagos`;
    $('v4StudentCredits').textContent = String(creditos);
    const ult = aulas.slice().reverse().filter((e) => (parse(e.start) || 0) <= agora).slice(0, 6);
    $('v4StudentTimeline').innerHTML = ult.length ? ult.map((e) => `<div class="v4-timeline-item"><strong>${esc(ddmm(e.start))} ${esc(hhmm(e.start))} · ${esc(sit(e))} · ${e.status === 'pago' ? 'pago' : `<span style="color:var(--warning)">${money(e.valor)} em aberto</span>`}</strong><small>${esc(e.conteudo || e.obs || 'Sem registro pedagógico')}${e.tarefa ? ` — Tarefa: ${esc(e.tarefa)}` : ''}</small></div>`).join('') : '<div class="text-muted small">Nenhuma aula registrada ainda.</div>';
    const card = $('v4StudentNewLesson')?.parentElement;
    if (card && !card.querySelector('[data-pg-extra]')) {
      card.insertAdjacentHTML('beforeend', `<div data-pg-extra><button class="v4-action-link" id="v4StudentCobrar"><i class="fas fa-qrcode me-2"></i>Cobrar em aberto (Pix + WhatsApp)</button><button class="v4-action-link" id="v4StudentEditar"><i class="fas fa-user-pen me-2"></i>Editar cadastro e valor da aula</button><button class="v4-action-link" id="v4StudentArquivar"><i class="fas fa-box-archive me-2"></i>Encerrar aulas / arquivar aluno</button></div>`);
    }
    const bind = (id, fn) => { const el = $(id); if (el) el.onclick = () => { bootstrap.Modal.getInstance($('modalAluno360'))?.hide(); fn(); }; };
    bind('v4StudentNewLesson', () => agendarPara(alunoId));
    bind('v4StudentPayment', () => { window.showSection?.('financeiro'); setTimeout(() => { const f = $('finAluno'); if (f) { f.value = alunoId; window.renderFinanceiro?.(); } }, 80); });
    bind('v4StudentPed', () => { window.showSection?.('pedagogico'); setTimeout(() => { const f = $('pedAlunoFiltro'); if (f) { f.value = alunoId; f.dispatchEvent(new Event('change')); } }, 80); });
    bind('v4StudentMessage', () => { window.showSection?.('comunicacao'); setTimeout(() => { const f = $('msgAluno'); if (f) { f.value = alunoId; window.atualizarMensagem?.(); } }, 80); });
    bind('v4StudentInvite', () => { window.showSection?.('alunos'); setTimeout(() => { const f = $('inviteAluno'); if (f) { f.value = alunoId; f.scrollIntoView({ behavior: 'smooth', block: 'center' }); $('inviteEmail')?.focus(); } }, 80); });
    bind('v4StudentCobrar', () => window.gerarPixParaAluno?.(alunoId));
    bind('v4StudentEditar', () => window.editarAluno?.(alunoId));
    bind('v4StudentArquivar', () => encerrarAluno(alunoId));
    bootstrap.Modal.getOrCreateInstance($('modalAluno360')).show();
  };

  function encerrarAluno(alunoId) {
    const s = S(); const aluno = s.alunos.find((a) => a.id === alunoId); if (!aluno) return;
    const futuras = s.eventos.filter((e) => e.alunoId === alunoId && ativa(e) && (parse(e.start) || 0) > new Date());
    confirmar('Encerrar aulas', `Arquivar <strong>${esc(aluno.nome)}</strong>${futuras.length ? ` e cancelar as <strong>${futuras.length}</strong> aula(s) futura(s)` : ''}? O histórico e as cobranças em aberto continuam.`, async () => {
      await acao(async () => {
        const r = futuras.length ? await P().cancelarAulas(futuras.map((e) => e.id)) : { canceladas: 0, googlePendentes: 0 };
        await P().atualizarAluno(alunoId, { ativo: false });
        return r;
      }, (r) => `Aluno arquivado${r?.canceladas ? ` · ${r.canceladas} aula(s) cancelada(s)` : ''}${r?.googlePendentes ? ` · ${r.googlePendentes} evento(s) ficaram no Google (conecte para remover)` : ''}.`);
    });
  }

  function agendarPara(alunoId) {
    window.abrirNovaAulaHoje?.();
    setTimeout(() => { const sel = $('eventoAluno'); if (sel) { sel.value = alunoId; sel.dispatchEvent(new Event('change', { bubbles: true })); } }, 150);
  }

  // ---------- AGENDAMENTO: valor, duração, modalidade e local a partir do histórico ----------
  function autopreencherAula() {
    if ($('eventoId')?.value) return; // só para aula nova
    const s = S(); const alunoId = $('eventoAluno')?.value; const aluno = s.alunos.find((a) => a.id === alunoId); if (!aluno) return;
    const ultima = s.eventos.filter((e) => e.alunoId === alunoId && ativa(e)).sort((a, b) => (parse(b.start) || 0) - (parse(a.start) || 0))[0];
    const valor = aluno.valorAula ?? ultima?.valor;
    if (valor !== undefined && valor !== null && valor !== '') $('eventoValor').value = valor;
    if (ultima?.modalidade && $('eventoModalidade')) $('eventoModalidade').value = ultima.modalidade;
    if (ultima?.local !== undefined && $('eventoLocal') && !$('eventoLocal').value) $('eventoLocal').value = ultima.local || '';
    const dur = ultima ? Math.round(((parse(ultima.end) || 0) - (parse(ultima.start) || 0)) / 60000) : 0;
    const ini = $('eventoHora')?.value;
    if (dur > 0 && dur <= 300 && ini) { const [h, m] = ini.split(':').map(Number); const fim = new Date(2000, 0, 1, h, m + dur); $('eventoFim').value = `${pad(fim.getHours())}:${pad(fim.getMinutes())}`; }
    const dica = $('pgDicaAula') || (() => { const d = document.createElement('div'); d.id = 'pgDicaAula'; d.className = 'form-text'; $('eventoAluno')?.parentElement?.appendChild(d); return d; })();
    dica.textContent = ultima ? `Preenchido com base na última aula (${ddmm(ultima.start)}, ${dur} min, ${money(valor)}).` : (aluno.valorAula ? `Valor padrão do aluno: ${money(aluno.valorAula)}.` : '');
  }

  // ---------- eventos (delegação: um ouvinte para todas as telas) ----------
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-pg]'); if (!el) return;
    const tipo = el.dataset.pg; const id = el.dataset.id; const alunoId = el.dataset.aluno; const s = S();
    ev.preventDefault();
    const aula = id ? s.eventos.find((e) => e.id === id) : null;
    switch (tipo) {
      case 'nova': return window.abrirNovaAulaHoje?.();
      case 'ir-sala': case 'ir-sala-pend': window.showSection?.('aulas-operacao'); if ($('v4AulaFiltro')) { $('v4AulaFiltro').value = 'pendentes'; window.renderAulasOperacao(); } return;
      case 'ficha': return alunoId && window.abrirAluno360(alunoId);
      case 'editar': return window.v4OpenLesson?.(id);
      case 'fechar': return abrirFechamento(id);
      case 'dada': return aula && abrirFechamento(id, 'presente');
      case 'faltou': return aula && abrirFechamento(id, 'falta_cobrada');
      case 'pagar': return aula && confirmar('Confirmar recebimento', `Marcar a aula de <strong>${esc(aula.alunoNome)}</strong> (${esc(ddmm(aula.start))}) como paga — ${money(aula.valor)} via Pix?`, () => acao(() => P().pagarAulas([id], 'pix'), 'Pagamento registrado.'), 'info');
      case 'pix-aluno': return window.gerarPixParaAluno?.(alunoId);
      case 'receber-tudo': {
        const lista = aulasEmAberto(alunoId); if (!lista.length) return;
        const total = lista.reduce((t, a) => t + Number(a.valor || 0), 0);
        return confirmar('Confirmar recebimento', `Marcar <strong>${lista.length}</strong> aula(s) de <strong>${esc(lista[0].alunoNome)}</strong> como pagas — <strong>${money(total)}</strong> via Pix?<br><small class="text-muted">As finanças do Jair OS recebem o lançamento automaticamente.</small>`, () => acao(() => P().pagarAulas(lista.map((a) => a.id), 'pix'), (n) => `${n} aula(s) quitada(s).`), 'info');
      }
      case 'orfa-recriar': {
        const nome = el.dataset.nome; const lista = s.eventos.filter((e) => String(e.alunoNome || 'Sem nome').trim() === nome && !s.alunos.some((a) => a.id === e.alunoId));
        return confirmar('Recriar aluno', `Criar o cadastro <strong>${esc(nome)}</strong> e religar ${lista.length} aula(s)?`, () => acao(async () => { const novo = await P().criarAluno({ nome, materia: (String(lista[0]?.title || '').match(/\(([^)]*)\)/) || [])[1] || '' }); await P().atualizarAluno(novo, { ativo: false }); await P().vincularAulas(lista.map((e) => e.id), novo); }, 'Aluno recriado (arquivado) e aulas religadas.'), 'info');
      }
      case 'corrigir-pagoem': {
        const lista = s.eventos.filter((e) => e.status === 'pago' && !e.pagoEm);
        return acao(async () => { for (const a of lista) await P().atualizarAulas([a.id], { pagoEm: a.start }); return lista.length; }, (n) => `${n} data(s) de pagamento preenchida(s).`);
      }
      case 'marcar-realizadas': {
        const lista = s.eventos.filter((e) => sit(e) === 'agendada' && (parse(e.end) || parse(e.start) || new Date()) < new Date(Date.now() - 86400000));
        return confirmar('Marcar como realizadas', `Marcar <strong>${lista.length}</strong> aula(s) passada(s) como realizadas? Pagamentos não mudam.`, () => acao(() => P().atualizarAulas(lista.map((e) => e.id), { statusAula: 'realizada' }), 'Aulas atualizadas.'), 'info');
      }
      case 'lead-converter': {
        const l = (s.leads || []).find((x) => x.id === id); if (!l) return;
        return confirmar('Converter em aluno', `Cadastrar <strong>${esc(l.nome)}</strong> como aluno?`, () => acao(async () => { const novo = await P().criarAluno({ nome: l.nome, tel: l.tel, materia: l.interesse, origemLeadId: l.id }); await window.v4UpdateLead(l.id, { etapa: 'convertido', alunoId: novo }); return novo; }, 'Aluno cadastrado. Agende a primeira aula pela ficha.').then((novo) => novo && setTimeout(() => window.abrirAluno360(novo), 700)), 'info');
      }
      case 'lead-excluir': return confirmar('Excluir contato', 'Excluir este contato do CRM?', () => acao(() => window.v4DeleteLead(id), 'Contato excluído.'));
    }
  });
  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.matches?.('[data-lead-etapa]')) acao(() => window.v4UpdateLead(t.dataset.leadEtapa, { etapa: t.value }), 'Etapa atualizada.');
    if (t.matches?.('[data-orfa-select]') && t.value) {
      const nome = t.dataset.orfaSelect; const s = S(); const aluno = s.alunos.find((a) => a.id === t.value);
      const lista = s.eventos.filter((e) => String(e.alunoNome || 'Sem nome').trim() === nome && !s.alunos.some((a) => a.id === e.alunoId));
      confirmar('Vincular aulas', `Vincular ${lista.length} aula(s) de "${esc(nome)}" a <strong>${esc(aluno?.nome)}</strong>?`, () => acao(() => P().vincularAulas(lista.map((e) => e.id), t.value), 'Aulas vinculadas.'), 'info');
    }
    if (t.id === 'eventoAluno') autopreencherAula();
  });

  function boot() {
    const form = $('v4CrmForm');
    if (form && !form.dataset.pgBound) {
      form.dataset.pgBound = '1'; // não usar data-pg: a delegação de cliques trataria o formulário como botão de ação
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault(); // antes o formulário recarregava a página e o contato se perdia
        if (!window.v4CreateLead) return toast('Aguarde o carregamento do sistema.', 'warning');
        const nome = $('v4CrmNome').value.trim(); if (!nome) return;
        const ok = await acao(() => window.v4CreateLead({ nome, tel: $('v4CrmTel').value, interesse: $('v4CrmInteresse').value, origem: $('v4CrmOrigem').value, etapa: $('v4CrmEtapa').value }), 'Contato salvo no CRM.');
        if (ok) form.reset();
      });
    }
    const link = $('link-aulas-operacao');
    if (link && !$('pgBadgeSala')) link.insertAdjacentHTML('beforeend', ' <span class="sidebar-badge" id="pgBadgeSala" style="display:none" title="Aulas esperando fechamento">0</span>');
    let acaoUrl = new URLSearchParams(location.search).get('acao');
    window.addEventListener('pg:dados', () => {
      if (acaoUrl && S().alunos.length) {
        const a = acaoUrl; acaoUrl = null; history.replaceState(null, '', location.pathname);
        if (a === 'nova-aula') setTimeout(() => window.abrirNovaAulaHoje?.(), 300);
        if (a === 'receber') setTimeout(() => $('dashPendentes')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300);
      }
      window.pgRenderDashboard();
      if ($('aulas-operacao')?.classList.contains('active')) window.renderAulasOperacao();
      if ($('crm')?.classList.contains('active')) window.renderCRM();
    });
    setInterval(() => { if (document.visibilityState === 'visible' && $('dashboard')?.classList.contains('active')) window.pgRenderDashboard(); }, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
