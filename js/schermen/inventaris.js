/* Je keuken: tik aan wat je hebt. Zodra je dit bewaart, stelt de app niets meer voor wat je niet kunt maken. */
(function (FE) {
  'use strict';

  const { ids } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { stapper, keuzerij, levend } = FE.schermen.velden;
  const { SPULLEN, KLEIN, GROOT, AANGENOMEN, STUDENT } = FE.gegevens.spullen;
  const { weekmenu } = FE.gegevens;

  function open(app, klaar) {
    const begin = weekmenu.profiel(app.blad().stand).keuken;
    let nu = Object.assign({}, begin.spullen);

    levend(function (w) {
      const zet = function (id, x) { nu = Object.assign({}, nu); if (x) nu[id] = x; else delete nu[id]; w.teken(); };
      const snel = function (tekst, set) { return el('button', { type: 'button', class: 'knop keuzeknop', 'aria-pressed': String(ids.stabiel(nu) === ids.stabiel(set)), 'data-focus': 'set-' + tekst, onclick: function () { nu = Object.assign({}, set); w.teken(); } }, tekst); };
      const tegel = function (s) {
        const x = nu[s.id];
        const nieuw = { aantal: s.id === 'kookplaat' ? 4 : 1, porties: s.porties ? GROOT[s.id] : null };
        return el('li', { class: 'spul' + (x ? ' aan' : ''), 'data-spul': s.id },
          el('button', { type: 'button', class: 'spul-knop', 'aria-pressed': String(!!x), 'data-focus': 'spul-' + s.id, onclick: function () { zet(s.id, x ? null : nieuw); } }, FE.schermen.plaatjes.spul(s), el('strong', null, s.naam), el('span', null, x ? 'Heb ik' : 'Heb ik niet')),
          x && s.max ? stapper(s.tel ? 'Aantal ' + s.tel : 'Aantal keer ' + s.naam.toLowerCase(), x.aantal, 1, s.max, function (n) { zet(s.id, Object.assign({}, x, { aantal: n })); }, 'aantal-' + s.id) : null,
          x && s.tel ? el('small', null, s.tel) : null,
          x && s.porties ? keuzerij('Grootte van je ' + s.naam.toLowerCase(), [['klein', KLEIN + ' porties'], ['groot', GROOT[s.id] + ' porties']], x.porties <= KLEIN ? 'klein' : 'groot', function (g) { zet(s.id, Object.assign({}, x, { porties: g === 'klein' ? KLEIN : GROOT[s.id] })); }, 'maat-' + s.id) : null);
      };
      return { titel: 'Wat staat er in je keuken?', delen: [
        el('p', { class: begin.ingesteld ? 'klein' : 'kader' }, begin.ingesteld ? 'De app stelt alleen voor wat je hiermee kunt maken.' : 'Dit heeft de app nu aangenomen. Pas het aan en bewaar het. Daarna stelt de app alleen voor wat je hiermee kunt maken.'),
        el('div', { class: 'knoppen' }, snel('Gewone keuken', AANGENOMEN), snel('Studentenkeuken', STUDENT), knop('Alles uit', '', function () { nu = {}; w.teken(); }, { 'data-focus': 'alles-uit' })),
        [['apparaat', 'Apparaten'], ['gerei', 'Pannen en gerei']].map(function (g) { return el('section', null, el('h3', null, g[1]), el('ul', { class: 'spullen' }, SPULLEN.filter(function (s) { return s.groep === g[0]; }).map(tegel))); }),
        el('div', { class: 'knoppen plakkend' }, knop('Bewaar mijn keuken', 'hoofd', async function () {
          const l = weekmenu.zetKeuken(app.blad().stand, nu);
          if (l.length && !(await app.wijzig(function (blad) { return blad.voerUit(l); }))) return;
          w.sluit();
          toast('Je keuken is bewaard');
          if (klaar) klaar();
        }, { 'data-focus': 'bewaar' }), knop('Annuleren', '', function () { w.sluit(); if (klaar) klaar(); }))
      ] };
    }, { klasse: 'breed' });
  }

  FE.schermen.inventaris = { open };
})(FE);
