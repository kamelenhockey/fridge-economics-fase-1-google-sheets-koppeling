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

  let toastKlok = null;
  function toast(tekst, knopTekst, actie) {
    const t = document.getElementById('toast');
    clearTimeout(toastKlok);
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

  FE.schermen.dom = { el, knop, venster, toast, download };
})(FE);
