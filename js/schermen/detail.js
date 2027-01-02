/*
  Eén product van dichtbij: hoeveel er ligt, wijzigen, verwijderen en waar je het voor gebruikt.
  Op de laptop een vak bij de koelkast, zodat je weekmenu en bon zichtbaar blijven. Op de telefoon schuift het van onder in beeld.
  Kijk je naar een ander moment van de tijdlijn, dan kun je hier alleen kijken.
*/
(function (FE) {
  'use strict';

  const { datum, hoeveelheid, soorten } = FE.kern;
  const { el, knop, venster, toast, onthoudFocus } = FE.schermen.dom;
  const { lijst, uitklap } = FE.schermen.velden;
  const { alsTekst, rond } = FE.reken.eenheden;
  const { administratie, invullen, keuken } = FE.gegevens;
  const { samenhang, tekenproduct } = FE.schermen;
  const W = FE.plan.week;
  const smal = matchMedia('(max-width: 859px)');

  let nu = null; // { app, k, plek, sleutel, id, partij, tekst, fout, terug, venster, kies }
  let zelfSluiten = false;

  function beginTekst(app, k, p, i) { return hoeveelheid.getal(k.lijst.maat(p, i).aantal); }
  function telbaar(p) { return p.begin != null && p.tot === undefined; }

  function open(app, k, plek, sleutel, id) {
    if (nu && nu.sleutel === sleutel && nu.id === id && !nu.venster) { sluit(); return; } // nog een keer tikken sluit het weer
    const terug = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.focus : null;
    sluit(true);
    nu = { app: app, k: k, plek: plek, sleutel: sleutel, id: id, partij: null, tekst: null, fout: '', terug: terug, venster: null };
    const x = k.items().find(function (y) { return y.sleutel === sleutel; });
    if (x && k.el.isConnected && k.el.offsetParent) k.openen(x);
    if (smal.matches || !plek.isConnected || !k.el.offsetParent || k.el.classList.contains('klein')) { // staat de koelkast niet in beeld, dan komt het van onder
      const mijn = nu;
      mijn.venster = venster('', function () { return null; }, function () { if (nu === mijn) { nu = null; app.samenhang.wis(); } });
      mijn.venster.el.classList.add('detail-venster');
      teken();
    } else {
      teken();
      plek.classList.add('open');
      const kop = plek.querySelector('h3');
      if (kop) kop.focus({ preventScroll: true });
    }
  }
  function sluit(stil) {
    if (!nu || zelfSluiten) return;
    const n = nu;
    nu = null;
    zelfSluiten = true;
    if (n.venster && n.venster.open) n.venster.sluit();
    zelfSluiten = false;
    n.plek.replaceChildren();
    n.plek.classList.remove('open');
    n.app.samenhang.wis();
    if (!stil && !n.venster && n.terug) { const t = document.querySelector('[data-focus="' + CSS.escape(n.terug) + '"]'); if (t) t.focus({ preventScroll: true }); }
  }
  /** Is er iets ingetypt dat nog niet bewaard is? Dan gooien we het niet zomaar weg. */
  function vuil() { return !!nu && nu.tekst !== null; }

  function ververs(app, k) { if (nu && nu.k === k) teken(); }

  function teken() {
    const n = nu;
    const app = n.app;
    const b = app.voorstel.basis();
    const T = n.k.tijd();
    const moment = n.k.moment();
    let x = n.sleutel ? n.k.items().find(function (y) { return y.sleutel === n.sleutel; }) : null;
    if (!x && n.id) x = n.k.items().find(function (y) { return y.ingredientId === n.id; }) || null; // op dit moment ligt het ergens anders, of nergens
    if (!x && !n.id) { sluit(true); return; }
    const i = n.id ? b.ctx.ingredienten.get(n.id) : null;
    const naam = x ? x.naam : i ? i.naam : 'Product';
    const terug = onthoudFocus();
    const delen = x && x.soort === 'bakje' ? bakjeDelen(app, x, moment) : productDelen(app, b, T, x, i, moment);
    if (n.venster) n.venster.toon(naam, delen.concat(knoppenOnder(app, b, x, i, moment)));
    else {
      n.plek.replaceChildren(el('section', { class: 'detail', 'aria-label': naam },
        el('div', { class: 'detail-kop' }, beeld(app, x, i), el('div', null, el('h3', { tabindex: '-1' }, naam), el('p', null, regel(app, x, moment))), knop('Sluit', 'stil', function () { sluit(); }, { 'data-focus': 'detail-sluit', 'aria-label': 'Sluit ' + naam.toLowerCase() })),
        delen.flat(4).filter(Boolean), knoppenOnder(app, b, x, i, moment)));
    }
    terug(n.venster ? n.venster.el : n.plek);
  }

  function beeld(app, x, i) {
    if (x && x.soort === 'bakje') { const r = FE.gegevens.gerechten.lees(x.bakje.receptId) || app.voorstel.basis().ctx.recepten.find(function (y) { return y.id === x.bakje.receptId; }); const t = tekenproduct.bakje(r ? r.beeld : null); return el('span', { class: 'detail-beeld' }, maatVan(t)); }
    return i ? el('span', { class: 'detail-beeld' }, maatVan(tekenproduct.teken(i, { aantal: x ? x.aantal : null, inhoud: x ? x.inhoud : null }))) : null;
  }
  function maatVan(t) { const f = Math.min(44 / t.h, 44 / t.w); t.svg.style.cssText = 'width:' + (t.w * f).toFixed(1) + 'px;height:' + (t.h * f).toFixed(1) + 'px'; return t.svg; }

  function regel(app, x, moment) {
    if (!x) return moment ? 'Ligt er dan niet' : 'Niet in huis';
    const d = FE.schermen.koelkast.gebruiksdag(x, app.vandaag());
    return [moment ? 'Dan ' + x.tekst : x.tekst, soorten.PLAATSEN[x.plaats] ? 'in je ' + soorten.PLAATSEN[x.plaats].toLowerCase() : null, d].filter(Boolean).join(', ');
  }

  // ---------- Een product ----------

  function productDelen(app, b, T, x, i, moment) {
    const v = T && i ? samenhang.verdeling(T, { ctx: b.ctx, uitkomst: (app.voorstel.actief && app.voorstel.actief.uitkomst) || b.uitkomst }, i.id) : null;
    app.samenhang.kies(i ? i.id : null, v, i ? i.eenheid : 'g');
    const plaats = x ? x.plaats : i ? i.plaats : 'koelkast';
    return [
      nu.venster ? el('p', { class: 'detail-regel' }, regel(app, x, moment)) : null,
      moment ? el('p', { class: 'kader' }, 'Je kijkt naar een ander moment. Ga terug naar nu om iets te wijzigen.') : x ? wijzigen(app, x, i) : null,
      v ? gebruik(app, b, T, i, v, plaats, moment) : null
    ];
  }

  function wijzigen(app, x, i) {
    if (x.soort === 'basis') return el('p', null, 'Dit heb je altijd in huis. Het telt niet mee op de bon. ', knop('Wijzig', 'tekst', function () { FE.schermen.invoer.basis(app); }, { 'data-focus': 'detail-basis' }));
    if (!x.partijen.length) return null;
    const keuze = x.partijen.find(function (p) { return p.id === nu.partij; }) || x.partijen[0];
    nu.partij = keuze.id;
    const p = keuze.partij;
    const delen = [];
    if (x.partijen.length > 1) {
      delen.push(lijst('Welk pak?', x.partijen.map(function (y) { return [y.id, (y.aantal == null ? 'hoeveelheid onbekend' : alsTekst(y.aantal, i.eenheid)) + (y.partij.gebruikVoor ? ', t/m ' + datum.kort(y.partij.gebruikVoor) : '')]; }), keuze.id, function (w) { nu.partij = w; nu.tekst = null; nu.fout = ''; teken(); }, 'detail-partij'));
    }
    if (!telbaar(p)) { // een schatting of nooit geteld
      delen.push(el('div', { class: 'knoppen' }, knop('Tel precies', 'hoofd', function () { FE.schermen.invoer.een(app, p.id, 'exact'); }, { 'data-focus': 'detail-tel' })));
      return delen;
    }
    const m = nu.k.lijst.maat(p, i);
    const was = hoeveelheid.getal(m.aantal);
    const veld = el('input', { type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', id: 'detail-aantal', value: nu.tekst === null ? was : nu.tekst, 'data-focus': 'detail-aantal', 'aria-label': i.naam + ' in huis, in ' + m.eenheid, 'aria-describedby': 'detail-fout', 'aria-invalid': nu.fout ? 'true' : null,
      oninput: function () { nu.tekst = veld.value === was ? null : veld.value; }, onkeydown: function (e) { if (e.key === 'Enter') { e.preventDefault(); bewaar(app, p.id, m.eenheid); } } });
    const stap = function (richting) {
      return function () {
        const er = hoeveelheid.leesVoorraad(veld.value);
        const n = er.ok ? er.aantal : m.aantal;
        const s = nu.k.lijst.stapVan(m.eenheid, richting < 0 ? n - 0.001 : n);
        const t = hoeveelheid.getal(Math.max(0, rond(richting < 0 ? Math.ceil(n / s) * s - s : Math.floor(n / s) * s + s)));
        veld.value = t;
        nu.tekst = t === was ? null : t;
      };
    };
    delen.push(el('div', { class: 'detail-aantal' }, el('div', { class: 'stapper' }, knop('−', 'rond', stap(-1), { 'aria-label': 'Minder ' + i.naam.toLowerCase(), 'data-focus': 'detail-min' }), veld, el('span', { class: 'maat', 'aria-hidden': 'true' }, m.eenheid), knop('+', 'rond', stap(1), { 'aria-label': 'Meer ' + i.naam.toLowerCase(), 'data-focus': 'detail-plus' })),
      nu.venster ? null : knop('Bewaar', 'hoofd', function () { bewaar(app, p.id, m.eenheid); }, { 'data-focus': 'detail-bewaar' })),
    el('p', { class: 'fout', id: 'detail-fout', role: 'alert' }, nu.fout));
    return delen;
  }

  async function bewaar(app, id, eenheid) {
    if (nu.tekst === null) { if (nu.venster) sluit(); return; }
    const r = hoeveelheid.leesVoorraad(nu.tekst);
    if (!r.ok) { nu.fout = r.fout; teken(); return; }
    const n = nu;
    const stand = app.blad().stand;
    const rec = stand.records.get(id);
    if (!rec || rec.verwijderd) { toast('Dit product is intussen verwijderd.'); sluit(true); return; }
    const voor = { begin: rec.velden.begin };
    if (rec.velden.bevestigdOp) voor.bevestigdOp = rec.velden.bevestigdOp;
    const naam = (keuken.ingredienten(stand).find(function (x) { return x.id === rec.velden.ingredientId; }) || { naam: 'Product' }).naam;
    n.tekst = null;
    n.fout = '';
    const gelukt = await app.wijzig(function (blad) { const l = administratie.tel(blad.stand, blad.stand.records.get(id), { aantal: r.aantal, eenheid: eenheid }, app.vandaag()); return l.length ? blad.voerUit(l) : null; });
    if (!gelukt) return;
    if (nu === n && (n.venster || !r.aantal)) sluit(true);
    toast(naam + ': ' + (r.aantal ? alsTekst(r.aantal, eenheid) : 'op'), 'Ongedaan maken', function () {
      app.wijzig(function (blad) { const y = blad.stand.records.get(id); const l = y && !y.verwijderd ? invullen.gewijzigd(y, voor) : []; return l.length ? blad.voerUit(l) : null; });
    });
  }
  async function verwijder(app, x) {
    const id = nu.partij;
    sluit(true);
    if (!(await app.wijzig(function (blad) { return blad.voerUit([invullen.weg(blad.stand.records.get(id))]); }))) return;
    toast(x.naam + ' is uit je voorraad', 'Ongedaan maken', function () { app.wijzig(function (blad) { return blad.zetTerug(id); }); });
  }

  /** De knoppen die op de telefoon onderaan in beeld blijven. */
  function knoppenOnder(app, b, x, i, moment) {
    if (moment) return el('div', { class: 'knoppen' + (nu.venster ? ' plakkend' : '') }, knop('Terug naar nu', nu.venster ? 'hoofd' : '', function () { const k = nu.k; if (nu.venster) sluit(true); k.zetMoment(null); }, { 'data-focus': 'detail-nu' }));
    const keuze = x && x.soort === 'product' ? x.partijen.find(function (p) { return p.id === nu.partij; }) : null;
    if (!keuze) return null;
    const meer = [knop('Verwijder', nu.venster ? '' : 'tekst', function () { verwijder(app, x); }, { 'data-focus': 'detail-weg' }), knop('Meer instellen', nu.venster ? '' : 'tekst', function () { const id = nu.partij; if (nu.venster) sluit(true); FE.schermen.invoer.een(app, id); }, { 'data-focus': 'detail-meer', 'aria-label': 'Plek, datum en opzijzetten' })];
    if (!nu.venster) return el('div', { class: 'knoppen detail-onder' }, meer);
    return el('div', { class: 'knoppen plakkend' }, telbaar(keuze.partij) ? knop('Bewaar', 'hoofd', function () { bewaar(app, keuze.id, nu.k.lijst.maat(keuze.partij, i).eenheid); }, { 'data-focus': 'detail-bewaar' }) : null, meer);
  }

  // ---------- Waar gebruik ik dit? ----------

  function gebruik(app, b, T, i, v, plaats, moment) {
    const openMaaltijd = function (plek) { const a = app.voorstel.actief; if (a) { toast('Kies eerst Toepassen of Terug.'); return; } if (nu.venster) sluit(true); FE.schermen.maaltijd.open(app, plek); };
    const zin = samenhang.zin(v, i.eenheid, plaats);
    return el('div', { class: 'detail-gebruik' }, el('h4', null, 'Waar gebruik ik dit?'),
      v.onbekend ? el('p', { class: 'klein' }, 'We weten niet precies hoeveel er ligt. Tel het één keer, dan klopt deze berekening.') : null,
      v.basis ? null : zin ? el('p', { class: 'verdeelzin', 'data-verdeling': i.id }, zin + (/[.]$/.test(zin) ? '' : '.')) : null,
      samenhang.balk(v), v.delen.length ? samenhang.lijst(v, i.eenheid, openMaaltijd) : v.basis ? el('p', { class: 'klein' }, 'Deze week in geen enkel gerecht.') : null,
      v.basis ? null : uitklap('detail-rekening', 'Hoe is dit uitgerekend?', null, rekening(T, i, moment)),
      moment || !b.plan || app.voorstel.actief ? null : kiezer(app, b, i));
  }
  /** Elke stap van de telling tot het gekozen moment: wat je had, wat erbij kwam, wat eraf ging en wat er dan ligt. */
  function rekening(T, i, moment) {
    const r = T.rekening(i.id, moment || 'eind');
    const teken = function (n) { return (n > 0 ? '+\u00a0' : '−\u00a0') + alsTekst(Math.abs(n), i.eenheid); };
    if (!r.rijen.length) return el('p', { class: 'klein' }, r.onbekend ? 'Geen gegevens van dit moment.' : 'Er is nog niets geteld, gekocht of gebruikt.');
    return el('table', { class: 'rekening', role: 'table' }, el('thead', null, el('tr', null, el('th', { scope: 'col' }, 'Wat'), el('th', { scope: 'col' }, 'Aantal'), el('th', { scope: 'col' }, 'Dan ligt er'))),
      el('tbody', null, r.rijen.map(function (x) {
        return el('tr', { class: x.soort + (x.bevestigd ? '' : ' straks') }, el('th', { scope: 'row' }, x.naam, el('small', null, (x.datum > '0001' ? datum.lang(x.datum) : '') + (x.bevestigd ? '' : ', verwacht'))),
          el('td', null, x.soort === 'begin' ? alsTekst(x.aantal, i.eenheid) : x.soort === 'tekort' ? alsTekst(x.aantal, i.eenheid) + ' te weinig' : teken(x.aantal)), el('td', null, alsTekst(x.na, i.eenheid)));
      })));
  }
  /** Hetzelfde als slepen naar een dag, maar dan met een keuzelijst. */
  function kiezer(app, b, i) {
    const l = W.lijst(b.plan).filter(function (m) { return m.datum >= b.vandaag && !m.klaar && m.wat !== 'elders'; });
    if (!l.length) return null;
    return lijst('Kies hier een gerecht mee', [['', 'Kies een maaltijd']].concat(l.map(function (m) { const t = W.naamVan(m.id); return [m.id, t.charAt(0).toUpperCase() + t.slice(1) + (m.wat === 'maken' && m.recept ? ', nu ' + m.recept.naam.toLowerCase() : '')]; })), '', function (id) {
      if (!id) return;
      if (nu.venster) sluit(true);
      FE.schermen.maaltijd.open(app, id, { zoek: i.naam });
    }, 'detail-maaltijd');
  }

  // ---------- Een bakje met klaargemaakte porties ----------

  function bakjeDelen(app, x, moment) {
    const k = x.bakje;
    app.samenhang.kies(null);
    const zet = function (velden, tekst, terug) {
      return async function () {
        if (!(await app.wijzig(function (blad) { const l = administratie.bewaarPorties(blad.stand, k.id, velden); return l.length ? blad.voerUit(l) : null; }))) return;
        sluit(true);
        toast(tekst, 'Ongedaan maken', function () { app.wijzig(function (blad) { const l = administratie.bewaarPorties(blad.stand, k.id, terug); return l.length ? blad.voerUit(l) : null; }); });
      };
    };
    const echt = k.bevestigd && !k.zelf && !moment;
    return [nu.venster ? el('p', { class: 'detail-regel' }, regel(app, x, moment)) : null,
      el('p', null, k.bevestigd ? 'Klaargemaakt op ' + datum.lang(k.datum) + '.' : 'Dit maak je volgens je weekmenu op ' + datum.lang(k.datum) + ' klaar.'),
      echt ? el('div', { class: 'knoppen' },
        x.plaats === 'koelkast' ? knop('Zet in de vriezer', 'hoofd', zet({ vriezer: (k.vriezer || 0) + x.porties }, 'In de vriezer gezet', { vriezer: k.vriezer || 0 }), { 'data-focus': 'bakje-vriezer' }) : knop('Zet in de koelkast', 'hoofd', zet({ vriezer: 0 }, 'In de koelkast gezet', { vriezer: k.vriezer || 0 }), { 'data-focus': 'bakje-koelkast' }),
        knop('Is op', '', zet({ op: true }, 'Op', { op: false }), { 'data-focus': 'bakje-op' })) : null];
  }

  // Ga je verder met iets anders, dan verdwijnt de uitleg vanzelf. Een getal dat je aan het typen was blijft staan.
  document.addEventListener('pointerdown', function (e) {
    if (!nu || nu.venster || vuil() || nu.plek.contains(e.target) || e.target.closest('dialog, .toast, .ding, [data-vakding], .meer-plank, [data-bonproduct], .kijklijst')) return;
    sluit(true);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nu && !nu.venster && !e.defaultPrevented && !document.querySelector('dialog[open]')) { e.preventDefault(); sluit(); } });
  smal.addEventListener('change', function () { sluit(true); });

  FE.schermen.detail = { open, sluit, ververs, vuil, bezig: function () { return !!nu; } };
})(FE);
