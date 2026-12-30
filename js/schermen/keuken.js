/* Voorraad, losse eetmomenten en prijzen voor de gekozen week, met de bon ernaast. Ook het voorbeeld gebruikt dit scherm. */
(function (FE) {
  'use strict';

  const { geld, datum, ids, hoeveelheid } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { alsTekst } = FE.reken.eenheden;
  const { WINKELS, KAARTEN } = FE.reken.structuur;
  const keuken = FE.gegevens.keuken;
  const invullen = FE.gegevens.invullen;

  function maak(app) {
    const bon = FE.schermen.kassabon.maak('eigen-bon');
    const vakken = { voorraad: el('div'), eten: el('div'), winkel: el('div') };
    const titel = el('h1');
    const periode = el('p');
    let vinger = null;

    function vraag(naam) { return FE.schermen.vragen[naam]; }
    function link(tekst, klik, focus, label) { return knop(tekst, 'tekst', klik, { 'data-focus': focus, 'aria-label': label }); }

    // ---------- Voorraad ----------

    function toonVoorraad(stand, invoer, namen) {
      const per = {};
      invoer.partijen.forEach(function (p) {
        const i = namen.get(p.ingredientId);
        const naam = i ? i.naam : 'Onbekend';
        (per[p.plaats] = per[p.plaats] || []).push(el('li', null,
          link(naam, function () { vraag('voorraad')(app, p.record, naam); }, 'p-' + p.id, naam + ' in huis wijzigen'),
          el('span', { class: 'getal' }, p.begin == null ? hoeveelheid.alsTekst(p.record.velden.begin) : p.begin ? alsTekst(p.begin, i.eenheid) : 'op',
            p.gebruikVoor ? el('small', null, 't/m ' + datum.kort(p.gebruikVoor)) : null)));
      });
      return FE.schermen.voorraad.maak(per, knop('Zet in voorraad', '', function () { vraag('voorraad')(app); }, { 'data-focus': 'voorraad-nieuw' }));
    }

    // ---------- Eetmomenten ----------

    function toonEten(stand, uitkomst, namen, vandaag) {
      const eten = keuken.eetmomenten(stand).filter(function (m) { return m.week === app.maandag; });
      const gepland = uitkomst.behoefte.reduce(function (s, r) { if (/^weekplan:/.test(r.eetmomentId)) s.add(r.eetmomentId); return s; }, new Set()).size;
      return [el('h2', null, gepland ? 'Andere eetmomenten' : 'Eetmomenten'),
        gepland ? el('p', { class: 'kader' }, 'De ' + (gepland === 1 ? 'maaltijd' : gepland + ' maaltijden') + ' uit je weekmenu ' + (gepland === 1 ? 'telt' : 'tellen') + ' mee op de bon. ', link('Bekijk je weekmenu', function () { app.kiesScherm('menu'); }, 'naar-weekmenu')) : null,
        eten.length ? el('div', { class: 'eten-lijst' }, eten.map(function (m) {
          const geweest = m.datum < vandaag;
          return el('article', { class: 'eetmoment' + (geweest ? ' geweest' : '') }, FE.schermen.eten.blaadje(m.datum),
            el('h3', null, link(m.naam, function () { vraag('eetmoment')(app, m); }, 'e-' + m.id, m.naam + ' wijzigen'),
              m.eters ? el('small', null, 'voor ' + m.eters) : null),
            geweest ? el('p', { class: 'klein' }, 'Geweest. Telt niet meer mee op de bon.')
              : m.ingredienten.length ? FE.schermen.eten.tabel(m, uitkomst, namen, function (x, i) {
                return link(i.naam, function () { vraag('behoefte')(app, m, x); }, 'b-' + x.record.recordId, i.naam + ' voor ' + m.naam + ' wijzigen');
              }) : null,
            geweest ? null : knop('Ingrediënt erbij', 'stil', function () { vraag('behoefte')(app, m); }, { 'data-focus': 'i-' + m.id, 'aria-label': 'Ingrediënt erbij voor ' + m.naam }));
        })) : el('p', { class: 'klein' }, gepland ? 'Eet je nog iets dat niet in je weekmenu staat? Voeg het hier toe.' : 'Wat ga je eten, en hoeveel heb je daarvoor nodig? Voeg een eetmoment toe.'),
        knop('Nieuw eetmoment', eten.length || gepland ? '' : 'hoofd', function () { vraag('eetmoment')(app); }, { 'data-focus': 'eten-nieuw' })];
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
          el('small', null, soms + (v.prijs && v.prijs.per !== 'verpakking' ? FE.kern.soorten.prijsuitleg(v.prijs) + ', ' : '') + 'pak van ' + hoeveelheid.alsTekst(v.inhoud)),
          a ? el('span', { class: 'actielabel' }, FE.reken.acties.tekst(a) + ' t/m ' + datum.kort(a.tm)) : null);
      }), knop(lijst.length ? 'Ander pak' : 'Vul prijs in', lijst.length ? 'tekst klein' : '', function () { vraag('prijs')(app, i, w); },
        { 'data-focus': 'n-' + w + i.id, 'aria-label': (lijst.length ? 'Ander pak erbij voor ' : 'Vul prijs in voor ') + bij }));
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
      return [el('h2', null, 'In de winkel'),
        el('div', { class: 'winkel-keuzes' }, el('label', { class: 'veld' }, 'Boodschappen doen op', dag),
          el('fieldset', { class: 'kaarten' }, el('legend', null, 'Je hebt een'), Object.keys(KAARTEN).map(function (k) {
            return el('label', { class: 'schakelaar' }, el('input', { type: 'checkbox', checked: invoer.keuze.kaarten[k], 'data-focus': 'kaart-' + k, onchange: function (e) {
              const aan = e.target.checked;
              app.wijzig(function (blad) { return blad.voerUit(invullen.kaart(blad.stand, k, aan)); });
            } }), KAARTEN[k].naam);
          }))),
        app.demoOpen && nodig.length ? el('p', { class: 'klein' }, 'Deze prijzen zijn verzonnen. In je eigen week vul je de echte prijzen in.') : null,
        nodig.length ? el('table', { class: 'prijzen' }, el('thead', null, el('tr', null, el('th', { scope: 'col' }, el('span', { class: 'alleen-lezer' }, 'Product')),
          Object.keys(WINKELS).map(function (w) { return el('th', { scope: 'col' }, WINKELS[w].naam); }))),
          el('tbody', null, nodig.map(function (i) {
            return el('tr', null, el('th', { scope: 'row' }, i.naam), Object.keys(WINKELS).map(function (w) { return app.demoOpen ? voorbeeldcel(i, w, invoer) : prijscel(stand, i, w, producten, acties); }));
          }))) : el('p', { class: 'klein' }, 'Hier vul je straks de prijzen in van wat je nodig hebt.')];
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
      const nieuw = ids.stabiel([app.demoOpen, app.maandag, vandaag, invoer, eten]);
      if (nieuw === vinger) return;
      vinger = nieuw;

      const uitkomst = FE.reken.bereken(invoer);
      const namen = new Map(invoer.ingredienten.map(function (i) { return [i.id, i]; }));
      const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.focus : null;
      const zet = function (vak, delen) { vak.replaceChildren.apply(vak, delen.flat(3).filter(Boolean)); };
      zet(vakken.voorraad, toonVoorraad(stand, invoer, namen));
      zet(vakken.eten, toonEten(stand, uitkomst, namen, vandaag));
      zet(vakken.winkel, toonWinkel(stand, invoer, uitkomst, namen));
      bon.toon(uitkomst, uitkomst.behoefte.length || uitkomst.problemen.length ? null
        : eten.length || FE.gegevens.weekmenu.lees(stand, app.maandag) ? 'Kies eerst gerechten, of voeg bij je eetmoment toe wat je nodig hebt. Dan zie je hier wat het kost.'
          : 'Voeg een eetmoment toe. Dan zie je hier wat je moet kopen en wat het kost.');
      const terug = focus && document.querySelector('[data-focus="' + CSS.escape(focus) + '"]');
      if (terug) terug.focus({ preventScroll: true });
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
