/* "Mijn weken": per week een gevouwen kassabon met wat je echt kocht, kookte en at. Elk bedrag staat op zichzelf. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, soorten } = FE.kern;
  const { el, knop } = FE.schermen.dom;
  const { keuzerij, levend } = FE.schermen.velden;
  const { historie, keuken, weekmenu } = FE.gegevens;
  const { WINKELNAAM } = soorten;
  const PERIODES = [['week', 'Deze week'], ['maand', 'Maand'], ['kwartaal', 'Drie maanden'], ['eigen', 'Eigen periode']];
  const stuks = function (n, een, veel) { return n + ' ' + (n === 1 ? een : veel); };

  function hoofd(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function rij(links, rechts, soort) { return el('p', { class: 'bon-rij' + (soort ? ' ' + soort : '') }, el('span', null, links), el('span', null, rechts)); }
  /** "€ 1,00 voordeliger dan alles bij Jumbo" of juist duurder */
  function vergelijktekst(cent, waar) { return cent === 0 ? 'even duur als ' + waar : geld.alsEuro(Math.abs(cent)) + (cent > 0 ? ' voordeliger dan ' : ' duurder dan ') + waar; }

  function open(app) {
    let soort = 'maand';
    let eigen = historie.periode('maand', app.vandaag());
    let fout = '';
    const uitgevouwen = new Set();

    const w = levend(function () {
      const stand = app.blad().stand;
      const [van, tm] = soort === 'eigen' ? eigen : historie.periode(soort, app.vandaag());
      const namen = new Map(keuken.ingredienten(stand).map(function (i) { return [i.id, i.naam]; }));
      const nu = datum.maandagVan(app.vandaag());
      const lijst = fout ? [] : historie.weken(stand, van, tm);
      // Van de lopende week laten we ook zien wat je volgens je plan nog koopt. Dat telt nergens bij mee.
      if (!fout && nu <= tm && datum.verschuif(nu, 6) >= van && !lijst.some(function (x) { return x.week === nu; }) && nogTeKopen(stand, nu)) lijst.push(historie.week(stand, nu, van, tm));
      lijst.sort(function (a, b) { return a.week < b.week ? 1 : -1; });
      const s = historie.samen(lijst);
      return { titel: 'Mijn weken', delen: [
        app.demoOpen ? el('p', { class: 'kader' }, 'Dit is het voorbeeld met verzonnen gegevens. Je eigen weken staan hier los van.') : null,
        keuzerij('Periode', PERIODES, soort, function (x) { soort = x; fout = ''; w.teken(); }, 'periode'),
        soort === 'eigen' ? el('div', { class: 'velden' }, dagveld('Van', 0), dagveld('Tot en met', 1)) : null,
        fout ? el('p', { class: 'fout', role: 'alert' }, fout) : null,
        !fout && !lijst.length ? el('p', { class: 'kader' }, 'In deze periode heb je nog niets bevestigd. Tik bij Boodschappen op Aankoop bevestigen, of bij een maaltijd op Gekookt.') : null,
        lijst.length ? samenvatting(s, stand, lijst) : null,
        lijst.map(function (x) { return weekbon(x, stand, namen); }),
        lijst.length ? el('p', { class: 'klein' }, 'Elk voordeel vergelijkt met iets anders. Daarom staat er geen totale besparing. Voedsel van vóór deze app of zonder bekende prijs telt niet als gratis: die porties laten we weg uit het gemiddelde.') : null] };
    }, { klasse: 'breed' });

    function dagveld(tekst, n) {
      const i = el('input', { type: 'date', value: eigen[n], 'data-focus': 'dag-' + n, onchange: function () {
        const nieuw = eigen.slice();
        nieuw[n] = i.value;
        fout = !datum.isDatum(nieuw[0]) || !datum.isDatum(nieuw[1]) ? 'Vul twee geldige datums in.' : nieuw[0] > nieuw[1] ? 'De eerste dag ligt na de laatste dag.' : '';
        eigen = nieuw;
        w.teken();
      } });
      return el('label', { class: 'veld' }, tekst, i);
    }
    function nogTeKopen(stand, week) { const b = weekmenu.bon(stand, week); return b && b.regels.length && week >= datum.maandagVan(app.vandaag()) ? b : null; }
    function porties(p) { return p.gemiddeldCent == null ? 'nog niet bekend' : geld.alsEuro(p.gemiddeldCent); }
    function dekking(p) { return p.bekend + ' van ' + stuks(p.gegeten, 'portie', 'porties') + ' met bekende kosten'; }

    function samenvatting(s, stand, lijst) {
      const nog = lijst.map(function (x) { return nogTeKopen(stand, x.week); }).filter(Boolean);
      const nogCent = nog.length && nog.every(function (b) { return b.volledig; }) ? nog.reduce(function (n, b) { return n + b.cent; }, 0) : null;
      return el('section', { class: 'weken-samen', 'aria-label': 'Samenvatting' }, el('dl', { class: 'feiten' }, [
        ['Echt betaald', geld.alsEuro(s.betaaldCent) + (s.onbekend ? ', en ' + stuks(s.onbekend, 'aankoop', 'aankopen') + ' zonder bedrag' : ''), 'betaald'],
        nog.length ? ['Nog te kopen volgens je plan', nogCent == null ? 'niet compleet' : geld.alsEuro(nogCent), 'verwacht'] : null,
        ['Actiekorting', s.regels ? geld.alsEuro(s.kortingCent) + ' op ' + s.kortingRegels + ' van ' + stuks(s.regels, 'product', 'producten') : 'nog geen aankopen', 'korting'],
        s.vergelijkCent == null ? null : ['Winkels combineren', vergelijktekst(s.vergelijkCent, 'alles bij één winkel'), 'vergelijking'],
        ['Kosten per gegeten portie', porties(s.porties) + (s.porties.gegeten ? ', ' + dekking(s.porties) : ''), 'portie'],
        ['Echt gekookt', stuks(s.gekookt, 'keer', 'keer') + ', ' + stuks(s.recepten, 'verschillend gerecht', 'verschillende gerechten'), 'gekookt'],
        s.benut ? ['Van je lijst “Eerst opmaken”', stuks(s.benut, 'product', 'producten') + ' gebruikt', 'benut'] : null
      ].filter(Boolean).map(function (x) { return [el('dt', null, x[0]), el('dd', { 'data-feit': x[2] }, x[1])]; })));
    }

    /** De gevouwen bon. Open je hem, dan zie je elke regel met zijn eigen som. */
    function weekbon(x, stand, namen) {
      const wk = datum.weeknummer(x.week);
      const nog = nogTeKopen(stand, x.week);
      const winkels = Array.from(new Set(x.aankopen.map(function (r) { return r.velden.winkel; }))).sort();
      return el('details', { class: 'weekbon', 'data-week': x.week, open: uitgevouwen.has(x.week), ontoggle: function (e) { if (e.target.open) uitgevouwen.add(x.week); else uitgevouwen.delete(x.week); } },
        el('summary', { 'data-focus': 'week-' + x.week }, el('span', null, el('strong', null, 'Week ' + wk.week), el('small', null, datum.periode(x.week))), el('span', { class: 'getal' }, geld.alsEuro(x.betaaldCent))),
        el('div', { class: 'bon-papier' },
          x.aankopen.length ? null : el('p', { class: 'klein' }, 'Nog niets gekocht in deze periode.'),
          winkels.map(function (z) {
            const l = x.aankopen.filter(function (r) { return r.velden.winkel === z; });
            return el('section', { class: 'bon-winkel' }, el('h3', null, WINKELNAAM[z] || 'Andere winkel'), l.map(aankoop), rij('Samen', geld.alsEuro(l.reduce(function (n, r) { return n + (r.velden.betaaldCent || 0); }, 0)), 'subtotaal'));
          }),
          x.aankopen.length ? rij('Echt betaald', geld.alsEuro(x.betaaldCent), 'bon-eind') : null,
          x.onbekend ? el('p', { class: 'klein' }, 'Van ' + stuks(x.onbekend, 'product', 'producten') + ' is het bedrag niet bekend.') : null,
          nog ? rij('Nog te kopen volgens je plan', nog.volledig ? geld.alsEuro(nog.cent) : 'niet compleet', 'los') : null,
          x.aankopen.length ? el('section', { class: 'weekvergelijk' }, el('h3', null, 'Wat leverde het op?'),
            rij('Actiekorting, van ' + x.korting.regels + ' van ' + stuks(x.korting.van, 'product', 'producten') + ' kennen we de normale prijs', geld.alsEuro(x.korting.cent), 'los'),
            x.vergelijking ? [rij('Winkels combineren', vergelijktekst(x.vergelijking.cent, 'alles bij ' + WINKELNAAM[x.vergelijking.winkel]), 'los'),
              el('p', { class: 'klein' }, 'Dezelfde boodschappen kostten die dag ' + geld.alsEuro(x.vergelijking.refCent) + ' bij ' + WINKELNAAM[x.vergelijking.winkel] + ', met de acties van toen. Jij betaalde ' + geld.alsEuro(x.vergelijking.betaaldCent) + '. Dit is een vergelijking met een winkelbezoek dat je niet deed.' + (x.vergelijking.volledig ? '' : ' Niet elke aankoop zit in deze vergelijking.'))]
              : el('p', { class: 'klein' }, 'Of combineren voordeliger was, weten we niet: geen van beide winkels had van alles een bekende prijs.'),
            x.voorraadCent ? rij('Zonder je voorraad had je meer moeten kopen', geld.alsEuro(x.voorraadCent), 'los') : null) : null,
          x.bereidingen.length || x.gegeten.length ? el('section', { class: 'weekvergelijk' }, el('h3', null, 'Gekookt en gegeten'),
            x.bereidingen.map(function (b) {
              return el('div', { class: 'gekookt-regel' }, rij(hoofd(datum.dagnaam(b.datum)) + ': ' + b.naam + ', ' + stuks(b.porties, 'portie', 'porties'), b.perPortieCent == null ? 'kosten onbekend' : geld.alsEuro(b.perPortieCent) + ' per portie'),
                b.onbekend.length ? el('p', { class: 'klein' }, 'We weten niet wat je betaalde voor ' + b.onbekend.map(function (id) { return (namen.get(id) || 'iets').toLowerCase(); }).join(', ') + '.') : null,
                FE.schermen.beoordeling.knopje(app, b.record.recordId, b.naam, function () { w.teken(); }),
                knop('Draai terug', 'tekst klein', function () { FE.schermen.aankoop.terug(app, [b.record.recordId], b.naam + ' staat dan weer op je menu. Wat je gebruikte, komt terug in je voorraad.', b.naam + ' teruggedraaid'); }, { 'aria-label': b.naam + ' terugdraaien', 'data-focus': 'terug-' + b.record.recordId }));
            }),
            x.gegeten.length ? rij('Restjes gegeten', stuks(x.gegeten.reduce(function (n, r) { return n + r.velden.porties; }, 0), 'portie', 'porties')) : null,
            rij('Gemiddeld per gegeten portie', porties(x.porties), 'los'), el('p', { class: 'klein' }, dekking(x.porties) + (x.basis.length ? '. Zonder je vaste voorraad: ' + x.basis.map(function (id) { return (namen.get(id) || '').toLowerCase(); }).join(', ') : '') + '.'),
            x.benut.length ? el('p', { class: 'klein' }, 'Van “Eerst opmaken” gebruikt: ' + x.benut.map(function (id) { return (namen.get(id) || '').toLowerCase(); }).join(', ') + '.') : null) : null));
    }
    function aankoop(r) {
      const v = r.velden;
      const korting = v.normaalCent != null && v.betaaldCent != null ? v.normaalCent - v.betaaldCent : 0;
      const som = [v.normaalCent == null ? 'normale prijs onbekend' : korting > 0 ? 'normaal ' + geld.alsEuro(v.normaalCent) + ', ' + geld.alsEuro(korting) + ' korting' : 'geen korting', korting > 0 && v.acties && v.acties.length ? v.acties.join(' en ') : null, FE.schermen.lijst.KORT[v.bron]].filter(Boolean).join(', ');
      return el('button', { type: 'button', class: 'aankoopregel', 'data-focus': 'a-' + r.recordId, 'data-aankoop': r.recordId, onclick: function () { FE.schermen.aankoop.corrigeer(app, r.recordId); } },
        el('span', null, (v.aantal > 1 ? v.aantal + ' × ' : '') + v.naam + (v.inhoud ? ' ' + hoeveelheid.alsTekst(v.inhoud) : ''), el('small', null, datum.kort(v.datum) + ', ' + som)), el('span', { class: 'getal' }, v.betaaldCent == null ? 'onbekend' : geld.alsEuro(v.betaaldCent)));
    }

    // Verbeter je een aankoop vanuit dit venster, dan klopt de bon hier meteen weer.
    const stop = app.blad().luister(function () { w.teken(); });
    w.el.addEventListener('close', stop);
  }

  FE.schermen.weken = { open };
})(FE);
