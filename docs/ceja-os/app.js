(function() {
  "use strict";
  if (window.top !== window.self) {
    document.getElementById("app").textContent = "Por segurança, o CEJA OS só abre diretamente no navegador, não dentro de outra página.";
    try {
      window.top.location.replace(window.location.href);
    } catch {
    }
    throw new Error("CEJA OS embutido em outra página: execução interrompida");
  }
  const CFG = window.CEJA_CONFIG || {};
  const Motor = window.CejaMotor;
  const Sorteio = window.CejaSorteio;
  const Grade = window.CejaGrade;
  const app = document.getElementById("app");
  const LOGO = CFG.logo || "marca/ceja-logo.png";
  const CHAVE_LEMBRAR = "ceja-os:lembrar";
  function lerLocal(k) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  }
  function gravarLocal(k, v) {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
    }
  }
  const lembrar = () => lerLocal(CHAVE_LEMBRAR) === "1";
  const armazenamentoSessao = {
    getItem(k) {
      try {
        return (lembrar() ? window.localStorage : window.sessionStorage).getItem(k);
      } catch {
        return null;
      }
    },
    setItem(k, v) {
      try {
        (lembrar() ? window.localStorage : window.sessionStorage).setItem(k, v);
      } catch {
      }
    },
    removeItem(k) {
      try {
        window.localStorage.removeItem(k);
        window.sessionStorage.removeItem(k);
      } catch {
      }
    }
  };
  const sb = window.supabase.createClient(CFG.url, CFG.chavePublica, {
    auth: { storage: armazenamentoSessao, storageKey: "ceja-os-sessao", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: { headers: { "x-client-info": "ceja-os-web" } }
  });
  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }
  const DIAS = ["", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado", "domingo"];
  const DIAS_CURTOS = ["", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const ehData = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
  const ehHora = (s) => /^\d{2}:\d{2}$/.test(s || "");
  function fmtData(d) {
    if (!d) return "—";
    const [a, m, dia] = String(d).slice(0, 10).split("-");
    return `${dia}/${m}/${a}`;
  }
  function fmtDataHora(ts) {
    if (!ts) return "—";
    const d = new Date(ts);
    return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  const fmtHora = (h) => h ? String(h).slice(0, 5) : "";
  function diaSemana(d) {
    const [a, m, dia] = d.split("-").map(Number);
    const w = new Date(Date.UTC(a, m - 1, dia)).getUTCDay();
    return w === 0 ? 7 : w;
  }
  function somarDias(d, n) {
    const [a, m, dia] = d.split("-").map(Number);
    const x = new Date(Date.UTC(a, m - 1, dia + n));
    return x.toISOString().slice(0, 10);
  }
  const fmtLonga = (d) => `${DIAS[diaSemana(d)]}, ${fmtData(d)}`;
  function fmtNota(v) {
    if (v === null || v === void 0 || v === "") return "";
    const n = Number(v);
    if (!Number.isFinite(n)) return "";
    return n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  }
  const fmtPct = (v) => v === null || v === void 0 ? "—" : `${Number(v).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  const NOMES_PAPEL = { professor: "Professor(a)", coordenador: "Coordenação", diretor: "Direção" };
  function rotuloPerfil(sep) {
    if (S.ctx.familia) return S.ctx.tipo_familia === "estudante" ? "Estudante" : "Responsável";
    return papeis().map((p) => NOMES_PAPEL[p]).join(sep);
  }
  const ROTULO_FREQ = { P: "Presente", F: "Falta", A: "Atraso", J: "Falta justificada" };
  const SEGMENTOS = { EI: "Educação Infantil", EF1: "Ensino Fundamental I", EF2: "Ensino Fundamental II", EM: "Ensino Médio", EJA: "EJA", TEC: "Técnico" };
  const TURNOS = { manha: "Manhã", tarde: "Tarde", noite: "Noite", integral: "Integral" };
  const porId = (lista, id) => lista.find((x) => x.id === id);
  const agrupar = (lista, f) => lista.reduce((m, x) => (m.get(f(x)) ? m.get(f(x)).push(x) : m.set(f(x), [x]), m), /* @__PURE__ */ new Map());
  const ordenarPor = (lista, f) => [...lista].sort((a, b) => String(f(a)).localeCompare(String(f(b)), "pt-BR", { numeric: true }));
  class ErroUsuario extends Error {
    constructor(mensagem, codigo, detalhe) {
      super(mensagem);
      this.codigo = codigo;
      this.detalhe = detalhe;
    }
  }
  function traduzirErro(e) {
    if (!e) return new ErroUsuario("Erro desconhecido.");
    if (e instanceof ErroUsuario) return e;
    if (e instanceof Planilha.ErroPlanilha) return new ErroUsuario(e.message);
    const msg = String(e.message || e.error_description || e.msg || e);
    const m = msg.match(/^([A-Z_]{4,}):\s*(.*)$/s);
    if (m) return new ErroUsuario(m[2] || m[1], m[1], e.details);
    if (/permission denied|row-level security/i.test(msg)) return new ErroUsuario("Você não tem permissão para esta ação.", "SEM_PERMISSAO");
    if (/JWT|session|token/i.test(msg)) return new ErroUsuario("Sua sessão terminou. Entre novamente.", "SESSAO");
    if (/Failed to fetch|NetworkError|network/i.test(msg)) return new ErroUsuario("Sem conexão com o servidor. Verifique a internet e tente de novo.", "REDE");
    if (/duplicate key/i.test(msg)) return new ErroUsuario("Já existe um registro com estes dados.", "DUPLICADO");
    if (/violates check constraint|invalid input/i.test(msg)) return new ErroUsuario("Dados fora do formato permitido.", "DADOS_INVALIDOS");
    if (/foreign key/i.test(msg)) return new ErroUsuario("Este registro está em uso e não pode ser removido.", "EM_USO");
    return new ErroUsuario(msg.slice(0, 300));
  }
  async function q(promessa) {
    const { data, error, count } = await promessa;
    if (error) throw traduzirErro(error);
    return count !== void 0 && count !== null && data === null ? count : data;
  }
  const rpc = (fn, args) => q(sb.rpc(fn, args || {}));
  async function funcaoServidor(nome, acao, dados2) {
    const { data } = await sb.auth.getSession();
    let r;
    try {
      r = await fetch(`${CFG.url}/functions/v1/${nome}`, {
        method: "POST",
        headers: { "content-type": "application/json", apikey: CFG.chavePublica, ...data.session ? { authorization: `Bearer ${data.session.access_token}` } : {} },
        body: JSON.stringify({ acao, ...dados2 || {} })
      });
    } catch {
      throw new ErroUsuario("Sem conexão com o servidor. Verifique a internet e tente de novo.", "REDE");
    }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new ErroUsuario(j.mensagem || "Não foi possível concluir a operação.", j.codigo);
    return j;
  }
  const acessos = (acao, dados2) => funcaoServidor("acessos", acao, dados2);
  const familias = (acao, dados2) => funcaoServidor("familias", acao, dados2);
  const S = {
    ctx: null,
    // meu_contexto
    base: null,
    // períodos, segmentos, disciplinas, calendário (por escola)
    tds: null,
    // vínculos visíveis
    aviso: null
  };
  const papeis = () => S.ctx && S.ctx.papeis || [];
  const tem = (...p) => p.some((x) => papeis().includes(x));
  const gestor = () => tem("coordenador", "diretor");
  const familia = () => !!(S.ctx && S.ctx.familia);
  const hoje = () => S.ctx && S.ctx.hoje || (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  function invalidar(...chaves) {
    for (const k of chaves.length ? chaves : ["base", "tds", "portalInicio", "alunoFamilia"]) S[k] = null;
  }
  async function base() {
    if (S.base) return S.base;
    const [periodos, segmentos, disciplinas, calendario] = await Promise.all([
      q(sb.from("periodos").select("*").order("ano").order("ordem")),
      q(sb.from("segmentos").select("*").order("ordem")),
      q(sb.from("disciplinas").select("*").order("nome")),
      todas(() => sb.from("calendario").select("data, tipo, descricao").order("data"))
    ]);
    S.base = { periodos, segmentos, disciplinas, calendario, semAula: new Set(calendario.filter((c) => c.tipo !== "evento").map((c) => c.data)) };
    return S.base;
  }
  async function tds() {
    if (S.tds) return S.tds;
    const r = await todas(() => sb.from("turma_disciplinas").select("id, turma_id, disciplina_id, professor_id, ativo, turmas(id, codigo, serie, segmento, ano, turno), disciplinas(id, nome, sigla), perfis(nome)"));
    S.tds = ordenarPor(r, (x) => `${x.turmas?.codigo} ${x.disciplinas?.nome}`);
    return S.tds;
  }
  const leciona = (td) => td && td.professor_id === S.ctx.usuario_id && tem("professor");
  const rotuloTd = (td) => td ? `${td.turmas?.codigo ?? "?"} · ${td.disciplinas?.nome ?? "?"}` : "—";
  function periodoDaData(b, d) {
    return b.periodos.find((p) => p.inicio <= d && d <= p.fim) || null;
  }
  function periodoAtual(b) {
    const h = hoje();
    return periodoDaData(b, h) || [...b.periodos].reverse().find((p) => p.inicio <= h) || b.periodos[0] || null;
  }
  function regraVigente(regras, segmento, data) {
    const ok = regras.filter((r) => r.status === "aprovada" && (r.segmento === null || r.segmento === segmento) && r.vigencia_inicio <= data && (!r.vigencia_fim || r.vigencia_fim >= data));
    ok.sort((a, b) => (a.segmento === null) - (b.segmento === null) || b.versao - a.versao);
    return ok[0] || null;
  }
  const vigenteNa = (m, d) => m.status !== "cancelada" && m.inicio <= d && (!m.fim || m.fim >= d);
  function rota() {
    const h = location.hash.replace(/^#/, "") || "/";
    const [caminho, busca] = h.split("?");
    return { partes: caminho.split("/").filter(Boolean), q: new URLSearchParams(busca || "") };
  }
  function ir(h) {
    if (location.hash === h) render();
    else location.hash = h;
  }
  function marca(t = 46, cls = "") {
    return `<img src="${LOGO}" width="${t}" height="${t}" alt="Logomarca do Centro de Ensino de Jacarepaguá (CEJA)" class="logo ${cls}">`;
  }
  const etq = (cor, t) => `<span class="etiqueta ${cor}">${esc(t)}</span>`;
  const aviso = (tipo, html) => `<div class="aviso ${tipo}" role="${tipo === "erro" ? "alert" : "status"}">${html}</div>`;
  const opcoes = (lista, sel) => lista.map(([v, r]) => `<option value="${esc(v)}" ${String(v) === String(sel ?? "") ? "selected" : ""}>${esc(r)}</option>`).join("");
  const carregando = (t = "Carregando…") => `<p class="muted carregando" role="status">${esc(t)}</p>`;
  function itensMenu() {
    const it = [];
    const add = (h, r) => !it.some((x) => x[0] === h) && it.push([h, r]);
    if (familia()) {
      add("familia", "Início");
      add("familia/notas", "Notas");
      add("familia/frequencia", "Frequência");
      add("familia/recados", "Recados");
      add("familia/ocorrencias", "Ocorrências");
      add("familia/escola", "Horário e escola");
      add("conta", "Minha conta");
      return it;
    }
    if (tem("diretor")) add("painel", "Painel da direção");
    else if (tem("coordenador")) add("painel", "Painel da coordenação");
    if (tem("professor")) add("professor", gestor() ? "Minhas aulas" : "Início");
    if (gestor()) {
      add("implantacao", "Implantação");
      add("turmas", "Turmas e diários");
      add("grade", "Montar a grade");
      add("avaliacoes", "Avaliações");
      add("estudantes", "Estudantes");
      add("periodos", "Períodos");
      add("regras", "Regras de avaliação");
    }
    add("provas", "Provas");
    add("sorteio", gestor() ? "Sorteio de salas" : "Fiscalização");
    add("retificacoes", gestor() ? "Retificações" : "Pedidos de correção");
    add("recados", "Recados às famílias");
    add("ocorrencias", "Ocorrências");
    if (gestor()) add("familias", "Acessos das famílias");
    if (tem("diretor")) {
      add("equipe", "Equipe e acessos");
      add("seguranca", "Backup e segurança");
      add("auditoria", "Auditoria");
    }
    add("conta", "Minha conta");
    return it;
  }
  // guia da tela atual, na página de ajuda (abre em outra aba para não perder o que está sendo digitado)
  const AJUDA_TELA = [[/^familia\/notas/, "f-notas"], [/^familia\/frequencia/, "f-frequencia"], [/^familia\/recados/, "f-recados"], [/^familia\/ocorrencias/, "f-ocorrencias"], [/^familia\/escola/, "f-horario"], [/^familia/, "f-inicio"],
    [/^td\/[^/]+\/aula/, "p-chamada"], [/^td\/[^/]+\/notas\?.*ver=tabela/, "p-medias"], [/^td\/[^/]+\/notas/, "p-notas"], [/^td\/[^/]+\/diario/, "p-diario"], [/^provas/, "p-provas"], [/^sorteio/, "p-fiscal"], [/^retificacoes/, "p-correcao"], [/^recados\?.*ver=/, "p-respostas"], [/^recados/, "p-recado"], [/^ocorrencias/, "p-ocorrencia"], [/^professor/, "p-inicio"]];
  function linkAjuda() {
    const h = location.hash.replace(/^#\//, "");
    const id = /^conta/.test(h) ? familia() ? "f-conta" : "p-conta" : AJUDA_TELA.find(([r]) => r.test(h))?.[1];
    return `ajuda.html#${id || (familia() ? "familias" : "professores")}`;
  }
  const nomeEscola = () => S.ctx?.escola?.nome || "Centro de Ensino de Jacarepaguá";
  function shell(conteudo, ativo) {
    const pap = rotuloPerfil(" · ");
    return `<a href="#conteudo" class="pular-conteudo">Pular para o conteúdo</a>
<header class="topo"><div class="topo-interno">
  <a href="#/" class="marca-link" aria-label="CEJA OS — início">${marca(46, "marca-img")}
    <span class="titulo-app"><strong>CEJA OS — Gestão Acadêmica</strong><span>${esc(nomeEscola())}</span></span></a>
  <div class="usuario"><div><span class="nome-usuario">${esc(S.ctx.nome)}</span><small>${esc(pap)}</small></div>
  <a class="link-ajuda" href="${linkAjuda()}" target="_blank" rel="noopener">Ajuda</a><button type="button" class="btn pequeno btn-sair" data-acao="sair">Sair</button></div>
</div></header>
<nav class="navegacao" aria-label="Menu principal"><ul>${itensMenu().map(([h, r]) => `<li><a href="#/${h}" ${ativo === h ? 'aria-current="page"' : ""}>${esc(r)}</a></li>`).join("")}</ul></nav>
<main class="conteudo" id="conteudo">${S.aviso ? aviso(S.aviso.tipo, esc(S.aviso.texto)) : ""}${conteudo}</main>
<footer class="rodape">CEJA OS · ${esc(nomeEscola())} · Dados pessoais protegidos conforme a LGPD · Acesso registrado em auditoria</footer>`;
  }
  function caixaAcesso(titulo, sub, corpo, largo) {
    return `<main class="pagina-acesso"><div class="caixa-acesso ${largo ? "largo" : ""}">
  <div class="marca">${marca(96)}<div><h1>CEJA OS — Gestão Acadêmica</h1><p class="sub">Centro de Ensino de Jacarepaguá</p></div></div>
  <h2 class="titulo-acesso">${esc(titulo)}</h2>${sub ? `<p class="muted pequeno">${sub}</p>` : ""}${corpo}</div></main>`;
  }
  function cabecalho(titulo, sub, acoes2 = "") {
    return `<div class="cabecalho-pagina"><div><h1>${esc(titulo)}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</div>${acoes2 ? `<div class="acoes">${acoes2}</div>` : ""}</div>`;
  }
  function seletorPeriodo(b, atual, base2) {
    return `<label class="linha seletor-periodo"><span class="rotulo-campo">Período</span><select data-ir-param="${esc(base2)}" data-param="periodo">${opcoes(
      b.periodos.map((p) => [p.id, `${p.nome} ${p.ano} (${p.status})`]),
      atual && atual.id
    )}</select></label>`;
  }
  function cartaoCredencial(c, titulo = "Acesso criado") {
    const site = CFG.endereco || (location.protocol === "file:" || !location.origin || location.origin === "null" ? "arquivo CEJA-OS.html (abrir no navegador)" : location.origin + location.pathname);
    return `<section class="cartao credencial" aria-live="polite"><h2>${esc(titulo)}</h2>
  <p class="pequeno">Entregue estes dados <strong>somente à própria pessoa</strong>. A senha é provisória: no primeiro acesso o sistema exige uma senha pessoal${c.precisaMfa ? " e a configuração do aplicativo autenticador" : ""}.</p>
  <dl class="dados-credencial"><dt>Endereço</dt><dd>${esc(site)}</dd>
  <dt>Usuário</dt><dd><code>${esc(c.usuario)}</code></dd><dt>Senha provisória</dt><dd><code class="codigo-segredo">${esc(c.senha_provisoria)}</code></dd>${c.nome ? `<dt>Nome</dt><dd>${esc(c.nome)}</dd>` : ""}</dl>
  <div class="linha nao-imprimir"><button type="button" class="btn secundario" data-acao="imprimir-credencial">Imprimir</button>
  <button type="button" class="btn fantasma" data-acao="copiar-credencial" data-texto="${esc(`Endereço: ${site}
Usuário: ${c.usuario}
Senha provisória: ${c.senha_provisoria}`)}">Copiar</button></div>
  <p class="pequeno muted">Esta senha não fica gravada em lugar nenhum e não será mostrada de novo. Se perder, gere uma nova.</p></section>`;
  }
  const emailLogin = (usuario) => `ceja.${usuario}@${CFG.dominioLogin}`;
  let senhaRecente = null;
  let mfaPendente = null;
  function telaLogin(msg) {
    imp = null; // nada da planilha fica na memória depois de sair
    return caixaAcesso(
      "Entrar",
      "",
      `<form data-form="login" novalidate>
      ${msg ? aviso(msg.tipo, esc(msg.texto)) : ""}<div id="msg-login"></div>
      <div class="campo"><label for="f-usuario">Usuário</label><input id="f-usuario" name="usuario" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required placeholder="nome.sobrenome"></div>
      <div class="campo"><label for="f-senha">Senha</label><input id="f-senha" name="senha" type="password" autocomplete="current-password" required></div>
      <label class="checks"><input type="checkbox" name="lembrar" value="1" ${lerLocal(CHAVE_LEMBRAR) === "1" ? "checked" : ""}> Manter conectado neste dispositivo <span class="muted">(não use em computadores compartilhados)</span></label>
      <button class="btn grande largura-total" type="submit">Entrar</button></form>
    <p class="pequeno muted centro-texto mt-2">Acesso individual e intransferível; todas as operações são registradas. Esqueceu a senha? A <strong>direção da escola</strong> gera uma nova senha provisória para você.</p>
    <p class="centro-texto"><a href="ajuda.html" target="_blank" rel="noopener">Primeira vez aqui? Veja como entrar</a></p>
    <p class="pequeno centro-texto"><a href="#/recuperar">A direção perdeu o acesso? Usar a chave de recuperação</a></p>`
    );
  }
  async function enviarLogin(f) {
    const d = Object.fromEntries(new FormData(f).entries());
    const usuario = String(d.usuario || "").trim().toLowerCase();
    const alvo = f.querySelector("#msg-login");
    if (!/^[a-z0-9]+([._-][a-z0-9]+)*$/.test(usuario) || !d.senha) {
      alvo.innerHTML = aviso("erro", "Preencha o usuário e a senha (usuário sem espaços nem acentos).");
      return;
    }
    gravarLocal(CHAVE_LEMBRAR, d.lembrar ? "1" : null);
    const botao = f.querySelector("button[type=submit]");
    botao.disabled = true;
    botao.textContent = "Entrando…";
    const { error } = await sb.auth.signInWithPassword({ email: emailLogin(usuario), password: d.senha });
    botao.disabled = false;
    botao.textContent = "Entrar";
    if (error) {
      const m = String(error.message || "");
      alvo.innerHTML = aviso("erro", /banned/i.test(m) ? "Conta desativada. Procure a direção da escola." : /rate|too many/i.test(m) ? "Muitas tentativas. Aguarde alguns minutos e tente novamente." : /fetch|network/i.test(m) ? "Sem conexão com o servidor." : "Usuário ou senha incorretos.");
      f.querySelector("#f-senha").value = "";
      return;
    }
    senhaRecente = d.senha;
    S.aviso = null;
    invalidar();
    if (await iniciarSessao()) render();
  }
  async function iniciarSessao() {
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      S.ctx = null;
      app.innerHTML = telaLogin(S.aviso);
      S.aviso = null;
      return false;
    }
    let ctx;
    try {
      ctx = await rpc("meu_contexto");
    } catch (e) {
      app.innerHTML = telaLogin({ tipo: "erro", texto: traduzirErro(e).message });
      return false;
    }
    if (!ctx || ctx.sessao_valida === false) {
      await sb.auth.signOut({ scope: "local" });
      app.innerHTML = telaLogin({ tipo: "alerta", texto: "Sua sessão terminou (prazo de segurança, senha redefinida ou conta alterada). Entre novamente." });
      return false;
    }
    if (ctx.sem_perfil) {
      await sb.auth.signOut({ scope: "local" });
      app.innerHTML = telaLogin({ tipo: "erro", texto: "Esta conta não tem perfil de acesso no CEJA OS." });
      return false;
    }
    if (ctx.ativo === false) {
      await sb.auth.signOut({ scope: "local" });
      app.innerHTML = telaLogin({ tipo: "erro", texto: "Conta desativada. Procure a direção da escola." });
      return false;
    }
    if (ctx.escola && ctx.escola.status !== "ativa") {
      await sb.auth.signOut({ scope: "local" });
      app.innerHTML = telaLogin({ tipo: "erro", texto: "O sistema está bloqueado no momento. Procure a direção da escola." });
      return false;
    }
    S.ctx = ctx;
    if (ctx.deve_trocar_senha) {
      app.innerHTML = telaTrocarSenha();
      return false;
    }
    if (ctx.precisa_mfa && ctx.aal !== "aal2") {
      app.innerHTML = await telaMfa();
      return false;
    }
    senhaRecente = null;
    return true;
  }
  function regrasSenha() {
    return "Mínimo de 10 caracteres, com letras e números; não use o seu usuário nem sequências óbvias.";
  }
  function telaTrocarSenha() {
    return caixaAcesso(
      "Defina sua senha pessoal",
      `Olá, <strong>${esc(S.ctx.nome)}</strong>. Você entrou com uma senha provisória. ${regrasSenha()}`,
      `<form data-form="trocar-senha"><div id="msg-trocar"></div>
      ${senhaRecente ? "" : '<div class="campo"><label for="t-atual">Senha provisória (atual)</label><input id="t-atual" name="atual" type="password" autocomplete="current-password" required></div>'}
      <div class="campo"><label for="t-nova">Nova senha</label><input id="t-nova" name="nova" type="password" autocomplete="new-password" minlength="10" maxlength="72" required></div>
      <div class="campo"><label for="t-conf">Repita a nova senha</label><input id="t-conf" name="confirma" type="password" autocomplete="new-password" required></div>
      <button class="btn grande largura-total" type="submit">Salvar senha</button></form>
      <p class="pequeno centro-texto mt-2"><button type="button" class="btn fantasma pequeno" data-acao="sair">Sair</button></p>`
    );
  }
  function validarSenhaLocal(nova, confirma) {
    if (nova !== confirma) return "As senhas digitadas não conferem.";
    if (nova.length < 10) return "A senha deve ter pelo menos 10 caracteres.";
    if (!/[A-Za-zÀ-ÿ]/.test(nova) || !/[0-9]/.test(nova)) return "Use letras e números na senha.";
    return null;
  }
  async function enviarTrocaSenha(f, alvoId = "msg-trocar", depois) {
    const d = Object.fromEntries(new FormData(f).entries());
    const alvo = document.getElementById(alvoId);
    const atual = d.atual || senhaRecente;
    const erro = validarSenhaLocal(d.nova || "", d.confirma || "");
    if (erro) return alvo.innerHTML = aviso("erro", esc(erro));
    if (!atual) return alvo.innerHTML = aviso("erro", "Informe a senha atual.");
    const email = (await sb.auth.getSession()).data.session?.user?.email;
    try {
      await (familia() ? familias : acessos)("minha_senha", { atual, nova: d.nova });
    } catch (e) {
      alvo.innerHTML = aviso("erro", esc(e.message));
      return;
    }
    senhaRecente = null;
    f.reset();
    const novo = email ? await sb.auth.signInWithPassword({ email, password: d.nova }) : { error: true };
    S.ctx = null;
    invalidar();
    if (novo.error) {
      S.aviso = { tipo: "sucesso", texto: "Senha alterada. Entre novamente com a nova senha." };
      return iniciarSessao();
    }
    if (depois) return depois();
    S.aviso = { tipo: "sucesso", texto: "Senha pessoal definida com sucesso." };
    if (await iniciarSessao()) render();
  }
  function qrSeguro(u) {
    const i = String(u || "").indexOf(",");
    if (i < 0) return "";
    const corpo = u.slice(i + 1);
    return corpo.includes("<") ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(corpo)}` : u;
  }
  let mfaEmAndamento = null;
  function telaMfa() {
    if (!mfaEmAndamento) mfaEmAndamento = montarTelaMfa().finally(() => mfaEmAndamento = null);
    return mfaEmAndamento;
  }
  async function montarTelaMfa() {
    const { data, error } = await sb.auth.mfa.listFactors();
    if (error) return caixaAcesso("Segundo fator", "", aviso("erro", esc(traduzirErro(error).message)));
    const verificado = (data.totp || []).find((x) => x.status === "verified");
    if (verificado) {
      return caixaAcesso(
        "Confirme o segundo fator",
        "Abra o aplicativo autenticador (Google Authenticator, Microsoft Authenticator, Authy…) e digite o código de 6 dígitos do CEJA OS.",
        `<form data-form="mfa-verificar" data-fator="${esc(verificado.id)}"><div id="msg-mfa"></div>
        <div class="campo"><label for="m-codigo">Código de 6 dígitos</label><input id="m-codigo" name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required class="codigo-otp"></div>
        <button class="btn grande largura-total" type="submit">Confirmar</button></form>
        <p class="pequeno muted centro-texto mt-2">Perdeu o celular? Peça à direção para redefinir o seu segundo fator.</p>
        <p class="pequeno centro-texto"><button type="button" class="btn fantasma pequeno" data-acao="sair">Sair</button></p>`
      );
    }
    const pendente = mfaPendente && (data.all || []).some((f) => f.id === mfaPendente.factorId && f.status !== "verified");
    if (!pendente) {
      for (const f of data.all || []) if (f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
      const e = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `CEJA OS ${(/* @__PURE__ */ new Date()).toISOString().slice(0, 16)}` });
      if (e.error) return caixaAcesso("Segundo fator", "", aviso("erro", esc(traduzirErro(e.error).message)));
      mfaPendente = { factorId: e.data.id, qr: qrSeguro(e.data.totp.qr_code), secret: e.data.totp.secret };
    }
    return caixaAcesso(
      "Configure o segundo fator (obrigatório)",
      "Para proteger os dados dos estudantes, contas de gestão usam um segundo fator. Instale um aplicativo autenticador no celular e leia o QR Code abaixo.",
      `<form data-form="mfa-ativar"><div id="msg-mfa"></div>
      <div class="qr"><img src="${esc(mfaPendente.qr)}" width="200" height="200" alt="QR Code para o aplicativo autenticador"></div>
      <p class="pequeno">Não consegue ler? Digite esta chave no aplicativo: <code class="codigo-segredo">${esc(mfaPendente.secret)}</code></p>
      <div class="campo"><label for="m-codigo">Código de 6 dígitos mostrado no aplicativo</label><input id="m-codigo" name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required class="codigo-otp"></div>
      <button class="btn grande largura-total" type="submit">Ativar e continuar</button></form>
      <p class="pequeno centro-texto mt-2"><button type="button" class="btn fantasma pequeno" data-acao="sair">Sair</button></p>`,
      true
    );
  }
  async function verificarMfa(fatorId, codigo, alvo) {
    if (!/^\d{6}$/.test(codigo || "")) return alvo.innerHTML = aviso("erro", "Digite os 6 números do aplicativo.");
    let { error } = await sb.auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo });
    for (let i = 0; i < 2 && error && error.code === "mfa_ip_address_mismatch"; i++) {
      ({ error } = await sb.auth.mfa.challengeAndVerify({ factorId: fatorId, code: codigo }));
    }
    if (error && error.code === "mfa_ip_address_mismatch") return alvo.innerHTML = aviso("erro", "Sua conexão mudou de endereço durante a confirmação. Tente novamente.");
    if (error) return alvo.innerHTML = aviso("erro", "Código incorreto ou expirado. Confira o horário do celular e tente o código atual.");
    mfaPendente = null;
    invalidar();
    if (await iniciarSessao()) render();
  }
  async function telaConta() {
    const { data } = familia() ? { data: null } : await sb.auth.mfa.listFactors();
    const fator = (data?.totp || []).find((x) => x.status === "verified");
    return shell(
      `${cabecalho("Minha conta", esc(S.ctx.nome))}
    <div class="grade grade-2">
    <section class="cartao"><h2>Dados de acesso</h2><dl class="dados-credencial">
      <dt>Usuário</dt><dd><code>${esc(S.ctx.usuario)}</code></dd>
      <dt>Perfil</dt><dd>${esc(rotuloPerfil(", "))}${S.ctx.escopos?.length ? ` (${esc(S.ctx.escopos.map((s) => SEGMENTOS[s] || s).join(", "))})` : ""}</dd>
      <dt>Escola</dt><dd>${esc(nomeEscola())}</dd></dl></section>
    ${familia() ? "" : `<section class="cartao"><h2>Segundo fator</h2>
      ${fator ? `<p>${etq("verde", "Ativo")} aplicativo autenticador configurado.</p>` : `<p>${etq("cinza", "Não configurado")}</p>`}
      ${S.ctx.precisa_mfa ? '<p class="pequeno muted">Obrigatório para o seu perfil.</p>' : ""}
      ${!fator ? '<button type="button" class="btn" data-acao="configurar-mfa">Configurar aplicativo autenticador</button>' : ""}
      ${fator && !S.ctx.precisa_mfa ? `<button type="button" class="btn secundario" data-acao="remover-mfa" data-fator="${esc(fator.id)}">Remover segundo fator</button>` : ""}
    </section>`}
    <section class="cartao"><h2>Trocar senha</h2><p class="pequeno muted">${regrasSenha()}</p>
      <form data-form="minha-senha"><div id="msg-conta"></div>
      <div class="campo"><label for="c-atual">Senha atual</label><input id="c-atual" name="atual" type="password" autocomplete="current-password" required></div>
      <div class="campo"><label for="c-nova">Nova senha</label><input id="c-nova" name="nova" type="password" autocomplete="new-password" minlength="10" maxlength="72" required></div>
      <div class="campo"><label for="c-conf">Repita a nova senha</label><input id="c-conf" name="confirma" type="password" autocomplete="new-password" required></div>
      <button class="btn" type="submit">Alterar senha</button></form></section>
    <section class="cartao"><h2>Sessões</h2><p class="pequeno">Saia de todos os dispositivos onde a sua conta estiver aberta (por exemplo, se esqueceu a sessão aberta em outro computador).</p>
      <button type="button" class="btn secundario" data-acao="sair-todos">Sair de todos os dispositivos</button></section>
    </div>`,
      "conta"
    );
  }
  function telaRecuperar(resultado) {
    return caixaAcesso(
      "Recuperar o acesso da direção",
      "Só para quando ninguém da direção consegue entrar. Exige a <strong>chave de recuperação</strong>, guardada fora do sistema. Professor, coordenação e família pedem nova senha à escola.",
      `${resultado || ""}<form data-form="recuperar"><div id="msg-recuperar"></div>
      <div class="campo"><label for="r-chave">Chave de recuperação</label><input id="r-chave" name="chave" type="password" autocomplete="off" required></div>
      <div class="campo"><label for="r-usuario">Usuário da direção</label><input id="r-usuario" name="usuario" type="text" autocapitalize="none" required></div>
      <button class="btn" type="submit">Gerar nova senha e novo segundo fator</button></form>
      <p class="pequeno mt-2"><a href="#/">← Voltar ao login</a></p>`,
      true
    );
  }
  async function enviarRecuperar(f) {
    const d = Object.fromEntries(new FormData(f).entries());
    try {
      const r = await acessos("recuperar", { chave: String(d.chave || "").trim(), usuario: String(d.usuario || "").trim().toLowerCase() });
      app.innerHTML = telaRecuperar(cartaoCredencial({ ...r, precisaMfa: true }, "Acesso recuperado"));
    } catch (e) {
      f.querySelector("#msg-recuperar").innerHTML = aviso("erro", esc(e.message));
    }
  }
  async function sair(todos) {
    limparRascunho();
    await sb.auth.signOut({ scope: todos ? "global" : "local" }).catch(() => {
    });
    S.ctx = null;
    invalidar();
    location.hash = "#/";
    app.innerHTML = telaLogin(todos ? { tipo: "sucesso", texto: "Você saiu de todos os dispositivos." } : null);
  }
  let ultimaAtividade = Date.now();
  ["click", "keydown", "touchstart"].forEach((t) => document.addEventListener(t, () => ultimaAtividade = Date.now(), { passive: true }));
  setInterval(async () => {
    const limite = (Number(CFG.inatividadeMinutos) || 30) * 6e4;
    if (S.ctx && Date.now() - ultimaAtividade > limite) {
      limparRascunho();
      await sb.auth.signOut({ scope: "local" }).catch(() => {
      });
      S.ctx = null;
      invalidar();
      app.innerHTML = telaLogin({ tipo: "alerta", texto: "Sessão encerrada por inatividade. Entre novamente." });
    }
  }, 6e4);
  async function todas(montar) {
    const saida = [];
    for (let i = 0; ; i += 1e3) {
      const parte = await q(montar().order("id").range(i, i + 999));
      saida.push(...parte);
      if (parte.length < 1e3) return saida;
    }
  }
  async function carregarTd(id) {
    const td = porId(await tds(), id);
    if (!td) throw new ErroUsuario("Turma/disciplina não encontrada ou fora do seu acesso.", "NAO_ENCONTRADO");
    return td;
  }
  async function matriculasDaTurma(turmaId) {
    const r = await todas(() => sb.from("matriculas").select("id, numero, inicio, fim, status, aluno_id, alunos(nome, matricula)").eq("turma_id", turmaId));
    return ordenarPor(r, (m) => `${String(m.numero ?? 999).padStart(4, "0")} ${m.alunos?.nome}`);
  }
  const nomeAluno = (m) => m.alunos?.nome ?? "—";
  const E = { reg: null, notas: null, lanc: null };
  function slotsPrevistos(horarios, inicio, fim, semAula) {
    const s = [];
    for (let d = inicio; d <= fim; d = somarDias(d, 1)) {
      if (semAula.has(d)) continue;
      const ds = diaSemana(d);
      for (const h of horarios) if (h.dia === ds) s.push({ td_id: h.td_id, data: d, hora: fmtHora(h.inicio), tempos: h.tempos, fim: fmtHora(h.fim) });
    }
    return s;
  }
  function horaAgora() {
    return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(/* @__PURE__ */ new Date());
  }
  function saudacao() {
    const h = Number(horaAgora().slice(0, 2));
    return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  }
  const primeiroNome = (n) => String(n || "").trim().split(/\s+/)[0] || "";
  const fmtDiaCurto = (d) => `${DIAS_CURTOS[diaSemana(d)]} ${fmtData(d).slice(0, 5)}`;
  const linkAula = (tdId, data, hora) => `#/td/${tdId}/aula?data=${data}${hora ? `&hora=${hora}` : ""}`;
  function resumir(t, n) {
    const s = String(t || "").replace(/\s+/g, " ").trim();
    return s.length > n ? `${s.slice(0, n - 1)}…` : s;
  }
  function agendaDoDia(lista, hor, aulas, data, semAula) {
    if (semAula.has(data)) return [];
    const ds = diaSemana(data);
    const mapa = new Map(aulas.filter((a) => a.data === data).map((a) => [`${a.td_id}|${fmtHora(a.hora)}`, a]));
    const doDia = hor.filter((h) => h.dia === ds && porId(lista, h.td_id));
    return ordenarPor(doDia, (h) => `${fmtHora(h.inicio)} ${porId(lista, h.td_id).turmas.codigo}`).map((h) => {
      const a = mapa.get(`${h.td_id}|${fmtHora(h.inicio)}`) || null;
      return { td: porId(lista, h.td_id), hora: fmtHora(h.inicio), fim: fmtHora(h.fim), tempos: h.tempos, aula: a, chamada: !!a?.chamada_em, conteudo: !!a?.registrada_em };
    });
  }
  async function telaProfessor() {
    const b = await base();
    const meus = (await tds()).filter(leciona);
    const ref = hoje();
    const p = periodoDaData(b, ref);
    const ola = `${saudacao()}, ${primeiroNome(S.ctx.nome)}!`;
    const sub = `${esc(fmtLonga(ref))}${p ? ` · ${esc(p.nome)}` : ""}`;
    const fiscal = cartaoFiscal(await rpc("sorteio_fiscal_agenda").catch(() => []));
    if (!meus.length) {
      return shell(`${cabecalho(ola, sub)}${fiscal}${aviso("info", "Você ainda não tem turmas. A coordenação cadastra as suas turmas e horários; depois disso, elas aparecem aqui.")}`, "professor");
    }
    const ids = meus.map((t) => t.id);
    const [hor, aulas, mats] = await Promise.all([
      q(sb.from("horarios").select("*").in("td_id", ids)),
      p ? todas(() => sb.from("aulas").select("id, td_id, data, hora, tempos, chamada_em, registrada_em").in("td_id", ids).eq("periodo_id", p.id)) : [],
      todas(() => sb.from("matriculas").select("id, turma_id, inicio, fim, status").in("turma_id", [...new Set(meus.map((t) => t.turma_id))]))
    ]);
    const chave = (td, d, h) => `${td}|${d}|${fmtHora(h)}`;
    const mapaAulas = new Map(aulas.map((a) => [chave(a.td_id, a.data, a.hora), a]));
    const ontem = somarDias(ref, -1);
    const aberto = p && p.status === "aberto";
    const previstos = aberto ? slotsPrevistos(hor, p.inicio, ontem < p.fim ? ontem : p.fim, b.semAula) : [];
    const pend = ordenarPor([
      ...previstos.filter((s) => !mapaAulas.get(chave(s.td_id, s.data, s.hora))?.chamada_em).map((s) => ({ tipo: "chamada", td: s.td_id, data: s.data, hora: s.hora })),
      ...aberto ? aulas.filter((a) => a.chamada_em && !a.registrada_em && a.data < ref).map((a) => ({ tipo: "conteudo", td: a.td_id, data: a.data, hora: fmtHora(a.hora) })) : []
    ], (x) => `${x.data} ${x.hora}`);
    const agora = horaAgora();
    const dia = agendaDoDia(meus, hor, aulas, ref, b.semAula);
    const feitas = dia.filter((x) => x.chamada).length;
    const destaque = dia.find((x) => !x.chamada && x.fim > agora) || dia.find((x) => !x.chamada) || null;
    const nAlunos = (turma) => mats.filter((m) => m.turma_id === turma && m.status === "ativa" && vigenteNa(m, ref)).length;
    const estado = (x) => x.chamada ? `<span class="ok">✓ Chamada</span> ${x.conteudo ? '<span class="ok">✓ Conteúdo</span>' : '<span class="falta">Falta o conteúdo</span>'}` : x.fim <= agora ? '<span class="atrasada">Chamada atrasada</span>' : '<span class="falta">Chamada a fazer</span>';
    const LIM = 6;
    const itemPend = (x) => {
      const td = porId(meus, x.td);
      return `<li><a href="${linkAula(x.td, x.data, x.hora)}"><span class="tag-pend ${x.tipo}">${x.tipo === "chamada" ? "Chamada" : "Conteúdo"}</span>
      <span class="qual"><strong>${esc(td.turmas.codigo)}</strong> ${esc(td.disciplinas.nome)}</span><span class="quando">${esc(fmtDiaCurto(x.data))} · ${esc(x.hora)}</span><span class="ir">Resolver ›</span></a></li>`;
    };
    return shell(
      `${cabecalho(ola, sub)}
    ${fiscal}
    ${destaque ? `<a class="cartao-agora" href="${linkAula(destaque.td.id, ref, destaque.hora)}">
        <span class="rotulo-agora">${destaque.fim <= agora ? "Chamada atrasada — aula já terminou" : destaque.hora <= agora ? "Aula de agora" : "Próxima aula"}</span>
        <span class="turma-grande">Turma ${esc(destaque.td.turmas.codigo)}</span>
        <span class="detalhe-agora">${esc(destaque.td.disciplinas.nome)} · ${esc(destaque.hora)}–${esc(destaque.fim)} · ${nAlunos(destaque.td.turma_id)} estudantes</span>
        <span class="botao-agora">Abrir aula: chamada e conteúdo ›</span></a>` : dia.length ? aviso("sucesso", "<strong>Tudo certo por hoje:</strong> todas as chamadas do dia estão feitas.") : ""}
    <section class="cartao"><h2 class="titulo-contador">Suas aulas de hoje ${dia.length ? `<span class="contador">${feitas} de ${dia.length} com chamada</span>` : ""}</h2>
      ${dia.length ? `<ul class="lista-hoje">${dia.map((x) => `<li class="${x.chamada ? "feita" : ""}"><a href="${linkAula(x.td.id, ref, x.hora)}">
        <span class="hora">${esc(x.hora)}</span><span class="qual"><strong>${esc(x.td.turmas.codigo)}</strong> ${esc(x.td.disciplinas.nome)}</span>
        <span class="estado">${estado(x)}</span><span class="ir" aria-hidden="true">›</span></a></li>`).join("")}</ul>` : `<p class="muted">${b.semAula.has(ref) ? "Hoje é dia sem aula no calendário escolar." : "Você não tem aula na grade hoje."}</p>`}</section>
    <section class="cartao"><h2 class="titulo-contador">Para resolver ${pend.length ? `<span class="contador alerta">${pend.length}</span>` : ""}</h2>
      ${pend.length ? `<p class="pequeno muted">Aulas de dias anteriores que ainda precisam de chamada ou de conteúdo. Toque para resolver.</p>
        <ul class="lista-pendencias">${pend.slice(0, LIM).map(itemPend).join("")}</ul>
        ${pend.length > LIM ? `<details class="mais-pendencias"><summary>Ver mais ${pend.length - LIM}</summary><ul class="lista-pendencias">${pend.slice(LIM).map(itemPend).join("")}</ul></details>` : ""}` : '<p class="tudo-em-dia">✓ Nada pendente. Tudo em dia!</p>'}</section>
    <section class="pilha"><h2>Minhas turmas</h2><div class="grade grade-3">${meus.map((td) => `<article class="cartao cartao-turma">
      <div class="linha"><span class="turma-codigo">${esc(td.turmas.codigo)}</span><span class="espaco"></span><span class="muted pequeno">${nAlunos(td.turma_id)} estudantes</span></div>
      <div><strong>${esc(td.disciplinas.nome)}</strong> · ${esc(td.turmas.serie)}</div>
      <div class="acoes-turma"><a class="btn secundario" href="#/td/${td.id}/notas">Notas</a><a class="btn secundario" href="#/td/${td.id}/diario">Diário</a><a class="btn fantasma" href="#/td/${td.id}/aula?outro=1">Outra aula</a></div></article>`).join("")}</div></section>`,
      "professor"
    );
  }
  function cabecalhoTd(td, titulo, ativo) {
    return `<div class="trilha"><a href="#/">← Início</a></div>
  ${cabecalho(`${titulo} — Turma ${td.turmas.codigo}`, `${esc(td.disciplinas.nome)} · ${esc(td.turmas.serie)}${!leciona(td) ? ` · Professor(a): ${esc(td.perfis?.nome || "—")}` : ""}`)}
  <nav aria-label="Seções da turma" class="abas-turma">${[["aula", "Chamada e conteúdo"], ["notas", "Notas"], ["diario", "Diário"]].map(([k, r]) => `<a href="#/td/${td.id}/${k}" class="${k === ativo ? "ativa" : ""}" ${k === ativo ? 'aria-current="page"' : ""}>${r}</a>`).join("")}</nav>`;
  }
  function seletorDataHora(td, data, horaSel, secao, hs) {
    return `<div class="linha">
    <a class="btn pequeno secundario" href="#/td/${td.id}/${secao}?data=${somarDias(data, -1)}&outro=1" aria-label="Dia anterior">◀</a>
    <label class="linha"><span class="rotulo-campo">Dia</span><input type="date" value="${data}" data-ir-data="#/td/${td.id}/${secao}" class="campo-data"></label>
    <a class="btn pequeno secundario" href="#/td/${td.id}/${secao}?data=${somarDias(data, 1)}&outro=1" aria-label="Próximo dia">▶</a>
    <span class="muted pequeno">${esc(fmtLonga(data))}</span></div>
    <div class="linha mt-1"><span class="rotulo-campo">Horário:</span>${hs.length ? "" : '<span class="muted pequeno">Esta turma não tem aula na grade neste dia.</span>'}
    ${hs.map((h) => `<a href="#/td/${td.id}/${secao}?data=${data}&hora=${fmtHora(h.inicio)}" class="btn pequeno ${fmtHora(h.inicio) === horaSel ? "" : "secundario"}">${fmtHora(h.inicio)}–${fmtHora(h.fim)}</a>`).join("")}</div>`;
  }
  async function contextoAula(td, rq) {
    const b = await base();
    const ref = hoje();
    const data = ehData(rq.get("data")) ? rq.get("data") : ref;
    const hor = ordenarPor(await q(sb.from("horarios").select("*").eq("td_id", td.id)), (h) => h.inicio);
    const hs = hor.filter((h) => h.dia === diaSemana(data));
    const hora = ehHora(rq.get("hora")) ? rq.get("hora") : hs[0] ? fmtHora(hs[0].inicio) : null;
    const aula = hora ? (await q(sb.from("aulas").select("*").eq("td_id", td.id).eq("data", data).eq("hora", hora)))[0] || null : null;
    const p = periodoDaData(b, data);
    return { b, ref, data, hs, hora, aula, p, horario: hs.find((h) => fmtHora(h.inicio) === hora) || null, semAula: b.semAula.has(data) };
  }
  const ROTULO_PRESENCA = { P: "Presente", F: "Faltou", A: "Atrasou", J: "Falta justificada" };
  const CHAVE_RASCUNHO = "ceja-os-rascunho-aula";
  function lerRascunho(chave) {
    try {
      const r = JSON.parse(window.sessionStorage.getItem(CHAVE_RASCUNHO) || "null");
      return r && r.chave === chave ? r : null;
    } catch {
      return null;
    }
  }
  function gravarRascunho() {
    const st = E.reg;
    if (!st || !st.editavel) return;
    try {
      window.sessionStorage.setItem(CHAVE_RASCUNHO, JSON.stringify({ chave: st.chave, marcas: st.marcas, conteudo: st.conteudo, tempos: st.tempos }));
    } catch {
    }
  }
  function limparRascunho() {
    try {
      window.sessionStorage.removeItem(CHAVE_RASCUNHO);
    } catch {
    }
  }
  async function telaRegistro(td, rq) {
    const c = await contextoAula(td, rq);
    const { data, hora, aula, p } = c;
    const [freq, mats, anteriores] = await Promise.all([
      aula ? q(sb.from("frequencias").select("matricula_id, status, justificativa").eq("aula_id", aula.id)) : [],
      matriculasDaTurma(td.turma_id),
      hora ? q(sb.from("aulas").select("data, hora, campos").eq("td_id", td.id).not("registrada_em", "is", null).lt("data", data).order("data", { ascending: false }).limit(3)) : []
    ]);
    const alunos = mats.filter((m) => vigenteNa(m, data));
    const prof = leciona(td);
    const aberto = !!p && p.status === "aberto";
    const podeChamada = prof && aberto && data <= c.ref && !c.semAula && !!hora && alunos.length > 0;
    const podeConteudo = prof && aberto && data <= c.ref && !!hora;
    const chave = `${td.id}|${data}|${hora}`;
    if (!E.reg || E.reg.chave !== chave) {
      const salvo = new Map(freq.map((f) => [f.matricula_id, f]));
      E.reg = {
        chave,
        td: td.id,
        data,
        hora,
        tempos: aula ? aula.tempos : c.horario ? c.horario.tempos : 1,
        marcas: {},
        conteudo: aula?.campos?.conteudo || "",
        conteudoOriginal: aula?.campos?.conteudo || "",
        registrada: !!aula?.registrada_em,
        chamadaFeita: !!aula?.chamada_em,
        anteriores: anteriores.map((a) => a.campos?.conteudo || ""),
        recuperado: false
      };
      for (const m of alunos) E.reg.marcas[m.id] = { s: salvo.get(m.id)?.status || (podeChamada ? "P" : null), j: salvo.get(m.id)?.justificativa || "" };
      const r = (podeChamada || podeConteudo) && lerRascunho(chave);
      if (r) {
        for (const [id, mk] of Object.entries(r.marcas || {})) {
          if (E.reg.marcas[id] && ["P", "F", "A", "J"].includes(mk?.s)) E.reg.marcas[id] = { s: mk.s, j: String(mk.j || "") };
        }
        if (typeof r.conteudo === "string") E.reg.conteudo = r.conteudo;
        if (Number(r.tempos) >= 1 && Number(r.tempos) <= 6) E.reg.tempos = Number(r.tempos);
        E.reg.recuperado = true;
      }
    }
    const st = E.reg;
    Object.assign(st, { editavel: podeChamada || podeConteudo, podeChamada, podeConteudo });
    const proxima = S.proxima;
    S.proxima = null;
    S.apos = () => {
      atualizarResumoAula();
      if (st.recuperado) marcarNaoSalvo();
    };
    const fim = c.horario ? fmtHora(c.horario.fim) : "";
    const quando = `${esc(fmtLonga(data))}${hora ? ` · ${esc(hora)}${fim ? `–${esc(fim)}` : ""}` : ""}`;
    const avisos = [];
    if (c.semAula) avisos.push(aviso("alerta", "Este dia está marcado no calendário escolar como <strong>dia sem aula</strong>. Não há chamada."));
    if (!p) avisos.push(aviso("alerta", "Este dia está fora dos períodos letivos cadastrados."));
    if (data > c.ref) avisos.push(aviso("info", "Esta aula ainda não aconteceu. A chamada e o conteúdo ficam disponíveis no dia da aula."));
    if (prof && p && !aberto) avisos.push(aviso("info", `O ${esc(p.nome)} está ${esc(p.status)}: nada pode ser alterado aqui. Para corrigir algo, use “Pedir correção” no fim da página.`));
    if (!prof) avisos.push(aviso("info", `Visualização da gestão. Quem registra é o(a) professor(a) ${esc(td.perfis?.nome || "")}.`));
    if (st.recuperado) avisos.push(aviso("alerta", "Recuperamos o que você tinha marcado e escrito e ainda não foi salvo. Confira e toque em <strong>Salvar aula</strong>."));
    if (st.chamadaFeita && !proxima && hora) {
      avisos.push(aviso("sucesso", `Chamada feita${aula?.chamada_em ? ` em ${esc(fmtDataHora(aula.chamada_em))}` : ""}${st.registrada ? " · conteúdo registrado" : " · <strong>falta o conteúdo</strong>"}.${st.editavel ? " Se precisar, corrija e salve de novo." : ""}`));
    }
    const cartaoProxima = proxima ? `<div class="cartao-proxima" role="status">${proxima.href ? `<p>Próxima aula de hoje: <strong>${esc(proxima.rotulo)}</strong></p><a class="btn grande" href="${proxima.href}">Abrir a próxima aula ›</a>` : `<p>${st.data === c.ref ? "Não há mais chamadas a fazer hoje." : "Pronto."}</p>`}<a class="btn secundario" href="#/">Voltar ao início</a></div>` : "";
    const trocar = `<details class="trocar-aula" ${!hora || rq.get("outro") ? "open" : ""}><summary>Trocar o dia ou o horário</summary><div class="trocar-corpo">
    ${seletorDataHora(td, data, hora, "aula", c.hs)}
    ${st.editavel ? `<label class="linha mt-1"><span class="rotulo-campo">Tempos desta aula</span><select data-campo-reg="tempos" class="campo-curto">${opcoes([1, 2, 3, 4, 5, 6].map((n) => [n, n]), st.tempos)}</select></label>` : ""}</div></details>`;
    const blocoChamada = !hora ? "" : !alunos.length ? '<section class="cartao bloco-aula"><p class="muted">Nenhum estudante com matrícula nesta turma neste dia.</p></section>' : `<section class="cartao bloco-aula"><div class="titulo-bloco"><span class="passo" aria-hidden="true">1</span><div class="texto-bloco"><h2>Chamada</h2>
      <p class="pequeno muted">${podeChamada ? "Todos começam como <strong>presentes</strong>. Toque no nome de quem <strong>faltou</strong>. Atraso ou falta justificada: botão <strong>⋯</strong>." : `${alunos.length} estudantes.`}</p></div>
      ${podeChamada ? '<button type="button" class="btn pequeno fantasma" data-acao="todos-presentes">Todos presentes</button>' : ""}</div>
      <ul class="lista-presenca">${alunos.map((m) => linhaPresenca(m, st.marcas[m.id], podeChamada)).join("")}</ul></section>`;
    const blocoConteudo = !hora ? "" : `<section class="cartao bloco-aula"><div class="titulo-bloco"><span class="passo" aria-hidden="true">2</span><div class="texto-bloco">
      <h2><label for="r-conteudo">O que foi trabalhado na aula</label></h2>
      ${podeConteudo ? '<p class="pequeno muted">Escreva do seu jeito, em poucas linhas. Pode ser agora ou depois: a chamada é salva mesmo sem o conteúdo.</p>' : ""}</div></div>
      <textarea id="r-conteudo" data-campo-reg="conteudo" class="conteudo-aula" maxlength="5000" rows="6" placeholder="Ex.: Leis de Newton — 2ª lei (F = m·a). Exercícios 1 a 8 da página 112." ${podeConteudo ? "" : "disabled"}>${esc(st.conteudo)}</textarea>
      ${podeConteudo && st.anteriores.some(Boolean) ? `<div class="sugestoes"><span class="pequeno muted">Aproveitar o texto de uma aula anterior:</span>
        ${anteriores.map((a, i) => a.campos?.conteudo ? `<button type="button" class="chip" data-acao="usar-conteudo" data-i="${i}" title="${esc(a.campos.conteudo)}">${esc(fmtDiaCurto(a.data))}: ${esc(resumir(a.campos.conteudo, 46))}</button>` : "").join("")}</div>` : ""}</section>`;
    const barra = st.editavel ? `<div class="barra-fixa barra-aula" ${proxima ? "hidden" : ""}><span id="resumo-aula" class="resumo-aula"></span><span class="espaco"></span>
      <span id="status-aula" class="status-salvamento" role="status"></span><button type="button" class="btn grande" data-acao="salvar-registro">Salvar aula</button></div>` : "";
    const retif = prof && aula?.chamada_em && p && !aberto ? formRetificacaoFreq(aula, alunos) : "";
    return shell(
      `${cabecalhoTd(td, "Aula", "aula")}<p class="quando-aula">${quando}</p>${cartaoProxima}${trocar}${avisos.join("")}${blocoChamada}${blocoConteudo}${barra}${retif}`,
      prof ? "professor" : "turmas"
    );
  }
  const campoJustificativa = (id, j, pode) => `<input type="text" class="campo-justificativa" data-just="${id}" value="${esc(j)}" placeholder="Motivo da falta justificada (ex.: atestado médico)" aria-label="Motivo da falta justificada" maxlength="300" ${pode ? "" : "disabled"}>`;
  function linhaPresenca(m, mk, pode) {
    const s = mk?.s || null;
    const rot = s ? ROTULO_PRESENCA[s] : "sem marcação";
    return `<li class="aluno-presenca est-${s || "nada"}" data-mat="${m.id}">
  <button type="button" class="toque" data-acao="alternar-presenca" data-mat="${m.id}" ${pode ? "" : "disabled"} aria-label="${esc(nomeAluno(m))}: ${rot}">
    <span class="numero">${m.numero ?? "—"}</span><span class="aluno-nome">${esc(nomeAluno(m))}</span><span class="selo">${s ? ROTULO_PRESENCA[s] : "—"}</span></button>
  ${pode ? `<button type="button" class="mais" data-acao="mais-presenca" data-mat="${m.id}" aria-expanded="false" title="Atraso ou falta justificada" aria-label="Outras opções para ${esc(nomeAluno(m))}">⋯</button>
  <div class="opcoes-presenca" hidden>${["P", "F", "A", "J"].map((x) => `<button type="button" class="opcao ${x}" data-acao="marcar" data-mat="${m.id}" data-s="${x}" aria-pressed="${s === x}">${ROTULO_PRESENCA[x]}</button>`).join("")}</div>` : ""}
  ${s === "J" ? campoJustificativa(m.id, mk.j, pode) : ""}</li>`;
  }
  function marcarNaoSalvo() {
    const status = document.getElementById("status-aula");
    if (status) {
      status.className = "status-salvamento pendente";
      status.textContent = "Ainda não salvo";
    }
  }
  function alterouAula() {
    document.querySelector(".barra-aula")?.removeAttribute("hidden");
    marcarNaoSalvo();
    gravarRascunho();
    atualizarResumoAula();
  }
  function marcarPresenca(matId, s) {
    const st = E.reg;
    if (!st || !st.podeChamada || !st.marcas[matId]) return;
    const antes = st.marcas[matId].s;
    st.marcas[matId].s = s;
    const li = document.querySelector(`li.aluno-presenca[data-mat="${matId}"]`);
    if (li) {
      li.className = `aluno-presenca est-${s}`;
      li.querySelector(".selo").textContent = ROTULO_PRESENCA[s];
      li.querySelector(".toque").setAttribute("aria-label", `${li.querySelector(".aluno-nome").textContent}: ${ROTULO_PRESENCA[s]}`);
      li.querySelectorAll(".opcao").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.s === s)));
      const inp = li.querySelector("input[data-just]");
      if (s === "J" && !inp) {
        li.insertAdjacentHTML("beforeend", campoJustificativa(matId, st.marcas[matId].j, true));
        if (antes !== "J") li.querySelector("input[data-just]").focus();
      } else if (s !== "J" && inp) inp.remove();
    }
    alterouAula();
  }
  function alternarPresenca(matId) {
    const s = E.reg?.marcas[matId]?.s;
    marcarPresenca(matId, s === "P" ? "F" : "P");
  }
  function abrirOpcoesPresenca(matId, abrir) {
    const li = document.querySelector(`li.aluno-presenca[data-mat="${matId}"]`);
    if (!li) return;
    const caixa = li.querySelector(".opcoes-presenca");
    const bt = li.querySelector(".mais");
    const mostrar = abrir ?? caixa.hidden;
    caixa.hidden = !mostrar;
    bt.setAttribute("aria-expanded", String(mostrar));
    if (mostrar) (caixa.querySelector('[aria-pressed="true"]') || caixa.querySelector("button"))?.focus();
  }
  function atualizarResumoAula() {
    const st = E.reg;
    const el = document.getElementById("resumo-aula");
    if (!st || !el) return;
    const v = Object.values(st.marcas);
    const n = (k) => v.filter((x) => x.s === k).length;
    const sem = v.filter((x) => !x.s).length;
    const partes = [];
    if (v.length && st.podeChamada) {
      partes.push(`<strong>${n("P") + n("A")}</strong> presentes`, `<strong>${n("F") + n("J")}</strong> faltaram`);
      if (n("A")) partes.push(`${n("A")} atrasou`);
      if (n("J")) partes.push(`${n("J")} justificada(s)`);
      if (sem) partes.push(`<strong>${sem}</strong> sem marcação`);
    }
    el.innerHTML = partes.join(" · ");
  }
  function usarConteudoAnterior(i) {
    const st = E.reg;
    const ta = document.getElementById("r-conteudo");
    const t = st?.anteriores?.[Number(i)];
    if (!ta || ta.disabled || !t) return;
    ta.value = ta.value.trim() ? `${ta.value.trim()}
${t}` : t;
    st.conteudo = ta.value;
    ta.focus();
    alterouAula();
  }
  async function proximaAulaHoje(st) {
    const ref = hoje();
    const meus = (await tds()).filter(leciona);
    const ids = meus.map((t) => t.id);
    if (!ids.length) return { href: null };
    const [b, hor, aulas] = await Promise.all([
      base(),
      q(sb.from("horarios").select("td_id, dia, inicio, fim, tempos").in("td_id", ids).eq("dia", diaSemana(ref))),
      q(sb.from("aulas").select("td_id, data, hora, chamada_em, registrada_em").in("td_id", ids).eq("data", ref))
    ]);
    const resto = agendaDoDia(meus, hor, aulas, ref, b.semAula).filter((x) => !x.chamada && !(x.td.id === st.td && x.hora === st.hora));
    const prox = resto.find((x) => x.hora > st.hora) || resto[0];
    return prox ? { href: linkAula(prox.td.id, ref, prox.hora), rotulo: `Turma ${prox.td.turmas.codigo} · ${prox.td.disciplinas.nome} às ${prox.hora}` } : { href: null };
  }
  async function salvarRegistro(bt) {
    const st = E.reg;
    const status = document.getElementById("status-aula");
    if (!st || !status) return;
    const erro = (t) => {
      status.className = "status-salvamento erro";
      status.textContent = t;
    };
    if (st.podeChamada) {
      const sem = Object.values(st.marcas).filter((x) => !x.s).length;
      if (sem) return erro(`Falta marcar ${sem} estudante(s).`);
      const semMotivo = Object.entries(st.marcas).find(([, x]) => x.s === "J" && !x.j.trim());
      if (semMotivo) {
        document.querySelector(`input[data-just="${semMotivo[0]}"]`)?.focus();
        return erro("Escreva o motivo da falta justificada.");
      }
    }
    const ta = document.getElementById("r-conteudo");
    const conteudo = (ta && !ta.disabled ? ta.value : "").trim();
    const salvarConteudo = st.podeConteudo && !!conteudo && (conteudo !== st.conteudoOriginal.trim() || !st.registrada);
    if (st.podeConteudo && !conteudo && st.registrada) return erro("O conteúdo não pode ficar vazio. Escreva o que foi trabalhado.");
    if (!st.podeChamada && !salvarConteudo) return erro(st.podeConteudo ? "Escreva o que foi trabalhado na aula para salvar." : "Nada a salvar.");
    status.className = "status-salvamento pendente";
    status.textContent = "Salvando…";
    if (bt) bt.disabled = true;
    let chamada = null;
    try {
      if (st.podeChamada) {
        chamada = await rpc("salvar_chamada", {
          p_td: st.td,
          p_data: st.data,
          p_hora: st.hora,
          p_tempos: Number(st.tempos),
          p_registros: Object.entries(st.marcas).map(([id, x]) => ({ matricula_id: id, status: x.s, justificativa: x.s === "J" ? x.j.trim() : null }))
        });
      }
      if (salvarConteudo) {
        await rpc("salvar_aula", { p_td: st.td, p_data: st.data, p_hora: st.hora, p_tempos: Number(st.tempos), p_campos: { conteudo }, p_confirmar: true });
      }
    } catch (e) {
      if (bt && document.body.contains(bt)) bt.disabled = false;
      const m = traduzirErro(e).message;
      if (chamada) {
        st.chamadaFeita = true;
        return erro(`A chamada foi salva, mas o conteúdo não: ${m}`);
      }
      return erro(m);
    }
    limparRascunho();
    const partes = [];
    if (chamada) partes.push(`Chamada salva: ${chamada.presentes} presente(s) e ${chamada.faltas} falta(s).`);
    if (salvarConteudo) partes.push("Conteúdo registrado.");
    else if (!st.registrada && !conteudo) partes.push("Falta escrever o conteúdo — dá para fazer depois.");
    S.aviso = { tipo: "sucesso", texto: partes.join(" ") };
    S.proxima = st.data === hoje() ? await proximaAulaHoje(st).catch(() => ({ href: null })) : { href: null };
    E.reg = null;
    await render();
    window.scrollTo(0, 0);
  }
  function formRetificacaoFreq(aula, alunos) {
    return `<details class="cartao mt-2"><summary><strong>Pedir correção da chamada</strong> <span class="muted pequeno">(a coordenação aprova)</span></summary>
  <form data-form="retificar-freq" data-aula="${aula.id}"><div id="msg-retif"></div><div class="form-linha">
    <div class="campo"><label for="rf-aluno">Estudante</label><select id="rf-aluno" name="matricula_id" required>${opcoes(alunos.map((m) => [m.id, `${m.numero ?? ""} ${nomeAluno(m)}`]))}</select></div>
    <div class="campo"><label for="rf-status">Situação correta</label><select id="rf-status" name="status">${opcoes(Object.entries(ROTULO_PRESENCA))}</select></div>
    <div class="campo"><label for="rf-jf">Motivo da falta (se justificada)</label><input id="rf-jf" name="justificativa_falta" maxlength="300"></div></div>
    <div class="campo"><label for="rf-motivo">Por que precisa corrigir? (obrigatório)</label><textarea id="rf-motivo" name="justificativa" minlength="10" maxlength="1000" required></textarea></div>
    <button class="btn secundario" type="submit">Enviar à coordenação</button></form></details>`;
  }
  const ORDEM_TIPO = { regular: 0, segunda_chamada: 1, recuperacao: 2, especial: 3 };
  function textoNota(n) {
    if (!n) return "";
    if (n.situacao === "falta") return "F";
    if (n.situacao === "dispensado") return "D";
    return fmtNota(n.valor);
  }
  async function dadosNotas(td, p) {
    const [avals, mats, regras, medias] = await Promise.all([
      q(sb.from("avaliacoes").select("*").eq("td_id", td.id).eq("periodo_id", p.id).neq("status", "rascunho")),
      matriculasDaTurma(td.turma_id),
      q(sb.from("regras_avaliacao").select("*").eq("status", "aprovada")),
      q(sb.from("medias").select("matricula_id, media, completa, resultado, regra_versao").eq("td_id", td.id).eq("periodo_id", p.id))
    ]);
    const notas = avals.length ? await todas(() => sb.from("notas").select("avaliacao_id, matricula_id, valor, situacao").eq("td_id", td.id).in("avaliacao_id", avals.map((a) => a.id))) : [];
    const regra = regraVigente(regras, td.turmas.segmento, p.inicio);
    const ordemComp = (regra?.definicao?.componentes || []).map((c) => c.codigo);
    const cols = [...avals].sort((a, b2) => ORDEM_TIPO[a.tipo] - ORDEM_TIPO[b2.tipo] || (ordemComp.indexOf(a.componente) + 99) % 99 - (ordemComp.indexOf(b2.componente) + 99) % 99 || a.criado_em.localeCompare(b2.criado_em));
    const alunos = mats.filter((m) => m.status !== "cancelada" && m.inicio <= p.fim && (!m.fim || m.fim >= p.inicio));
    const mapa = new Map(notas.map((n) => [`${n.avaliacao_id}|${n.matricula_id}`, n]));
    const mapaMed = new Map(medias.map((m) => [m.matricula_id, m]));
    const ref = hoje();
    const casas = regra?.definicao?.casas_decimais_lancamento ?? 2;
    const lancamentoAberto = (a) => leciona(td) && p.status === "aberto" && a.status === "liberada" && !(a.prazo && ref > a.prazo);
    const participa = (a, m) => {
      if (a.data && (a.data < m.inicio || m.fim && a.data > m.fim)) return false;
      if (mapa.get(`${a.id}|${m.id}`)?.situacao === "dispensado") return false;
      if (a.tipo === "segunda_chamada") return mapa.get(`${a.substitui_id}|${m.id}`)?.situacao === "falta";
      return true;
    };
    const editavel = (a, m) => lancamentoAberto(a) && participa(a, m);
    return { cols, alunos, mapa, mapaMed, regra, casas, ref, editavel, participa, lancamentoAberto, refMedia: Number(regra?.definicao?.media_referencia ?? 6) };
  }
  async function telaNotas(td, rq) {
    const b = await base();
    const p = porId(b.periodos, rq.get("periodo")) || periodoAtual(b);
    if (!p) return shell(`${cabecalhoTd(td, "Notas", "notas")}${aviso("alerta", "Nenhum período letivo cadastrado.")}`);
    const d = await dadosNotas(td, p);
    if (rq.get("av")) return telaLancarAvaliacao(td, p, d, rq.get("av"));
    if (rq.get("ver") === "tabela") return telaNotasTabela(td, b, p, d);
    return telaEscolherAvaliacao(td, b, p, d);
  }
  function telaEscolherAvaliacao(td, b, p, d) {
    const { cols, alunos, mapa, mapaMed, regra, ref } = d;
    const avisos = [];
    if (!regra) avisos.push(aviso("erro", "Ainda não há regra de avaliação aprovada para esta turma. A direção precisa aprovar uma regra em “Regras de avaliação”."));
    if (p.status !== "aberto") avisos.push(aviso("info", `O ${esc(p.nome)} está ${esc(p.status)}: as notas só podem ser consultadas. Correções por pedido de correção.`));
    const cartao = (a) => {
      const quem = alunos.filter((m) => d.participa(a, m));
      const feitos = quem.filter((m) => ["lancada", "falta"].includes(mapa.get(`${a.id}|${m.id}`)?.situacao)).length;
      const completa = quem.length > 0 && feitos === quem.length;
      const aberta = d.lancamentoAberto(a);
      const situacao = a.status !== "liberada" ? etq("cinza", "bloqueada pela coordenação") : a.prazo && ref > a.prazo ? etq("vermelha", "prazo encerrado") : completa ? etq("verde", "completa") : feitos ? etq("amarela", "em andamento") : etq("cinza", "a lançar");
      return `<a class="cartao-aval ${completa ? "completa" : ""}" href="#/td/${td.id}/notas?periodo=${p.id}&av=${a.id}">
      <span class="nome-aval">${esc(a.nome)}</span>
      <span class="info-aval">vale ${fmtNota(a.nota_maxima)}${a.data ? ` · aplicada em ${fmtData(a.data)}` : ""}${a.prazo ? ` · lançar até ${fmtData(a.prazo)}` : ""}</span>
      <progress max="${Math.max(1, quem.length)}" value="${feitos}">${feitos} de ${quem.length}</progress>
      <span class="progresso-texto">${feitos} de ${quem.length} lançadas${a.tipo === "segunda_chamada" ? " (só quem faltou)" : ""} ${situacao}</span>
      <span class="botao-aval">${aberta ? completa ? "Revisar notas" : feitos ? "Continuar lançando" : "Lançar notas" : "Ver notas"} ›</span></a>`;
    };
    const meds = alunos.map((m) => mapaMed.get(m.id)).filter(Boolean);
    const completas = meds.filter((x) => x.completa);
    const abaixo = completas.filter((x) => Number(x.media) < d.refMedia).length;
    return shell(
      `${cabecalhoTd(td, "Notas", "notas")}<div class="linha mb-2">${seletorPeriodo(b, p, `#/td/${td.id}/notas`)}</div>
    ${avisos.join("")}
    <section class="pilha"><h2>Qual avaliação você quer lançar?</h2>
      ${cols.length ? `<div class="grade grade-3">${cols.map(cartao).join("")}</div>` : aviso("info", "A coordenação ainda não criou as avaliações deste período (Teste 1, Avaliação…). Quando criar, elas aparecem aqui.")}</section>
    ${cols.length && alunos.length ? `<section class="cartao mt-2"><h2>Médias do período</h2>
      <div class="grade grade-3">${indicador("Médias completas", `${completas.length} de ${alunos.length}`, "com todas as notas lançadas", completas.length === alunos.length ? "ok" : "atencao")}
      ${indicador("Abaixo da média", abaixo, `média de referência ${fmtNota(d.refMedia)} (alerta pedagógico)`, abaixo ? "critico" : "ok")}</div>
      <div class="linha mt-1"><a class="btn secundario" href="#/td/${td.id}/notas?periodo=${p.id}&ver=tabela">Ver tabela com todas as notas e médias</a>
      <a class="btn fantasma" href="#/relatorio/notas/${td.id}?periodo=${p.id}">Imprimir pauta</a></div></section>` : ""}`,
      leciona(td) ? "professor" : "turmas"
    );
  }
  function telaLancarAvaliacao(td, p, d, avId) {
    const a = d.cols.find((x) => x.id === avId);
    if (!a) return shell(`${cabecalhoTd(td, "Notas", "notas")}${aviso("alerta", "Avaliação não encontrada.")}<a class="btn" href="#/td/${td.id}/notas?periodo=${p.id}">Ver as avaliações</a>`);
    const lista = a.tipo === "segunda_chamada" ? d.alunos.filter((m) => d.participa(a, m)) : d.alunos;
    const aberta = d.lancamentoAberto(a);
    const orig = /* @__PURE__ */ new Map();
    const linhas = lista.map((m) => {
      const n = d.mapa.get(`${a.id}|${m.id}`);
      const txt = textoNota(n);
      const ed = d.editavel(a, m);
      if (ed) orig.set(m.id, txt);
      const motivo = n?.situacao === "dispensado" ? "dispensado(a)" : !d.participa(a, m) ? "fora do período da matrícula" : "";
      return `<li class="linha-nota ${txt === "F" ? "faltou" : ""}" data-mat="${m.id}"><span class="numero">${m.numero ?? ""}</span>
      <label class="aluno-nome" for="nota-${m.id}">${esc(nomeAluno(m))}</label>
      <span class="entrada-nota"><input id="nota-${m.id}" type="text" inputmode="decimal" autocomplete="off" class="campo-nota" data-lanc="${m.id}" value="${esc(txt === "D" ? "" : txt)}"
        placeholder="${ed ? "—" : ""}" maxlength="6" ${ed ? "" : "disabled"}>
      ${ed ? `<button type="button" class="btn-faltou" data-acao="nota-faltou" data-mat="${m.id}" aria-pressed="${txt === "F"}">Faltou</button>` : `<span class="muted pequeno">${esc(motivo)}</span>`}</span>
      <span class="msg-nota" aria-live="polite"></span></li>`;
    });
    E.lanc = { td: td.id, periodo: p.id, av: a, casas: d.casas, orig, alt: /* @__PURE__ */ new Map() };
    S.apos = atualizarResumoLanc;
    const original = a.substitui_id ? d.cols.find((x) => x.id === a.substitui_id) : null;
    const avisos = [];
    if (p.status !== "aberto") avisos.push(aviso("info", `O ${esc(p.nome)} está ${esc(p.status)}: notas só para consulta. Correções por pedido de correção (abaixo).`));
    else if (a.status !== "liberada") avisos.push(aviso("info", "Esta avaliação está bloqueada pela coordenação."));
    else if (a.prazo && d.ref > a.prazo) avisos.push(aviso("alerta", `O prazo para lançar terminou em ${fmtData(a.prazo)}. Fale com a coordenação.`));
    return shell(
      `${cabecalhoTd(td, "Notas", "notas")}<div class="trilha"><a href="#/td/${td.id}/notas?periodo=${p.id}">← Todas as avaliações</a></div>
    <section class="cartao cabecalho-aval"><h2>${esc(a.nome)} <span class="vale">vale ${fmtNota(a.nota_maxima)} ponto(s)</span></h2>
      ${aberta ? `<ul class="instrucoes-nota pequeno"><li>Digite a nota de cada estudante. Use vírgula: <strong>7,5</strong>.</li>
        <li>Quem não fez: toque em <strong>Faltou</strong>.</li><li>Em branco = ainda sem nota (não vira zero).</li><li>Tecla <strong>Enter</strong> passa para o próximo.</li></ul>` : ""}
      ${original ? `<p class="pequeno muted">2ª chamada de <strong>${esc(original.nome)}</strong>: aparecem só os estudantes que faltaram nela.</p>` : ""}</section>
    ${avisos.join("")}
    ${lista.length ? `<ul class="lista-notas cartao">${linhas.join("")}</ul>` : aviso("info", a.tipo === "segunda_chamada" ? "Ninguém faltou na avaliação original: não há 2ª chamada a lançar." : "Nenhum estudante nesta turma no período.")}
    ${aberta && orig.size ? `<div class="barra-fixa"><span id="resumo-lanc" class="resumo-aula"></span><span class="espaco"></span><span id="status-lanc" class="status-salvamento" role="status"></span>
      <button type="button" class="btn grande" data-acao="salvar-lanc" disabled>Salvar notas</button></div>` : ""}
    ${leciona(td) && p.status !== "aberto" ? formRetificacaoNota(d.cols, d.alunos) : ""}`,
      leciona(td) ? "professor" : "turmas"
    );
  }
  function editarLanc(inp) {
    const st = E.lanc;
    if (!st) return;
    const id = inp.dataset.lanc;
    let v = inp.value.trim();
    if (/^f(altou)?$/i.test(v)) v = "F";
    if (inp.value !== v && v === "F") inp.value = "F";
    const orig = st.orig.get(id) ?? "";
    if (v === orig) st.alt.delete(id);
    else st.alt.set(id, v);
    const li = inp.closest("li");
    const msg = li.querySelector(".msg-nota");
    inp.classList.remove("invalido");
    msg.textContent = "";
    li.classList.toggle("faltou", v === "F");
    li.querySelector(".btn-faltou")?.setAttribute("aria-pressed", String(v === "F"));
    inp.classList.toggle("alterado", st.alt.has(id));
    if (v && v !== "F") {
      const r = Motor.validarNota(v, Number(st.av.nota_maxima), st.casas);
      if (!r.ok) {
        inp.classList.add("invalido");
        msg.textContent = r.erro;
      }
    }
    atualizarResumoLanc();
  }
  function atualizarResumoLanc() {
    const st = E.lanc;
    const el = document.getElementById("resumo-lanc");
    if (!st || !el) return;
    const campos = [...document.querySelectorAll("input[data-lanc]:not([disabled])")];
    const comNota = campos.filter((i) => i.value.trim()).length;
    const n = st.alt.size;
    el.innerHTML = `<strong>${comNota}</strong> de ${campos.length} com nota`;
    const invalida = !!document.querySelector("input[data-lanc].invalido");
    const bt = document.querySelector('[data-acao="salvar-lanc"]');
    if (bt) bt.disabled = n === 0 || invalida;
    const status = document.getElementById("status-lanc");
    if (status) {
      status.className = `status-salvamento ${invalida ? "erro" : n ? "pendente" : ""}`;
      status.textContent = invalida ? "Corrija as notas em vermelho" : n ? `${n} alteração(ões) não salva(s)` : "";
    }
  }
  function alternarFaltouNota(matId) {
    const inp = document.querySelector(`input[data-lanc="${matId}"]`);
    if (!inp || inp.disabled) return;
    inp.value = inp.value.trim().toUpperCase() === "F" ? "" : "F";
    editarLanc(inp);
    const todos = [...document.querySelectorAll("input[data-lanc]:not([disabled])")];
    (todos[todos.indexOf(inp) + 1] || inp).focus();
  }
  async function salvarLanc(bt) {
    const st = E.lanc;
    const status = document.getElementById("status-lanc");
    if (!st || !st.alt.size) return;
    status.className = "status-salvamento pendente";
    status.textContent = "Salvando…";
    if (bt) bt.disabled = true;
    try {
      const r = await rpc("lancar_notas", { p_td: st.td, p_periodo: st.periodo, p_alteracoes: [...st.alt.entries()].map(([matricula_id, valor]) => ({ avaliacao_id: st.av.id, matricula_id, valor })) });
      S.aviso = { tipo: "sucesso", texto: `Notas salvas (${r.salvas}). As médias foram recalculadas.` };
      E.lanc = null;
      await render();
      window.scrollTo(0, 0);
    } catch (e) {
      const err = traduzirErro(e);
      status.className = "status-salvamento erro";
      status.textContent = err.message;
      if (bt && document.body.contains(bt)) bt.disabled = false;
      try {
        for (const x of JSON.parse(err.detalhe || "[]")) {
          const inp = document.querySelector(`input[data-lanc="${x.matricula_id}"]`);
          if (inp) {
            inp.classList.add("invalido");
            inp.closest("li").querySelector(".msg-nota").textContent = x.erro;
          }
        }
      } catch {
      }
    }
  }
  function telaNotasTabela(td, b, p, d) {
    const { cols, alunos, mapa, mapaMed, regra, casas, ref, editavel } = d;
    E.notas = { td: td.id, periodo: p.id, regra, casas, avals: cols, alunos: alunos.map((m) => m.id), mapa, alterados: /* @__PURE__ */ new Map() };
    const celMedia = (m) => {
      const md = mapaMed.get(m.id);
      if (!md) return '<td class="media incompleta centro">—</td>';
      if (!md.completa) return `<td class="media incompleta centro" title="${esc((md.resultado?.pendencias || []).join("; "))}">incompleta</td>`;
      return `<td class="media centro ${Number(md.media) < d.refMedia ? "abaixo" : ""}"><strong>${fmtNota(md.media)}</strong></td>`;
    };
    const avisos = [];
    if (!regra) avisos.push(aviso("erro", "Não há regra de avaliação aprovada para este segmento e período. A direção precisa aprovar uma regra."));
    if (!cols.length) avisos.push(aviso("info", "Nenhuma avaliação configurada para este período. A coordenação cria os Testes e Avaliações em “Avaliações”."));
    if (p.status !== "aberto") avisos.push(aviso("info", `Período ${esc(p.status)}: lançamentos bloqueados. Correções por retificação.`));
    const prazos = cols.filter((a) => a.prazo && ref > a.prazo && a.status === "liberada");
    if (prazos.length && p.status === "aberto") avisos.push(aviso("alerta", `Prazo encerrado para: ${esc(prazos.map((a) => a.nome).join(", "))}.`));
    return shell(
      `${cabecalhoTd(td, "Notas", "notas")}<div class="trilha"><a href="#/td/${td.id}/notas?periodo=${p.id}">← Escolher uma avaliação</a></div>
    <div class="linha mb-2">${seletorPeriodo(b, p, `#/td/${td.id}/notas`)}
     <span class="espaco"></span><a class="btn pequeno fantasma" href="#/relatorio/notas/${td.id}?periodo=${p.id}">Imprimir pauta</a></div>
    ${avisos.join("")}
    ${regra ? `<p class="pequeno muted">Regra: <strong>${esc(regra.nome)}</strong> (versão ${regra.versao}) — ${esc(descreverRegra(regra.definicao))}. Digite a nota (ex.: 7,5) ou <strong>F</strong> para falta. Nota em branco não é zero: a média fica incompleta.</p>` : ""}
    ${cols.length && alunos.length ? `<div class="tabela-rolagem"><table class="tabela planilha"><thead><tr><th>Nº</th><th>Estudante</th>
      ${cols.map((a) => `<th class="centro">${esc(a.nome)}<br><small>${esc(a.componente)}${a.tipo !== "regular" ? ` · ${esc(a.tipo.replace("_", " "))}` : ""} · vale ${fmtNota(a.nota_maxima)}${a.data ? ` · ${fmtData(a.data)}` : ""}${a.status !== "liberada" ? ` · ${esc(a.status)}` : ""}</small></th>`).join("")}
      <th class="centro">Média oficial</th><th class="centro">Prévia</th></tr></thead><tbody>
      ${alunos.map((m) => `<tr data-linha="${m.id}"><td class="num">${m.numero ?? ""}</td><td class="nome">${esc(nomeAluno(m))}${m.status !== "ativa" ? ` ${etq("cinza", m.status)}` : ""}</td>
        ${cols.map((a) => {
        const n = mapa.get(`${a.id}|${m.id}`);
        const ed = editavel(a, m);
        if (a.tipo === "segunda_chamada" && !ed && !n) return '<td class="centro muted">—</td>';
        return `<td class="centro"><input type="text" inputmode="decimal" value="${esc(textoNota(n))}" data-nota="${a.id}|${m.id}" ${ed ? "" : "disabled"} class="${n?.situacao === "falta" ? "falta" : ""}" aria-label="${esc(a.nome)} — ${esc(nomeAluno(m))}" maxlength="5"></td>`;
      }).join("")}
        ${celMedia(m)}<td class="centro previa" data-previa="${m.id}"></td></tr>`).join("")}
      </tbody></table></div>
      ${leciona(td) && p.status === "aberto" ? `<div class="barra-fixa"><span id="status-notas" class="status-salvamento" role="status"></span><span class="espaco"></span><button type="button" class="btn grande" data-acao="salvar-notas" disabled>Salvar notas</button></div>` : ""}
      ${leciona(td) && p.status !== "aberto" ? formRetificacaoNota(cols, alunos) : ""}` : ""}`,
      leciona(td) ? "professor" : "turmas"
    );
  }
  function descreverRegra(d) {
    if (!d) return "";
    const comp = (d.componentes || []).map((c) => `${c.nome}${Number(c.peso) !== 1 ? ` (peso ${c.peso})` : ""}`).join(" + ");
    const soma = (d.componentes || []).reduce((s, c) => s + Number(c.peso), 0);
    const multi = (d.componentes || []).some((c) => c.composicao === "media_aritmetica") ? "; vários instrumentos de um componente: média aritmética dos válidos" : "";
    return `MÉDIA = (${comp}) / ${soma}, escala 0–${d.nota_maxima}${multi}`;
  }
  function instrumentosDaLinha(matId) {
    const st = E.notas;
    return st.avals.map((a) => {
      const k = `${a.id}|${matId}`;
      const txt = st.alterados.has(k) ? st.alterados.get(k) : textoNota(st.mapa.get(k));
      const t = String(txt).trim().toUpperCase();
      const situacao = t === "" ? null : t === "F" ? "falta" : t === "D" ? "dispensado" : "lancada";
      return { avaliacaoId: a.id, nome: a.nome, componente: a.componente, tipo: a.tipo, substituiId: a.substitui_id, notaMaxima: Number(a.nota_maxima), situacao, valor: situacao === "lancada" ? t.replace(",", ".") : null };
    });
  }
  function editarNota(inp) {
    const st = E.notas;
    const k = inp.dataset.nota;
    const [avId, matId] = k.split("|");
    const a = st.avals.find((x) => x.id === avId);
    const original = textoNota(st.mapa.get(k));
    const v = inp.value.trim();
    inp.classList.remove("invalido");
    inp.removeAttribute("title");
    if (v === original) st.alterados.delete(k);
    else st.alterados.set(k, v);
    inp.classList.toggle("alterado", st.alterados.has(k));
    inp.classList.toggle("falta", v.toUpperCase() === "F");
    if (v && v.toUpperCase() !== "F") {
      const r = Motor.validarNota(v, Number(a.nota_maxima), st.casas);
      if (!r.ok) {
        inp.classList.add("invalido");
        inp.title = r.erro;
      }
    }
    const cel = document.querySelector(`[data-previa="${matId}"]`);
    if (cel && st.regra) {
      const linhaAlterada = st.avals.some((x) => st.alterados.has(`${x.id}|${matId}`));
      if (!linhaAlterada) cel.textContent = "";
      else {
        const res = Motor.calcularMedia(st.regra.definicao, instrumentosDaLinha(matId).filter((i) => i.situacao !== "lancada" || Motor.validarNota(i.valor, i.notaMaxima, st.casas).ok));
        cel.textContent = res.completa ? Motor.formatarNota(res.media) : "incompleta";
      }
    }
    const n = st.alterados.size;
    const bt = document.querySelector('[data-acao="salvar-notas"]');
    if (bt) bt.disabled = n === 0 || !!document.querySelector(".planilha input.invalido");
    const status = document.getElementById("status-notas");
    if (status) {
      status.className = `status-salvamento ${n ? "pendente" : ""}`;
      status.textContent = n ? `${n} alteração(ões) não salva(s)` : "";
    }
  }
  async function salvarNotas() {
    const st = E.notas;
    const status = document.getElementById("status-notas");
    const alteracoes = [...st.alterados.entries()].map(([k, v]) => {
      const [avaliacao_id, matricula_id] = k.split("|");
      return { avaliacao_id, matricula_id, valor: v };
    });
    status.className = "status-salvamento pendente";
    status.textContent = "Salvando…";
    try {
      const r = await rpc("lancar_notas", { p_td: st.td, p_periodo: st.periodo, p_alteracoes: alteracoes });
      S.aviso = { tipo: "sucesso", texto: `${r.salvas} lançamento(s) salvo(s). Médias recalculadas pelo servidor.` };
      render();
    } catch (e) {
      const err = traduzirErro(e);
      status.className = "status-salvamento erro";
      status.textContent = err.message;
      try {
        for (const x of JSON.parse(err.detalhe || "[]")) {
          const inp = document.querySelector(`[data-nota="${x.avaliacao_id}|${x.matricula_id}"]`);
          if (inp) {
            inp.classList.add("invalido");
            inp.title = x.erro;
          }
        }
      } catch {
      }
    }
  }
  function formRetificacaoNota(cols, alunos) {
    return `<details class="cartao mt-2"><summary><strong>Pedir correção de nota</strong> <span class="muted pequeno">(a coordenação aprova)</span></summary>
  <form data-form="retificar-nota"><div id="msg-retif"></div><div class="form-linha">
    <div class="campo"><label for="rn-aluno">Estudante</label><select id="rn-aluno" name="matricula_id" required>${opcoes(alunos.map((m) => [m.id, `${m.numero ?? ""} ${nomeAluno(m)}`]))}</select></div>
    <div class="campo"><label for="rn-av">Avaliação</label><select id="rn-av" name="avaliacao_id" required>${opcoes(cols.map((a) => [a.id, a.nome]))}</select></div>
    <div class="campo"><label for="rn-sit">Situação</label><select id="rn-sit" name="situacao">${opcoes([["lancada", "Nota"], ["falta", "Falta"], ["remover", "Remover lançamento"]])}</select></div>
    <div class="campo"><label for="rn-valor">Nota correta</label><input id="rn-valor" name="valor" inputmode="decimal" maxlength="5"></div></div>
    <div class="campo"><label for="rn-motivo">Motivo da correção (obrigatório)</label><textarea id="rn-motivo" name="justificativa" minlength="10" maxlength="1000" required></textarea></div>
    <button class="btn secundario" type="submit">Enviar à coordenação</button></form></details>`;
  }
  async function dadosDiario(td, p) {
    const b = await base();
    const [aulas, mats, hor] = await Promise.all([
      todas(() => sb.from("aulas").select("id, data, hora, tempos, campos, chamada_em, registrada_em").eq("td_id", td.id).eq("periodo_id", p.id).order("data").order("hora")),
      matriculasDaTurma(td.turma_id),
      q(sb.from("horarios").select("*").eq("td_id", td.id))
    ]);
    const freq = aulas.length ? await todas(() => sb.from("frequencias").select("aula_id, matricula_id, status").eq("td_id", td.id).in("aula_id", aulas.map((a) => a.id))) : [];
    const seg = b.segmentos.find((s) => s.codigo === td.turmas.segmento) || { contagem: "tempo", minimo: 75, abona_justificada: false };
    const porAula = agrupar(freq, (f) => f.aula_id);
    const comChamada = aulas.filter((a) => a.chamada_em);
    const alunos = mats.filter((m) => m.status !== "cancelada" && m.inicio <= p.fim && (!m.fim || m.fim >= p.inicio)).map((m) => {
      const minhas = freq.filter((f) => f.matricula_id === m.id);
      const conta = (f) => f.status === "F" || f.status === "J" && !seg.abona_justificada;
      const aulaDe = new Map(comChamada.map((a) => [a.id, a]));
      let total = 0, faltas = 0;
      const dias = /* @__PURE__ */ new Map();
      for (const f of minhas) {
        const a = aulaDe.get(f.aula_id);
        if (!a) continue;
        total += a.tempos;
        if (conta(f)) faltas += a.tempos;
        const d = dias.get(a.data) || { falta: false };
        d.falta = d.falta || conta(f);
        dias.set(a.data, d);
      }
      const tDias = dias.size, fDias = [...dias.values()].filter((d) => d.falta).length;
      const pct2 = seg.contagem === "dia" ? tDias ? 100 * (tDias - fDias) / tDias : null : total ? 100 * (total - faltas) / total : null;
      return { m, total, faltas, pct: pct2, abaixo: pct2 !== null && pct2 < Number(seg.minimo) };
    });
    const ref = hoje();
    const lim = ref < p.fim ? ref : p.fim;
    const previstas = slotsPrevistos(hor, p.inicio, lim, b.semAula).length;
    return { b, aulas, porAula, alunos, seg, previstas };
  }
  async function telaDiario(td, rq) {
    const b = await base();
    const p = porId(b.periodos, rq.get("periodo")) || periodoAtual(b);
    if (!p) return shell(`${cabecalhoTd(td, "Diário", "diario")}${aviso("alerta", "Nenhum período letivo cadastrado.")}`);
    const d = await dadosDiario(td, p);
    const resumo = (a) => {
      const fs = d.porAula.get(a.id) || [];
      return `${fs.filter((f) => f.status === "P" || f.status === "A").length}P / ${fs.filter((f) => f.status === "F" || f.status === "J").length}F`;
    };
    return shell(
      `${cabecalhoTd(td, "Diário", "diario")}<div class="linha mb-2">${seletorPeriodo(b, p, `#/td/${td.id}/diario`)}<span class="espaco"></span>
      <a class="btn pequeno fantasma" href="#/relatorio/diario/${td.id}?periodo=${p.id}">Imprimir diário</a><a class="btn pequeno fantasma" href="#/relatorio/frequencia/${td.id}?periodo=${p.id}">Imprimir frequência</a></div>
    <div class="grade grade-4 mb-2">
      ${indicador("Aulas previstas (grade)", d.previstas, `até ${fmtData(hoje() < p.fim ? hoje() : p.fim)}`, "ok")}
      ${indicador("Chamadas realizadas", d.aulas.filter((a) => a.chamada_em).length, "", "ok")}
      ${indicador("Sem conteúdo registrado", d.aulas.filter((a) => a.chamada_em && !a.registrada_em).length, "", d.aulas.some((a) => a.chamada_em && !a.registrada_em) ? "atencao" : "ok")}
      ${indicador("Frequência abaixo do mínimo", d.alunos.filter((x) => x.abaixo).length, `mínimo ${fmtPct(d.seg.minimo)} (${d.seg.contagem === "dia" ? "por dia" : "por tempo de aula"})`, d.alunos.some((x) => x.abaixo) ? "critico" : "ok")}
    </div>
    <section class="cartao"><h2>Aulas do período</h2>${d.aulas.length ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Data</th><th>Horário</th><th class="num">Tempos</th><th>Frequência</th><th>Conteúdo</th><th>Situação</th></tr></thead><tbody>
      ${d.aulas.map((a) => `<tr><td>${fmtData(a.data)}</td><td>${fmtHora(a.hora)}</td><td class="num">${a.tempos}</td><td>${a.chamada_em ? resumo(a) : "—"}</td><td>${esc(a.campos?.conteudo || "")}</td>
        <td>${a.registrada_em ? etq("verde", "Registrada") : a.chamada_em ? etq("amarela", "Sem conteúdo") : etq("cinza", "Rascunho")}</td></tr>`).join("")}</tbody></table></div>` : '<p class="muted">Nenhuma aula registrada neste período.</p>'}</section>
    <section class="cartao"><h2>Frequência por estudante</h2><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Nº</th><th>Estudante</th><th class="num">${d.seg.contagem === "dia" ? "Dias" : "Tempos"} registrados</th><th class="num">Faltas (tempos)</th><th class="num">Frequência</th></tr></thead><tbody>
      ${d.alunos.map((x) => `<tr><td class="num">${x.m.numero ?? ""}</td><td class="nome">${esc(nomeAluno(x.m))}${x.m.status !== "ativa" ? ` ${etq("cinza", x.m.status)}` : ""}</td><td class="num">${x.total}</td><td class="num">${x.faltas}</td><td class="num">${x.abaixo ? etq("vermelha", fmtPct(x.pct)) : fmtPct(x.pct)}</td></tr>`).join("")}
      </tbody></table></div></section>`,
      leciona(td) ? "professor" : "turmas"
    );
  }
  function indicador(rotulo, valor, detalhe, nivel2, href) {
    const corpo = `<div class="valor">${esc(valor)}</div><div class="rotulo">${esc(rotulo)}</div>${detalhe ? `<div class="detalhe">${esc(detalhe)}</div>` : ""}`;
    return `<div class="indicador ${nivel2 || ""}">${href ? `<a href="${href}">${corpo}</a>` : corpo}</div>`;
  }
  const nivel = (n, crit = 10) => n === 0 ? "ok" : n >= crit ? "critico" : "atencao";
  const segmentosDoEscopo = (b) => b.segmentos.filter((s) => s.habilitado && (tem("diretor") || (S.ctx.escopos || []).includes(s.codigo)));
  async function cartaoHojeNaEscola(b) {
    const ref = hoje();
    if (b.semAula.has(ref)) return `<section class="cartao hoje-escola"><h2>Hoje na escola</h2><p class="muted">Hoje é dia sem aula no calendário escolar.</p></section>`;
    const lista = (await tds()).filter((t) => t.ativo);
    if (!lista.length) return "";
    const [hor, aulas] = await Promise.all([
      todas(() => sb.from("horarios").select("td_id, dia, inicio, fim, tempos").eq("dia", diaSemana(ref))),
      todas(() => sb.from("aulas").select("td_id, data, hora, chamada_em, registrada_em").eq("data", ref))
    ]);
    const itens = agendaDoDia(lista, hor, aulas, ref, b.semAula);
    if (!itens.length) return `<section class="cartao hoje-escola"><h2>Hoje na escola</h2><p class="muted">Nenhuma aula na grade horária de hoje.</p></section>`;
    const agora = horaAgora();
    const sit = (x) => x.chamada ? "feita" : agora >= x.fim ? "atrasada" : agora >= x.hora ? "agora" : "depois";
    const conta = (k) => itens.filter((x) => sit(x) === k).length;
    const atrasadas = itens.filter((x) => sit(x) === "atrasada");
    const ROT = { feita: ["verde", "feita"], atrasada: ["vermelha", "atrasada"], agora: ["amarela", "em andamento"], depois: ["cinza", "ainda não começou"] };
    const linha = (x) => `<tr><td>${esc(x.hora)}–${esc(x.fim)}</td><td><strong>${esc(x.td.turmas.codigo)}</strong></td><td>${esc(x.td.disciplinas.nome)}</td><td>${esc(x.td.perfis?.nome || "—")}</td>
    <td>${etq(...ROT[sit(x)])}${x.chamada && x.aula?.chamada_em ? ` <span class="muted pequeno">${esc(fmtDataHora(x.aula.chamada_em).slice(-5))}</span>` : ""}</td>
    <td>${x.conteudo ? etq("verde", "registrado") : x.chamada ? etq("amarela", "falta") : "—"}</td>
    <td><a class="btn pequeno fantasma" href="${linkAula(x.td.id, ref, x.hora)}">Ver</a></td></tr>`;
    return `<section class="cartao hoje-escola"><h2 class="titulo-contador">Hoje na escola — chamadas <span class="contador">${conta("feita")} de ${itens.length} feitas</span></h2>
    <div class="resumo-hoje">${etq("verde", `${conta("feita")} feitas`)} ${atrasadas.length ? etq("vermelha", `${atrasadas.length} atrasadas`) : ""} ${conta("agora") ? etq("amarela", `${conta("agora")} em andamento`) : ""} ${conta("depois") ? etq("cinza", `${conta("depois")} ainda vão começar`) : ""}</div>
    ${atrasadas.length ? `<p class="mt-1"><strong>Aula já terminou e a chamada não foi feita:</strong></p><ul class="lista-atrasadas">${atrasadas.map((x) => `<li><strong>${esc(x.td.turmas.codigo)}</strong> ${esc(x.td.disciplinas.nome)} · ${esc(x.hora)} · ${esc(x.td.perfis?.nome || "sem professor")}</li>`).join("")}</ul>` : ""}
    <details class="mt-1"><summary>Ver aula por aula (${itens.length})</summary><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Horário</th><th>Turma</th><th>Disciplina</th><th>Professor(a)</th><th>Chamada</th><th>Conteúdo</th><th></th></tr></thead>
    <tbody>${itens.map(linha).join("")}</tbody></table></div></details>
    <p class="pequeno muted mt-1">Atualizado às ${esc(agora)}. Atualize a página para ver novas chamadas.</p></section>`;
  }
  async function cartaoPortalFamilias() {
    const r = await rpc("escola_pendencias_portal");
    const oc = Number(r.ocorrencias_aguardando || 0);
    const msg = Number(r.mensagens_sem_resposta || 0);
    if (!oc && !msg) return "";
    return `<section class="cartao portal-pendencias"><h2>Portal das famílias</h2><div class="linha">
    ${oc ? `<a class="btn secundario" href="#/ocorrencias?status=aguardando">${oc} ocorrência(s) aguardando sua revisão</a>` : ""}
    ${msg ? `<span class="pequeno">${etq("azul", `${msg} mensagem(ns) de famílias sem resposta`)} — abra em <a href="#/recados">Recados</a> ou <a href="#/ocorrencias?status=liberada">Ocorrências</a></span>` : ""}</div></section>`;
  }
  async function alertaProtecao() {
    if (!tem("diretor")) return "";
    const s = await rpc("protecao_status"), itens = problemasProtecao(s).filter((x) => x.grave);
    return itens.length ? aviso("erro", `<strong>Proteção dos dados:</strong> ${itens.map((x) => esc(x.texto)).join(" ")} <a href="#/seguranca">Abrir “Backup e segurança”</a>.`) : "";
  }
  async function telaPainel(rq) {
    const b = await base();
    const p = porId(b.periodos, rq.get("periodo")) || periodoAtual(b);
    if (!p) return shell(`${cabecalho("Painel", "")}${aviso("alerta", "Nenhum período letivo cadastrado. Cadastre os períodos em “Períodos”.")}`, "painel");
    const r = await rpc("painel_gestao", { p_periodo: p.id });
    const t = r.totais;
    const linhas = r.linhas || [];
    const porProf = [...agrupar(linhas, (l) => l.professor || "(sem professor)").entries()].map(([nome, ls]) => ({
      nome,
      vinc: ls.length,
      freq: ls.reduce((s, l) => s + l.freq_pendentes, 0),
      cont: ls.reduce((s, l) => s + l.sem_conteudo, 0),
      notas: ls.reduce((s, l) => s + Number(l.notas_pendentes), 0)
    }));
    return shell(
      `${cabecalho(tem("diretor") ? "Painel da direção" : "Painel da coordenação", `${esc(p.nome)} ${p.ano} · ${esc(p.status)} · situação até ${fmtData(r.limite)}${!tem("diretor") ? ` · ${esc((S.ctx.escopos || []).map((s) => SEGMENTOS[s] || s).join(", "))}` : ""}`, seletorPeriodo(b, p, "#/painel"))}
    ${(r.periodos_proximos || []).map((x) => aviso("alerta", `<strong>${esc(x.nome)}</strong>: termina em ${fmtData(x.fim)}${x.prazo ? `; prazo de lançamento ${fmtData(x.prazo)}` : ""}.`)).join("")}
    ${p.id === periodoAtual(b)?.id ? await cartaoHojeNaEscola(b).catch(() => "") : ""}
    ${await alertaProtecao().catch(() => "")}
    ${await cartaoPortalFamilias().catch(() => "")}
    ${await cartaoImplantacao().catch(() => "")}
    <div class="grade grade-4">
      ${indicador("Professores", t.professores, `${t.turmas} turmas · ${t.vinculos} vínculos`, "ok")}
      ${indicador("Chamadas pendentes", t.frequencias_pendentes, "aulas da grade sem chamada até ontem", nivel(t.frequencias_pendentes, 20))}
      ${indicador("Aulas sem conteúdo", t.conteudos_pendentes, "chamada feita, conteúdo não registrado", nivel(t.conteudos_pendentes, 20))}
      ${indicador("Notas a lançar", t.notas_pendentes, "avaliações já aplicadas sem nota", nivel(t.notas_pendentes, 50))}
      ${indicador("Médias abaixo da referência", t.medias_abaixo, "alerta pedagógico (não é reprovação)", nivel(t.medias_abaixo, 30))}
      ${indicador("Frequência abaixo do mínimo", t.freq_baixa, "estudantes em risco", nivel(t.freq_baixa, 10))}
      ${indicador("Testes / Avaliações", `${t.testes} / ${t.avaliacoes}`, `${t.outras} outro(s) instrumento(s)`, "ok", "#/avaliacoes")}
      ${indicador("Retificações pendentes", t.retificacoes, "aguardando decisão", nivel(t.retificacoes, 5), "#/retificacoes")}
    </div>
    <section class="cartao mt-2"><h2>Por turma e disciplina</h2><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Turma</th><th>Disciplina</th><th>Professor(a)</th><th class="num">Previstas</th><th class="num">Chamadas</th><th class="num">Pend. chamada</th><th class="num">Sem conteúdo</th><th class="num">Notas a lançar</th><th class="num">Média da turma</th><th class="num">Abaixo</th><th class="num">Freq. média</th><th></th></tr></thead><tbody>
    ${linhas.map((l) => `<tr><td><strong>${esc(l.turma)}</strong> <span class="muted pequeno">${esc(l.segmento)}</span></td><td>${esc(l.disciplina)}</td><td>${esc(l.professor || "—")}</td>
      <td class="num">${l.previstas}</td><td class="num">${l.com_chamada}</td><td class="num">${l.freq_pendentes ? etq("amarela", l.freq_pendentes) : 0}</td><td class="num">${l.sem_conteudo ? etq("amarela", l.sem_conteudo) : 0}</td>
      <td class="num">${Number(l.notas_pendentes) ? etq("amarela", l.notas_pendentes) : 0}</td><td class="num">${l.media === null ? "—" : fmtNota(l.media)} <span class="muted pequeno">(${l.completas}/${l.total})</span></td>
      <td class="num">${l.abaixo ? etq("vermelha", l.abaixo) : 0}</td><td class="num">${fmtPct(l.freq_media)}${l.freq_baixa ? ` ${etq("vermelha", l.freq_baixa)}` : ""}</td>
      <td><a class="btn pequeno fantasma" href="#/td/${l.td_id}/diario?periodo=${p.id}">Diário</a> <a class="btn pequeno fantasma" href="#/td/${l.td_id}/notas?periodo=${p.id}">Notas</a></td></tr>`).join("") || '<tr><td colspan="12" class="muted">Nenhum vínculo no seu escopo.</td></tr>'}
    </tbody></table></div></section>
    <section class="cartao"><h2>Por professor(a)</h2><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Professor(a)</th><th class="num">Vínculos</th><th class="num">Chamadas pendentes</th><th class="num">Sem conteúdo</th><th class="num">Notas a lançar</th></tr></thead><tbody>
    ${ordenarPor(porProf, (x) => x.nome).map((x) => `<tr><td>${esc(x.nome)}</td><td class="num">${x.vinc}</td><td class="num">${x.freq}</td><td class="num">${x.cont}</td><td class="num">${x.notas}</td></tr>`).join("")}</tbody></table></div></section>`,
      "painel"
    );
  }
  async function professoresDaEscola() {
    return ordenarPor((await q(sb.from("perfis").select("id, nome, papeis, ativo"))).filter((p) => p.ativo && p.papeis.includes("professor")), (p) => p.nome);
  }
  // ---------------------------------------------------------------- montagem da grade
  const ABAS_GRADE = [["tempos", "1. Tempos do dia"], ["aulas", "2. Aulas e professores"], ["professores", "3. Bloqueios"], ["montar", "4. Montar a grade"]];
  const PADRAO_TURNO = { manha: "07:00", tarde: "13:00", noite: "18:30", integral: "07:00" };
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const chaveQuadro = (t) => `${t.segmento}|${t.turno}`;
  const curto = (n) => {
    const p = String(n || "").split(/\s+/);
    return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0];
  };
  let gradeEspera = null;
  function calcularTempos(inicio, duracao, qtd, apos, recreio) {
    let m = Grade.minutos(inicio);
    return Array.from({ length: qtd }, (_, i) => {
      if (i === apos && i) m += recreio;
      const r = [hhmm(m), hhmm(m + duracao)];
      m += duracao;
      return r;
    });
  }
  function lerTempos(texto) {
    const r = texto.split(/\n/).map((l) => l.trim()).filter(Boolean).map((l, i) => {
      const m = l.match(/^(\d{1,2})[:h](\d{2})\s*(?:-|–|às|a)\s*(\d{1,2})[:h](\d{2})$/i);
      if (!m) throw new ErroUsuario(`Tempo ${i + 1}: escreva assim, 07:00 - 07:50.`);
      return [`${m[1].padStart(2, "0")}:${m[2]}`, `${m[3].padStart(2, "0")}:${m[4]}`];
    });
    if (!r.length) throw new ErroUsuario("Informe os tempos do dia.");
    return r;
  }
  async function dadosGrade(rq) {
    await salvarGrade();
    const b = await base(), segs = new Set(segmentosDoEscopo(b).map((s) => s.codigo));
    const todasTurmas = (await q(sb.from("turmas").select("*"))).filter((t) => segs.has(t.segmento));
    const anos = [...new Set(todasTurmas.map((t) => t.ano))].sort((x, y) => y - x), ano = Number(rq.get("ano")) || anos[0];
    const turmas = ordenarPor(todasTurmas.filter((t) => t.ano === ano), (t) => t.codigo), ids = new Set(turmas.map((t) => t.id));
    const vinculos = (await tds()).filter((x) => x.ativo && ids.has(x.turma_id));
    const [quadros, cargas, gp, profs, horarios] = await Promise.all([
      q(sb.from("grade_quadros").select("*").eq("ano", ano)),
      todas(() => sb.from("grade_cargas").select("*")),
      q(sb.from("grade_professores").select("*").eq("ano", ano)),
      professoresDaEscola(),
      todas(() => sb.from("horarios").select("*"))
    ]);
    const quadroDe = (t) => quadros.find((x) => x.segmento === t.segmento && x.turno === t.turno);
    const carga = (td) => {
      const c = cargas.find((x) => x.td_id === td.id);
      return c || { aulas: horarios.filter((h) => h.td_id === td.id).reduce((s, h) => s + h.tempos, 0), geminadas: 0, estimada: true };
    };
    return { ano, anos, turmas, vinculos, quadros, gp, profs, horarios, quadroDe, carga };
  }
  function molduraGrade(d, aba, corpo, botoes = "") {
    const sel = d.anos.length > 1 ? `<label class="linha seletor-periodo"><span class="rotulo-campo">Ano</span><select data-ir-param="#/grade/${aba}" data-param="ano">${opcoes(d.anos.map((a) => [a, a]), d.ano)}</select></label>` : "";
    return shell(`${cabecalho("Montar a grade", "O sistema encaixa as aulas sem choque, respeita os bloqueios e sugere trocas. Nada muda para os professores até você publicar.", sel + botoes)}
    <nav aria-label="Etapas da grade" class="abas-turma nao-imprimir">${ABAS_GRADE.map(([k, r]) => `<a href="#/grade/${k}?ano=${d.ano}" class="${k === aba ? "ativa" : ""}" ${k === aba ? 'aria-current="page"' : ""}>${r}</a>`).join("")}</nav>${corpo}`, "grade");
  }
  async function telaGrade(aba, rq) {
    const d = await dadosGrade(rq);
    if (!d.turmas.length) return shell(`${cabecalho("Montar a grade", "")}<section class="cartao"><p>Cadastre primeiro as turmas e as disciplinas de cada uma.</p><a class="btn" href="#/turmas">Turmas e diários</a></section>`, "grade");
    const telas = { tempos: gradeTempos, aulas: gradeAulas, professores: gradeProfessores, montar: gradeMontar };
    if (!telas[aba]) {
      aba = d.turmas.some((t) => !d.quadroDe(t)) ? "tempos" : d.vinculos.some((v) => d.carga(v).aulas) ? "montar" : "aulas";
      history.replaceState(null, "", `#/grade/${aba}`);
    }
    return telas[aba](d, rq);
  }
  function gradeTempos(d) {
    const grupos = [...agrupar(d.turmas, chaveQuadro)];
    return molduraGrade(d, "tempos", `<div id="msg-quadro"></div>${grupos.map(([k, ts], n) => {
      const [segmento, turno] = k.split("|"), x = d.quadroDe(ts[0]), ini = PADRAO_TURNO[turno], qtd = turno === "noite" ? 4 : 6;
      const tempos = x ? x.tempos : calcularTempos(ini, 50, qtd, 3, 20), dias = x ? x.dias : [qtd, qtd, qtd, qtd, qtd, 0];
      return `<section class="cartao"><div class="linha"><h2 class="sem-margem">${esc(SEGMENTOS[segmento] || segmento)} · ${esc(TURNOS[turno] || turno)}</h2><span class="muted pequeno">turmas ${esc(ts.map((t) => t.codigo).join(", "))}</span><span class="espaco"></span>${x ? etq("verde", "salvo") : etq("amarela", "confira e salve")}</div>
      <form data-form="grade-quadro" data-ano="${d.ano}" data-segmento="${esc(segmento)}" data-turno="${esc(turno)}" class="mt-1"><div class="grade grade-2">
        <div class="campo"><label for="gq-t${n}">Tempos (um por linha)</label><textarea id="gq-t${n}" name="tempos" rows="7" spellcheck="false">${esc(tempos.map((t) => t.join(" - ")).join("\n"))}</textarea></div>
        <fieldset><legend>Preencher automaticamente</legend><div class="form-linha">
          <div class="campo"><label for="gq-i${n}">Início</label><input id="gq-i${n}" name="ini" type="time" value="${esc(tempos[0][0])}"></div>
          <div class="campo"><label for="gq-d${n}">Minutos por aula</label><input id="gq-d${n}" name="dur" type="number" min="20" max="120" value="50"></div>
          <div class="campo"><label for="gq-q${n}">Quantos tempos</label><input id="gq-q${n}" name="qtd" type="number" min="1" max="12" value="${tempos.length}"></div>
          <div class="campo"><label for="gq-a${n}">Recreio depois do tempo</label><input id="gq-a${n}" name="apos" type="number" min="0" max="11" value="3"></div>
          <div class="campo"><label for="gq-r${n}">Minutos de recreio</label><input id="gq-r${n}" name="rec" type="number" min="0" max="120" value="20"></div></div>
          <button type="button" class="btn pequeno secundario" data-acao="grade-calcular">Calcular os tempos</button></fieldset></div>
        <fieldset><legend>Quantos tempos em cada dia (0 = sem aula)</legend><div class="form-linha dias-grade">${dias.map((v, i) => `<div class="campo"><label for="gq-${n}-${i}">${DIAS_CURTOS[i + 1]}</label><input id="gq-${n}-${i}" name="d${i}" type="number" min="0" max="12" value="${v}" required></div>`).join("")}</div></fieldset>
        <button class="btn" type="submit">Salvar tempos</button></form></section>`;
    }).join("")}`);
  }
  function gradeAulas(d) {
    return molduraGrade(d, "aulas", `<p class="pequeno">Diga quem dá cada disciplina e quantas aulas por semana. <strong>Duplas</strong> é quantas vezes na semana a turma tem duas aulas seguidas: 5 aulas com 1 dupla vira 2 + 1 + 1 + 1.</p>
    <form data-form="grade-cargas" data-ano="${d.ano}"><div class="cargas-gr">${d.turmas.map((t) => {
      const vs = d.vinculos.filter((x) => x.turma_id === t.id), x = d.quadroDe(t), cabe = x ? x.dias.reduce((a, b) => a + b, 0) : 0, irmas = d.turmas.filter((o) => o.id !== t.id && o.serie === t.serie && o.segmento === t.segmento).length;
      return `<section class="cartao" data-turma-carga="${t.id}" data-serie="${esc(`${t.segmento}|${t.serie}`)}"><div class="linha"><h2 class="sem-margem">Turma ${esc(t.codigo)}</h2><span class="muted pequeno">${esc(t.serie)}</span><span class="espaco"></span><span class="pequeno"><strong data-total>${vs.reduce((a, v) => a + d.carga(v).aulas, 0)}</strong>${cabe ? ` de ${cabe} tempos` : " aulas"}</span></div>
      <div class="tabela-rolagem"><table class="tabela mt-1 tabela-cargas"><thead><tr><th>Disciplina</th><th>Professor(a)</th><th>Aulas</th><th>Duplas</th></tr></thead><tbody>${vs.map((v) => {
        const c = d.carga(v), nome = esc(`${v.disciplinas.nome}, turma ${t.codigo}`);
        return `<tr data-td="${v.id}" data-disc="${v.disciplina_id}" data-prof="${v.professor_id || ""}"><td>${esc(v.disciplinas.nome)}</td><td><select aria-label="Professor de ${nome}">${opcoes([["", "— sem professor —"], ...d.profs.map((p) => [p.id, p.nome])], v.professor_id)}</select></td><td><input type="number" min="0" max="20" value="${c.aulas}" data-carga="aulas" aria-label="Aulas por semana de ${nome}"></td><td><input type="number" min="0" max="5" value="${c.geminadas}" data-carga="geminadas" aria-label="Duplas de ${nome}"></td></tr>`;
      }).join("") || '<tr><td colspan="4" class="muted">Nenhuma disciplina nesta turma.</td></tr>'}</tbody></table></div>
      <div class="linha mt-1"><a class="btn pequeno fantasma" href="#/vinculo/novo?turma=${t.id}">+ Disciplina</a>${irmas ? `<button type="button" class="btn pequeno fantasma" data-acao="grade-copiar">Copiar aulas e duplas para as outras da série</button>` : ""}</div></section>`;
    }).join("")}</div><div id="msg-cargas"></div><button class="btn grande" type="submit">Salvar aulas e professores</button></form>`);
  }
  const dataBloqueio = (b) => ({ dia: Number(b.dia), ini: Grade.minutos(b.inicio), fim: Grade.minutos(b.fim), tipo: b.tipo });
  const faixasDosQuadros = (quadros) => [...new Set(quadros.flatMap((x) => x.tempos.map((t) => t.join("|"))))].sort().map((x) => x.split("|"));
  function gradeProfessores(d, rq) {
    const comAula = d.profs.map((p) => ({ ...p, aulas: d.vinculos.filter((v) => v.professor_id === p.id).reduce((a, v) => a + d.carga(v).aulas, 0), g: d.gp.find((x) => x.professor_id === p.id) }));
    const p = comAula.find((x) => x.id === rq.get("prof")) || comAula[0];
    const usados = d.quadros.filter((x) => d.turmas.some((t) => d.quadroDe(t) === x)), faixas = faixasDosQuadros(usados.length ? usados : d.quadros);
    if (!p) return molduraGrade(d, "professores", '<section class="cartao"><p>Nenhum professor cadastrado ainda. A direção cadastra em “Equipe e acessos”.</p></section>');
    if (!faixas.length) return molduraGrade(d, "professores", `<section class="cartao"><p>Salve primeiro os tempos do dia.</p><a class="btn" href="#/grade/tempos?ano=${d.ano}">Tempos do dia</a></section>`);
    const bl = (p.g?.bloqueios || []).map(dataBloqueio), comSabado = usados.some((x) => x.dias[5] > 0) || bl.some((x) => x.dia === 6);
    const dias = comSabado ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
    const estado = (dia, [i, f]) => {
      const l = bl.filter((x) => x.dia === dia && x.ini < Grade.minutos(f) && x.fim > Grade.minutos(i));
      return l.some((x) => x.tipo === "bloqueado") ? "bloqueado" : l.length ? "evitar" : "livre";
    };
    return molduraGrade(d, "professores", `<div class="bloqueios-grade"><section class="cartao"><h2>Professores</h2><ul class="lista-profs">${comAula.map((x) => {
      const n = (x.g?.bloqueios || []).filter((b) => b.tipo === "bloqueado").length;
      return `<li><a href="#/grade/professores?ano=${d.ano}&prof=${x.id}" ${x.id === p.id ? 'aria-current="true"' : ""}><strong>${esc(x.nome)}</strong><span class="pequeno muted">${x.aulas} aula(s)${n ? ` · ${n} bloqueio(s)` : ""}</span></a></li>`;
    }).join("")}</ul></section>
    <section class="cartao"><h2>${esc(p.nome)}</h2><p class="pequeno">Toque no horário para mudar: <span class="chave-bl livre">pode</span> <span class="chave-bl evitar">evitar</span> <span class="chave-bl bloqueado">não pode</span>. Toque no dia ou no tempo para mudar a linha inteira. “Não pode” nunca é desrespeitado; “evitar” só é usado se não houver saída.</p>
    <form data-form="grade-professor" data-ano="${d.ano}" data-prof="${p.id}"><div id="msg-bloqueio"></div><div class="tabela-rolagem"><table class="grade-sem bloqueios"><thead><tr><th></th>${dias.map((x) => `<th><button type="button" data-acao="grade-bl-linha" data-dia="${x}">${DIAS_CURTOS[x]}</button></th>`).join("")}</tr></thead><tbody>
    ${faixas.map((f, i) => `<tr><th><button type="button" data-acao="grade-bl-linha" data-faixa="${i}">${f.join("–")}</button></th>${dias.map((x) => {
      const s = estado(x, f);
      return `<td><button type="button" class="cel-bl ${s}" data-acao="grade-bl" data-estado="${s}" data-dia="${x}" data-faixa="${i}" data-inicio="${f[0]}" data-fim="${f[1]}" aria-label="${DIAS[x]}, ${f[0]}: ${ROTULO_BL[s]}">${ROTULO_BL[s]}</button></td>`;
    }).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="form-linha mt-1"><div class="campo"><label for="gp-max">Máximo de aulas por dia (opcional)</label><input id="gp-max" name="max" type="number" min="1" max="12" value="${p.g?.max_dia || ""}"></div></div>
    <button class="btn" type="submit">Salvar bloqueios</button></form></section></div>`);
  }
  const ROTULO_BL = { livre: "pode", evitar: "evitar", bloqueado: "não pode" };
  function mudarBloqueio(els) {
    const prox = { livre: "bloqueado", bloqueado: "evitar", evitar: "livre" }[els[0].dataset.estado];
    for (const el of els) {
      el.dataset.estado = prox;
      el.className = `cel-bl ${prox}`;
      el.textContent = ROTULO_BL[prox];
      el.setAttribute("aria-label", `${DIAS[el.dataset.dia]}, ${el.dataset.inicio}: ${ROTULO_BL[prox]}`);
    }
  }
  // ---------- montagem
  const jsonTurma = (aulas) => JSON.stringify([...aulas].map((a) => [a.td, a.dia, a.t, !!a.fixa]).sort((a, b) => a[1] - b[1] || a[2] - b[2]));
  async function gradeMontar(d, rq) {
    const prontas = d.turmas.filter((t) => d.quadroDe(t)), semQuadro = d.turmas.filter((t) => !d.quadroDe(t));
    if (!prontas.length) return gradeTempos(d);
    const [rascunhos, externa] = await Promise.all([q(sb.from("grade_rascunhos").select("*")), rpc("grade_ocupacao", { p_ano: d.ano })]);
    const ids = new Set(prontas.map((t) => t.id)), vs = d.vinculos.filter((v) => ids.has(v.turma_id));
    const turmas = prontas.map((t) => ({ id: t.id, codigo: t.codigo, serie: t.serie, chave: chaveQuadro(t), tempos: d.quadroDe(t).tempos.map((x) => x.map(Grade.minutos)), dias: d.quadroDe(t).dias }));
    const usados = new Set(vs.map((v) => v.professor_id).filter(Boolean)), nomeDe = (id) => porId(d.profs, id)?.nome || vs.find((v) => v.professor_id === id)?.perfis?.nome || "Professor(a)";
    const profs = [...usados].map((id) => {
      const g = d.gp.find((x) => x.professor_id === id);
      return { id, nome: nomeDe(id), maxDia: g?.max_dia || 0, bloqueios: (g?.bloqueios || []).map(dataBloqueio), externas: externa.filter((x) => x.professor === id).map((x) => ({ dia: x.dia, ini: Grade.minutos(x.inicio), fim: Grade.minutos(x.fim), turma: x.turma })) };
    });
    const discs = [...new Set(vs.map((v) => v.disciplinas.nome))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    const lista = vs.map((v) => ({ id: v.id, turma: v.turma_id, prof: v.professor_id, nome: v.disciplinas.nome, sigla: v.disciplinas.sigla, cor: discs.indexOf(v.disciplinas.nome) % 6 + 1, ...((c) => ({ aulas: c.aulas, geminadas: c.geminadas }))(d.carga(v)) }));
    let foraDoQuadro = 0;
    const aulas = [];
    for (const t of turmas) {
      const r = rascunhos.find((x) => x.turma_id === t.id);
      if (r) {
        aulas.push(...r.aulas);
        continue;
      }
      for (const h of d.horarios) {
        if (porId(lista, h.td_id)?.turma !== t.id) continue;
        const ini = Grade.minutos(fmtHora(h.inicio)), fim = Grade.minutos(fmtHora(h.fim)), dentro = t.tempos.map((x, i) => [x, i]).filter(([x, i]) => x[0] >= ini && x[1] <= fim && i < t.dias[h.dia - 1]);
        if (dentro.length !== h.tempos) foraDoQuadro++;
        aulas.push(...dentro.map(([, i]) => ({ td: h.td_id, dia: h.dia, t: i, fixa: false })));
      }
    }
    const e = Grade.criar({ turmas, tds: lista, profs }, aulas), atuais = Grade.aulas(e), tdTurma = new Map(lista.map((x) => [x.id, x.turma]));
    const salvo = {}, versao = {};
    for (const t of turmas) {
      const r = rascunhos.find((x) => x.turma_id === t.id);
      versao[t.id] = r?.versao || 0;
      salvo[t.id] = jsonTurma(r ? r.aulas : atuais.filter((a) => tdTurma.get(a.td) === t.id));
    }
    const vista = rq.get("ver") || (E.grade?.ano === d.ano && E.grade.vista) || `t:${turmas[0].id}`;
    E.grade = { ano: d.ano, e, salvo, versao, tdTurma, vista, sel: null, ops: null, desfazer: [], ocupado: false, recado: "" };
    const valida = vista === "geral" || vista === "profs" || vista.startsWith("t:") && e.turmas.has(vista.slice(2)) || vista.startsWith("p:") && e.profs.has(vista.slice(2));
    if (!valida) E.grade.vista = `t:${turmas[0].id}`;
    S.apos = redesenharGrade;
    const op = (v, r) => `<option value="${esc(v)}" ${v === E.grade.vista ? "selected" : ""}>${esc(r)}</option>`;
    return molduraGrade(d, "montar", `<div id="msg-grade-montar">${semQuadro.length ? aviso("alerta", `Sem tempos do dia: turmas ${esc(semQuadro.map((t) => t.codigo).join(", "))}. <a href="#/grade/tempos?ano=${d.ano}">Definir agora</a>`) : ""}${foraDoQuadro ? aviso("alerta", `${foraDoQuadro} horário(s) já publicados não batem com os tempos do dia. Confira os tempos: ao publicar por aqui, eles são substituídos.`) : ""}</div>
    <section class="cartao nao-imprimir"><div class="linha barra-grade">
      <button type="button" class="btn" data-acao="grade-gerar" data-modo="completar">Completar o que falta</button>
      <button type="button" class="btn secundario" data-acao="grade-gerar" data-modo="refazer">Refazer do zero</button>
      <button type="button" class="btn fantasma" data-acao="grade-desfazer">Desfazer</button>
      <button type="button" class="btn fantasma" data-acao="grade-descartar">Descartar rascunho</button>
      <span class="espaco"></span><span id="status-grade" class="status-salvamento" role="status"></span>
      <button type="button" class="btn" data-acao="grade-publicar">Publicar</button></div>
      <div id="grade-progresso" hidden><progress max="100" value="0" aria-label="Montagem da grade"></progress> <span class="pequeno" id="grade-progresso-texto" role="status"></span> <button type="button" class="btn pequeno secundario" data-acao="grade-parar">Parar e usar a melhor até agora</button></div>
      <div id="grade-resumo"></div></section>
    <div class="linha nao-imprimir mb-1"><label class="linha"><span class="rotulo-campo">Ver</span><select data-grade-vista><optgroup label="Turmas">${turmas.map((t) => op(`t:${t.id}`, `Turma ${t.codigo}`)).join("")}</optgroup><optgroup label="Professores">${ordenarPor(profs, (p) => p.nome).map((p) => op(`p:${p.id}`, p.nome)).join("")}</optgroup><optgroup label="Para imprimir">${op("geral", "Todas as turmas")}${op("profs", "Todos os professores")}</optgroup></select></label><span class="espaco"></span><button type="button" class="btn pequeno secundario" data-acao="grade-imprimir">Imprimir</button></div>
    <div id="grade-area">${areaGrade()}</div>`);
  }
  const semanaDe = (l) => l.some((t) => t.dias[5]) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
  const rotuloBloco = (b) => `${b.td.nome}${b.tam > 1 ? " (dupla)" : ""}`;
  const quando = (dia, t, turma) => `${DIAS_CURTOS[dia]} ${hhmm(turma.tempos[t][0])}`;
  function gradeDaTurma(t, editar) {
    const g = E.grade, ruins = new Map(Grade.conflitos(g.e).map((x) => [x.bloco, x.motivo])), dias = semanaDe([t]);
    return `<div class="tabela-rolagem"><table class="grade-sem"><caption>Turma ${esc(t.codigo)} <span class="muted">${esc(t.serie || "")}</span></caption><thead><tr><th></th>${dias.map((d) => `<th scope="col">${DIAS_CURTOS[d]}</th>`).join("")}</tr></thead><tbody>${t.tempos.map((x, h) => `<tr><th scope="row">${hhmm(x[0])}<span>${hhmm(x[1])}</span></th>${dias.map((d) => {
      if (h >= t.dias[d - 1]) return '<td class="fora"></td>';
      const b = t.cel[d][h], prof = b ? curto(b.td.prof?.nome || "sem professor") : "";
      const dentro = b ? `<strong>${esc(b.td.nome)}</strong><span>${esc(prof)}</span>${b.fixa ? '<i class="trava" title="Aula travada">travada</i>' : ""}` : "";
      if (!editar) return `<td>${b ? `<div class="aula-gr serie-${b.td.cor}">${dentro}</div>` : ""}</td>`;
      const rot = `${DIAS[d]}, ${hhmm(x[0])}: ${b ? `${b.td.nome}, ${prof}${b.fixa ? ", travada" : ""}${ruins.has(b) ? `, conflito: ${ruins.get(b)}` : ""}` : "vago"}`;
      return `<td><button type="button" class="aula-gr ${b ? `serie-${b.td.cor}` : "vaga"} ${ruins.has(b) ? "conflito" : ""}" data-acao="grade-cel" data-dia="${d}" data-t="${h}" ${b ? `data-bloco="${b.id}" draggable="true"` : ""} aria-label="${esc(rot)}" title="${esc(ruins.get(b) || "")}">${dentro}</button></td>`;
    }).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function gradeDoProfessor(p) {
    const l = [], faixas = new Map(), dias = semanaDe([...E.grade.e.turmas.values()]);
    const poe = (dia, ini, fim, html) => {
      faixas.set(ini, Math.min(fim, faixas.get(ini) || Infinity));
      l.push([dia, ini, html]);
    };
    for (let d = 1; d < 7; d++) for (const b of p.dia[d]) for (let i = 0; i < b.tam; i++) poe(d, ...b.td.turma.tempos[b.t + i], `<div class="aula-gr serie-${b.td.cor}"><strong>${esc(b.td.turma.codigo)}</strong><span>${esc(b.td.nome)}</span></div>`);
    for (const x of p.externas) poe(x.dia, x.ini, x.fim, `<div class="aula-gr outra"><strong>${esc(x.turma)}</strong><span>outro segmento</span></div>`);
    for (const t of new Set(p.dia.flat().map((b) => b.td.turma))) for (const x of t.tempos) faixas.set(x[0], Math.min(x[1], faixas.get(x[0]) || Infinity));
    const jan = dias.reduce((a, d) => a + Grade.janelas(p, d), 0), n = p.dia.flat().reduce((a, b) => a + b.tam, 0);
    return `<div class="tabela-rolagem"><table class="grade-sem"><caption>${esc(p.nome)} <span class="muted">${n} aula(s) · ${jan} janela(s)</span></caption><thead><tr><th></th>${dias.map((d) => `<th scope="col">${DIAS_CURTOS[d]}</th>`).join("")}</tr></thead><tbody>${[...faixas].sort((a, b) => a[0] - b[0]).map(([ini, fim]) => `<tr><th scope="row">${hhmm(ini)}<span>${hhmm(fim)}</span></th>${dias.map((d) => {
      const c = l.filter((x) => x[0] === d && x[1] === ini).map((x) => x[2]).join(""), bl = p.bloqueios.find((x) => x.dia === d && x.ini < fim && x.fim > ini);
      return `<td class="${!c && bl ? `bl-${bl.tipo}` : ""}">${c || (bl ? `<span class="pequeno muted">${ROTULO_BL[bl.tipo]}</span>` : "")}</td>`;
    }).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function areaGrade() {
    const g = E.grade, v = g.vista;
    if (v === "geral") return `<div class="folhas-grade">${[...g.e.turmas.values()].map((t) => gradeDaTurma(t, false)).join("")}</div>`;
    if (v === "profs") return `<div class="folhas-grade">${ordenarPor([...g.e.profs.values()], (p) => p.nome).map(gradeDoProfessor).join("")}</div>`;
    if (v.startsWith("p:")) return `<section class="cartao">${gradeDoProfessor(g.e.profs.get(v.slice(2)))}</section>`;
    const t = g.e.turmas.get(v.slice(2)), pend = g.e.blocos.filter((b) => !b.dia && b.td.turma === t);
    return `<div class="montagem"><section class="cartao">${gradeDaTurma(t, true)}</section><aside class="nao-imprimir"><section class="cartao" id="grade-painel">${painelGrade()}</section>
    <section class="cartao"><h2>Falta colocar</h2>${pend.length ? `<div class="pendentes-gr">${pend.map((b) => `<button type="button" class="aula-gr serie-${b.td.cor}" data-acao="grade-pend" data-bloco="${b.id}" draggable="true"><strong>${esc(rotuloBloco(b))}</strong><span>${esc(curto(b.td.prof?.nome || "sem professor"))}</span></button>`).join("")}</div>` : '<p class="muted">Todas as aulas desta turma estão na grade.</p>'}</section></aside></div>`;
  }
  function textoMovs(movs) {
    const e = E.grade.e;
    return movs.map((m) => {
      const b = e.blocos[m.bloco], t = b.td.turma;
      return `${rotuloBloco(b)} (${t.codigo}) ${m.de ? `de ${quando(m.de[0], m.de[1], t)} ` : ""}para ${quando(m.para[0], m.para[1], t)}`;
    });
  }
  function painelGrade() {
    const g = E.grade, b = g.sel;
    if (!b) return `<h2>Ajustar à mão</h2><p class="pequeno">Toque numa aula (ou arraste) e veja onde ela cabe: <span class="chave-bl livre">livre</span> <span class="chave-bl troca">cabe com troca</span> <span class="chave-bl bloqueado">não pode</span></p>${g.recado ? `<div role="status">${g.recado}</div>` : ""}`;
    const boas = g.ops.filter((o) => o.tipo !== "nao").sort((a, c) => a.nota - c.nota).slice(0, 4);
    return `<h2>${esc(rotuloBloco(b))}</h2><p class="pequeno">${esc(b.td.prof?.nome || "sem professor")}${b.dia ? ` · hoje em ${quando(b.dia, b.t, b.td.turma)}` : " · ainda fora da grade"}</p>${g.recado ? `<div role="status">${g.recado}</div>` : ""}
    <div class="linha">${b.dia ? `<button type="button" class="btn pequeno secundario" data-acao="grade-travar">${b.fixa ? "Destravar" : "Travar aqui"}</button><button type="button" class="btn pequeno fantasma" data-acao="grade-tirar">Tirar da grade</button>` : ""}<button type="button" class="btn pequeno fantasma" data-acao="grade-soltar">Cancelar</button></div>
    ${b.fixa ? '<p class="pequeno mt-1">Aula travada: o sistema não tira daqui.</p>' : `<h3 class="mt-1">Sugestões</h3>${boas.length ? `<ol class="sugestoes-gr">${boas.map((o) => `<li><button type="button" class="btn pequeno secundario" data-acao="grade-aplicar" data-dia="${o.dia}" data-t="${o.t}">${quando(o.dia, o.t, b.td.turma)}</button> <span class="pequeno">${b.dia ? o.delta < -0.5 ? "melhora a grade" : o.delta > 0.5 ? "piora um pouco" : "fica igual" : o.movs.length > 1 ? "" : "lugar livre"}${o.movs.length > 1 ? `${b.dia ? "; " : ""}muda também: ${esc(textoMovs(o.movs.filter((m) => m.bloco !== b.id)).join("; "))}` : ""}</span></li>`).join("")}</ol>` : '<p class="pequeno">Não há lugar possível, nem com trocas. Toque num horário vermelho para ver o motivo. Libere um bloqueio ou destrave uma aula.</p>'}`}`;
  }
  function resumoGrade() {
    const g = E.grade, r = Grade.resumo(g.e), total = r.colocadas + r.pendentes, problemas = Grade.conferir(g.e), graves = problemas.filter((x) => x.grave);
    const caixa = (n, rot, ruim) => `<div class="num-gr ${ruim ? "ruim" : ""}"><strong>${n}</strong><span>${rot}</span></div>`;
    return `<div class="numeros-gr">${caixa(`${r.colocadas}/${total}`, "aulas na grade", r.pendentes)}${caixa(r.conflitos.length, "conflitos", r.conflitos.length)}${caixa(r.janelas, "janelas de professor")}${caixa(r.buracos, "tempos vagos no meio do dia", r.buracos)}${caixa(r.evitar, "em horário “evitar”")}</div>
    ${r.conflitos.length ? aviso("erro", `<strong>Conflitos na grade atual:</strong> ${esc([...new Set(r.conflitos.map((x) => `${x.bloco.td.nome} na ${x.bloco.td.turma.codigo} (${quando(x.bloco.dia, x.bloco.t, x.bloco.td.turma)}): ${x.motivo}`))].slice(0, 6).join("; "))}. “Completar o que falta” resolve.`) : ""}
    ${graves.length ? aviso("erro", `<strong>Do jeito que está, não cabe tudo:</strong><ul>${graves.slice(0, 12).map((x) => `<li>${esc(x.texto)}</li>`).join("")}</ul>`) : ""}
    ${problemas.length > graves.length ? `<details class="pequeno"><summary>${problemas.length - graves.length} observação(ões)</summary><ul>${problemas.filter((x) => !x.grave).map((x) => `<li>${esc(x.texto)}</li>`).join("")}</ul></details>` : ""}`;
  }
  function redesenharGrade() {
    const area = document.getElementById("grade-area");
    if (!area || !E.grade) return;
    area.innerHTML = areaGrade();
    document.getElementById("grade-resumo").innerHTML = resumoGrade();
    pintarGrade();
  }
  // cores de onde cabe: muda só as classes, para não interromper quem está arrastando
  function pintarGrade() {
    const g = E.grade;
    document.querySelectorAll("#grade-area [data-acao='grade-cel']").forEach((el) => {
      const o = g.sel && g.ops.find((x) => x.dia === Number(el.dataset.dia) && x.t === Number(el.dataset.t));
      el.classList.remove("op-livre", "op-troca", "op-nao", "escolhida");
      if (o) el.classList.add(`op-${o.tipo}`);
      if (g.sel && el.dataset.bloco === String(g.sel.id)) el.classList.add("escolhida");
    });
    document.querySelectorAll("#grade-area [data-acao='grade-pend']").forEach((el) => el.classList.toggle("escolhida", !!g.sel && el.dataset.bloco === String(g.sel.id)));
    const painel = document.getElementById("grade-painel");
    if (painel) painel.innerHTML = painelGrade();
  }
  function escolherBloco(b) {
    const g = E.grade;
    g.sel = b;
    g.recado = "";
    g.ops = b ? b.fixa ? [] : Grade.opcoesDe(g.e, b) : null;
    pintarGrade();
  }
  function mudarGrade(f, recado = "") {
    const g = E.grade;
    g.desfazer.push(Grade.foto(g.e));
    if (g.desfazer.length > 60) g.desfazer.shift();
    f();
    g.sel = g.ops = null;
    g.recado = recado;
    redesenharGrade();
    agendarGrade();
  }
  function usarOpcao(dia, t) {
    const g = E.grade, o = g.ops.find((x) => x.dia === dia && x.t === t);
    if (!o) return escolherBloco(null);
    if (o.tipo === "nao") {
      g.recado = aviso("alerta", `${esc(quando(dia, t, g.sel.td.turma))}: ${esc(o.motivo)}.`);
      return pintarGrade();
    }
    const texto = textoMovs(o.movs);
    mudarGrade(() => Grade.aplicar(g.e, o.movs), aviso("sucesso", `Feito: ${esc(texto.join("; "))}.`));
  }
  const statusGrade = (cls, t) => {
    const s = document.getElementById("status-grade");
    if (s) {
      s.className = `status-salvamento ${cls}`;
      s.textContent = t;
    }
  };
  function agendarGrade() {
    clearTimeout(gradeEspera);
    statusGrade("pendente", "Salvando rascunho…");
    gradeEspera = setTimeout(() => salvarGrade().catch(() => {
    }), 900);
  }
  let gradeSalvando = Promise.resolve();
  function salvarGrade() {
    clearTimeout(gradeEspera);
    return gradeSalvando = gradeSalvando.catch(() => {
    }).then(async () => {
      const g = E.grade;
      if (!g || g.parada) return;
      const porTurma = agrupar(Grade.aulas(g.e), (a) => g.tdTurma.get(a.td));
      const itens = Object.keys(g.salvo).map((turma) => ({ turma, aulas: porTurma.get(turma) || [], versao: g.versao[turma] })).filter((x) => jsonTurma(x.aulas) !== g.salvo[x.turma]);
      if (itens.length) {
        try {
          Object.assign(g.versao, await rpc("grade_rascunho_salvar", { p_itens: itens }));
        } catch (e) {
          const m = traduzirErro(e);
          g.parada = m.codigo === "GRADE_ALTERADA";
          statusGrade(g.parada ? "erro" : "pendente", g.parada ? "Não salvo" : "Não salvo; tente de novo");
          const alvo = document.getElementById("msg-grade-montar");
          if (alvo) alvo.innerHTML = aviso("erro", esc(m.message));
          throw e;
        }
        for (const x of itens) g.salvo[x.turma] = jsonTurma(x.aulas);
      }
      statusGrade("ok", Object.values(g.versao).some(Boolean) ? "Rascunho salvo" : "");
    });
  }
  async function gerarGrade(modo) {
    const g = E.grade;
    if (g.ocupado) return;
    if (modo === "refazer" && !confirmar("Refazer a grade do zero? As aulas travadas ficam onde estão. Dá para desfazer.")) return;
    const antes = Grade.foto(g.e), barra = document.getElementById("grade-progresso"), botoes = [...document.querySelectorAll(".barra-grade button")], texto = document.getElementById("grade-progresso-texto");
    g.ocupado = true;
    g.parar = false;
    g.sel = g.ops = null;
    barra.hidden = false;
    botoes.forEach((x) => x.disabled = true);
    document.getElementById("grade-area").inert = true;
    try {
      const r = await Grade.gerar(g.e, {
        refazer: modo === "refazer",
        ms: g.duracao || 12e3,
        parar: () => g.parar || E.grade !== g || !document.contains(barra),
        progresso: (p) => {
          barra.querySelector("progress").value = Math.round(p.parte * 100);
          texto.textContent = p.fase === "encaixar" ? `Encaixando as aulas: faltam ${p.falta}` : `Melhorando: ${p.resumo.janelas} janela(s) de professor`;
        }
      });
      g.recado = r.pendentes ? aviso("alerta", `${r.pendentes} aula(s) não couberam. Escolha uma em “Falta colocar” para ver o que impede.`) : aviso("sucesso", "Todas as aulas estão na grade, sem choques.");
    } finally {
      g.ocupado = false;
      g.desfazer.push(antes);
      if (E.grade === g && document.contains(barra)) {
        barra.hidden = true;
        botoes.forEach((x) => x.disabled = false);
        document.getElementById("grade-area").inert = false;
        redesenharGrade();
        agendarGrade();
      }
    }
  }
  async function publicarGrade() {
    const g = E.grade;
    await salvarGrade();
    const ids = Object.keys(g.versao).filter((t) => g.versao[t] > 0);
    if (!ids.length) throw new ErroUsuario("Não há mudança para publicar: a grade já é a que está valendo.");
    const falta = g.e.blocos.filter((b) => !b.dia && ids.includes(b.td.turma.id)).reduce((a, b) => a + b.tam, 0), lista = g.e.blocos.filter((b) => ids.includes(b.td.turma.id)).map((b) => b.td.id);
    const dadas = await q(sb.from("aulas").select("id").in("td_id", [...new Set(lista)]).limit(1));
    const cods = ids.map((t) => g.e.turmas.get(t)?.codigo).filter(Boolean).join(", ");
    if (!confirmar(`Publicar a grade das turmas ${cods}? Os professores e as famílias passam a ver estes horários.${falta ? `\n\nATENÇÃO: ${falta} aula(s) ainda estão fora da grade.` : ""}${dadas.length ? "\n\nATENÇÃO: já há aulas registradas neste ano. O sistema passa a cobrar as chamadas pelo horário novo também nas semanas passadas." : ""}`)) return;
    const r = await rpc("grade_publicar", { p_ano: g.ano, p_turmas: ids });
    if (!r.publicado) {
      document.getElementById("msg-grade-montar").innerHTML = aviso("erro", `<strong>Não publiquei: o servidor encontrou conflito.</strong><ul>${r.erros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`);
      window.scrollTo(0, 0);
      return;
    }
    E.grade = null;
    invalidar("tds");
    sucesso(`Grade publicada: ${r.entraram} horário(s) novo(s), ${r.sairam} retirado(s).`);
  }
  async function confirmarChoque(td, professor, h) {
    const c = await rpc("grade_choques", { p_td: td, p_professor: professor, p_dia: h?.dia ?? null, p_inicio: h?.inicio ?? null, p_fim: h?.fim ?? null });
    return !c.length || confirmar(`Há choque de horário:\n\n${c.join("\n")}\n\nSalvar mesmo assim? (use só para turmas que têm aula juntas)`);
  }
  let gradePendente = null;
  function relatorioGrade(r) {
    const bom = !r.erros.length && r.turmas + r.disciplinas.length + r.vinculos + r.trocas + r.horarios > 0;
    return `<div class="mt-2" id="relatorio-grade"><h3>${r.gravado ? "Grade gravada" : "Simulação (nada foi gravado)"}</h3>
  <p>${r.linhas} linha(s): <strong>${r.turmas}</strong> turma(s) nova(s), <strong>${r.vinculos}</strong> disciplina(s) ligada(s) às turmas, <strong>${r.horarios}</strong> horário(s), ${r.trocas} troca(s) de professor, ${r.sem_alteracao} sem alteração, <strong>${r.erros.length}</strong> com erro.</p>
  ${r.disciplinas.length ? aviso("alerta", `Disciplinas que ainda não existem na escola e serão criadas: <strong>${esc(r.disciplinas.join(", "))}</strong>. Confira se não é erro de digitação.`) : ""}
  ${r.erros.length ? `${aviso("alerta", "Corrija a planilha e envie de novo: a grade só é gravada quando não há erros.")}<ul class="pequeno">${r.erros.slice(0, 100).map((e) => `<li>Linha ${esc(e.linha)}: ${esc(e.erro)}</li>`).join("")}</ul>` : ""}
  ${!r.gravado && bom ? '<button type="button" class="btn" data-acao="grade-confirmar">Confirmar e gravar</button>' : ""}</div>`;
  }
  async function telaTurmas(resultado) {
    const b = await base();
    const ano = Number((periodoAtual(b) || {}).ano || hoje().slice(0, 4));
    const [turmas, lista, mats] = await Promise.all([
      q(sb.from("turmas").select("*").order("codigo")),
      tds(),
      todas(() => sb.from("matriculas").select("turma_id, status"))
    ]);
    const ativos = (id) => mats.filter((m) => m.turma_id === id && m.status === "ativa").length;
    const segs = segmentosDoEscopo(b);
    return shell(
      `${cabecalho("Turmas e diários", "Turmas do seu escopo, vínculos (disciplina e professor) e grade horária", '<a class="btn" href="#/grade">Montar a grade</a>')}
    <div class="grade grade-2">${ordenarPor(turmas, (t) => `${t.ano} ${t.codigo}`).map((t) => {
        const vs = lista.filter((x) => x.turma_id === t.id);
        return `<section class="cartao"><div class="linha"><h2 class="sem-margem">Turma ${esc(t.codigo)}</h2><span class="muted">${esc(t.serie)} · ${esc(SEGMENTOS[t.segmento] || t.segmento)} · ${esc(TURNOS[t.turno] || t.turno)} · ${t.ano}</span><span class="espaco"></span><a class="btn pequeno secundario" href="#/turma/${t.id}">Estudantes (${ativos(t.id)})</a></div>
      <table class="tabela mt-1"><tbody>${vs.map((v) => `<tr><td>${esc(v.disciplinas?.nome)}</td><td>${esc(v.perfis?.nome || "sem professor")}${v.ativo ? "" : ` ${etq("cinza", "inativo")}`}</td>
        <td><div class="linha"><a class="btn pequeno fantasma" href="#/td/${v.id}/diario">Diário</a><a class="btn pequeno fantasma" href="#/td/${v.id}/notas">Notas</a><a class="btn pequeno fantasma" href="#/vinculo/${v.id}">Editar</a></div></td></tr>`).join("") || '<tr><td class="muted">Nenhuma disciplina vinculada.</td></tr>'}</tbody></table>
      <a class="btn pequeno mt-1" href="#/vinculo/novo?turma=${t.id}">+ Vincular disciplina</a></section>`;
      }).join("") || '<p class="muted">Nenhuma turma cadastrada no seu escopo.</p>'}</div>
    <section class="cartao mt-2"><h2>Importar a grade do ano</h2>
      <p class="pequeno">Uma linha por aula da semana: <code>turma;serie;segmento;turno;disciplina;professor;dia;inicio;fim;tempos</code>. Cria as turmas que faltam, liga cada disciplina ao professor e monta os horários. Os professores precisam já estar em “Equipe e acessos”. Primeiro é feita uma <strong>simulação</strong>, que também aponta choques de horário.</p>
      <form data-form="grade-importar"><div id="msg-grade"></div><div class="form-linha">
        <div class="campo"><label for="gr-arq">Planilha (.xlsx ou CSV)</label><input id="gr-arq" name="arquivo" type="file" accept=".xlsx,.csv,text/csv" required></div>
        <div class="campo"><label for="gr-ano">Ano letivo</label><input id="gr-ano" name="ano" type="number" min="2024" max="2100" value="${gradePendente?.ano || ano}" required></div></div>
        <button class="btn" type="submit">Simular importação</button> ${botaoModelo("grade")}</form>${resultado || ""}</section>
    <section class="cartao mt-2"><h2>Nova turma</h2><form data-form="turma-criar"><div id="msg-turma"></div><div class="form-linha">
      <div class="campo"><label for="tu-cod">Código</label><input id="tu-cod" name="codigo" required maxlength="12" pattern="[A-Za-z0-9\\-]{1,12}" placeholder="ex.: 2101"></div>
      <div class="campo"><label for="tu-serie">Série/ano</label><input id="tu-serie" name="serie" required maxlength="40" placeholder="ex.: 1ª série"></div>
      <div class="campo"><label for="tu-seg">Segmento</label><select id="tu-seg" name="segmento" required>${opcoes(segs.map((s) => [s.codigo, s.nome]))}</select></div>
      <div class="campo"><label for="tu-turno">Turno</label><select id="tu-turno" name="turno">${opcoes(Object.entries(TURNOS), "manha")}</select></div>
      <div class="campo"><label for="tu-ano">Ano letivo</label><input id="tu-ano" name="ano" type="number" min="2024" max="2100" value="${ano}" required></div></div>
      <button class="btn" type="submit">Criar turma</button></form></section>
    ${tem("diretor") ? `<section class="cartao"><h2>Disciplinas da escola</h2><p class="pequeno">${b.disciplinas.map((d) => `${esc(d.nome)} (${esc(d.sigla)})`).join(" · ")}</p>
      <form data-form="disciplina-criar" class="form-linha"><div class="campo"><label for="di-nome">Nova disciplina</label><input id="di-nome" name="nome" required maxlength="80"></div>
      <div class="campo"><label for="di-sigla">Sigla</label><input id="di-sigla" name="sigla" required maxlength="6"></div><div class="campo"><span class="rotulo-campo">&nbsp;</span><button class="btn secundario" type="submit">Adicionar</button></div></form><div id="msg-disc"></div></section>` : ""}`,
      "turmas"
    );
  }
  async function telaVinculo(id, rq) {
    const b = await base();
    const novo = id === "novo";
    const turmas = await q(sb.from("turmas").select("*").order("codigo"));
    const td = novo ? null : await carregarTd(id);
    const turmaId = novo ? rq.get("turma") : td.turma_id;
    const turma = porId(turmas, turmaId);
    if (!turma) throw new ErroUsuario("Turma não encontrada no seu escopo.", "NAO_ENCONTRADO");
    const [profs, hor] = await Promise.all([professoresDaEscola(), novo ? [] : q(sb.from("horarios").select("*").eq("td_id", id).order("dia").order("inicio"))]);
    const usadas = new Set((await tds()).filter((x) => x.turma_id === turmaId).map((x) => x.disciplina_id));
    return shell(
      `<div class="trilha"><a href="#/turmas">← Turmas</a></div>${cabecalho(novo ? `Vincular disciplina — Turma ${turma.codigo}` : `Vínculo — ${rotuloTd(td)}`, esc(`${turma.serie} · ${SEGMENTOS[turma.segmento] || turma.segmento}`))}
    <section class="cartao"><form data-form="vinculo" data-id="${esc(id)}" data-turma="${esc(turmaId)}"><div id="msg-vinculo"></div><div class="form-linha">
      ${novo ? `<div class="campo"><label for="v-disc">Disciplina</label><select id="v-disc" name="disciplina_id" required>${opcoes(b.disciplinas.filter((d) => !usadas.has(d.id)).map((d) => [d.id, d.nome]))}</select></div>` : ""}
      <div class="campo"><label for="v-prof">Professor(a)</label><select id="v-prof" name="professor_id"><option value="">— sem professor —</option>${opcoes(profs.map((p) => [p.id, p.nome]), td?.professor_id)}</select></div>
      ${novo ? "" : `<div class="campo"><label for="v-ativo">Situação</label><select id="v-ativo" name="ativo">${opcoes([["true", "Ativo"], ["false", "Inativo"]], String(td.ativo))}</select></div>`}</div>
      <button class="btn" type="submit">${novo ? "Vincular" : "Salvar"}</button></form>
      <p class="pequeno muted">Somente professores cadastrados pela direção em “Equipe e acessos” aparecem na lista. A troca de professor vale para novos registros; o histórico mantém o autor original.</p></section>
    ${novo ? "" : `<section class="cartao"><h2>Grade horária</h2><table class="tabela"><thead><tr><th>Dia</th><th>Início</th><th>Fim</th><th class="num">Tempos</th><th></th></tr></thead><tbody>
      ${hor.map((h) => `<tr><td>${DIAS_CURTOS[h.dia]}</td><td>${fmtHora(h.inicio)}</td><td>${fmtHora(h.fim)}</td><td class="num">${h.tempos}</td><td><button type="button" class="btn pequeno fantasma" data-acao="horario-remover" data-id="${h.id}">Remover</button></td></tr>`).join("") || '<tr><td colspan="5" class="muted">Sem horários.</td></tr>'}</tbody></table>
      <form data-form="horario" data-td="${esc(id)}" class="mt-1"><div id="msg-horario"></div><div class="form-linha">
        <div class="campo"><label for="h-dia">Dia</label><select id="h-dia" name="dia">${opcoes([1, 2, 3, 4, 5, 6].map((d) => [d, DIAS[d]]))}</select></div>
        <div class="campo"><label for="h-ini">Início</label><input id="h-ini" name="inicio" type="time" required></div>
        <div class="campo"><label for="h-fim">Fim</label><input id="h-fim" name="fim" type="time" required></div>
        <div class="campo"><label for="h-t">Tempos</label><select id="h-t" name="tempos">${opcoes([1, 2, 3, 4].map((n) => [n, n]))}</select></div></div>
        <button class="btn secundario" type="submit">Adicionar horário</button></form></section>`}`,
      "turmas"
    );
  }
  async function telaTurmaAlunos(id) {
    const turma = (await q(sb.from("turmas").select("*").eq("id", id)))[0];
    if (!turma) throw new ErroUsuario("Turma não encontrada no seu escopo.", "NAO_ENCONTRADO");
    const mats = await matriculasDaTurma(id);
    return shell(
      `<div class="trilha"><a href="#/turmas">← Turmas</a></div>${cabecalho(`Estudantes — Turma ${turma.codigo}`, esc(`${turma.serie} · ${turma.ano}`), '<a class="btn secundario" href="#/estudantes">Importar planilha</a>')}
    <section class="cartao"><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Nº</th><th>Estudante</th><th>Matrícula</th><th>Início</th><th>Fim</th><th>Situação</th><th></th></tr></thead><tbody>
    ${mats.map((m) => `<tr><td class="num">${m.numero ?? ""}</td><td class="nome">${esc(nomeAluno(m))}</td><td>${esc(m.alunos?.matricula)}</td><td>${fmtData(m.inicio)}</td><td>${fmtData(m.fim)}</td><td>${m.status === "ativa" ? etq("verde", "ativa") : etq("cinza", m.status)}</td>
      <td>${m.status === "ativa" ? `<button type="button" class="btn pequeno fantasma" data-acao="matricula-encerrar" data-id="${m.id}">Transferência / saída</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="7" class="muted">Nenhum estudante.</td></tr>'}
    </tbody></table></div></section>`,
      "turmas"
    );
  }
  const CATEGORIAS_AVAL = {
    teste: { rotulo: "Teste", componente: "TESTE", tipo: "regular", base: "Teste" },
    avaliacao: { rotulo: "Avaliação (prova)", componente: "AVALIACAO", tipo: "regular", base: "Avaliação" },
    segunda: { rotulo: "2ª chamada", componente: null, tipo: "segunda_chamada", base: "2ª chamada" },
    recuperacao: { rotulo: "Recuperação", componente: "AVALIACAO", tipo: "recuperacao", base: "Recuperação" },
    outra: { rotulo: "Outra atividade (não entra na média)", componente: "PROJETO", tipo: "especial", base: "Trabalho" }
  };
  function composicaoTexto(regra, comp) {
    const c = (regra?.definicao?.componentes || []).find((x) => x.codigo === comp);
    if (!c) return "";
    return c.composicao === "soma_pontos" ? "soma dos pontos (cada um com o seu valor)" : c.composicao === "unica" ? "um único instrumento (vale 10)" : "média dos instrumentos (cada um vale 10)";
  }
  function proximoNome(base2, avals, tdIds) {
    const usados = avals.filter((a) => !tdIds.length || tdIds.includes(a.td_id)).map((a) => a.nome.toLowerCase());
    if (base2 === "Avaliação" || base2 === "Recuperação") {
      if (!usados.includes(base2.toLowerCase())) return base2;
    }
    for (let n = 1; n < 100; n++) if (!usados.includes(`${base2} ${n}`.toLowerCase())) return `${base2} ${n}`;
    return base2;
  }
  async function telaAvaliacoes(rq) {
    const b = await base();
    const p = porId(b.periodos, rq.get("periodo")) || periodoAtual(b);
    if (!p) return shell(`${cabecalho("Avaliações", "")}${aviso("alerta", "Nenhum período letivo cadastrado.")}`, "avaliacoes");
    const lista = (await tds()).filter((t) => t.ativo && t.turmas?.ano === p.ano);
    const [avals, regras] = await Promise.all([
      todas(() => sb.from("avaliacoes").select("*").eq("periodo_id", p.id).order("criado_em")),
      q(sb.from("regras_avaliacao").select("*").eq("status", "aprovada"))
    ]);
    const meusTds = lista.filter((t) => tem("diretor") || (S.ctx.escopos || []).includes(t.turmas.segmento));
    const porTd = agrupar(avals, (a) => a.td_id);
    const porTurma = agrupar(meusTds, (t) => t.turmas.codigo);
    const regraDe = (t) => regraVigente(regras, t.turmas.segmento, p.inicio);
    const segs = [...new Set(meusTds.map((t) => t.turmas.segmento))];
    const resumoRegras = segs.map((sg) => {
      const r = regraVigente(regras, sg, p.inicio);
      return r ? `<li><strong>${esc(SEGMENTOS[sg] || sg)}</strong>: Teste = ${esc(composicaoTexto(r, "TESTE"))}; Avaliação = ${esc(composicaoTexto(r, "AVALIACAO"))}.</li>` : "";
    }).join("");
    const temSoma = segs.some((sg) => (regraVigente(regras, sg, p.inicio)?.definicao?.componentes || []).some((c) => c.composicao === "soma_pontos"));
    E.aval = { avals, tds: meusTds.map((t) => t.id) };
    const aberto = p.status === "aberto";
    return shell(
      `${cabecalho("Avaliações", `${esc(p.nome)} ${p.ano} · ${esc(p.status)}`, seletorPeriodo(b, p, "#/avaliacoes"))}
    <details class="cartao"><summary><strong>Como as notas viram média</strong></summary><ul class="pequeno">${resumoRegras}</ul>
      <p class="pequeno muted">${temSoma ? "Com “soma dos pontos”, dê a cada teste o valor que quiser (ex.: Teste 1 = 4, Teste 2 = 6): o sistema soma os pontos e converte para a escala de 10." : 'Para dar valores diferentes a cada teste (ex.: Teste 1 = 4 pontos, Teste 2 = 6 pontos), a direção aprova a regra “soma dos pontos” em <a href="#/regras">Regras de avaliação</a>.'}</p></details>
    ${!aberto ? aviso("info", "Período fechado: não é possível adicionar avaliações.") : `
    <section class="cartao"><h2>Adicionar avaliação</h2>
      <div class="acoes-rapidas linha" role="group" aria-label="Adicionar rapidamente">
        ${Object.entries(CATEGORIAS_AVAL).map(([k, c]) => `<button type="button" class="btn ${k === "teste" || k === "avaliacao" ? "" : "secundario"}" data-acao="aval-rapida" data-cat="${k}">+ ${esc(c.rotulo.replace(" (não entra na média)", ""))}</button>`).join("")}
      </div>
      <form data-form="avaliacao-criar" data-periodo="${p.id}" class="mt-2"><div id="msg-aval"></div>
        <input type="hidden" name="categoria" value="teste">
        <div class="form-linha">
          <div class="campo"><label for="av-nome">Nome</label><input id="av-nome" name="nome" type="text" required maxlength="60" value="${esc(proximoNome("Teste", avals, []))}"></div>
          <div class="campo"><label for="av-cat">Tipo</label><select id="av-cat" name="cat" data-campo-aval="categoria">${opcoes(Object.entries(CATEGORIAS_AVAL).map(([k, c]) => [k, c.rotulo]), "teste")}</select></div>
          <div class="campo"><label for="av-max">Valor (pontos)</label><input id="av-max" name="nota_maxima" type="number" step="0.5" min="0.5" max="10" value="10" required></div>
          <div class="campo campo-substitui" hidden><label for="av-sub">2ª chamada de</label><select id="av-sub" name="substitui">${opcoes([["", "—"], ...[...new Map(avals.filter((a) => a.tipo === "regular").map((a) => [a.nome, a.componente])).entries()].map(([n, c]) => [`${c}|${n}`, n])])}</select></div>
          <div class="campo"><label for="av-data">Data de aplicação</label><input id="av-data" name="data" type="date" min="${p.inicio}" max="${p.fim}"></div>
          <div class="campo"><label for="av-prazo">Prazo para lançar notas</label><input id="av-prazo" name="prazo" type="date" value="${p.prazo || ""}"></div>
        </div>
        <fieldset><legend>Em quais turmas? (${meusTds.length})</legend>
          <div class="linha mb-1"><button type="button" class="btn pequeno fantasma" data-acao="marcar-todas-tds">Marcar todas</button><button type="button" class="btn pequeno fantasma" data-acao="desmarcar-tds">Desmarcar</button></div>
          <div class="grade grade-3">${[...porTurma.entries()].map(([cod, ts]) => `<div class="grupo-turma"><strong>Turma ${esc(cod)}</strong>${ts.map((t) => `<label class="checks"><input type="checkbox" name="td" value="${t.id}"> ${esc(t.disciplinas.nome)}</label>`).join("")}</div>`).join("")}</div>
        </fieldset>
        <button class="btn grande" type="submit">Adicionar</button></form></section>`}
    ${[...porTurma.entries()].map(([cod, ts]) => `<section class="cartao"><h2>Turma ${esc(cod)}</h2>
      ${ts.map((t) => {
        const as = porTd.get(t.id) || [];
        const regra = regraDe(t);
        const somaT = (regra?.definicao?.componentes || []).some((c) => c.codigo === "TESTE" && c.composicao === "soma_pontos");
        const totalTestes = as.filter((a) => a.componente === "TESTE" && a.tipo === "regular").reduce((s2, a) => s2 + Number(a.nota_maxima), 0);
        return `<div class="bloco-td"><div class="linha"><strong>${esc(t.disciplinas.nome)}</strong><span class="muted pequeno">${esc(t.perfis?.nome || "sem professor")}</span>
          ${somaT && as.some((a) => a.componente === "TESTE") ? `<span class="espaco"></span>${etq(totalTestes === 10 ? "verde" : "amarela", `Testes somam ${fmtNota(totalTestes)} pts`)}` : ""}</div>
        ${as.length ? `<table class="tabela mt-1"><thead><tr><th>Avaliação</th><th>Tipo</th><th class="num">Valor</th><th>Data</th><th>Prazo</th><th>Situação</th><th></th></tr></thead><tbody>
        ${as.map((a) => `<tr><td>${esc(a.nome)}</td><td class="pequeno">${esc(a.componente)}${a.tipo !== "regular" ? ` · ${esc(a.tipo.replace("_", " "))}` : ""}</td><td class="num">${fmtNota(a.nota_maxima)}</td><td>${fmtData(a.data)}</td><td>${fmtData(a.prazo)}</td>
          <td>${a.status === "liberada" ? etq("verde", "liberada") : etq("cinza", a.status)}</td>
          <td>${aberto ? `<details class="editar-aval"><summary class="btn pequeno fantasma">Editar</summary>
            <form data-form="avaliacao-editar" data-id="${a.id}" class="form-linha"><div class="campo"><label>Nome</label><input type="text" name="nome" value="${esc(a.nome)}" maxlength="60" required></div>
              <div class="campo"><label>Valor</label><input type="number" name="nota_maxima" step="0.5" min="0.5" max="10" value="${Number(a.nota_maxima)}"></div>
              <div class="campo"><label>Data</label><input type="date" name="data" value="${a.data || ""}" min="${p.inicio}" max="${p.fim}"></div>
              <div class="campo"><label>Prazo</label><input type="date" name="prazo" value="${a.prazo || ""}"></div>
              <div class="campo"><span class="rotulo-campo">&nbsp;</span><button class="btn pequeno" type="submit">Salvar</button></div></form></details>
            <div class="linha"><button type="button" class="btn pequeno fantasma" data-acao="avaliacao-status" data-id="${a.id}" data-status="${a.status === "liberada" ? "bloqueada" : "liberada"}">${a.status === "liberada" ? "Bloquear" : "Liberar"}</button>
            <button type="button" class="btn pequeno fantasma" data-acao="avaliacao-excluir" data-id="${a.id}">Excluir</button></div>` : ""}</td></tr>`).join("")}</tbody></table>` : '<p class="muted pequeno">Nenhuma avaliação ainda.</p>'}</div>`;
      }).join("")}</section>`).join("") || '<p class="muted">Nenhuma turma no seu escopo.</p>'}`,
      "avaliacoes"
    );
  }
  function aplicarCategoriaAval(cat) {
    const f = document.querySelector('form[data-form="avaliacao-criar"]');
    if (!f || !CATEGORIAS_AVAL[cat]) return;
    const c = CATEGORIAS_AVAL[cat];
    f.querySelector("#av-cat").value = cat;
    const marcados = [...f.querySelectorAll('input[name="td"]:checked')].map((x) => x.value);
    f.querySelector("#av-nome").value = cat === "segunda" ? "2ª chamada" : proximoNome(c.base, E.aval.avals, marcados);
    f.querySelector(".campo-substitui").hidden = cat !== "segunda";
    if (cat !== "segunda") f.querySelector("#av-max").value = "10";
    f.querySelector("#av-nome").focus();
    f.querySelector("#av-nome").select();
  }
  async function telaPeriodos() {
    invalidar("base");
    const b = await base();
    return shell(
      `${cabecalho("Períodos letivos", "Encerramento pela coordenação ou direção; homologação e reabertura somente pela direção")}
    <section class="cartao"><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Período</th><th>Início</th><th>Fim</th><th>Prazo de lançamento</th><th>Situação</th><th>Ações</th></tr></thead><tbody>
    ${b.periodos.map((p) => `<tr><td><strong>${esc(p.nome)}</strong> ${p.ano}</td><td>${fmtData(p.inicio)}</td><td>${fmtData(p.fim)}</td><td>${fmtData(p.prazo)}</td>
      <td>${p.status === "aberto" ? etq("verde", "aberto") : p.status === "encerrado" ? etq("amarela", "encerrado") : etq("azul", "homologado")}</td>
      <td><div class="linha">${p.status === "aberto" ? `<button type="button" class="btn pequeno secundario" data-acao="periodo" data-id="${p.id}" data-op="encerrar">Encerrar</button><a class="btn pequeno fantasma" href="#/periodo/${p.id}">Editar datas</a>` : ""}
        ${p.status === "encerrado" && tem("diretor") ? `<button type="button" class="btn pequeno" data-acao="periodo" data-id="${p.id}" data-op="homologar">Homologar</button><button type="button" class="btn pequeno fantasma" data-acao="periodo" data-id="${p.id}" data-op="reabrir">Reabrir</button>` : ""}</div></td></tr>`).join("")}
    </tbody></table></div><p class="pequeno muted">Ao encerrar, as médias finais são gravadas com a versão da regra vigente. Depois do encerramento, correções só por retificação aprovada; após a homologação, somente a direção aprova retificações.</p></section>
    <section class="cartao"><h2>Novo período</h2><form data-form="periodo-criar"><div id="msg-periodo"></div><div class="form-linha">
      <div class="campo"><label for="pe-nome">Nome</label><input id="pe-nome" name="nome" required maxlength="40" placeholder="ex.: 4º Bimestre"></div>
      <div class="campo"><label for="pe-ano">Ano</label><input id="pe-ano" name="ano" type="number" min="2024" max="2100" value="${(b.periodos.at(-1) || {}).ano || hoje().slice(0, 4)}" required></div>
      <div class="campo"><label for="pe-ordem">Ordem</label><input id="pe-ordem" name="ordem" type="number" min="1" max="12" required></div>
      <div class="campo"><label for="pe-ini">Início</label><input id="pe-ini" name="inicio" type="date" required></div>
      <div class="campo"><label for="pe-fim">Fim</label><input id="pe-fim" name="fim" type="date" required></div>
      <div class="campo"><label for="pe-prazo">Prazo</label><input id="pe-prazo" name="prazo" type="date"></div></div>
      <button class="btn secundario" type="submit">Criar período</button></form></section>
    <section class="cartao"><h2>Calendário (dias sem aula)</h2>
      <table class="tabela"><tbody>${b.calendario.map((c) => `<tr><td>${fmtData(c.data)}</td><td>${esc(c.tipo)}</td><td>${esc(c.descricao)}</td><td><button type="button" class="btn pequeno fantasma" data-acao="calendario-remover" data-data="${c.data}" data-tipo="${esc(c.tipo)}">Remover</button></td></tr>`).join("") || '<tr><td class="muted">Nenhuma data cadastrada.</td></tr>'}</tbody></table>
      <form data-form="calendario" class="form-linha mt-1"><div class="campo"><label for="ca-data">Data</label><input id="ca-data" name="data" type="date" required></div>
      <div class="campo"><label for="ca-tipo">Tipo</label><select id="ca-tipo" name="tipo">${opcoes([["feriado", "Feriado"], ["recesso", "Recesso"], ["suspensao", "Suspensão de aulas"], ["evento", "Evento (com aula)"]])}</select></div>
      <div class="campo"><label for="ca-desc">Descrição</label><input id="ca-desc" name="descricao" required maxlength="120"></div><div class="campo"><span class="rotulo-campo">&nbsp;</span><button class="btn secundario" type="submit">Adicionar</button></div></form><div id="msg-cal"></div></section>`,
      "periodos"
    );
  }
  async function telaPeriodoEditar(id) {
    const b = await base();
    const p = porId(b.periodos, id);
    if (!p) throw new ErroUsuario("Período não encontrado.", "NAO_ENCONTRADO");
    return shell(
      `<div class="trilha"><a href="#/periodos">← Períodos</a></div>${cabecalho(`Editar ${p.nome} ${p.ano}`, "")}
    <section class="cartao"><form data-form="periodo-editar" data-id="${p.id}"><div id="msg-periodo"></div><div class="form-linha">
      <div class="campo"><label for="pe-nome">Nome</label><input id="pe-nome" name="nome" value="${esc(p.nome)}" required maxlength="40"></div>
      <div class="campo"><label for="pe-ini">Início</label><input id="pe-ini" name="inicio" type="date" value="${p.inicio}" required></div>
      <div class="campo"><label for="pe-fim">Fim</label><input id="pe-fim" name="fim" type="date" value="${p.fim}" required></div>
      <div class="campo"><label for="pe-prazo">Prazo de lançamento</label><input id="pe-prazo" name="prazo" type="date" value="${p.prazo || ""}"></div></div>
      <button class="btn" type="submit">Salvar</button></form></section>`,
      "periodos"
    );
  }
  async function telaRetificacoes() {
    const [lista, todosTds] = await Promise.all([rpc("retificacoes_lista"), tds()]);
    const pessoas = gestor() ? new Map((await q(sb.from("perfis").select("id, nome"))).map((p) => [p.id, p.nome])) : /* @__PURE__ */ new Map([[S.ctx.usuario_id, S.ctx.nome]]);
    const nota = (x) => !x ? "sem lançamento" : x.situacao === "lancada" ? fmtNota(x.valor) : { falta: "falta", dispensado: "dispensado(a)", remover: "apagar a nota" }[x.situacao] || x.situacao;
    const freq = (x) => !x ? "sem registro" : `${ROTULO_FREQ[x.status] || x.status}${x.justificativa ? ` (${x.justificativa})` : ""}`;
    const valor = (r, x) => r.tipo === "nota" ? nota(x) : freq(x);
    const mudou = (r) => r.status === "pendente" && valor(r, r.anterior) !== valor(r, r.atual);
    const oque = (r) => r.tipo === "nota" ? `Nota de ${r.avaliacao || "avaliação não encontrada"}` : r.aula ? `Frequência de ${fmtData(r.aula.data)}, ${fmtHora(r.aula.hora)}` : "Frequência: aula não encontrada";
    const caso = (r) => `<strong>${esc(r.estudante || "Estudante não encontrado(a)")}</strong><br>${esc(oque(r))}<br><span class="pequeno muted">${esc(r.periodo ? `${r.periodo.nome} de ${r.periodo.ano}${r.periodo.status === "aberto" ? "" : ` (${r.periodo.status})`}` : "")}</span>`;
    const troca = (r) => `${esc(valor(r, r.anterior))} → <strong>${esc(valor(r, r.dados))}</strong>${mudou(r) ? `<br>${etq("vermelha", "mudou depois do pedido")}<br><span class="pequeno">Agora está: ${esc(valor(r, r.atual))}. Rejeite e peça um novo pedido.</span>` : ""}`;
    const podeDecidir = (r) => r.status === "pendente" && gestor() && r.solicitado_por !== S.ctx.usuario_id;
    return shell(
      `${cabecalho("Retificações", "Correções de registros de períodos encerrados — exigem justificativa e decisão da coordenação/direção")}
    <section class="cartao"><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Solicitada em</th><th>Estudante e lançamento</th><th>Turma · Disciplina</th><th>De → para</th><th>Motivo</th><th>Solicitante</th><th>Situação</th><th></th></tr></thead><tbody>
    ${lista.map((r) => `<tr><td>${fmtDataHora(r.solicitado_em)}</td><td>${caso(r)}</td><td>${esc(rotuloTd(porId(todosTds, r.td_id)))}</td><td>${troca(r)}</td><td class="pequeno">${esc(r.justificativa)}</td><td>${esc(pessoas.get(r.solicitado_por) || "—")}</td>
      <td>${r.status === "pendente" ? etq("amarela", "pendente") : r.status === "aplicada" ? etq("verde", "aplicada") : etq("vermelha", "rejeitada")}${r.parecer ? `<br><span class="pequeno muted">${esc(r.parecer)}</span>` : ""}</td>
      <td>${podeDecidir(r) ? `<form data-form="retificacao-decidir" data-id="${r.id}" class="pilha"><input name="parecer" placeholder="Parecer (obrigatório)" required minlength="5" maxlength="500" aria-label="Parecer">
        <div class="linha"><button class="btn pequeno" type="submit" name="decisao" value="1" ${mudou(r) ? "disabled" : ""}>Aprovar e aplicar</button><button class="btn pequeno perigo" type="submit" name="decisao" value="0">Rejeitar</button></div></form>` : ""}</td></tr>`).join("") || '<tr><td colspan="8" class="muted">Nenhuma retificação.</td></tr>'}
    </tbody></table></div></section>`,
      "retificacoes"
    );
  }
  async function telaRegras() {
    const b = await base();
    const regras = await q(sb.from("regras_avaliacao").select("*").order("versao", { ascending: false }));
    const atual = regras.find((r) => r.status === "aprovada" && !r.vigencia_fim) || regras.find((r) => r.status === "aprovada");
    const d = atual?.definicao || {};
    const comp = (c) => (d.componentes || []).find((x) => x.codigo === c) || {};
    return shell(
      `${cabecalho("Regras de avaliação", "Versionadas: cada média gravada guarda a versão da regra usada; nova versão vale a partir da data de vigência")}
    <section class="cartao"><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Versão</th><th>Nome</th><th>Segmento</th><th>Fórmula</th><th>Vigência</th><th>Situação</th><th></th></tr></thead><tbody>
    ${regras.map((r) => `<tr><td class="num">${r.versao}</td><td>${esc(r.nome)}</td><td>${esc(r.segmento ? SEGMENTOS[r.segmento] || r.segmento : "Todos")}</td><td class="pequeno">${esc(descreverRegra(r.definicao))}</td>
      <td>${fmtData(r.vigencia_inicio)}${r.vigencia_fim ? ` a ${fmtData(r.vigencia_fim)}` : ""}</td><td>${r.status === "aprovada" ? etq("verde", "aprovada") : etq("amarela", r.status)}</td>
      <td>${r.status === "rascunho" && tem("diretor") ? `<button type="button" class="btn pequeno" data-acao="regra-aprovar" data-id="${r.id}">Aprovar</button>` : ""}</td></tr>
      ${(r.definicao.pendencias_institucionais || []).length && r === atual ? `<tr><td></td><td colspan="6"><details><summary class="pequeno">Pendências institucionais registradas</summary><ul class="pequeno">${r.definicao.pendencias_institucionais.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details></td></tr>` : ""}`).join("")}
    </tbody></table></div></section>
    <section class="cartao"><h2>Propor nova versão</h2><form data-form="regra-propor"><div id="msg-regra"></div><div class="form-linha">
      <div class="campo"><label for="rg-nome">Nome</label><input id="rg-nome" name="nome" required maxlength="80" value="Regra de avaliação"></div>
      <div class="campo"><label for="rg-seg">Segmento</label><select id="rg-seg" name="segmento"><option value="">Todos</option>${opcoes(segmentosDoEscopo(b).map((s) => [s.codigo, s.nome]))}</select></div>
      <div class="campo"><label for="rg-vig">Vigência a partir de</label><input id="rg-vig" name="vigencia_inicio" type="date" required aria-describedby="rg-vig-ajuda"><span id="rg-vig-ajuda" class="pequeno muted">Use o primeiro dia de um período ainda aberto.</span></div></div>
      <div class="form-linha">
      <div class="campo"><label for="rg-pt">Peso do Teste</label><input id="rg-pt" name="peso_teste" type="number" step="0.5" min="0.5" max="10" value="${comp("TESTE").peso ?? 1}"></div>
      <div class="campo"><label for="rg-pa">Peso da Avaliação</label><input id="rg-pa" name="peso_avaliacao" type="number" step="0.5" min="0.5" max="10" value="${comp("AVALIACAO").peso ?? 1}"></div>
      <div class="campo"><label for="rg-ct">Vários Testes</label><select id="rg-ct" name="composicao_teste">${opcoes([["media_aritmetica", "Média dos testes (cada um vale 10)"], ["soma_pontos", "Soma dos pontos (cada teste com seu valor)"], ["unica", "Apenas um Teste"]], comp("TESTE").composicao)}</select></div>
      <div class="campo"><label for="rg-arr">Arredondamento</label><select id="rg-arr" name="arredondamento">${opcoes([["meio_para_cima:2", "2 casas (meio para cima)"], ["meio_para_cima:1", "1 casa (meio para cima)"], ["truncar:1", "1 casa (truncar)"], ["multiplo:0.5", "múltiplo de 0,5"]], d.arredondamento ? d.arredondamento.modo === "multiplo_meio_para_cima" ? `multiplo:${d.arredondamento.multiplo}` : `${d.arredondamento.modo}:${d.arredondamento.casas}` : "meio_para_cima:2")}</select></div>
      <div class="campo"><label for="rg-rec">Recuperação</label><select id="rg-rec" name="recuperacao">${opcoes([["nenhuma", "Não altera a média"], ["substitui_se_maior", "Substitui a média se maior"]], d.recuperacao?.modo)}</select></div>
      <div class="campo"><label for="rg-ref">Média de referência (alerta)</label><input id="rg-ref" name="media_referencia" type="number" step="0.5" min="0" max="10" value="${d.media_referencia ?? 6}"></div></div>
      <div class="campo"><label for="rg-just">Justificativa institucional (obrigatória)</label><textarea id="rg-just" name="justificativa" minlength="15" maxlength="2000" required></textarea></div>
      <button class="btn secundario" type="submit">Enviar como rascunho</button>${tem("diretor") ? "" : ' <span class="pequeno muted">A aprovação é feita pela direção.</span>'}</form></section>`,
      "regras"
    );
  }
  // ---- Estudantes por planilha: qualquer formato entra, a tela mostra o que entendeu e grava com um clique
  let imp = null; // { ano, abas, arquivo, mapa, escolhas, alunos, turmas, segs, rs, colunas, ... , resultado, cartoes }
  async function telaEstudantes() {
    if (!imp) {
      const b = await base();
      imp = { ano: Number((periodoAtual(b) || {}).ano || hoje().slice(0, 4)) };
    }
    return shell(
      `${imp.cartoes ? cartoesFamilia(imp.cartoes) : ""}<div id="importador">${htmlImportador()}</div>`,
      "estudantes"
    );
  }
  const redesenharImp = async (foco) => {
    if (!document.getElementById("importador")) return;
    const abertos = new Set([...document.querySelectorAll("#importador details[open][data-d]")].map((d) => d.dataset.d));
    app.innerHTML = await telaEstudantes();
    document.querySelectorAll("#importador details[data-d]").forEach((d) => { if (abertos.has(d.dataset.d)) d.open = true; });
    if (foco) document.querySelector(foco)?.scrollIntoView({ block: "start" });
  };
  function htmlImportador() {
    if (imp.resultado) return htmlImpResultado();
    if (imp.abas) return htmlImpConferencia();
    return `${cabecalho("Estudantes", "Traga a planilha da secretaria do jeito que ela está")}
    <section class="cartao"><div id="msg-importar"></div>
      <div class="solta-planilha" data-solta-planilha><p class="titulo-solta">Arraste a planilha para cá</p>
        <label class="btn grande" for="im-arq">Escolher planilha</label><input id="im-arq" class="sr-only" type="file" data-planilha-alunos accept=".xlsx,.xlsm,.csv,.txt,.tsv,.xls,.htm,.html">
        <p class="pequeno muted">Excel (.xlsx), Google Planilhas (baixe como .xlsx) ou CSV</p></div>
      <div class="campo mt-2"><label for="im-cola">Ou copie a tabela e cole aqui</label><textarea id="im-cola" rows="2" data-cola-alunos placeholder="Clique aqui e aperte Ctrl+V"></textarea></div>
      <div class="linha"><label class="linha"><span class="rotulo-campo">Ano letivo</span><input type="number" data-imp-ano min="2024" max="2100" value="${imp.ano}"></label></div>
    </section>
    <section class="cartao mt-2"><h2>O que precisa ter na planilha</h2>
      <p>Só o <strong>nome</strong> e a <strong>turma</strong>. A turma pode estar em uma coluna, no título ou no nome da aba.</p>
      <p>Se também houver, o sistema aproveita: matrícula, número da chamada, data de nascimento, nome e telefone do responsável.</p>
      <p class="pequeno muted">O arquivo é lido no seu computador. CPF, endereço e outras colunas não são enviados. Nada é gravado antes de você conferir.</p></section>
    <p class="pequeno muted">Para consultar estudantes já cadastrados, abra a turma em “Turmas e diários”.</p>`;
  }
  async function abrirPlanilhaAlunos(abas, arquivo) {
    if (!abas.some((a) => a.linhas.some((l) => l.some(Boolean)))) throw new ErroUsuario("A planilha está vazia.");
    imp = { ano: imp.ano, abas, arquivo, mapa: {}, escolhas: {}, trocar: false };
    await carregarImp();
    if (!imp.rs.length && !imp.usadas.nome && imp.colunas.length < 1) {
      imp = { ano: imp.ano };
      throw new ErroUsuario("Não encontrei nomes de estudantes nesta planilha. Confira se é o arquivo certo.");
    }
    await redesenharImp();
    window.scrollTo(0, 0);
  }
  async function carregarImp() {
    const b = await base();
    const [turmas, alunos, mats] = await Promise.all([
      q(sb.from("turmas").select("id, codigo, serie, segmento, turno").eq("ano", imp.ano).order("codigo")),
      todas(() => sb.from("alunos").select("id, nome, matricula, nascimento")),
      todas(() => sb.from("matriculas").select("id, aluno_id, turma_id, numero, inicio").eq("status", "ativa"))
    ]);
    imp.segs = segmentosDoEscopo(b);
    const meus = new Set(imp.segs.map((s) => s.codigo)), doAno = new Map(turmas.map((t) => [t.id, t]));
    imp.turmas = turmas.filter((t) => meus.has(t.segmento));
    const ativa = new Map(mats.filter((m) => doAno.has(m.turma_id)).map((m) => [m.aluno_id, m]));
    imp.alunos = alunos.map((a) => ({ ...a, turma_id: ativa.get(a.id)?.turma_id || null, numero: ativa.get(a.id)?.numero ?? null, mat: ativa.get(a.id) || null }));
    imp.nomesTurmas = new Map(turmas.map((t) => [t.id, t.codigo]));
    calcularImp();
  }
  function calcularImp() {
    const r = Planilha.interpretar(imp.abas, { turmas: imp.turmas, mapa: imp.mapa, turmaPadrao: "" }), escolha = new Map();
    imp.grupos = r.turmas.map((t) => {
      let e = imp.escolhas[t.chave];
      if (!e) {
        const a = t.texto ? Planilha.acharTurma(t.texto, imp.turmas) : null, nova = Planilha.sugerirTurma(t.texto, t.serie, t.turno);
        // turma que ainda não existe, com código da escola reconhecido (ex.: 2101): já deixa pronta para criar
        const pronta = !a && /^[A-Za-z0-9-]{1,12}$/.test(nova.codigo) && nova.serie && imp.segs.some((s) => s.codigo === nova.segmento);
        e = a ? { id: a.id, certa: a.certa } : { id: pronta ? "nova" : "", nova: { ...nova, segmento: nova.segmento || imp.segs[0]?.codigo || "" } };
        e.nova ||= { ...nova, segmento: nova.segmento || imp.segs[0]?.codigo || "" };
        imp.escolhas[t.chave] = e;
      }
      if (e.id === "nova") { if (/^[A-Za-z0-9-]{1,12}$/.test(e.nova.codigo) && e.nova.serie) escolha.set(t.chave, imp.turmas.find((x) => x.codigo === e.nova.codigo) || { id: "", codigo: e.nova.codigo }); }
      else if (e.id && porId(imp.turmas, e.id)) escolha.set(t.chave, porId(imp.turmas, e.id));
      return { ...t, e };
    });
    imp.usadas = r.usadas;
    imp.colunas = r.colunas;
    imp.ignoradas = r.ignoradas;
    imp.rs = Planilha.cruzar(r.registros, { escolha, alunos: imp.alunos, ano: imp.ano, hoje: hoje() });
  }
  const contaImp = (e) => imp.rs.filter((r) => r.estado === e);
  const aGravar = () => imp.rs.filter((r) => r.estado === "novo" || r.estado === "muda" || r.estado === "troca" && imp.trocar);
  function htmlImpConferencia() {
    const { rs, grupos, usadas, colunas } = imp, validos = rs.filter((r) => r.estado !== "fora"), gravar = aGravar(), fora = contaImp("fora"), troca = contaImp("troca"), iguais = contaImp("igual");
    const novasTurmas = grupos.filter((g) => g.e.id === "nova"), abrir = grupos.filter((g) => !g.e.id || g.e.id === "nova" || g.e.certa === false);
    const geradas = validos.filter((r) => r.gerada).length, semNasc = validos.filter((r) => r.semNascimento).length, avisos = validos.filter((r) => r.avisos.length);
    const pre = (g, campo) => esc(g.e.nova[campo] || "");
    const escolhaTurma = (g) => `<div class="turma-planilha ${g.e.id ? "" : "falta"}"><div><strong>${g.texto ? `“${esc(g.texto)}”` : "Sem turma na planilha"}</strong><br><span class="pequeno muted">${plural(g.n, "estudante", "estudantes")}</span></div>
      <label><span class="rotulo-campo">Turma no sistema</span><select data-imp-turma="${esc(g.chave)}">${opcoes([["", "Escolha…"], ...imp.turmas.map((t) => [t.id, `${t.codigo} · ${t.serie}`]), ["nova", "Criar turma nova"]], g.e.id)}</select></label>
      ${g.e.id === "nova" ? `<label><span class="rotulo-campo">Código</span><input data-imp-nova="${esc(g.chave)}" data-c="codigo" value="${pre(g, "codigo")}" maxlength="12" size="7"></label>
        <label><span class="rotulo-campo">Série/ano</span><input data-imp-nova="${esc(g.chave)}" data-c="serie" value="${pre(g, "serie")}" maxlength="40" size="9"></label>
        <label><span class="rotulo-campo">Segmento</span><select data-imp-nova="${esc(g.chave)}" data-c="segmento">${opcoes(imp.segs.map((s) => [s.codigo, s.nome]), g.e.nova.segmento)}</select></label>
        <label><span class="rotulo-campo">Turno</span><select data-imp-nova="${esc(g.chave)}" data-c="turno">${opcoes(Object.entries(TURNOS), g.e.nova.turno)}</select></label>` : ""}</div>`;
    const porTurma = agrupar(validos, (r) => r.turma.codigo), rotEstado = { novo: etq("verde", "novo"), muda: etq("azul", "atualiza"), igual: etq("cinza", "já está igual"), troca: etq("amarela", "outra turma") };
    const faltaNome = !usadas.nome, camposMapa = ["nome", "turma", "matricula", "numero", "nascimento", "responsavel", "contato"];
    return `${cabecalho("Confira os estudantes", esc(imp.arquivo || "tabela colada"), '<button type="button" class="btn fantasma" data-acao="imp-recomecar">Trocar planilha</button>')}
    <section class="cartao resumo-imp"><p class="grande-imp"><strong>${plural(validos.length, "estudante", "estudantes")}</strong> em <strong>${plural(porTurma.size, "turma", "turmas")}</strong></p>
      <p>${[contaImp("novo").length && plural(contaImp("novo").length, "novo", "novos"), contaImp("muda").length && `${contaImp("muda").length} com dados a atualizar`, iguais.length && `${iguais.length} já ${iguais.length === 1 ? "está igual" : "estão iguais"} no sistema`, troca.length && `${troca.length} em outra turma`, fora.length && `<strong>${fora.length} ${fora.length === 1 ? "fica" : "ficam"} de fora</strong>`].filter(Boolean).join(" · ") || "Nenhum estudante pronto para gravar."}</p>
      <div id="msg-importar"></div>
      <div class="linha"><button type="button" class="btn grande" data-acao="imp-gravar" ${gravar.length ? "" : "disabled"}>${gravar.length ? `Gravar ${plural(gravar.length, "estudante", "estudantes")}${novasTurmas.length ? ` e criar ${plural(novasTurmas.length, "turma", "turmas")}` : ""}` : "Nada para gravar"}</button> <span id="status-imp" class="status-salvamento" role="status"></span></div></section>
    ${abrir.length ? `<section class="cartao mt-2"><h2>Turmas para conferir</h2><p class="pequeno">Estas turmas não têm o mesmo nome no sistema ou ainda não existem.</p>${abrir.map(escolhaTurma).join("")}</section>` : ""}
    ${troca.length ? `<section class="cartao mt-2"><h2>${plural(troca.length, "estudante mudou", "estudantes mudaram")} de turma</h2><ul class="pequeno">${troca.slice(0, 60).map((r) => `<li>${esc(r.nome)}: ${esc(imp.nomesTurmas.get(r.turmaAntiga) || "")} → <strong>${esc(r.turma.codigo)}</strong></li>`).join("")}</ul>
      <label class="checks"><input type="checkbox" data-imp-trocar ${imp.trocar ? "checked" : ""}> Fazer ${troca.length === 1 ? "esta troca" : "estas trocas"} de turma hoje. O histórico da turma antiga fica guardado.</label></section>` : ""}
    ${fora.length ? `<section class="cartao mt-2"><h2>Ficam de fora</h2><p class="pequeno">Os outros podem ser gravados agora. Corrija estes na planilha e envie de novo: ninguém é duplicado.</p><ul class="pequeno">${fora.slice(0, 200).map((r) => `<li><strong>${esc(r.nome)}</strong> (${esc(r.onde)}): ${esc(r.motivo)}</li>`).join("")}</ul></section>` : ""}
    ${geradas || semNasc || avisos.length || imp.ignoradas.length ? `<section class="cartao mt-2"><h2>Bom saber</h2><ul>${geradas ? `<li>${geradas === validos.length ? "A planilha não tem matrícula" : `${geradas} sem matrícula`}: o sistema cria um número para cada estudante.</li>` : ""}
      ${semNasc ? `<li>${semNasc === validos.length ? "A planilha não tem" : `${semNasc} sem`} data de nascimento. Dá para gravar, mas o acesso do responsável só é criado depois que a data for informada (LGPD).</li>` : ""}</ul>
      ${imp.ignoradas.length ? `<details data-d="ignoradas"><summary>${plural(imp.ignoradas.length, "linha sem nome de estudante foi ignorada", "linhas sem nome de estudante foram ignoradas")}</summary><ul class="pequeno">${imp.ignoradas.slice(0, 100).map((x) => `<li>${esc(x.onde)}: ${esc(x.texto)}</li>`).join("")}</ul></details>` : ""}
      ${avisos.length ? `<details data-d="avisos"><summary>${plural(avisos.length, "linha para olhar", "linhas para olhar")}</summary><ul class="pequeno">${avisos.slice(0, 200).map((r) => `<li><strong>${esc(r.nome)}</strong> (${esc(r.onde)}): ${esc(r.avisos.join("; "))}</li>`).join("")}</ul></details>` : ""}</section>` : ""}
    <section class="cartao mt-2"><h2>Como a planilha foi entendida</h2>
      <details data-d="colunas" ${faltaNome ? "open" : ""}><summary>Colunas: ${camposMapa.filter((c) => usadas[c]).map((c) => esc(Planilha.CAMPOS[c].toLowerCase())).join(", ") || "nenhuma reconhecida"}</summary>
      <p class="pequeno mt-1">Alguma coluna está trocada? Escolha a certa.</p><div class="form-linha">${camposMapa.map((c) => `<div class="campo"><label for="ic-${c}">${esc(Planilha.CAMPOS[c])}</label><select id="ic-${c}" data-imp-coluna="${c}"><option value="">não tem</option>${colunas.map((k) => `<option value="${esc(k.rotulo)}" ${usadas[c] === k.rotulo ? "selected" : ""}>${esc(k.rotulo)}${k.exemplos[0] && !/cpf|\brg\b|ender/i.test(k.rotulo) ? ` (ex.: ${esc(k.exemplos[0].slice(0, 24))})` : ""}</option>`).join("")}</select></div>`).join("")}</div></details>
      ${[...porTurma].sort((a, b) => a[0].localeCompare(b[0])).map(([cod, l]) => `<details data-d="t-${esc(cod)}"><summary><strong>Turma ${esc(cod)}</strong>: ${plural(l.length, "estudante", "estudantes")}</summary><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Nº</th><th>Estudante</th><th>Matrícula</th><th>Nascimento</th><th>Responsável</th><th></th></tr></thead><tbody>
        ${l.map((r) => `<tr><td class="num">${esc(r.linha.numero)}</td><td class="nome">${esc(r.nome)}</td><td>${esc(r.matricula)}${r.gerada ? ' <span class="muted pequeno">(criada)</span>' : ""}</td><td>${r.nascimento ? fmtData(r.nascimento) : ""}</td><td>${esc(r.responsavel)}</td><td>${rotEstado[r.estado]}</td></tr>`).join("")}</tbody></table></div></details>`).join("")}</section>`;
  }
  async function gravarImp() {
    const st = document.getElementById("status-imp"), diz = (t) => { st.className = "status-salvamento pendente"; st.textContent = t; };
    const lista = aGravar(), trocas = lista.filter((r) => r.estado === "troca");
    if (trocas.length && !confirmar(`Mudar ${plural(trocas.length, "estudante", "estudantes")} de turma a partir de hoje?`)) return;
    const usadasAgora = new Set(lista.map((r) => r.turma.codigo)), novas = new Map(imp.grupos.filter((g) => g.e.id === "nova" && usadasAgora.has(g.e.nova.codigo) && !imp.turmas.some((t) => t.codigo === g.e.nova.codigo)).map((g) => [g.e.nova.codigo, g.e.nova]));
    if (novas.size) {
      diz("Criando as turmas…");
      await q(sb.from("turmas").insert([...novas.values()].map((n) => ({ codigo: n.codigo, serie: n.serie, segmento: n.segmento, turno: n.turno, ano: imp.ano }))));
      invalidar("tds");
    }
    // em blocos pequenos: o servidor corta operações longas. O banco confere linha a linha e recusa só as que têm problema.
    const envia = (l) => rpc("importar_alunos", { p_linhas: l.map((r) => r.linha), p_ano: imp.ano, p_simular: false });
    const comuns = lista.filter((r) => r.estado !== "troca"), erros = [], soma = { criados: 0, atualizados: 0, trocados: 0 };
    for (let i = 0; i < comuns.length; i += 50) {
      diz(`Gravando ${Math.min(i + 50, comuns.length)} de ${comuns.length}… não feche a página.`);
      const r = await envia(comuns.slice(i, i + 50));
      soma.criados += r.criados;
      soma.atualizados += r.atualizados;
      erros.push(...r.erros);
    }
    if (trocas.length) diz("Fazendo as trocas de turma…");
    for (const r of trocas) {
      const m = r.aluno.mat, h = hoje();
      try {
        const fim = somarDias(h, -1) > m.inicio ? somarDias(h, -1) : m.inicio;
        await q(sb.from("matriculas").update({ status: "transferida", fim }).eq("id", m.id));
        const volta = () => q(sb.from("matriculas").update({ status: "ativa", fim: null }).eq("id", m.id)); // não deu: fica na turma de antes
        const x = await envia([{ ...r, linha: { ...r.linha, inicio: h > m.inicio ? h : m.inicio } }]).catch(async (e) => {
          await volta();
          throw e;
        });
        if (x.erros.length) {
          await volta();
          erros.push(...x.erros);
        } else soma.trocados++;
      } catch (e) {
        erros.push({ linha: r.i, erro: traduzirErro(e).message });
      }
    }
    const falhou = new Set(erros.map((e) => Number(e.linha))), nomes = new Map(imp.rs.map((r) => [r.i, r]));
    const presentes = imp.rs.filter((r) => (r.estado === "igual" || lista.includes(r)) && !falhou.has(r.i));
    imp.resultado = { ...soma, turmas: novas.size, erros: erros.map((e) => ({ nome: nomes.get(Number(e.linha))?.nome || "", onde: nomes.get(Number(e.linha))?.onde || "", erro: e.erro })), presentes };
    invalidar("tds");
    await prepararFamilias();
    await redesenharImp();
    window.scrollTo(0, 0);
  }
  // acessos dos responsáveis a partir da mesma planilha
  async function prepararFamilias() {
    const turmas = await q(sb.from("turmas").select("id, codigo").eq("ano", imp.ano)), idDe = new Map(turmas.map((t) => [t.codigo, t.id])), porTurma = agrupar(imp.resultado.presentes, (r) => r.turma.codigo), pendentes = [], fora = [];
    await Promise.all([...porTurma].map(async ([cod, l]) => {
      const situacao = new Map((await rpc("familia_acessos_turma", { p_turma: idDe.get(cod) })).map((x) => [x.aluno.matricula, x]));
      for (const r of l) {
        const x = situacao.get(r.matricula);
        if (!x || x.responsaveis.length) continue;
        if (x.aluno.maior !== false) fora.push({ aluno: r.nome, motivo: x.aluno.maior === null ? "sem data de nascimento" : "18 anos ou mais: precisa da autorização do estudante, em “Acessos das famílias”" });
        else pendentes.push({ i: r.i, id: x.aluno.id, nome: r.nome, turma: cod, responsavel: r.responsavel, parentesco: r.parentesco, contato: r.contato });
      }
    }));
    imp.familias = { pendentes: ordenarPor(pendentes, (p) => `${p.turma} ${p.nome}`), fora, mesmas: imp.familias?.mesmas || {}, falhas: [] };
  }
  function gruposFamilia() {
    const { grupos, duvidas } = Planilha.agruparResponsaveis(imp.familias.pendentes);
    for (const d of duvidas) if (imp.familias.mesmas[d[0].nomeNorm]) {
      for (const x of d.slice(1)) { d[0].itens.push(...x.itens); grupos.splice(grupos.indexOf(x), 1); }
    }
    return { grupos, duvidas };
  }
  function htmlImpResultado() {
    const r = imp.resultado, f = imp.familias, { grupos, duvidas } = gruposFamilia(), turmas = [...new Set(f.pendentes.map((p) => p.turma))];
    const feito = [r.turmas && plural(r.turmas, "turma criada", "turmas criadas"), r.criados && plural(r.criados, "estudante novo", "estudantes novos"), r.atualizados && plural(r.atualizados, "atualizado", "atualizados"), r.trocados && plural(r.trocados, "mudou de turma", "mudaram de turma")].filter(Boolean).join(", ");
    return `${cabecalho("Estudantes gravados", "", '<button type="button" class="btn secundario" data-acao="imp-recomecar">Enviar outra planilha</button>')}
    ${aviso(feito ? "sucesso" : "alerta", feito ? `Pronto: ${feito}.` : "Nenhum estudante novo foi gravado.")}<div id="msg-importar"></div>
    ${r.erros.length ? `<section class="cartao"><h2>${plural(r.erros.length, "não foi gravado", "não foram gravados")}</h2><ul class="pequeno">${r.erros.map((e) => `<li><strong>${esc(e.nome)}</strong> (${esc(e.onde)}): ${esc(e.erro)}</li>`).join("")}</ul></section>` : ""}
    <section class="cartao mt-2" id="acessos-imp"><h2>Próximo passo: acesso das famílias</h2>
      ${f.falhas.length ? aviso("erro", `Não foi possível criar: ${f.falhas.map((x) => `${esc(x.nome)} (${esc(x.erro)})`).join("; ")}`) : ""}
      ${f.pendentes.length ? `<p>O sistema cria o usuário e a senha de cada responsável e monta os cartões para imprimir. Faça uma turma por vez, com a impressora pronta: <strong>as senhas aparecem uma única vez</strong>.</p>
      ${duvidas.length ? `<div class="mt-1"><strong>São irmãos?</strong><p class="pequeno">O nome do responsável é o mesmo. Marque só se tiver certeza de que é a mesma pessoa: ela verá os dados de todos com um só acesso.</p>${duvidas.map((d) => `<label class="checks"><input type="checkbox" data-imp-irmaos="${esc(d[0].nomeNorm)}" ${f.mesmas[d[0].nomeNorm] ? "checked" : ""}> <strong>${esc(d[0].nome)}</strong>: ${esc([...new Set(f.pendentes.filter((p) => Planilha.norm(p.responsavel) === d[0].nomeNorm).map((p) => `${p.nome} (${p.turma})`))].join(", "))}</label>`).join("")}</div>` : ""}
      <div class="linha mt-1">${turmas.map((t) => `<button type="button" class="btn secundario" data-acao="imp-acessos" data-turma="${esc(t)}">Turma ${esc(t)}: criar ${plural(grupos.filter((g) => g.itens[0].turma === t).length, "acesso", "acessos")}</button>`).join("")}</div><p id="status-imp" class="status-salvamento" role="status"></p>` : `<p>${imp.cartoes ? "Todos os acessos desta planilha foram criados. Imprima os cartões acima antes de sair desta página." : "Não há acesso de responsável para criar agora."}</p>`}
      ${f.fora.length ? `<details data-d="fora"><summary>${plural(f.fora.length, "estudante ainda sem acesso do responsável", "estudantes ainda sem acesso do responsável")}</summary><ul class="pequeno">${f.fora.map((x) => `<li>${esc(x.aluno)}: ${esc(x.motivo)}</li>`).join("")}</ul></details>` : ""}
      <p class="pequeno mt-1"><a href="#/familias">Acessos das famílias</a> · <a href="#/turmas">Turmas e diários</a></p></section>`;
  }
  async function criarAcessosImp(turma) {
    const f = imp.familias, fila = gruposFamilia().grupos.filter((g) => g.itens[0].turma === turma), total = fila.length, contas = [], ok = new Set(), st = document.getElementById("status-imp");
    f.falhas = [];
    let feitos = 0;
    document.querySelectorAll("#acessos-imp button, #acessos-imp input").forEach((b) => b.disabled = true);
    imp.ocupado = true;
    const um = async (g) => {
      const [p, ...irmaos] = g.itens;
      try {
        const { conta } = await familias("criar", { aluno_id: p.id, tipo: "responsavel", nome: g.nome || null, parentesco: p.parentesco || null });
        ok.add(p.i);
        for (const x of irmaos) {
          try {
            await rpc("familia_vincular_usuario", { p_usuario: conta.usuario, p_aluno: x.id, p_parentesco: x.parentesco || null });
            ok.add(x.i);
          } catch (e) {
            f.falhas.push({ nome: x.nome, erro: traduzirErro(e).message });
          }
        }
        contas.push({ ...conta, ordem: p.nome, responsavel: g.nome, turma: p.turma, aluno: g.itens.filter((x) => ok.has(x.i)).map((x) => x.nome).join(" e ") });
      } catch (e) {
        f.falhas.push({ nome: p.nome, erro: traduzirErro(e).message });
      }
      st.className = "status-salvamento pendente";
      st.textContent = `Criando ${++feitos} de ${total}… não feche a página.`;
    };
    try {
      await Promise.all([0, 1, 2].map(async () => { while (fila.length) await um(fila.shift()); }));
    } finally {
      imp.ocupado = false;
    }
    f.pendentes = f.pendentes.filter((p) => !ok.has(p.i));
    if (contas.length) imp.cartoes = { titulo: `Acessos dos responsáveis: turma ${turma}`, contas: ordenarPor(contas, (c) => c.ordem) };
    await redesenharImp();
    window.scrollTo(0, 0);
  }
  // equipe e grade: aceita .xlsx e CSV (também o do Excel antigo, em Windows-1252)
  async function textoDaPlanilha(f) {
    const arq = f.querySelector("input[type=file]").files[0];
    if (!arq) throw new ErroUsuario("Escolha o arquivo da planilha.");
    return Planilha.paraCsv(await Planilha.ler(arq));
  }
  const MODELOS_CSV = {
    equipe: ["nome;funcao;segmentos;email;usuario", "Maria Exemplo da Silva;professor;;;", "João Exemplo Souza;coordenador;EM;;", "Ana Exemplo Lima;professor, coordenador;EF2;;"],
    grade: ["turma;serie;segmento;turno;disciplina;professor;dia;inicio;fim;tempos", "2101;1ª série;EM;manhã;Física;Maria Exemplo da Silva;segunda;07:00;08:40;2", "2101;1ª série;EM;manhã;Matemática;Ana Exemplo Lima;terça;07:00;07:50;1"]
  };
  const botaoModelo = (qual) => `<button type="button" class="btn fantasma" data-acao="modelo-csv" data-modelo="${qual}">Baixar planilha-modelo</button>`;
  function lerCsv(texto, campos) {
    const linhas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
    if (!linhas.length) return [];
    const sep = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ";" : ",";
    const partir = (l) => {
      const out = [];
      let cur = "", aspas = false;
      for (let i = 0; i < l.length; i++) {
        const ch = l[i];
        if (ch === '"') {
          if (aspas && l[i + 1] === '"') {
            cur += '"';
            i++;
          } else aspas = !aspas;
        } else if (ch === sep && !aspas) {
          out.push(cur.trim());
          cur = "";
        } else cur += ch;
      }
      out.push(cur.trim());
      return out;
    };
    const cab = partir(linhas[0]).map((c) => c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]/g, ""));
    const idx = (n) => cab.indexOf(n);
    if (campos && idx(campos[0]) < 0) throw new ErroUsuario(`A primeira linha precisa ter os nomes das colunas: ${campos.join("; ")}.`);
    const data = (v) => /^\d{2}\/\d{2}\/\d{4}$/.test(v || "") ? v.split("/").reverse().join("-") : v || "";
    return linhas.slice(1).map((l, i) => {
      const c = partir(l);
      const g = (n) => idx(n) >= 0 ? c[idx(n)] || "" : "";
      if (campos) return { linha: i + 2, ...Object.fromEntries(campos.map((n) => [n, g(n)])) };
      return { linha: i + 2, matricula: g("matricula"), nome: g("nome"), turma: g("turma"), numero: g("numero"), nascimento: data(g("nascimento")), inicio: data(g("inicio")) };
    });
  }
  async function telaAuditoria(rq) {
    const tabela = rq.get("tabela") || "";
    let consulta = sb.from("auditoria").select("id, usuario_id, acao, tabela, registro_id, td_id, antes, depois, criado_em").order("id", { ascending: false }).limit(200);
    if (tabela) consulta = consulta.eq("tabela", tabela);
    const [ev, pessoas, todosTds] = await Promise.all([q(consulta), q(sb.from("perfis").select("id, nome")), tds()]);
    const nomes = new Map(pessoas.map((p) => [p.id, p.nome]));
    const resumo = (e) => {
      const x = e.depois || e.antes || {};
      if (e.tabela === "notas") return `${e.antes ? fmtNota(e.antes.valor) || e.antes.situacao : "∅"} → ${e.depois ? fmtNota(e.depois.valor) || e.depois.situacao : "∅"}`;
      if (e.tabela === "frequencias") return `${e.antes?.status || "∅"} → ${e.depois?.status || "∅"}`;
      if (e.tabela === "acessos") return Object.entries(x).filter(([k]) => k !== "alvo").map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(",") : v}`).join(" · ").slice(0, 160);
      if (e.tabela === "medias" && Array.isArray(x.medias)) return `${x.medias.length} média(s) mudaram com a regra nova: ${x.medias.slice(0, 6).map((m) => `${fmtNota(m.antes) || "∅"} → ${fmtNota(m.depois) || "∅"}`).join("; ")}${x.medias.length > 6 ? "…" : ""}`;
      return x.nome || x.codigo || x.data || "";
    };
    return shell(
      `${cabecalho("Auditoria", "Últimos 200 registros (imutáveis)")}
    <div class="linha mb-2"><label class="linha"><span class="rotulo-campo">Filtrar</span><select data-ir-param="#/auditoria" data-param="tabela">${opcoes([["", "Tudo"], ["notas", "Notas"], ["frequencias", "Frequência"], ["aulas", "Aulas"], ["avaliacoes", "Avaliações"], ["periodos", "Períodos"], ["retificacoes", "Retificações"], ["acessos", "Acessos"], ["perfis", "Perfis"], ["matriculas", "Matrículas"], ["regras_avaliacao", "Regras"], ["medias", "Médias (troca de regra)"]], tabela)}</select></label></div>
    <section class="cartao"><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Onde</th><th>Turma · Disciplina</th><th>Detalhe</th></tr></thead><tbody>
    ${ev.map((e) => `<tr><td class="pequeno">${fmtDataHora(e.criado_em)}</td><td>${esc(nomes.get(e.usuario_id) || (e.usuario_id ? "outro usuário" : "sistema"))}</td><td>${esc(e.acao)}</td><td>${esc(e.tabela || "")}</td><td class="pequeno">${e.td_id ? esc(rotuloTd(porId(todosTds, e.td_id))) : ""}</td><td class="pequeno">${esc(resumo(e))}</td></tr>`).join("") || '<tr><td colspan="6" class="muted">Sem registros.</td></tr>'}
    </tbody></table></div></section>`,
      "auditoria"
    );
  }
  let credencialRecente = null;
  function situacaoConta(p) {
    const s = [];
    s.push(p.ativo ? etq("verde", "ativa") : etq("vermelha", "desativada"));
    if (p.deve_trocar_senha) s.push(etq("amarela", "senha provisória"));
    if (p.mfa) s.push(etq("azul", "2º fator"));
    return s.join(" ");
  }
  function papeisTexto(p) {
    return `${p.papeis.map((x) => NOMES_PAPEL[x]).join(", ")}${p.escopos?.length ? ` <span class="muted pequeno">(${esc(p.escopos.join(", "))})</span>` : ""}`;
  }
  function acoesConta(p) {
    if (p.id === S.ctx.usuario_id) return `<a class="btn pequeno fantasma" href="#/equipe/${p.id}">Editar</a>`;
    return `<div class="linha"><button type="button" class="btn pequeno secundario" data-acao="conta-senha" data-id="${p.id}" data-nome="${esc(p.nome)}">Nova senha</button>
    ${p.mfa ? `<button type="button" class="btn pequeno fantasma" data-acao="conta-mfa" data-id="${p.id}" data-nome="${esc(p.nome)}">Redefinir 2º fator</button>` : ""}
    <button type="button" class="btn pequeno ${p.ativo ? "perigo" : ""}" data-acao="conta-ativar" data-id="${p.id}" data-ativo="${p.ativo ? "0" : "1"}" data-nome="${esc(p.nome)}">${p.ativo ? "Desativar" : "Reativar"}</button>
    <a class="btn pequeno fantasma" href="#/equipe/${p.id}">Editar</a></div>`;
  }
  let equipePendente = null;
  const semAcento = (t2) => String(t2 || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  function conferirEquipe(linhas, atuais, segs) {
    const nomes = new Set(atuais.map((p) => semAcento(p.nome)));
    return linhas.map((l) => {
      const papeis = [], funcao = semAcento(l.funcao);
      if (/profess/.test(funcao)) papeis.push("professor");
      if (/coorden/.test(funcao)) papeis.push("coordenador");
      const ditos = l.segmentos.split(/[,/ ]+/).filter(Boolean).map((x) => x.toUpperCase()), escopos = papeis.includes("coordenador") ? ditos : [];
      const nome = l.nome.replace(/\s+/g, " ").trim(), r = { linha: l.linha, nome, papeis, escopos, email: l.email, usuario: l.usuario.toLowerCase() };
      if (nome.length < 3) r.erro = "nome ausente";
      else if (nomes.has(semAcento(nome))) r.pular = "já está na equipe ou repetido na planilha";
      else if (/diret|direc/.test(funcao)) r.erro = "contas da direção são criadas uma a uma, no formulário abaixo";
      else if (!papeis.length) r.erro = "função: use professor, coordenador ou os dois";
      else if (papeis.includes("coordenador") && (!escopos.length || escopos.some((x) => !segs.includes(x)))) r.erro = `coordenação precisa de segmento: ${segs.join(", ")}`;
      else if (l.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(l.email)) r.erro = "e-mail inválido";
      nomes.add(semAcento(nome));
      return r;
    });
  }
  function relatorioEquipe(rs) {
    const novos = rs.filter((r) => !r.erro && !r.pular);
    return `<div class="mt-2" id="relatorio-equipe"><h3>Conferência (nada foi criado)</h3><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Linha</th><th>Nome</th><th>Função</th><th>Situação</th></tr></thead><tbody>
  ${rs.map((r) => `<tr><td>${r.linha}</td><td>${esc(r.nome)}</td><td>${esc(r.papeis.join(", "))}${r.escopos.length ? ` (${esc(r.escopos.join(", "))})` : ""}</td><td>${r.erro ? `${etq("vermelha", "erro")} ${esc(r.erro)}` : r.pular ? `${etq("cinza", "pular")} ${esc(r.pular)}` : etq("verde", "novo acesso")}</td></tr>`).join("")}</tbody></table></div>
  ${novos.length ? `<p class="pequeno mt-1">Os cartões com a senha provisória aparecem <strong>uma única vez</strong>. Tenha a impressora pronta.</p><button type="button" class="btn" data-acao="equipe-confirmar">Criar ${novos.length} acesso(s)</button> <span id="status-equipe" class="status-salvamento" role="status"></span>` : ""}</div>`;
  }
  async function telaEquipe(resultado) {
    const r = await acessos("equipe_listar");
    const b = await base();
    const segs = b.segmentos.filter((s) => s.habilitado);
    const cred = credencialRecente;
    credencialRecente = null;
    return shell(
      `${cabecalho("Equipe e acessos", esc(nomeEscola()))}
    ${cred ? cred.html || cartaoCredencial(cred.dados, cred.titulo) : ""}
    <section class="cartao"><h2>Cadastrar a equipe por planilha</h2>
      <p class="pequeno">Colunas: <code>nome;funcao;segmentos;email;usuario</code>. Função: professor, coordenador ou os dois. Segmentos só para a coordenação (${esc(segs.map((s) => s.codigo).join(", "))}). E-mail e usuário são opcionais.</p>
      <form data-form="equipe-importar"><div id="msg-equipe"></div><div class="campo"><label for="eq-arq">Planilha (.xlsx ou CSV)</label><input id="eq-arq" name="arquivo" type="file" accept=".xlsx,.csv,text/csv" required></div>
      <button class="btn" type="submit">Conferir planilha</button> ${botaoModelo("equipe")}</form>${resultado || ""}</section>
    <section class="cartao"><h2>Cadastrar pessoa da equipe</h2>
    <form data-form="membro-criar"><div id="msg-membro"></div><div class="form-linha">
      <div class="campo"><label for="mb-nome">Nome completo</label><input id="mb-nome" name="nome" required minlength="3" maxlength="120" data-sugerir-usuario></div>
      <div class="campo"><label for="mb-usuario">Usuário (gerado; pode ajustar)</label><input id="mb-usuario" name="usuario" maxlength="30" pattern="[a-z0-9]+([._\\-][a-z0-9]+)*" autocapitalize="none" placeholder="nome.sobrenome"></div>
      <div class="campo"><label for="mb-email">E-mail de contato (opcional)</label><input id="mb-email" name="email" type="email" maxlength="120"></div></div>
      <fieldset class="checks"><legend>Perfil de acesso</legend><label><input type="checkbox" name="papel" value="professor" checked> Professor(a)</label> <label><input type="checkbox" name="papel" value="coordenador"> Coordenação</label> <label><input type="checkbox" name="papel" value="diretor"> Direção <span class="muted">(vê e altera tudo)</span></label></fieldset>
      <fieldset class="checks"><legend>Segmentos acompanhados pela coordenação</legend>${segs.map((s) => `<label><input type="checkbox" name="escopo" value="${esc(s.codigo)}"> ${esc(s.nome)}</label>`).join(" ")}</fieldset>
      <button class="btn" type="submit">Criar acesso</button></form>
      <p class="pequeno muted">O sistema gera o usuário e uma senha provisória. No primeiro acesso a pessoa define a própria senha; direção e coordenação também configuram o aplicativo autenticador. O e-mail de contato é apenas cadastral: a pessoa entra com o <strong>usuário</strong>.</p></section>
    <section class="cartao"><h2>Equipe (${r.equipe.length})</h2><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Nome</th><th>Usuário</th><th>Perfil</th><th>Situação</th><th>Último acesso</th><th class="num">Vínculos</th><th>Ações</th></tr></thead><tbody>
    ${r.equipe.map((p) => `<tr><td>${esc(p.nome)}</td><td><code>${esc(p.usuario)}</code></td><td>${papeisTexto(p)}</td><td>${situacaoConta(p)}</td><td class="pequeno">${fmtDataHora(p.ultimo_acesso)}</td><td class="num">${p.vinculos}</td><td>${acoesConta(p)}</td></tr>`).join("")}
    </tbody></table></div><p class="pequeno muted">A escola precisa ter sempre ao menos uma conta da direção ativa; o ideal são duas. Desativar bloqueia o login e encerra as sessões abertas na hora; o histórico de registros é preservado.</p></section>`,
      "equipe"
    );
  }
  async function telaMembroEditar(id) {
    const r = await acessos("equipe_listar");
    const p = r.equipe.find((x) => x.id === id);
    if (!p) throw new ErroUsuario("Pessoa não encontrada.", "NAO_ENCONTRADO");
    const eu = p.id === S.ctx.usuario_id;
    const b = await base();
    return shell(
      `<div class="trilha"><a href="#/equipe">← Equipe</a></div>${cabecalho(`Editar acesso — ${p.nome}`, `usuário <code>${esc(p.usuario)}</code>`)}
    <section class="cartao"><form data-form="membro-editar" data-id="${p.id}"><div id="msg-membro"></div>
      <div class="campo"><label for="me-nome">Nome</label><input id="me-nome" name="nome" value="${esc(p.nome)}" required maxlength="120"></div>
      <div class="campo"><label for="me-email">E-mail de contato</label><input id="me-email" name="email" type="email" value="${esc(p.email_contato || "")}" maxlength="120"></div>
      ${eu ? "" : `<fieldset class="checks"><legend>Perfil</legend>${Object.entries(NOMES_PAPEL).map(([v, r2]) => `<label><input type="checkbox" name="papel" value="${v}" ${p.papeis.includes(v) ? "checked" : ""}> ${r2}</label>`).join(" ")}</fieldset>
      <fieldset class="checks"><legend>Segmentos (coordenação)</legend>${b.segmentos.filter((s) => s.habilitado).map((s) => `<label><input type="checkbox" name="escopo" value="${esc(s.codigo)}" ${p.escopos.includes(s.codigo) ? "checked" : ""}> ${esc(s.nome)}</label>`).join(" ")}</fieldset>`}
      <button class="btn" type="submit">Salvar</button></form><p class="pequeno muted">${eu ? "O seu próprio perfil só outra pessoa da direção altera." : "As novas permissões valem no próximo login (as sessões abertas da pessoa são encerradas)."}</p></section>`,
      "equipe"
    );
  }
  const fmtBytes = (n) => n >= 1e9 ? `${(n / 1e9).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} GB` : `${(n / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: n < 1e7 ? 1 : 0 })} MB`;
  const PARTE_ALERTA = 0.8;
  function barraUso(rotulo, usado, limite, detalhe) {
    const frac = limite ? usado / limite : 0;
    const pct2 = Math.round(frac * 100);
    const nivel2 = frac >= PARTE_ALERTA ? "critico" : frac >= 0.6 ? "atencao" : "ok";
    return `<div class="indicador uso-item ${nivel2}"><div class="linha-uso"><span class="rotulo">${esc(rotulo)}</span><span class="valor-uso">${pct2}%</span></div>
    <meter min="0" max="${limite}" low="${0.6 * limite}" high="${PARTE_ALERTA * limite}" optimum="0" value="${Math.min(usado, limite)}">${pct2}%</meter>
    <div class="detalhe">${esc(fmtBytes(usado))} de ${esc(fmtBytes(limite))}${detalhe ? ` · ${detalhe}` : ""}</div></div>`;
  }
  function cartaoUso(u) {
    if (!u) return `<section class="cartao">${aviso("alerta", "Não foi possível medir o uso do plano agora. Tente atualizar a página.")}</section>`;
    const { banco, arquivos: arq, trafego: tr } = u;
    const dep = (n) => arq.depositos?.[n]?.bytes || 0;
    const alertas = [];
    if (banco.usado >= PARTE_ALERTA * banco.limite) alertas.push(`banco de dados em ${Math.round(100 * banco.usado / banco.limite)}% — ao chegar a 100%, o sistema fica somente leitura e não grava chamadas nem notas`);
    if (arq.usado >= PARTE_ALERTA * arq.limite) alertas.push(`arquivos em ${Math.round(100 * arq.usado / arq.limite)}% — os próximos backups podem ser recusados`);
    if (tr.backups_mes >= PARTE_ALERTA * tr.limite) alertas.push(`tráfego dos backups em ${Math.round(100 * tr.backups_mes / tr.limite)}% do limite do mês`);
    const cabem = Math.max(0, Math.floor((PARTE_ALERTA * banco.limite - banco.usado) / 5e5));
    return `<section class="cartao" id="uso-plano"><h2>Uso do plano ${u.plano === "gratuito" ? "gratuito " : ""}do Supabase</h2>
    ${alertas.length ? aviso("erro", `<strong>Atenção — limite perto do fim:</strong> ${esc(alertas.join("; "))}. Passe o projeto para o plano Pro (cerca de US$ 25/mês) antes de chegar a 100%.`) : ""}
    <div class="grade grade-3">
      ${barraUso("Banco de dados", banco.usado, banco.limite, `cabem ainda cerca de ${cabem.toLocaleString("pt-BR")} estudantes-ano`)}
      ${barraUso("Arquivos (backups)", arq.usado, arq.limite, `backups ${fmtBytes(dep("backups"))}`)}
      ${barraUso("Tráfego dos backups no mês", tr.backups_mes, tr.limite, "medido pelo CEJA OS")}
    </div>
    <p class="pequeno muted">Medido em ${esc(fmtDataHora(u.medido_em))}. Esta tela avisa ao chegar a 80% de qualquer limite. A estimativa de capacidade usa ≈ 0,5 MB por estudante por ano letivo e mantém 20% de folga. O tráfego total (inclui o uso diário do sistema) aparece no painel do Supabase, em Organização → Usage.</p></section>`;
  }
  function documento(titulo, meta, corpo, assinaturas) {
    return `<div class="nao-imprimir linha mb-2"><button type="button" class="btn secundario" data-acao="voltar">← Voltar</button><button type="button" class="btn" data-acao="imprimir">Imprimir</button></div>
  <article class="documento"><header class="cab-doc">${marca(64)}<div><div class="inst">${esc(nomeEscola())}</div><div class="titulo-doc">${esc(titulo)}</div></div></header>
  <div class="meta-doc">${meta.map(([k, v]) => `<span><b>${esc(k)}:</b> ${esc(v)}</span>`).join(" ")}</div>${corpo}
  <div class="assinaturas">${assinaturas.map((a) => `<div>${esc(a)}</div>`).join("")}</div>
  <footer class="rodape-doc">Emitido pelo CEJA OS em ${esc(fmtDataHora((/* @__PURE__ */ new Date()).toISOString()))} por ${esc(S.ctx.nome)} — documento registrado em auditoria.</footer></article>`;
  }
  async function telaRelatorio(tipo, tdId, rq) {
    const td = await carregarTd(tdId);
    const b = await base();
    const p = porId(b.periodos, rq.get("periodo")) || periodoAtual(b);
    const meta = [["Turma", td.turmas.codigo], ["Série", td.turmas.serie], ["Disciplina", td.disciplinas.nome], ["Professor(a)", td.perfis?.nome || (leciona(td) ? S.ctx.nome : "—")], ["Período", `${p.nome} ${p.ano} (${p.status})`]];
    await rpc("registrar_documento", { p_tipo: `relatorio_${tipo}`, p_referencia: td.id }).catch(() => {
    });
    if (tipo === "notas") {
      const [avals, mats, medias, regras] = await Promise.all([
        q(sb.from("avaliacoes").select("*").eq("td_id", td.id).eq("periodo_id", p.id).neq("status", "rascunho").order("criado_em")),
        matriculasDaTurma(td.turma_id),
        q(sb.from("medias").select("matricula_id, media, completa, regra_versao").eq("td_id", td.id).eq("periodo_id", p.id)),
        q(sb.from("regras_avaliacao").select("*").eq("status", "aprovada"))
      ]);
      const notas = avals.length ? await todas(() => sb.from("notas").select("avaliacao_id, matricula_id, valor, situacao").eq("td_id", td.id)) : [];
      const mapa = new Map(notas.map((n) => [`${n.avaliacao_id}|${n.matricula_id}`, n]));
      const mm = new Map(medias.map((m) => [m.matricula_id, m]));
      const regra = regraVigente(regras, td.turmas.segmento, p.inicio);
      const alunos = mats.filter((m) => m.status !== "cancelada" && m.inicio <= p.fim && (!m.fim || m.fim >= p.inicio));
      return documento(
        "Pauta de notas",
        [...meta, ["Regra", regra ? `${regra.nome} v${regra.versao}` : "—"]],
        `<table class="tabela"><thead><tr><th>Nº</th><th>Estudante</th>${avals.map((a) => `<th>${esc(a.nome)}</th>`).join("")}<th>Média</th></tr></thead><tbody>
      ${alunos.map((m) => `<tr><td>${m.numero ?? ""}</td><td>${esc(nomeAluno(m))}${m.status !== "ativa" ? ` (${esc(m.status)})` : ""}</td>${avals.map((a) => `<td class="centro">${esc(textoNota(mapa.get(`${a.id}|${m.id}`)) || "—")}</td>`).join("")}
        <td class="centro"><strong>${mm.get(m.id)?.completa ? fmtNota(mm.get(m.id).media) : "incompleta"}</strong></td></tr>`).join("")}</tbody></table>
      <p class="pequeno">${regra ? esc(descreverRegra(regra.definicao)) : ""}. F = falta; D = dispensado; nota ausente não é zero.</p>`,
        ["Professor(a)", "Coordenação", "Direção"]
      );
    }
    const d = await dadosDiario(td, p);
    if (tipo === "frequencia") {
      return documento(
        "Relatório de frequência",
        [...meta, ["Critério", `mínimo ${fmtPct(d.seg.minimo)} (${d.seg.contagem === "dia" ? "por dia letivo" : "por tempo de aula"})`]],
        `<table class="tabela"><thead><tr><th>Nº</th><th>Estudante</th><th>Registrados</th><th>Faltas</th><th>Frequência</th></tr></thead><tbody>
      ${d.alunos.map((x) => `<tr><td>${x.m.numero ?? ""}</td><td>${esc(nomeAluno(x.m))}</td><td class="centro">${x.total}</td><td class="centro">${x.faltas}</td><td class="centro">${fmtPct(x.pct)}${x.abaixo ? " ⚠" : ""}</td></tr>`).join("")}</tbody></table>`,
        ["Professor(a)", "Coordenação"]
      );
    }
    return documento(
      "Diário de classe — registro de aulas",
      [...meta, ["Aulas registradas", d.aulas.filter((a) => a.registrada_em).length]],
      `<table class="tabela"><thead><tr><th>Data</th><th>Horário</th><th>Tempos</th><th>Conteúdo</th><th>Frequência</th></tr></thead><tbody>
    ${d.aulas.map((a) => `<tr><td>${fmtData(a.data)}</td><td>${fmtHora(a.hora)}</td><td class="centro">${a.tempos}</td><td>${esc(a.campos?.conteudo || "(sem conteúdo)")}</td><td class="centro">${a.chamada_em ? `${(d.porAula.get(a.id) || []).filter((f) => f.status === "F" || f.status === "J").length} falta(s)` : "—"}</td></tr>`).join("")}</tbody></table>`,
      ["Professor(a)", "Coordenação", "Direção"]
    );
  }
  const CATEGORIAS_PROVA = { teste: "Teste", prova: "Prova", simulado: "Simulado", segunda_chamada: "2ª chamada", recuperacao: "Recuperação", recuperacao_semestral: "Recuperação semestral", prova_final: "Prova final", outra: "Outra" };
  const MODALIDADES = { comum: "Prova comum", adaptada: "Prova adaptada" };
  const fmtTamanho = (n) => n >= 1048576 ? `${(n / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.ceil(n / 1024))} KB`;
  const prazoAberto = (p) => p.status === "aberto" && new Date(p.prazo).getTime() >= Date.now();
  function prazoEtiqueta(p) {
    if (p.status !== "aberto") return etq("cinza", "encerrado");
    const ms = new Date(p.prazo).getTime() - Date.now();
    if (ms < 0) return etq("vermelha", "prazo encerrado");
    const dias = Math.floor(ms / 864e5);
    return etq(dias < 2 ? "amarela" : "verde", dias >= 1 ? `faltam ${dias} dia(s)` : `faltam ${Math.max(1, Math.floor(ms / 36e5))} hora(s)`);
  }
  const etqEnvio = (e) => !e ? etq("cinza", "não entregue") : e.situacao === "aprovada" ? etq("verde", "aprovada") : e.situacao === "devolvida" ? etq("vermelha", "devolvida") : etq("azul", "entregue");
  // só abre endereço do Google (o banco também confere)
  const linkDrive = (u, texto, cls = "") => /^https:\/\/(drive|docs)\.google\.com\//.test(u || "") ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" class="${cls}">${esc(texto)}</a>` : "";
  const paraDataHoraLocal = (iso) => {
    const d = new Date(iso);
    const z = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`;
  };
  async function telaProvas() {
    const b = await base();
    const [pedidos, envios, todosTds, pastas, equipe] = await Promise.all([
      q(sb.from("prova_pedidos").select("*").order("prazo", { ascending: false }).limit(200)),
      todas(() => sb.from("prova_envios").select("*").order("enviado_em", { ascending: false })),
      tds(),
      q(sb.from("drive_pastas").select("professor_id, url")),
      gestor() ? q(sb.from("perfis").select("id, nome, papeis, ativo").order("nome")) : []
    ]);
    const pastaDe = (id) => pastas.find((x) => x.professor_id === id)?.url || null;
    const ultimo = (ped, td, mod) => envios.find((e) => e.pedido_id === ped && e.td_id === td && e.modalidade === mod) || null;
    const historico = (ped, td, mod) => envios.filter((e) => e.pedido_id === ped && e.td_id === td && e.modalidade === mod);
    const meus = todosTds.filter(leciona);
    const partes = [];
    if (tem("professor")) {
      const meusPedidos = pedidos.filter((p) => p.td_ids.some((id) => meus.some((t) => t.id === id)));
      const minha = pastaDe(S.ctx.usuario_id);
      partes.push(`<h2 class="mt-2">Minhas provas</h2>
    <section class="cartao">${minha ? `<div class="linha"><p class="sem-margem"><strong>1.</strong> Coloque o arquivo na sua pasta do Drive. <strong>2.</strong> Volte aqui e toque em “Já está na pasta”.</p><span class="espaco"></span>${linkDrive(minha, "Abrir minha pasta no Drive", "btn")}</div>` : aviso("alerta", "A sua pasta do Drive ainda não foi cadastrada. Fale com a coordenação.")}</section>${meusPedidos.length ? "" : '<p class="muted">Nenhum pedido de prova da coordenação para as suas turmas.</p>'}
    ${meusPedidos.map((p) => {
        const aberto = prazoAberto(p);
        const mods = p.pede_adaptada ? ["comum", "adaptada"] : ["comum"];
        return `<section class="cartao"><div class="linha"><h3 class="sem-margem">${esc(p.titulo)}</h3>${etq("azul", CATEGORIAS_PROVA[p.categoria] || "Prova")}<span class="espaco"></span>${prazoEtiqueta(p)}</div>
      <p class="pequeno">Entregar até <strong>${esc(fmtDataHora(p.prazo))}</strong>${p.pede_adaptada ? " · pede também a <strong>versão adaptada</strong>" : ""}</p>
      ${p.instrucoes ? `<p class="pequeno instrucoes">${esc(p.instrucoes)}</p>` : ""}
      <div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Turma · Disciplina</th>${mods.map((m) => `<th>${MODALIDADES[m]}</th>`).join("")}</tr></thead><tbody>
      ${meus.filter((t) => p.td_ids.includes(t.id)).map((t) => `<tr><td><strong>${esc(rotuloTd(t))}</strong></td>${mods.map((m) => {
          const e = ultimo(p.id, t.id, m);
          return `<td class="celula-prova">${etqEnvio(e)}${e ? ` ${linkDrive(e.link, "Abrir arquivo")}<span class="muted pequeno"> ${esc(fmtDataHora(e.enviado_em))}</span>` : ""}
          ${e?.situacao === "devolvida" && e.parecer ? `<div class="aviso alerta pequeno">Coordenação: ${esc(e.parecer)}</div>` : ""}
          ${aberto && e?.situacao !== "aprovada" ? `<form data-form="prova-entregar" data-pedido="${p.id}" data-td="${t.id}" data-mod="${m}" class="envio-prova"><input type="url" name="link" maxlength="500" placeholder="Link do arquivo${minha ? " (opcional)" : ""}" ${minha ? "" : "required"} aria-label="Link do arquivo no Drive, ${esc(MODALIDADES[m])}, ${esc(rotuloTd(t))}">
            <button class="btn pequeno" type="submit">${e ? "Entreguei a nova versão" : "Já está na pasta"}</button></form>` : ""}</td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div>
      <div id="msg-prova-${p.id}"></div></section>`;
      }).join("")}`);
    }
    if (gestor()) {
      const supervisionados = todosTds.filter((t) => tem("diretor") || (S.ctx.escopos || []).includes(t.turmas.segmento));
      const meusPedidos = pedidos.filter((p) => p.td_ids.some((id) => supervisionados.some((t) => t.id === id)));
      const periodo = periodoAtual(b);
      const ativos = supervisionados.filter((t) => t.ativo);
      const porTurma = agrupar(ativos, (t) => t.turmas.codigo);
      const profs = equipe.filter((x) => x.papeis.includes("professor") && (x.ativo || pastaDe(x.id)));
      const faltam = profs.filter((x) => x.ativo && !pastaDe(x.id)).length;
      const formPasta = (id, url) => `<form data-form="drive-pasta" data-prof="${id || ""}" class="envio-prova"><input type="url" name="url" maxlength="300" value="${esc(url || "")}" placeholder="https://drive.google.com/drive/folders/…" aria-label="Endereço da pasta no Drive"><button class="btn pequeno" type="submit">Salvar</button></form>`;
      partes.push(`<h2 class="mt-3">Pastas no Drive</h2>
    <details class="cartao" ${faltam ? "open" : ""}><summary><strong>Pasta de cada professor</strong> ${faltam ? etq("amarela", `faltam ${faltam}`) : etq("verde", "todas cadastradas")}</summary><div class="mt-1" id="msg-pasta"></div>
      <p class="pequeno">Aqui fica só o endereço. Quem pode abrir cada pasta é definido no próprio Drive: o professor vê a dele; a coordenação e a direção veem todas.</p>
      <div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Quem</th><th>Pasta</th><th>Endereço</th></tr></thead><tbody>
      <tr><td><strong>Pasta geral da escola</strong></td><td>${linkDrive(pastaDe(null), "Abrir") || "—"}</td><td>${tem("diretor") ? formPasta(null, pastaDe(null)) : '<span class="muted pequeno">a direção cadastra</span>'}</td></tr>
      ${profs.map((x) => `<tr><td>${esc(x.nome)}${x.ativo ? "" : ` ${etq("vermelha", "saiu: tire o acesso no Drive")}`}</td><td>${linkDrive(pastaDe(x.id), "Abrir") || etq("amarela", "falta")}</td><td>${formPasta(x.id, pastaDe(x.id))}</td></tr>`).join("")}</tbody></table></div></details>
    <h2 class="mt-3">Pedidos da coordenação</h2>
    <details class="cartao" ${meusPedidos.length ? "" : "open"}><summary><strong>+ Novo pedido de provas</strong></summary>
      <form data-form="prova-pedido" class="mt-1"><div id="msg-pedido"></div><div class="form-linha">
        <div class="campo"><label for="pp-titulo">Título</label><input id="pp-titulo" name="titulo" type="text" required maxlength="120" placeholder="ex.: Avaliação do 2º trimestre"></div>
        <div class="campo"><label for="pp-cat">Tipo</label><select id="pp-cat" name="categoria">${opcoes(Object.entries(CATEGORIAS_PROVA), "prova")}</select></div>
        <div class="campo"><label for="pp-periodo">Período</label><select id="pp-periodo" name="periodo_id">${opcoes(b.periodos.map((x) => [x.id, `${x.nome} ${x.ano}`]), periodo?.id)}</select></div>
        <div class="campo"><label for="pp-prazo">Prazo de entrega</label><input id="pp-prazo" name="prazo" type="datetime-local" required></div></div>
        <div class="campo"><label for="pp-inst">Instruções aos professores (opcional)</label><textarea id="pp-inst" name="instrucoes" maxlength="2000" rows="2" placeholder="ex.: cabeçalho padrão, 10 questões, enviar gabarito na última página"></textarea></div>
        <label class="checks"><input type="checkbox" name="pede_adaptada" value="1" checked> Pedir também a <strong>prova adaptada</strong> (estudantes com necessidades específicas)</label>
        <fieldset><legend>Turmas e disciplinas</legend><div class="linha mb-1"><button type="button" class="btn pequeno fantasma" data-acao="marcar-todas-tds">Marcar todas</button><button type="button" class="btn pequeno fantasma" data-acao="desmarcar-tds">Desmarcar</button></div>
          <div class="grade grade-3">${[...porTurma.entries()].map(([cod, ts]) => `<div class="grupo-turma"><strong>Turma ${esc(cod)}</strong>${ts.map((t) => `<label class="checks"><input type="checkbox" name="td" value="${t.id}"> ${esc(t.disciplinas.nome)} <span class="muted pequeno">${esc(t.perfis?.nome || "")}</span></label>`).join("")}</div>`).join("")}</div></fieldset>
        <button class="btn" type="submit">Criar pedido</button></form></details>
    ${meusPedidos.map((p) => {
        const mods = p.pede_adaptada ? ["comum", "adaptada"] : ["comum"];
        const tdsPed = supervisionados.filter((t) => p.td_ids.includes(t.id));
        const conta = (m) => tdsPed.filter((t) => ultimo(p.id, t.id, m)).length;
        return `<section class="cartao"><div class="linha"><h3 class="sem-margem">${esc(p.titulo)}</h3>${etq("azul", CATEGORIAS_PROVA[p.categoria] || "Prova")}${prazoEtiqueta(p)}<span class="espaco"></span>
        ${mods.map((m) => etq(conta(m) === tdsPed.length ? "verde" : "amarela", `${MODALIDADES[m]}: ${conta(m)}/${tdsPed.length}`)).join(" ")}</div>
      <p class="pequeno">Prazo: <strong>${esc(fmtDataHora(p.prazo))}</strong>${p.instrucoes ? ` · ${esc(p.instrucoes)}` : ""}</p>
      <div class="linha mb-1"><details><summary class="btn pequeno secundario">Prorrogar prazo</summary>
        <form data-form="prova-prazo" data-id="${p.id}" class="linha mt-1"><input type="datetime-local" name="prazo" value="${paraDataHoraLocal(p.prazo)}" required aria-label="Novo prazo"><button class="btn pequeno" type="submit">Salvar prazo</button></form></details>
        <button type="button" class="btn pequeno fantasma" data-acao="prova-pedido-status" data-id="${p.id}" data-status="${p.status === "aberto" ? "encerrado" : "aberto"}">${p.status === "aberto" ? "Encerrar pedido" : "Reabrir pedido"}</button></div>
      <div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Turma · Disciplina</th><th>Professor(a)</th>${mods.map((m) => `<th>${MODALIDADES[m]}</th>`).join("")}</tr></thead><tbody>
      ${tdsPed.map((t) => `<tr><td><strong>${esc(rotuloTd(t))}</strong></td><td>${esc(t.perfis?.nome || "—")}</td>${mods.map((m) => {
          const e = ultimo(p.id, t.id, m);
          const n = historico(p.id, t.id, m).length;
          if (!e) return `<td>${etqEnvio(null)}</td>`;
          return `<td class="celula-prova">${etqEnvio(e)} ${linkDrive(e.link, "Abrir arquivo") || linkDrive(pastaDe(e.enviado_por), "Abrir a pasta do professor")}
          <span class="muted pequeno">${esc(fmtDataHora(e.enviado_em))}${new Date(e.enviado_em) > new Date(p.prazo) ? " · após o prazo" : ""}${n > 1 ? ` · versão ${n}` : ""}</span>
          ${e.parecer ? `<div class="pequeno muted">Parecer: ${esc(e.parecer)}</div>` : ""}
          ${e.situacao !== "aprovada" ? `<div class="linha mt-1"><button type="button" class="btn pequeno" data-acao="prova-aprovar" data-id="${e.id}">Aprovar</button>
            <details><summary class="btn pequeno perigo">Devolver</summary><form data-form="prova-devolver" data-id="${e.id}" class="linha mt-1"><input type="text" name="parecer" required minlength="5" maxlength="1000" placeholder="O que precisa ser ajustado?" aria-label="Motivo da devolução"><button class="btn pequeno perigo" type="submit">Devolver ao professor</button></form></details></div>` : ""}</td>`;
        }).join("")}</tr>`).join("")}</tbody></table></div></section>`;
      }).join("") || '<p class="muted">Nenhum pedido criado ainda.</p>'}`);
    }
    return shell(`${cabecalho("Provas", "Os arquivos ficam no Google Drive. Aqui a escola acompanha pedidos, prazos, entregas e aprovações.")}${partes.join("")}`, "provas");
  }
  function erroArmazenamento(e) {
    const m = String(e?.message || e || "");
    if (/row-level security|unauthorized|403|not allowed/i.test(m)) return new ErroUsuario("Você não tem permissão para abrir este arquivo.");
    return traduzirErro(e);
  }
  async function baixarArquivo(deposito, caminho, nome) {
    const { data, error } = await sb.storage.from(deposito).createSignedUrl(caminho, 120, { download: nome || true });
    if (error) throw erroArmazenamento(error);
    window.location.assign(data.signedUrl);
  }
  const TABELAS_BACKUP = [
    "escolas",
    "perfis",
    "segmentos",
    "periodos",
    "calendario",
    "disciplinas",
    "turmas",
    "alunos",
    "matriculas",
    "turma_disciplinas",
    "horarios",
    "aulas",
    "frequencias",
    "regras_avaliacao",
    "avaliacoes",
    "notas",
    "medias",
    "retificacoes",
    "prova_pedidos",
    "prova_envios",
    "prova_salas",
    "sorteios",
    "sorteio_lugares",
    "sorteio_fiscais",
    "drive_pastas",
    "grade_quadros",
    "grade_cargas",
    "grade_professores",
    "grade_rascunhos",
    "familia_contas",
    "familia_vinculos",
    "recados",
    "ocorrencias",
    "familia_interacoes",
    "implantacao_marcas",
    "auditoria",
    "auditoria_selos"
  ];
  const TIPO_BACKUP = { completa: "Completa", alteracoes: "Só o que mudou" };
  const doisDig = (n) => String(n).padStart(2, "0");
  function problemasProtecao(s) {
    const horas = (d) => d ? (Date.now() - new Date(d).getTime()) / 36e5 : Infinity, itens = [];
    if (horas(s.ultimo_backup) > 36) itens.push({ grave: true, texto: s.ultimo_backup ? "O backup automático está atrasado há mais de um dia e meio. Baixe uma cópia completa agora." : "Ainda não existe nenhum backup automático. Se continuar assim amanhã, avise quem cuida do sistema." });
    for (const [n, x] of [["banco de dados", s.banco], ["depósito de arquivos", s.arquivos]]) if (x.limite && x.usado >= PARTE_ALERTA * x.limite) itens.push({ grave: true, texto: `O ${n} está em ${Math.round(100 * x.usado / x.limite)}% do limite do plano.` });
    if (s.direcoes < 2) itens.push({ texto: "Só uma conta da direção está ativa: se ela perder o acesso, ninguém administra o sistema. Crie uma segunda em “Equipe e acessos”." });
    if (horas(s.ultima_copia_manual) > 24 * 31) itens.push({ texto: "Não há cópia guardada fora do sistema neste mês. Baixe a cópia completa e guarde num local da escola." });
    if (s.selo && horas(s.selo.ate) > 24 * 3) itens.push({ texto: "O selo diário da auditoria está atrasado." });
    return itens;
  }
  async function conferirAuditoria() {
    const st = document.getElementById("status-selos");
    let pular = 0, linhas = 0, r;
    do {
      st.className = "status-salvamento pendente";
      st.textContent = `Conferindo… ${pular} dia(s)`;
      r = await rpc("auditoria_conferir", { p_pular: pular, p_quantos: 30 });
      pular += r.conferidos;
      linhas += r.linhas;
    } while (!r.violado && r.conferidos && pular < r.total);
    st.className = `status-salvamento ${r.violado ? "erro" : "ok"}`;
    st.textContent = r.violado ? `ATENÇÃO: os registros de ${fmtData(r.violado)} não batem com o selo daquele dia. Guarde as cópias de backup e peça uma apuração.` : `Íntegra: ${pular} selo(s) e ${linhas.toLocaleString("pt-BR")} registros conferidos.`;
  }
  async function telaSeguranca() {
    const escola = S.ctx.escola;
    const [execs, raiz, eq, prot] = await Promise.all([
      sb.from("backup_execucoes").select("id, dia, tipo, base_id, status, total_partes, partes_ok, linhas, bytes, criado_em, concluido_em, erro").order("criado_em", { ascending: false }).limit(90),
      sb.storage.from("backups").list(escola.id, { limit: 100, sortBy: { column: "name", order: "desc" } }),
      acessos("equipe_listar"),
      rpc("protecao_status")
    ]);
    const problemas = problemasProtecao(prot);
    const copias = execs.data || [];
    const porId2 = new Map(copias.map((x) => [x.id, x]));
    const antigas = (raiz.data || []).filter((f) => /^\d{4}-\d{2}-\d{2}\.json\.gz$/.test(f.name));
    const equipe = eq.equipe || [];
    const gestao = equipe.filter((p) => p.ativo && (p.papeis.includes("diretor") || p.papeis.includes("coordenador")));
    const semMfa = gestao.filter((p) => !p.mfa);
    const provisorias = equipe.filter((p) => p.ativo && p.deve_trocar_senha);
    const limite = Date.now() - 60 * 864e5;
    const parados = equipe.filter((p) => p.ativo && !p.deve_trocar_senha && (!p.ultimo_acesso || new Date(p.ultimo_acesso).getTime() < limite));
    const nomes = (l) => l.length ? `<ul class="pequeno">${l.map((p) => `<li>${esc(p.nome)} <span class="muted">(${esc(p.usuario)})</span></li>`).join("")}</ul>` : "";
    const ultimoDia = [copias.find((x) => x.status === "concluido")?.dia, antigas[0]?.name.slice(0, 10)].filter(Boolean).sort().pop() || null;
    const atrasado = !ultimoDia || Date.now() - (/* @__PURE__ */ new Date(`${ultimoDia}T12:00:00-03:00`)).getTime() > 2 * 864e5;
    const falhas = copias.filter((x) => x.status === "falhou" && x.dia === copias[0]?.dia);
    const situacao = (x) => x.status === "concluido" ? etq("verde", "concluído") : x.status === "falhou" ? etq("vermelha", "falhou") : etq("amarela", `gravando ${x.partes_ok.length}/${x.total_partes}`);
    const linhaCopia = (x) => {
      const base2 = x.base_id ? porId2.get(x.base_id) : null;
      const pronta = x.status === "concluido" && (!x.base_id || base2?.status === "concluido");
      const total = (x.bytes || 0) + (base2 ? base2.bytes || 0 : 0);
      return `<tr><td>${fmtData(x.dia)}</td><td>${TIPO_BACKUP[x.tipo] || esc(x.tipo)}${base2 ? `<br><span class="pequeno muted">+ completa de ${fmtData(base2.dia)}</span>` : ""}</td>
      <td>${situacao(x)}</td><td class="num">${pronta ? esc(fmtTamanho(total)) : "—"}</td>
      <td>${pronta ? `<button type="button" class="btn pequeno secundario" data-acao="backup-copia-baixar" data-id="${esc(x.id)}">Baixar</button>` : ""}</td></tr>`;
    };
    const linhaAntiga = (f) => `<tr><td>${fmtData(f.name.slice(0, 10))}</td><td>Completa <span class="pequeno muted">(formato anterior)</span></td><td>${etq("verde", "concluído")}</td>
    <td class="num">${esc(fmtTamanho(f.metadata?.size || 0))}</td>
    <td><button type="button" class="btn pequeno secundario" data-acao="backup-baixar" data-arquivo="${esc(`${escola.id}/${f.name}`)}" data-nome="${esc(`ceja-os-${escola.codigo}-${f.name}`)}">Baixar</button></td></tr>`;
    const temCopias = copias.length || antigas.length;
    return shell(
      `${cabecalho("Backup e segurança", esc(escola.nome))}
    <div class="grade grade-4 mb-2">
      ${indicador("Último backup automático", ultimoDia ? fmtData(ultimoDia) : "nenhum", "todo dia às 03h17 · completa aos domingos", atrasado || falhas.length ? "atencao" : "ok")}
      ${indicador("Gestão sem 2º fator", semMfa.length, "direção e coordenação só entram com ele", semMfa.length ? "critico" : "ok")}
      ${indicador("Senhas provisórias", provisorias.length, "ainda não fizeram o 1º acesso", provisorias.length ? "atencao" : "ok")}
      ${indicador("Sem acesso há 60+ dias", parados.length, "avalie desativar", parados.length ? "atencao" : "ok")}
    </div>
    ${problemas.length ? aviso(problemas.some((x) => x.grave) ? "erro" : "alerta", `<strong>A resolver:</strong><ul>${problemas.map((x) => `<li>${esc(x.texto)}</li>`).join("")}</ul>`) : aviso("sucesso", "Nenhuma pendência de proteção.")}
    <section class="cartao"><h2>Backups automáticos</h2>
      <p class="pequeno">Todo dia, de madrugada, o sistema grava uma cópia dos dados da escola (turmas, estudantes, diários, frequência, notas, médias, entregas de provas e auditoria) num depósito privado: <strong>completa aos domingos</strong> e, nos outros dias, <strong>só o que mudou</strong> desde a completa. O botão “Baixar” de qualquer dia entrega um arquivo único com a completa + as alterações daquele dia, isto é, os dados como estavam naquele dia. Ficam guardados os <strong>últimos 7 dias</strong>, uma cópia completa <strong>por semana durante 8 semanas</strong> e uma <strong>por mês durante 13 meses</strong>. Só a direção consegue baixar.</p>
      ${falhas.length ? aviso("alerta", "O backup desta madrugada não terminou. O sistema tenta de novo na próxima madrugada; enquanto isso, use “Baixar cópia completa” abaixo.") : ""}
      ${temCopias ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Data</th><th>Tipo</th><th>Situação</th><th class="num">Tamanho</th><th></th></tr></thead><tbody>
        ${copias.map(linhaCopia).join("")}${antigas.map(linhaAntiga).join("")}
      </tbody></table></div>` : aviso("alerta", "Ainda não há backup automático. O primeiro é gerado na próxima madrugada.")}
      <span id="status-backup-auto" class="status-salvamento" role="status"></span>
      ${execs.error || raiz.error ? aviso("erro", "Não foi possível listar os backups.") : ""}</section>
    <section class="cartao"><h2>Cópia completa agora</h2>
      <p class="pequeno">Gera agora, no seu computador, um arquivo com todos os dados da escola. Guarde em local seguro — por exemplo, numa pasta do Google Drive institucional com acesso restrito à direção. <strong>O arquivo contém dados pessoais de estudantes (LGPD)</strong>: não envie por WhatsApp nem deixe em computadores compartilhados.</p>
      <button type="button" class="btn" data-acao="backup-agora">Baixar cópia completa</button> <span id="status-backup" class="status-salvamento" role="status"></span></section>
    <section class="cartao"><h2>Auditoria íntegra</h2>
      <p class="pequeno">Toda madrugada, os registros do dia anterior recebem um selo calculado sobre o selo da véspera. Se alguém alterar ou apagar um registro antigo, a conferência aponta o dia.${prot.selo ? ` Último selo: <code>${esc(prot.selo.selo.slice(0, 16))}</code> (até ${esc(fmtDataHora(prot.selo.ate))}).` : " O primeiro selo sai na próxima madrugada."}</p>
      <button type="button" class="btn secundario" data-acao="conferir-auditoria">Conferir agora</button> <span id="status-selos" class="status-salvamento" role="status"></span></section>
    <section class="cartao"><h2>Chave de recuperação</h2>
      <p class="pequeno">Devolve o acesso à direção se todos perderem a senha ou o celular. Fica guardada <strong>fora</strong> do sistema. ${prot.chave_em ? `A atual foi criada em ${esc(fmtDataHora(prot.chave_em))}.` : "Ainda não há chave criada."} Se você não sabe onde ela está, gere outra.</p>
      <form data-form="chave-nova"><div id="msg-chave"></div><div class="campo"><label for="ch-senha">Sua senha atual</label><input id="ch-senha" name="senha" type="password" autocomplete="current-password" required></div>
      <button class="btn secundario" type="submit">Gerar nova chave</button></form></section>
    ${cartaoUso(prot)}
    <section class="cartao"><h2>Equipe</h2>
      ${semMfa.length ? `<p><strong>Gestão sem segundo fator (${semMfa.length})</strong> — peça para configurarem o aplicativo autenticador em “Minha conta”:</p>${nomes(semMfa)}` : "<p>Toda a gestão usa segundo fator.</p>"}
      ${provisorias.length ? `<p><strong>Ainda com senha provisória (${provisorias.length})</strong>:</p>${nomes(provisorias)}` : ""}
      ${parados.length ? `<p><strong>Sem acesso há mais de 60 dias (${parados.length})</strong> — se a pessoa saiu da escola, desative em <a href="#/equipe">Equipe e acessos</a>:</p>${nomes(parados)}` : ""}</section>
    <section class="cartao"><h2>Como os dados estão protegidos</h2><ul class="pequeno">
      <li>Cada pessoa só vê o que lhe cabe (professor: as próprias turmas; coordenação: o seu segmento; direção: a escola). A regra está no banco de dados, não só na tela.</li>
      <li>Senhas pessoais, segundo fator obrigatório para direção e coordenação, encerramento da sessão por inatividade e revogação imediata ao desativar alguém. O servidor também encerra a sessão: 12 horas para a gestão, 7 dias para professores e 30 dias para as famílias.</li>
      <li>Toda alteração e exclusão de nota, frequência, aula, avaliação, prova e acesso fica registrada na auditoria, que não pode ser apagada. O primeiro lançamento de chamada e de nota já guarda, no próprio registro, quem lançou e quando.</li>
      <li>Os arquivos das provas ficam no Google Drive, com acesso por pasta. O sistema guarda só o registro da entrega, da devolução e da aprovação.</li>
      <li>Só a escola cria contas; senhas que já vazaram na internet são recusadas.</li>
      <li>Backup automático diário, refeito no mesmo dia se falhar, com cópias semanais por 8 semanas e mensais por 13 meses + cópia completa sob demanda. No plano Pro do Supabase, há também o backup diário do banco inteiro.</li></ul></section>`,
      "seguranca"
    );
  }
  function salvarArquivoLocal(blob, nome) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 2e3);
  }
  async function baixarCopiaAutomatica(id) {
    const st = document.getElementById("status-backup-auto");
    const { data, error } = await sb.from("backup_execucoes").select("id, dia, tipo, base_id, status, total_partes, pasta").eq("id", id).maybeSingle();
    if (error || !data) throw new Error("Cópia não encontrada.");
    const lista = [data];
    if (data.base_id) {
      const b = await sb.from("backup_execucoes").select("id, dia, tipo, base_id, status, total_partes, pasta").eq("id", data.base_id).maybeSingle();
      if (b.error || !b.data || b.data.status !== "concluido") throw new Error("A cópia completa de referência deste dia não está mais disponível.");
      lista.unshift(b.data);
    }
    const caminhos = lista.flatMap((x) => Array.from({ length: x.total_partes }, (_, i) => `${x.pasta}/parte-${doisDig(i + 1)}-de-${doisDig(x.total_partes)}.json.gz`));
    const partes = [];
    for (const [i, c] of caminhos.entries()) {
      st.className = "status-salvamento pendente";
      st.textContent = `Baixando parte ${i + 1} de ${caminhos.length}…`;
      const r = await sb.storage.from("backups").download(c);
      if (r.error) throw erroArmazenamento(r.error);
      partes.push(r.data);
    }
    const blob = new Blob(partes, { type: "application/gzip" });
    salvarArquivoLocal(blob, `ceja-os-${S.ctx.escola.codigo}-${data.dia}.json.gz`);
    await rpc("registrar_documento", { p_tipo: "backup_baixado", p_referencia: data.id }).catch(() => {
    });
    st.className = "status-salvamento ok";
    st.textContent = `Arquivo de ${fmtData(data.dia)} baixado (${fmtTamanho(blob.size)}).`;
  }
  async function baixarCopiaCompleta() {
    const st = document.getElementById("status-backup");
    const tabelas = {};
    for (const [i, t] of TABELAS_BACKUP.entries()) {
      st.className = "status-salvamento pendente";
      st.textContent = `Lendo ${t} (${i + 1}/${TABELAS_BACKUP.length})…`;
      tabelas[t] = await todas(() => sb.from(t).select("*"));
    }
    const conteudo = {
      formato: "ceja-os-backup",
      versao: 1,
      origem: "manual",
      gerado_em: (/* @__PURE__ */ new Date()).toISOString(),
      gerado_por: S.ctx.nome,
      escola: { id: S.ctx.escola.id, codigo: S.ctx.escola.codigo, nome: S.ctx.escola.nome },
      contagens: Object.fromEntries(Object.entries(tabelas).map(([k, v]) => [k, v.length])),
      tabelas
    };
    const blob = new Blob([JSON.stringify(conteudo)], { type: "application/json" });
    salvarArquivoLocal(blob, `ceja-os-${S.ctx.escola.codigo}-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`);
    await rpc("registrar_documento", { p_tipo: "backup_manual", p_referencia: null }).catch(() => {
    });
    st.className = "status-salvamento ok";
    st.textContent = `Cópia gerada: ${Object.values(conteudo.contagens).reduce((s, n) => s + n, 0)} registros, ${fmtTamanho(blob.size)}.`;
  }
  function anoImplantacao() {
    const [a, m] = hoje().split("-").map(Number);
    return m >= 10 ? a + 1 : a;
  }
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const IMPL_FASES = [
    {
      id: "preparacao",
      titulo: "Preparação",
      quando: "Dezembro e início de janeiro",
      objetivo: "Deixar a escola pronta: contrato, regras, calendário e segurança.",
      itens: [
        {
          id: "contrato",
          manual: true,
          quem: "Direção",
          titulo: "Contrato e termo de proteção de dados assinados",
          como: "Contrato de uso do sistema e termo de tratamento de dados (LGPD): a escola é a controladora; o CEJA OS, o operador."
        },
        {
          id: "pontos_focais",
          manual: true,
          quem: "Direção",
          titulo: "Pessoas de referência definidas",
          como: "Uma pessoa da direção e uma da coordenação para tirar dúvidas da equipe e falar com o suporte."
        },
        {
          id: "periodos",
          quem: "Coordenação",
          rota: "#/periodos",
          titulo: "Períodos letivos cadastrados",
          como: "Em Períodos: datas de início e fim de cada trimestre e o prazo de lançamento de notas.",
          auto: (s) => ({ estado: s.periodos >= 2 ? "ok" : s.periodos ? "parcial" : "pendente", detalhe: plural(s.periodos, "período", "períodos") })
        },
        {
          id: "calendario",
          quem: "Coordenação",
          rota: "#/periodos",
          titulo: "Feriados, recessos e eventos no calendário",
          como: "Dias sem aula no calendário não viram chamada pendente no painel.",
          auto: (s) => ({ estado: s.calendario >= 5 ? "ok" : s.calendario ? "parcial" : "pendente", detalhe: plural(s.calendario, "data cadastrada", "datas cadastradas") })
        },
        {
          id: "regra",
          quem: "Coordenação e direção",
          rota: "#/regras",
          titulo: "Regra de avaliação aprovada",
          como: "A coordenação propõe, a direção aprova, com data de vigência. A média é calculada pelo sistema, sem conta à mão.",
          auto: (s) => ({ estado: s.regra_vigente ? "ok" : "pendente", detalhe: s.regra_vigente ? "regra vigente no ano" : "nenhuma regra aprovada para o ano" })
        },
        {
          id: "mfa",
          quem: "Direção e coordenação",
          rota: "#/conta",
          titulo: "Segundo fator ativo para toda a gestão",
          como: "Cada pessoa da direção e da coordenação configura o aplicativo autenticador em Minha conta.",
          auto: (s) => ({
            estado: s.gestao && !s.gestao_sem_mfa ? "ok" : s.gestao > s.gestao_sem_mfa ? "parcial" : "pendente",
            detalhe: `${s.gestao - s.gestao_sem_mfa} de ${s.gestao} com aplicativo autenticador`
          })
        }
      ]
    },
    {
      id: "cadastro",
      titulo: "Cadastro",
      quando: "Janeiro (3 a 4 semanas antes das aulas)",
      objetivo: "Turmas, estudantes, equipe e horários no sistema.",
      itens: [
        {
          id: "turmas",
          quem: "Coordenação",
          rota: "#/turmas",
          titulo: "Turmas do ano criadas",
          como: "Em Turmas e diários: importe a planilha da grade (cria turmas, disciplinas, professores e horários de uma vez) ou cadastre uma a uma.",
          auto: (s) => ({ estado: s.turmas ? "ok" : "pendente", detalhe: plural(s.turmas, "turma", "turmas") })
        },
        {
          id: "estudantes",
          quem: "Secretaria e coordenação",
          rota: "#/estudantes",
          titulo: "Estudantes importados e matriculados",
          como: "Em Estudantes: traga a planilha da secretaria do jeito que ela está. O sistema reconhece as colunas e cria as turmas que faltarem.",
          auto: (s) => ({ estado: s.estudantes ? "ok" : "pendente", detalhe: plural(s.estudantes, "estudante matriculado", "estudantes matriculados") })
        },
        {
          id: "nascimento",
          quem: "Secretaria",
          rota: "#/estudantes",
          titulo: "Datas de nascimento preenchidas",
          como: "Pela LGPD, o responsável de estudante com 18 anos ou mais só vê os dados com autorização. Sem a data, o sistema trata como maior de idade.",
          auto: (s) => ({
            estado: !s.estudantes ? "pendente" : !s.sem_nascimento ? "ok" : s.sem_nascimento < s.estudantes ? "parcial" : "pendente",
            detalhe: s.estudantes ? `${s.estudantes - s.sem_nascimento} de ${s.estudantes} com data de nascimento` : "sem estudantes"
          })
        },
        {
          id: "equipe",
          quem: "Direção",
          rota: "#/equipe",
          soDiretor: true,
          titulo: "Professores e coordenação com acesso",
          como: "Em Equipe e acessos: cadastre por planilha ou uma a uma. Cada pessoa recebe usuário e senha provisória, no cartão impresso.",
          auto: (s) => ({
            estado: s.professores && s.coordenadores ? "ok" : s.professores || s.coordenadores ? "parcial" : "pendente",
            detalhe: `${plural(s.professores, "professor(a)", "professores")} · ${plural(s.coordenadores, "coordenador(a)", "coordenadores")}`
          })
        },
        {
          id: "vinculos",
          quem: "Coordenação",
          rota: "#/turmas",
          titulo: "Cada disciplina com o seu professor",
          como: "Em Turmas e diários: ligue professor, turma e disciplina. É o que define quem lança o quê.",
          auto: (s) => ({
            estado: !s.vinculos ? "pendente" : !s.vinculos_sem_professor ? "ok" : "parcial",
            detalhe: s.vinculos ? `${s.vinculos - s.vinculos_sem_professor} de ${s.vinculos} disciplinas com professor` : "nenhuma disciplina nas turmas"
          })
        },
        {
          id: "horarios",
          quem: "Coordenação",
          rota: "#/grade",
          titulo: "Horários das turmas",
          como: "Em Montar a grade: informe tempos, aulas e bloqueios; o sistema encaixa tudo sem choque. Com o horário, o professor vê a aula de agora e a coordenação vê as chamadas atrasadas em tempo real.",
          auto: (s) => ({
            estado: !s.vinculos ? "pendente" : !s.vinculos_sem_horario ? "ok" : s.vinculos_sem_horario < s.vinculos ? "parcial" : "pendente",
            detalhe: s.vinculos ? `${s.vinculos - s.vinculos_sem_horario} de ${s.vinculos} disciplinas com horário` : "nenhuma disciplina nas turmas"
          })
        }
      ]
    },
    {
      id: "treinamento",
      titulo: "Treinamento",
      quando: "Semana de planejamento",
      objetivo: "Todos sabendo usar antes do primeiro dia de aula.",
      itens: [
        {
          id: "treino_gestao",
          manual: true,
          quem: "Direção e coordenação",
          titulo: "Treinamento da direção e da coordenação (2 h)",
          como: "Painel, avaliações, regras, provas, correções, recados, ocorrências, acessos das famílias, backup e auditoria."
        },
        {
          id: "treino_prof",
          manual: true,
          quem: "Coordenação",
          titulo: "Apresentação para os professores (30 min, no celular)",
          como: "Cada professor entra, troca a senha e faz uma chamada de teste. Vale passar o vídeo de apresentação."
        },
        {
          id: "senhas",
          quem: "Toda a equipe",
          rota: "#/equipe",
          soDiretor: true,
          titulo: "Ninguém mais com senha provisória",
          como: "No primeiro acesso cada pessoa cria a sua senha. Quem esqueceu recebe uma nova da direção.",
          auto: (s) => ({ estado: !s.senha_provisoria ? "ok" : "parcial", detalhe: s.senha_provisoria ? `${plural(s.senha_provisoria, "pessoa", "pessoas")} com senha provisória` : "todas as senhas definidas" })
        },
        {
          id: "primeiro_acesso",
          quem: "Professores",
          rota: "#/equipe",
          soDiretor: true,
          titulo: "Todos os professores já entraram",
          como: "Quem ainda não entrou precisa de ajuda antes do primeiro dia de aula.",
          auto: (s) => ({
            estado: !s.professores ? "pendente" : !s.professores_sem_acesso ? "ok" : s.professores_sem_acesso < s.professores ? "parcial" : "pendente",
            detalhe: s.professores ? `${s.professores - s.professores_sem_acesso} de ${s.professores} já entraram` : "sem professores"
          })
        }
      ]
    },
    {
      id: "familias",
      titulo: "Famílias",
      quando: "1ª e 2ª semanas de aula",
      objetivo: "Pais, responsáveis e estudantes acompanhando pelo celular.",
      itens: [
        {
          id: "comunicado_familias",
          manual: true,
          quem: "Direção",
          titulo: "Comunicado às famílias sobre o portal",
          como: "Bilhete ou reunião de pais: o que a família vê, como entrar e a quem pedir ajuda."
        },
        {
          id: "acessos_familias",
          quem: "Coordenação",
          rota: "#/familias",
          titulo: "Acessos das famílias entregues",
          como: "Em Acessos das famílias: por turma, um a um ou a turma inteira. Os cartões são impressos e entregues em mãos.",
          auto: (s) => {
            const p = pct(s.estudantes_com_familia, s.estudantes);
            return { estado: s.estudantes && p >= 90 ? "ok" : s.estudantes_com_familia ? "parcial" : "pendente", detalhe: `${s.estudantes_com_familia} de ${s.estudantes} estudantes (${p}%)` };
          }
        },
        {
          id: "autorizacoes",
          quem: "Coordenação",
          rota: "#/familias",
          titulo: "Autorizações LGPD em dia",
          como: "Estudante com 18 anos ou mais (ou sem data de nascimento) autoriza o responsável a ver os dados. Registre e guarde o termo assinado.",
          auto: (s) => ({
            estado: !s.estudantes_com_familia ? "pendente" : !s.autorizacoes_pendentes ? "ok" : "parcial",
            detalhe: s.autorizacoes_pendentes ? `${plural(s.autorizacoes_pendentes, "responsável aguardando", "responsáveis aguardando")} autorização` : s.estudantes_com_familia ? "nenhuma pendente" : "ainda sem acessos de famílias"
          })
        },
        {
          id: "primeiro_recado",
          quem: "Direção",
          rota: "#/recados",
          titulo: "Primeiro recado enviado às famílias",
          como: "Uma mensagem de boas-vindas ao portal. A escola vê quem leu.",
          auto: (s) => ({ estado: s.recados ? "ok" : "pendente", detalhe: plural(s.recados, "recado enviado", "recados enviados") })
        }
      ]
    },
    {
      id: "rotina",
      titulo: "Rotina",
      quando: "Durante todo o ano",
      objetivo: "O sistema como parte do dia a dia, com acompanhamento.",
      itens: [
        {
          id: "chamadas",
          quem: "Professores",
          rota: "#/painel",
          titulo: "Chamadas feitas no sistema",
          como: "A chamada é feita durante a aula, no celular. O painel mostra o que está atrasado.",
          auto: (s) => ({ estado: s.chamadas ? "ok" : "pendente", detalhe: plural(s.chamadas, "chamada no ano", "chamadas no ano") })
        },
        {
          id: "backup",
          quem: "Direção",
          rota: "#/seguranca",
          soDiretor: true,
          titulo: "Cópia de segurança em dia",
          como: "Automática todos os dias. Ao fim de cada trimestre, baixe uma cópia completa e guarde em local seguro da escola.",
          auto: (s) => {
            const h = s.ultimo_backup ? (Date.now() - new Date(s.ultimo_backup).getTime()) / 36e5 : Infinity;
            return { estado: h <= 48 ? "ok" : h <= 168 ? "parcial" : "pendente", detalhe: s.ultimo_backup ? `última cópia: ${fmtDataHora(s.ultimo_backup)}` : "nenhuma cópia concluída" };
          }
        },
        {
          id: "acompanhamento",
          manual: true,
          quem: "Coordenação e direção",
          titulo: "Reunião quinzenal de acompanhamento",
          como: "15 minutos com o painel aberto: chamadas atrasadas, aulas sem conteúdo, notas a lançar e frequência baixa."
        },
        {
          id: "canal_suporte",
          manual: true,
          quem: "Direção",
          titulo: "Canal de suporte combinado",
          como: "Quem a equipe procura quando algo não funciona, e como o problema chega ao suporte do CEJA OS."
        }
      ]
    }
  ];
  const IMPL_PRATICAS = [
    { papel: "Professores", itens: [
      "Faça a chamada durante a aula, no celular. Todos começam presentes: só toque em quem faltou.",
      "Registre o conteúdo no mesmo dia. Poucas linhas bastam.",
      "Lance as notas logo depois de corrigir: a média e o painel se atualizam sozinhos.",
      "Coloque as provas na sua pasta do Drive e marque a entrega no sistema até o prazo, com a versão adaptada quando for pedida.",
      "Ocorrências: descreva fatos, sem adjetivos nem diagnósticos. A coordenação revisa antes de chegar à família.",
      "Errou depois do prazo? Peça a correção pelo sistema: nada é apagado, tudo fica registrado."
    ] },
    { papel: "Coordenação", itens: [
      "Abra o painel toda segunda-feira: chamadas atrasadas, aulas sem conteúdo, notas a lançar.",
      "Peça as provas com 3 semanas de antecedência e prazo claro.",
      "Revise as ocorrências no mesmo dia e responda as famílias em até 2 dias úteis.",
      "Decida os pedidos de correção com critério e registre o motivo.",
      "Uma semana antes do fim do trimestre, avise os professores sobre as pendências."
    ] },
    { papel: "Direção", itens: [
      "Aprove a regra de avaliação antes das aulas. Mudança no meio do ano, só com nova versão e data de vigência.",
      "Crie e desative acessos no mesmo dia em que as pessoas entram ou saem da escola.",
      "Uma vez por mês: confira a cópia de segurança e dê uma olhada na auditoria.",
      "Recado para a escola inteira só quando for para todos. O que é de uma turma vai só para a turma.",
      "Mantenha o segundo fator ativo para toda a gestão."
    ] },
    { papel: "Famílias", itens: [
      "Entregue o cartão de acesso em mãos ou na reunião de pais, nunca por foto em grupo.",
      "Explique o que o portal mostra e que “Estou ciente” avisa a escola que a família leu.",
      "Estudante com 18 anos ou mais decide se o responsável vê os dados: registre a autorização com termo assinado.",
      "Perdeu a senha? A coordenação gera uma nova em segundos."
    ] },
    { papel: "Segurança e LGPD", itens: [
      "Dados de estudantes ficam no sistema: evite planilhas soltas e prints em grupos de WhatsApp.",
      "Cada pessoa com o seu acesso. Senha não se empresta.",
      "Ao fim de cada trimestre, guarde a cópia completa em local seguro da escola.",
      "Quem sai da escola tem o acesso desativado no mesmo dia.",
      "Pedidos de pais sobre dados pessoais são respondidos pela direção, em nome da escola."
    ] }
  ];
  const IMPL_RITMO = [
    ["Todo dia", "Professores", "Chamada e conteúdo durante a aula; notas logo depois de corrigir."],
    ["Toda semana", "Coordenação", "Painel às segundas; ocorrências revisadas; famílias respondidas."],
    ["A cada 15 dias", "Coordenação e direção", "Reunião de 15 minutos com o painel aberto."],
    ["Todo mês", "Direção", "Cópia de segurança, auditoria e contas ativas da equipe."],
    ["Fim de cada trimestre", "Toda a escola", "Notas até o prazo, pautas e diários impressos, cópia completa guardada."],
    ["Fim do ano", "Direção e coordenação", "Fechamento, arquivo dos documentos e este roteiro de novo para o ano seguinte."]
  ];
  function avaliarImplantacao(s) {
    const fases = IMPL_FASES.map((f) => {
      const itens = f.itens.map((it) => {
        const m = s.marcas?.[it.id];
        const r = it.manual ? { estado: m?.feito ? "ok" : "pendente", detalhe: "" } : it.auto(s);
        return { ...it, ...r, marca: m };
      });
      return { ...f, itens, ok: itens.filter((x) => x.estado === "ok").length };
    });
    const todos = fases.flatMap((f) => f.itens.map((it) => ({ ...it, fase: f.titulo })));
    return { fases, todos, ok: todos.filter((x) => x.estado === "ok").length, total: todos.length };
  }
  const ROTULO_ESTADO = { ok: ["verde", "Concluído"], parcial: ["amarela", "Em andamento"], pendente: ["cinza", "Pendente"] };
  const ICONE_ESTADO = { ok: "✓", parcial: "◐", pendente: "○" };
  const rotaPermitida = (it) => it.rota && (!it.soDiretor || tem("diretor"));
  async function telaImplantacao(rq) {
    const ano = Number(rq.get("ano")) || anoImplantacao();
    const s = await rpc("implantacao_status", { p_ano: ano });
    const r = avaliarImplantacao(s);
    const proximos = r.todos.filter((x) => x.estado !== "ok").slice(0, 4);
    const item = (it) => `<li class="etapa-impl ${it.estado}">
    <span class="icone-impl" aria-hidden="true">${ICONE_ESTADO[it.estado]}</span>
    <div class="corpo-impl"><div class="linha"><strong>${esc(it.titulo)}</strong> ${etq(...ROTULO_ESTADO[it.estado])}
      <span class="pequeno muted">${it.manual ? "marcado pela gestão" : "conferido no sistema"} · ${esc(it.quem)}</span></div>
      ${it.detalhe ? `<div class="detalhe-impl">${esc(it.detalhe)}</div>` : ""}
      <p class="como-impl">${esc(it.como)}</p>
      ${it.manual && it.marca?.feito ? `<p class="pequeno marca-impl">✓ Marcado por ${esc(it.marca.por || "—")} em ${esc(fmtDataHora(it.marca.em))}${it.marca.obs ? ` — ${esc(it.marca.obs)}` : ""}</p>` : ""}
      <div class="linha nao-imprimir">
        ${rotaPermitida(it) ? `<a class="btn pequeno secundario" href="${it.rota}">Abrir</a>` : ""}
        ${it.manual ? it.marca?.feito ? `<button type="button" class="btn pequeno fantasma" data-acao="impl-desmarcar" data-item="${it.id}" data-ano="${ano}">Desfazer</button>` : `<form data-form="impl-marcar" data-item="${it.id}" data-ano="${ano}" class="linha form-impl"><input name="obs" maxlength="500" aria-label="Observação (opcional)" placeholder="Observação (opcional): data, quem participou…">
              <button class="btn pequeno" type="submit">Marcar como feito</button></form>` : ""}
      </div></div></li>`;
    return shell(
      `${cabecalho(
        `Implantação ${ano}`,
        "Roteiro de boas práticas para começar o ano letivo com o CEJA OS — as etapas com dados são conferidas pelo próprio sistema",
        `<a class="btn" href="#/implantacao/apresentar?ano=${ano}">Apresentar</a> <button type="button" class="btn secundario" data-acao="imprimir">Imprimir</button>`
      )}
    <section class="cartao resumo-impl"><div class="numero-impl"><strong>${pct(r.ok, r.total)}%</strong><span>${r.ok} de ${r.total} etapas concluídas</span></div>
      <meter min="0" max="${r.total}" value="${r.ok}" aria-label="Etapas concluídas">${r.ok} de ${r.total}</meter>
      <ol class="fases-impl">${r.fases.map((f, i) => `<li class="${f.ok === f.itens.length ? "completa" : ""}"><a href="#fase-${f.id}"><b>${i + 1}</b> ${esc(f.titulo)} <span>${f.ok}/${f.itens.length}</span></a></li>`).join("")}</ol>
      ${proximos.length ? `<div class="proximos-impl"><h2>Próximos passos</h2><ul>${proximos.map((x) => `<li><strong>${esc(x.titulo)}</strong> <span class="muted pequeno">· ${esc(x.fase)} · ${esc(x.quem)}</span></li>`).join("")}</ul></div>` : aviso("sucesso", "Todas as etapas concluídas. Bom ano letivo!")}</section>
    ${r.fases.map((f, i) => `<section class="cartao fase-impl" id="fase-${f.id}"><div class="cab-fase"><span class="num-fase">${i + 1}</span>
      <div><h2 class="sem-margem">${esc(f.titulo)}</h2><div class="muted">${esc(f.quando)} · ${esc(f.objetivo)}</div></div><span class="espaco"></span>
      <span class="pequeno"><strong>${f.ok}</strong> de ${f.itens.length}</span></div>
      <ul class="lista-impl">${f.itens.map(item).join("")}</ul></section>`).join("")}
    <section class="cartao"><h2>Boas práticas por papel</h2><div class="grade grade-3 praticas-impl">${IMPL_PRATICAS.map((p) => `<article><h3>${esc(p.papel)}</h3>
      <ul>${p.itens.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></article>`).join("")}</div></section>
    <section class="cartao"><h2>O ritmo da escola com o CEJA OS</h2><div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th></tr></thead>
      <tbody>${IMPL_RITMO.map(([q2, w, o]) => `<tr><td><strong>${esc(q2)}</strong></td><td>${esc(w)}</td><td>${esc(o)}</td></tr>`).join("")}</tbody></table></div></section>
    <p class="pequeno muted">As etapas conferidas no sistema se atualizam sozinhas conforme a escola cadastra e usa. As etapas manuais ficam registradas com quem marcou e quando (e entram na auditoria).</p>`,
      "implantacao"
    );
  }
  async function cartaoImplantacao() {
    const ano = anoImplantacao();
    const r = avaliarImplantacao(await rpc("implantacao_status", { p_ano: ano }));
    if (r.ok === r.total) return "";
    return `<section class="cartao aviso-impl"><div class="linha"><div><h2 class="sem-margem">Implantação ${ano}</h2>
    <span class="muted">${r.ok} de ${r.total} etapas concluídas</span></div><span class="espaco"></span>
    <meter min="0" max="${r.total}" value="${r.ok}" aria-label="Etapas concluídas">${r.ok} de ${r.total}</meter>
    <a class="btn secundario" href="#/implantacao">Ver o roteiro</a></div></section>`;
  }
  async function telaImplantacaoApresentar(rq) {
    const ano = Number(rq.get("ano")) || anoImplantacao();
    const s = await rpc("implantacao_status", { p_ano: ano });
    const r = avaliarImplantacao(s);
    const lista = (itens) => `<ul class="ap-itens">${itens.map((it) => `<li class="${it.estado}"><span class="ap-icone">${ICONE_ESTADO[it.estado]}</span>
    <span><strong>${esc(it.titulo)}</strong>${it.detalhe ? `<small>${esc(it.detalhe)}</small>` : `<small>${esc(it.quem)}</small>`}</span></li>`).join("")}</ul>`;
    const pend = r.todos.filter((x) => x.estado !== "ok");
    const slides = [
      `<div class="ap-capa">${marca(120)}<div class="ap-rotulo">CEJA OS · ${esc(nomeEscola())}</div><h1>Implantação ${ano}</h1>
      <p class="ap-sub">Roteiro para começar o ano letivo com o sistema — e manter o ritmo o ano inteiro.</p>
      <div class="ap-progresso"><strong>${pct(r.ok, r.total)}%</strong><meter min="0" max="${r.total}" value="${r.ok}">${r.ok}</meter><span>${r.ok} de ${r.total} etapas concluídas</span></div></div>`,
      `<div class="ap-rotulo">Como vamos implantar</div><h2>Cinco fases, do contrato à rotina</h2>
      <ol class="ap-fases">${r.fases.map((f, i) => `<li class="${f.ok === f.itens.length ? "completa" : ""}"><b>${i + 1}</b><strong>${esc(f.titulo)}</strong><span>${esc(f.quando)}</span><small>${f.ok} de ${f.itens.length}</small></li>`).join("")}</ol>`,
      ...r.fases.map((f, i) => `<div class="ap-rotulo">Fase ${i + 1} · ${esc(f.quando)}</div><h2>${esc(f.titulo)}</h2><p class="ap-sub">${esc(f.objetivo)}</p>${lista(f.itens)}`),
      `<div class="ap-rotulo">Rotina</div><h2>O ritmo da escola com o CEJA OS</h2>
      <ul class="ap-ritmo">${IMPL_RITMO.map(([q2, w, o]) => `<li><strong>${esc(q2)}</strong><span>${esc(w)}</span><p>${esc(o)}</p></li>`).join("")}</ul>`,
      ...IMPL_PRATICAS.map((p) => `<div class="ap-rotulo">Boas práticas</div><h2>${esc(p.papel)}</h2>
      <ul class="ap-praticas">${p.itens.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`),
      `<div class="ap-rotulo">Próximos passos</div><h2>${pend.length ? "O que falta fazer" : "Tudo pronto!"}</h2>
      ${pend.length ? `<ul class="ap-itens">${pend.slice(0, 6).map((it) => `<li class="${it.estado}"><span class="ap-icone">${ICONE_ESTADO[it.estado]}</span>
        <span><strong>${esc(it.titulo)}</strong><small>${esc(it.fase)} · ${esc(it.quem)}</small></span></li>`).join("")}</ul>
        ${pend.length > 6 ? `<p class="ap-sub">e mais ${pend.length - 6} etapa(s) no roteiro completo.</p>` : ""}` : '<p class="ap-sub">Todas as etapas concluídas. Bom ano letivo!</p>'}`
    ];
    const inicio = Math.min(Math.max(Number(rq.get("s")) || 1, 1), slides.length) - 1;
    S.slideAtual = inicio;
    S.apos = () => mudarSlide(0);
    return `<div class="apresentacao" data-ano="${ano}">
    ${slides.map((h, i) => `<section class="ap-slide" data-slide="${i}" ${i === inicio ? "" : "hidden"} aria-roledescription="slide" aria-label="${i + 1} de ${slides.length}">${h}</section>`).join("")}
    <nav class="ap-controles" aria-label="Controles da apresentação">
      <a class="ap-btn" href="#/implantacao?ano=${ano}">Sair</a>
      <button type="button" class="ap-btn" data-acao="ap-tela-cheia">Tela cheia</button>
      <span class="espaco"></span>
      <button type="button" class="ap-btn" data-acao="ap-anterior" aria-label="Slide anterior">←</button>
      <span class="ap-contador" aria-live="polite">${inicio + 1} / ${slides.length}</span>
      <button type="button" class="ap-btn" data-acao="ap-proximo" aria-label="Próximo slide">→</button>
    </nav></div>`;
  }
  function mudarSlide(delta) {
    const slides = [...document.querySelectorAll(".ap-slide")];
    if (!slides.length) return;
    S.slideAtual = Math.min(Math.max((S.slideAtual || 0) + delta, 0), slides.length - 1);
    slides.forEach((el, i) => el.hidden = i !== S.slideAtual);
    const c = document.querySelector(".ap-contador");
    if (c) c.textContent = `${S.slideAtual + 1} / ${slides.length}`;
    const ano = document.querySelector(".apresentacao")?.dataset.ano;
    history.replaceState(null, "", `#/implantacao/apresentar?ano=${ano}&s=${S.slideAtual + 1}`);
  }
  async function familiaInicio(forcar) {
    if (!S.portalInicio || forcar) S.portalInicio = await rpc("familia_inicio");
    return S.portalInicio;
  }
  function alunoSelecionado(ini, rq) {
    const id = rq.get("aluno") || S.alunoFamilia;
    const a = ini.alunos.find((x) => x.id === id) || ini.alunos[0] || null;
    if (a) S.alunoFamilia = a.id;
    return a;
  }
  const NOMES_DIA = ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
  const TIPO_OCORRENCIA = { disciplinar: ["vermelha", "Disciplinar"], academica: ["amarela", "Acadêmica"], elogio: ["verde", "Elogio"] };
  const fmtMedia = (v) => v === null || v === void 0 ? "—" : fmtNota(v);
  const pctFreq = (fr) => Number(fr?.tempos || 0) ? 100 * (Number(fr.tempos) - Number(fr.faltas || 0)) / Number(fr.tempos) : null;
  function nomeCurto(n) {
    const p = String(n || "").trim().split(/\s+/);
    return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0] || "";
  }
  function seletorAluno(ini, a, rota2) {
    if (ini.alunos.length < 2) return "";
    return `<nav class="chips mb-2" aria-label="Estudante">${ini.alunos.map((x) => {
      const n = x.recados_novos + x.ocorrencias_novas;
      return `<a href="#/${rota2}?aluno=${x.id}" class="chip-nav ${x.id === a.id ? "ativo" : ""}" ${x.id === a.id ? 'aria-current="true"' : ""}>${esc(nomeCurto(x.nome))}${n ? ` <span class="bolinha">${n}</span>` : ""}</a>`;
    }).join("")}</nav>`;
  }
  function semAlunos(ini) {
    return `${ini.aguardando_autorizacao.length ? aviso("alerta", `<strong>Aguardando autorização:</strong> ${esc(ini.aguardando_autorizacao.join(", "))}. Para estudantes com 18 anos ou mais (ou sem data de nascimento cadastrada), o responsável só vê os dados com a autorização do estudante, registrada pela escola (LGPD).`) : ""}
    ${aviso("info", "Nenhum estudante disponível no seu acesso. Procure a secretaria ou a coordenação da escola.")}`;
  }
  function conversaHtml(c, visaoEscola) {
    if (!c.mensagens.length) return "";
    return `<ul class="conversa">${c.mensagens.map((m) => `<li class="${m.de}"><span class="quem">${esc(m.de === "escola" ? m.autor : visaoEscola ? m.autor : "Você")}</span>
    <span class="msg">${esc(m.texto)}</span><span class="quando">${esc(fmtDataHora(m.em))}</span></li>`).join("")}</ul>`;
  }
  function itemFamilia(tipo, r) {
    const novo = !r.conversa.ciente_em;
    const meta = tipo === "recado" ? `${esc(r.autor)} · ${esc(fmtDataHora(r.criado_em))} · ${r.alvo === "turma" ? `Turma ${esc(r.turma || "")}` : r.alvo === "escola" ? "Para toda a escola" : "Recado individual"}` : `${etq(...TIPO_OCORRENCIA[r.tipo])} ${esc(fmtData(r.data))} · ${esc(r.autor)}${r.disciplina ? ` · ${esc(r.disciplina)}` : ""}`;
    const pode = tipo === "ocorrencia" || r.permite_resposta;
    const aberto = novo || S.itemAberto === r.id;
    return `<details class="cartao item-familia ${novo ? "novo" : ""}" ${aberto ? "open" : ""} id="item-${r.id}">
    <summary><span class="titulo-item">${novo ? '<span class="selo-novo">Novo</span> ' : ""}${esc(r.titulo)}</span><span class="meta-item">${meta}</span></summary>
    <div class="corpo-item"><p class="texto-item">${esc(tipo === "recado" ? r.texto : r.descricao)}</p>
    ${tipo === "ocorrencia" && r.providencias ? `<p class="pequeno"><strong>Providências:</strong> ${esc(r.providencias)}</p>` : ""}
    ${conversaHtml(r.conversa)}
    <div class="acoes-item">${novo ? `<button type="button" class="btn" data-acao="familia-ciente" data-tipo="${tipo}" data-id="${r.id}">Estou ciente</button>` : `<span class="pequeno ok-ciente">✓ Você confirmou a leitura em ${esc(fmtDataHora(r.conversa.ciente_em))}</span>`}</div>
    ${pode ? `<form data-form="familia-responder" data-tipo="${tipo}" data-id="${r.id}" class="responder"><div id="msg-resp-${r.id}"></div>
        <label for="resp-${r.id}" class="pequeno"><strong>Responder à escola</strong></label>
        <textarea id="resp-${r.id}" name="texto" rows="2" maxlength="2000" required placeholder="Escreva sua mensagem…"></textarea>
        <button class="btn secundario" type="submit">Enviar mensagem</button></form>` : '<p class="pequeno muted">Este recado é só informativo (não aceita respostas).</p>'}
    </div></details>`;
  }
  async function telaFamiliaInicio(rq) {
    const ini = await familiaInicio(true);
    const ola = `${saudacao()}, ${primeiroNome(S.ctx.nome)}!`;
    if (!ini.alunos.length) return shell(`${cabecalho(ola, esc(fmtLonga(ini.hoje)))}${semAlunos(ini)}`, "familia");
    const a = alunoSelecionado(ini, rq);
    const [d, provas] = await Promise.all([rpc("familia_aluno", { p_aluno: a.id }), rpc("familia_sorteio", { p_aluno: a.id }).catch(() => [])]);
    const tempos = d.disciplinas.reduce((s, x) => s + Number(x.frequencia?.tempos || 0), 0);
    const faltas = d.disciplinas.reduce((s, x) => s + Number(x.frequencia?.faltas || 0), 0);
    const pct2 = tempos ? 100 * (tempos - faltas) / tempos : null;
    const notas = d.disciplinas.flatMap((x) => x.avaliacoes.filter((v) => v.situacao).map((v) => ({ ...v, disciplina: x.disciplina }))).sort((p, q2) => String(q2.data || "").localeCompare(String(p.data || ""))).slice(0, 6);
    const abaixo = d.disciplinas.filter((x) => x.media?.completa && Number(x.media.valor) < Number(d.media_referencia));
    const semAula = d.calendario.filter((c) => c.tipo !== "evento").slice(0, 4);
    return shell(
      `${cabecalho(ola, esc(fmtLonga(ini.hoje)))}
    ${seletorAluno(ini, a, "familia")}
    ${ini.aguardando_autorizacao.length ? aviso("alerta", `Aguardando autorização do estudante: ${esc(ini.aguardando_autorizacao.join(", "))}.`) : ""}
    ${provas.map((x) => cartaoSalaProva(x, ini.hoje)).join("")}
    <section class="cartao cartao-estudante"><strong class="nome-estudante">${esc(a.nome)}</strong>
      <div class="muted">${a.turma ? `Turma ${esc(a.turma.codigo)} · ${esc(a.turma.serie)}` : ""}${d.periodo ? ` · ${esc(d.periodo.nome)}` : ""}</div></section>
    <div class="grade indicadores-familia mb-2">
      ${indicador("Frequência", pct2 === null ? "—" : fmtPct(pct2), `mínimo exigido ${fmtPct(d.frequencia_minima)}`, pct2 !== null && pct2 < Number(d.frequencia_minima) ? "critico" : "ok", `#/familia/frequencia?aluno=${a.id}`)}
      ${indicador("Recados novos", a.recados_novos, a.recados_novos ? "toque para ler" : "nenhum novo", a.recados_novos ? "atencao" : "ok", `#/familia/recados?aluno=${a.id}`)}
      ${indicador("Ocorrências novas", a.ocorrencias_novas, a.ocorrencias_novas ? "toque para ver" : "nenhuma nova", a.ocorrencias_novas ? "atencao" : "ok", `#/familia/ocorrencias?aluno=${a.id}`)}
    </div>
    ${abaixo.length ? aviso("alerta", `Média abaixo de ${esc(fmtNota(d.media_referencia))} em: <strong>${esc(abaixo.map((x) => x.disciplina).join(", "))}</strong>. Vale conversar com a escola sobre como ajudar.`) : ""}
    <section class="cartao"><h2>Últimas notas</h2>
      ${notas.length ? `<ul class="lista-simples">${notas.map((v) => `<li><span><strong>${esc(v.disciplina)}</strong> · ${esc(v.nome)}</span>
        <span class="nota-familia">${v.situacao === "falta" ? etq("amarela", "Faltou") : v.situacao === "dispensado" ? etq("cinza", "Dispensado") : `${esc(fmtNota(v.nota))} <small>de ${esc(fmtNota(v.vale))}</small>`}</span></li>`).join("")}</ul>` : '<p class="muted">Nenhuma nota lançada ainda neste período.</p>'}
      <a class="btn secundario mt-1" href="#/familia/notas?aluno=${a.id}">Ver todas as notas</a></section>
    <section class="cartao"><h2>O que estudou nas últimas aulas</h2>
      ${d.conteudos.length ? `<ul class="lista-simples">${d.conteudos.slice(0, 6).map((c) => `<li class="em-coluna"><span><strong>${esc(c.disciplina)}</strong> · ${esc(fmtDiaCurto(c.data))}</span>
        <span class="conteudo-familia">${esc(c.conteudo || "")}</span></li>`).join("")}</ul>` : '<p class="muted">Nenhum conteúdo registrado ainda.</p>'}</section>
    ${semAula.length ? `<section class="cartao"><h2>Próximos dias sem aula</h2><ul class="lista-simples">${semAula.map((c) => `<li><span>${esc(fmtLonga(c.data))}</span><span>${esc(c.descricao || c.tipo)}</span></li>`).join("")}</ul></section>` : ""}`,
      "familia"
    );
  }
  async function telaFamiliaNotas(rq) {
    const ini = await familiaInicio();
    if (!ini.alunos.length) return shell(`${cabecalho("Notas", "")}${semAlunos(ini)}`, "familia/notas");
    const a = alunoSelecionado(ini, rq);
    const d = await rpc("familia_aluno", { p_aluno: a.id, p_periodo: rq.get("periodo") || null });
    const ref = Number(d.media_referencia);
    const cartao = (x) => {
      const v = x.media?.valor ?? null;
      const cls = v === null ? "" : Number(v) < ref ? "abaixo" : "ok";
      return `<section class="cartao disciplina-familia"><div class="linha"><div><h2 class="sem-margem">${esc(x.disciplina)}</h2>
      <div class="pequeno muted">${x.professor ? `Prof. ${esc(x.professor)}` : ""}</div></div><span class="espaco"></span>
      <div class="media-familia ${cls}"><span class="valor">${esc(fmtMedia(v))}</span><span class="rotulo">${x.media ? x.media.completa ? "média" : "parcial" : "sem notas"}</span></div></div>
      ${x.avaliacoes.length ? `<ul class="lista-simples">${x.avaliacoes.map((av) => `<li><span>${esc(av.nome)} <small class="muted">vale ${esc(fmtNota(av.vale))}${av.data ? ` · ${esc(fmtData(av.data).slice(0, 5))}` : ""}</small></span>
        <span class="nota-familia">${av.situacao === "lancada" ? esc(fmtNota(av.nota)) : av.situacao === "falta" ? etq("amarela", "Faltou") : av.situacao === "dispensado" ? etq("cinza", "Dispensado") : '<span class="muted">aguardando</span>'}</span></li>`).join("")}</ul>` : '<p class="muted pequeno">Nenhuma avaliação neste período.</p>'}</section>`;
    };
    return shell(
      `${cabecalho("Notas", `${esc(a.nome)}${d.periodo ? ` · ${esc(d.periodo.nome)}` : ""}`)}
    ${seletorAluno(ini, a, "familia/notas")}
    ${d.periodos.length > 1 ? `<nav class="chips mb-2" aria-label="Período">${d.periodos.map((p) => `<a href="#/familia/notas?aluno=${a.id}&periodo=${p.id}" class="chip-nav ${p.id === d.periodo?.id ? "ativo" : ""}">${esc(p.nome)}</a>`).join("")}</nav>` : ""}
    <p class="pequeno muted">Média de referência da escola: <strong>${esc(fmtNota(ref))}</strong>. “Parcial” quer dizer que ainda faltam notas do período.</p>
    <div class="grade grade-2">${d.disciplinas.map(cartao).join("") || '<p class="muted">Nenhuma disciplina encontrada.</p>'}</div>`,
      "familia/notas"
    );
  }
  async function telaFamiliaFrequencia(rq) {
    const ini = await familiaInicio();
    if (!ini.alunos.length) return shell(`${cabecalho("Frequência", "")}${semAlunos(ini)}`, "familia/frequencia");
    const a = alunoSelecionado(ini, rq);
    const d = await rpc("familia_aluno", { p_aluno: a.id, p_periodo: rq.get("periodo") || null });
    const min = Number(d.frequencia_minima);
    return shell(
      `${cabecalho("Frequência", `${esc(a.nome)}${d.periodo ? ` · ${esc(d.periodo.nome)}` : ""}`)}
    ${seletorAluno(ini, a, "familia/frequencia")}
    <p class="pequeno muted">Frequência mínima exigida: <strong>${esc(fmtPct(min))}</strong> das aulas de cada disciplina.</p>
    <section class="cartao"><ul class="lista-freq">${d.disciplinas.map((x) => {
        const p = pctFreq(x.frequencia);
        return `<li class="${p !== null && p < min ? "abaixo" : ""}"><div class="linha"><strong>${esc(x.disciplina)}</strong><span class="espaco"></span><strong>${esc(p === null ? "—" : fmtPct(p))}</strong></div>
        <progress max="100" value="${p === null ? 0 : p.toFixed(1)}">${p === null ? "" : fmtPct(p)}</progress>
        <span class="pequeno muted">${Number(x.frequencia?.faltas || 0)} falta(s) em ${Number(x.frequencia?.tempos || 0)} aula(s)${Number(x.frequencia?.justificadas || 0) ? ` · ${Number(x.frequencia.justificadas)} justificada(s)` : ""}</span></li>`;
      }).join("")}</ul></section>
    <section class="cartao"><h2>Faltas recentes</h2>${d.faltas_recentes.length ? `<ul class="lista-simples">${d.faltas_recentes.map((f) => `<li><span>${esc(fmtLonga(f.data))} · ${esc(f.disciplina)}</span>
      ${f.status === "J" ? etq("azul", "Justificada") : etq("amarela", "Falta")}</li>`).join("")}</ul>` : '<p class="muted">Nenhuma falta registrada. 👏</p>'}</section>`,
      "familia/frequencia"
    );
  }
  async function telaFamiliaRecados(rq) {
    const ini = await familiaInicio(true);
    if (!ini.alunos.length) return shell(`${cabecalho("Recados", "")}${semAlunos(ini)}`, "familia/recados");
    const a = alunoSelecionado(ini, rq);
    const lista = await rpc("familia_recados", { p_aluno: a.id });
    return shell(
      `${cabecalho("Recados", `${esc(a.nome)} · toque em “Estou ciente” para avisar a escola que você leu`)}
    ${seletorAluno(ini, a, "familia/recados")}
    ${lista.length ? lista.map((r) => itemFamilia("recado", r)).join("") : '<p class="muted">Nenhum recado ainda.</p>'}`,
      "familia/recados"
    );
  }
  async function telaFamiliaOcorrencias(rq) {
    const ini = await familiaInicio(true);
    if (!ini.alunos.length) return shell(`${cabecalho("Ocorrências", "")}${semAlunos(ini)}`, "familia/ocorrencias");
    const a = alunoSelecionado(ini, rq);
    const lista = await rpc("familia_ocorrencias", { p_aluno: a.id });
    return shell(
      `${cabecalho("Ocorrências", `${esc(a.nome)} · registros disciplinares, acadêmicos e elogios`)}
    ${seletorAluno(ini, a, "familia/ocorrencias")}
    ${lista.length ? lista.map((o) => itemFamilia("ocorrencia", o)).join("") : '<p class="muted">Nenhuma ocorrência registrada.</p>'}`,
      "familia/ocorrencias"
    );
  }
  async function telaFamiliaEscola(rq) {
    const ini = await familiaInicio();
    if (!ini.alunos.length) return shell(`${cabecalho("Horário", "")}${semAlunos(ini)}`, "familia/escola");
    const a = alunoSelecionado(ini, rq);
    const d = await rpc("familia_aluno", { p_aluno: a.id });
    const porDia = agrupar(d.horario, (h) => h.dia);
    return shell(
      `${cabecalho("Horário e escola", `${esc(a.nome)}${a.turma ? ` · Turma ${esc(a.turma.codigo)} · ${esc(TURNOS[a.turma.turno] || a.turma.turno || "")}` : ""}`)}
    ${seletorAluno(ini, a, "familia/escola")}
    <section class="cartao"><h2>Horário da semana</h2>${d.horario.length ? [...porDia.entries()].map(([dia, hs]) => `<h3 class="dia-horario">${esc(NOMES_DIA[dia] || "")}</h3>
      <ul class="lista-simples">${hs.map((h) => `<li><span><strong>${esc(fmtHora(h.inicio))}–${esc(fmtHora(h.fim))}</strong> ${esc(h.disciplina)}</span><span class="muted pequeno">${esc(h.professor || "")}</span></li>`).join("")}</ul>`).join("") : '<p class="muted">Horário ainda não cadastrado.</p>'}</section>
    <section class="cartao"><h2>Professores</h2><ul class="lista-simples">${d.disciplinas.map((x) => `<li><span>${esc(x.disciplina)}</span><span>${esc(x.professor || "—")}</span></li>`).join("")}</ul></section>
    <section class="cartao"><h2>Calendário (próximos meses)</h2>${d.calendario.length ? `<ul class="lista-simples">${d.calendario.map((c) => `<li><span>${esc(fmtLonga(c.data))}</span><span>${esc(c.descricao || "")} ${etq(c.tipo === "evento" ? "azul" : "cinza", c.tipo)}</span></li>`).join("")}</ul>` : '<p class="muted">Nenhum feriado ou evento cadastrado para os próximos meses.</p>'}</section>
    ${d.periodo ? `<p class="pequeno muted">Período atual: ${esc(d.periodo.nome)} (${esc(fmtData(d.periodo.inicio))} a ${esc(fmtData(d.periodo.fim))}).</p>` : ""}`,
      "familia/escola"
    );
  }
  async function turmasDoProfissional() {
    const lista = (await tds()).filter((t) => t.ativo && (leciona(t) || gestor()));
    const m = /* @__PURE__ */ new Map();
    for (const t of lista) if (t.turmas && !m.has(t.turma_id)) m.set(t.turma_id, { id: t.turma_id, codigo: t.turmas.codigo, serie: t.turmas.serie, segmento: t.turmas.segmento });
    return ordenarPor([...m.values()], (t) => t.codigo);
  }
  function painelConversas(tipo, titulo, conversas, podeResponder) {
    return `<section class="cartao destaque-conversas" id="conversas"><div class="linha"><h2 class="sem-margem">Respostas das famílias — ${esc(titulo)}</h2><span class="espaco"></span>
    <a class="btn pequeno fantasma" href="#/${tipo === "recado" ? "recados" : "ocorrencias"}">Fechar</a></div>
    ${conversas.length ? conversas.map((c) => `<div class="conversa-familia"><div class="linha"><strong>${esc(c.nome)}</strong>
      <span class="muted pequeno">${c.tipo === "estudante" ? "estudante" : "responsável"} · ${esc((c.estudantes || []).join(", "))}</span><span class="espaco"></span>
      ${c.conversa.ciente_em ? etq("verde", `ciente ${fmtDataHora(c.conversa.ciente_em)}`) : etq("cinza", "não confirmou a leitura")}</div>
      ${conversaHtml(c.conversa, true)}
      ${podeResponder ? `<form data-form="escola-responder" data-tipo="${tipo}" data-id="${esc(c.item || "")}" data-familia="${c.familia_id}" class="responder"><div id="msg-er-${c.familia_id}"></div>
        <textarea name="texto" rows="2" maxlength="2000" required aria-label="Resposta para ${esc(c.nome)}" placeholder="Responder a ${esc(c.nome)}…"></textarea>
        <button class="btn pequeno" type="submit">Responder</button></form>` : ""}</div>`).join("") : '<p class="muted">Nenhuma família confirmou a leitura ou respondeu ainda.</p>'}</section>`;
  }
  async function carregarAlunosNoSelect(turmaId, destino) {
    const sel = document.querySelector(destino);
    if (!sel) return;
    sel.innerHTML = '<option value="">Carregando…</option>';
    const mats = turmaId ? (await matriculasDaTurma(turmaId)).filter((m) => m.status === "ativa") : [];
    sel.innerHTML = `<option value="">${turmaId ? "Escolha o(a) estudante" : "Escolha a turma primeiro"}</option>${mats.map((m) => `<option value="${m.aluno_id}">${esc(`${m.numero ?? ""} ${nomeAluno(m)}`.trim())}</option>`).join("")}`;
  }
  async function telaRecados(rq) {
    const [lista, turmas] = await Promise.all([rpc("escola_recados"), turmasDoProfissional()]);
    const ver = rq.get("ver");
    let conversas = "";
    const veRespostas = (r) => r.meu || gestor();
    if (ver && lista.some((x) => x.id === ver && veRespostas(x))) {
      const r = lista.find((x) => x.id === ver);
      const cs = (await rpc("escola_conversas", { p_tipo: "recado", p_item: ver })).map((c) => ({ ...c, item: ver }));
      conversas = painelConversas("recado", r ? r.titulo : "recado", cs, !!r && (r.meu || gestor()));
    }
    const destino = (r) => r.alvo === "escola" ? "Toda a escola" : r.alvo === "turma" ? `Turma ${r.turma}` : `Estudante: ${r.aluno}`;
    return shell(
      `${cabecalho("Recados às famílias", "Avisos para a escola, uma turma ou um estudante — a família confirma que leu e pode responder")}
    ${conversas}
    <details class="cartao" ${lista.length && !rq.get("novo") ? "" : "open"}><summary><strong>+ Novo recado</strong></summary>
      <form data-form="recado-publicar" class="mt-1"><div id="msg-recado"></div>
        <fieldset><legend>Para quem?</legend><div class="linha">
          <label class="checks"><input type="radio" name="alvo" value="turma" checked> Turma(s)</label>
          <label class="checks"><input type="radio" name="alvo" value="aluno"> Um estudante</label>
          ${tem("diretor") ? '<label class="checks"><input type="radio" name="alvo" value="escola"> Toda a escola</label>' : ""}</div></fieldset>
        <div class="campo-alvo" data-alvo="turma"><div class="grade grade-4">${turmas.map((t) => `<label class="checks"><input type="checkbox" name="turma_ids" value="${t.id}"> Turma ${esc(t.codigo)} <span class="muted pequeno">${esc(t.serie || "")}</span></label>`).join("") || '<p class="muted">Nenhuma turma no seu acesso.</p>'}</div></div>
        <div class="campo-alvo form-linha" data-alvo="aluno" hidden>
          <div class="campo"><label for="rc-turma">Turma</label><select id="rc-turma" data-carregar-alunos="#rc-aluno">${opcoes([["", "Escolha"], ...turmas.map((t) => [t.id, `Turma ${t.codigo}`])])}</select></div>
          <div class="campo"><label for="rc-aluno">Estudante</label><select id="rc-aluno" name="aluno_id"><option value="">Escolha a turma primeiro</option></select></div></div>
        <div class="campo"><label for="rc-titulo">Assunto</label><input id="rc-titulo" name="titulo" type="text" required minlength="3" maxlength="120" placeholder="ex.: Reunião de pais na sexta"></div>
        <div class="campo"><label for="rc-texto">Recado</label><textarea id="rc-texto" name="texto" rows="5" required maxlength="4000"></textarea></div>
        <label class="checks"><input type="checkbox" name="permite_resposta" value="1" checked> A família pode responder</label>
        <button class="btn" type="submit">Enviar recado</button></form></details>
    <section class="pilha"><h2>Recados enviados</h2>${lista.length ? lista.map((r) => `<article class="cartao recado-escola">
      <div class="linha"><strong>${esc(r.titulo)}</strong><span class="espaco"></span><span class="pequeno muted">${esc(fmtDataHora(r.criado_em))}</span></div>
      <div class="pequeno muted">${esc(destino(r))} · ${esc(r.autor)}${r.permite_resposta ? "" : " · sem respostas"}</div>
      <p class="texto-item">${esc(resumir(r.texto, 260))}</p>
      <div class="linha pequeno">${etq(r.familias && r.cientes >= r.familias ? "verde" : "cinza", `Leram: ${r.cientes} de ${r.familias} família(s)`)}
        ${r.respostas ? etq("azul", `${r.respostas} mensagem(ns)`) : ""}<span class="espaco"></span>
        ${veRespostas(r) ? `<a class="btn pequeno secundario" href="#/recados?ver=${r.id}">Ver leituras e respostas</a>` : ""}</div></article>`).join("") : '<p class="muted">Nenhum recado enviado ainda.</p>'}</section>`,
      "recados"
    );
  }
  const STATUS_OCORRENCIA = { aguardando: ["amarela", "Aguardando revisão"], liberada: ["verde", "Visível para a família"], arquivada: ["cinza", "Arquivada"] };
  async function telaOcorrencias(rq) {
    const filtro = rq.has("status") ? rq.get("status") : gestor() ? "aguardando" : "";
    const [lista, turmas] = await Promise.all([rpc("escola_ocorrencias", { p_status: filtro || null }), turmasDoProfissional()]);
    const ver = rq.get("ver");
    let conversas = "";
    if (ver) {
      const todas2 = filtro ? await rpc("escola_ocorrencias", { p_status: null }) : lista;
      const o = todas2.find((x) => x.id === ver);
      const cs = (await rpc("escola_conversas", { p_tipo: "ocorrencia", p_item: ver })).map((c) => ({ ...c, item: ver }));
      conversas = painelConversas("ocorrencia", o ? `${o.titulo} (${o.aluno.nome})` : "ocorrência", cs, !!o && (o.meu || o.pode_revisar));
    }
    const filtros = [...gestor() ? [["aguardando", "Aguardando revisão"]] : [], ["liberada", "Liberadas"], ["arquivada", "Arquivadas"], ["", "Todas"]];
    const cartao = (o) => `<article class="cartao ocorrencia-escola ${o.status}">
    <div class="linha">${etq(...TIPO_OCORRENCIA[o.tipo])} <strong>${esc(o.titulo)}</strong><span class="espaco"></span>${etq(...STATUS_OCORRENCIA[o.status])}</div>
    <div class="pequeno muted">${esc(o.aluno.nome)}${o.turma ? ` · Turma ${esc(o.turma)}` : ""}${o.disciplina ? ` · ${esc(o.disciplina)}` : ""} · ${esc(fmtData(o.data))} · ${esc(o.autor)}</div>
    <p class="texto-item">${esc(o.descricao)}</p>${o.providencias ? `<p class="pequeno"><strong>Providências:</strong> ${esc(o.providencias)}</p>` : ""}
    ${o.status === "liberada" && o.revisado_por ? `<p class="pequeno muted">Liberada por ${esc(o.revisado_por)} em ${esc(fmtDataHora(o.revisado_em))}</p>` : ""}
    ${o.pode_revisar || o.meu && o.status === "aguardando" ? `<details class="editar-aval"><summary class="btn pequeno fantasma">${o.pode_revisar && o.status === "aguardando" ? "Revisar o texto" : "Editar"}</summary>
      <form data-form="ocorrencia-editar" data-id="${o.id}" class="mt-1"><div class="form-linha">
        <div class="campo"><label>Tipo</label><select name="tipo">${opcoes(Object.entries(TIPO_OCORRENCIA).map(([k, v]) => [k, v[1]]), o.tipo)}</select></div>
        <div class="campo"><label>Título</label><input type="text" name="titulo" value="${esc(o.titulo)}" minlength="3" maxlength="120" required></div></div>
        <div class="campo"><label>Descrição</label><textarea name="descricao" rows="3" minlength="5" maxlength="4000" required>${esc(o.descricao)}</textarea></div>
        <div class="campo"><label>Providências</label><textarea name="providencias" rows="2" maxlength="2000">${esc(o.providencias || "")}</textarea></div>
        <button class="btn pequeno" type="submit">Salvar texto</button></form></details>` : ""}
    <div class="linha mt-1">
      ${o.pode_revisar && o.status === "aguardando" ? `<button type="button" class="btn pequeno" data-acao="ocorrencia-status" data-id="${o.id}" data-status="liberada">Liberar para a família</button>` : ""}
      ${o.pode_revisar && o.status !== "arquivada" ? `<button type="button" class="btn pequeno fantasma" data-acao="ocorrencia-status" data-id="${o.id}" data-status="arquivada">Arquivar</button>` : ""}
      ${o.pode_revisar && o.status === "arquivada" ? `<button type="button" class="btn pequeno fantasma" data-acao="ocorrencia-status" data-id="${o.id}" data-status="aguardando">Reabrir</button>` : ""}
      <span class="espaco"></span>
      ${o.status === "liberada" ? `${etq(o.familias && o.cientes >= o.familias ? "verde" : "cinza", `Família ciente: ${o.cientes} de ${o.familias}`)} ${o.respostas ? etq("azul", `${o.respostas} mensagem(ns)`) : ""}
        <a class="btn pequeno secundario" href="#/ocorrencias?status=${filtro}&ver=${o.id}">Ver respostas</a>` : ""}</div></article>`;
    return shell(
      `${cabecalho("Ocorrências", gestor() ? "Registros disciplinares, acadêmicos e elogios — os registrados por professores chegam aqui para revisão antes de a família ver" : "Registros disciplinares, acadêmicos e elogios — a coordenação revisa antes de a família ver")}
    ${conversas}
    <details class="cartao" ${rq.get("novo") ? "open" : ""}><summary><strong>+ Registrar ocorrência</strong></summary>
      <form data-form="ocorrencia-registrar" class="mt-1"><div id="msg-ocorrencia"></div><div class="form-linha">
        <div class="campo"><label for="oc-turma">Turma</label><select id="oc-turma" data-carregar-alunos="#oc-aluno" required>${opcoes([["", "Escolha"], ...turmas.map((t) => [t.id, `Turma ${t.codigo}`])])}</select></div>
        <div class="campo"><label for="oc-aluno">Estudante</label><select id="oc-aluno" name="aluno_id" required><option value="">Escolha a turma primeiro</option></select></div>
        <div class="campo"><label for="oc-tipo">Tipo</label><select id="oc-tipo" name="tipo">${opcoes(Object.entries(TIPO_OCORRENCIA).map(([k, v]) => [k, v[1]]), "disciplinar")}</select></div>
        <div class="campo"><label for="oc-data">Data</label><input id="oc-data" name="data" type="date" value="${hoje()}" max="${hoje()}" required></div></div>
        <div class="campo"><label for="oc-titulo">Título</label><input id="oc-titulo" name="titulo" type="text" required minlength="3" maxlength="120" placeholder="ex.: Uso do celular durante a prova"></div>
        <div class="campo"><label for="oc-desc">O que aconteceu</label><textarea id="oc-desc" name="descricao" rows="4" required minlength="5" maxlength="4000"></textarea></div>
        <div class="campo"><label for="oc-prov">Providências (opcional)</label><textarea id="oc-prov" name="providencias" rows="2" maxlength="2000"></textarea></div>
        ${gestor() ? '<label class="checks"><input type="checkbox" name="liberar" value="1" checked> Liberar para a família agora</label>' : '<p class="pequeno muted">A coordenação revisa o texto e libera para a família.</p>'}
        <button class="btn" type="submit">Registrar</button></form></details>
    <nav class="chips mb-2" aria-label="Filtrar">${filtros.map(([v, r]) => `<a class="chip-nav ${filtro === v ? "ativo" : ""}" href="#/ocorrencias?status=${v}">${esc(r)}</a>`).join("")}</nav>
    ${lista.length ? lista.map(cartao).join("") : '<p class="muted">Nenhuma ocorrência aqui.</p>'}`,
      "ocorrencias"
    );
  }
  let credenciaisFamilia = null;
  function enderecoSite() {
    return CFG.endereco || (location.protocol === "file:" || !location.origin || location.origin === "null" ? "arquivo CEJA-OS.html" : location.origin + location.pathname);
  }
  function cartoesFamilia(c) {
    return `<section class="cartao cartoes-familia" aria-live="polite">
    <div class="linha nao-imprimir"><h2 class="sem-margem">${esc(c.titulo)} (${c.contas.length})</h2><span class="espaco"></span>
      ${c.contas.length ? '<button type="button" class="btn" data-acao="imprimir-cartoes">Imprimir cartões</button>' : ""}</div>
    ${c.contas.length ? '<p class="pequeno nao-imprimir">Entregue cada cartão só à própria família. As senhas provisórias não ficam guardadas e não serão mostradas de novo; no primeiro acesso a pessoa cria a senha dela.</p>' : ""}
    <div class="grade-cartoes">${c.contas.map((x) => `<div class="cartao-acesso"><div class="ca-cab">${marca(30)}<strong>${esc(nomeEscola())}</strong></div>
      <div class="ca-titulo">${x.tipo === "estudante" ? "Acesso do(a) estudante" : "Acesso do(a) responsável"}</div>
      ${x.aluno ? `${x.responsavel ? `<div>${esc(x.responsavel)}</div>` : ""}<div class="ca-aluno">${esc(x.aluno)}${x.turma ? ` · ${esc(x.turma)}` : ""}</div>` : `<div class="ca-aluno">${esc(x.nome || "")}</div>`}
      <dl><dt>Endereço</dt><dd>${esc(enderecoSite())}</dd>
      <dt>Usuário</dt><dd><code>${esc(x.usuario)}</code></dd><dt>Senha provisória</dt><dd><code>${esc(x.senha_provisoria)}</code></dd></dl>
      <div class="ca-rodape">Notas, frequência, recados e ocorrências. No primeiro acesso, crie a sua senha.</div>
      ${x.aviso ? `<div class="ca-aviso nao-imprimir">${esc(x.aviso)}</div>` : ""}</div>`).join("")}</div>
    ${c.ignoradas?.length ? `<details class="nao-imprimir mt-1" open><summary>${c.ignoradas.length} estudante(s) ficaram sem acesso criado</summary><ul class="pequeno">${c.ignoradas.map((i) => `<li>${esc(i.aluno)} — ${esc(i.motivo)}</li>`).join("")}</ul></details>` : ""}</section>`;
  }
  function situacaoFamilia(c) {
    if (!c.ativo) return etq("cinza", "desativado");
    if (c.deve_trocar_senha) return etq("amarela", "aguardando 1º acesso");
    return `${etq("verde", "ativo")}${c.ultimo_acesso ? ` <span class="muted pequeno">último acesso ${esc(fmtDataHora(c.ultimo_acesso))}</span>` : ""}`;
  }
  const acoesContaFamilia = (c) => `<button type="button" class="btn pequeno fantasma" data-acao="familia-senha" data-user="${c.user_id}">Nova senha</button>
  <button type="button" class="btn pequeno fantasma" data-acao="familia-ativar" data-user="${c.user_id}" data-ativo="${c.ativo ? 0 : 1}">${c.ativo ? "Desativar" : "Reativar"}</button>`;
  async function telaFamiliasAcessos(rq) {
    const turmas = await turmasDoProfissional();
    const tid = rq.get("turma") || turmas[0]?.id;
    const lista = tid ? await rpc("familia_acessos_turma", { p_turma: tid }) : [];
    const cred = credenciaisFamilia;
    credenciaisFamilia = null;
    const linha = (x) => {
      const idade = x.aluno.maior === null ? etq("amarela", "sem data de nascimento") : x.aluno.maior ? etq("azul", "18 anos ou mais") : "";
      return `<tr><td class="num">${x.numero ?? ""}</td><td class="nome"><strong>${esc(x.aluno.nome)}</strong><br><span class="pequeno muted">${x.aluno.matricula ? `matrícula ${esc(x.aluno.matricula)}` : ""}</span> ${idade}</td>
      <td>${x.estudante ? `<code>${esc(x.estudante.usuario)}</code> ${situacaoFamilia(x.estudante)}<div class="linha mt-1">${acoesContaFamilia(x.estudante)}</div>` : `<button type="button" class="btn pequeno secundario" data-acao="familia-criar" data-aluno="${x.aluno.id}">Criar acesso</button>`}</td>
      <td>${x.responsaveis.map((r) => `<div class="resp-familia"><strong>${esc(r.nome)}</strong>${r.parentesco ? ` <span class="muted pequeno">(${esc(r.parentesco)})</span>` : ""} · <code>${esc(r.usuario)}</code> ${situacaoFamilia(r)}
          ${!r.liberado ? `<div>${etq("vermelha", "sem acesso aos dados: precisa da autorização do estudante")} <button type="button" class="btn pequeno" data-acao="familia-autorizar" data-user="${r.user_id}" data-aluno="${x.aluno.id}" data-v="1">Registrar autorização</button></div>` : r.autorizado_maior ? `<div class="pequeno">${etq("azul", "autorizado pelo estudante")} <button type="button" class="btn-link" data-acao="familia-autorizar" data-user="${r.user_id}" data-aluno="${x.aluno.id}" data-v="0">revogar</button></div>` : ""}
          <div class="linha">${acoesContaFamilia(r)}</div></div>`).join("")}
        <details class="mt-1"><summary class="btn pequeno secundario">+ Responsável</summary>
          <form data-form="familia-criar-resp" data-aluno="${x.aluno.id}" class="mt-1"><div class="form-linha">
            <div class="campo"><label>Nome do(a) responsável</label><input type="text" name="nome" required minlength="3" maxlength="120"></div>
            <div class="campo"><label>Parentesco</label><input type="text" name="parentesco" maxlength="40" placeholder="mãe, pai, avó…"></div></div>
            ${x.aluno.maior !== false ? '<label class="checks"><input type="checkbox" name="autorizado_maior" value="1"> O(a) estudante autorizou o responsável a ver os dados (obrigatório para 18 anos ou mais — LGPD)</label>' : ""}
            <button class="btn pequeno" type="submit">Criar acesso do responsável</button></form>
          <form data-form="familia-vincular" data-aluno="${x.aluno.id}" class="linha mt-1"><input type="text" name="usuario" placeholder="ou usuário já cadastrado (irmãos)" aria-label="Usuário de responsável já cadastrado" maxlength="40" required>
            <button class="btn pequeno fantasma" type="submit">Vincular</button></form></details></td></tr>`;
    };
    return shell(
      `${cabecalho("Acessos das famílias", "Contas dos responsáveis e dos estudantes para o portal: notas, frequência, recados e ocorrências")}
    ${cred ? cartoesFamilia(cred) : ""}
    <div class="linha mb-2"><label class="linha"><span class="rotulo-campo">Turma</span><select data-ir-param="#/familias" data-param="turma">${opcoes(turmas.map((t) => [t.id, `Turma ${t.codigo}${t.serie ? ` · ${t.serie}` : ""}`]), tid)}</select></label>
      <span class="espaco"></span>${tid ? `<button type="button" class="btn secundario" data-acao="familia-lote" data-turma="${tid}" data-tipo="responsavel">Criar acessos dos responsáveis</button>
      <button type="button" class="btn secundario" data-acao="familia-lote" data-turma="${tid}" data-tipo="estudante">Criar acessos dos estudantes</button>` : ""}</div>
    ${aviso("info", `A família entra no mesmo endereço do sistema com o usuário e a senha do cartão. Estudantes com 18 anos ou mais (ou sem data de nascimento cadastrada): o responsável só vê os dados com a autorização do estudante (LGPD).`)}
    ${lista.length ? `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Nº</th><th>Estudante</th><th>Acesso do estudante</th><th>Responsáveis</th></tr></thead><tbody>${lista.map(linha).join("")}</tbody></table></div>` : '<p class="muted">Nenhum estudante ativo nesta turma.</p>'}`,
      "familias"
    );
  }
  const semAcesso = () => shell(`<div class="cartao"><h1>Acesso não permitido</h1><p>Esta área não está disponível para o seu perfil.</p><a class="btn" href="#/">Voltar ao início</a></div>`);
  const naoEncontrado = () => shell(`<div class="cartao"><h1>Não encontrado</h1><p>O endereço não existe ou o registro não está disponível para o seu acesso.</p><a class="btn" href="#/">Ir para o início</a></div>`);
  // ---- Sorteio de salas ------------------------------------------------------------------
  const HORARIOS_PROVA = { teste: ["Teste (7h40 às 9h40)", "07:40", "09:40"], prova: ["Prova (7h40 às 9h20)", "07:40", "09:20"], simulado: ["Simulado (7h40 às 10h40)", "07:40", "10:40"] };
  const STATUS_SORTEIO = { rascunho: ["amarela", "Falta aprovar"], aprovado: ["verde", "Aprovado"], cancelado: ["cinza", "Cancelado"] };
  const LETRA_VERSAO = ["", "A", "B", "C"];
  const chaveSerie = (t) => `${t.segmento}|${t.serie || ""}`;
  const faixaHora = (i, f) => `${fmtHora(i)}–${fmtHora(f)}`;
  const nLugares = (sala) => [...sala.mapa].filter((x) => x === "1").length;
  function proximoDiaUtil(d, semAula) {
    let x = somarDias(d, 1);
    for (let i = 0; i < 30 && (diaSemana(x) > 5 || semAula.has(x)); i++) x = somarDias(x, 1);
    return x;
  }
  function cartaoSalaProva(x, hj) {
    const quando = x.data === hj ? "Hoje tem prova" : "Amanhã tem prova";
    return `<section class="cartao cartao-sala-prova"><span class="rotulo-agora">${quando} · ${esc(fmtLonga(x.data))}</span>
      <span class="sala-grande">${esc(x.sala)}</span>
      <span class="detalhe-agora">${esc(x.titulo)} · das ${esc(fmtHora(x.inicio))} às ${esc(fmtHora(x.fim))}</span>
      <span>Chegue até <strong>${esc(fmtHora(x.chegada))}</strong>. O seu lugar na sala estará na lista da porta, na hora da prova.</span></section>`;
  }
  function cartaoFiscal(lista) {
    if (!lista.length) return "";
    const hj = hoje();
    return `<section class="cartao cartao-fiscal"><h2>Você fiscaliza prova</h2><ul class="lista-simples">${lista.map((x) => `<li><span><strong>${x.data === hj ? "Hoje" : "Amanhã"}, ${esc(faixaHora(x.inicio, x.fim))}</strong> · ${esc(x.sala.nome)}</span><span>${esc(x.titulo)}</span></li>`).join("")}</ul>
      <a class="btn secundario mt-1" href="#/sorteio">Ver a sala</a></section>`;
  }
  // mapa: desenha a sala vista de quem está de frente para o quadro (fileira 1 é a da frente)
  function mapaSala(sala, ocupados) {
    let h = "";
    for (let f = 1; f <= sala.fileiras; f++) for (let c = 1; c <= sala.colunas; c++) {
      if (sala.mapa[(f - 1) * sala.colunas + c - 1] !== "1") h += '<span class="carteira vazio" aria-hidden="true"></span>';
      else {
        const o = ocupados.get(`${f}-${c}`);
        h += `<span class="carteira ${o ? `ocupada serie-${o.cor}` : ""}"><b>${Sorteio.lugarTexto(f, c)}</b>${o ? `<span class="quem">${esc(nomeCurto(o.nome))}</span><small>${esc(o.turma)}${o.versao ? ` · ${LETRA_VERSAO[o.versao]}` : ""}</small>` : "<small>livre</small>"}</span>`;
      }
    }
    return `<div class="quadro-sala">Quadro</div><div class="mapa-sala colunas-${sala.colunas}">${h}</div>`;
  }
  const coresSeries = (series) => new Map([...new Set(series)].sort().map((x, i) => [x, i % 6 + 1]));
  function legendaSeries(cores) {
    return `<p class="legenda-series pequeno">${[...cores].map(([k, i]) => `<span><i class="serie-${i}"></i>${esc(k.split("|").pop() || k)}</span>`).join("")}</p>`;
  }
  async function telaSorteio(rq) {
    const agenda = tem("professor") ? await rpc("sorteio_fiscal_agenda") : [];
    const blocoFiscal = agenda.map((x) => {
      const cores = coresSeries((x.lugares || []).map((l) => l.serie || ""));
      const oc = new Map((x.lugares || []).map((l) => [`${l.fileira}-${l.coluna}`, { nome: l.nome, turma: l.turma, versao: x.versoes > 1 ? l.versao : 0, cor: cores.get(l.serie || "") }]));
      return `<section class="cartao"><h2>${x.data === hoje() ? "Hoje" : "Amanhã"} você fiscaliza: ${esc(x.sala.nome)}</h2>
      <p>${esc(x.titulo)} · ${esc(fmtLonga(x.data))} · seu horário: <strong>${esc(faixaHora(x.inicio, x.fim))}</strong></p>
      ${x.lugares ? `${legendaSeries(cores)}<div class="mapa-rolagem">${mapaSala(x.sala, oc)}</div>` : aviso("info", "O mapa com os lugares aparece aqui no dia da prova.")}</section>`;
    }).join("");
    if (!gestor()) return shell(`${cabecalho("Fiscalização de provas", "As salas em que você fiscaliza aparecem aqui um dia antes")}${blocoFiscal || '<section class="cartao"><p class="muted">Você não tem fiscalização marcada para hoje nem para amanhã.</p></section>'}`, "sorteio");
    const [b, salas, turmas, lista] = await Promise.all([
      base(),
      q(sb.from("prova_salas").select("*").eq("ativa", true)),
      q(sb.from("turmas").select("id, codigo, serie, segmento, ano")),
      q(sb.from("sorteios").select("id, data, titulo, chegada, inicio, fim, versoes, disciplina_ids, turma_ids, salas, status").order("data", { ascending: false }).order("criado_em", { ascending: false }).limit(60))
    ]);
    const ss = ordenarPor(salas, (x) => x.nome);
    const ano = Math.max(...turmas.map((t) => t.ano), 0);
    const ts = ordenarPor(turmas.filter((t) => t.ano === ano), (t) => t.codigo);
    const m = porId(lista, rq.get("modelo")) || lista.find((x) => x.status !== "cancelado") || null;
    const refazer = rq.get("refazer") === "1" && m;
    let data = refazer ? m.data : proximoDiaUtil(m && m.data >= hoje() ? m.data : hoje(), b.semAula);
    const discs = [...b.disciplinas];
    const marcadas = (x, id) => m ? x.includes(id) : false;
    const futuros = lista.filter((x) => x.data >= hoje()).reverse(), antigos = lista.filter((x) => x.data < hoje());
    const linha = (x) => `<tr><td>${esc(DIAS_CURTOS[diaSemana(x.data)])}, ${esc(fmtData(x.data))}</td><td>${esc(x.titulo)}</td><td>${esc(faixaHora(x.inicio, x.fim))}</td><td>${x.salas.length}</td><td>${etq(...STATUS_SORTEIO[x.status])}</td><td><a class="btn pequeno ${x.status === "rascunho" ? "" : "secundario"}" href="#/sorteio/ver/${x.id}">${x.status === "rascunho" ? "Conferir e aprovar" : "Abrir"}</a></td></tr>`;
    const tabela = (l) => `<div class="tabela-rolagem"><table class="tabela"><thead><tr><th>Dia</th><th>Prova</th><th>Horário</th><th>Salas</th><th>Situação</th><th></th></tr></thead><tbody>${l.map(linha).join("")}</tbody></table></div>`;
    const tipo = m ? Object.keys(HORARIOS_PROVA).find((k) => HORARIOS_PROVA[k][2] === fmtHora(m.fim)) || "teste" : "teste";
    return shell(
      `${cabecalho("Sorteio de salas", "Um sorteio novo para cada dia de prova. O estudante vê a sala um dia antes, no aplicativo; o lugar, só na porta.", `<a class="btn secundario" href="#/sorteio/salas">Salas e carteiras (${ss.length})</a>`)}
    ${blocoFiscal}
    ${futuros.length ? `<section class="cartao"><h2>Próximas provas</h2>${tabela(futuros)}</section>` : ""}
    ${!ss.length ? `<section class="cartao"><h2>Comece pelas salas</h2><p>Cadastre as salas de prova e as carteiras de cada uma. Só é preciso fazer uma vez.</p><a class="btn" href="#/sorteio/salas">Cadastrar salas</a></section>` : `<section class="cartao" id="novo-sorteio"><h2>${refazer ? "Refazer o sorteio" : "Novo sorteio"}</h2>
      <form data-form="sorteio-fazer"><div id="msg-sorteio"></div>
        <div class="form-linha">
          <div class="campo"><label for="so-data">Dia da prova</label><input id="so-data" name="data" type="date" required min="${esc(hoje())}" value="${esc(data)}"></div>
          <div class="campo"><label for="so-titulo">Nome da prova</label><input id="so-titulo" name="titulo" type="text" required minlength="3" maxlength="80" value="${esc(refazer ? m.titulo : "")}" placeholder="ex.: Teste de Física"></div>
          <div class="campo"><label for="so-tipo">Tipo</label><select id="so-tipo" data-tipo-prova>${opcoes(Object.entries(HORARIOS_PROVA).map(([k, v]) => [k, v[0]]), tipo)}</select></div>
          <div class="campo"><label for="so-versoes">Versões da prova</label><select id="so-versoes" name="versoes">${opcoes([["1", "1 (uma só por série)"], ["2", "2 (A e B)"], ["3", "3 (A, B e C)"]], m ? m.versoes : 1)}</select></div></div>
        <div class="form-linha">
          <div class="campo"><label for="so-chegada">Chegada</label><input id="so-chegada" name="chegada" type="time" required value="${esc(m ? fmtHora(m.chegada) : "07:20")}"></div>
          <div class="campo"><label for="so-inicio">Início</label><input id="so-inicio" name="inicio" type="time" required value="${esc(m ? fmtHora(m.inicio) : "07:40")}"></div>
          <div class="campo"><label for="so-fim">Fim</label><input id="so-fim" name="fim" type="time" required value="${esc(m ? fmtHora(m.fim) : "09:40")}"></div></div>
        <fieldset><legend>Turmas que fazem a prova</legend><div class="grade grade-4">${ts.map((t) => `<label class="checks"><input type="checkbox" name="turma_ids" value="${t.id}" ${marcadas(m?.turma_ids, t.id) ? "checked" : ""}> ${esc(t.codigo)} <span class="muted pequeno">${esc(t.serie || "")}</span></label>`).join("")}</div></fieldset>
        <fieldset><legend>Disciplinas da prova</legend><p class="pequeno muted">Quem ensina estas disciplinas não entra como fiscal.</p><div class="grade grade-4">${discs.map((d) => `<label class="checks"><input type="checkbox" name="disciplina_ids" value="${d.id}" ${refazer && m.disciplina_ids.includes(d.id) ? "checked" : ""}> ${esc(d.nome)}</label>`).join("")}</div></fieldset>
        <fieldset><legend>Salas</legend><div class="grade grade-4">${ss.map((x) => `<label class="checks"><input type="checkbox" name="sala_ids" value="${x.id}" ${!m || m.salas.some((y) => y.id === x.id) ? "checked" : ""}> ${esc(x.nome)} <span class="muted pequeno">${nLugares(x)} carteiras</span></label>`).join("")}</div></fieldset>
        <button class="btn grande" type="submit">Sortear salas e lugares</button></form></section>`}
    ${antigos.length ? `<details class="cartao"><summary><strong>Sorteios anteriores (${antigos.length})</strong></summary><div class="mt-1">${tabela(antigos)}</div></details>` : ""}`,
      "sorteio"
    );
  }
  async function fazerSorteio(f) {
    const d = dados(f), turma_ids = valores(f, "turma_ids"), sala_ids = valores(f, "sala_ids"), disciplina_ids = valores(f, "disciplina_ids");
    if (!turma_ids.length) throw new ErroUsuario("Marque as turmas que fazem a prova.");
    if (!sala_ids.length) throw new ErroUsuario("Marque as salas.");
    if (!disciplina_ids.length) throw new ErroUsuario("Marque a disciplina da prova. É ela que define quem não pode fiscalizar.");
    const [turmas, salas, mats, vinc, ant] = await Promise.all([
      q(sb.from("turmas").select("id, serie, segmento").in("id", turma_ids)),
      q(sb.from("prova_salas").select("id, nome, fileiras, colunas, mapa").in("id", sala_ids)),
      todas(() => sb.from("matriculas").select("id, turma_id, inicio, fim, status").in("turma_id", turma_ids).eq("status", "ativa")),
      tds(),
      q(sb.from("sorteios").select("id, data").lt("data", d.data).eq("status", "aprovado").order("data", { ascending: false }).limit(1))
    ]);
    const anterior = ant.length ? Object.fromEntries((await todas(() => sb.from("sorteio_lugares").select("matricula_id, sala_id").eq("sorteio_id", ant[0].id))).map((l) => [l.matricula_id, l.sala_id])) : {};
    const alunos = mats.filter((m) => vigenteNa(m, d.data)).map((m) => ({ id: m.id, serie: chaveSerie(porId(turmas, m.turma_id)) }));
    const semente = Sorteio.novaSemente();
    const r = Sorteio.sortear({ alunos, salas, versoes: Number(d.versoes), semente, anterior });
    if (r.erro) throw new ErroUsuario(r.erro);
    const ativos = vinc.filter((t) => t.ativo && t.professor_id);
    const impedidos = ativos.filter((t) => disciplina_ids.includes(t.disciplina_id)).map((t) => t.professor_id);
    const daProva = ativos.filter((t) => turma_ids.includes(t.turma_id));
    const hor = daProva.length ? await q(sb.from("horarios").select("td_id, inicio, fim").in("td_id", daProva.map((t) => t.id)).eq("dia", diaSemana(d.data))) : [];
    const fiscais = Sorteio.sortearFiscais({ horarios: hor.map((h) => ({ ...h, professor_id: porId(daProva, h.td_id).professor_id })), impedidos, salas, inicio: d.inicio, fim: d.fim, semente });
    const id = await rpc("sorteio_salvar", { p: { data: d.data, titulo: d.titulo, chegada: d.chegada, inicio: d.inicio, fim: d.fim, versoes: Number(d.versoes), semente, turma_ids, sala_ids, disciplina_ids, lugares: r.lugares, fiscais } });
    sucesso("Sorteio feito. Confira as salas e aprove.", `#/sorteio/ver/${id}`);
  }
  async function telaSorteioVer(id) {
    const s = (await q(sb.from("sorteios").select("*").eq("id", id)))[0];
    if (!s) throw new ErroUsuario("Sorteio não encontrado ou fora do seu acesso.", "NAO_ENCONTRADO");
    const [b, lugares, fiscais, profs, vinc] = await Promise.all([
      base(),
      todas(() => sb.from("sorteio_lugares").select("matricula_id, sala_id, fileira, coluna, versao, matriculas(numero, turmas(codigo, serie, segmento), alunos(nome))").eq("sorteio_id", id)),
      q(sb.from("sorteio_fiscais").select("id, sala_id, inicio, fim, professor_id").eq("sorteio_id", id).order("inicio")),
      q(sb.from("perfis").select("id, nome, papeis, ativo").order("nome")),
      tds()
    ]);
    const impedidos = new Set(vinc.filter((t) => t.ativo && s.disciplina_ids.includes(t.disciplina_id)).map((t) => t.professor_id));
    const podem = profs.filter((p) => p.ativo && p.papeis.includes("professor") && !impedidos.has(p.id));
    const cores = coresSeries(lugares.map((l) => chaveSerie(l.matriculas.turmas)));
    const conf = Sorteio.conferir(lugares, lugares.map((l) => ({ id: l.matricula_id, serie: chaveSerie(l.matriculas.turmas) })));
    const semFiscal = fiscais.filter((x) => !x.professor_id).length;
    const editavel = s.status !== "cancelado" && s.data >= hoje();
    const nomesDisc = b.disciplinas.filter((d) => s.disciplina_ids.includes(d.id)).map((d) => d.nome).join(", ");
    const nomeProf = (p) => p ? porId(profs, p)?.nome || "Professor(a)" : "Coordenação";
    const meta = `${fmtLonga(s.data)} · ${s.titulo} · ${faixaHora(s.inicio, s.fim)}`;
    const blocos = s.salas.map((sala) => {
      const ls = ordenarPor(lugares.filter((l) => l.sala_id === sala.id), (l) => l.matriculas.alunos?.nome);
      const oc = new Map(ls.map((l) => [`${l.fileira}-${l.coluna}`, { nome: l.matriculas.alunos?.nome, turma: l.matriculas.turmas.codigo, versao: s.versoes > 1 ? l.versao : 0, cor: cores.get(chaveSerie(l.matriculas.turmas)) }]));
      const fs = fiscais.filter((x) => x.sala_id === sala.id);
      return { sala, ls, oc, fs };
    });
    const tela = blocos.map(({ sala, ls, oc, fs }) => `<section class="cartao nao-imprimir"><h2 class="titulo-contador">${esc(sala.nome)} <span class="contador">${ls.length} de ${nLugares(sala)} lugares</span></h2>
      <div class="mapa-rolagem">${mapaSala(sala, oc)}</div>
      <h3>Fiscais</h3><div class="form-linha">${fs.map((x) => `<div class="campo"><label for="fi-${x.id}">${esc(faixaHora(x.inicio, x.fim))}</label>${editavel ? `<select id="fi-${x.id}" data-fiscal="${x.id}">${opcoes([["", "Coordenação"], ...podem.map((p) => [p.id, p.nome])], x.professor_id)}</select>` : `<span>${esc(nomeProf(x.professor_id))}</span>`}</div>`).join("")}</div></section>`).join("");
    const cab = (sala, t) => `<header class="cab-doc">${marca(56)}<div><div class="inst">${esc(nomeEscola())}</div><div class="titulo-doc">${esc(t)}</div><div>${esc(meta)}</div></div><div class="sala-impressa">${esc(sala.nome)}</div></header>`;
    const papel = blocos.filter((x) => x.ls.length).map(({ sala, ls, oc, fs }) => `<article class="documento folha-sala">${cab(sala, "Lista da porta")}
      <ol class="lista-porta">${ls.map((l) => `<li><span>${esc(l.matriculas.alunos?.nome)}</span><span>${esc(l.matriculas.turmas.codigo)}</span><b>${Sorteio.lugarTexto(l.fileira, l.coluna)}</b></li>`).join("")}</ol>
      <p class="pequeno">A letra é a coluna, contada da esquerda para a direita de quem olha o quadro. O número é a fileira: 1 é a da frente.</p></article>
      <article class="documento folha-sala">${cab(sala, "Mapa do fiscal")}<p class="fiscais-impressos">${fs.map((x) => `<span><b>${esc(faixaHora(x.inicio, x.fim))}</b> ${esc(nomeProf(x.professor_id))}</span>`).join("")}</p>
      ${legendaSeries(cores)}${mapaSala(sala, oc)}<p class="linha-ausentes">Ausentes: </p></article>`).join("");
    const botoes = `${s.status === "rascunho" && s.data >= hoje() ? `<button type="button" class="btn" data-acao="sorteio-aprovar" data-id="${s.id}">Aprovar</button> <a class="btn secundario" href="#/sorteio?modelo=${s.id}&refazer=1">Sortear de novo</a>` : ""}
      ${s.status === "aprovado" ? `<button type="button" class="btn" data-acao="imprimir">Imprimir listas e mapas</button> <a class="btn secundario" href="#/sorteio?modelo=${s.id}">Sortear o próximo dia</a>` : ""}
      ${editavel ? `<button type="button" class="btn perigo" data-acao="sorteio-cancelar" data-id="${s.id}" data-status="${s.status}">${s.status === "rascunho" ? "Apagar" : "Cancelar sorteio"}</button>` : ""}`;
    const sit = s.status === "rascunho" ? aviso("alerta", "<strong>Falta aprovar.</strong> Enquanto isso, estudantes e professores não veem nada.") : s.status === "aprovado" ? aviso("sucesso", s.data > hoje() ? `Aprovado. O estudante vê a sala no aplicativo a partir de ${esc(fmtLonga(somarDias(s.data, -1)))}.` : "Aprovado. A sala já aparece no aplicativo.") : aviso("info", "Este sorteio foi cancelado e não aparece no aplicativo.");
    return shell(
      `<div class="nao-imprimir mb-2"><p><a href="#/sorteio">← Sorteio de salas</a></p>${cabecalho(s.titulo, `${esc(fmtLonga(s.data))} · ${esc(faixaHora(s.inicio, s.fim))} · chegada ${esc(fmtHora(s.chegada))}`, botoes)}${sit}
      <section class="cartao"><h2>Conferência</h2><ul class="lista-simples">
        <li><span>Estudantes sorteados</span><strong>${lugares.length} em ${s.salas.length} sala(s)</strong></li>
        <li><span>Vizinhos com a mesma prova</span><strong>${conf.mesmaProva ? conf.mesmaProva : "nenhum"}</strong></li>
        ${s.versoes > 1 ? `<li><span>Vizinhos da mesma série, com versões diferentes</span><strong>${conf.mesmaSerie || "nenhum"}</strong></li>` : ""}
        <li><span>Disciplinas</span><strong>${esc(nomesDisc || "—")}</strong></li>
        <li><span>Horários sem professor livre</span><strong>${semFiscal ? `${semFiscal} (ficam com a coordenação)` : "nenhum"}</strong></li></ul>${legendaSeries(cores)}</section></div>
      ${tela}<div class="so-impressao">${papel}</div>`,
      "sorteio"
    );
  }
  const PEDIDO_IA_SALA = `Esta é a foto de uma sala de aula vazia. Monte o mapa das carteiras.
Responda só com o mapa, sem explicação: uma linha por fileira, começando pela fileira mais perto do quadro.
Em cada linha, use X para carteira e ponto (.) para espaço sem carteira, da esquerda para a direita de quem olha para o quadro.
Se a foto foi tirada da frente para o fundo, inverta a esquerda e a direita.
Todas as linhas devem ter o mesmo tamanho. Não conte a mesa do professor. No máximo 15 fileiras e 12 colunas.`;
  function gradeSala() {
    const s = E.sala;
    let h = "";
    for (let i = 0; i < s.fileiras * s.colunas; i++) {
      const on = s.mapa[i] === "1", nome = Sorteio.lugarTexto(Math.floor(i / s.colunas) + 1, i % s.colunas + 1);
      h += `<button type="button" class="carteira ${on ? "ocupada" : "vazio-editavel"}" data-acao="sala-carteira" data-i="${i}" aria-pressed="${on}" aria-label="${on ? "Carteira" : "Espaço vazio"} ${nome}">${on ? nome : "·"}</button>`;
    }
    return `<div class="quadro-sala">Quadro</div><div class="mapa-sala editavel colunas-${s.colunas}">${h}</div><p class="pequeno"><strong>${nLugares(s)} carteiras.</strong> Toque numa carteira para tirar ou pôr de volta.</p>`;
  }
  function redesenharSala() {
    const g = document.getElementById("grade-sala");
    if (!g) return;
    g.innerHTML = gradeSala();
    document.getElementById("sa-fileiras").value = E.sala.fileiras;
    document.getElementById("sa-colunas").value = E.sala.colunas;
  }
  function redimensionarSala(fileiras, colunas) {
    const v = E.sala;
    if (!(fileiras >= 1 && fileiras <= 15 && colunas >= 1 && colunas <= 12)) return;
    let mapa = "";
    for (let f = 0; f < fileiras; f++) for (let c = 0; c < colunas; c++) mapa += f < v.fileiras && c < v.colunas ? v.mapa[f * v.colunas + c] : "1";
    E.sala = { ...v, fileiras, colunas, mapa };
    redesenharSala();
  }
  async function telaSalas(rq) {
    const salas = ordenarPor(await q(sb.from("prova_salas").select("*").eq("ativa", true)), (x) => x.nome);
    const ed = porId(salas, rq.get("editar"));
    E.sala = ed ? { id: ed.id, fileiras: ed.fileiras, colunas: ed.colunas, mapa: ed.mapa } : { id: "", fileiras: 6, colunas: 5, mapa: "1".repeat(30) };
    return shell(
      `<p><a href="#/sorteio">← Sorteio de salas</a></p>${cabecalho("Salas e carteiras", "Cadastre uma vez. Se mudarem as carteiras de lugar, corrija aqui antes do sorteio.")}
    ${salas.length ? `<section class="cartao"><h2>Salas cadastradas</h2><ul class="lista-simples">${salas.map((x) => `<li><span><strong>${esc(x.nome)}</strong> · ${nLugares(x)} carteiras</span><span><a class="btn pequeno secundario" href="#/sorteio/salas?editar=${x.id}">Editar</a> <button type="button" class="btn pequeno fantasma" data-acao="sala-remover" data-id="${x.id}" data-nome="${esc(x.nome)}">Remover</button></span></li>`).join("")}</ul></section>` : ""}
    <section class="cartao"><h2>${ed ? `Editar ${esc(ed.nome)}` : "Nova sala"}</h2><form data-form="sala-salvar"><div id="msg-sala"></div>
      <div class="form-linha"><div class="campo"><label for="sa-nome">Nome da sala</label><input id="sa-nome" name="nome" type="text" required maxlength="40" value="${esc(ed ? ed.nome : "")}" placeholder="ex.: Sala 3"></div>
        <div class="campo"><label for="sa-fileiras">Fileiras (da frente para o fundo)</label><input id="sa-fileiras" type="number" min="1" max="15" value="${E.sala.fileiras}" data-sala-tam></div>
        <div class="campo"><label for="sa-colunas">Colunas (lado a lado)</label><input id="sa-colunas" type="number" min="1" max="12" value="${E.sala.colunas}" data-sala-tam></div></div>
      <details class="mb-2"><summary><strong>Usar foto da sala com a IA</strong></summary><div class="mt-1">
        <ol class="passos-foto"><li>Fotografe a sala <strong>vazia, sem nenhum estudante</strong>, do fundo para o quadro, com o quadro aparecendo.</li>
          <li>Copie o pedido e mande com a foto para o Claude. <button type="button" class="btn pequeno secundario" data-acao="copiar-credencial" data-texto="${esc(PEDIDO_IA_SALA)}">Copiar pedido</button></li>
          <li>Cole aqui a resposta e compare com a foto.</li></ol>
        <div class="grade grade-2"><div class="campo"><label for="sa-mapa">Mapa que a IA respondeu</label><textarea id="sa-mapa" rows="7" class="texto-mapa" placeholder="XX.XX&#10;XX.XX&#10;XX.XX"></textarea>
            <button type="button" class="btn secundario" data-acao="sala-ler-mapa">Usar este mapa</button></div>
          <div class="campo"><label for="sa-foto">Foto, só para comparar</label><input id="sa-foto" type="file" accept="image/*" data-foto-sala><p class="ajuda">A foto fica neste aparelho. O sistema não envia nem guarda.</p><div id="previa-foto"></div></div></div></div></details>
      <div id="grade-sala" class="mapa-rolagem">${gradeSala()}</div>
      <div class="linha mt-1"><button class="btn" type="submit">${ed ? "Salvar alterações" : "Salvar sala"}</button>${ed ? '<a class="btn fantasma" href="#/sorteio/salas">Cancelar</a>' : ""}</div></form></section>`,
      "sorteio"
    );
  }
  function rotaInicial() {
    if (familia()) return "#/familia";
    if (gestor()) return "#/painel";
    if (tem("professor")) return "#/professor";
    return "#/conta";
  }
  async function resolver(p, rq) {
    const [r0, r1, r2] = p;
    const exige = (ok, f) => ok ? f() : semAcesso();
    if (familia()) {
      const telasFamilia = { "": telaFamiliaInicio, notas: telaFamiliaNotas, frequencia: telaFamiliaFrequencia, recados: telaFamiliaRecados, ocorrencias: telaFamiliaOcorrencias, escola: telaFamiliaEscola };
      if (r0 === "conta") return telaConta();
      if (r0 !== "familia" || !telasFamilia[r1 || ""]) {
        location.replace("#/familia");
        return null;
      }
      return telasFamilia[r1 || ""](rq);
    }
    switch (r0 || "") {
      case "":
        location.replace(rotaInicial());
        return null;
      case "professor":
        return exige(tem("professor"), telaProfessor);
      case "td": {
        const td = await carregarTd(r1);
        const telas = { chamada: telaRegistro, aula: telaRegistro, notas: telaNotas, diario: telaDiario };
        return telas[r2] ? telas[r2](td, rq) : naoEncontrado();
      }
      case "painel":
        return exige(gestor(), () => telaPainel(rq));
      case "turmas":
        return exige(gestor(), () => telaTurmas());
      case "grade":
        return exige(gestor(), () => telaGrade(r1, rq));
      case "turma":
        return exige(gestor(), () => telaTurmaAlunos(r1));
      case "vinculo":
        return exige(gestor(), () => telaVinculo(r1, rq));
      case "avaliacoes":
        return exige(gestor(), () => telaAvaliacoes(rq));
      case "periodos":
        return exige(gestor(), telaPeriodos);
      case "periodo":
        return exige(gestor(), () => telaPeriodoEditar(r1));
      case "regras":
        return exige(gestor(), telaRegras);
      case "estudantes":
        return exige(gestor(), () => telaEstudantes());
      case "retificacoes":
        return telaRetificacoes();
      case "provas":
        return exige(tem("professor") || gestor(), telaProvas);
      case "sorteio":
        if (r1 === "salas") return exige(gestor(), () => telaSalas(rq));
        if (r1 === "ver") return exige(gestor(), () => telaSorteioVer(r2));
        return exige(tem("professor") || gestor(), () => telaSorteio(rq));
      case "recados":
        return exige(tem("professor") || gestor(), () => telaRecados(rq));
      case "ocorrencias":
        return exige(tem("professor") || gestor(), () => telaOcorrencias(rq));
      case "familias":
        return exige(gestor(), () => telaFamiliasAcessos(rq));
      case "implantacao":
        return exige(gestor(), () => r1 === "apresentar" ? telaImplantacaoApresentar(rq) : telaImplantacao(rq));
      case "seguranca":
        return exige(tem("diretor"), telaSeguranca);
      case "equipe":
        return exige(tem("diretor"), () => r1 ? telaMembroEditar(r1) : telaEquipe());
      case "auditoria":
        return exige(tem("diretor"), () => telaAuditoria(rq));
      case "conta":
        return telaConta();
      case "relatorio":
        return telaRelatorio(r1, r2, rq);
      default:
        return naoEncontrado();
    }
  }
  let geracao = 0;
  async function render() {
    const g = ++geracao;
    const { partes, q: rq } = rota();
    if (partes[0] === "recuperar") {
      app.innerHTML = telaRecuperar();
      return;
    }
    if (!CFG.url || !CFG.chavePublica) {
      app.innerHTML = caixaAcesso("Configuração ausente", "", aviso("erro", "O arquivo config.js não foi encontrado ou está incompleto."));
      return;
    }
    if (!S.ctx && !await iniciarSessao()) return;
    if (g !== geracao) return;
    app.setAttribute("aria-busy", "true");
    S.apos = null;
    let html;
    try {
      html = await resolver(partes, rq);
    } catch (e) {
      const err = traduzirErro(e);
      if (err.codigo === "SESSAO" || err.codigo === "SESSAO_INVALIDA") {
        S.ctx = null;
        S.aviso = { tipo: "alerta", texto: "Sua sessão terminou. Entre novamente." };
        await iniciarSessao();
        return;
      }
      if (err.codigo === "MFA_OBRIGATORIO" || err.codigo === "TROCAR_SENHA") {
        S.ctx = null;
        await iniciarSessao();
        return;
      }
      html = shell(`${aviso("erro", esc(err.message))}<p><a class="btn" href="#/">Voltar ao início</a></p>`);
    }
    app.removeAttribute("aria-busy");
    if (g !== geracao || html === null) return;
    app.innerHTML = html;
    S.aviso = null;
    if (S.apos) S.apos();
    const h1 = app.querySelector("main h1");
    if (h1 && !document.activeElement?.closest?.("main")) h1.setAttribute("tabindex", "-1");
  }
  const dados = (f) => Object.fromEntries(new FormData(f).entries());
  const valores = (f, nome) => new FormData(f).getAll(nome).map(String);
  async function executar(alvoId, fn, botao) {
    const alvo = alvoId && document.getElementById(alvoId);
    if (botao) botao.disabled = true;
    try {
      await fn();
    } catch (e) {
      const m = esc(traduzirErro(e).message);
      if (alvo) alvo.innerHTML = aviso("erro", m);
      else {
        S.aviso = { tipo: "erro", texto: traduzirErro(e).message };
        render();
      }
    } finally {
      if (botao && document.body.contains(botao)) botao.disabled = false;
    }
  }
  function sucesso(texto, destino) {
    S.aviso = { tipo: "sucesso", texto };
    if (destino) ir(destino);
    else render();
  }
  const confirmar = (t) => window.confirm(t);
  async function recarregarNoLugar(texto) {
    const y = window.scrollY;
    if (texto) S.aviso = { tipo: "sucesso", texto };
    await render();
    window.scrollTo(0, y);
  }
  async function mostrarCredenciaisFamilia(titulo, contas, ignoradas) {
    credenciaisFamilia = { titulo, contas, ignoradas };
    await render();
    window.scrollTo(0, 0);
  }
  const acoes = {
    sair: () => sair(false),
    "sair-todos": () => confirmar("Encerrar a sua sessão em todos os dispositivos?") && sair(true),
    voltar: () => history.back(),
    imprimir: () => window.print(),
    "sorteio-aprovar": async (el) => {
      if (!confirmar("Aprovar este sorteio? Os estudantes verão a sala no aplicativo um dia antes da prova.")) return;
      await rpc("sorteio_aprovar", { p_id: el.dataset.id });
      sucesso("Sorteio aprovado. Já pode imprimir as listas da porta e os mapas.");
    },
    "sorteio-cancelar": async (el) => {
      const rasc = el.dataset.status === "rascunho";
      if (!confirmar(rasc ? "Apagar este sorteio?" : "Cancelar este sorteio? Ele some do aplicativo dos estudantes na hora.")) return;
      await rpc("sorteio_cancelar", { p_id: el.dataset.id });
      sucesso(rasc ? "Sorteio apagado." : "Sorteio cancelado.", "#/sorteio");
    },
    "sala-carteira": (el) => {
      const i = Number(el.dataset.i), m = [...E.sala.mapa];
      m[i] = m[i] === "1" ? "0" : "1";
      E.sala.mapa = m.join("");
      redesenharSala();
      document.querySelector(`[data-acao="sala-carteira"][data-i="${i}"]`)?.focus();
    },
    "sala-ler-mapa": () => executar("msg-sala", async () => {
      const m = Sorteio.lerMapa(document.getElementById("sa-mapa").value);
      if (!m) throw new ErroUsuario("Não entendi o mapa. Use uma linha por fileira, com X para carteira e ponto para espaço vazio.");
      E.sala = { ...E.sala, ...m };
      document.getElementById("msg-sala").innerHTML = aviso("sucesso", "Mapa aplicado. Compare com a foto e corrija o que for preciso.");
      redesenharSala();
    }),
    "sala-remover": async (el) => {
      if (!confirmar(`Remover ${el.dataset.nome}? Os sorteios já feitos continuam guardados.`)) return;
      await rpc("prova_sala_remover", { p_id: el.dataset.id });
      sucesso("Sala removida.", "#/sorteio/salas");
    },
    "imprimir-credencial": () => {
      document.body.classList.add("imprimir-credencial");
      window.print();
      setTimeout(() => document.body.classList.remove("imprimir-credencial"), 500);
    },
    "copiar-credencial": async (el) => {
      try {
        await navigator.clipboard.writeText(el.dataset.texto);
        el.textContent = "Copiado";
      } catch {
        el.textContent = "Não foi possível copiar";
      }
    },
    marcar: (el) => {
      marcarPresenca(el.dataset.mat, el.dataset.s);
      abrirOpcoesPresenca(el.dataset.mat, false);
      if (el.dataset.s !== "J") document.querySelector(`li.aluno-presenca[data-mat="${el.dataset.mat}"] .toque`)?.focus();
    },
    "alternar-presenca": (el) => alternarPresenca(el.dataset.mat),
    "mais-presenca": (el) => abrirOpcoesPresenca(el.dataset.mat),
    "todos-presentes": () => {
      for (const id of Object.keys(E.reg?.marcas || {})) marcarPresenca(id, "P");
    },
    "usar-conteudo": (el) => usarConteudoAnterior(el.dataset.i),
    "salvar-registro": (el) => salvarRegistro(el),
    "nota-faltou": (el) => alternarFaltouNota(el.dataset.mat),
    "salvar-lanc": (el) => salvarLanc(el),
    "salvar-notas": () => salvarNotas(),
    "configurar-mfa": async () => {
      app.innerHTML = await telaMfa();
    },
    "remover-mfa": async (el) => {
      if (!confirmar("Remover o segundo fator da sua conta?")) return;
      const { error } = await sb.auth.mfa.unenroll({ factorId: el.dataset.fator });
      if (error) return sucesso(traduzirErro(error).message);
      sucesso("Segundo fator removido.");
    },
    "aval-rapida": (el) => aplicarCategoriaAval(el.dataset.cat),
    "conferir-auditoria": (el) => executar(null, conferirAuditoria, el),
    "backup-baixar": (el) => baixarArquivo("backups", el.dataset.arquivo, el.dataset.nome),
    "backup-agora": (el) => executar(null, () => baixarCopiaCompleta(), el),
    "backup-copia-baixar": (el) => executar(null, () => baixarCopiaAutomatica(el.dataset.id), el),
    "prova-aprovar": (el) => executar(null, async () => {
      await rpc("prova_avaliar", { p_envio: el.dataset.id, p_situacao: "aprovada", p_parecer: "" });
      sucesso("Prova aprovada.");
    }),
    "prova-pedido-status": (el) => confirmar(el.dataset.status === "encerrado" ? "Encerrar este pedido? Os professores não poderão mais enviar." : "Reabrir este pedido?") && executar(null, async () => {
      const p = (await q(sb.from("prova_pedidos").select("*").eq("id", el.dataset.id)))[0];
      await rpc("prova_pedido_salvar", { p: { ...p, status: el.dataset.status } });
      sucesso(el.dataset.status === "encerrado" ? "Pedido encerrado." : "Pedido reaberto.");
    }),
    "marcar-todas-tds": () => document.querySelectorAll('input[name="td"]').forEach((c) => c.checked = true),
    "desmarcar-tds": () => document.querySelectorAll('input[name="td"]').forEach((c) => c.checked = false),
    "avaliacao-status": (el) => executar(null, async () => {
      await q(sb.from("avaliacoes").update({ status: el.dataset.status }).eq("id", el.dataset.id));
      sucesso(`Avaliação ${el.dataset.status}.`);
    }),
    "avaliacao-excluir": (el) => confirmar("Excluir esta avaliação? (Só é possível se ainda não tiver notas lançadas.)") && executar(null, async () => {
      await q(sb.from("avaliacoes").delete().eq("id", el.dataset.id));
      sucesso("Avaliação excluída.");
    }),
    periodo: (el) => {
      const op = el.dataset.op;
      const textos = { encerrar: "Encerrar o período? Os lançamentos serão bloqueados e as médias finais gravadas.", homologar: "Homologar o período? Depois disso, somente a direção aprova retificações." };
      let motivo = null;
      if (op === "reabrir") {
        motivo = window.prompt("Motivo da reabertura (mínimo 10 caracteres):");
        if (!motivo) return;
      } else if (!confirmar(textos[op])) return;
      executar(null, async () => {
        await rpc("periodo_acao", { p_periodo: el.dataset.id, p_acao: op, p_motivo: motivo });
        invalidar("base");
        sucesso(`Período: ${op} concluído.`);
      });
    },
    "calendario-remover": (el) => executar("msg-cal", async () => {
      await q(sb.from("calendario").delete().eq("data", el.dataset.data).eq("tipo", el.dataset.tipo));
      invalidar("base");
      sucesso("Data removida do calendário.");
    }),
    "horario-remover": (el) => confirmar("Remover este horário?") && executar("msg-horario", async () => {
      await q(sb.from("horarios").delete().eq("id", el.dataset.id));
      sucesso("Horário removido.");
    }),
    "matricula-encerrar": (el) => {
      const data = window.prompt("Data de saída/transferência (AAAA-MM-DD):", hoje());
      if (!data) return;
      if (!ehData(data)) return window.alert("Use o formato AAAA-MM-DD.");
      executar(null, async () => {
        await q(sb.from("matriculas").update({ status: "transferida", fim: data }).eq("id", el.dataset.id));
        sucesso("Matrícula encerrada (transferência/saída). O histórico foi preservado.");
      });
    },
    "regra-aprovar": (el) => confirmar("Aprovar esta regra? Ela passa a valer a partir da data de vigência e as médias dos períodos abertos serão recalculadas. Períodos encerrados não mudam.") && executar("msg-regra", async () => {
      await rpc("regra_aprovar", { p_regra: el.dataset.id });
      sucesso("Regra aprovada.");
    }),
    "grade-calcular": (el) => {
      const f = el.closest("form"), d = dados(f), qtd = Math.min(12, Math.max(1, Number(d.qtd) || 6));
      f.tempos.value = calcularTempos(d.ini || "07:00", Number(d.dur) || 50, qtd, Number(d.apos), Number(d.rec) || 0).map((x) => x.join(" - ")).join("\n");
      for (let i = 0; i < 6; i++) if (Number(f[`d${i}`].value)) f[`d${i}`].value = qtd;
    },
    "grade-copiar": (el) => {
      const de = el.closest("[data-turma-carga]"), v = new Map([...de.querySelectorAll("tr[data-td]")].map((r) => [r.dataset.disc, [...r.querySelectorAll("input")].map((i) => i.value)]));
      document.querySelectorAll("[data-turma-carga]").forEach((s2) => {
        if (s2 === de || s2.dataset.serie !== de.dataset.serie) return;
        s2.querySelectorAll("tr[data-td]").forEach((r) => v.has(r.dataset.disc) && r.querySelectorAll("input").forEach((i, k) => i.value = v.get(r.dataset.disc)[k]));
        somarCarga(s2);
      });
      document.getElementById("msg-cargas").innerHTML = aviso("info", "Copiado. Confira e clique em salvar.");
    },
    "grade-bl": (el) => mudarBloqueio([el]),
    "grade-bl-linha": (el) => mudarBloqueio([...el.closest("table").querySelectorAll(el.dataset.dia ? `.cel-bl[data-dia="${el.dataset.dia}"]` : `.cel-bl[data-faixa="${el.dataset.faixa}"]`)]),
    "grade-gerar": (el) => gerarGrade(el.dataset.modo),
    "grade-parar": () => {
      E.grade.parar = true;
    },
    "grade-desfazer": () => {
      const g = E.grade, f = g.desfazer.pop();
      if (!f) return;
      Grade.voltar(g.e, f);
      g.sel = g.ops = null;
      g.recado = "";
      redesenharGrade();
      agendarGrade();
    },
    "grade-descartar": (el) => confirmar("Descartar o rascunho e voltar para a grade que está valendo?") && executar("msg-grade-montar", async () => {
      clearTimeout(gradeEspera);
      await gradeSalvando.catch(() => {
      });
      await rpc("grade_descartar", { p_turmas: Object.keys(E.grade.versao) });
      E.grade = null;
      sucesso("Rascunho descartado.");
    }, el),
    "grade-publicar": (el) => executar("msg-grade-montar", publicarGrade, el),
    "grade-imprimir": () => window.print(),
    "grade-pend": (el) => {
      const b = E.grade.e.blocos[el.dataset.bloco];
      escolherBloco(E.grade.sel === b ? null : b);
    },
    "grade-cel": (el) => {
      const g = E.grade, b = el.dataset.bloco ? g.e.blocos[el.dataset.bloco] : null;
      if (!g.sel) return b && escolherBloco(b);
      if (g.sel === b) return escolherBloco(null);
      if (g.sel.fixa) return escolherBloco(b);
      usarOpcao(Number(el.dataset.dia), Number(el.dataset.t));
    },
    "grade-aplicar": (el) => usarOpcao(Number(el.dataset.dia), Number(el.dataset.t)),
    "grade-soltar": () => escolherBloco(null),
    "grade-travar": () => {
      const b = E.grade.sel;
      mudarGrade(() => b.fixa = !b.fixa);
    },
    "grade-tirar": () => {
      const b = E.grade.sel;
      mudarGrade(() => {
        Grade.tirar(b);
        b.fixa = false;
      });
    },
    "modelo-csv": (el) => salvarArquivoLocal(new Blob(["\ufeff" + MODELOS_CSV[el.dataset.modelo].join("\r\n") + "\r\n"], { type: "text/csv" }), `modelo-${el.dataset.modelo}.csv`),
    "grade-confirmar": (el) => executar("msg-grade", async () => {
      const r = await rpc("importar_grade", { p_linhas: gradePendente.linhas, p_ano: gradePendente.ano, p_simular: false });
      invalidar("tds");
      invalidar("base");
      app.innerHTML = await telaTurmas(relatorioGrade(r));
      if (r.gravado) gradePendente = null;
      document.getElementById("relatorio-grade").scrollIntoView();
    }, el),
    "equipe-confirmar": (el) => executar("msg-equipe", async () => {
      const novos = (equipePendente || []).filter((r) => !r.erro && !r.pular), st = document.getElementById("status-equipe"), feitos = [], falhas = [];
      equipePendente = null;
      for (const [i, m] of novos.entries()) {
        st.className = "status-salvamento pendente";
        st.textContent = `Criando ${i + 1} de ${novos.length}… não feche a página.`;
        try {
          const r = await acessos("membro_criar", { nome: m.nome, usuario: m.usuario || void 0, email: m.email || void 0, papeis: m.papeis, escopos: m.escopos });
          feitos.push(cartaoCredencial({ ...r.conta, precisaMfa: m.papeis.includes("coordenador") }, `Acesso de ${m.nome}`));
        } catch (e) {
          falhas.push(`<li>${esc(m.nome)}: ${esc(traduzirErro(e).message)}</li>`);
        }
      }
      credencialRecente = { html: `${feitos.length ? aviso("sucesso", `${feitos.length} acesso(s) criado(s). Imprima os cartões antes de sair desta página: as senhas não aparecem de novo.`) : ""}${falhas.length ? aviso("erro", `Não foi possível criar:<ul>${falhas.join("")}</ul>`) : ""}${feitos.join("")}` };
      await render();
      window.scrollTo(0, 0);
    }, el),
    "imp-recomecar": () => {
      if (imp.cartoes && !confirmar("Já imprimiu os cartões? As senhas não aparecem de novo.")) return;
      imp = { ano: imp.ano };
      redesenharImp().then(() => window.scrollTo(0, 0));
    },
    "imp-gravar": (el) => executar("msg-importar", async () => {
      try {
        await gravarImp();
      } catch (e) {
        // parou no meio: relê o que já entrou, para poder continuar sem duplicar
        const texto = `${traduzirErro(e).message} Confira abaixo o que ainda falta gravar.`;
        await carregarImp();
        S.aviso = { tipo: "erro", texto };
        await redesenharImp();
        window.scrollTo(0, 0);
      }
    }, el),
    "imp-acessos": (el) => {
      if (imp.cartoes && !confirmar("Já imprimiu os cartões da turma anterior? As senhas não aparecem de novo.")) return;
      return executar("msg-importar", () => criarAcessosImp(el.dataset.turma));
    },
    "conta-senha": (el) => confirmar(`Gerar nova senha provisória para ${el.dataset.nome}? As sessões abertas dessa pessoa serão encerradas.`) && executar(null, async () => {
      const r = await acessos("conta_redefinir_senha", { usuario_id: el.dataset.id });
      credencialRecente = { dados: { ...r, nome: el.dataset.nome }, titulo: "Nova senha provisória" };
      render();
    }),
    "conta-mfa": (el) => confirmar(`Redefinir o segundo fator de ${el.dataset.nome}? No próximo acesso a pessoa configura o aplicativo de novo.`) && executar(null, async () => {
      await acessos("conta_redefinir_mfa", { usuario_id: el.dataset.id });
      sucesso("Segundo fator redefinido.");
    }),
    "conta-ativar": (el) => confirmar(`${el.dataset.ativo === "1" ? "Reativar" : "Desativar"} o acesso de ${el.dataset.nome}?`) && executar(null, async () => {
      await acessos("conta_ativar", { usuario_id: el.dataset.id, ativo: el.dataset.ativo === "1" });
      sucesso(el.dataset.ativo === "1" ? "Acesso reativado." : "Acesso desativado e sessões encerradas.");
    }),
    // portal da família — família
    "familia-ciente": (el) => executar(null, async () => {
      await rpc("familia_ciente", { p_tipo: el.dataset.tipo, p_item: el.dataset.id });
      S.itemAberto = el.dataset.id;
      await recarregarNoLugar("Obrigado! A escola foi avisada de que você leu.");
    }, el),
    // portal da família — escola
    "ocorrencia-status": (el) => {
      const t = { liberada: "Liberar esta ocorrência para a família ver no portal?", arquivada: "Arquivar esta ocorrência? Ela deixa de aparecer para a família.", aguardando: "Reabrir esta ocorrência para revisão?" }[el.dataset.status];
      return confirmar(t) && executar(null, async () => {
        await rpc("ocorrencia_status", { p_id: el.dataset.id, p_status: el.dataset.status });
        await recarregarNoLugar(el.dataset.status === "liberada" ? "Ocorrência liberada: a família já pode ver." : "Situação da ocorrência atualizada.");
      }, el);
    },
    "familia-criar": (el) => executar(null, async () => {
      const r = await familias("criar", { aluno_id: el.dataset.aluno, tipo: "estudante" });
      await mostrarCredenciaisFamilia("Acesso criado", [r.conta]);
    }, el),
    "familia-lote": (el) => {
      const resp = el.dataset.tipo === "responsavel";
      return confirmar(resp ? "Criar um acesso de responsável para cada estudante desta turma que ainda não tem? Estudantes com 18 anos ou mais (ou sem data de nascimento) ficam de fora: cadastre esses individualmente, com a autorização do estudante." : "Criar o acesso de cada estudante desta turma que ainda não tem?") && executar(null, async () => {
        const r = await familias("turma", { turma_id: el.dataset.turma, tipo: el.dataset.tipo });
        await mostrarCredenciaisFamilia(resp ? "Acessos de responsáveis criados" : "Acessos de estudantes criados", r.criadas, r.ignoradas);
      }, el);
    },
    "familia-senha": (el) => confirmar("Gerar uma nova senha provisória para este acesso? As sessões abertas serão encerradas e será preciso entregar um novo cartão.") && executar(null, async () => {
      const r = await familias("senha", { user_id: el.dataset.user });
      await mostrarCredenciaisFamilia("Nova senha provisória", [r.conta]);
    }, el),
    "familia-ativar": (el) => confirmar(el.dataset.ativo === "1" ? "Reativar este acesso?" : "Desativar este acesso? A pessoa não conseguirá mais entrar no portal.") && executar(null, async () => {
      await familias("ativar", { user_id: el.dataset.user, ativo: el.dataset.ativo === "1" });
      await recarregarNoLugar(el.dataset.ativo === "1" ? "Acesso reativado." : "Acesso desativado.");
    }, el),
    "familia-autorizar": (el) => confirmar(el.dataset.v === "1" ? "Confirmar que o(a) estudante autorizou este responsável a ver as notas, a frequência, os recados e as ocorrências? Guarde o registro da autorização (por exemplo, termo assinado)." : "Revogar a autorização? O responsável deixa de ver os dados deste estudante.") && executar(null, async () => {
      await rpc("familia_autorizar", { p_responsavel: el.dataset.user, p_aluno: el.dataset.aluno, p_autorizado: el.dataset.v === "1" });
      await recarregarNoLugar(el.dataset.v === "1" ? "Autorização registrada." : "Autorização revogada.");
    }, el),
    // implantação do ano letivo
    "impl-desmarcar": (el) => confirmar("Desfazer esta etapa? Ela volta a aparecer como pendente.") && executar(null, async () => {
      await rpc("implantacao_marcar", { p_ano: Number(el.dataset.ano), p_item: el.dataset.item, p_feito: false, p_obs: null });
      await recarregarNoLugar("Etapa desmarcada.");
    }, el),
    "ap-anterior": () => mudarSlide(-1),
    "ap-proximo": () => mudarSlide(1),
    "ap-tela-cheia": () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {
    }),
    "imprimir-cartoes": () => {
      document.body.classList.add("imprimir-cartoes");
      window.print();
      setTimeout(() => document.body.classList.remove("imprimir-cartoes"), 500);
    }
  };
  document.addEventListener("click", (ev) => {
    const link = ev.target.closest('a[href^="#/"]');
    if (link && link.getAttribute("href") === location.hash) {
      ev.preventDefault();
      render();
      return;
    }
    const el = ev.target.closest("[data-acao]");
    if (!el || el.tagName === "FORM" || el.tagName === "SELECT") return;
    const f = acoes[el.dataset.acao];
    if (!f) return;
    ev.preventDefault();
    Promise.resolve(f(el, ev)).catch((e) => {
      S.aviso = { tipo: "erro", texto: traduzirErro(e).message };
      render();
    });
  });
  const somarCarga = (sec) => sec.querySelector("[data-total]").textContent = [...sec.querySelectorAll('[data-carga="aulas"]')].reduce((a, i) => a + (Number(i.value) || 0), 0);
  // arrastar e soltar na grade (o toque faz o mesmo)
  document.addEventListener("dragstart", (ev) => {
    const el = ev.target.closest?.("[data-bloco][draggable]");
    if (!el || !E.grade) return;
    ev.dataTransfer.setData("text/plain", el.dataset.bloco);
    ev.dataTransfer.effectAllowed = "move";
    escolherBloco(E.grade.e.blocos[el.dataset.bloco]);
  });
  const lerAlunos = (ler, nome) => executar("msg-importar", async () => {
    document.getElementById("msg-importar").innerHTML = aviso("info", "Lendo a planilha…");
    try {
      await abrirPlanilhaAlunos(await ler(), nome);
    } finally {
      const a = document.getElementById("im-arq");
      if (a) a.value = "";
    }
  });
  const esperaPlanilha = () => !!document.querySelector("[data-solta-planilha]");
  document.addEventListener("paste", (ev) => {
    if (!esperaPlanilha() || ev.target.matches?.("input")) return;
    const arq = ev.clipboardData.files[0], t = ev.clipboardData.getData("text/plain");
    if (!t.trim() && !arq) return;
    ev.preventDefault();
    if (t.trim()) lerAlunos(async () => Planilha.deTexto(t), "tabela colada");
    else lerAlunos(() => Planilha.ler(arq), arq.name);
  });
  document.addEventListener("dragover", (ev) => {
    if (esperaPlanilha()) ev.preventDefault();
    if (E.grade?.sel && ev.target.closest?.('[data-acao="grade-cel"]')) ev.preventDefault();
  });
  document.addEventListener("drop", (ev) => {
    if (esperaPlanilha()) {
      ev.preventDefault();
      const arq = ev.dataTransfer.files[0];
      if (arq) lerAlunos(() => Planilha.ler(arq), arq.name);
      return;
    }
    const el = ev.target.closest?.('[data-acao="grade-cel"]');
    if (!el || !E.grade?.sel) return;
    ev.preventDefault();
    if (!E.grade.sel.fixa) usarOpcao(Number(el.dataset.dia), Number(el.dataset.t));
  });
  document.addEventListener("change", async (ev) => {
    const el = ev.target;
    if (el.matches("select[data-grade-vista]") && E.grade) {
      E.grade.vista = el.value;
      E.grade.sel = E.grade.ops = null;
      E.grade.recado = "";
      return redesenharGrade();
    }
    if (el.matches("input[data-planilha-alunos]") && el.files[0]) return lerAlunos(() => Planilha.ler(el.files[0]), el.files[0].name);
    if (el.matches("[data-cola-alunos]") && el.value.trim()) return lerAlunos(async () => Planilha.deTexto(el.value), "tabela colada");
    if (el.matches("input[data-imp-ano]") && el.validity.valid && el.value) return void (imp.ano = Number(el.value));
    if (el.matches("select[data-imp-turma], [data-imp-nova], select[data-imp-coluna], input[data-imp-trocar]")) {
      if (el.dataset.impTurma !== undefined) Object.assign(imp.escolhas[el.dataset.impTurma], { id: el.value, certa: true });
      else if (el.dataset.impNova !== undefined) imp.escolhas[el.dataset.impNova].nova[el.dataset.c] = el.value.trim();
      else if (el.dataset.impColuna) {
        imp.mapa[el.dataset.impColuna] = el.value;
        imp.escolhas = {};
      } else imp.trocar = el.checked;
      calcularImp();
      return redesenharImp();
    }
    if (el.matches("input[data-imp-irmaos]")) {
      imp.familias.mesmas[el.dataset.impIrmaos] = el.checked;
      return redesenharImp();
    }
    if (el.matches("select[data-ir-param]")) {
      const base2 = el.dataset.irParam;
      return ir(`${base2}?${el.dataset.param}=${encodeURIComponent(el.value)}`);
    }
    if (el.matches("input[data-ir-data]") && ehData(el.value)) return ir(`${el.dataset.irData}?data=${el.value}`);
    if (el.matches("select[data-carregar-alunos]")) return carregarAlunosNoSelect(el.value, el.dataset.carregarAlunos).catch(() => {
    });
    if (el.matches('input[name="alvo"]')) {
      document.querySelectorAll(".campo-alvo").forEach((c) => c.hidden = c.dataset.alvo !== el.value);
      return;
    }
    if (el.matches('select[data-campo-reg="tempos"]') && E.reg) {
      E.reg.tempos = Number(el.value);
      alterouAula();
    }
    if (el.matches('select[data-campo-aval="categoria"]')) aplicarCategoriaAval(el.value);
    if (el.matches("select[data-tipo-prova]")) {
      document.getElementById("so-inicio").value = HORARIOS_PROVA[el.value][1];
      document.getElementById("so-fim").value = HORARIOS_PROVA[el.value][2];
    }
    if (el.matches("input[data-sala-tam]")) redimensionarSala(Number(document.getElementById("sa-fileiras").value), Number(document.getElementById("sa-colunas").value));
    if (el.matches("select[data-fiscal]")) {
      try {
        await rpc("sorteio_fiscal_trocar", { p_id: el.dataset.fiscal, p_professor: el.value || null });
        await recarregarNoLugar("Fiscal alterado.");
      } catch (e) {
        S.aviso = { tipo: "erro", texto: traduzirErro(e).message };
        render();
      }
      return;
    }
    if (el.matches("input[data-foto-sala]") && el.files[0]) {
      const leitor = new FileReader();
      leitor.onload = () => {
        const img = new Image();
        img.alt = "Foto da sala";
        img.className = "foto-sala";
        img.src = leitor.result;
        document.getElementById("previa-foto")?.replaceChildren(img);
      };
      leitor.readAsDataURL(el.files[0]);
    }
    if (el.matches("input[data-sugerir-usuario]")) {
      const u = document.getElementById("mb-usuario");
      if (u && !u.value && el.value.trim().length >= 3) {
        try {
          u.value = (await acessos("usuario_sugerir", { nome: el.value })).usuario;
        } catch {
        }
      }
    }
  });
  document.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.matches("input[data-just]") && E.reg?.marcas[el.dataset.just]) {
      E.reg.marcas[el.dataset.just].j = el.value;
      alterouAula();
    }
    if (el.matches('textarea[data-campo-reg="conteudo"]') && E.reg) {
      E.reg.conteudo = el.value;
      alterouAula();
    }
    if (el.matches('input[data-carga="aulas"]')) somarCarga(el.closest("[data-turma-carga]"));
    if (el.matches("input[data-lanc]") && E.lanc) editarLanc(el);
    if (el.matches("input[data-nota]") && E.notas) editarNota(el);
  });
  document.addEventListener("keydown", (ev) => {
    const el = ev.target;
    if (ev.key === "Escape" && E.grade?.sel && document.getElementById("grade-painel")) return escolherBloco(null);
    if (document.querySelector(".apresentacao") && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(ev.key) && !el.closest?.("button, a")) {
        ev.preventDefault();
        return mudarSlide(1);
      }
      if (["ArrowRight", "PageDown"].includes(ev.key)) {
        ev.preventDefault();
        return mudarSlide(1);
      }
      if (["ArrowLeft", "PageUp"].includes(ev.key)) {
        ev.preventDefault();
        return mudarSlide(-1);
      }
      if (ev.key === "Home") {
        ev.preventDefault();
        return mudarSlide(-999);
      }
      if (ev.key === "End") {
        ev.preventDefault();
        return mudarSlide(999);
      }
      if (ev.key === "Escape" && !document.fullscreenElement) {
        ev.preventDefault();
        return ir(`#/implantacao?ano=${document.querySelector(".apresentacao").dataset.ano}`);
      }
    }
    if (el.matches?.("input[data-lanc]") && ev.key === "Enter") {
      ev.preventDefault();
      const todos = [...document.querySelectorAll("input[data-lanc]:not([disabled])")];
      const prox = todos[todos.indexOf(el) + 1];
      if (prox) prox.focus();
      else document.querySelector('[data-acao="salvar-lanc"]')?.focus();
      return;
    }
    if (el.matches?.("input[data-nota]") && ev.key === "Enter") {
      ev.preventDefault();
      const [av] = el.dataset.nota.split("|");
      const todos = [...document.querySelectorAll(`input[data-nota^="${av}|"]:not([disabled])`)];
      const prox = todos[todos.indexOf(el) + 1];
      if (prox) prox.focus();
      return;
    }
    if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT") return;
    const li = el.closest?.("li[data-mat]");
    const k = ev.key.toUpperCase();
    if (li && E.reg?.podeChamada && ["P", "F", "A", "J"].includes(k) && !li.querySelector(".toque[disabled]")) {
      ev.preventDefault();
      marcarPresenca(li.dataset.mat, k);
      if (k !== "J") {
        const prox = li.nextElementSibling;
        (prox?.querySelector("button") || prox)?.focus();
      }
    }
  });
  const formularios = {
    "sorteio-fazer": (f) => executar("msg-sorteio", () => fazerSorteio(f)),
    "sala-salvar": (f) => executar("msg-sala", async () => {
      await rpc("prova_sala_salvar", { p: { ...E.sala, nome: dados(f).nome } });
      sucesso("Sala salva.", "#/sorteio/salas");
    }),
    login: (f) => enviarLogin(f),
    "trocar-senha": (f) => enviarTrocaSenha(f),
    "minha-senha": (f) => enviarTrocaSenha(f, "msg-conta", () => sucesso("Senha alterada.")),
    "mfa-verificar": (f) => verificarMfa(f.dataset.fator, dados(f).codigo, document.getElementById("msg-mfa")),
    "mfa-ativar": (f) => verificarMfa(mfaPendente.factorId, dados(f).codigo, document.getElementById("msg-mfa")),
    recuperar: (f, ev) => enviarRecuperar(f, ev),
    "retificar-freq": (f) => executar("msg-retif", async () => {
      const d = dados(f);
      await rpc("retificacao_solicitar", { p: { tipo: "frequencia", aula_id: f.dataset.aula, matricula_id: d.matricula_id, status: d.status, justificativa_falta: d.justificativa_falta, justificativa: d.justificativa } });
      sucesso("Solicitação enviada à coordenação.");
    }),
    "retificar-nota": (f) => executar("msg-retif", async () => {
      const d = dados(f);
      await rpc("retificacao_solicitar", { p: { tipo: "nota", avaliacao_id: d.avaliacao_id, matricula_id: d.matricula_id, situacao: d.situacao, valor: d.valor, justificativa: d.justificativa } });
      sucesso("Solicitação enviada à coordenação.");
    }),
    "turma-criar": (f) => executar("msg-turma", async () => {
      const d = dados(f);
      await q(sb.from("turmas").insert({ codigo: d.codigo.trim(), serie: d.serie.trim(), segmento: d.segmento, turno: d.turno, ano: Number(d.ano) }));
      invalidar("tds");
      sucesso(`Turma ${d.codigo} criada.`);
    }),
    "disciplina-criar": (f) => executar("msg-disc", async () => {
      const d = dados(f);
      await q(sb.from("disciplinas").insert({ nome: d.nome.trim(), sigla: d.sigla.trim().toUpperCase() }));
      invalidar("base");
      sucesso("Disciplina adicionada.");
    }),
    vinculo: (f) => executar("msg-vinculo", async () => {
      const d = dados(f);
      if (f.dataset.id === "novo") {
        await q(sb.from("turma_disciplinas").insert({ turma_id: f.dataset.turma, disciplina_id: d.disciplina_id, professor_id: d.professor_id || null }));
        const r = await q(sb.from("turma_disciplinas").select("id").eq("turma_id", f.dataset.turma).eq("disciplina_id", d.disciplina_id));
        invalidar("tds");
        sucesso("Disciplina vinculada. Agora cadastre os horários.", r[0] ? `#/vinculo/${r[0].id}` : "#/turmas");
      } else {
        if (d.professor_id && d.ativo === "true" && !await confirmarChoque(f.dataset.id, d.professor_id)) return;
        await q(sb.from("turma_disciplinas").update({ professor_id: d.professor_id || null, ativo: d.ativo === "true" }).eq("id", f.dataset.id));
        invalidar("tds");
        sucesso("Vínculo atualizado.");
      }
    }),
    horario: (f) => executar("msg-horario", async () => {
      const d = dados(f);
      if (!await confirmarChoque(f.dataset.td, null, { dia: Number(d.dia), inicio: d.inicio, fim: d.fim })) return;
      await q(sb.from("horarios").insert({ td_id: f.dataset.td, dia: Number(d.dia), inicio: d.inicio, fim: d.fim, tempos: Number(d.tempos) }));
      sucesso("Horário adicionado.");
    }),
    "avaliacao-criar": (f) => executar("msg-aval", async () => {
      const d = dados(f);
      const td_ids = valores(f, "td");
      if (!td_ids.length) throw new ErroUsuario("Marque ao menos uma turma.");
      const cat = CATEGORIAS_AVAL[d.cat] || CATEGORIAS_AVAL.teste;
      const p = { periodo_id: f.dataset.periodo, td_ids, nome: d.nome, componente: cat.componente, tipo: cat.tipo, data: d.data, prazo: d.prazo };
      if (cat.tipo === "segunda_chamada") {
        if (!d.substitui) throw new ErroUsuario("Escolha qual avaliação esta 2ª chamada substitui.");
        const [componente, ...nome] = d.substitui.split("|");
        Object.assign(p, { componente, substitui: nome.join("|") });
      } else p.nota_maxima = Number(d.nota_maxima);
      const r = await rpc("criar_avaliacoes", { p });
      sucesso(`“${d.nome}” adicionada em ${r.criadas} turma(s).`);
    }),
    "avaliacao-editar": (f) => executar(null, async () => {
      const d = dados(f);
      await rpc("avaliacao_editar", { p_id: f.dataset.id, p: { nome: d.nome, nota_maxima: d.nota_maxima, data: d.data || "", prazo: d.prazo || "" } });
      sucesso("Avaliação atualizada. As médias foram recalculadas pelo servidor.");
    }),
    "prova-entregar": (f) => executar(`msg-prova-${f.dataset.pedido}`, async () => {
      await rpc("prova_entregar", { p_pedido: f.dataset.pedido, p_td: f.dataset.td, p_modalidade: f.dataset.mod, p_link: dados(f).link || null });
      await recarregarNoLugar(`${MODALIDADES[f.dataset.mod]} entregue. A coordenação já consegue ver.`);
    }),
    "drive-pasta": (f) => executar("msg-pasta", async () => {
      const url = dados(f).url.trim();
      await rpc("drive_pasta_salvar", { p_professor: f.dataset.prof || null, p_url: url });
      await recarregarNoLugar(url ? "Pasta salva." : "Endereço da pasta removido.");
    }),
    "prova-pedido": (f) => executar("msg-pedido", async () => {
      const d = dados(f);
      const td_ids = valores(f, "td");
      if (!td_ids.length) throw new ErroUsuario("Marque ao menos uma turma.");
      if (!d.prazo) throw new ErroUsuario("Informe o prazo de entrega.");
      await rpc("prova_pedido_salvar", { p: { titulo: d.titulo, categoria: d.categoria, periodo_id: d.periodo_id, prazo: new Date(d.prazo).toISOString(), instrucoes: d.instrucoes, pede_adaptada: !!d.pede_adaptada, td_ids } });
      sucesso(`Pedido “${d.titulo}” enviado a ${td_ids.length} turma(s)/disciplina(s).`);
    }),
    "prova-prazo": (f) => executar(null, async () => {
      const p = (await q(sb.from("prova_pedidos").select("*").eq("id", f.dataset.id)))[0];
      await rpc("prova_pedido_salvar", { p: { ...p, prazo: new Date(dados(f).prazo).toISOString() } });
      sucesso("Prazo atualizado.");
    }),
    "prova-devolver": (f) => executar(null, async () => {
      await rpc("prova_avaliar", { p_envio: f.dataset.id, p_situacao: "devolvida", p_parecer: dados(f).parecer });
      sucesso("Prova devolvida ao professor com o seu parecer.");
    }),
    "periodo-criar": (f) => executar("msg-periodo", async () => {
      const d = dados(f);
      await q(sb.from("periodos").insert({ nome: d.nome.trim(), ano: Number(d.ano), ordem: Number(d.ordem), inicio: d.inicio, fim: d.fim, prazo: d.prazo || null }));
      invalidar("base");
      sucesso("Período criado.");
    }),
    "periodo-editar": (f) => executar("msg-periodo", async () => {
      const d = dados(f);
      await q(sb.from("periodos").update({ nome: d.nome.trim(), inicio: d.inicio, fim: d.fim, prazo: d.prazo || null }).eq("id", f.dataset.id));
      invalidar("base");
      sucesso("Período atualizado.", "#/periodos");
    }),
    calendario: (f) => executar("msg-cal", async () => {
      const d = dados(f);
      await q(sb.from("calendario").insert({ data: d.data, tipo: d.tipo, descricao: d.descricao.trim() }));
      invalidar("base");
      sucesso("Data adicionada ao calendário.");
    }),
    "retificacao-decidir": (f, ev) => executar(null, async () => {
      const d = dados(f);
      const aprovar = ev.submitter ? ev.submitter.value === "1" : false;
      await rpc("retificacao_decidir", { p_id: f.dataset.id, p_aprovar: aprovar, p_parecer: d.parecer });
      sucesso(aprovar ? "Retificação aprovada e aplicada." : "Retificação rejeitada.");
    }),
    "regra-propor": (f) => executar("msg-regra", async () => {
      const d = dados(f);
      const [modo, x] = String(d.arredondamento).split(":");
      const arredondamento = modo === "multiplo" ? { modo: "multiplo_meio_para_cima", casas: 1, multiplo: Number(x) } : { modo, casas: Number(x) };
      const definicao = {
        nota_maxima: 10,
        casas_decimais_lancamento: 2,
        componentes: [
          { codigo: "TESTE", nome: "Teste", peso: Number(d.peso_teste), composicao: d.composicao_teste },
          { codigo: "AVALIACAO", nome: "Avaliação", peso: Number(d.peso_avaliacao), composicao: "media_aritmetica" }
        ],
        arredondamento,
        recuperacao: { modo: d.recuperacao },
        media_referencia: Number(d.media_referencia)
      };
      await rpc("regra_propor", { p: { nome: d.nome, segmento: d.segmento, vigencia_inicio: d.vigencia_inicio, justificativa: d.justificativa, definicao } });
      sucesso("Nova versão enviada como rascunho. A direção precisa aprovar.");
    }),
    "grade-quadro": (f) => executar("msg-quadro", async () => {
      const d = dados(f), tempos = lerTempos(d.tempos);
      await rpc("grade_quadro_salvar", { p_ano: Number(f.dataset.ano), p_segmento: f.dataset.segmento, p_turno: f.dataset.turno, p_tempos: tempos, p_dias: [0, 1, 2, 3, 4, 5].map((i) => Number(d[`d${i}`])) });
      await recarregarNoLugar("Tempos salvos.");
    }),
    "grade-cargas": (f) => executar("msg-cargas", async () => {
      const linhas = [...f.querySelectorAll("tr[data-td]")].map((r) => ({ r, td: r.dataset.td, prof: r.querySelector("select").value, aulas: Number(r.querySelector('[data-carga="aulas"]').value), geminadas: Number(r.querySelector('[data-carga="geminadas"]').value) }));
      const ruim = linhas.find((x) => x.geminadas * 2 > x.aulas);
      if (ruim) {
        ruim.r.querySelector('[data-carga="geminadas"]').focus();
        throw new ErroUsuario("Há mais duplas do que aulas: cada dupla usa duas aulas da semana.");
      }
      for (const x of linhas) if (x.prof !== x.r.dataset.prof) {
        await q(sb.from("turma_disciplinas").update({ professor_id: x.prof || null }).eq("id", x.td));
        x.r.dataset.prof = x.prof;
      }
      await rpc("grade_cargas_salvar", { p_itens: linhas.map(({ td, aulas, geminadas }) => ({ td, aulas, geminadas })) });
      invalidar("tds");
      await recarregarNoLugar("Aulas e professores salvos.");
    }),
    "grade-professor": (f) => executar("msg-bloqueio", async () => {
      const bl = [...f.querySelectorAll(".cel-bl")].filter((c) => c.dataset.estado !== "livre").map((c) => ({ dia: Number(c.dataset.dia), inicio: c.dataset.inicio, fim: c.dataset.fim, tipo: c.dataset.estado }));
      await rpc("grade_professor_salvar", { p_ano: Number(f.dataset.ano), p_professor: f.dataset.prof, p_bloqueios: bl, p_max_dia: Number(dados(f).max) || null });
      await recarregarNoLugar("Bloqueios salvos.");
    }),
    "grade-importar": (f) => executar("msg-grade", async () => {
      const linhas = lerCsv(await textoDaPlanilha(f), ["turma", "serie", "segmento", "turno", "disciplina", "professor", "dia", "inicio", "fim", "tempos"]);
      if (!linhas.length) throw new ErroUsuario("O arquivo não tem linhas de dados.");
      gradePendente = { linhas, ano: Number(dados(f).ano) };
      const r = await rpc("importar_grade", { p_linhas: linhas, p_ano: gradePendente.ano, p_simular: true });
      app.innerHTML = await telaTurmas(relatorioGrade(r));
      document.getElementById("relatorio-grade").scrollIntoView();
    }),
    "equipe-importar": (f) => executar("msg-equipe", async () => {
      const linhas = lerCsv(await textoDaPlanilha(f), ["nome", "funcao", "segmentos", "email", "usuario"]);
      if (!linhas.length) throw new ErroUsuario("O arquivo não tem linhas de dados.");
      if (linhas.length > 200) throw new ErroUsuario("Envie no máximo 200 pessoas por vez.");
      const r = await acessos("equipe_listar"), b = await base();
      equipePendente = conferirEquipe(linhas, r.equipe, b.segmentos.filter((s) => s.habilitado).map((s) => s.codigo));
      app.innerHTML = await telaEquipe(relatorioEquipe(equipePendente));
      document.getElementById("relatorio-equipe").scrollIntoView();
    }),
    "membro-criar": (f) => executar("msg-membro", async () => {
      const d = dados(f);
      const papeis2 = valores(f, "papel");
      if (!papeis2.length) throw new ErroUsuario("Escolha ao menos um perfil.");
      if (papeis2.includes("diretor") && !confirmar(`Dar a ${d.nome} acesso total da direção (notas, equipe, backups e segurança)?`)) return;
      const r = await acessos("membro_criar", { nome: d.nome, usuario: d.usuario || void 0, email: d.email || void 0, papeis: papeis2, escopos: valores(f, "escopo") });
      credencialRecente = { dados: { ...r.conta, precisaMfa: papeis2.some((x) => x !== "professor") }, titulo: "Acesso criado" };
      render();
    }),
    "membro-editar": (f) => executar("msg-membro", async () => {
      const d = dados(f);
      const papeis2 = valores(f, "papel"), eu = f.dataset.id === S.ctx.usuario_id;
      if (!eu && !papeis2.length) throw new ErroUsuario("Escolha ao menos um perfil.");
      await acessos("membro_atualizar", { usuario_id: f.dataset.id, nome: d.nome, email: d.email, ...eu ? {} : { papeis: papeis2, escopos: valores(f, "escopo") } });
      if (eu) S.ctx.nome = d.nome;
      sucesso("Acesso atualizado.", "#/equipe");
    }),
    // portal da família
    "impl-marcar": (f) => executar(null, async () => {
      await rpc("implantacao_marcar", { p_ano: Number(f.dataset.ano), p_item: f.dataset.item, p_feito: true, p_obs: dados(f).obs || null });
      await recarregarNoLugar("Etapa marcada como feita.");
    }),
    "familia-responder": (f) => executar(`msg-resp-${f.dataset.id}`, async () => {
      await rpc("familia_responder", { p_tipo: f.dataset.tipo, p_item: f.dataset.id, p_texto: dados(f).texto });
      S.itemAberto = f.dataset.id;
      await recarregarNoLugar("Mensagem enviada à escola.");
    }),
    "escola-responder": (f) => executar(`msg-er-${f.dataset.familia}`, async () => {
      await rpc("escola_responder", { p_tipo: f.dataset.tipo, p_item: f.dataset.id, p_familia: f.dataset.familia, p_texto: dados(f).texto });
      await recarregarNoLugar("Resposta enviada à família.");
    }),
    "recado-publicar": (f) => executar("msg-recado", async () => {
      const d = dados(f);
      const p = { alvo: d.alvo, titulo: d.titulo, texto: d.texto, permite_resposta: d.permite_resposta === "1" };
      if (d.alvo === "turma") {
        p.turma_ids = valores(f, "turma_ids");
        if (!p.turma_ids.length) throw new ErroUsuario("Marque pelo menos uma turma.");
      }
      if (d.alvo === "aluno") {
        if (!d.aluno_id) throw new ErroUsuario("Escolha a turma e o(a) estudante.");
        p.aluno_id = d.aluno_id;
      }
      if (d.alvo === "escola" && !confirmar("Enviar este recado para TODAS as famílias da escola?")) return;
      await rpc("recado_publicar", { p });
      sucesso("Recado enviado. As famílias já podem ver no portal.", "#/recados");
    }),
    "ocorrencia-registrar": (f) => executar("msg-ocorrencia", async () => {
      const d = dados(f);
      const liberar = gestor() && d.liberar === "1";
      await rpc("ocorrencia_registrar", { p: { aluno_id: d.aluno_id, tipo: d.tipo, data: d.data, titulo: d.titulo, descricao: d.descricao, providencias: d.providencias || "", liberar } });
      sucesso(liberar ? "Ocorrência registrada e liberada para a família." : "Ocorrência registrada. A coordenação revisa antes de a família ver.", gestor() && !liberar ? "#/ocorrencias?status=aguardando" : "#/ocorrencias?status=");
    }),
    "ocorrencia-editar": (f) => executar(null, async () => {
      const d = dados(f);
      await rpc("ocorrencia_editar", { p_id: f.dataset.id, p: { tipo: d.tipo, titulo: d.titulo, descricao: d.descricao, providencias: d.providencias || "" } });
      await recarregarNoLugar("Ocorrência atualizada.");
    }),
    "familia-criar-resp": (f) => executar(null, async () => {
      const d = dados(f);
      const r = await familias("criar", { aluno_id: f.dataset.aluno, tipo: "responsavel", nome: d.nome, parentesco: d.parentesco || null, autorizado_maior: d.autorizado_maior === "1" });
      await mostrarCredenciaisFamilia("Acesso criado", [r.conta]);
    }),
    "familia-vincular": (f) => executar(null, async () => {
      await rpc("familia_vincular_usuario", { p_usuario: dados(f).usuario.trim().toLowerCase(), p_aluno: f.dataset.aluno, p_parentesco: null });
      await recarregarNoLugar("Responsável vinculado a este(a) estudante. Ele(a) usa o mesmo usuário e senha de antes.");
    }),
    "chave-nova": (f) => executar("msg-chave", async () => {
      const r = await acessos("chave_nova", { senha: dados(f).senha });
      f.outerHTML = `<div class="aviso sucesso"><p><strong>Nova chave de recuperação</strong> (aparece só agora; a anterior deixou de valer):</p><p><code class="codigo-segredo" id="chave-gerada">${esc(r.chave)}</code></p>
        <button type="button" class="btn pequeno secundario" data-acao="copiar-credencial" data-texto="${esc(r.chave)}">Copiar</button><p class="pequeno">Guarde impressa num cofre ou num gerenciador de senhas da escola. Quem tiver esta chave consegue entrar como direção.</p></div>`;
    })
  };
  document.addEventListener("submit", (ev) => {
    const f = ev.target.closest("form[data-form]");
    if (!f) return;
    ev.preventDefault();
    const h = formularios[f.dataset.form];
    if (!h) return;
    const bt = ev.submitter || f.querySelector("button[type=submit]");
    if (bt) bt.disabled = true;
    Promise.resolve(h(f, ev)).catch((e) => {
      S.aviso = { tipo: "erro", texto: traduzirErro(e).message };
      render();
    }).finally(() => {
      if (bt && document.body.contains(bt)) bt.disabled = false;
    });
  });
  window.addEventListener("beforeunload", (ev) => {
    if (imp?.ocupado) ev.preventDefault();
    const pendente = E.notas && E.notas.alterados.size && document.querySelector('[data-acao="salvar-notas"]') || document.querySelector(".status-salvamento.pendente");
    if (pendente) {
      ev.preventDefault();
      ev.returnValue = "";
    }
  });
  window.addEventListener("hashchange", render);
  render();
})();
