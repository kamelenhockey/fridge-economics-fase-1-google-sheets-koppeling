/* Invoervelden die in meerdere vensters van de weekplanner terugkomen. */
(function (FE) {
  'use strict';

  const { el, knop, venster, naLoslaten, onthoudFocus } = FE.schermen.dom;

  /** Plus en min, of typ het getal. op(getal) */
  function stapper(naam, waarde, min, max, op, focus) {
    const zet = function (n) { if (Number.isInteger(n) && n >= min && n <= max && n !== waarde) op(n); else invoer.value = waarde; };
    const invoer = el('input', { type: 'text', inputmode: 'numeric', value: String(waarde), 'aria-label': naam, 'data-focus': focus + '-getal', autocomplete: 'off', onchange: function () { zet(Number(invoer.value)); } });
    return el('div', { class: 'stapper', role: 'group', 'aria-label': naam },
      knop('−', 'rond', function () { zet(waarde - 1); }, { 'aria-label': naam + ', één minder', disabled: waarde <= min, 'data-focus': focus + '-min' }), invoer,
      knop('+', 'rond', function () { zet(waarde + 1); }, { 'aria-label': naam + ', één meer', disabled: waarde >= max, 'data-focus': focus + '-plus' }));
  }
  /** Eén keuze uit een rijtje. opties: [[waarde, tekst]] */
  function keuzerij(naam, opties, gekozen, op, focus) {
    return el('div', { class: 'keuzerij', role: 'group', 'aria-label': naam }, opties.map(function (o) {
      return el('button', { type: 'button', 'aria-pressed': String(o[0] === gekozen), 'data-focus': focus + '-' + o[0], onclick: function () { if (o[0] !== gekozen) op(o[0]); } }, o[1]);
    }));
  }
  function schakel(tekst, aan, op, focus) {
    return el('label', { class: 'schakelaar' }, el('input', { type: 'checkbox', checked: !!aan, 'data-focus': focus, onchange: function (e) { op(e.target.checked); } }), tekst);
  }
  /** Een keuzelijst met label. De waarden zijn altijd tekst. */
  function lijst(tekst, opties, gekozen, op, focus) {
    const s = el('select', { 'data-focus': focus, onchange: function () { op(s.value); } }, opties.map(function (o) { return el('option', { value: o[0] }, o[1]); }));
    s.value = gekozen == null ? '' : String(gekozen);
    return el('label', { class: 'veld' }, tekst, s);
  }
  /** Een geheel getal of leeg. op(getal | null) */
  function getal(tekst, waarde, o, op, focus) {
    const fout = el('small', { class: 'fout', role: 'alert' });
    const i = el('input', { inputmode: 'numeric', autocomplete: 'off', value: waarde == null ? '' : String(waarde), placeholder: o.leeg || 'geen', 'data-focus': focus, onchange: function () {
      const s = i.value.trim();
      const n = s === '' ? null : Number(s.replace(',', '.'));
      const ok = n === null || (Number.isInteger(n) && n >= (o.min || 0) && n <= o.max);
      fout.textContent = ok ? '' : 'Vul een heel getal in van ' + (o.min || 0) + ' tot en met ' + o.max + '.';
      if (ok && n !== (waarde == null ? null : waarde)) op(n);
    } });
    return el('label', { class: 'veld' }, tekst, el('span', { class: 'met-eenheid' }, i, o.eenheid ? el('span', null, o.eenheid) : null), fout);
  }

  const openGezet = new Map(); // een uitgeklapt deel blijft open als het scherm opnieuw tekent
  /** Een regel die je openklapt. Zo staat alleen wat je vaak nodig hebt meteen in beeld. o: { open: begin open, klasse, kop: een echte kop van dit scherm } */
  function uitklap(naam, titel, uitleg, inhoud, o) {
    if (!openGezet.has(naam)) openGezet.set(naam, !!(o && o.open));
    return el('details', { class: 'uitklap' + (o && o.klasse ? ' ' + o.klasse : ''), 'data-uitklap': naam, open: openGezet.get(naam), ontoggle: function (e) { if (e.target.dataset.uitklap === naam) openGezet.set(naam, e.target.open); } },
      el('summary', { 'data-focus': 'klap-' + naam }, el('span', null, el(o && o.kop ? 'h2' : 'strong', null, titel), uitleg ? el('small', null, uitleg) : null)), inhoud);
  }
  /** Zorgt dat dit deel open staat als het scherm straks verschijnt. */
  function klapOpen(naam) { openGezet.set(naam, true); document.querySelectorAll('[data-uitklap="' + naam + '"]').forEach(function (d) { d.open = true; }); }
  /** Een knop met een regel uitleg eronder, voor in een uitgeklapt deel. */
  function keuzeregel(titel, uitleg, klik, focus, extra) {
    const id = 'kr-' + focus;
    return el('button', Object.assign({ type: 'button', class: 'keuzeregel', onclick: klik, 'data-focus': focus, 'aria-labelledby': id, 'aria-describedby': id + '-uitleg' }, extra), el('strong', { id: id }, titel), el('span', { id: id + '-uitleg' }, uitleg));
  }

  /**
   * Een venster dat zichzelf na elke wijziging opnieuw tekent en de focus vasthoudt.
   * bouw(w) geeft { titel, delen }. w.teken() tekent opnieuw, w.sluit() sluit.
   */
  function levend(bouw, o) {
    const w = { teken: function () {}, sluit: function () {} };
    venster('', function (v) {
      w.el = v.el;
      if (o && o.klasse) v.el.classList.add(o.klasse);
      w.sluit = v.sluit;
      w.teken = function (naarBoven) { naLoslaten(w, function () { teken(naarBoven); }); };
      const teken = function (naarBoven) {
        if (!v.open) return;
        const terug = onthoudFocus();
        const plek = v.el.scrollTop;
        const r = bouw(w);
        if (!r) { v.sluit(); return; }
        v.toon(r.titel, r.delen);
        v.el.scrollTop = naarBoven ? 0 : plek;
        if (!terug(v.el) && v.el.open) v.el.querySelector('h2').focus({ preventScroll: true });
      };
      w.teken();
    }, o && o.bijSluiten);
    return w;
  }

  FE.schermen.velden = { stapper, keuzerij, schakel, lijst, getal, uitklap, klapOpen, keuzeregel, levend };
})(FE);
