/* De korte voorraadcontrole: hooguit drie vragen, en alleen als het antwoord je boodschappen verandert. */
(function (FE) {
  'use strict';

  const { geld } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { keuken, administratie } = FE.gegevens;
  const { alsTekst } = FE.reken.eenheden;
  const WOORD = ['nul', 'één', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf'];
  const MAX = 3;
  let bewaard = null; // { stand, week, uit }

  /** "twee eieren", "200 g penne" */
  function zoveel(v) {
    const i = FE.gegevens.ingredienten.PER_ID.get(v.ingredientId);
    if (v.eenheid !== 'stuks' || !Number.isInteger(v.grens)) return alsTekst(v.grens, v.eenheid) + ' ' + v.naam.toLowerCase();
    return (WOORD[v.grens] || v.grens) + ' ' + (i && i.stuk ? i.stuk[v.grens === 1 ? 0 : 1] : v.naam.toLowerCase());
  }
  function vraagtekst(v) { return 'Heb je nog minstens ' + zoveel(v) + '?'; }
  function nut(v) {
    if (v.lost) return 'Dan is van alles de prijs bekend.';
    const pak = v.pakken > 0 ? 'Dan hoef je ' + (v.pakken === 1 ? 'één verpakking' : v.pakken + ' verpakkingen') + ' minder te kopen.' : 'Dan verandert je bon.';
    return pak + (v.cent > 0 ? ' Dat scheelt ' + geld.alsEuro(v.cent) + '.' : '');
  }

  /** Alles wat nu uitmaakt, zonder wat je op dit apparaat naar later schoof. */
  function lees(app) {
    const stand = app.blad().stand;
    if (!bewaard || bewaard.stand !== stand || bewaard.week !== app.maandag || bewaard.dag !== app.vandaag()) {
      const partijen = keuken.partijen(stand, keuken.ingredienten(stand));
      const uit = partijen.some(function (p) { return p.tot !== undefined; }) ? FE.reken.grens.vragen(keuken.invoer(stand, app.maandag, app.vandaag(), app.levering())) : { vragen: [], aannameCent: null };
      bewaard = { stand: stand, week: app.maandag, dag: app.vandaag(), uit: uit };
    }
    const u = bewaard.uit;
    return { vragen: u.vragen.filter(function (v) { return !app.later.has(v.sleutel); }), later: u.vragen.filter(function (v) { return app.later.has(v.sleutel); }), aannameCent: u.aannameCent };
  }

  async function antwoord(app, v, ja) {
    const h = FE.reken.grens.antwoord(v, ja);
    const ok = await app.wijzig(function (blad) {
      const r = blad.stand.records.get(v.partijId);
      const l = administratie.tel(blad.stand, r, { aantal: h.aantal, eenheid: v.eenheid, schatting: h.schatting }, app.vandaag());
      return l.length ? blad.voerUit(l) : null;
    });
    if (ok) toast(ja ? 'Bewaard. Je lijst is bijgewerkt.' : 'Bewaard');
  }

  /** Een blok voor op de boodschappenlijst, of null als er niets te vragen is. */
  function blok(app) {
    const l = lees(app);
    if (!l.vragen.length) {
      return l.later.length ? el('div', { class: 'controle rust' }, el('p', null, 'We rekenen op ' + (l.later.length === 1 ? 'zo weinig mogelijk ' + l.later[0].naam.toLowerCase() : 'de laagste aantallen die je opgaf') + '.' + (l.aannameCent ? ' Dat kost je hooguit ' + geld.alsEuro(l.aannameCent) + ' extra.' : '')),
        knop('Controleer toch', 'tekst', function () { app.zetLater(l.later.map(function (v) { return v.sleutel; }), false); }, { 'data-focus': 'controleer' })) : null;
    }
    const nu = l.vragen.slice(0, MAX);
    return el('section', { class: 'controle', 'aria-label': 'Voorraad controleren' }, el('h2', null, 'Kijk nog even in je kast'),
      nu.map(function (v) {
        const b = function (tekst, soort, klik, code) { return knop(tekst, soort, klik, { 'data-focus': 'c-' + code + '-' + v.partijId, 'aria-label': tekst + ': ' + vraagtekst(v) }); };
        return el('div', { class: 'controlevraag', 'data-vraag': v.ingredientId }, el('p', null, el('strong', null, vraagtekst(v)), ' ', nut(v)), el('div', { class: 'knoppen' },
          b('Ja', 'hoofd', function () { antwoord(app, v, true); }, 'ja'), b('Nee', '', function () { antwoord(app, v, false); }, 'nee'),
          b('Precies invoeren', '', function () { FE.schermen.invoer.een(app, v.partijId, 'exact'); }, 'precies'), b('Later', 'stil', function () { app.zetLater([v.sleutel], true); }, 'later')));
      }),
      el('p', { class: 'klein' }, 'Tot je antwoordt, gaan we uit van zo weinig mogelijk.' + (l.aannameCent ? ' Dat kost je hooguit ' + geld.alsEuro(l.aannameCent) + ' extra.' : '')),
      knop('Sla de controle over', 'tekst', function () { app.zetLater(l.vragen.map(function (v) { return v.sleutel; }), true); }, { 'data-focus': 'overslaan' }));
  }

  FE.schermen.controle = { blok, lees, vraagtekst, nut };
})(FE);
