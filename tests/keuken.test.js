/*
  V01 t/m V14: je eigen voorraad, eetmomenten en prijzen, bewaard en gedeeld via de TESTBRON.
  Twee onafhankelijke apparaten en één nagebouwde Google. Dit bewijst niet dat de echte Google-koppeling werkt.
  Alle hoeveelheden en prijzen zijn verzonnen.
*/
(function () {
  'use strict';
  const { schema, samenvoegen, soorten } = FE.kern;
  const { keuken, invullen, pasta } = FE.gegevens;
  const ANNE = { permissionId: '111', email: 'anne@test.invalid' };
  const VANDAAG = '2026-12-29'; // dinsdag, gelijk met de testklok
  const DONDERDAG = '2026-12-31';

  // ---------- Doen wat de vensters doen ----------

  function gram(n) { return { aantal: n, eenheid: 'g' }; }
  function doe(a, lijst) { return a.blad.voerUit(lijst); }
  function zoek(a, type, naam) {
    return keuken.levend(a.blad.stand, type).find(function (r) { return !naam || r.velden.naam === naam || r.velden.ingredientId === soorten.ingredientId(naam); });
  }
  function voorraad(a, naam, h, extra) { return doe(a, invullen.voorraad(a.blad.stand, Object.assign({ naam: naam, hoeveelheid: h, plaats: 'voorraadkast', gebruikVoor: null }, extra), null, VANDAAG)); }
  function tel(a, naam, h) {
    const r = zoek(a, 'voorraadpartij', naam);
    return doe(a, invullen.voorraad(a.blad.stand, { hoeveelheid: h, plaats: r.velden.plaats, gebruikVoor: r.velden.gebruikVoor }, r, VANDAAG));
  }
  function eten(a, naam) { return keuken.eetmomenten(a.blad.stand).find(function (m) { return !naam || m.naam === naam; }); }
  async function eetmoment(a, naam, datum, eters) { await doe(a, invullen.eetmoment({ naam: naam, datum: datum, eters: eters })); return eten(a, naam); }
  function behoefte(a, naam, wat, h) { return doe(a, invullen.behoefte(a.blad.stand, eten(a, naam), { naam: wat, hoeveelheid: h })); }
  function prijs(a, winkel, naam, inhoud, cent, actie) {
    return doe(a, invullen.prijs(a.blad.stand, { ingredientId: soorten.ingredientId(naam), winkel: winkel, naam: naam, inhoud: inhoud,
      prijs: { cent: cent, per: 'verpakking', soort: 'normaal' }, actie: actie || null }, null, VANDAAG));
  }
  function bon(a, week, vandaag) { return FE.reken.bereken(keuken.invoer(a.blad.stand, week || MAANDAG, vandaag || VANDAAG)); }
  function bedragen(u) { return ['vrij', 'ah', 'jumbo'].map(function (s) { return u.manden[s] ? u.manden[s].cent : 'geen'; }); }

  /** Een kleine eigen week: 300 g penne en 600 g passata, met prijzen bij beide winkels. */
  async function vul(a) {
    await voorraad(a, 'Penne', gram(200));
    await eetmoment(a, 'Pasta voor twee', DONDERDAG, 2);
    await behoefte(a, 'Pasta voor twee', 'Penne', gram(300));
    await behoefte(a, 'Pasta voor twee', 'Passata', gram(600));
    await prijs(a, 'ah', 'Penne', gram(500), 189);
    await prijs(a, 'jumbo', 'Penne', gram(500), 155);
    await prijs(a, 'ah', 'Passata', gram(200), 235, { regel: { soort: 'gratis', betaal: 1, gratis: 1 }, periode: { van: MAANDAG, tm: '2027-01-03' },
      kaart: 'ahBonus', maxKeer: 1, persoonlijk: false, geactiveerd: false });
    await prijs(a, 'jumbo', 'Passata', gram(200), 185);
    await doe(a, invullen.kaart(a.blad.stand, 'ahBonus', true));
  }

  async function paar() {
    const google = maakTestGoogle();
    const klok = maakKlok();
    const laptop = await maakApparaat(google, 'laptop', { account: ANNE, klok: klok });
    const telefoon = await maakApparaat(google, 'telefoon', { account: ANNE, klok: klok });
    await laptop.verbind();
    await laptop.verbinding.maak();
    await telefoon.verbind();
    return { google, klok, laptop, telefoon, bestand: Array.from(google.bestanden.values())[0] };
  }
  async function sync() { for (const a of arguments) { await a.verbinding.planner.nu(); await a.rust(); } }
  function rijen(p, tab) { return p.google.blad(p.bestand.id, tab).cellen.slice(1); }
  function lees(p, tab, kolom) { const k = schema.tab(tab).kolommen.indexOf(kolom); return rijen(p, tab).map(function (r) { return r[k] ? r[k].waarde : ''; }); }

  // ---------- Twee apparaten, dezelfde bon ----------

  test('V01', 'Hoeveelheid wijzigen op het ene apparaat geeft op het andere dezelfde bon', async function (t) {
    const p = await paar();
    await vul(p.laptop);
    await sync(p.laptop, p.telefoon);
    // tekort 100 g penne en 600 g passata: AH-actie 2 voor 235, derde bij Jumbo 185, penne bij Jumbo 155
    t.gelijk(bedragen(bon(p.laptop)), [575, 659, 710]);
    t.gelijk(bon(p.telefoon), bon(p.laptop), 'de hele uitkomst is gelijk');

    await tel(p.telefoon, 'Penne', gram(300)); // de telefoon telt opnieuw
    t.gelijk(bedragen(bon(p.telefoon)), [420, 470, 555]);
    t.gelijk(bedragen(bon(p.laptop)), [575, 659, 710], 'nog niet opgehaald');
    await sync(p.telefoon, p.laptop);
    t.gelijk(bon(p.laptop), bon(p.telefoon));
    t.gelijk(bedragen(bon(p.laptop)), [420, 470, 555]);

    const r = eten(p.laptop).ingredienten.find(function (x) { return x.ingredientId === 'ingredient:passata'; }).record;
    await doe(p.laptop, invullen.behoefte(p.laptop.blad.stand, eten(p.laptop), { hoeveelheid: gram(200) }, r)); // en terug: de laptop wijzigt het menu
    await sync(p.laptop, p.telefoon);
    t.gelijk(bedragen(bon(p.telefoon)), [185, 235, 185]);
    t.gelijk(bon(p.telefoon), bon(p.laptop));
  });

  test('V02', 'Prijs, klantkaart en boodschappendag van het ene apparaat tellen op het andere mee', async function (t) {
    const p = await paar();
    await vul(p.laptop);
    await sync(p.laptop, p.telefoon);
    const t1 = p.telefoon;
    await doe(t1, invullen.kaart(t1.blad.stand, 'ahBonus', false));
    await sync(t1, p.laptop);
    t.gelijk(bedragen(bon(p.laptop)), [710, 894, 710], 'zonder kaart geen actie');
    await doe(p.laptop, invullen.kaart(p.laptop.blad.stand, 'ahBonus', true));
    const r = zoek(p.laptop, 'winkelproduct', 'Penne'); // de eerst ingevulde: AH
    await doe(p.laptop, invullen.prijs(p.laptop.blad.stand, { ingredientId: r.velden.ingredientId, winkel: 'ah', naam: 'Penne', inhoud: gram(500),
      prijs: { cent: 99, per: 'verpakking', soort: 'normaal' }, actie: null }, r, VANDAAG));
    await sync(p.laptop, t1);
    t.gelijk(bedragen(bon(t1)), [519, 569, 710]);
    await doe(t1, invullen.boodschappendag(t1.blad.stand, MAANDAG, '2027-01-01'));
    await sync(t1, p.laptop);
    t.waar(/uiterlijk/.test(bon(p.laptop).problemen[0]), 'na de eerste kookdag boodschappen doen kan niet');
    t.gelijk(bedragen(bon(p.laptop)), ['geen', 'geen', 'geen']);
    t.gelijk(bon(t1), bon(p.laptop));
  });

  test('V03', 'Offline op beide apparaten hetzelfde toevoegen: één Penne, niets dubbel geboekt, één keuze', async function (t) {
    const p = await paar();
    await eetmoment(p.laptop, 'Pasta voor twee', DONDERDAG, 2);
    await prijs(p.laptop, 'ah', 'Penne', gram(500), 189);
    await sync(p.laptop, p.telefoon);
    await behoefte(p.laptop, 'Pasta voor twee', 'Penne', gram(400));
    await behoefte(p.telefoon, 'Pasta voor twee', 'penne', gram(600));
    await sync(p.laptop, p.telefoon, p.laptop);
    [p.laptop, p.telefoon].forEach(function (a) {
      t.gelijk([keuken.levend(a.blad.stand, 'ingredient').length, eten(a).ingredienten.length], [1, 1], 'niet samen 1000 g');
      t.gelijk(a.blad.stand.verschillen.map(function (v) { return [v.recordType, v.veld]; }), [['behoefte', 'hoeveelheid'], ['ingredient', 'naam']]);
    });
    t.gelijk(bon(p.laptop), bon(p.telefoon), 'ook vóór de keuze tonen beide hetzelfde');
    await p.telefoon.blad.losOp(p.telefoon.blad.stand.verschillen[0], gram(600));
    await p.telefoon.blad.losOp(p.telefoon.blad.stand.verschillen[0], 'Penne');
    await sync(p.telefoon, p.laptop);
    t.gelijk(p.laptop.blad.stand.verschillen.length, 0);
    t.gelijk([bon(p.laptop).manden.ah.cent, bon(p.telefoon).manden.ah.cent], [378, 378], 'twee pakken voor 600 g');
  });

  test('V04', 'Twee keer tellen op verschillende dagen vraagt alleen naar de hoeveelheid, niet naar de datum', async function (t) {
    const p = await paar();
    await voorraad(p.laptop, 'Rijst', gram(500));
    await sync(p.laptop, p.telefoon);
    const telOp = function (a, n, dag) {
      return doe(a, invullen.voorraad(a.blad.stand, { hoeveelheid: gram(n), plaats: 'voorraadkast', gebruikVoor: null }, zoek(a, 'voorraadpartij', 'Rijst'), dag));
    };
    await telOp(p.laptop, 400, '2026-12-30');
    await telOp(p.telefoon, 350, '2026-12-31');
    await sync(p.laptop, p.telefoon, p.laptop);
    [p.laptop, p.telefoon].forEach(function (a) {
      t.gelijk(a.blad.stand.verschillen.map(function (v) { return v.veld; }), ['begin']);
      t.gelijk(zoek(a, 'voorraadpartij', 'Rijst').velden.bevestigdOp, '2026-12-31');
    });
  });

  test('V05', 'Offline wijzigen, sluiten en heropenen: daarna één keer verstuurd en dezelfde bon', async function (t) {
    const p = await paar();
    await vul(p.laptop);
    await sync(p.laptop, p.telefoon);
    p.telefoon.online = false;
    await tel(p.telefoon, 'Penne', gram(300));
    const voor = rijen(p, 'Voorraad').length;
    const opnieuw = await p.telefoon.heropen();
    t.gelijk([opnieuw.blad.wachtend, bedragen(bon(opnieuw))], [1, [420, 470, 555]]);
    await opnieuw.verbind();
    await sync(opnieuw, p.laptop, opnieuw);
    t.gelijk([rijen(p, 'Voorraad').length - voor, opnieuw.blad.wachtend], [1, 0]);
    t.gelijk(bon(p.laptop), bon(opnieuw));
  });

  // ---------- Bestaande gegevens en oudere apps ----------

  test('V06', 'Gegevens van fase 1 blijven gelijk, en een app van fase 1 bewaart de nieuwe soorten', async function (t) {
    const p = await paar();
    await p.laptop.blad.zetBudget(MAANDAG, 3500);
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Appels', { aantal: 6, eenheid: 'stuks' });
    const oud = p.laptop.regel('Appels').recordId;
    await vul(p.laptop);
    await sync(p.laptop);
    const nieuw = ['ingredient', 'voorraadpartij', 'eetmoment', 'behoefte', 'winkelproduct', 'aanbieding', 'boodschappendag', 'klantkaart'];
    const bewaard = {};
    nieuw.forEach(function (n) { bewaard[n] = schema.TYPES[n]; delete schema.TYPES[n]; });
    try {
      await sync(p.telefoon); // rekent nu als een app van fase 1
      t.gelijk([p.telefoon.week().budgetCent, p.telefoon.week().regels.length, p.telefoon.regel('Appels').recordId], [3500, 1, oud]);
      t.waar(p.telefoon.blad.stand.onbekend >= 9, 'onbekende soorten zijn geteld');
      await p.telefoon.blad.pasAan(p.telefoon.regel('Appels'), { afgevinkt: true });
      await sync(p.telefoon);
      t.gelijk(p.telefoon.blad.werkruimte.pauze || null, null);
    } finally { nieuw.forEach(function (n) { schema.TYPES[n] = bewaard[n]; }); }
    await p.telefoon.blad.vernieuw(); // de telefoon krijgt de nieuwe app
    await sync(p.laptop);
    t.waar(p.laptop.regel('Appels').velden.afgevinkt);
    t.gelijk(bedragen(bon(p.telefoon)), [575, 659, 710]);
    t.gelijk(bon(p.telefoon), bon(p.laptop));
  });

  test('V07', 'Reservekopie neemt voorraad, menu en prijzen mee en verdubbelt niets', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await vul(a);
    const tekst = JSON.stringify(await a.opslag.exporteer('lokaal'));
    const b = await maakApparaat(null, 'telefoon');
    t.waar(await b.opslag.voegKopieToe('lokaal', b.opslag.leesKopie(tekst)) > 0);
    t.gelijk(await b.opslag.voegKopieToe('lokaal', b.opslag.leesKopie(tekst)), 0);
    await b.blad.vernieuw();
    t.gelijk(bon(b), bon(a));
  });

  test('V08', 'Leesbare kolommen in het bestaande bestand, zonder nieuwe tabbladen', async function (t) {
    const p = await paar();
    const tabs = p.bestand.bladen.map(function (s) { return s.title; });
    await vul(p.laptop);
    await sync(p.laptop);
    t.gelijk([p.google.bestanden.size, p.bestand.bladen.map(function (s) { return s.title; })], [1, tabs]);
    t.gelijk([lees(p, 'Voorraad', 'Product'), lees(p, 'Voorraad', 'Hoeveelheid'), lees(p, 'Voorraad', 'Locatie')], [['Penne'], [200], ['Voorraadkast']]);
    t.gelijk(lees(p, 'Weekmenu', 'Recept'), ['Pasta voor twee', 'Pasta voor twee', 'Pasta voor twee']);
    t.waar(lees(p, 'Weekmenu', 'Toelichting').indexOf('600 g Passata') !== -1);
    t.gelijk(lees(p, 'Historie', 'Soort').sort(), ['Aanbieding', 'Prijs', 'Prijs', 'Prijs', 'Prijs']);
    t.gelijk(lees(p, 'Historie', 'Bedrag').filter(function (x) { return typeof x === 'number'; }).sort(), [1.55, 1.85, 1.89, 2.35], 'bedragen in euro’s');
    t.gelijk(rijen(p, 'Boodschappen').length, 0, 'een prijs of menu is geen boodschap of aankoop');
  });

  test('V09', 'Koppelen met alleen voorraad telt niet als leeg: eerst vergelijken', async function (t) {
    const p = await paar();
    const tablet = await maakApparaat(p.google, 'tablet', { account: ANNE, klok: p.klok });
    await voorraad(tablet, 'Rijst', gram(500));
    const r = await tablet.verbind();
    t.gelijk([r.stap, r.lokaal.voorraad, r.google.totaal], ['vergelijk', 1, 0]);
    t.gelijk(rijen(p, 'Voorraad').length, 0, 'nog niets verstuurd');
    await tablet.verbinding.voegSamen(r);
    await sync(p.laptop);
    t.gelijk(zoek(p.laptop, 'voorraadpartij', 'Rijst').velden.begin, gram(500));
  });

  // ---------- Demo apart, bronnen onafhankelijk ----------

  test('V10', 'Rekenen in het voorbeeld laat eigen gegevens, wachtrij en Sheet ongemoeid', async function (t) {
    const p = await paar();
    await vul(p.laptop);
    await sync(p.laptop);
    const foto = function () { return JSON.stringify([p.bestand.bladen.map(function (b) { return p.google.blad(p.bestand.id, b.title).cellen; }), p.google.logboek.length, p.laptop.blad.wachtend]); };
    const voor = foto();
    const stand = pasta.begin();
    [200, 300, 0, null].forEach(function (n) { stand.penne = n; FE.reken.bereken(pasta.invoer(stand)); });
    t.gelijk(foto(), voor);
    t.waar(!/demo[:-]/.test(JSON.stringify(await p.laptop.opslag.exporteer(p.laptop.blad.wr))), 'geen demokenmerken bij je eigen gegevens');
    t.gelijk(bedragen(bon(p.laptop)), [575, 659, 710], 'het voorbeeld telt niet mee op je eigen bon');
  });

  test('V11', 'Valt de prijsbron uit, dan werkt Sheets door. Valt Sheets uit, dan werkt de bon door', async function (t) {
    const p = await paar();
    await vul(p.laptop);
    await sync(p.laptop);
    const kapot = await FE.reken.prijsbron.haal({ id: 'x', naam: 'Testbron', lees: async function () { throw new Error('stuk'); } }, { datum: VANDAAG });
    const u = FE.reken.bereken(keuken.invoer(p.laptop.blad.stand, MAANDAG, VANDAAG, kapot));
    t.gelijk([kapot.status, bedragen(u), u.claim], ['niet-beschikbaar', [null, null, null], null], 'geen prijs is nooit nul');
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Brood', null);
    await sync(p.laptop, p.telefoon);
    t.waar(p.telefoon.regel('Brood'), 'de lijst komt gewoon over');

    p.google.stoor({ als: /sheets/, status: 503, keer: Infinity });
    await tel(p.laptop, 'Penne', gram(300));
    await sync(p.laptop);
    t.gelijk([bedragen(bon(p.laptop)), p.laptop.blad.wachtend], [[420, 470, 555], 1]);
  });

  // ---------- Invoer en weken ----------

  test('V12', 'Een prijs van nul, een halve prijs of een lege hoeveelheid komt niet in de opslag', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await vul(a);
    const voor = (await a.opslag.leesBewerkingen('lokaal')).length;
    for (const cent of [0, -5, 1.5, null]) await t.faalt(function () { return prijs(a, 'ah', 'Rijst', gram(400), cent); });
    await t.faalt(function () { return voorraad(a, 'Rijst', gram(-1)); });
    await t.faalt(function () { return voorraad(a, 'Rijst', null); }); // het venster houdt dit al tegen
    await t.faalt(function () { return behoefte(a, 'Pasta voor twee', 'Rijst', gram(0)); });
    await a.blad.vernieuw();
    t.gelijk([(await a.opslag.leesBewerkingen('lokaal')).length, bedragen(bon(a))], [voor, [575, 659, 710]]);
    t.waar(!FE.kern.geld.leesPrijs('0').ok && !FE.kern.geld.leesPrijs('').ok && !FE.kern.geld.leesPrijs('abc').ok);
    await tel(a, 'Penne', gram(0));
    t.gelijk(zoek(a, 'voorraadpartij', 'Penne').velden.begin, gram(0), 'op is wel een geldige voorraad');
  });

  test('V13', 'Extra eter, eetmoment weg en geweest, en een eerdere week die eerst uit de voorraad neemt', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await vul(a);
    const m = eten(a);
    await doe(a, invullen.eetmoment({ naam: m.naam, datum: m.datum, eters: 3 }, m.record));
    // 450 g penne en 900 g passata: 1 pak penne, 5 passata (2 AH-actie + 3 Jumbo)
    t.gelijk(bedragen(bon(a)), [235 + 3 * 185 + 155, 235 + 3 * 235 + 189, 5 * 185 + 155]);
    await behoefte(a, m.naam, 'Kaas', gram(90)); // voor drie eters, bewaard per twee porties
    t.gelijk(eten(a).ingredienten.find(function (x) { return x.ingredientId === 'ingredient:kaas'; }).hoeveelheid, gram(60));
    t.gelijk(bon(a).behoefte.find(function (r) { return r.ingredientId === 'ingredient:kaas'; }).nodig, 90);

    await eetmoment(a, 'Later', '2027-01-06', 2);
    await behoefte(a, 'Later', 'Penne', gram(100));
    t.gelijk(bon(a, '2027-01-04').tekorten, [{ ingredientId: 'ingredient:penne', aantal: 100 }], 'deze week gebruikt de 200 g al op');
    t.gelijk(bon(a, '2027-01-04', '2027-01-01').tekorten, [], 'de vorige maaltijd is geweest en telt niet meer mee');
    await doe(a, invullen.wisEetmoment(eten(a, m.naam)));
    t.gelijk([bon(a).behoefte, bon(a, '2027-01-04').tekorten], [[], []]);
    t.gelijk(keuken.levend(a.blad.stand, 'behoefte').length, 1, 'zijn ingrediënten zijn mee verwijderd');
  });

  test('V14', 'Aanbieding toevoegen, weghalen en terugzetten. Verwijderde prijs telt niet mee', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await vul(a);
    const r = keuken.levend(a.blad.stand, 'winkelproduct').find(function (x) { return x.velden.winkel === 'ah' && x.velden.naam === 'Passata'; });
    const f = { ingredientId: r.velden.ingredientId, winkel: 'ah', naam: 'Passata', inhoud: r.velden.inhoud, prijs: r.velden.prijs, actie: null };
    const actie = { regel: { soort: 'gratis', betaal: 1, gratis: 1 }, periode: { van: MAANDAG, tm: '2027-01-03' }, kaart: 'ahBonus', maxKeer: 1, persoonlijk: false, geactiveerd: false };
    const zet = function (x) { return invullen.prijs(a.blad.stand, Object.assign({}, f, { actie: x }), zoekOp(a, r.recordId), VANDAAG); };
    t.gelijk(zet(actie), [], 'niets veranderd is geen wijziging');
    await doe(a, zet(null));
    t.gelijk(bedragen(bon(a)), [710, 894, 710]);
    await doe(a, zet(actie));
    t.gelijk(bedragen(bon(a)), [575, 659, 710]);
    await doe(a, zet(Object.assign({}, actie, { persoonlijk: true })));
    t.gelijk(bedragen(bon(a)), [710, 894, 710], 'persoonlijk en niet geactiveerd telt niet mee');
    await doe(a, invullen.wisPrijs(a.blad.stand, zoekOp(a, r.recordId)));
    const u = bon(a);
    t.gelijk([bedragen(u), u.manden.ah.ontbreekt.map(function (x) { return x.ingredientId; })], [[710, null, 710], ['ingredient:passata']]);
  });
  function zoekOp(a, id) { return a.blad.stand.records.get(id); }
})();
