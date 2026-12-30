/*
  T49 t/m T56 tegen de TESTBRON: twee onafhankelijke apparaten en één nagebouwde Google.
  Dit bewijst de logica. Het bewijst niet dat de echte Google-koppeling werkt.
*/
(function () {
  'use strict';
  const { schema, samenvoegen } = FE.kern;
  const { TIJDEN } = FE.sync;
  const ANNE = { permissionId: '111', email: 'anne@test.invalid' };
  const BO = { permissionId: '222', email: 'bo@test.invalid' };

  async function paar() {
    const google = maakTestGoogle();
    const klok = maakKlok();
    const laptop = await maakApparaat(google, 'laptop', { account: ANNE, klok: klok });
    const telefoon = await maakApparaat(google, 'telefoon', { account: ANNE, klok: klok });
    return { google, klok, laptop, telefoon };
  }
  /** Laptop maakt het bestand, telefoon vindt het. */
  async function gekoppeldPaar() {
    const p = await paar();
    await p.laptop.verbind();
    await p.laptop.verbinding.maak();
    await p.telefoon.verbind();
    p.bestand = Array.from(p.google.bestanden.values())[0];
    return p;
  }
  async function sync() { for (const a of arguments) { await a.verbinding.planner.nu(); await a.rust(); } }
  /** Legt een apparaat stil, zodat alleen het andere verzoeken doet. */
  function verberg(a) { a.zichtbaar = false; a.verbinding.planner.rust(); }
  function rijen(p, tab) { return p.google.blad(p.bestand.id, tab).cellen.slice(1); }
  function schrijfacties(google) { return google.logboek.filter(function (x) { return x.methode === 'POST'; }); }

  // ---------- T49 ----------

  test('T49a', 'Eén privéspreadsheet na uitdrukkelijke keuze, met zeven ingerichte tabbladen', async function (t) {
    const p = await paar();
    const r = await p.laptop.verbind();
    t.gelijk([r.stap, r.email, r.naam], ['geen', ANNE.email, 'Fridge Economics – Mijn keuken']);
    t.gelijk(p.google.bestanden.size, 0, 'zoeken maakt niets aan');
    t.gelijk((await p.laptop.verbinding.maak()).stap, 'klaar');
    t.gelijk(p.google.bestanden.size, 1);
    const b = Array.from(p.google.bestanden.values())[0];
    t.gelijk(b.appProperties.fridgeEconomics, 'personal');
    t.gelijk(b.shared, false);
    t.gelijk(b.bladen.map(function (s) { return s.title; }), ['Beheer', 'Voorraad', 'Weekmenu', 'Boodschappen', 'Recepten', 'Voorkeuren', 'Historie']);
    t.waar(b.bladen.every(function (s) { return s.vast === 1; }), 'kopregel staat vast');
    t.waar(b.bladen.every(function (s) { return s.beschermd[0].warningOnly; }), 'waarschuwing bij handmatig wijzigen');
    t.waar(!p.google.logboek.some(function (x) { return /permissions/.test(x.url); }), 'geen deelrechten gevraagd');
  });

  test('T49b', 'Ontkoppelen, hernoemen en opnieuw verbinden gebruikt hetzelfde bestand', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.zetBudget(MAANDAG, 3500);
    await p.laptop.loop(1100);
    await p.laptop.verbinding.ontkoppel();
    t.gelijk(p.laptop.status(), 'Ontkoppeld');
    t.gelijk(p.google.bestanden.size, 1, 'ontkoppelen verwijdert niets');
    p.bestand.name = 'Eten thuis';
    t.gelijk((await p.laptop.verbind()).stap, 'klaar');
    t.gelijk([p.laptop.blad.werkruimte.bestandId, p.laptop.blad.werkruimte.bestandNaam], [p.bestand.id, 'Eten thuis']);
    const nieuw = await maakApparaat(p.google, 'tablet', { account: ANNE });
    await nieuw.verbind();
    t.gelijk([nieuw.blad.werkruimte.bestandId, nieuw.week().budgetCent, p.google.bestanden.size], [p.bestand.id, 3500, 1]);
  });

  test('T49c', 'Aanmaken dat halverwege stopt wordt afgemaakt in hetzelfde bestand', async function (t) {
    const p = await paar();
    await p.laptop.verbind();
    p.google.stoor({ als: /POST sheets/, netwerk: true });
    await t.faalt(function () { return p.laptop.verbinding.maak(); }, 'netwerk');
    t.gelijk(p.google.bestanden.size, 1);
    const r = await p.laptop.verbinding.zoek();
    t.gelijk(r.stap, 'onvoltooid');
    t.gelijk((await p.laptop.verbinding.maakAf(r.bestand.id)).stap, 'klaar');
    t.gelijk(p.google.bestanden.size, 1);
  });

  // ---------- T50 ----------

  test('T50', 'Laptop zet € 35 en Penne, telefoon vindt het vanzelf, vinkje komt terug', async function (t) {
    const p = await paar();
    await p.laptop.verbind();
    await p.laptop.verbinding.maak();
    await p.laptop.blad.zetBudget(MAANDAG, 3500);
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', { aantal: 500, eenheid: 'g' });
    t.gelijk(p.laptop.status(), '2 wijzigingen wachten');
    await p.laptop.loop(1100);
    t.gelijk(p.laptop.status(), 'Bijgewerkt om 18.00');

    t.gelijk((await p.telefoon.verbind()).stap, 'klaar', 'geen vraag, geen link');
    t.gelijk([p.telefoon.week().budgetCent, p.telefoon.regel('Penne').velden.hoeveelheid], [3500, { aantal: 500, eenheid: 'g' }]);
    await p.telefoon.blad.pasAan(p.telefoon.regel('Penne'), { afgevinkt: true });
    await p.telefoon.loop(1100);
    t.waar(!p.laptop.regel('Penne').velden.afgevinkt, 'nog niet opgehaald');
    await p.laptop.loop(31000);
    t.waar(p.laptop.regel('Penne').velden.afgevinkt);
    t.gelijk([p.laptop.week().budgetCent, p.laptop.week().regels.length, p.laptop.week().afgevinkt], [3500, 1, 1]);

    p.bestand = Array.from(p.google.bestanden.values())[0];
    t.gelijk(p.google.bestanden.size, 1, 'één spreadsheet');
    t.gelijk([rijen(p, 'Voorkeuren').length, rijen(p, 'Boodschappen').length, rijen(p, 'Historie').length, rijen(p, 'Voorraad').length],
      [1, 2, 0, 0], 'een vinkje is geen aankoop');
    const lees = function (tab, kolom, rij) { return rijen(p, tab)[rij][schema.tab(tab).kolommen.indexOf(kolom)].waarde; };
    t.gelijk([lees('Voorkeuren', 'Bedrag', 0), lees('Boodschappen', 'Product', 1), lees('Boodschappen', 'Afgevinkt', 1), lees('Boodschappen', 'Week', 1)],
      [35, 'Penne', 'ja', MAANDAG], 'leesbare kolommen');
  });

  // ---------- T51 ----------

  test('T51a', 'Offline aanpassen, sluiten en heropenen: de wijziging wacht en gaat daarna één keer', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', { aantal: 1, eenheid: 'pak' });
    await sync(p.laptop, p.telefoon);
    p.telefoon.online = false;
    p.telefoon.verbinding.planner.rust();
    await p.telefoon.blad.pasAan(p.telefoon.regel('Penne'), { hoeveelheid: { aantal: 3, eenheid: 'pak' } });
    t.gelijk(p.telefoon.status(), 'Offline · 1 wijziging wacht');
    const tel = await p.telefoon.heropen();
    tel.online = false;
    t.gelijk([tel.regel('Penne').velden.hoeveelheid.aantal, tel.blad.wachtend], [3, 1]);
    tel.online = true;
    t.gelijk(tel.status(), 'Google-toegang vernieuwen · 1 wijziging wacht');
    t.gelijk((await tel.verbind()).stap, 'klaar');
    t.gelijk(tel.blad.wachtend, 0);
    await sync(p.laptop);
    t.gelijk(p.laptop.regel('Penne').velden.hoeveelheid.aantal, 3);
    t.gelijk(rijen(p, 'Boodschappen').length, 2);
  });

  test('T51b', 'Verbinding valt weg direct ná een geslaagde schrijfactie: precies één keer verwerkt', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    p.google.stoor({ als: /POST sheets/, moment: 'na', netwerk: true });
    await sync(p.laptop);
    t.gelijk(rijen(p, 'Boodschappen').length, 1, 'Google heeft het wel opgeslagen');
    t.gelijk(p.laptop.status(), 'Niet bijgewerkt · 1 wijziging wacht', 'eerlijk: nog niet bevestigd');
    await p.laptop.loop(10000);
    t.gelijk([p.laptop.blad.wachtend, rijen(p, 'Boodschappen').length, p.laptop.week().regels.length], [0, 1, 1]);
  });

  test('T51c', 'Komt dezelfde bewerking toch twee keer in de Sheet, dan telt ze één keer', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    await sync(p.laptop);
    const blad = p.google.blad(p.bestand.id, 'Boodschappen');
    blad.cellen.push(JSON.parse(JSON.stringify(blad.cellen[1])));
    p.google.blad(p.bestand.id, 'Beheer').cellen[5][1] = { waarde: 'm-ander' };
    await sync(p.laptop, p.telefoon);
    t.gelijk([p.laptop.week().regels.length, p.telefoon.week().regels.length, p.telefoon.blad.werkruimte.pauze], [1, 1, null]);
  });

  test('T51d', 'Een samenhangende handeling telt pas mee als alle deelregels er zijn', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.voerUit([
      { recordType: 'weekbudget', recordId: schema.weekbudgetId(MAANDAG), velden: { week: MAANDAG, budgetCent: 3500 }, basis: [] },
      { recordType: 'boodschap', recordId: 'boodschap:samen', velden: { week: MAANDAG, naam: 'Penne', afgevinkt: false }, basis: [] }]);
    await sync(p.laptop);
    t.gelijk(schrijfacties(p.google).slice(-1).map(function (x) { return JSON.parse(x.lichaam).requests.length; }), [3], 'twee tabbladen en de markering in één aanvraag');
    const blad = p.google.blad(p.bestand.id, 'Boodschappen');
    const deel = blad.cellen.pop();
    await sync(p.telefoon);
    t.gelijk([p.telefoon.week().budgetCent, p.telefoon.blad.onvolledig], [null, 1]);
    blad.cellen.push(deel);
    await sync(p.telefoon);
    t.gelijk([p.telefoon.week().budgetCent, p.telefoon.week().regels.length, p.telefoon.blad.onvolledig], [3500, 1, 0]);
  });

  // ---------- T52 ----------

  test('T52', 'Budget en vinkje tegelijk blijven beide. Twee budgetten geven een verschil dat je oplost', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.zetBudget(MAANDAG, 3500);
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    await sync(p.laptop, p.telefoon);

    await p.laptop.blad.zetBudget(MAANDAG, 4000);
    await p.telefoon.blad.pasAan(p.telefoon.regel('Penne'), { afgevinkt: true });
    await sync(p.laptop, p.telefoon, p.laptop);
    [p.laptop, p.telefoon].forEach(function (a) {
      t.gelijk([a.week().budgetCent, a.week().afgevinkt, a.blad.stand.verschillen.length], [4000, 1, 0]);
    });

    await p.laptop.blad.zetBudget(MAANDAG, 4500);
    await p.telefoon.blad.zetBudget(MAANDAG, 3000);
    await sync(p.laptop, p.telefoon, p.laptop);
    [p.laptop, p.telefoon].forEach(function (a) {
      t.gelijk(a.status(), 'Controleer 1 verschil');
      t.gelijk(a.blad.stand.verschillen[0].opties.map(function (o) { return o.waarde; }).sort(), [3000, 4500]);
    });
    await p.laptop.blad.losOp(p.laptop.blad.stand.verschillen[0], 3000);
    await sync(p.laptop, p.telefoon);
    [p.laptop, p.telefoon].forEach(function (a) {
      t.gelijk([a.week().budgetCent, a.blad.stand.verschillen.length], [3000, 0]);
    });
    const vers = await maakApparaat(p.google, 'tablet', { account: ANNE, klok: p.klok });
    await vers.verbind();
    t.gelijk([vers.week().budgetCent, vers.blad.stand.verschillen.length], [3000, 0], 'ook na volledig opnieuw ophalen');
  });

  // ---------- T53 ----------

  test('T53a', 'Zonder client-ID, bij file:// en bij een geblokkeerde bibliotheek blijft de app lokaal werken', async function (t) {
    const nepDocument = function (laadt) {
      return { head: { appendChild: function (s) { setTimeout(function () { laadt ? s.onload() : s.onerror(); }, 0); } },
        createElement: function () { return { remove: function () {} }; } };
    };
    const id = '123456789-abc123def.apps.googleusercontent.com';
    t.gelijk(FE.google.maakToegang({ clientId: '', protocol: 'https:' }).belemmering(), 'client-leeg');
    t.gelijk(FE.google.maakToegang({ clientId: id, protocol: 'file:' }).belemmering(), 'bestand');
    const dicht = FE.google.maakToegang({ clientId: id, protocol: 'https:', document: nepDocument(false), google: function () { return undefined; } });
    t.gelijk([await dicht.laadBibliotheek(), dicht.bibliotheek], [false, 'fout']);
    await t.faalt(function () { return dicht.vraagToestemming({}); }, 'bibliotheek');
  });

  test('T53b', 'Tokenvenster: geweigerd, gesloten, tegengehouden, ontbrekend vinkje en verloop', async function (t) {
    let instelling = null;
    let nu = 0;
    let alles = true;
    const google = { accounts: { oauth2: {
      initTokenClient: function (c) { instelling = c; return { requestAccessToken: function () {} }; },
      hasGrantedAllScopes: function () { return alles; }
    } } };
    const g = FE.google.maakToegang({
      clientId: '123456789-abc123def.apps.googleusercontent.com', protocol: 'https:', nu: function () { return nu; }, google: function () { return google; },
      document: { head: { appendChild: function (s) { s.onload(); } }, createElement: function () { return { remove: function () {} }; } }
    });
    await g.laadBibliotheek();
    let v = g.vraagToestemming({ kies: true });
    t.gelijk([instelling.scope, instelling.prompt, instelling.include_granted_scopes], ['https://www.googleapis.com/auth/drive.file', 'select_account', false]);
    instelling.callback({ error: 'access_denied' });
    await t.faalt(function () { return v; }, 'geweigerd');
    v = g.vraagToestemming({}); instelling.error_callback({ type: 'popup_closed' });
    await t.faalt(function () { return v; }, 'geweigerd');
    v = g.vraagToestemming({}); instelling.error_callback({ type: 'popup_failed_to_open' });
    await t.faalt(function () { return v; }, 'venster');
    alles = false;
    v = g.vraagToestemming({}); instelling.callback({ access_token: 'x', expires_in: 3599 });
    await t.faalt(function () { return v; }, 'geweigerd');
    t.gelijk(g.token(), null);
    alles = true;
    v = g.vraagToestemming({ hint: ANNE.email });
    t.gelijk([instelling.login_hint, instelling.prompt], [ANNE.email, '']);
    instelling.callback({ access_token: 'x', expires_in: 3599 });
    await v;
    t.waar(g.geldig());
    nu = 3600 * 1000;
    t.gelijk([g.geldig(), g.token()], [false, null], 'verlopen token wordt niet meer gebruikt');
  });

  test('T53c', 'Verlopen token: wachtrij blijft staan, geen herhaling, hervat na opnieuw verbinden', async function (t) {
    const p = await gekoppeldPaar();
    verberg(p.laptop);
    p.google.laatVerlopen(p.telefoon.token);
    await p.telefoon.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    await sync(p.telefoon);
    t.gelijk(p.telefoon.status(), 'Google-toegang vernieuwen · 1 wijziging wacht');
    const voor = p.google.logboek.length;
    await p.telefoon.loop(600000);
    t.gelijk(p.google.logboek.length, voor, 'geen verzoeken zonder toegang');
    p.telefoon.weiger = true;
    await t.faalt(function () { return p.telefoon.verbind(); }, 'geweigerd');
    t.gelijk(p.telefoon.blad.wachtend, 1);
    p.telefoon.weiger = false;
    await p.telefoon.verbind();
    t.gelijk([p.telefoon.blad.wachtend, rijen(p, 'Boodschappen').length], [0, 1]);
  });

  test('T53d', 'Geen token in de lokale database, herstelkopie of reservekopie', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    await sync(p.laptop);
    await p.laptop.verbinding.herlees();
    t.waar(/TESTTOKEN/.test(p.laptop.token));
    const db = await FE.opslag.db.open(p.laptop.db);
    let alles = '';
    for (const naam of Array.from(db.objectStoreNames)) {
      alles += JSON.stringify(await FE.opslag.db.transactie(db, [naam], 'readonly', function (s) { return FE.opslag.db.vraag(s[naam].getAll()); }));
    }
    db.close();
    alles += JSON.stringify(await p.laptop.opslag.exporteer(p.laptop.blad.wr)) + JSON.stringify(Object.assign({}, localStorage));
    t.waar(alles.length > 1000);
    t.waar(!/TESTTOKEN|Bearer/.test(alles));
    t.waar(p.google.logboek.every(function (x) { return !/TESTTOKEN/.test(x.url + x.lichaam); }), 'ook niet in adres of inhoud');
  });

  // ---------- T54 ----------

  test('T54a', 'Onbereikbaar bestand of mislukte zoekopdracht maakt nooit een nieuw bestand', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.zetBudget(MAANDAG, 3500);
    await sync(p.laptop);
    verberg(p.telefoon);
    const bewaard = p.google.bestanden.get(p.bestand.id);
    p.google.bestanden.delete(p.bestand.id);
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    await sync(p.laptop);
    t.gelijk(p.laptop.verbinding.planner.stand.fout.soort, 'niet-gevonden');
    const voor = p.google.logboek.length;
    await p.laptop.loop(600000);
    t.gelijk(p.google.logboek.length, voor, 'niet blijven proberen');
    await t.faalt(function () { return p.laptop.verbind(); }, 'niet-gevonden');
    t.gelijk([p.google.bestanden.size, p.laptop.week().budgetCent, p.laptop.blad.wachtend], [0, 3500, 1]);
    p.google.bestanden.set(bewaard.id, bewaard);
    bewaard.trashed = true;
    await t.faalt(function () { return p.laptop.verbind(); }, 'bestand');
    bewaard.trashed = false;
    await p.laptop.verbind();
    t.gelijk(p.laptop.blad.wachtend, 0);

    const vers = await maakApparaat(p.google, 'telefoon', { account: ANNE });
    p.google.stoor({ als: /GET www:files/, status: 503 });
    await t.faalt(function () { return vers.verbind(); }, 'server');
    t.gelijk(p.google.bestanden.size, 1);
  });

  test('T54b', 'Meerdere bestanden, ook over meer resultaatpagina’s: de gebruiker kiest', async function (t) {
    const google = maakTestGoogle({ paginagrootte: 1 });
    const a = await maakApparaat(google, 'laptop', { account: ANNE });
    await a.verbind();
    await a.verbinding.maak();
    await a.blad.zetBudget(MAANDAG, 3500);
    await sync(a);
    const goed = Array.from(google.bestanden.keys())[0];
    google.nieuwBestand(ANNE, { name: 'Kopie', appProperties: { fridgeEconomics: 'personal' } });
    google.nieuwBestand(ANNE, { name: 'Andere spreadsheet', appProperties: {} });
    google.nieuwBestand(BO, { name: 'Van Bo', appProperties: { fridgeEconomics: 'personal' } });
    const vers = await maakApparaat(google, 'telefoon', { account: ANNE });
    const r = await vers.verbind();
    t.gelijk([r.stap, r.bestanden.length], ['meerdere', 2]);
    t.waar(r.bestanden.every(function (b) { return b.name && b.modifiedTime && b.id; }));
    await vers.verbinding.open(goed);
    t.gelijk([vers.week().budgetCent, google.bestanden.size], [3500, 4]);
  });

  test('T54c', 'Verkeerd account: niets van Anne gaat naar Bo, en de wachtrij blijft van Anne', async function (t) {
    const p = await gekoppeldPaar();
    p.laptop.online = false;
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Geheim van Anne', null);
    let l = await p.laptop.heropen();
    l.account = BO;
    const r = await l.verbind();
    t.gelijk([r.stap, r.email, r.verwacht], ['ander-account', BO.email, ANNE.email]);
    await sync(l);
    t.gelijk((await l.verbinding.zoek({ anderAccount: true })).stap, 'geen');
    t.gelijk((await l.verbinding.maak()).stap, 'klaar');
    t.gelijk([l.blad.werkruimte.email, l.week().regels.length, l.blad.wachtend], [BO.email, 0, 0]);
    await l.blad.voegBoodschapToe(MAANDAG, 'Van Bo', null);
    await sync(l);
    const vanBo = Array.from(p.google.bestanden.values()).find(function (b) { return b.eigenaar === '222'; });
    t.waar(!/Geheim van Anne/.test(JSON.stringify(vanBo)));
    l = await l.heropen();
    l.account = ANNE;
    await l.verbind({ anderAccount: true });
    t.gelijk([l.blad.werkruimte.email, l.regel('Geheim van Anne').velden.naam, l.blad.wachtend], [ANNE.email, 'Geheim van Anne', 0]);
    t.waar(!/Van Bo/.test(JSON.stringify(p.bestand)));
    const anoniem = await maakApparaat(p.google, 'laptop', { account: { permissionId: '', email: '' } });
    await t.faalt(function () { return anoniem.verbind(); }, 'account');
  });

  test('T54i', 'De motor weigert zelf elk verzoek met een verkeerd, onbekend of ontkoppeld account', async function (t) {
    const p = await gekoppeldPaar();
    verberg(p.laptop); verberg(p.telefoon);
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Geheim van Anne', null);
    const voor = p.google.logboek.length;
    let wie = { accountId: BO.permissionId };
    const motor = FE.sync.maakMotor({ opslag: p.laptop.opslag, api: p.laptop.verbinding.api, identiteit: function () { return wie; }, metSlot: function (n, w) { return w(); } });
    const wr = p.laptop.blad.wr;
    for (const doe of [motor.synchroniseer, motor.haalOp, motor.peil, motor.herlees]) await t.faalt(function () { return doe.call(motor, wr); }, 'account');
    wie = null;
    await t.faalt(function () { return motor.synchroniseer(wr); }, 'toegang');
    wie = { accountId: ANNE.permissionId };
    await p.laptop.opslag.bewaarWerkruimte(wr, { gekoppeld: false });
    await t.faalt(function () { return motor.synchroniseer(wr); }, 'ontkoppeld');
    t.gelijk([p.google.logboek.length, p.laptop.blad.wachtend], [voor, 1], 'geen enkel verzoek');
  });

  test('T54d', 'Onbekende schemaversie: niets schrijven, lokale gegevens blijven, met uitleg', async function (t) {
    const p = await gekoppeldPaar();
    p.google.blad(p.bestand.id, 'Beheer').cellen[4][1] = { waarde: 2 };
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    const voor = schrijfacties(p.google).length;
    await sync(p.laptop);
    t.gelijk([p.laptop.status(), p.laptop.blad.werkruimte.pauze.reden], ['Controle nodig', 'schema']);
    await p.laptop.loop(300000);
    t.gelijk([schrijfacties(p.google).length, p.laptop.blad.wachtend], [voor, 1]);
    p.google.blad(p.bestand.id, 'Beheer').cellen[4][1] = { waarde: 1 };
    await p.laptop.verbinding.synchroniseerNu();
    t.gelijk([p.laptop.blad.werkruimte.pauze, p.laptop.blad.wachtend], [null, 0]);
  });

  test('T54e', 'Limiet: Retry-After wordt gevolgd, wachttijd loopt op en stopt', async function (t) {
    const p = await gekoppeldPaar();
    verberg(p.telefoon);
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    p.google.stoor({ als: /sheets/, status: 429, reden: 'RESOURCE_EXHAUSTED', retryAfter: 90, keer: 1 });
    await sync(p.laptop);
    let voor = p.google.logboek.length;
    await sync(p.laptop); // ook een tik op de knop wacht tot Google het toestaat
    await p.laptop.loop(85000);
    t.gelijk(p.google.logboek.length, voor, 'geen verzoek binnen 90 seconden');
    await p.laptop.loop(10000);
    t.gelijk([p.laptop.blad.wachtend, p.laptop.verbinding.planner.stand.fout], [0, null]);

    p.google.stoor({ als: /sheets/, status: 503, keer: Infinity });
    voor = p.google.logboek.length;
    await p.laptop.loop(3600000);
    t.gelijk(p.google.logboek.length - voor, TIJDEN.maxPogingen, 'zes pogingen in een uur en dan stoppen');
    t.waar(p.laptop.verbinding.planner.stand.gestopt);
    p.google.storingen.length = 0;
    await sync(p.laptop);
    t.gelijk(p.laptop.status(), 'Bijgewerkt om ' + FE.kern.datum.tijd(p.klok.nu()), 'handmatig hervatten werkt');
  });

  test('T54f', 'Onzekere aanmaak na een time-out: geen tweede bestand', async function (t) {
    const p = await paar();
    await p.laptop.verbind();
    p.google.stoor({ als: /POST www:files/, moment: 'na', netwerk: true });
    t.gelijk((await p.laptop.verbinding.maak()).stap, 'onzeker');
    const b = Array.from(p.google.bestanden.values())[0];
    b.onvindbaar = true; // Drive vindt een nieuw bestand soms pas later
    t.gelijk((await p.laptop.verbinding.zoek({ opnieuwZoeken: true })).stap, 'onzeker');
    b.onvindbaar = false;
    const r = await p.laptop.verbinding.zoek({ opnieuwZoeken: true });
    t.gelijk([r.stap, p.google.bestanden.size], ['onvoltooid', 1]);
    await p.laptop.verbinding.maakAf(r.bestand.id);
    t.gelijk([p.laptop.blad.werkruimte.bestandId, p.google.bestanden.size], [b.id, 1]);
  });

  test('T54g', 'Rijen gewist, verschoven of gewijzigd in Sheets: pauzeren, niets kwijt, herstelbaar', async function (t) {
    const p = await gekoppeldPaar();
    for (const n of ['Penne', 'Melk', 'Kaas']) { await p.laptop.blad.voegBoodschapToe(MAANDAG, n, null); await sync(p.laptop); }
    const blad = p.google.blad(p.bestand.id, 'Boodschappen');
    blad.cellen.splice(1, 1);
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Sla', null);
    const voor = schrijfacties(p.google).length;
    await sync(p.laptop);
    t.gelijk([p.laptop.blad.werkruimte.pauze.reden, schrijfacties(p.google).length, p.laptop.week().regels.length], ['structuur', voor, 4]);
    await t.faalt(function () { return p.laptop.verbinding.herlees(); }, 'structuur');
    t.gelijk(p.laptop.blad.werkruimte.pauze.reden, 'ontbrekend');
    await p.laptop.verbinding.herlees({ herstel: true });
    t.gelijk([p.laptop.blad.werkruimte.pauze, p.laptop.blad.wachtend], [null, 0]);
    await sync(p.telefoon);
    t.gelijk(p.telefoon.week().regels.map(function (r) { return r.velden.naam; }).sort(), ['Kaas', 'Melk', 'Penne', 'Sla']);

    blad.cellen.push([{ waarde: 'zomaar een notitie' }]);
    p.google.blad(p.bestand.id, 'Beheer').cellen[5][1] = { waarde: 'm-ander' };
    await sync(p.telefoon);
    t.gelijk(p.telefoon.blad.werkruimte.pauze.reden, 'rijen');
    await p.telefoon.verbinding.herlees({ overslaan: true });
    await p.telefoon.blad.voegBoodschapToe(MAANDAG, 'Brood', null);
    await sync(p.telefoon);
    t.gelijk([p.telefoon.blad.werkruimte.pauze, p.telefoon.blad.wachtend], [null, 0]);
    t.waar(blad.cellen.some(function (r) { return r[0] && r[0].waarde === 'zomaar een notitie'; }), 'jouw notitie blijft ongemoeid');
    t.waar((await p.laptop.opslag.herstelkopieen()).length >= 2, 'herstelkopie vóór herlezen');
  });

  test('T54h', 'Ontbrekend tabblad, gewijzigde kop en onbekend bestand blijven ongemoeid', async function (t) {
    const p = await gekoppeldPaar();
    const kop = p.google.blad(p.bestand.id, 'Recepten').cellen[0];
    const oud = kop[0].waarde;
    kop[0].waarde = 'Iets anders';
    await p.laptop.verbinding.synchroniseerNu();
    t.gelijk(p.laptop.blad.werkruimte.pauze.uitleg, 'De kopregel van het tabblad Recepten is gewijzigd.');
    kop[0].waarde = oud;
    await p.laptop.verbinding.synchroniseerNu();
    t.gelijk(p.laptop.blad.werkruimte.pauze, null);
    p.google.blad(p.bestand.id, 'Historie').title = 'Oud';
    const vers = await maakApparaat(p.google, 'telefoon', { account: ANNE });
    const voor = schrijfacties(p.google).length;
    await t.faalt(function () { return vers.verbind(); }, 'structuur');
    t.gelijk([schrijfacties(p.google).length, p.google.bestanden.size], [voor, 1]);
  });

  // ---------- T55 ----------

  test('T55a', 'De demo gaat nooit naar Google', async function (t) {
    const p = await gekoppeldPaar();
    const demo = await maakApparaat(null, 'laptop');
    await demo.opslag.bewaarWerkruimte('demo', {});
    await demo.blad.kies('demo');
    const motor = FE.sync.maakMotor({ opslag: demo.opslag, api: p.laptop.verbinding.api, identiteit: function () { return { accountId: '111' }; }, metSlot: function (n, w) { return w(); } });
    await demo.blad.zetBudget(MAANDAG, 4000);
    await t.faalt(function () { return motor.synchroniseer('demo'); }, 'account');
    t.gelijk((await demo.opslag.leesWachtrij('demo')).length, 0);
    await t.faalt(function () { return p.laptop.opslag.wisDemo(); });
  });

  test('T55b', 'Lege telefoon wist niets. Lokale en Google-gegevens worden eerst vergeleken', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.zetBudget(MAANDAG, 3500);
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    await sync(p.laptop);
    await sync(p.telefoon);
    t.gelijk([p.telefoon.week().budgetCent, rijen(p, 'Voorkeuren').length], [3500, 1]);

    const oud = await maakApparaat(p.google, 'tablet', { account: ANNE, klok: p.klok });
    await oud.blad.zetBudget(MAANDAG, 6000);
    await oud.blad.voegBoodschapToe(MAANDAG, 'penne', null);
    await oud.blad.voegBoodschapToe(MAANDAG, 'Kaas', null);
    const voor = schrijfacties(p.google).length;
    let r = await oud.verbind();
    t.gelijk([r.stap, r.lokaal.boodschappen, r.lokaal.budgetten, r.google.boodschappen, r.google.budgetten, r.verschillen.length, r.dubbel],
      ['vergelijk', 2, 1, 1, 1, 1, ['penne']]);
    // Annuleren = niets doen: beide kanten zijn ongewijzigd, ook na herladen.
    t.gelijk([oud.blad.wr, oud.week().budgetCent, oud.week().regels.length, schrijfacties(p.google).length], ['lokaal', 6000, 2, voor]);
    r = await oud.verbind();
    t.gelijk((await oud.verbinding.voegSamen(r)).stap, 'klaar');
    t.gelijk([oud.week().regels.length, oud.blad.stand.verschillen.length, oud.blad.wachtend], [3, 1, 0]);
    t.gelijk((await oud.opslag.herstelkopieen()).length, 1);
    t.gelijk((await oud.opslag.leesBewerkingen('lokaal')).length, 0, 'lokaal is overgezet en komt niet bij een ander account');
    await oud.blad.losOp(oud.blad.stand.verschillen[0], 6000);
    await sync(oud, p.laptop);
    t.gelijk([p.laptop.week().budgetCent, p.laptop.week().regels.length], [6000, 3]);
  });

  test('T55c', '“Gebruik Google-versie” bewaart de lokale gegevens alleen als herstelkopie', async function (t) {
    const p = await gekoppeldPaar();
    await p.laptop.blad.zetBudget(MAANDAG, 3500);
    await sync(p.laptop);
    const oud = await maakApparaat(p.google, 'tablet', { account: ANNE });
    await oud.blad.zetBudget(MAANDAG, 6000);
    await oud.verbinding.gebruikGoogle(await oud.verbind());
    t.gelijk([oud.week().budgetCent, oud.blad.stand.verschillen.length, rijen(p, 'Voorkeuren').length], [3500, 0, 1]);
    const kopie = (await oud.opslag.herstelkopieen())[0].inhoud;
    t.gelijk(samenvoegen.week(samenvoegen.leidAf(kopie.bewerkingen), MAANDAG).budgetCent, 6000);
  });

  test('T55d', 'Eerste upload van lokale gegevens naar een nieuw bestand vraagt eerst bevestiging', async function (t) {
    const p = await paar();
    await p.laptop.blad.zetBudget(MAANDAG, 3500);
    await p.laptop.verbind();
    const r = await p.laptop.verbinding.maak();
    t.gelijk([r.stap, r.google.budgetten], ['vergelijk', 0]);
    p.bestand = Array.from(p.google.bestanden.values())[0];
    t.gelijk(rijen(p, 'Voorkeuren').length, 0);
    await p.laptop.verbinding.voegSamen(r);
    t.gelijk([rijen(p, 'Voorkeuren').length, p.laptop.blad.wachtend], [1, 0]);
  });

  test('T55e', 'De naam =1+1 blijft letterlijke tekst', async function (t) {
    const p = await gekoppeldPaar();
    for (const n of ['=1+1', '+31', '@SOM(A1)', "'x", '007']) await p.laptop.blad.voegBoodschapToe(MAANDAG, n, null);
    await sync(p.laptop, p.telefoon);
    t.waar(!/formula|"formule"/i.test(JSON.stringify(p.bestand.bladen)));
    t.waar(!p.google.logboek.some(function (x) { return /formulaValue/.test(x.lichaam || ''); }));
    const kolom = schema.tab('Boodschappen').kolommen.indexOf('Product');
    t.gelijk(rijen(p, 'Boodschappen').map(function (r) { return r[kolom].waarde; }), ['=1+1', '+31', '@SOM(A1)', "'x", '007']);
    t.gelijk(p.telefoon.week().regels.length, 5);
  });

  // ---------- T56 ----------

  test('T56', 'Automatisch ophalen alleen als de app zichtbaar, online en bevoegd is', async function (t) {
    const p = await gekoppeldPaar();
    const tel = p.telefoon;
    const verzoeken = async function (ms) { const n = p.google.logboek.length; await p.klok.loop(ms, tel.rust); await tel.rust(); return p.google.logboek.length - n; };
    verberg(p.laptop);
    t.gelijk(await verzoeken(95000), 3, 'elke 30 seconden één klein verzoek');
    t.waar(/values:batchGet/.test(p.google.logboek.slice(-1)[0].url) && /ranges=Beheer%21B6&/.test(p.google.logboek.slice(-1)[0].url), 'alleen de markering');

    tel.zichtbaar = false; // zonder dat de browser het meldt
    t.gelijk(await verzoeken(300000), 0, 'verborgen, ook als de melding van de browser uitblijft');
    tel.zichtbaar = true;
    await sync(tel);
    verberg(tel);
    t.gelijk(await verzoeken(300000), 0, 'verborgen');
    tel.zichtbaar = true; tel.online = false;
    t.gelijk(await verzoeken(300000), 0, 'offline');

    p.laptop.zichtbaar = true;
    await p.laptop.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    await sync(p.laptop);
    verberg(p.laptop);
    tel.online = true;
    await tel.verbinding.planner.wek();
    t.gelijk(tel.week().regels.length, 1, 'gemiste wijziging komt binnen bij terugkeer');

    p.laptop.zichtbaar = true;
    await p.laptop.blad.pasAan(p.laptop.regel('Penne'), { afgevinkt: true });
    await sync(p.laptop);
    verberg(p.laptop);
    await sync(tel);
    t.waar(tel.regel('Penne').velden.afgevinkt, 'handmatig verversen werkt meteen');

    tel.token = null;
    t.gelijk(await verzoeken(300000), 0, 'zonder toegang');
  });

  test('T56b', 'Snelle tikken worden gebundeld en twee vensters versturen niet dubbel', async function (t) {
    const p = await gekoppeldPaar();
    const l = p.laptop;
    const voor = schrijfacties(p.google).length;
    for (const n of ['A', 'B', 'C']) await l.blad.voegBoodschapToe(MAANDAG, n, null);
    t.gelijk(schrijfacties(p.google).length, voor, 'eerst even bundelen');
    await l.loop(1100);
    t.gelijk(schrijfacties(p.google).length - voor, 1);

    const tweede = await maakApparaat(p.google, 'laptop', { account: ANNE, klok: p.klok, db: l.db });
    await tweede.verbind();
    await l.blad.voegBoodschapToe(MAANDAG, 'D', null);
    await Promise.all([l.verbinding.motor.synchroniseer(l.blad.wr), tweede.verbinding.motor.synchroniseer(l.blad.wr)]);
    t.gelijk([rijen(p, 'Boodschappen').length, (await l.opslag.leesWachtrij(l.blad.wr)).length], [4, 0]);
  });

  test('T56c', 'Een minuut lang snel achter elkaar wijzigen blijft onder de grens van Google', async function (t) {
    const p = await gekoppeldPaar();
    const l = p.laptop;
    verberg(p.telefoon);
    await l.loop(10000);
    const begin = p.google.logboek.length;
    await l.blad.voegBoodschapToe(MAANDAG, 'Nr 0', null);
    await l.loop(1100);
    t.waar(p.google.logboek.length > begin, 'de eerste wijziging gaat na ongeveer een seconde');
    for (let i = 1; i < 50; i++) { await l.blad.voegBoodschapToe(MAANDAG, 'Nr ' + i, null); await l.loop(1200); }
    const minuut = p.google.logboek.slice(begin);
    const lezen = minuut.filter(function (x) { return x.methode === 'GET'; }).length;
    // Google staat 60 leesverzoeken per minuut per gebruiker toe. Laptop en telefoon delen die.
    t.waar(lezen <= 30, 'hooguit 30 leesverzoeken per apparaat, het waren er ' + lezen);
    await l.loop(5000);
    t.gelijk([rijen(p, 'Boodschappen').length, (await l.opslag.leesWachtrij(l.blad.wr)).length], [50, 0], 'alles is verstuurd');
  });
})();
