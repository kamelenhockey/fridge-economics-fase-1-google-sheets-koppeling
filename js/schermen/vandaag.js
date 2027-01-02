/* Het beginscherm op de telefoon: wat eet je zo, wat ligt er, en wat kost je week? Eén blik, met de weg naar de rest. */
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { week: W } = FE.plan;
  const { plaatjes, dagweergave } = FE.schermen;
  const DAN = { ontbijt: 'Het ontbijt', lunch: 'De lunch', diner: 'Het avondeten' };

  function maak(app) {
    const houder = document.getElementById('scherm-vandaag');
    const kop = el('div', { class: 'vandaag-kop' });
    const eten = el('section', { class: 'zo', 'aria-label': 'Eerstvolgende maaltijd' });
    const vond = el('section', { class: 'zo zo-vond', 'aria-label': 'Je laatste maaltijd', hidden: true });
    const kast = el('section', { class: 'vandaag-kast', 'aria-label': 'Je koelkast' });
    const prijs = el('div', { class: 'vandaag-prijs' });
    const alles = [kop, eten, vond, kast, prijs];
    let bezigMet = null; // deze maaltijd blijft staan zolang je hem net beoordeelt

    /** De eerste maaltijd die nog komt en waar iets te eten valt. */
    function volgende(b) { return b.plan ? W.lijst(b.plan).filter(function (m) { return m.datum >= b.vandaag && !m.klaar && (m.wat === 'maken' || m.wat === 'rest'); }).sort(function (x, y) { return x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : W.SOORTEN.indexOf(x.soort) - W.SOORTEN.indexOf(y.soort); })[0] || null : null; }

    function toonEten(b) {
      const m = volgende(b);
      if (!m) {
        eten.replaceChildren(el('h2', null, b.plan ? 'Deze week is alles gegeten' : 'Nog geen weekmenu'), el('p', null, b.plan ? 'Plan vast de volgende week.' : 'Kies welke maaltijden je thuis eet. De app zoekt er gerechten bij.'),
          el('div', { class: 'knoppen' }, knop(b.plan ? 'Naar volgende week' : 'Maak een weekmenu', 'hoofd', function () { app.kiesScherm('menu'); if (b.plan) app.kiesWeek(datum.verschuif(b.week, 7)); }, { 'data-focus': 'zo-plan' })));
        return;
      }
      const bron = m.wat === 'rest' && m.van ? W.moment(b.plan, m.van) : m;
      const r = bron.recept ? b.ctx.zoek(bron.recept.id, bron.recept.versie, bron.recept.variant) : null;
      const wanneer = m.datum === b.vandaag ? 'vandaag' : m.datum === datum.verschuif(b.vandaag, 1) ? 'morgen' : datum.dagnaam(m.datum);
      const n = W.porties(b.plan, m.id) || m.eten;
      const t = r ? FE.plan.recept.tijd(r, 1) : null;
      const kan = m.wat === 'maken' && r;
      const kook = function () { FE.schermen.aankoop.koken(app, b.week, m.id, function () { app.toon(); }); };
      eten.replaceChildren.apply(eten, [
        el('div', { class: 'zo-kop' }, plaatjes.gerecht(r ? r.beeld : { vorm: 'leeg' }, r), el('div', null, el('p', null, DAN[m.soort] + ' van ' + wanneer), el('h2', null, r ? (m.wat === 'rest' ? 'Restje ' + r.naam.toLowerCase() : r.naam) : 'Nog geen gerecht gekozen'),
          kan ? el('p', { class: 'klein' }, [t.actief == null ? null : t.actief + ' min werk', t.totaal == null ? null : 'klaar na ' + t.totaal + ' min', n + (n === 1 ? ' portie' : ' porties')].filter(Boolean).join(', ')) : null)),
        kan && r.stappen.length ? el('details', { class: 'zo-bereiding' }, el('summary', { 'data-focus': 'zo-bereiding' }, 'Bekijk de bereiding'), dagweergave.bereiding(b, b.plan, m, r)) : null,
        el('div', { class: 'knoppen' },
          kan ? FE.schermen.kookstand.startknop(app, { week: b.week, plek: m.id, recept: bron.recept, porties: n }, 'hoofd', 'zo-koken') : null,
          kan && m.datum <= b.vandaag ? knop('Gekookt', '', kook, { 'data-focus': 'zo-gekookt', 'aria-label': r.naam + ' is gekookt' }) : null,
          knop(r ? 'Bekijk of wissel' : 'Kies een gerecht', kan ? '' : 'hoofd', function () { FE.schermen.maaltijd.open(app, m.id); }, { 'data-focus': 'zo-maaltijd' }),
          knop('Wat kan ik nu maken?', 'tekst', function () { FE.schermen.vanavond.open(app); }, { 'data-focus': 'zo-vanavond' }))].filter(Boolean));
    }

    /** Vraagt vrijblijvend naar wat je vandaag of gisteren at. Sla je over, dan komt de vraag niet terug. */
    function toonVraag(b) {
      const sla = new Set(Array.from(app.later).filter(function (x) { return x.indexOf('oordeel:') === 0; }).map(function (x) { return x.slice(8); }));
      const net = bezigMet && !sla.has(bezigMet) ? b.stand.records.get(bezigMet) : null;
      const r = net && !net.verwijderd ? net : FE.gegevens.oordelen.vraag(b.stand, app.vandaag(), sla);
      vond.hidden = !r;
      if (!r) { vond.replaceChildren(); return; }
      vond.replaceChildren(el('p', null, (r.recordType === 'gegeten' ? 'Je at een restje: ' : 'Je maakte: ') + r.velden.naam), FE.schermen.beoordeling.blok(app, r, function () { bezigMet = r.recordId; app.toon(); }, { overslaan: async function () { bezigMet = null; await app.zetLater(['oordeel:' + r.recordId], true); app.toon(); } }));
    }

    function toonPrijs(b) {
      const c = b.cijfers || b.uitkomst.manden.vrij || { volledig: false }; // zonder weekmenu tellen alleen je losse eetmomenten
      const nodig = b.uitkomst.behoefte.length;
      const budget = b.ctx.weekbudget;
      const over = budget != null && c.volledig ? budget - b.ctx.betaald - c.cent : null;
      prijs.replaceChildren(el('button', { type: 'button', class: 'weekprijs', 'data-focus': 'weekprijs', onclick: function () { app.naarBon(); } },
        el('span', null, nodig ? 'Nog te kopen deze week' : 'Deze week'), el('strong', { class: 'getal', id: 'weekprijs' }, !nodig ? 'niets te kopen' : c.volledig ? geld.alsEuro(c.cent) : 'niet compleet'),
        el('small', { class: over != null && over < 0 ? 'te-veel' : null }, !nodig ? 'Alles is in huis of gekocht' : over == null ? (budget == null ? 'Nog geen weekbudget' : 'Niet elke prijs is bekend') : over < 0 ? geld.alsEuro(-over) + ' boven je budget' : geld.alsEuro(over) + ' over van ' + geld.alsEuro(budget))));
    }

    function toon() {
      if (houder.children.length !== alles.length) houder.replaceChildren.apply(houder, alles);
      const terug = FE.schermen.dom.onthoudFocus();
      const b = app.voorstel.basis();
      kop.replaceChildren(el('h1', null, 'Vandaag'), el('p', null, datum.lang(app.vandaag())));
      toonEten(b);
      toonVraag(b);
      toonPrijs(b);
      app.koelkast.toon(kast, { klein: true });
      terug(houder);
    }
    const naar = knop('Naar je voorraad', 'tekst', function () { app.kiesScherm('bon'); }, { 'data-focus': 'zo-voorraad' });
    kast.append(el('div', { class: 'vandaag-kastkop' }, el('h2', null, 'In je koelkast'), naar));
    return { toon: toon };
  }

  FE.schermen.vandaag = { maak };
})(FE);
