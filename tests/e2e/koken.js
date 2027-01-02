/*
  Schermtest voor de bouwer: koken, eigen recepten, beoordelen en synchroniseren (fase 6).
  Start: node tests/e2e/koken.js stand   en tegelijk   ... recepten   ... smaak   ... samen   en   ... week
  Chromium op laptopformaat en met telefoon-emulatie. Geen Safari en geen echte iPhone. Google is nagebouwd.
*/
'use strict';
const { begin, stap, eis } = require('./opzet.js');
const DEEL = process.argv[2] || 'stand';
const recht = function (s) { return s.replace(/\u00a0/g, ' ').trim(); };
const KLOK = '2027-01-04T17:00:00+01:00'; // maandag om vijf uur

(async function () {
  const { google, apparaat: maakApparaat, iphone, klaar } = await begin();
  const apparaat = async function (naam, o) { const a = await maakApparaat(naam, o); await a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag && FE.app.blad() && FE.app.voorstel && !FE.app.voorstel.bezig; }); return a; };
  const gelijk = function (a, b, waar) { eis(JSON.stringify(a) === JSON.stringify(b), waar + ': verwacht ' + JSON.stringify(b) + ', zag ' + JSON.stringify(a)); };
  const LAPTOP = { viewport: { width: 1366, height: 768 }, klok: KLOK };
  const TEL = Object.assign({}, iphone, { klok: KLOK, echtBegin: true, dicht: true });

  function breid(a) {
    a.op = function (focus) { return a.p.locator('[data-focus="' + focus + '"]:visible').first(); };
    a.klik = function (focus) { return a.op(focus).click(); };
    a.tekst = async function (plek) { return recht((await a.p.locator(plek).allInnerTexts()).join('\n')).replace(/[ \t]*\n+[ \t]*/g, '\n'); };
    a.stap = function () { return a.tekst('#kook-stap'); };
    a.hoofd = function () { return a.klik('hoofd'); };
    a.tijden = async function () { return (await a.p.locator('.kook-timers li').evaluateAll(function (l) { return l.map(function (x) { return [x.querySelector('.timernaam span').textContent, x.querySelector('strong').textContent]; }); })); };
    a.later = async function (s) { await a.p.clock.fastForward(s * 1000); await a.p.waitForTimeout(40); };
    a.stand = function (f, arg) { return a.p.evaluate(f, arg); };
    a.bewaard = function () { return a.stand(function () { const b = FE.app.blad(); return JSON.stringify([b.wachtend, Array.from(b.stand.records.values()).map(function (r) { return [r.recordId, r.verwijderd, r.velden]; })]); }); };
    a.toast = function (t) { return a.p.locator('#toast').getByText(t).waitFor(); };
    a.rustig = function () { return a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag && FE.app.voorstel && !FE.app.voorstel.bezig; }); };
    a.koppel = async function () {
      await a.knop('Koppel Google Sheets').click();
      await a.knop('Koppel Google Sheets').last().click();
    };
    return a;
  }
  const MENU = { prijzen: true, menu: { 'ma-diner': 'penne-tomaat', 'di-diner': 'ovenschotel-feta' }, voorraad: [{ naam: 'Penne', hoeveelheid: { aantal: 500, eenheid: 'g' } }, { naam: 'Passata', hoeveelheid: { aantal: 500, eenheid: 'g' } }], budget: 3000 };
  const gekookt = function (a) { return a.stand(function () { return Array.from(FE.app.blad().stand.records.values()).filter(function (r) { return r.recordType === 'bereiding' && !r.verwijderd; }).map(function (r) { return [r.velden.naam, r.velden.porties, r.velden.receptId, r.velden.receptversie]; }); }); };

  // ====================================================================================================
  if (DEEL === 'stand') {
    await stap('K01 T38 Telefoon: twee timers, één op pauze, vijf minuten achter, en herladen terwijl Google uitvalt', async function () {
      const a = breid(await apparaat('tel-koken', TEL));
      await a.p.getByRole('button', { name: 'Mijn eigen week' }).click();
      await a.zaai(MENU);
      await a.rustig();
      const voor = await a.bewaard();
      await a.p.evaluate(function () { FE.app.kiesScherm('vandaag'); });
      await a.klik('zo-koken');
      eis(/Aan tafel rond 17:2\d/.test(await a.tekst('[data-haalbaar]')), 'eettijd vooraf: ' + await a.tekst('[data-haalbaar]'));
      await a.klik('begin');
      gelijk([await a.stap(), await a.tekst('.kook-teller'), await a.tekst('.kook-voet [data-focus="hoofd"]')], ['Water opzetten', 'Stap 1 van 7', 'Start timer: 6 minuten'], 'eerste stap');
      await a.hoofd();
      gelijk(await a.stap(), 'Ui en knoflook snijden', 'je hoeft er niet bij te blijven, dus door met de volgende stap');
      eis(/50 g uien/.test(await a.tekst('.kook-tekst')), 'hoeveelheid in de stap: ' + await a.tekst('.kook-tekst'));
      await a.p.getByText('Zelf een timer zetten').click();
      await a.op('eigen-naam').fill('Brood in de oven');
      await a.op('eigen-min').fill('9');
      await a.klik('eigen-start');
      gelijk(await a.tijden(), [['Water koken', '6:00'], ['Brood in de oven', '9:00']], 'twee timers');
      await a.later(60);
      await a.p.getByRole('button', { name: 'Pauzeer Water koken' }).click();
      await a.later(120);
      gelijk((await a.tijden()).sort(), [['Brood in de oven', '6:00'], ['Water koken', '5:00']], 'een op pauze');
      const wasTafel = await a.tekst('.kook-tafel');
      await a.klik('achter');
      eis(/in plaats van/.test(await a.tekst('.kook-melding')) && /timers lopen gewoon door/.test(await a.tekst('.kook-melding')), 'uitleg: ' + await a.tekst('.kook-melding'));
      eis(await a.tekst('.kook-tafel') !== wasTafel, 'serveertijd schuift op');
      gelijk((await a.tijden()).sort(), [['Brood in de oven', '6:00'], ['Water koken', '5:00']], 'timers na de vertraging');
      const nummer = await a.tekst('.kook-teller');
      const sessie = await a.stand(function () { return JSON.stringify(FE.app.kook.sessie()); });
      a.google = 'geblokkeerd';
      await a.c.route(/googleapis|accounts\.google/, function (r) { r.abort(); });
      await a.p.reload();
      await a.p.locator('dialog.kook').waitFor();
      gelijk([await a.stand(function () { return JSON.stringify(FE.app.kook.sessie()); }) === sessie, await a.tekst('.kook-teller')], [true, nummer], 'na herladen dezelfde sessie en stap');
      gelijk((await a.tijden())[0], ['Water koken', '5:00'], 'pauze blijft pauze');
      await a.p.getByRole('button', { name: 'Hervat Water koken' }).click();
      // Telefoon op slot: de tijd loopt door. Wat intussen klaar is, zie je meteen.
      await a.later(5 * 60 + 30);
      const t = await a.tijden();
      gelijk(t.find(function (x) { return x[0] === 'Water koken'; })[1], 'klaar', 'verstreken timer');
      await a.klik('gezien-t1');
      gelijk(await a.bewaard(), voor, 'je gegevens zijn niet veranderd door te koken');
      gelijk(await a.stand(function () { return [document.querySelector('dialog.kook').scrollWidth <= innerWidth, Array.from(document.querySelectorAll('.kook-voet button, .timerknoppen button')).every(function (b) { return b.getBoundingClientRect().height >= 44; })]; }), [true, true], 'past in de breedte, grote knoppen');
      await a.foto('koken');
    });

    await stap('K02 Gekookt boekt precies één keer. Kijken, doorlopen en weggaan veranderen niets', async function () {
      const a = breid(await apparaat('lap-koken', LAPTOP));
      await a.eigenWeek('Weekmenu');
      await a.zaai(MENU);
      await a.rustig();
      const voor = await a.bewaard();
      await a.p.evaluate(function () { FE.app.zetWeergave('dag'); });
      await a.klik('koken-ma-diner');
      await a.klik('porties-plus');
      await a.klik('begin');
      for (let i = 0; i < 12; i++) await a.p.keyboard.press('ArrowRight');
      gelijk(await a.stap(), 'Ben je klaar?', 'de pijltjes lopen tot het einde');
      gelijk(await a.stand(function () { return FE.app.kook.sessie().taken.some(function (t) { return t.af || t.gestart; }); }), false, 'kijken vinkt niets af');
      await a.p.keyboard.press('ArrowLeft');
      await a.klik('verlaat');
      eis(/Je kookt penne/.test(await a.tekst('#balk')), 'weg terug in de balk: ' + await a.tekst('#balk'));
      gelijk(await a.bewaard(), voor, 'weggaan boekt niets');
      await a.klik('balk-koken');
      await a.p.keyboard.press('ArrowRight');
      await a.hoofd();
      await a.p.getByRole('heading', { name: 'Penne met tomatensaus' }).first().waitFor();
      gelijk(await a.p.getByRole('textbox', { name: 'Porties gekookt' }).inputValue(), '2', 'porties uit de kookstand');
      await a.klik('gekookt');
      await a.p.getByText('Eet smakelijk').first().waitFor();
      gelijk(await gekookt(a), [['Penne met tomatensaus', 2, 'recept:penne-tomaat', 1]], 'één bereiding');
      gelijk(await a.p.locator('.kook-voet .knop').allInnerTexts(), ['Sluit'], 'niet nog een keer te boeken');
      await a.p.reload();
      await a.p.locator('dialog.kook').waitFor();
      gelijk([await a.stap(), (await gekookt(a)).length], ['Eet smakelijk', 1], 'ook na herladen');
      await a.klik('hoofd');
      await a.p.locator('dialog.kook').waitFor({ state: 'detached' });
      gelijk(await a.p.locator('[data-focus="koken-ma-diner"]').count(), 0, 'geen knop meer bij wat al gekookt is');
    });

    await stap('K03 Laptop: pijltjes, spatiebalk voor de gekozen timer, niet in een invoerveld. Terug van een vergissing', async function () {
      const a = breid(await apparaat('lap-toets', LAPTOP));
      await a.p.evaluate(function () { FE.app.zetWeergave('dag'); });
      await a.klik('dag-do');
      await a.p.evaluate(function () { FE.app.kook.begin({ recept: { id: 'recept:tosti-tomaat', versie: 1, variant: null }, porties: 1 }); });
      await a.klik('begin');
      await a.klik('hoofd'); await a.klik('hoofd');
      gelijk([await a.stap(), await a.tekst('.kook-voet [data-focus="hoofd"]')], ['Eerste kant bakken', 'Start timer: 3 minuten'], 'timerstap');
      await a.hoofd();
      await a.p.keyboard.press(' ');
      gelijk(await a.stand(function () { return FE.app.kook.sessie().timers[0].staat; }), 'pauze', 'spatie pauzeert');
      await a.p.keyboard.press(' ');
      gelijk(await a.stand(function () { return FE.app.kook.sessie().timers[0].staat; }), 'loopt', 'spatie hervat');
      await a.op('eigen-naam').click();
      await a.p.keyboard.type('Twee woorden');
      gelijk([await a.op('eigen-naam').inputValue(), await a.stand(function () { return FE.app.kook.sessie().timers[0].staat; }), await a.stap()], ['Twee woorden', 'loopt', 'Eerste kant bakken'], 'typen blijft typen');
      await a.op('eigen-min').fill('nee'); await a.klik('eigen-start');
      eis(/hoeveel minuten/.test(await a.tekst('.kook-melding')), 'melding bij onzin');
      await a.later(185);
      gelijk((await a.tijden())[0][1], 'klaar', 'afgegaan');
      await a.p.getByRole('button', { name: 'Eerste kant: een minuut langer' }).click();
      gelijk((await a.tijden())[0][1], '1:00', 'zelf langer bakken');
      await a.hoofd();
      gelijk(await a.stap(), 'Andere kant bakken', 'door');
      await a.p.keyboard.press('ArrowLeft');
      await a.klik('bij');
      gelijk(await a.stand(function () { return FE.app.kook.sessie().taken[2].af; }), null, 'toch niet klaar');
      await a.foto('koken-laptop');
    });

    await stap('K04 Aan tafel om: een haalbare tijd rekent terug, een onhaalbare geeft de eerste die wel kan', async function () {
      const a = breid(await apparaat('tel-tafel', TEL));
      await a.p.evaluate(function () { FE.app.kook.begin({ recept: { id: 'recept:ovenschotel-feta', versie: 1, variant: null }, porties: 2 }); });
      await a.klik('wanneer-om');
      await a.op('tafeltijd').fill('19:00'); await a.op('tafeltijd').dispatchEvent('change');
      await a.p.locator('[data-haalbaar="ja"]').waitFor();
      const begint = /Begin om (\d\d:\d\d)/.exec(await a.tekst('[data-haalbaar]'))[1];
      await a.op('tafeltijd').fill('17:15'); await a.op('tafeltijd').dispatchEvent('change');
      await a.p.locator('[data-haalbaar="nee"]').waitFor();
      eis(/17:15 lukt niet meer. De eerste tijd die wel kan, is 17:\d\d/.test(await a.tekst('[data-haalbaar]')) && await a.op('begin').isDisabled(), 'eerlijk over wat niet kan');
      await a.op('tafeltijd').fill('19:00'); await a.op('tafeltijd').dispatchEvent('change');
      await a.klik('begin');
      eis((await a.tekst('.kook-tafel')).indexOf('Begin om ' + begint) === 0, 'begintijd in beeld: ' + await a.tekst('.kook-tafel'));
      // Alvast iets doen maakt de zelfgekozen eettijd niet eerder.
      await a.hoofd();
      eis(/19:0\d/.test(await a.tekst('.kook-tafel')), 'eettijd blijft staan: ' + await a.tekst('.kook-tafel'));
      // Nog een gerecht beginnen: eerst kiezen wat er met dit gebeurt.
      await a.klik('verlaat');
      await a.p.evaluate(function () { FE.app.kook.begin({ recept: { id: 'recept:broodje-kaas', versie: 1, variant: null }, porties: 1 }); });
      await a.p.getByText('Je bent al aan het koken').waitFor();
      await a.klik('verder');
      gelijk(await a.tekst('#kook-naam'), 'Ovenschotel met aardappel en feta', 'verder met het eerste');
    });

    await stap('K05 Een gerecht zonder tijden per stap: de volgorde blijft staan, de tijd uit de tekst is een timer', async function () {
      const a = breid(await apparaat('tel-volgorde', TEL));
      await a.p.getByRole('button', { name: 'Mijn eigen week' }).click();
      await a.zaai({ prijzen: true, eters: 2, menu: { 'ma-diner': 'penne-tomaat' } });
      await a.rustig();
      const id = await a.stand(function () {
        const G = FE.gegevens.gerechten;
        const s = G.SJABLONEN.find(function (x) { return (x.soort || 'diner') === 'diner'; });
        const r = G.vul(s, G.vullingen(s)[0]);
        FE.app.kook.begin({ recept: { id: r.id, versie: r.versie, variant: null }, porties: 2 });
        return r.id;
      });
      eis(/^gerecht:/.test(id), 'samengesteld gerecht');
      await a.klik('begin');
      const s = await a.stand(function () { const x = FE.app.kook.sessie(); return [x.bron, x.taken.length, x.taken.findIndex(function (t) { return t.timers.length; })]; });
      eis(s[0] === 'volgorde' && s[1] > 1 && s[2] !== -1, 'volgorde met een timer: ' + s);
      for (let i = 0; i < s[2]; i++) await a.hoofd();
      eis(/^Start timer/.test(await a.tekst('.kook-voet [data-focus="hoofd"]')), 'timer uit de tekst');
      gelijk(await a.tekst('.kook-teller'), 'Stap ' + (s[2] + 1) + ' van ' + s[1], 'op volgorde');
    });
  }
  await klaar();
})();
