/* O-tests: lokale opslag, wachtrij en kopieën */
(function () {
  'use strict';
  const { schema } = FE.kern;

  test('O01', 'Eigen gegevens blijven na sluiten en heropenen', async function (t) {
    let a = await maakApparaat(null, 'laptop');
    await a.blad.zetBudget(MAANDAG, 3500);
    await a.blad.voegBoodschapToe(MAANDAG, 'Penne', { aantal: 500, eenheid: 'g' });
    a = await a.heropen();
    t.gelijk(a.week().budgetCent, 3500);
    t.gelijk(a.regel('Penne').velden.hoeveelheid, { aantal: 500, eenheid: 'g' });
    t.gelijk(a.status(), 'Alleen op dit apparaat');
  });

  test('O02', 'Toevoegen, aanpassen, afvinken, terugzetten, verwijderen en herstellen', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await a.blad.voegBoodschapToe(MAANDAG, 'Pene', null);
    await a.blad.pasAan(a.regel('Pene'), { naam: 'Penne' });
    await a.blad.pasAan(a.regel('Penne'), { afgevinkt: true });
    t.waar(a.regel('Penne').velden.afgevinkt);
    await a.blad.pasAan(a.regel('Penne'), { afgevinkt: false });
    t.waar(!a.regel('Penne').velden.afgevinkt);
    const id = a.regel('Penne').recordId;
    await a.blad.verwijder(a.regel('Penne'));
    t.gelijk(a.week().regels.length, 0);
    await a.blad.zetTerug(id);
    t.gelijk(a.regel('Penne').recordId, id);
  });

  test('O03', 'Mislukt opslaan laat niets half achter', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await t.faalt(function () {
      return a.opslag.voerUit('lokaal', [
        { recordType: 'boodschap', recordId: 'boodschap:1', velden: { week: MAANDAG, naam: 'Goed', afgevinkt: false }, basis: [] },
        { recordType: 'boodschap', recordId: 'boodschap:2', velden: { week: MAANDAG, naam: '', afgevinkt: false }, basis: [] }]);
    });
    t.gelijk((await a.opslag.leesBewerkingen('lokaal')).length, 0);
  });

  async function googleRuimte(a) {
    await a.opslag.bewaarWerkruimte('g:1:s', { accountId: '1', gekoppeld: true });
    await a.blad.kies('g:1:s');
  }

  test('O04', 'Wijziging en wachtrij gaan samen. Snelle aanpassingen worden één', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await googleRuimte(a);
    await a.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    const rij = await a.opslag.leesWachtrij('g:1:s');
    await a.opslag.markeerPoging('g:1:s', [rij[0].transactieId]); // de eerste is al onderweg
    for (const n of [1, 2, 3]) await a.blad.pasAan(a.regel('Penne'), { hoeveelheid: { aantal: n, eenheid: 'pak' } });
    t.gelijk((await a.opslag.leesWachtrij('g:1:s')).length, 2, 'drie aanpassingen worden één');
    t.gelijk(a.regel('Penne').velden.hoeveelheid.aantal, 3);
    await a.blad.pasAan(a.regel('Penne'), { afgevinkt: true });
    t.gelijk((await a.opslag.leesWachtrij('g:1:s')).length, 3);
    await a.blad.pasAan(a.regel('Penne'), { afgevinkt: false });
    t.gelijk((await a.opslag.leesWachtrij('g:1:s')).length, 2, 'aan en weer uit vóór verzending is niets');
    t.gelijk(a.blad.stand.verschillen.length, 0);
  });

  test('O05', 'Reservekopie: twee keer terugzetten verdubbelt niets, en er staat geen account in', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await googleRuimte(a);
    await a.opslag.bewaarWerkruimte('g:1:s', { email: 'iemand@voorbeeld.nl', bestandId: 'geheim-bestand' });
    await a.blad.zetBudget(MAANDAG, 3500);
    await a.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    const tekst = JSON.stringify(await a.opslag.exporteer('g:1:s'));
    t.waar(!/iemand@|geheim-bestand|TOKEN/i.test(tekst));
    await a.blad.zetBudget(MAANDAG, 4000); // na de kopie: niet samenvoegen met wat in de kopie staat
    const b = await maakApparaat(null, 'telefoon');
    const kopie = b.opslag.leesKopie(tekst);
    t.gelijk(await b.opslag.voegKopieToe('lokaal', kopie), 2);
    t.gelijk(await b.opslag.voegKopieToe('lokaal', kopie), 0);
    await b.blad.vernieuw();
    t.gelijk([b.week().budgetCent, b.week().regels.length], [3500, 1]);
    t.gelijk(await a.opslag.voegKopieToe('g:1:s', kopie), 0);
    await a.blad.vernieuw();
    t.gelijk([a.week().budgetCent, a.blad.stand.verschillen.length], [4000, 0], 'oude kopie maakt geen schijnverschil');
    await t.faalt(async function () { b.opslag.leesKopie('{"formaat":"iets anders"}'); });
  });

  test('O06', 'Verzendslot werkt ook zonder Web Locks', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    for (const locks of [undefined, null]) {
      const slot1 = FE.sync.maakSlot(a.opslag, locks);
      const slot2 = FE.sync.maakSlot(a.opslag, locks);
      let vrij;
      const eerste = slot1('x', function () { return new Promise(function (ok) { vrij = function () { ok('klaar'); }; }); });
      while (!vrij) await new Promise(function (ok) { setTimeout(ok, 1); });
      t.gelijk(await slot2('x', function () { return 'dubbel'; }), FE.sync.BEZET);
      vrij();
      t.gelijk(await eerste, 'klaar');
      t.gelijk(await slot2('x', function () { return 'nu wel'; }), 'nu wel');
    }
  });

  test('O07', 'Wijzigen op basis van wat je zag: een tussentijdse wijziging gaat niet stil verloren', async function (t) {
    const a = await maakApparaat(null, 'laptop');
    await a.blad.voegBoodschapToe(MAANDAG, 'Penne', { aantal: 1, eenheid: 'pak' });
    const gezien = a.regel('Penne'); // het wijzigvenster staat open
    await a.blad.pasAan(a.regel('Penne'), { hoeveelheid: { aantal: 2, eenheid: 'pak' } });
    await a.blad.pasAan(gezien, { hoeveelheid: { aantal: 5, eenheid: 'pak' } });
    t.gelijk(a.blad.stand.verschillen.length, 1);
  });

  test('O09', 'Sluit iOS de database op de achtergrond, dan opent de app haar vanzelf opnieuw', async function (t) {
    const a = await maakApparaat(null, 'telefoon');
    await a.blad.voegBoodschapToe(MAANDAG, 'Penne', null);
    a.opslag.sluit();
    await a.blad.voegBoodschapToe(MAANDAG, 'Melk', null);
    t.gelijk(a.week().regels.length, 2);
  });

  test('O08', 'Het schema heeft zeven tabbladen met unieke kolomnamen', function (t) {
    t.gelijk([schema.BEHEER.naam].concat(schema.TABS.map(function (x) { return x.naam; })),
      ['Beheer', 'Voorraad', 'Weekmenu', 'Boodschappen', 'Recepten', 'Voorkeuren', 'Historie']);
    schema.TABS.forEach(function (x) { t.gelijk(new Set(x.kolommen).size, x.kolommen.length, x.naam); });
  });
})();
