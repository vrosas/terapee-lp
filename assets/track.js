/* Eventos de clique do site (Microsoft Clarity + dataLayer + pixel da Meta).
   Incluído em todas as páginas. Não depende do Clarity já ter carregado:
   o snippet do <head> cria a fila window.clarity antes.

   Eventos:
     clique_cadastro   link para web.terapee.com.br/register (na Meta: Lead)
     clique_entrar     link para web.terapee.com.br (login)
     clique_whatsapp   link para o WhatsApp
     menu_abrir        botão do menu no celular
     menu_<item>       link do menu do topo (menu_planos, menu_blog...)
     <data-track>      qualquer elemento com data-track="nome_do_evento"
   A posição do clique (topo, menu, hero, id da seção...) vai na tag
   "<evento>_posicao" do Clarity e no campo "posicao" do dataLayer.

   Campanha: o link de cadastro leva as utm_* da página de chegada, senão o
   aplicativo não sabe de que anúncio a pessoa veio. O fbclid (identificador do
   clique na Meta) e a memória entre páginas (sessionStorage) dependem do aceite
   no aviso de cookies. */
(function () {
  function slug(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }
  function posicao(el) {
    var p = el.closest('[data-pos]');
    if (p) return p.getAttribute('data-pos');
    if (el.closest('.nav')) return 'menu';
    if (el.closest('header')) return 'topo';
    if (el.closest('footer')) return 'rodape';
    var s = el.closest('section[id], [id]');
    return s ? slug(s.id) : 'pagina';
  }
  function envia(nome, pos) {
    (window.dataLayer = window.dataLayer || []).push({ event: nome, posicao: pos });
    if (typeof window.clarity === 'function') {
      window.clarity('event', nome);
      if (pos) window.clarity('set', nome + '_posicao', pos);
    }
  }
  var CAMPANHA_KEY = 'terapee_campanha';
  function aceitou() {
    return typeof window.terapeeConsentGranted === 'function' && window.terapeeConsentGranted();
  }
  function campanha() {
    var ok = aceitou(), achou = {}, tem = false;
    new URLSearchParams(location.search).forEach(function (v, k) {
      if (v && (/^utm_(source|medium|campaign|term|content)$/.test(k) || (k === 'fbclid' && ok))) {
        achou[k] = v; tem = true;
      }
    });
    if (!ok) return achou;
    try {
      if (tem) sessionStorage.setItem(CAMPANHA_KEY, JSON.stringify(achou));
      else achou = JSON.parse(sessionStorage.getItem(CAMPANHA_KEY) || '{}') || {};
    } catch (e) { /* sem armazenamento: vale só nesta página */ }
    return achou;
  }
  function levaCampanha(a) {
    try {
      var c = campanha(), u = new URL(a.href);
      Object.keys(c).forEach(function (k) { u.searchParams.set(k, c[k]); });
      a.href = u.toString();
    } catch (e) { /* link segue como estava */ }
  }
  campanha();

  document.addEventListener('click', function (e) {
    campanha(); // o aceite pode ter vindo depois do carregamento
    var t = e.target;
    if (!t || !t.closest) return;

    if (t.closest('.mobile-toggle')) { envia('menu_abrir', 'topo'); return; }

    var marcado = t.closest('[data-track]');
    if (marcado) envia(marcado.getAttribute('data-track'), posicao(marcado));

    var a = t.closest('a[href]');
    if (!a) return;
    var href = a.getAttribute('href') || '';

    if (/^https?:\/\/web\.terapee\.com\.br\/register/.test(href)) {
      levaCampanha(a);
      envia('clique_cadastro', posicao(a));
      if (aceitou() && typeof window.fbq === 'function') window.fbq('track', 'Lead');
      return;
    }
    if (/^https?:\/\/web\.terapee\.com\.br/.test(href)) { envia('clique_entrar', posicao(a)); return; }
    if (/^https?:\/\/(api\.whatsapp\.com|wa\.me)\//.test(href)) { envia('clique_whatsapp', posicao(a)); return; }
    if (a.closest('header .nav')) envia('menu_' + slug(a.textContent), 'menu');
  }, true);
})();
