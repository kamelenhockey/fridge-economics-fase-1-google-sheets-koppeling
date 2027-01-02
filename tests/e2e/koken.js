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
    a.vul = async function (focus, t) { await a.op(focus).fill(t); await a.op(focus).press('Tab'); await a.p.waitForTimeout(40); };
    a.stap = function () { return a.tekst('#kook-stap'); };
    a.dlg = function (n) { return a.p.locator('dialog[open]').last().getByRole('button', { name: n, exact: true }); };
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

  // ====================================================================================================
  if (DEEL === 'recepten') {
    const T34 = ['Romige pasta met courgette', 'Voor 2 personen', 'Bereidingstijd: 20 minuten', '', 'Ingrediënten', '½ courgette', '0,25 l melk', '150 g penne', 'een scheutje olie', '', 'Bereiding',
      '1. Kook de penne in 10 minuten gaar.', '2. Snijd ½ courgette in blokjes en bak ze 5 minuten in de olie.', '3. Voeg 250 ml melk toe en laat zachtjes pruttelen.'].join('\n');
    const boek = function (a) { return a.p.evaluate(function () { FE.schermen.receptenboek.open(FE.app); }); };
    const eigen = function (a) { return a.stand(function () { return Array.from(FE.app.blad().stand.records.values()).filter(function (r) { return r.recordType === 'eigenrecept'; }).map(function (r) { return [r.recordId, r.velden.versies.map(function (v) { return v.versie; }), !!r.velden.gearchiveerd, r.verwijderd]; }); }); };

    await stap('R01 T34 Telefoon: recept plakken, het scheutje bevestigen, voor vier plannen, kopen wat ontbreekt en koken', async function () {
      const a = breid(await apparaat('tel-recept', Object.assign({}, TEL, { dicht: false })));
      await a.p.getByRole('button', { name: 'Mijn eigen week' }).click();
      await a.zaai({ artikelen: [['jumbo', 'Penne', 500, 'g', 90], ['jumbo', 'Halfvolle melk', 1000, 'ml', 120], ['jumbo', 'Olijfolie', 500, 'ml', 500]], eters: 4, menu: { 'wo-diner': 'penne-tomaat' }, voorraad: [{ naam: 'Penne', hoeveelheid: { aantal: 200, eenheid: 'g' } }], budget: 3000 });
      await a.rustig();
      const voor = await a.bewaard();
      await boek(a);
      await a.klik('nieuw-recept');
      await a.op('plak').fill('https://www.voorbeeld.nl/recept');
      await a.klik('lees');
      eis(/Een link alleen kunnen we niet lezen/.test(await a.tekst('.recept-maken')), 'uitleg bij alleen een link');
      await a.op('plak').fill(T34);
      await a.klik('lees');
      gelijk(await a.p.locator('.recept-bron pre').innerText(), T34, 'je eigen tekst blijft in beeld');
      gelijk(await a.p.locator('.recept-regels li > p strong').allInnerTexts().then(function (l) { return l.map(recht); }), ['½ courgette', '250 ml halfvolle melk', '150 g penne'], 'gevonden');
      gelijk([await a.op('porties-getal').inputValue(), await a.p.locator('[data-mist]').getAttribute('data-mist')], ['2', '1'], 'porties en één vraag');
      eis(!(await a.op('bewaar').count()), 'nog niet op te slaan');
      await a.foto('recept-nakijken');
      // Halverwege stoppen: het concept staat er nog, alleen hier. Je gegevens zijn niet veranderd.
      await a.klik('concept');
      gelijk(await a.bewaard(), voor, 'een concept hoort niet bij je gegevens');
      await a.p.reload(); await a.rustig();
      await boek(a);
      await a.p.locator('[data-concept]').click();
      await a.klik('tik-3-10');
      await a.klik('bewaar');
      await a.p.getByRole('heading', { name: 'Romige pasta met courgette' }).waitFor();
      gelijk(await a.p.locator('dialog .ingredienten li').allInnerTexts().then(function (l) { return l.map(function (x) { return recht(x).replace(/\s+/g, ' '); }); }), ['Courgette 1 stuk', 'Halfvolle melk 500 ml', 'Penne 300 g', 'Olijfolie 20 ml'], 'voor vier personen');
      eis(/Prijs nog onbekend van courgette/.test(await a.tekst('dialog .kader')), 'de prijs van courgette is onbekend');
      gelijk(await a.p.locator('[data-concept]').count(), 0, 'concept opgeruimd');
      await a.klik('plan');
      await a.klik('plek-ma-diner');
      await a.p.locator('dialog').getByText('Snijd 1 courgette in blokjes').waitFor();
      const bon = await a.stand(function () { const b = FE.app.voorstel.basis(); return { plan: b.plan.momenten['ma-diner'].recept, heel: b.cijfers.volledig, regels: FE.gegevens.weekmenu.bon(b.stand, b.week) }; });
      gelijk([bon.plan.versie, bon.heel, bon.regels.ontbreekt.length >= 1, bon.regels.cent], [1, false, true, null].map(function (x, i) { return i === 3 ? bon.regels.cent : x; }), 'bon niet volledig');
      eis(bon.regels.ontbreekt.indexOf('ingredient:courgette') !== -1, 'courgette ontbreekt: ' + bon.regels.ontbreekt);
      // Koken voor vier, recht uit het recept.
      await a.p.keyboard.press('Escape');
      await a.p.evaluate(function () { FE.app.kiesScherm('vandaag'); });
      await a.klik('zo-koken');
      await a.klik('begin');
      gelijk([await a.stap(), await a.tekst('.kook-erbij')], ['Kook de penne', 'In totaal: 300 g penne.'], 'hoeveelheid bij de stap');
      eis(/^Start timer: 10 min/.test(await a.tekst('.kook-voet [data-focus="hoofd"]')), 'timer uit jouw tekst');
      await a.klik('verder').catch(function () {});
      await a.p.keyboard.press('ArrowRight');
      eis(/Snijd 1 courgette in blokjes/.test(await a.tekst('.kook-tekst')), 'courgette voor vier: ' + await a.tekst('.kook-tekst'));
      gelijk(await a.stand(function () { return document.querySelector('dialog.kook').scrollWidth <= innerWidth; }), true, 'past');
    });

    await stap('R02 Wijzigen maakt een nieuwe versie. Jij kiest of wat al gepland staat mee verandert. Wat gekookt is blijft', async function () {
      const a = breid(await apparaat('lap-recept', LAPTOP));
      await a.eigenWeek('Weekmenu');
      await a.zaai({ prijzen: true, eters: 2, menu: { 'di-diner': 'ovenschotel-feta' }, budget: 4000 });
      await a.rustig();
      await boek(a);
      await a.op('zoek').fill('penne met tomaten');
      await a.p.locator('[data-recept="recept:penne-tomaat"]').click();
      await a.klik('dupliceer');
      eis(/Gemaakt van Penne met tomatensaus/.test(await a.tekst('.recept-maken')), 'afkomst');
      await a.op('naam').fill('Mijn penne');
      await a.klik('bewaar');
      await a.p.getByRole('heading', { name: 'Mijn penne' }).waitFor();
      for (const d of ['ma-diner', 'do-diner']) { await a.klik('plan'); await a.klik('plek-' + d); await a.op('plan').waitFor(); }
      const id = (await eigen(a))[0][0];
      await a.stand(async function () { const b = FE.app.blad(); const A = FE.gegevens.administratie; const v = A.kookvoorstel(b.stand, FE.app.maandag, 'ma-diner', FE.app.vandaag()); await b.voerUit(A.kook(b.stand, v, { regels: [], tekort: [], porties: v.porties, eters: v.eters }, FE.app.vandaag())); });
      await a.klik('wijzig');
      await a.klik('wijzig-1'); await a.vul('aantal-1', '333');
      await a.klik('bewaar');
      eis(/staat nog/.test(await a.tekst('.recept-maken')), 'vraag over wat gepland staat');
      await a.klik('toekomst-nee');
      await a.p.getByText('versie 2').waitFor();
      const versies = function () { return a.stand(function (x) { const b = FE.app.voorstel.basis(); return ['ma-diner', 'do-diner'].map(function (m) { const r = b.plan.momenten[m].recept; return r.id === x ? r.versie : 0; }); }, id); };
      gelijk(await versies(), [1, 1], 'gepland blijft versie 1');
      await a.klik('wijzig'); await a.klik('wijzig-1'); await a.vul('aantal-1', '222');
      await a.klik('bewaar'); await a.klik('toekomst-ja');
      await a.p.getByText('versie 3').waitFor();
      gelijk(await versies(), [1, 3], 'donderdag wel de nieuwe, wat gekookt is blijft versie 1');
      gelijk((await gekookt(a)).map(function (x) { return [x[0], x[3]]; }), [['Mijn penne', 1]], 'historie');
      gelijk((await eigen(a))[0].slice(1), [[1, 2, 3], false, false], 'alle versies bewaard');
      // Verwijderen terwijl een week ernaar verwijst: archief.
      await a.klik('verwijder'); await a.klik('verwijder-ja');
      await a.op('zoek').fill('');
      await a.klik('wie-eigen');
      gelijk(await a.p.locator('dialog [data-recept="' + id + '"]').count(), 0, 'niet meer bij je recepten');
      await a.klik('wie-archief');
      await a.p.locator('dialog [data-recept="' + id + '"]').click();
      await a.klik('zet-terug');
      await a.op('wijzig').waitFor();
      gelijk((await eigen(a))[0][2], false, 'terug');
      gelijk(await a.stand(function () { return FE.gegevens.recepten.RECEPTEN.find(function (r) { return r.id === 'recept:penne-tomaat'; }).versie; }), 1, 'ingebouwd gerecht onveranderd');
      await a.foto('recept-laptop');
    });

    await stap('R03 Zelf typen met een nieuw product en een eigen prijs. Zoeken, filteren, favorieten en verwijderen', async function () {
      const a = breid(await apparaat('lap-typen', LAPTOP));
      await a.eigenWeek('Weekmenu');
      await a.zaai({ prijzen: true, eters: 1, menu: { 'di-diner': 'ovenschotel-feta' }, budget: 4000 });
      await a.rustig();
      await boek(a);
      await a.klik('nieuw-recept'); await a.klik('typen');
      await a.vul('naam', 'Rijst met saffraan');
      await a.vul('naam-0', 'rijst');
      gelijk(await a.op('naam-0').inputValue(), 'Rijst', 'herkend');
      await a.vul('aantal-0', '75');
      await a.klik('regel-erbij');
      await a.vul('naam-1', 'Saffraan');
      await a.klik('nieuw-1');
      await a.klik('dier-niets-1');
      await a.vul('inhoud-1', '1');
      await a.vul('prijs-1', '4,99');
      await a.vul('aantal-1', '0,5');
      await a.vul('stap-0', 'Kook de rijst met de saffraan.');
      await a.vul('bezig-0', '2');
      await a.vul('wacht-0', '12');
      await a.vul('notities', 'Van oma');
      await a.vul('link', 'javascript:alert(1)');
      await a.klik('bewaar');
      await a.p.getByRole('heading', { name: 'Rijst met saffraan' }).waitFor();
      const t = await a.tekst('dialog');
      eis(/2 minuten werk, klaar na 14 minuten/.test(t) && /Van oma/.test(t) && !/Prijs nog onbekend/.test(t), 'tijd, notitie en prijs: ' + t.slice(0, 300));
      gelijk(await a.p.locator('dialog a[href^="javascript"]').count(), 0, 'een rare link wordt geen link');
      await a.klik('favoriet');
      await a.p.locator('[data-focus="favoriet"][aria-pressed="true"]').waitFor();
      await a.klik('terug'); await a.klik('wie-favoriet');
      gelijk(await a.p.locator('dialog [data-recepten]').getAttribute('data-recepten'), '1', 'één favoriet');
      await a.klik('wie-alle'); await a.klik('f-werk-10');
      const klein = Number(await a.p.locator('dialog [data-recepten]').getAttribute('data-recepten'));
      await a.klik('f-wis');
      eis(Number(await a.p.locator('dialog [data-recepten]').getAttribute('data-recepten')) > klein && klein >= 1, 'filter werkt: ' + klein);
      await a.klik('wie-eigen');
      await a.p.locator('dialog [data-recept^="eigenrecept:"]').click();
      await a.klik('verwijder');
      eis(/verdwijnt van al je gekoppelde apparaten/.test(await a.tekst('dialog')), 'nergens gebruikt: echt weg');
      await a.klik('verwijder-ja');
      await a.toast('Rijst met saffraan is verwijderd');
      gelijk((await eigen(a))[0][3], true, 'verwijderd');
      await a.foto('recepten-lijst');
    });
  }

  // ====================================================================================================
  if (DEEL === 'smaak') {
    const oordelen = function (a) { return a.stand(function () { return FE.gegevens.oordelen.lijst(FE.app.blad().stand).map(function (x) { return [x.naam, x.oordeel, x.redenen]; }); }); };
    /** Kookt een gerecht echt, met een bevestigde bereiding in de historie. */
    const eet = function (a, id, n) {
      return a.stand(async function (x) {
        const A = FE.gegevens.administratie; const b = FE.app.blad(); const r = FE.gegevens.recepten.RECEPTEN.find(function (y) { return y.id === 'recept:' + x[0]; });
        const v = A.kookvoorstel(b.stand, FE.app.maandag, 'los-proef' + x[1], FE.app.vandaag(), { recept: { id: r.id, versie: 1, variant: null, naam: r.naam }, porties: 2 });
        await b.voerUit(A.kook(b.stand, v, { regels: [], tekort: [], porties: 2, eters: 2 }, FE.app.vandaag())); FE.app.toon(); return v.id;
      }, [id, n]);
    };

    await stap('L01 Telefoon: na Gekookt vraagt Vandaag hoe het was. Overslaan, beoordelen, verbeteren, blokkeren en weer toestaan', async function () {
      const a = breid(await apparaat('tel-oordeel', TEL));
      await a.p.getByRole('button', { name: 'Mijn eigen week' }).click();
      await a.zaai({ prijzen: true, eters: 2, menu: { 'wo-diner': 'nasi-groente' }, budget: 4000 });
      await a.rustig();
      await a.p.evaluate(function () { FE.app.kiesScherm('vandaag'); });
      gelijk(await a.p.locator('.zo-vond').isVisible(), false, 'nog niets gegeten, geen vraag');
      await eet(a, 'penne-tomaat', 1);
      await a.p.locator('.zo-vond').waitFor();
      await a.klik('oordeel-over');
      await a.p.locator('.zo-vond').waitFor({ state: 'hidden' });
      await a.p.reload(); await a.rustig();
      await a.p.evaluate(function () { FE.app.kiesScherm('vandaag'); });
      gelijk(await a.p.locator('.zo-vond').isVisible(), false, 'overslaan blijft overslaan');
      const id = await eet(a, 'penne-tomaat', 2);
      await a.p.locator('.zo-vond').scrollIntoViewIfNeeded();
      gelijk(await a.p.locator('.zo-vond .oordeelrij button').allInnerTexts(), ['Heerlijk, vaker maken', 'Lekker', 'Prima', 'Liever niet meer', 'Nooit meer voorstellen'], 'vijf antwoorden');
      await a.foto('hoe-was-het');
      await a.klik('vond-liever'); await a.klik('reden-afwas');
      await a.p.getByText('Dit zegt niets over je smaak').waitFor();
      gelijk(await oordelen(a), [['Penne met tomatensaus', 'liever', ['afwas']]], 'bewaard');
      // Nooit meer vraagt eerst of het klopt.
      await a.klik('vond-nooit');
      gelijk((await oordelen(a))[0][1], 'liever', 'nog niets veranderd');
      await a.klik('nooit-nee');
      await a.klik('vond-nooit'); await a.klik('nooit-ja');
      await a.toast('komt niet meer in je voorstellen');
      const geblokkeerd = function () { return a.stand(function () { const v = FE.app.voorstel.basis().ctx.profiel.voorkeur; return [v.recept['recept:penne-tomaat'] || null, Object.keys(v.ingredient).length]; }); };
      gelijk(await geblokkeerd(), ['nooit', 0], 'het gerecht wel, geen enkel ingrediënt');
      await a.klik('naar-geleerd');
      await a.klik('mag-recept:penne-tomaat');
      await a.toast('mag weer in je voorstellen');
      gelijk((await geblokkeerd())[0], null, 'weer toegestaan');
      await a.p.keyboard.press('Escape');
      await a.klik('oordeel-weg');
      await a.toast('Je beoordeling is weg');
      gelijk(await oordelen(a), [], 'verwijderd');
      await a.p.getByRole('button', { name: 'Zet terug' }).click();
      await a.p.waitForTimeout(150);
      gelijk((await oordelen(a)).length, 1, 'ongedaan gemaakt');
      gelijk(await a.stand(function (x) { return !!FE.app.blad().stand.records.get(x); }, id), true, 'de maaltijd zelf blijft');
      eis(await a.stand(function () { return document.documentElement.scrollWidth <= innerWidth; }), 'past op de telefoon');
      const klein = await a.p.locator('.zo-vond button').evaluateAll(function (l) { return l.filter(function (x) { return x.getBoundingClientRect().height < 43.5; }).map(function (x) { return x.textContent; }); });
      gelijk(klein, [], 'knoppen groot genoeg voor een vinger');
    });

    await stap('L02 Laptop: later beoordelen bij Mijn weken, een kwart meer met meerprijs, en wat de app leerde negeren, herstellen en wissen', async function () {
      const a = breid(await apparaat('lap-oordeel', LAPTOP));
      await a.eigenWeek('Weekmenu');
      await a.zaai({ prijzen: true, eters: 2, menu: { 'wo-diner': 'penne-tomaat' }, budget: 4000 });
      await a.rustig();
      const drie = await a.stand(function () {
        const S = FE.plan.wensen.SMAKEN; const l = FE.gegevens.recepten.RECEPTEN.map(function (r) { return FE.plan.recept.maak(r, null); }).filter(function (r) { return r.soorten.indexOf('diner') !== -1 && r.id !== 'recept:penne-tomaat'; });
        for (const s of Object.keys(S)) { const k = new Set(); const u = l.filter(function (r) { if (r.smaken.indexOf(s) === -1 || k.has(r.keuken)) return false; k.add(r.keuken); return true; }); if (u.length >= 3) return [s].concat(u.slice(0, 3).map(function (r) { return r.id.slice(7); })); }
      });
      const ids = [];
      for (let i = 1; i < 4; i++) ids.push(await eet(a, drie[i], i));
      const penne = await eet(a, 'penne-tomaat', 9);
      await a.p.evaluate(function () { FE.schermen.weken.open(FE.app); });
      await a.klik('week-2027-01-04');
      for (const x of ids) {
        await a.klik('vraag-' + x);
        await a.p.locator('dialog:last-of-type [data-focus="vond-heerlijk"]').click();
        await a.p.waitForTimeout(80);
        await a.p.keyboard.press('Escape');
      }
      await a.klik('vraag-' + penne);
      await a.klik('vond-lekker'); await a.klik('reden-portie');
      const nodig = function () { return a.stand(function () { const b = FE.app.voorstel.basis(); return b.uitkomst.behoefte.find(function (x) { return x.ingredientId === 'ingredient:penne'; }).nodig || b.uitkomst.behoefte.find(function (x) { return x.ingredientId === 'ingredient:penne'; }).totaal; }); };
      const voor = await nodig();
      await a.p.locator('.oordeelvraag .kader').waitFor();
      await a.foto('te-kleine-portie');
      eis(/Dat kost voor 2 personen ongeveer € \d,\d\d meer/.test(recht(await a.tekst('.oordeelvraag .kader'))), 'meerprijs: ' + await a.tekst('.oordeelvraag .kader'));
      await a.klik('portie-ja');
      await a.op('portie-terug').waitFor();
      gelijk(Math.round(await nodig() / voor * 100), 125, 'je boodschappen gaan mee, na jouw ja');
      await a.klik('naar-geleerd');
      const staat = function () { return a.p.locator('[data-gevolg="smaak:' + drie[0] + '"]').getAttribute('data-staat'); };
      gelijk(await staat(), 'telt', 'algemene conclusie');
      const details = a.p.locator('[data-gevolg="smaak:' + drie[0] + '"] details li');
      gelijk(await details.count(), 3, 'drie voorbeelden');
      await a.klik('vb-smaak:' + drie[0]).catch(function () {});
      await a.foto('geleerd');
      await a.klik('negeer-smaak:' + drie[0]); await a.p.waitForTimeout(100);
      gelijk(await staat(), 'genegeerd', 'negeren');
      await a.klik('negeer-smaak:' + drie[0]); await a.p.waitForTimeout(100);
      gelijk(await staat(), 'telt', 'herstellen');
      await a.op('leren').uncheck(); await a.p.waitForTimeout(100);
      gelijk(await staat(), 'uit', 'leren uit');
      gelijk(await a.stand(function () { return FE.app.voorstel.basis().ctx.profiel.geleerd; }), null, 'telt nergens mee');
      await a.op('leren').check(); await a.p.waitForTimeout(100);
      await a.klik('wis'); await a.klik('wis-ja');
      await a.toast('Alles wat de app van je leerde is weg');
      gelijk([await oordelen(a), Math.round(await nodig() / voor * 100), await a.stand(function () { return FE.gegevens.historie ? Array.from(FE.app.blad().stand.records.values()).filter(function (r) { return r.recordType === 'bereiding' && !r.verwijderd; }).length : 0; })], [[], 100, 4], 'alles gewist, historie blijft');
    });

    await stap('L03 Met leren aan kiest de app vaker wat je lekker vond, zonder je grenzen te breken. De stand "Nooit meer" gaat voor', async function () {
      const a = breid(await apparaat('lap-leren', LAPTOP));
      await a.eigenWeek('Weekmenu');
      await a.zaai({ prijzen: true, eters: 1, menu: { 'do-diner': 'nasi-groente' }, budget: 6000 });
      await a.rustig();
      for (let i = 0; i < 3; i++) { const x = await eet(a, 'penne-tomaat', 20 + i); await a.stand(async function (y) { const b = FE.app.blad(); await b.voerUit(FE.gegevens.oordelen.bewaar(b.stand, y, 'heerlijk', [])); FE.app.toon(); }, x); }
      const meet = function () { return a.stand(function () { const c = FE.app.voorstel.basis().ctx; const r = c.zoek('recept:penne-tomaat', 1, null); return [Math.round(FE.plan.meten.smaak(r, c.profiel, c.ingredienten).score * 100), c.kiesbaar.some(function (x) { return x.id === r.id; }), FE.plan.uitleg.smaakredenen ? FE.plan.uitleg.smaakredenen(r, c) : []]; }); };
      const met = await meet();
      eis(met[0] > 60 && met[1], 'hoger en kiesbaar: ' + met);
      await a.stand(async function () { const b = FE.app.blad(); await b.voerUit(FE.gegevens.weekmenu.zetSmaak(b.stand, 'recept', 'recept:penne-tomaat', 'Penne', 'nooit', null)); FE.app.toon(); });
      const weg = await a.stand(function () { const b = FE.app.voorstel.basis(); return FE.plan.zoeken.mogelijkheden(b.plan, 'do-diner', b.ctx).filter(function (x) { return x.r.id === 'recept:penne-tomaat' && x.b.ok; }).length; });
      gelijk(weg, 0, 'geblokkeerd, hoe hoog de score ook was');
    });
  }


  // ====================================================================================================
  if (DEEL === 'samen') {
    const lap = breid(await apparaat('laptop-samen', LAPTOP));
    const tel = breid(await apparaat('telefoon-samen', TEL));
    const sluit = async function (a) { while (await a.p.locator('dialog[open]').count()) { await a.p.keyboard.press('Escape'); await a.p.waitForTimeout(60); } };
    /** Synchroniseert. Na herladen heeft de app geen toegang meer: dan eerst opnieuw verbinden, zoals een gebruiker doet. */
    const nu = async function (a) {
      await sluit(a);
      await a.knop('Meer').first().click();
      await a.p.getByRole('button', { name: /^Google Sheets/ }).click();
      const b = a.p.getByRole('button', { name: /^(Nu synchroniseren|Opnieuw verbinden)$/ }).last();
      await b.click();
      await a.p.waitForTimeout(400);
      await sluit(a); await a.verstuurd(); await a.rustig();
    };
    const kijk = function (a) {
      return a.stand(function () {
        const s = FE.app.blad().stand; const rs = Array.from(s.records.values()); const van = function (t) { return rs.filter(function (r) { return r.recordType === t && !r.verwijderd; }); };
        return { actief: FE.gegevens.weekmenu.recepten(s).filter(function (r) { return r.eigen; }).map(function (r) { return r.naam + ' v' + r.versie; }), archief: FE.gegevens.eigenrecepten.archief(s).map(function (r) { return r.naam; }),
          oordelen: van('beoordeling').map(function (r) { return [r.velden.naam, r.velden.oordeel, r.velden.redenen]; }), gekookt: van('bereiding').map(function (r) { return [r.velden.naam, r.velden.porties, r.velden.receptversie]; }),
          keuken: FE.gegevens.weekmenu.profiel(s).voorkeur.keuken, geblokkeerd: FE.gegevens.oordelen.geblokkeerd(s).map(function (x) { return x.naam; }), verschillen: s.verschillen.length };
      });
    };
    const SOEP = 'Snelle tomatensoep\nVoor 2 personen\n\nIngrediënten\n500 g passata\n1 ui\n\nBereiding\n1. Fruit 1 ui 3 minuten.\n2. Voeg 500 g passata toe en kook 10 minuten.';

    await stap('G01 T59 Laptop: eigen recept en een smaakvoorkeur. De telefoon ziet ze, kookt en beoordeelt. Alles telt één keer', async function () {
      await lap.p.getByRole('button', { name: 'Mijn eigen week' }).click();
      await lap.zaai({ prijzen: true, eters: 2, menu: { 'wo-diner': 'nasi-groente' }, voorraad: [{ naam: 'Passata', hoeveelheid: { aantal: 500, eenheid: 'g' } }, { naam: 'Uien', hoeveelheid: { aantal: 500, eenheid: 'g' } }], budget: 4000 });
      await lap.rustig();
      await lap.p.evaluate(function () { FE.schermen.receptenboek.open(FE.app); });
      await lap.klik('nieuw-recept'); await lap.op('plak').fill(SOEP); await lap.klik('lees'); await lap.klik('bewaar');
      await lap.p.getByRole('heading', { name: 'Snelle tomatensoep' }).waitFor();
      await lap.klik('plan'); await lap.klik('plek-ma-diner'); await lap.p.waitForTimeout(150);
      await sluit(lap);
      await lap.stand(async function () { const b = FE.app.blad(); await b.voerUit(FE.gegevens.weekmenu.zetSmaak(b.stand, 'keuken', 'italiaans', 'Italiaans', 'favoriet')); FE.app.toon(); });
      await lap.knop('Koppel Google Sheets').first().click();
      await lap.knop('Kies mijn Google-account').click();
      await lap.knop('Maak mijn privéspreadsheet').click();
      await lap.dlg('Zet mijn gegevens in Google').click();
      await lap.status('Bijgewerkt om');
      await sluit(lap); await lap.verstuurd();

      await tel.p.getByRole('button', { name: 'Mijn eigen week' }).click();
      await tel.knop('Koppel Google Sheets').first().click();
      await tel.knop('Kies mijn Google-account').click();
      await tel.status('Bijgewerkt om');
      await sluit(tel); await tel.rustig();
      const t = await kijk(tel);
      gelijk([t.actief, t.keuken], [['Snelle tomatensoep v1'], { italiaans: 'favoriet' }], 'recept en voorkeur op de telefoon');
      await tel.p.evaluate(function () { FE.app.kiesScherm('vandaag'); });
      await tel.klik('zo-koken'); await tel.klik('begin');
      await tel.hoofd(); // start de timer van 3 minuten
      gelijk((await tel.tijden()).length, 1, 'timer loopt op de telefoon');
      await nu(lap);
      gelijk([await lap.stand(function () { return [document.querySelectorAll('.kook-timers li').length, FE.schermen.kookstand.bezig ? !!FE.schermen.kookstand.bezig(FE.app) : false]; }), await lap.stand(function () { return Array.from(FE.app.blad().stand.records.values()).filter(function (r) { return /timer|kooksessie/.test(r.recordType); }).length; })], [[0, false], 0], 'de laptop weet niets van de timer');
      await lap.later(600);
      gelijk(await lap.p.locator('.kook-timers li').count(), 0, 'hij gaat daar dus ook niet af');
    });

    await stap('G02 T59 Gekookt en beoordeeld op de telefoon. Na herladen en synchroniseren blijft het één bereiding en één beoordeling', async function () {
      await tel.stand(function () { return FE.app.blad().opslag.leesInstelling('kooksessie').catch(function () { return null; }); });
      for (let i = 0; i < 6 && !(await tel.op('hoofd').innerText()).match(/^Gekookt/); i++) { await tel.klik('verder').catch(function () {}); await tel.p.keyboard.press('ArrowRight'); await tel.p.waitForTimeout(60); }
      await tel.hoofd();
      await tel.dlg('Gekookt').click();
      await tel.p.locator('dialog .oordeelvraag').waitFor();
      await tel.p.locator('dialog [data-focus="vond-heerlijk"]').click(); await tel.p.locator('dialog [data-focus="reden-portie"]').click();
      await tel.p.waitForTimeout(100);
      await tel.p.reload(); await tel.rustig();
      await nu(tel); await nu(lap);
      const l = await kijk(lap); const t = await kijk(tel);
      gelijk([l.gekookt, l.oordelen, l.verschillen], [[['Snelle tomatensoep', 2, 1]], [['Snelle tomatensoep', 'heerlijk', ['portie']]], 0], 'laptop');
      gelijk([t.gekookt, t.oordelen], [l.gekookt, l.oordelen], 'telefoon gelijk');
      await tel.p.reload(); await tel.rustig(); await nu(tel); await nu(lap);
      gelijk((await kijk(lap)).oordelen.length, 1, 'nog steeds één');
      // Verbeteren op de laptop komt terug op de telefoon.
      await lap.p.evaluate(function () { FE.schermen.beoordeling.vraag(FE.app, Array.from(FE.app.blad().stand.records.values()).find(function (r) { return r.recordType === 'bereiding'; }).recordId); });
      await lap.klik('vond-lekker'); await lap.p.waitForTimeout(100);
      await nu(lap); await nu(tel);
      gelijk((await kijk(tel)).oordelen, [['Snelle tomatensoep', 'lekker', ['portie']]], 'verbeterd');
    });

    await stap('G03 T59 Recept weg op de telefoon terwijl de laptop offline is. Daarna blijft het weg, en de bereiding blijft in de historie', async function () {
      await lap.zetOffline(true);
      await tel.p.evaluate(function () { const r = FE.gegevens.weekmenu.recepten(FE.app.blad().stand).find(function (x) { return x.eigen; }); FE.schermen.receptenboek.open(FE.app, { id: r.id }); });
      await tel.klik('verwijder'); await tel.klik('verwijder-ja'); await tel.p.waitForTimeout(150);
      await nu(tel);
      gelijk((await kijk(lap)).actief, ['Snelle tomatensoep v1'], 'de offline laptop weet het nog niet');
      await lap.stand(async function () { const b = FE.app.blad(); await b.voerUit(FE.gegevens.weekmenu.zetSmaak(b.stand, 'keuken', 'mexicaans', 'Mexicaans', 'favoriet')); FE.app.toon(); });
      await lap.p.reload(); await lap.rustig();
      await lap.zetOffline(false);
      await nu(lap); await nu(tel); await nu(lap);
      for (const a of [lap, tel]) {
        const x = await kijk(a);
        gelijk([x.actief, x.archief, x.gekookt, x.oordelen.length, x.keuken], [[], ['Snelle tomatensoep'], [['Snelle tomatensoep', 2, 1]], 1, { italiaans: 'favoriet', mexicaans: 'favoriet' }], a.naam || 'apparaat');
      }
      await lap.p.evaluate(function () { FE.schermen.weken.open(FE.app); });
      await lap.klik('week-2027-01-04');
      eis(/Snelle tomatensoep, 2 porties/.test(await lap.tekst('dialog')), 'nog steeds in Mijn weken');
    });
  }

  // ====================================================================================================
  if (DEEL === 'week') {
    await stap('H01 Eén hele week van invoer tot historische bon: plannen, kopen, zeven keer koken, restje eten en beoordelen', async function () {
      const a = breid(await apparaat('lap-week', LAPTOP));
      await a.eigenWeek('Weekmenu');
      await a.zaai({ prijzen: true, eters: 2, menu: { 'ma-diner': 'kip-citroen-tijm', 'di-diner': 'shakshuka', 'wo-diner': 'penne-tomaat', 'do-diner': 'tacos-gehakt', 'vr-diner': 'linzendahl', 'za-diner': 'ovenschotel-feta', 'zo-lunch': 'nasi-groente', 'do-lunch': { velden: { wat: 'rest', van: 'wo-diner', eters: 2 } } }, budget: 9000 }).catch(function (e) { throw new Error('zaaien: ' + e.message); });
      await a.rustig();
      const b0 = await a.stand(function () { const b = FE.app.voorstel.basis(); return { n: FE.plan.week.lijst(b.plan).filter(function (m) { return m.wat === 'maken'; }).map(function (m) { return m.id; }), cent: b.cijfers.cent, heel: b.cijfers.volledig }; });
      gelijk([b0.n.length, b0.heel], [7, true], 'zeven gerechten, alle prijzen bekend');
      await a.p.evaluate(function () { FE.schermen.aankoop.kopen(FE.app); });
      await a.klik('bevestig');
      await a.toast('Aankoop bewaard');
      const g1 = await a.stand(function () { const b = FE.app.voorstel.basis(); return [b.ctx.betaald, b.cijfers.cent]; });
      gelijk(g1, [b0.cent, 0], 'precies de bon betaald, niets meer te kopen');
      for (let i = 0; i < b0.n.length; i++) {
        const plek = b0.n[i];
        await a.stand(async function (x) {
          const A = FE.gegevens.administratie; const b = FE.app.blad(); const v = A.kookvoorstel(b.stand, FE.app.maandag, x, FE.app.vandaag());
          if (v.tekort.length) throw new Error(x + ' komt tekort: ' + v.tekort.map(function (t) { return t.ingredientId; }));
        }, plek);
        await a.p.evaluate(function (x) { FE.schermen.maaltijd.open(FE.app, x); }, plek);
        await a.klik('gekookt-knop');
        await a.dlg('Gekookt').click();
        await a.p.locator('.oordeelvraag').first().waitFor();
        await a.klik(['vond-heerlijk', 'vond-lekker', 'vond-prima', 'vond-lekker', 'vond-liever', 'vond-heerlijk', 'vond-lekker'][i]);
        await a.p.waitForTimeout(60);
        if (plek === 'do-diner') { // het restje van woensdag is voor de lunch van donderdag
          while (await a.p.locator('dialog[open]').count()) { await a.p.keyboard.press('Escape'); await a.p.waitForTimeout(40); }
          await a.p.evaluate(function () { FE.schermen.maaltijd.open(FE.app, 'do-lunch'); });
          await a.klik('gegeten-knop');
          await a.p.locator('dialog .oordeelvraag').waitFor();
        }
        while (await a.p.locator('dialog[open]').count()) { await a.p.keyboard.press('Escape'); await a.p.waitForTimeout(40); }
        if (i < 6) { await a.c.clock.fastForward(24 * 3600 * 1000); await a.p.waitForTimeout(150); await a.p.reload(); await a.rustig(); }
      }
      // Volgende week: de bon van deze week is nu historie en verandert niet meer.
      await a.c.clock.fastForward(4 * 24 * 3600 * 1000); await a.p.reload(); await a.rustig();
      await a.p.evaluate(function () { FE.schermen.weken.open(FE.app); });
      await a.klik('week-2027-01-04');
      const t = await a.tekst('dialog details[data-week="2027-01-04"]');
      const euro = '€ ' + (b0.cent / 100).toFixed(2).replace('.', ',');
      eis(t.indexOf('Echt betaald\n' + euro) !== -1 || t.replace(/\n/g, ' ').indexOf('Echt betaald ' + euro) !== -1, 'historische bon ' + euro + ': ' + t.slice(0, 400));
      gelijk((t.match(/Draai terug/g) || []).length, 7, 'zeven keer gekookt');
      const s = await a.stand(function () { const h = FE.gegevens.historie.week(FE.app.blad().stand, '2027-01-04', '2027-01-04', '2027-01-10'); return [h.bereidingen.length, h.gegeten.length, h.betaaldCent, h.bereidingen.every(function (x) { return x.perPortieCent != null || x.onbekend.length > 0; }), FE.gegevens.oordelen.lijst(FE.app.blad().stand).length]; });
      gelijk(s, [7, 1, b0.cent, true, 7], 'historie en beoordelingen');
      await a.stand(function (e) { return e; }, null);
      await a.foto('hele-week');
    });
  }

  await klaar();
})();
