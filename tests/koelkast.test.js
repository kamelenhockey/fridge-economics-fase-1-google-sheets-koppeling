/*
  T27, het rekenwerk: wat ligt waar in de koelkast, de kast en de vriezer. Met 0, 8 en 30 producten.
  De tekening gebruikt deze uitkomst en rekent zelf niets uit.
*/
(function () {
  'use strict';
  const { soorten } = FE.kern;
  const { weekmenu, keuken, invullen, weekdemo, tijdlijn, inhoud, ingredienten } = FE.gegevens;
  const { week: W } = FE.plan;
  const WEEK = MAANDAG;
  const L = weekdemo.levering();
  const RUIMTE = { zuivel: 5, midden: 5, onder: 5, lade: 5, deur: 9 };
  const KAST = { droog: 6, blik: 6, fles: 6, brood: 6 };

  function alleen() { return maakApparaat(maakTestGoogle(), 'laptop', { klok: maakKlok() }); }
  async function leg(a, lijst) {
    for (const r of lijst) await a.blad.voerUit(invullen.voorraad(a.blad.stand, { naam: r[0], hoeveelheid: { aantal: r[1], eenheid: r[2] || ingredienten.PER_ID.get(soorten.ingredientId(r[0])).eenheid }, plaats: r[3] || ingredienten.PER_ID.get(soorten.ingredientId(r[0])).plaats, gebruikVoor: r[4] || null }, null, WEEK));
  }
  function basis(a, vandaag) {
    const stand = a.blad.stand;
    return { stand: stand, week: WEEK, vandaag: vandaag || WEEK, plan: weekmenu.lees(stand, WEEK), ctx: weekmenu.context(stand, WEEK, vandaag || WEEK, L), uitkomst: FE.reken.bereken(keuken.invoer(stand, WEEK, vandaag || WEEK, L)) };
  }
  function kijk(a, moment) { const b = basis(a); return inhoud.maak(b, tijdlijn.maak(b), moment || null); }
  function koelkast(x) { return x.items.filter(function (i) { return i.plaats === 'koelkast'; }); }
  function zit(x, naam) { return x.items.find(function (i) { return i.naam === naam; }); }

  test('T27', 'Een lege koelkast is echt leeg', async function (t) {
    const a = await alleen();
    const x = kijk(a);
    t.gelijk([x.items.length, x.stand.soort], [0, 'nu']);
    const s = inhoud.schik([], RUIMTE);
    t.gelijk([Object.keys(s.rest).every(function (z) { return !s.rest[z].length; }), s.plekken.lade], [true, [null, null, null, null, null]]);
  });

  test('T27', 'Acht producten: zuivel boven, bakjes en vlees midden, groente in de lade en potten in de deur', async function (t) {
    const a = await alleen();
    await leg(a, [['Halfvolle melk', 1000], ['Halfvolle yoghurt', 300], ['Eieren', 3], ['Kipfilet', 300], ['Wortels', 250], ['Tomaten', 200], ['Mosterd', 100, 'g', 'koelkast'], ['Penne', 200]]);
    const x = kijk(a);
    t.gelijk(x.items.map(function (i) { return [i.naam, i.plaats, i.zone]; }).sort(), [['Eieren', 'koelkast', 'zuivel'], ['Halfvolle melk', 'koelkast', 'zuivel'], ['Halfvolle yoghurt', 'koelkast', 'zuivel'], ['Kipfilet', 'koelkast', 'midden'], ['Mosterd', 'koelkast', 'deur'],
      ['Penne', 'voorraadkast', 'droog'], ['Tomaten', 'koelkast', 'lade'], ['Wortels', 'koelkast', 'lade']]);
    t.gelijk([zit(x, 'Halfvolle yoghurt').tekst, zit(x, 'Eieren').tekst, zit(x, 'Penne').aantal], ['300\u00a0g', '3\u00a0stuks', 200]);
    const s = inhoud.schik(koelkast(x), RUIMTE);
    t.gelijk(s.waar.size, 7, 'alles staat ergens');
  });

  test('T27', 'Dertig producten: niets ligt op elkaar en wat niet past zit achter de knop', async function (t) {
    const a = await alleen();
    const l = ingredienten.LIJST.filter(function (i) { return i.plaats === 'koelkast'; });
    const per = { zuivel: 12, midden: 8, lade: 10 };
    const kies = l.filter(function (i) { const z = inhoud.zone(i, 'koelkast'); return per[z] && per[z]--; });
    await leg(a, kies.map(function (i) { return [i.naam, i.eenheid === 'stuks' ? 2 : 200]; }));
    const x = koelkast(kijk(a));
    t.gelijk(x.length, 30);
    const s = inhoud.schik(x, RUIMTE);
    const plek = Object.keys(s.plekken).reduce(function (n, z) { return n + s.plekken[z].filter(Boolean).length; }, 0);
    const rest = Object.keys(s.rest).reduce(function (n, z) { return n + s.rest[z].length; }, 0);
    t.gelijk([plek + rest, s.waar.size, plek], [30, plek, new Set(Array.from(s.waar.values())).size], 'elk product precies één keer, elke plek hooguit één product');
    t.waar(Object.keys(s.rest).every(function (z) { return !s.rest[z].length || s.plekken[z][RUIMTE[z] - 1] === null; }), 'de laatste plek is vrij voor de knop');
    const allemaal = Object.keys(s.plekken).map(function (z) { return s.plekken[z]; }).concat(Object.keys(s.rest).map(function (z) { return s.rest[z]; })).flat().filter(Boolean).map(function (i) { return i.naam; }).sort();
    t.gelijk(allemaal, kies.map(function (i) { return i.naam; }).sort(), 'niets kwijt');
  });

  test('T27', 'Verdwijnt er iets, dan blijft de rest op zijn plek staan', async function (t) {
    const a = await alleen();
    await leg(a, [['Halfvolle yoghurt', 300], ['Eieren', 3], ['Feta', 60], ['Belegen kaas', 100]]);
    const x = koelkast(kijk(a));
    const s = inhoud.schik(x, RUIMTE);
    const zonder = inhoud.schik(x.filter(function (i) { return i.naam !== 'Eieren'; }), RUIMTE, s.waar);
    x.filter(function (i) { return i.naam !== 'Eieren'; }).forEach(function (i) { t.gelijk(zonder.waar.get(i.sleutel), s.waar.get(i.sleutel), i.naam); });
    const weer = inhoud.schik(x, RUIMTE, zonder.waar);
    t.gelijk(Array.from(weer.waar).sort(), Array.from(s.waar).sort(), 'en komt het terug, dan op dezelfde plek');
  });

  test('T27', 'Hetzelfde product in twee keer gekocht is één stapel, met de eerste gebruiksdag', async function (t) {
    const a = await alleen();
    await leg(a, [['Halfvolle yoghurt', 300, 'g', 'koelkast', '2027-01-02'], ['Halfvolle yoghurt', 500, 'g', 'koelkast', '2026-12-30'], ['Spinazie', 450]]);
    const x = kijk(a);
    const y = zit(x, 'Halfvolle yoghurt');
    t.gelijk([x.items.length, y.aantal, y.partijen.length, y.gebruikVoor, zit(x, 'Spinazie').plaats], [2, 800, 2, '2026-12-30', 'vriezer']);
  });

  test('T27', 'Gepland, opzij en vrij blijven uit elkaar. De echte voorraad blijft zichtbaar', async function (t) {
    const a = await alleen();
    await leg(a, [['Penne', 500]]);
    const r = FE.gegevens.recepten.RECEPTEN.find(function (x) { return x.id === 'recept:penne-tomaat'; });
    const p = keuken.partijen(a.blad.stand, keuken.ingredienten(a.blad.stand))[0];
    await a.blad.voerUit(invullen.gewijzigd(p.record, { gereserveerd: { aantal: 50, eenheid: 'g', voor: 'huisgenoot' } }));
    await a.blad.voerUit(weekmenu.bewaar(a.blad.stand, { week: WEEK, eters: 1, kookzin: null, momenten: { 'di-diner': Object.assign({}, W.LEEG, { wat: 'maken', recept: { id: r.id, versie: r.versie, variant: null, naam: r.naam } }) } }, null, WEEK, L));
    const nodig = 100;
    const y = zit(kijk(a), 'Penne');
    t.gelijk([y.aantal, y.opzij, y.gepland, y.vrij], [500, 50, nodig, 450 - nodig]);
    const na = zit(kijk(a, 'eind'), 'Penne');
    t.gelijk([na.aantal, na.gepland, zit(kijk(a), 'Penne').aantal], [500 - nodig, 0, 500], 'na het koken is er minder, maar nu ligt er nog 500 g');
  });

  test('T27', 'Weet je niet hoeveel er is, dan staat het er wel en zegt de app dat', async function (t) {
    const a = await alleen();
    await a.blad.voerUit(invullen.voorraad(a.blad.stand, { naam: 'Rijst', hoeveelheid: { aantal: 0, eenheid: 'g', schatting: { tot: null } }, plaats: 'voorraadkast' }, null, WEEK));
    const y = zit(kijk(a), 'Rijst');
    t.gelijk([y.aantal, y.tekst, y.zone], [null, 'hoeveelheid onbekend', 'droog']);
  });

  test('T27', 'Elk ingrediënt uit de lijst heeft een vaste plek', function (t) {
    ingredienten.LIJST.forEach(function (i) { t.waar(inhoud.ZONES[i.plaats][inhoud.zone(i, i.plaats)], i.naam + ': ' + inhoud.zone(i, i.plaats)); });
    const waar = function (n) { const i = ingredienten.PER_ID.get(soorten.ingredientId(n)); return inhoud.zone(i, i.plaats); };
    t.gelijk(['Penne', 'Rijst', 'Kikkererwten', 'Passata', 'Olijfolie', 'Kaneel', 'Brood', 'Bananen', 'Currypasta', 'Hummus', 'Doperwten', 'Witvis'].map(waar), ['droog', 'droog', 'blik', 'blik', 'fles', 'fles', 'brood', 'brood', 'deur', 'midden', 'groente', 'vlees']);
  });
})();
