/* Voorraad, losse eetmomenten en prijzen voor de gekozen week, met de bon ernaast. Ook het voorbeeld gebruikt dit scherm. */
(function (FE) {
  'use strict';

  const { geld, datum, ids, hoeveelheid } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { uitklap } = FE.schermen.velden;
  const { alsTekst } = FE.reken.eenheden;
  const { WINKELS, KAARTEN } = FE.reken.structuur;
  const { keuken, invullen, administratie } = FE.gegevens;
  const { voorraadtekst } = FE.kern.soorten;
  const voorraad = FE.reken.voorraad;

  function maak(app) {
    const bon = FE.schermen.kassabon.maak('eigen-bon', false, function () { return FE.schermen.prijszoeker.startknop(app, '', 'bon-prijzen'); });
    const vakken = { voorraad: el('div'), eten: el('div'), winkel: el('div') };
    const titel = el('h1');
    const periode = el('p');
    let vinger = null;

    function vraag(naam) { return FE.schermen.vragen[naam]; }
    function link(tekst, klik, focus, label) { return knop(tekst, 'tekst', klik, { 'data-focus': focus, 'aria-label': label }); }

    // ---------- Voorraad ----------

    const tikken = new Map(); // partij → het aantal dat je nu aantikt. Pas na een korte stilte wordt het één wijziging.

    /** Typte je "2 uien", dan tellen we hier uien en geen grammen. */
    function maat(p, i) {
      const e = p.record.velden.begin.eenheid;
      const per = e !== i.eenheid && e === 'stuks' ? FE.reken.eenheden.naarBasis({ aantal: 1, eenheid: e }, i) : null;
      const n = tikken.has(p.id) ? tikken.get(p.id).aantal : FE.reken.eenheden.rond(voorraad.aanwezig(p) / (per || 1));
      return { aantal: n, eenheid: per ? e : i.eenheid };
    }
    function hoeveel(p, i) {
      if (p.begin == null || !i) return voorraadtekst(p.record.velden.begin);
      if (p.tot !== undefined && !tikken.has(p.id)) return p.mutaties.length ? 'minstens ' + alsTekst(voorraad.aanwezig(p), i.eenheid) : voorraadtekst(p.record.velden.begin);
      const m = maat(p, i);
      return m.aantal ? hoeveelheid.alsTekst(m) : 'op';
    }
    function stapVan(eenheid, er) { return eenheid === 'stuks' ? 1 : er > 500 ? 100 : er > 100 ? 50 : 10; }
    function tik(p, i, richting, vak, min) {
      const t = tikken.get(p.id) || maat(p, i);
      const stap = stapVan(t.eenheid, richting < 0 ? t.aantal - 0.001 : t.aantal);
      t.aantal = Math.max(0, FE.reken.eenheden.rond(richting < 0 ? Math.ceil(t.aantal / stap) * stap - stap : Math.floor(t.aantal / stap) * stap + stap));
      clearTimeout(t.klok);
      t.klok = setTimeout(function () { bewaarTik(p.id); }, 900);
      tikken.set(p.id, t);
      vak.textContent = hoeveel(p, i);
      min.disabled = !t.aantal;
    }
    async function bewaarTik(id) {
      const t = tikken.get(id);
      if (!t) return;
      clearTimeout(t.klok);
      await app.wijzig(function (blad) {
        const p = keuken.partijen(blad.stand, keuken.ingredienten(blad.stand)).find(function (x) { return x.id === id; });
        if (!p || p.begin == null) return null;
        const l = administratie.tel(blad.stand, p.record, { aantal: t.aantal, eenheid: t.eenheid }, app.vandaag());
        return l.length ? blad.voerUit(l) : null;
      });
      if (tikken.get(id) === t) tikken.delete(id);
      vinger = null;
      toon();
    }
    window.addEventListener('pagehide', function () { Array.from(tikken.keys()).forEach(bewaarTik); });

    function partijregel(p, i, vandaag) {
      const naam = i ? i.naam : 'Onbekend';
      const vak = el('span', { class: 'getal', 'data-aantal': p.id });
      vak.textContent = hoeveel(p, i);
      const v = p.record.velden;
      const laat = p.gebruikVoor && p.gebruikVoor < vandaag;
      const opmerkingen = [p.gebruikVoor ? el('small', { class: laat ? 'te-laat' : p.gebruikVoor <= datum.verschuif(vandaag, 2) ? 'snel' : null }, (laat ? 'was t/m ' : 't/m ') + datum.kort(p.gebruikVoor)) : null,
        p.eerstOp ? el('small', { class: 'snel' }, 'eerst opmaken') : null, v.gereserveerd ? el('small', null, hoeveelheid.alsTekst(v.gereserveerd) + ' opzij voor ' + v.gereserveerd.voor) : null];
      const kan = i && p.begin != null && p.tot === undefined;
      const min = kan ? el('button', { type: 'button', class: 'knop rond', 'aria-label': 'Minder ' + naam.toLowerCase(), 'data-focus': 'min-' + p.id, disabled: !voorraad.aanwezig(p) && !tikken.has(p.id), onclick: function () { tik(p, i, -1, vak, min); } }, '−') : null;
      return el('li', { 'data-partij': p.id, class: kan && !voorraad.aanwezig(p) ? 'leeg' : null },
        el('span', { class: 'partij-naam' }, link(naam, async function () { await bewaarTik(p.id); FE.schermen.invoer.een(app, p.id); }, 'p-' + p.id, naam + ' in huis wijzigen'), opmerkingen),
        kan ? el('span', { class: 'telknoppen', role: 'group', 'aria-label': 'Aantal ' + naam.toLowerCase() }, min, vak, el('button', { type: 'button', class: 'knop rond', 'aria-label': 'Meer ' + naam.toLowerCase(), 'data-focus': 'plus-' + p.id, onclick: function () { tik(p, i, 1, vak, min); } }, '+')) : vak);
    }

    function toonVoorraad(stand, invoer, namen, vandaag) {
      const per = {};
      const { invoer: scherm, overzicht } = FE.schermen;
      const rang = function (p) { return (p.eerstOp ? '0' : '1') + (p.gebruikVoor || '9999') + (namen.get(p.ingredientId) || { naam: '' }).naam; };
      const eigen = invoer.partijen.filter(function (p) { return !p.basis; }).sort(function (a, b) { return rang(a) < rang(b) ? -1 : 1; });
      // Wat op is staat niet meer in de weg, tenzij je het net zelf op nul zette.
      const op = eigen.filter(function (p) { return p.begin != null && p.tot === undefined && !voorraad.aanwezig(p) && !tikken.has(p.id); });
      eigen.forEach(function (p) { if (op.indexOf(p) === -1) (per[p.plaats] = per[p.plaats] || []).push(partijregel(p, namen.get(p.ingredientId), vandaag)); });
      const basis = invoer.partijen.filter(function (p) { return p.basis; }).map(function (p) { return namen.get(p.ingredientId).naam.toLowerCase(); }).sort();
      return FE.schermen.voorraad.maak(per, [
        op.length ? el('details', { class: 'op-lijst' }, el('summary', { 'data-focus': 'op' }, 'Op (' + op.length + ')'), el('ul', null, op.map(function (p) { return partijregel(p, namen.get(p.ingredientId), vandaag); }))) : null,
        el('p', { class: 'klein' }, basis.length ? 'Altijd in huis: ' + basis.join(', ') + '. ' : 'Zout, olie en kruiden hoef je niet te tellen. ', link(basis.length ? 'Wijzig' : 'Vink aan wat je altijd hebt', function () { scherm.basis(app); }, 'basis', 'Wat je altijd in huis hebt')),
        el('div', { class: 'knoppen' }, knop('Zet in voorraad', 'hoofd', function () { scherm.veel(app); }, { 'data-focus': 'voorraad-nieuw' }),
          knop('Je voorraad en je plan', '', function () { overzicht.plan(app); }, { 'data-focus': 'voorraad-plan' }), knop('Wat maak ik van de restjes?', '', function () { overzicht.restjes(app); }, { 'data-focus': 'restjes' }))]);
    }

    // ---------- Eetmomenten ----------

    function toonEten(stand, uitkomst, namen, vandaag) {
      const eten = keuken.eetmomenten(stand).filter(function (m) { return m.week === app.maandag; });
      const gepland = uitkomst.behoefte.reduce(function (s, r) { if (/^weekplan:/.test(r.eetmomentId)) s.add(r.eetmomentId); return s; }, new Set()).size;
      const gekookt = function (m) { return FE.schermen.aankoop.gekookt(stand, app.maandag, m.id); };
      const hoeveel = eten.length ? eten.length + (eten.length === 1 ? ' eetmoment' : ' eetmomenten') : gepland ? 'Iets eten dat niet in je weekmenu staat' : 'Zonder weekmenu rekenen';
      return [uitklap('eten', gepland ? 'Andere eetmomenten' : 'Eetmomenten', hoeveel, [
        gepland ? el('p', { class: 'kader' }, 'De ' + (gepland === 1 ? 'maaltijd' : gepland + ' maaltijden') + ' uit je weekmenu ' + (gepland === 1 ? 'telt' : 'tellen') + ' mee op de bon. ', link('Bekijk je weekmenu', function () { app.kiesScherm('menu'); }, 'naar-weekmenu')) : null,
        eten.length ? el('div', { class: 'eten-lijst' }, eten.map(function (m) {
          const geweest = m.datum < vandaag;
          const klaar = gekookt(m);
          if (klaar) {
            return el('article', { class: 'eetmoment gedaan' }, FE.schermen.eten.blaadje(m.datum), el('h3', null, m.naam, el('small', null, 'Gekookt op ' + datum.kort(klaar.velden.datum) + '. De ingrediënten zijn van je voorraad af.')),
              knop('Draai terug', 'stil', function () { FE.schermen.aankoop.terug(app, [klaar.recordId], null, m.naam + ' staat weer op je lijst'); }, { 'data-focus': 'terug-' + m.id, 'aria-label': m.naam + ' terugdraaien' }));
          }
          return el('article', { class: 'eetmoment' + (geweest ? ' geweest' : '') }, FE.schermen.eten.blaadje(m.datum),
            el('h3', null, link(m.naam, function () { vraag('eetmoment')(app, m); }, 'e-' + m.id, m.naam + ' wijzigen'),
              m.eters ? el('small', null, 'voor ' + m.eters) : null),
            geweest ? el('p', { class: 'klein' }, 'Geweest. Telt niet meer mee op de bon.')
              : m.ingredienten.length ? FE.schermen.eten.tabel(m, uitkomst, namen, function (x, i) {
                return link(i.naam, function () { vraag('behoefte')(app, m, x); }, 'b-' + x.record.recordId, i.naam + ' voor ' + m.naam + ' wijzigen');
              }) : null,
            el('div', { class: 'knoppen' }, m.ingredienten.length && app.maandag <= vandaag ? knop('Gekookt', '', function () { FE.schermen.aankoop.koken(app, app.maandag, m.id); }, { 'data-focus': 'kook-' + m.id, 'aria-label': m.naam + ' is gekookt' }) : null,
              geweest ? null : knop('Ingrediënt erbij', 'stil', function () { vraag('behoefte')(app, m); }, { 'data-focus': 'i-' + m.id, 'aria-label': 'Ingrediënt erbij voor ' + m.naam })));
        })) : el('p', { class: 'klein' }, gepland ? 'Eet je nog iets dat niet in je weekmenu staat? Voeg het hier toe.' : 'Wat ga je eten, en hoeveel heb je daarvoor nodig? Voeg een eetmoment toe.'),
        knop('Nieuw eetmoment', eten.length || gepland ? '' : 'hoofd', function () { vraag('eetmoment')(app); }, { 'data-focus': 'eten-nieuw' })], { kop: true, open: eten.length > 0 })];
    }

    // ---------- Winkel ----------

    function prijscel(stand, i, w, producten, acties) {
      const lijst = producten.filter(function (r) { return r.velden.ingredientId === i.id && r.velden.winkel === w; });
      const bij = i.naam + ' bij ' + WINKELS[w].naam;
      return el('td', null, lijst.map(function (r) {
        const v = r.velden;
        const a = acties.get(r.recordId);
        const soms = v.naam.toLowerCase() === i.naam.toLowerCase() ? '' : v.naam + ' ';
        return el('span', { class: 'prijs-eigen' },
          link(geld.alsEuro(v.prijs && v.prijs.cent), function () { vraag('prijs')(app, i, w, r); }, 'w-' + r.recordId, 'Prijs van ' + bij + ' wijzigen, ' + hoeveelheid.alsTekst(v.inhoud)),
          el('small', null, soms + (v.prijs && v.prijs.per !== 'verpakking' ? FE.kern.soorten.prijsuitleg(v.prijs) + ', ' : '') + 'pak van ' + hoeveelheid.alsTekst(v.inhoud) + (v.bron && v.bron !== 'zelf' ? ', ' + (FE.schermen.lijst.KORT[v.bron] || v.bron) : '')),
          a ? el('span', { class: 'actielabel' }, FE.reken.acties.tekst(a) + ' t/m ' + datum.kort(a.tm)) : null);
      }), knop(lijst.length ? 'Ander pak' : 'Vul prijs in', lijst.length ? 'tekst klein' : '', function () { vraag('prijs')(app, i, w); },
        { 'data-focus': 'n-' + w + i.id, 'aria-label': (lijst.length ? 'Ander pak erbij voor ' : 'Vul prijs in voor ') + bij }));
    }

    /** Wat er nu het voordeligst is bij deze winkel, met je eigen prijzen ernaast. Tik voor alle pakken. */
    function lijstcel(i, w) {
      const g = FE.schermen.prijszoeker.overzicht(app).find(function (x) { return x.id === i.id; });
      const rijen = g ? g.rijen.filter(function (r) { return r.winkel === w; }).filter(function (r, n) { return !n || r.eigen; }) : [];
      const bij = i.naam + ' bij ' + WINKELS[w].naam;
      return el('td', null, rijen.map(function (r) {
        return el('span', { class: 'prijs-eigen' },
          link(geld.alsEuro(r.cent), function () { if (r.eigen) vraag('prijs')(app, i, w, FE.gegevens.prijslaag.record(app.blad().stand, app.levering(), r.id)); else FE.schermen.prijszoeker.open(app, { product: i.id }); }, 'w-' + r.id, r.eigen ? 'Jouw prijs van ' + bij + ' wijzigen' : 'Alle prijzen van ' + i.naam),
          el('small', null, r.naam + ', ' + hoeveelheid.alsTekst(r.inhoud) + (r.eigen ? ', jouw prijs' : '')), r.actie ? el('span', { class: 'actielabel' }, r.actie.tekst + ' t/m ' + datum.kort(r.actie.tm)) : null);
      }), rijen.length ? null : knop('Vul prijs in', '', function () { vraag('prijs')(app, i, w); }, { 'data-focus': 'n-' + w + i.id, 'aria-label': 'Vul prijs in voor ' + bij }));
    }

    /** De verzonnen prijzen van het voorbeeld. Alleen om te bekijken. */
    function voorbeeldcel(i, w, invoer) {
      const acties = invoer.levering.aanbiedingen;
      return el('td', null, invoer.levering.artikelen.filter(function (p) { return p.ingredientId === i.id && p.winkel === w; }).map(function (p) {
        const a = acties.find(function (x) { return x.productIds.indexOf(p.id) !== -1; });
        return el('span', { class: 'prijs-eigen' }, el('span', { class: 'getal' }, geld.alsEuro(p.prijs.cent)), el('small', null, p.naam + ', ' + hoeveelheid.alsTekst(p.inhoud)),
          a ? el('span', { class: 'actielabel' }, FE.reken.acties.tekst(a) + ' t/m ' + datum.kort(a.tm)) : null);
      }));
    }

    function toonWinkel(stand, invoer, uitkomst, namen) {
      const producten = keuken.levend(stand, 'winkelproduct');
      const acties = new Map();
      invoer.levering.aanbiedingen.forEach(function (a) { a.productIds.forEach(function (id) { acties.set(id, a); }); });
      const nodig = Array.from(new Set(uitkomst.behoefte.map(function (r) { return r.ingredientId; }))).map(function (id) { return namen.get(id); }).filter(Boolean);
      const dag = el('input', { type: 'date', value: invoer.keuze.datum, 'data-focus': 'dag', max: uitkomst.eersteTekort || null, onchange: function () {
        if (datum.isDatum(dag.value)) app.wijzig(function (blad) { return blad.voerUit(invullen.boodschappendag(blad.stand, app.maandag, dag.value)); });
      } });
      return [uitklap('winkel', 'Prijzen en aanbiedingen', 'Boodschappendag, kaarten en wat alles kost', [
        el('div', { class: 'winkel-keuzes' }, el('label', { class: 'veld' }, 'Boodschappen doen op', dag),
          el('fieldset', { class: 'kaarten' }, el('legend', null, 'Je hebt een'), Object.keys(KAARTEN).map(function (k) {
            return el('label', { class: 'schakelaar' }, el('input', { type: 'checkbox', checked: invoer.keuze.kaarten[k], 'data-focus': 'kaart-' + k, onchange: function (e) {
              const aan = e.target.checked;
              app.wijzig(function (blad) { return blad.voerUit(invullen.kaart(blad.stand, k, aan)); });
            } }), KAARTEN[k].naam);
          }))),
        FE.schermen.aanbiedingen.blok(app),
        nodig.length ? el('table', { class: 'prijzen' }, el('thead', null, el('tr', null, el('th', { scope: 'col' }, el('span', { class: 'alleen-lezer' }, 'Product')),
          Object.keys(WINKELS).map(function (w) { return el('th', { scope: 'col' }, WINKELS[w].naam); }))),
          el('tbody', null, nodig.map(function (i) {
            return el('tr', null, el('th', { scope: 'row' }, i.naam), Object.keys(WINKELS).map(function (w) { return app.demoOpen ? voorbeeldcel(i, w, invoer) : invoer.levering.live ? lijstcel(i, w) : prijscel(stand, i, w, producten, acties); }));
          }))) : el('p', { class: 'klein' }, 'Hier vul je straks de prijzen in van wat je nodig hebt.')], { kop: true })];
    }

    // ---------- Alles samen ----------

    function toon() {
      const stand = app.blad().stand;
      const vandaag = app.vandaag();
      const levering = app.levering();
      titel.textContent = 'Week ' + datum.weeknummer(app.maandag).week;
      periode.textContent = datum.periode(app.maandag);
      const bewaard = FE.gegevens.weekmenu.huidigeBon(stand, app.maandag, vandaag, levering);
      const invoer = keuken.invoer(stand, app.maandag, bewaard && bewaard.actueel ? bewaard.bon.vanaf : vandaag, levering); // dezelfde bon als bij je weekmenu
      const eten = keuken.eetmomenten(stand).filter(function (m) { return m.week === app.maandag; });
      // Alleen opnieuw tekenen als er iets veranderd is. Zo blijft een open datumkiezer staan als de status wijzigt.
      const nieuw = ids.stabiel([app.demoOpen, app.maandag, vandaag, Object.assign({}, invoer, levering && levering.live ? { levering: null } : null), app.prijslijsten.map(function (l) { return [l.winkel, +l.tijd]; }), app.prijsstand.bezig, FE.schermen.prijszoeker.storing(app), eten, keuken.levend(stand, 'bereiding').length, app.demoOpen ? null : FE.prijzen.cache.WINKELS.map(function (w) { return FE.schermen.aanbiedingen.statustekst(app.prijzen.status(w)); }).concat(app.prijzen.bezig()),
        keuken.levend(stand, 'winkelproduct').map(function (r) { return [r.recordId, r.velden.bron]; }), keuken.levend(stand, 'aanbieding').map(function (r) { return [r.recordId, r.velden.status, r.velden.periode]; })]);
      if (nieuw === vinger) return;
      vinger = nieuw;

      const uitkomst = FE.reken.bereken(invoer);
      const namen = new Map(invoer.ingredienten.map(function (i) { return [i.id, i]; }));
      const terug = FE.schermen.dom.onthoudFocus();
      const zet = function (vak, delen) { vak.replaceChildren.apply(vak, delen.flat(3).filter(Boolean)); };
      zet(vakken.voorraad, toonVoorraad(stand, invoer, namen, vandaag));
      zet(vakken.eten, toonEten(stand, uitkomst, namen, vandaag));
      zet(vakken.winkel, toonWinkel(stand, invoer, uitkomst, namen));
      bon.toon(uitkomst, uitkomst.behoefte.length || uitkomst.problemen.length ? null
        : eten.length || FE.gegevens.weekmenu.lees(stand, app.maandag) ? 'Kies eerst gerechten, of voeg bij je eetmoment toe wat je nodig hebt. Dan zie je hier wat het kost.'
          : 'Voeg een eetmoment toe. Dan zie je hier wat je moet kopen en wat het kost.');
      terug(document);
    }

    return {
      kop: [titel, periode, el('div', { class: 'weekkiezer', role: 'group', 'aria-label': 'Week kiezen' },
        knop('‹', 'rond', function () { app.kiesWeek(datum.verschuif(app.maandag, -7)); }, { 'aria-label': 'Vorige week' }),
        knop('›', 'rond', function () { app.kiesWeek(datum.verschuif(app.maandag, 7)); }, { 'aria-label': 'Volgende week' }))],
      delen: { voorraad: [vakken.voorraad], eten: [vakken.eten], winkel: [vakken.winkel], bon: bon.delen },
      toon: toon
    };
  }

  FE.schermen.keuken = { maak };
})(FE);
