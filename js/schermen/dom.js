/* Hulpjes voor de schermen. Tekst gaat altijd als tekst het scherm op, nooit als HTML. */
(function (FE) {
  'use strict';

  /** el('button', { class: 'knop', onclick: f }, 'Tekst', anderElement) */
  function el(naam, eigenschappen) {
    const e = document.createElement(naam);
    Object.keys(eigenschappen || {}).forEach(function (k) {
      const w = eigenschappen[k];
      if (w == null || w === false) return;
      if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), w);
      else if (k === 'value' || k === 'checked') e[k] = w;
      else e.setAttribute(k, w === true ? '' : w);
    });
    for (let i = 2; i < arguments.length; i++) voegToe(e, arguments[i]);
    return e;
  }
  function voegToe(e, inhoud) {
    if (inhoud == null || inhoud === false) return;
    if (Array.isArray(inhoud)) inhoud.forEach(function (x) { voegToe(e, x); });
    else e.append(inhoud);
  }

  function knop(tekst, soort, klik, extra) {
    return el('button', Object.assign({ type: 'button', class: 'knop' + (soort ? ' ' + soort : ''), onclick: klik }, extra), tekst);
  }

  /** Opent een venster. vul(inhoud, sluit) zet de inhoud klaar en mag later opnieuw worden aangeroepen. */
  function venster(titel, vul, bijSluiten) {
    const kop = el('h2', { id: 'venster-titel', tabindex: '-1' }, titel);
    const inhoud = el('div', { class: 'venster-inhoud' });
    const d = el('dialog', { 'aria-labelledby': 'venster-titel' });
    const v = {
      el: d,
      open: true,
      sluit: function () { d.close(); },
      toon: function (nieuweTitel, delen) {
        kop.textContent = nieuweTitel;
        inhoud.replaceChildren();
        voegToe(inhoud, delen);
      }
    };
    d.append(el('div', { class: 'venster-kop' }, kop, knop('Sluit', 'stil', v.sluit)), inhoud);
    d.addEventListener('close', function () {
      v.open = false;
      const t = document.getElementById('toast');
      if (d.contains(t)) document.body.append(t);
      d.remove();
      if (bijSluiten) bijSluiten();
    });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    document.body.append(d);
    const eerste = vul(v);
    if (eerste) v.toon(titel, eerste);
    d.showModal();
    if (!d.querySelector('[autofocus]')) kop.focus();
    return v;
  }

  /*
    Typ je iets en tik je daarna op een knop, dan bewaart het veld zichzelf en tekent het scherm opnieuw terwijl je nog drukt.
    De knop onder je vinger wordt dan vervangen en je tik gaat verloren. Daarom wacht het tekenen tot je hebt losgelaten.
  */
  const TYPVELD = 'input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea';
  let gedrukt = false;
  const straks = new Map();
  function losgelaten() {
    gedrukt = false;
    const l = Array.from(straks.values());
    straks.clear();
    l.forEach(function (f) { f(); });
  }
  document.addEventListener('mousedown', function (e) {
    const a = document.activeElement;
    gedrukt = !!(a && a.matches(TYPVELD + ', select') && !a.contains(e.target) && e.target.closest('button, a, label, summary, select, input:not([type=range])'));
  }, true);
  document.addEventListener('mouseup', function () { if (gedrukt) setTimeout(losgelaten, 0); }, true);
  document.addEventListener('click', function () { gedrukt = false; }, true); // wat de knop zelf tekent, mag meteen
  // Met Tab gaat het net zo: eerst moet de focus op het volgende veld staan, dan pas tekenen.
  document.addEventListener('change', function (e) { if (!gedrukt && e.target.matches(TYPVELD)) { gedrukt = true; setTimeout(losgelaten, 0); } }, true);
  ['dragend', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function () { if (gedrukt) losgelaten(); }, true); });
  window.addEventListener('blur', function () { if (gedrukt) losgelaten(); });
  /** Tekent nu, of zodra je loslaat. Per wie blijft alleen het laatste verzoek staan. */
  function naLoslaten(wie, teken) { if (gedrukt) straks.set(wie, teken); else teken(); }

  /** Onthoudt waar je bezig was, met de geselecteerde tekst. zet(houder) zet dat na het tekenen terug en geeft false als de plek weg is. */
  function onthoudFocus() {
    const a = document.activeElement;
    const naam = a && a.dataset ? a.dataset.focus : null;
    const keuze = a && typeof a.selectionStart === 'number' ? [a.value, a.selectionStart, a.selectionEnd] : null;
    return function (houder) {
      const nu = document.activeElement;
      if (!naam || (nu === a && nu.isConnected)) return !!naam;
      const t = houder.querySelector('[data-focus="' + CSS.escape(naam) + '"]:not([disabled])');
      if (!t) return false;
      t.focus({ preventScroll: true });
      if (keuze && typeof t.selectionStart === 'number' && t.value === keuze[0]) t.setSelectionRange(keuze[1], keuze[2]);
      return true;
    };
  }

  let toastKlok = null;
  function toast(tekst, knopTekst, actie) {
    const t = document.getElementById('toast');
    clearTimeout(toastKlok);
    if (!tekst) { t.replaceChildren(); return; }
    // Alles achter een open venster is niet aan te tikken. De melding hoort dus bij het bovenste venster.
    const vensters = document.querySelectorAll('dialog[open]');
    const plek = vensters.length ? vensters[vensters.length - 1] : document.body;
    if (t.parentElement !== plek) plek.append(t);
    t.replaceChildren(el('span', null, tekst));
    if (knopTekst) t.append(knop(knopTekst, '', function () { t.replaceChildren(); actie(); }));
    toastKlok = setTimeout(function () { t.replaceChildren(); }, knopTekst ? 8000 : 3500);
  }

  function download(naam, inhoud) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(inhoud, null, 1)], { type: 'application/json' }));
    const a = el('a', { href: url, download: naam });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  FE.schermen.dom = { el, knop, venster, toast, download, naLoslaten, onthoudFocus };
})(FE);
