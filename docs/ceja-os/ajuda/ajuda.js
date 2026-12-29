// Página de ajuda: mostra um público por vez, abre o guia do endereço e filtra pela busca. Sem JavaScript, tudo aparece.
(() => {
  const $ = (s) => [...document.querySelectorAll(s)], partes = $(".publico"), escolha = $(".escolha a"), campo = document.getElementById("busca"), nada = document.getElementById("nada");
  const limpo = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  let atual = null;
  function filtrar() {
    const q = limpo(campo.value).split(/\s+/).filter(Boolean);
    let n = 0;
    partes.forEach((s) => {
      s.hidden = s.id !== atual;
      s.querySelectorAll(".guia").forEach((g) => {
        g.hidden = !q.every((p) => limpo(g.textContent).includes(p));
        if (!s.hidden && !g.hidden) n++;
      });
      s.querySelectorAll("h3").forEach((h) => h.hidden = !s.querySelector(".duvida:not([hidden])"));
    });
    nada.hidden = !atual || n > 0;
  }
  function abrir() {
    const alvo = document.getElementById(location.hash.slice(1)), parte = alvo && alvo.closest(".publico");
    atual = parte ? parte.id : null;
    campo.value = "";
    campo.parentElement.hidden = !atual;
    escolha.forEach((a) => a.getAttribute("href") === "#" + atual ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
    filtrar();
    if (alvo && alvo.tagName === "DETAILS") { alvo.open = true; alvo.scrollIntoView(); }
  }
  campo.addEventListener("input", filtrar);
  window.addEventListener("hashchange", abrir);
  abrir();
})();
