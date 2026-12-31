/*
  Schermtests voor fase 4, in zes losse delen:
    node tests/e2e/winkel.js kopen | prijzen | zoeken | voorraad | lijst | samen
  Een echte Chromium bedient de app op een laptop en een telefoonformaat. Google, KoopWizer, de prijslijst en een winkelkoppeling zijn nagebouwd.
  Er gaat niets naar een echte winkel of prijsbron. De klok staat vast op dinsdag 5 januari 2027.
*/
'use strict';
const fs = require('fs');
const path = require('path');
const { begin, stap, eis, ROOT } = require('./opzet.js');
const DEEL = process.argv[2];
const DELEN = ['kopen', 'prijzen', 'zoeken', 'voorraad', 'lijst', 'samen'];
if (DELEN.indexOf(DEEL) === -1) { console.log('Kies een deel: ' + DELEN.join(', ')); process.exit(1); }

const KLOK = '2027-01-05T10:00:00+01:00';
const LAPTOP = { viewport: { width: 1360, height: 900 }, klok: KLOK };
const recht = function (s) { return s.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim(); };
const cent = function (s) { const m = /€ ?(\d+(?:\.\d{3})*,\d\d)/.exec(recht(s)); return m ? Number(m[1].replace(/\D/g, '')) : null; };
const som = function (l) { return l.reduce(function (n, x) { return n + x; }, 0); };
const gelijk = function (a, b, wat) { eis(JSON.stringify(a) === JSON.stringify(b), (wat || '') + ': verwacht ' + JSON.stringify(b) + ', zag ' + JSON.stringify(a)); };

// Het rekenvoorbeeld uit fase 2, maar dan als eigen week: 300 g penne en 600 g passata nodig.
const PASTA = {
  artikelen: [['ah', 'Penne', 500, 'g', 190], ['jumbo', 'Penne', 500, 'g', 160], ['ah', 'Passata', 200, 'g', 240, { regel: { soort: 'gratis', betaal: 1, gratis: 1 }, kaart: 'ahBonus', maxKeer: 1 }], ['jumbo', 'Passata', 200, 'g', 190]],
  kaart: 'ahBonus', eet: [{ naam: 'Penne met tomatensaus', dagen: 2, ingredienten: [['Penne', 150, 'g'], ['Passata', 400, 'g']] }, { naam: 'Penne uit de oven', dagen: 3, ingredienten: [['Penne', 150, 'g'], ['Passata', 200, 'g']] }],
  menu: {}, budget: 3000
};
const penne = function (g) { return [{ naam: 'Penne', hoeveelheid: { aantal: g, eenheid: 'g' }, plaats: 'voorraadkast' }]; };
const SAMEN = 'Albert Heijn\n2 × Passata 200 g\nhttps://www.ah.nl/mijnlijst\n\nJumbo\n1 × Passata 200 g\n1 × Penne 500 g\nhttps://www.jumbo.com/lijstjes';

(async function () {
  const { google, apparaat, iphone, klaar } = await begin();
  const telefoon = Object.assign({}, iphone, { klok: KLOK });

  const breid = function (a) {
    a.op = function (focus) { return a.p.locator('[data-focus="' + focus + '"]'); };
    a.klik = async function (focus) { await a.op(focus).first().click(); };
    a.tekst = async function (s) { return recht(await a.p.locator(s).first().innerText()); };
    a.dlg = function (naam) { return a.p.locator('dialog').last().getByRole('button', { name: naam, exact: true }); };
    a.weg = function () { return a.p.locator('dialog').waitFor({ state: 'detached' }); };
    a.sluit = async function () { await a.dlg('Sluit').click(); await a.weg(); };
    a.toast = function (t) { return a.p.locator('#toast').getByText(t).first().waitFor(); };
    a.eigen = async function (n) { await a.knop('Mijn eigen week').click(); await a.p.waitForFunction(function () { return FE.app && !FE.app.demoOpen && FE.app.maandag === '2027-01-04'; }); await a.scherm(n || 'Boodschappen'); };
    /** Alles wat er in je eigen gegevens staat, om te zien dat er niets veranderde. */
    a.alles = function () { return a.p.evaluate(function () { return JSON.stringify(Array.from(FE.app.eigen.stand.records.values()).map(function (r) { return [r.recordId, r.verwijderd, r.velden]; }).sort(function (x, y) { return x[0] < y[0] ? -1 : 1; })); }); };
    /** Voorraad, uitgaven en aantallen, rechtstreeks uit de administratie. */
    a.stand = function () {
      return a.p.evaluate(function () {
        const s = FE.app.eigen.stand; const k = FE.gegevens.keuken;
        const huis = {};
        const namen = new Map(k.ingredienten(s).map(function (i) { return [i.id, i.naam]; }));
        k.partijen(s, k.ingredienten(s)).filter(function (p) { return !p.basis; }).forEach(function (p) { const n = namen.get(p.ingredientId); huis[n] = (huis[n] || 0) + FE.reken.voorraad.aanwezig(p); });
        const n = function (t) { return k.levend(s, t).length; };
        return { huis: huis, betaald: FE.gegevens.administratie.betaald(s, FE.app.maandag).cent, aankopen: n('aankoop'), bereidingen: n('bereiding'), gegeten: n('gegeten') };
      });
    };
    a.nog = async function () { return cent(await a.tekst('.bedragen .bon-rij:has-text("Nog te kopen")')); };
    a.betaald = async function () { return cent(await a.tekst('.bedragen .bon-rij:has-text("Al betaald")')); };
    a.regels = async function (w) { return (await a.p.locator('[data-winkel="' + w + '"] [data-product]').evaluateAll(function (l) { return l.map(function (x) { return x.querySelector('strong').textContent + ' ' + x.querySelector('.regel-tekst span').textContent; }); })).map(recht); };
    a.herlaad = async function () { await a.p.reload(); await a.p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag; }); };
    return a;
  };
  /** Vangt wat er naar het klembord of deelmenu gaat. hoe: 'goed' | 'weiger' | 'geen' ; deel: 'goed' | 'annuleer' | 'fout' | 'geen' | 'traag' */
  const vang = function (a, klembord, deel) {
    return a.p.evaluate(function (o) {
      window.gevangen = { klembord: [], gedeeld: [] };
      const fout = function (n) { const e = new Error(n); e.name = n; return Promise.reject(e); };
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: o.k === 'geen' ? undefined : { writeText: function (t) { if (o.k === 'weiger') return fout('NotAllowedError'); window.gevangen.klembord.push(t); return Promise.resolve(); } } });
      Object.defineProperty(navigator, 'canShare', { configurable: true, value: undefined });
      Object.defineProperty(navigator, 'share', { configurable: true, value: o.d === 'geen' ? undefined : function (x) {
        window.gevangen.gedeeld.push(x);
        return o.d === 'annuleer' ? fout('AbortError') : o.d === 'fout' ? fout('NotAllowedError') : o.d === 'traag' ? new Promise(function (ok) { setTimeout(ok, 700); }) : Promise.resolve();
      } });
      FE.app.toon();
    }, { k: klembord, d: deel });
  };
  const gevangen = function (a) { return a.p.evaluate(function () { return window.gevangen; }); };

  // ==================== Kopen, koken en historie ====================

  if (DEEL === 'kopen') {
    const tel = breid(await apparaat('telefoon', telefoon));
    await tel.eigen();
    await tel.zaai({ prijzen: true, budget: 3000, basis: ['Olijfolie'], menu: { 'di-diner': 'penne-tomaat', 'wo-lunch': { velden: { wat: 'rest', van: 'di-diner' } } } });
    let bon = 0;

    await stap('K01 T10 Kopen op de telefoon: twee keer tikken en verversen boekt voorraad en bedrag één keer', async function () {
      const a = tel;
      bon = await a.nog();
      eis(bon > 0, 'er is iets te kopen');
      gelijk([await a.betaald(), (await a.stand()).huis.Penne], [0, undefined], 'plannen koopt niets');
      await a.klik('kopen');
      await a.dlg('Bevestig aankoop').evaluate(function (b) { b.click(); b.click(); });
      await a.toast('Aankoop bewaard');
      await a.herlaad();
      const s = await a.stand();
      gelijk([s.betaald, s.huis.Penne, await a.betaald(), await a.nog()], [bon, 500, bon, 0], 'na verversen');
      eis(/^€ \d+,\d\d over van je weekbudget van € 30,00\.$/.test(await a.tekst('.budgetregel')), await a.tekst('.budgetregel'));
      eis(!(await a.op('kopen').count()), 'niets meer om te kopen');
      await a.foto('gekocht');
    });

    await stap('K02 T10 Koken haalt één keer van je voorraad af. Terugdraaien en opnieuw koken klopt ook', async function () {
      const a = tel;
      await a.scherm('Weekmenu');
      await a.p.locator('[data-moment="di-diner"]').click();
      await a.klik('gekookt-knop');
      const nodig = Number(await a.p.locator('dialog').last().getByLabel('Penne gebruikt').inputValue());
      eis(nodig > 0 && nodig < 500, 'voorstel: ' + nodig);
      await a.dlg('Gekookt').evaluate(function (b) { b.click(); b.click(); });
      await a.toast('gekookt');
      await a.herlaad();
      let s = await a.stand();
      gelijk([s.huis.Penne, s.bereidingen, s.betaald], [500 - nodig, 1, bon], 'na koken en verversen');
      eis(/Gekookt/.test(await a.tekst('[data-moment="di-diner"]')), 'merk op het menu');
      await a.p.locator('[data-moment="di-diner"]').click();
      await a.foto('gekookt');
      await a.klik('draai-terug');
      await a.toast('staat weer op je menu');
      s = await a.stand();
      gelijk([s.huis.Penne, s.bereidingen, s.betaald], [500, 0, bon], 'teruggedraaid');
      await a.klik('gekookt-knop');
      await a.dlg('Gekookt').click();
      await a.toast('gekookt');
      await a.p.locator('#toast').getByRole('button', { name: 'Ongedaan maken' }).click();
      await a.p.waitForFunction(function () { return !FE.gegevens.keuken.levend(FE.app.eigen.stand, 'bereiding').length; });
      gelijk((await a.stand()).huis.Penne, 500, 'meteen ongedaan gemaakt');
      await a.klik('gekookt-knop');
      await a.dlg('Gekookt').click();
      await a.toast('gekookt');
      await a.sluit();
      await a.p.locator('[data-moment="wo-lunch"]').click();
      await a.klik('gegeten-knop');
      await a.toast('Restje gegeten');
      await a.sluit();
      s = await a.stand();
      gelijk([s.huis.Penne, s.bereidingen, s.gegeten], [500 - nodig, 1, 1], 'het restje vraagt geen nieuwe ingrediënten');
    });

    await stap('K03 T10 Een aankoop terugdraaien waar al van gekookt is, laat eerst zien wat er mee teruggaat', async function () {
      const a = tel;
      await a.scherm('Boodschappen');
      await a.op('gekocht').click();
      await a.p.locator('.gekocht button', { hasText: 'Penne' }).click();
      await a.dlg('Draai deze aankoop terug').click();
      await a.p.locator('dialog').getByText('Hierop bouwt iets anders voort').waitFor();
      eis(/Penne met tomatensaus/.test(await a.p.locator('dialog').last().innerText()), 'het gerecht staat erbij');
      await a.foto('terugdraaien');
      await a.dlg('Annuleren').click();
      const s = await a.stand();
      gelijk([s.betaald, s.bereidingen], [bon, 1], 'annuleren verandert niets');
    });

    await stap('K04 Een deel kopen met een ander bedrag. De rest blijft op je lijst en een los artikel komt mee', async function () {
      const a = breid(await apparaat('deel', LAPTOP));
      await a.eigen();
      await a.zaai({ artikelen: [['ah', 'Penne', 100, 'g', 100]], eet: [{ naam: 'Pasta', dagen: 1, ingredienten: [['Penne', 300, 'g']] }], menu: {}, budget: 1000 });
      await a.zetErop('Zeep', '2');
      gelijk(await a.regels('ah'), ['Penne 3 keer 100 g'], 'drie pakken');
      await a.klik('kopen');
      const d = a.p.locator('dialog').last();
      await d.getByRole('button', { name: /^Minder|minder/ }).first().click();
      await d.getByRole('button', { name: /^Minder|minder/ }).first().click();
      gelijk(await d.locator('[data-koop] input[inputmode=decimal]').first().inputValue(), '1,00', 'het bedrag gaat mee met het aantal');
      await d.locator('[data-koop] input[inputmode=decimal]').first().fill('0,85');
      const zeep = d.locator('[data-koop]', { hasText: 'Zeep' });
      await zeep.getByRole('checkbox').first().check();
      await zeep.locator('input[inputmode=decimal]').fill('2,15');
      await zeep.locator('select').selectOption('jumbo');
      await d.locator('[data-focus="onthoud"]').uncheck(); // dit was een kortingssticker, dus niet onthouden
      await a.foto('deel-kopen');
      await a.dlg('Bevestig aankoop').click();
      await a.toast('Aankoop bewaard');
      gelijk([await a.regels('ah'), await a.betaald(), await a.nog(), (await a.stand()).huis.Penne], [['Penne 2 keer 100 g'], 300, 200, 100], 'na één pak');
      eis(!(await a.p.locator('#lijst .regel', { hasText: 'Zeep' }).count()), 'zeep is gekocht');
      await a.c.close();
    });

    await stap('K06 Met het toetsenbord: Tab gaat na het typen van een bedrag door naar het volgende veld', async function () {
      const a = breid(await apparaat('toetsen', LAPTOP));
      await a.eigen();
      await a.zaai({ artikelen: [['ah', 'Penne', 500, 'g', 100], ['ah', 'Passata', 500, 'g', 120]], eet: [{ naam: 'Pasta', dagen: 1, ingredienten: [['Penne', 300, 'g'], ['Passata', 300, 'g']] }], menu: {}, budget: 1000 });
      await a.klik('kopen');
      const nu = function () { return a.p.evaluate(function () { const e = document.activeElement; return e.getAttribute('aria-label') || e.textContent; }); };
      const veld = a.p.locator('dialog').getByLabel('Betaald voor Passata');
      await veld.focus();
      await a.p.keyboard.press('Control+A');
      await a.p.keyboard.type('1,05');
      await a.p.keyboard.press('Tab');
      await a.p.waitForTimeout(80);
      const verder = await nu();
      eis(/Aantal en datum van Passata/.test(verder), 'focus staat op ' + verder);
      // Rechtstreeks naar een ander bedrag: de tekst daar blijft geselecteerd, dus typen vervangt.
      await veld.focus();
      await a.p.keyboard.press('Control+A');
      await a.p.keyboard.type('1,05');
      const ander = a.p.locator('dialog').getByLabel('Betaald voor Penne');
      await ander.evaluate(function (e) { e.focus(); e.select(); });
      await a.p.waitForTimeout(80);
      await a.p.keyboard.type('1,00');
      gelijk(await ander.inputValue(), '1,00', 'typen vervangt het oude bedrag');
      gelijk([await veld.inputValue(), await a.tekst('#aankoop-totaal')], ['1,05', '€ 2,05'], 'bedrag en som');
      await a.p.keyboard.press('Escape');
      await a.weg();
      gelijk(await nu(), 'Aankoop bevestigen', 'na Escape terug op de knop');
      await a.c.close();
    });

    await stap('K05 T39 Mijn weken: € 12,00 betaald, € 3,00 actiekorting en apart € 1,00. Nergens € 4,00, ook niet na nieuwe prijzen', async function () {
      const a = breid(await apparaat('historie', LAPTOP));
      const rij = function (extra) { return [['ah', 'Penne', 100, 'g', 800 + extra, { regel: { soort: 'vaste-prijs', cent: 600 } }], ['jumbo', 'Penne', 100, 'g', 750 + extra], ['ah', 'Passata', 100, 'g', 700 + extra], ['jumbo', 'Passata', 100, 'g', 700 + extra, { regel: { soort: 'vaste-prijs', cent: 600 } }]]; };
      await a.eigen();
      await a.zaai({ artikelen: rij(0), eet: [{ naam: 'Pasta', dagen: 1, ingredienten: [['Penne', 100, 'g'], ['Passata', 100, 'g']] }], menu: {}, budget: 3000 });
      gelijk(await a.nog(), 1200, 'bon');
      await a.klik('kopen');
      await a.dlg('Bevestig aankoop').click();
      await a.toast('Aankoop bewaard');
      const kijk = async function () {
        await a.klik('mijn-weken');
        await a.p.locator('.weekbon summary').first().click();
        const feit = {};
        for (const f of ['betaald', 'korting', 'vergelijking', 'portie']) feit[f] = await a.tekst('[data-feit="' + f + '"]');
        const heel = recht(await a.p.locator('dialog').last().innerText());
        eis(!/4,00/.test(heel), 'ergens staat € 4,00');
        gelijk([cent(feit.betaald), cent(feit.korting), feit.vergelijking], [1200, 300, '€ 1,00 voordeliger dan alles bij één winkel'], 'drie losse bedragen');
        eis(/kostten die dag € 13,00 bij AH/.test(heel), 'de vergelijking staat uitgelegd');
        eis(/nog niet/.test(feit.portie), 'nog niets gegeten: ' + feit.portie);
        return heel;
      };
      const eerst = await kijk();
      await a.foto('mijn-weken');
      await a.sluit();
      await a.c.clock.setSystemTime(new Date('2027-01-12T10:00:00+01:00'));
      await a.zaai({ artikelen: rij(500) });
      await a.herlaad();
      const later = await kijk();
      gelijk(/Week 1.*/.exec(later)[0], /Week 1.*/.exec(eerst)[0], 'dezelfde bon een week later');
      // Een maand waarin niets is ingevuld, blijft leeg.
      await a.p.locator('dialog').getByText('Eigen periode', { exact: true }).click();
      await a.p.getByLabel('Van', { exact: true }).fill('2026-11-01');
      await a.p.getByLabel('Tot en met', { exact: true }).fill('2026-11-30');
      await a.p.getByLabel('Tot en met', { exact: true }).press('Tab');
      await a.p.locator('.weekbon').first().waitFor({ state: 'detached' });
      eis(!/€ [1-9]/.test(await a.p.locator('dialog').last().innerText()), 'geen verzonnen bedragen in november');
      await a.c.close();
    });
    await tel.c.close();
  }

  // ==================== Prijsbron, plakken en offline ====================

  if (DEEL === 'prijzen') {
    const deal = function (w, naam, nu, normaal, inhoud, extra) { return Object.assign({ retailer: w, name: naam, dealPriceCents: nu, regularPriceCents: normaal, discountPercent: null, package: inhoud, dealLabel: null, quantityRequired: null, description: null, validUntil: '2027-01-10T22:59:59.999Z', dealsUrl: 'https://www.koopwizer.com/aanbiedingen/' + w }, extra); };
    const DEALS = { ah: [deal('ah', 'AH Passata 500 g', 139, 278, '500 g', { dealLabel: '1+1 gratis', quantityRequired: '2' }), deal('ah', 'AH Kikkererwten', 59, 79, null), deal('ah', 'Oude actie', 10, 20, '1 kg', { validUntil: '2026-12-20T22:59:59.999Z' }), deal('ah', 'AH Passata 500 g', 139, 278, '500 g', { dealLabel: '1+1 gratis', quantityRequired: '2' })], jumbo: [deal('jumbo', 'Jumbo Spinazie', 89, 119, '450 g')] };
    /** hoe: { ah, jumbo }: 'goed', of een functie die een antwoord geeft */
    const bron = function (hoe) {
      return function (url) {
        if (/retailers/.test(url.pathname)) return { json: { data: [{ id: 'ah', name: 'Albert Heijn' }, { id: 'jumbo', name: 'Jumbo' }], meta: {} } };
        const w = url.searchParams.get('retailer');
        if (hoe[w] !== 'goed') return hoe[w](url);
        return { json: { data: DEALS[w], meta: { generatedAt: '2027-01-05T06:00:00Z', source: 'KoopWizer', canonical: 'https://www.koopwizer.com/aanbiedingen/' + w, page: 1, total: DEALS[w].length, totalPages: 1, nextUrl: null } } };
      };
    };
    const status = function (a, w) { return a.tekst('[data-bron="' + w + '"] dd'); };
    const VIER = 'AH | Penne | 500 g | normaal €1,60 | 1+1 gratis\nJumbo | Paprika | 1 stuk | normaal €0,89 | 3 voor €2,00\nAH | Kikkererwten | 400 g | van €1,09 voor €0,79\nJumbo | Passata | 500 ml | €1,80 | 2e halve prijs';

    const a = breid(await apparaat('laptop', LAPTOP));
    a.prijsbron = bron({ ah: 'goed', jumbo: function () { return { status: 503, json: {} }; } });

    await stap('P01 T11 Jumbo is uit, AH werkt door. Dubbele en verlopen regels tellen niet mee', async function () {
      await a.eigen('Voorraad en bon');
      await a.p.locator('[data-bron="ah"][data-soort="online"]').waitFor();
      eis(/^2 aanbiedingen online opgehaald om 10:00\./.test(await status(a, 'ah')), await status(a, 'ah'));
      eis(/^Ophalen lukte niet\. KoopWizer heeft een storing\./.test(await status(a, 'jumbo')), await status(a, 'jumbo'));
      await a.p.locator('.prijsbron').scrollIntoViewIfNeeded();
      await a.foto('een-winkel-uit');
      const vraag = a.bronvragen;
      eis(vraag.length >= 3 && vraag.every(function (v) { return v.methode === 'GET' && !v.inhoud && !v.koppen.cookie && !v.koppen.authorization && !v.koppen.referer; }), 'alleen kale GET-vragen');
      eis(vraag.every(function (v) { return /^\/api\/[\w/]+(\?retailer=\w+&page=1&limit=50)?$/.test(v.adres); }), 'geen eigen gegevens in het adres: ' + vraag.map(function (v) { return v.adres; }).join(' '));
      const link = a.p.locator('.prijsbron a', { hasText: 'KoopWizer' });
      gelijk([await link.getAttribute('href'), await link.getAttribute('rel')], ['https://www.koopwizer.com/aanbiedingen/ah', 'noopener noreferrer'], 'bronvermelding');
    });

    await stap('P02 Een opgehaalde aanbieding telt pas mee als jij hem kiest. Wat ontbreekt, staat erbij', async function () {
      await a.zaai({ artikelen: [['ah', 'Passata', 500, 'g', 139], ['jumbo', 'Passata', 500, 'g', 180]], eet: [{ naam: 'Soep', dagen: 1, ingredienten: [['Passata', 900, 'g']] }], menu: {}, budget: 2000 });
      const b = function () { return a.p.locator('[data-bedrag]').allInnerTexts().then(function (l) { return l.map(cent); }); };
      gelijk(await b(), [278, 278, 360], 'zonder actie');
      await a.klik('opgehaald');
      const d = a.p.locator('dialog').last();
      eis(await a.op('bewaar').isDisabled(), 'er staat niets vooraf aan');
      const kik = await d.locator('.actieregel', { hasText: 'Kikkererwten' }).innerText();
      eis(/inhoud/i.test(kik), 'onbekend gewicht: ' + kik);
      await d.locator('.actieregel', { hasText: 'Passata' }).getByRole('checkbox').first().check();
      await d.locator('.actieregel', { hasText: 'Passata' }).locator('[data-focus^="vervang-"]').click();
      await a.foto('opgehaald');
      await a.klik('bewaar');
      await a.toast('Prijs bewaard');
      gelijk(await b(), [139, 139, 360], '1+1 gratis verandert de bon');
      eis(/KoopWizer/.test(await a.tekst('.prijzen, #scherm-bon')), 'de bron staat bij de prijs');
    });

    await stap('P03 429 en een traag antwoord: we wachten zoals gevraagd en houden wat er al was', async function () {
      a.prijsbron = bron({ ah: function () { return { status: 429, koppen: { 'Retry-After': '1800' }, json: {} }; }, jumbo: 'goed' });
      await a.c.clock.setSystemTime(new Date('2027-01-06T10:00:00+01:00'));
      await a.klik('ververs');
      await a.p.locator('[data-bron="jumbo"][data-soort="online"]').waitFor();
      await a.p.locator('[data-bron="ah"][data-soort="eerder"]').waitFor();
      const s = await status(a, 'ah');
      eis(/^2 aanbiedingen eerder opgehaald op/.test(s) && /10:30/.test(s), s);
      const n = a.bronvragen.length;
      await a.klik('ververs');
      await a.p.waitForTimeout(400);
      eis(a.bronvragen.slice(n).every(function (v) { return !/retailer=ah/.test(v.adres); }), 'niet opnieuw bij AH vóór 10:30');
      await a.c.clock.setSystemTime(new Date('2027-01-05T10:00:00+01:00'));
    });

    await stap('P04 T11 De vier voorbeeldregels plakken, periode invullen en de echte bon verandert', async function () {
      const b = breid(await apparaat('plakken', telefoon));
      await b.eigen('Voorraad');
      await b.zaai({ artikelen: [['ah', 'Penne', 500, 'g', 160], ['jumbo', 'Penne', 500, 'g', 150]], eet: [{ naam: 'Pasta voor velen', dagen: 1, ingredienten: [['Penne', 1000, 'g']] }], menu: {}, budget: 2000 });
      const vrij = async function () { return cent(await b.tekst('[data-bedrag="vrij"]')); };
      gelijk(await vrij(), 300, 'vóór de actie: 2 × € 1,50 bij Jumbo');
      await b.klik('plak');
      await b.p.locator('dialog textarea').fill(VIER + '\nAH | Mysterieproduct in de bonus');
      await b.p.getByLabel('Geldig van').fill('2027-01-04');
      await b.p.getByLabel('Geldig t/m').fill('2027-01-10');
      await b.klik('lees');
      const t = recht(await b.p.locator('dialog').last().innerText());
      ['500 g, normaal € 1,60, 1+1 gratis', '1 stuk, normaal € 0,89, 3 voor € 2,00', '400 g, normaal € 1,09, nu € 0,79', '500 g, normaal € 1,80, tweede halve prijs'].forEach(function (x) { eis(t.includes(x), 'ontbreekt: ' + x + ' in ' + t); });
      gelijk(recht(await b.op('bewaar').innerText()), 'Bewaar 4 prijzen', 'vier staan klaar, de onduidelijke niet');
      await b.foto('nakijken');
      await b.klik('bewaar');
      await b.toast('4 prijzen bewaard');
      gelijk(await vrij(), 160, 'na de actie: 1+1 gratis bij AH');
      // Zet de actie uit: dan geldt de gewone prijs weer.
      await b.klik('mijn');
      await b.p.locator('dialog .actieregel', { hasText: 'Penne' }).getByRole('checkbox').first().click();
      await b.p.waitForTimeout(150);
      await b.sluit();
      gelijk(await vrij(), 300, 'actie uitgezet');
      await b.klik('mijn');
      await b.p.locator('dialog .actieregel', { hasText: 'Penne' }).getByRole('checkbox').first().click();
      await b.p.waitForTimeout(150);
      await b.sluit();
      gelijk(await vrij(), 160, 'actie weer aan');
      await b.c.close();
    });

    await stap('P05 T11 Volledig offline opnieuw openen: prijzen, bon en eerder opgehaalde aanbiedingen staan er nog. Een week later zijn ze verlopen', async function () {
      await a.p.evaluate(function () { return navigator.serviceWorker.ready; });
      const voor = await a.p.locator('[data-bedrag]').allInnerTexts();
      await a.zetOffline(true);
      await a.herlaad();
      await a.p.locator('#bon-totaal').waitFor();
      gelijk((await a.p.locator('[data-bedrag]').allInnerTexts()), voor, 'zelfde bon offline');
      eis(/aanbieding/.test(await status(a, 'ah')), await status(a, 'ah'));
      await a.foto('offline');
      await a.c.clock.setSystemTime(new Date('2027-01-19T10:00:00+01:00'));
      await a.herlaad();
      await a.scherm('Voorraad en bon');
      await a.p.locator('[data-bron="ah"]').waitFor();
      await a.p.waitForTimeout(300);
      const s = await status(a, 'ah');
      eis(/verlopen/.test(s) && !/online opgehaald/.test(s), 'verlopen cache: ' + s);
      eis(!(await a.op('opgehaald').count()), 'verlopen aanbiedingen kun je niet meer kiezen');
      await a.zetOffline(false);
      await a.c.close();
    });

    await stap('P07 Eén prijs bij Albert Heijn zelf invullen: met een link naar de site van de winkel. De app zoekt daar zelf niet', async function () {
      const b = breid(await apparaat('zoeken', telefoon));
      b.prijsbron = bron({ ah: 'goed', jumbo: 'goed' });
      await b.eigen('Voorraad');
      await b.zaai({ eet: [{ naam: 'Pasta', dagen: 1, ingredienten: [['Penne', 500, 'g']] }], menu: {}, budget: 2000 });
      const n = b.bronvragen.length;
      await b.p.getByRole('button', { name: 'Vul prijs in voor Penne bij AH' }).click();
      const link = b.p.locator('dialog a', { hasText: 'Zoek penne bij AH' });
      gelijk([await link.getAttribute('href'), await link.getAttribute('target'), /noreferrer/.test(await link.getAttribute('rel'))], ['https://www.ah.nl/zoeken?query=Penne', '_blank', true], 'je opent de winkel zelf');
      await b.p.getByLabel('Naam op de verpakking').fill('AH Penne');
      await b.p.getByLabel('Prijs', { exact: true }).fill('0,95');
      await b.p.getByLabel('Inhoud van een pak').fill('500');
      await b.foto('zelf-invullen');
      await b.dlg('Bewaar').click();
      await b.toast('Prijs bewaard');
      gelijk(cent(await b.tekst('[data-bedrag="ah"]')), 95, 'de bon rekent ermee');
      await b.p.getByRole('button', { name: 'Prijs van Penne bij AH wijzigen, 500 g' }).click();
      await b.p.getByLabel('Prijs', { exact: true }).fill('1,25');
      await b.dlg('Bewaar').click();
      await b.p.locator('.prijs-eigen', { hasText: '1,25' }).waitFor(); // de melding van net kan er nog staan
      await b.p.getByRole('button', { name: 'Vul prijs in voor Penne bij Jumbo' }).click();
      gelijk(await b.p.locator('dialog a', { hasText: 'Zoek penne bij Jumbo' }).getAttribute('href'), 'https://www.jumbo.com/producten/?searchType=keyword&searchTerms=Penne');
      await b.sluit();
      gelijk([b.bronvragen.length, b.lijstvragen.length], [n, 0], 'niets opgezocht');
      await b.c.close();
    });

    await stap('P06 T30 De browser blokkeert de prijsbron: voorbeeldweek, plakken, bewaarde prijzen, schuiven en plannen werken door', async function () {
      const b = breid(await apparaat('geblokkeerd', LAPTOP)); // prijsbron null: elke vraag wordt afgebroken
      await b.status('Voorbeeld');
      await b.p.locator('#telling').waitFor();
      gelijk(await b.p.locator('[data-bedrag]').allInnerTexts().then(function (l) { return l.map(cent); }), [2942, 3043, 3257], 'voorbeeldweek');
      eis(!b.bronvragen.length, 'het voorbeeld vraagt niets op');
      await b.eigen('Voorraad en bon');
      await b.p.locator('[data-bron="ah"][data-soort="fout"]').waitFor();
      for (const w of ['ah', 'jumbo']) eis(/^Ophalen lukte niet\. Je browser kan KoopWizer niet bereiken\./.test(await status(b, w)), await status(b, w));
      await b.p.locator('.prijsbron').scrollIntoViewIfNeeded();
      await b.foto('geblokkeerd');
      await b.zaai({ prijzen: true, budget: 3000 });
      await b.klik('plak');
      await b.p.locator('dialog textarea').fill('AH | Penne | 500 g | normaal €1,60 | 1+1 gratis');
      await b.klik('lees');
      await b.klik('bewaar');
      await b.toast('Prijs bewaard');
      await b.scherm('Weekmenu');
      await b.knop('Alleen avondeten').click();
      const rust = function () { return b.p.waitForFunction(function () { return !document.querySelector('.zoekt') && !/We zoeken nog verder|We rekenen/.test(document.getElementById('scherm-menu').innerText); }, null, { timeout: 20000 }); };
      await b.p.waitForTimeout(300); await rust();
      await b.p.locator('.prioriteiten-knop').click();
      await b.p.waitForTimeout(300); await rust();
      await b.p.locator('#prio-kosten').fill('60');
      await b.p.waitForTimeout(300); await rust();
      await b.klik('voorstel-toepassen');
      await b.toast('Weekmenu bijgewerkt');
      eis(await b.p.locator('.maal .maal-naam').count() > 0, 'er staat een menu');
      eis(cent(await b.tekst('[data-bedrag="vrij"]')) > 0, 'met een bon');
      await b.herlaad();
      eis(cent(await b.tekst('[data-bedrag="vrij"]')) > 0, 'prijzen blijven na herladen');
      await b.c.close();
    });
  }

  // ==================== Prijzen van AH en Jumbo ophalen voor het hele menu ====================

  if (DEEL === 'zoeken') {
    const NU = '2027-01-05';
    const lees = function (naam) { return JSON.parse(fs.readFileSync(path.join(ROOT, 'prijzen', naam), 'utf8')); };
    const ECHT = { ah: lees('producten-ah.json'), jumbo: lees('producten.json') };
    const SAMEN = ECHT.ah.length + ECHT.jumbo.length;
    const maandag = function (dag) { const d = new Date(dag); return new Date(d - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10); };
    /**
     * De vaste productlijsten met verzonnen prijzen: elk pak kost 1 cent per 5 gram of ml, of 25 cent per stuk, met minstens 50 cent.
     * AH is 10 cent goedkoper bij producten die met een a tot en met k beginnen, en anders 10 cent duurder. actie: { ah of jumbo: product }.
     */
    const lijst = function (winkel, o) {
      const x = Object.assign({ dag: NU, plus: 0, actie: {}, zonder: [] }, o);
      return { vorm: 1, winkel: winkel, gemaakt: x.dag + 'T04:23:00.000Z', producten: ECHT[winkel].filter(function (r) { return x.zonder.indexOf(r.voor) === -1; }).map(function (r) {
        const pagina = r.pagina || 'wi' + r.nummer;
        const p = { voor: r.voor, pagina: pagina, naam: 'Proef ' + r.voor.toLowerCase() + ' ' + (r.nummer || /\d+[A-Z]+$/.exec(pagina)[0]) + ' ' + r.inhoud + ' ' + r.eenheid, inhoud: r.inhoud, eenheid: r.eenheid,
          cent: Math.max(50, Math.round(r.eenheid === 'stuks' ? r.inhoud * 25 : r.inhoud / 5)) + x.plus + (winkel === 'jumbo' ? 0 : /^[a-k]/i.test(r.voor) ? -10 : 10), gezien: winkel === 'ah' ? maandag(x.dag) : x.dag };
        if (r.ongeveer) p.ongeveer = true;
        if (x.actie[winkel] === r.voor) p.acties = [{ tekst: '1 + 1 gratis', van: '2027-01-04', tm: '2027-01-10', online: false }];
        return p;
      }) };
    };
    const winkelt = function (a) {
      a.uitslag = function () { return a.p.locator('dialog [data-focus="neem-over"], dialog [data-focus="opnieuw"]').first().waitFor({ timeout: 20000 }); };
      a.rekenklaar = async function () { await a.p.waitForTimeout(300); await a.p.waitForFunction(function () { return document.querySelector('.voorstel') && !document.querySelector('.zoekt') && !/We zoeken nog verder|We rekenen/.test(document.getElementById('scherm-menu').innerText); }, null, { timeout: 20000 }); };
      a.winkelprijzen = function () { return a.p.evaluate(function () { return FE.gegevens.keuken.levend(FE.app.eigen.stand, 'winkelproduct').map(function (r) { return [r.velden.winkel, r.velden.naam, r.velden.prijs.cent, r.velden.bron]; }); }); };
      a.zelf = function (naam, winkel, cent, bron, link) { return a.p.evaluate(function (x) { return FE.app.wijzig(function (blad) {
        const i = FE.gegevens.ingredienten.PER_ID.get(FE.kern.soorten.ingredientId(x.naam));
        return blad.voerUit(FE.gegevens.aanbiedingen.bewaar(blad.stand, [{ winkel: x.winkel, naam: 'Mijn ' + x.naam.toLowerCase(), ingredientId: i.id, inhoud: { aantal: 500, eenheid: i.eenheid }, prijs: { cent: x.cent, per: 'verpakking', soort: 'normaal' }, regel: null, bron: x.bron, link: x.link, gezien: '2026-11-10' }], FE.app.vandaag(), false));
      }); }, { naam: naam, winkel: winkel, cent: cent, bron: bron, link: link || null }); };
      return a;
    };

    await stap('P08 Een week zonder prijzen: één knop haalt ze op, jij kijkt ze na, en daarna staat er een echt bedrag op het voorstel en de bon', async function () {
      const a = winkelt(breid(await apparaat('telefoon', telefoon)));
      a.prijslijst = function (w) { return { json: lijst(w, { actie: { jumbo: 'Tomatenblokjes', ah: 'Penne' } }) }; };
      gelijk(await a.p.locator('[data-focus="zoek-prijzen"]').count(), 0, 'in de voorbeeldweek staat de knop niet');
      await a.eigen('Weekmenu');
      await a.zelf('Havermout', 'jumbo', 45, 'zelf');
      await a.knop('Hele week').click();
      await a.rekenklaar();
      gelijk([await a.tekst('#voorstel-bedrag'), /Van \d+ producten is de prijs nog niet bekend\. Dit is dus geen totaal\./.test(await a.tekst('.voorstel')), a.lijstvragen.length], ['Nog niet compleet', true, 0], 'geen bedrag, en niets gevraagd zonder tik');
      await a.p.locator('.voorstel [data-focus="zoek-prijzen"]').click();
      await a.uitslag();
      const v = a.lijstvragen;
      gelijk(v.map(function (x) { return [x.adres.split('/prijzen/').pop(), x.adres.startsWith('https://raw.githubusercontent.com/kamelenhockey/fridge-economics-fase-1-google-sheets-koppeling/prijzen/'), x.methode, x.inhoud, x.koppen.cookie, x.koppen.referer]; }).sort(), [['ah.json', true, 'GET', null, undefined, undefined], ['jumbo.json', true, 'GET', null, undefined, undefined]], 'één verzoek per winkel, en niets over jou');
      const t = await a.tekst('dialog');
      eis(/^Prijzen van AH en Jumbo Sluit AH Prijzen van deze week, verzameld door AH Prijsindex\. Jumbo Prijzen van vandaag, van Jumbo\.com, gelezen om 05\.23 uur\. Goedkoopst per kilo, liter of stuk: AH bij \d+ en Jumbo bij \d+ producten\./.test(t), t.slice(0, 400));
      eis(/Je eigen prijs blijft staan voor havermout bij Jumbo\./.test(t) && /In jouw winkel kan een prijs anders zijn\. Tik dan bij Boodschappen op het bedrag en verbeter het\. Jouw prijs blijft daarna staan\. AH Prijsindex is geen site van Albert Heijn\./.test(t) && !/Niet in de lijst|oude prij/.test(t), 'eigen prijs en bron: ' + t.slice(-600));
      const bron = a.p.locator('dialog a', { hasText: 'AH Prijsindex' });
      gelijk([await bron.getAttribute('href'), await bron.getAttribute('target'), /noreferrer/.test(await bron.getAttribute('rel'))], ['https://ahprijsindex.nl/', '_blank', true], 'de bron staat erbij');
      await a.foto('prijzen-uitslag');
      // Penne is per kilo het goedkoopst bij Jumbo, behalve als je met je Bonuskaart 1+1 gratis krijgt.
      const penne = async function () { return a.p.locator('[data-product="ingredient:penne"] .prijskeuze-vak').evaluateAll(function (l) { return l.filter(function (x) { return x.querySelector('.laagst'); }).map(function (x) { return [x.dataset.winkel, x.innerText.replace(/\s+/g, ' ').trim()]; }); }); };
      const zonder = await penne();
      gelijk(zonder.map(function (x) { return x[0]; }), ['jumbo'], 'zonder kaart telt de Bonus niet');
      await a.op('bonuskaart').click();
      const met = await penne();
      eis(met.length === 1 && met[0][0] === 'ah' && /Aanbieding: 1 \+ 1 gratis, 4 jan t\/m 10 jan\. Dan € \d,\d\d per kilo/.test(met[0][1]), 'met kaart: ' + JSON.stringify(met));
      await a.p.locator('[data-product="ingredient:penne"]').scrollIntoViewIfNeeded();
      await a.foto('prijzen-penne');
      const over = async function () { return Number(/Neem (\d+) prijzen over/.exec(await a.op('neem-over').innerText())[1]); };
      const alles = await over();
      gelijk(alles, ECHT.ah.length + ECHT.jumbo.filter(function (r) { return r.voor !== 'Havermout'; }).length, 'alle maten bij beide winkels, behalve wat je zelf invulde');
      await a.p.locator('.prijskeuze-vak input').first().uncheck();
      gelijk(await over(), alles - 1, 'één vinkje eraf');
      await a.p.locator('.prijskeuze-vak input').first().check();
      await a.klik('neem-over');
      await a.weg();
      await a.toast(alles + ' prijzen overgenomen');
      await a.rekenklaar();
      const bedrag = cent(await a.tekst('#voorstel-bedrag'));
      eis(bedrag > 0 && !(await a.p.locator('.voorstel [data-focus="zoek-prijzen"]').count()), 'het voorstel is opnieuw berekend, nu met een bedrag: ' + await a.tekst('.voorstel'));
      await a.klik('voorstel-toepassen');
      await a.toast('Weekmenu bijgewerkt');
      const drie = [cent(await a.tekst('[data-bedrag="vrij"]')), cent(await a.tekst('[data-bedrag="ah"]')), cent(await a.tekst('[data-bedrag="jumbo"]'))];
      eis(drie[0] === bedrag && drie[1] > bedrag && drie[2] > bedrag, 'drie echte bedragen, en vrij kiezen is het goedkoopst: ' + drie);
      const bon = await a.tekst('.vak-bon');
      eis(new RegExp('€ \\d+,\\d\\d goedkoper dan alles bij ' + (drie[1] < drie[2] ? 'AH' : 'Jumbo')).test(bon) && /Prijzen van AH volgens AH Prijsindex, uit de week van maandag 4 jan\./.test(bon) && /Prijzen van Jumbo\.com van dinsdag 5 jan\./.test(bon) && !/ontbreken|telt niet mee: alleen met/.test(bon), bon.slice(-700));
      await a.p.locator('.vak-bon').scrollIntoViewIfNeeded();
      await a.foto('prijzen-bon');
      gelijk(await a.p.evaluate(function () { return FE.gegevens.keuken.kaarten(FE.app.eigen.stand); }), { ahBonus: true, jumboExtras: false }, 'je Bonuskaart is bewaard');
      gelijk((await a.winkelprijzen()).filter(function (x) { return x[1] === 'Mijn havermout'; }), [['jumbo', 'Mijn havermout', 45, 'zelf']], 'je eigen prijs is niet veranderd');
      await a.herlaad();
      gelijk(cent(await a.tekst('[data-bedrag="vrij"]')), bedrag, 'na herladen staan de prijzen er nog');
      await a.c.close();
    });

    await stap('P09 Een week later: je ziet alleen wat veranderde, niets komt dubbel en de bon zegt van welke dag de prijzen zijn', async function () {
      const a = winkelt(breid(await apparaat('laptop', LAPTOP)));
      let nu = function (w) { return lijst(w); };
      a.prijslijst = function (w) { return { json: nu(w) }; };
      await a.eigen('Voorraad en bon');
      await a.zaai({ menu: { 'di-diner': 'penne-tomaat', 'wo-diner': 'penne-tomaat' }, budget: 3000 });
      await a.p.locator('.vak-bon').getByRole('button', { name: 'Haal prijzen op' }).click();
      await a.uitslag();
      await a.klik('neem-over');
      await a.weg();
      const eerst = await a.winkelprijzen();
      gelijk([eerst.length, eerst.every(function (x) { return x[3] === x[0]; })], [SAMEN, true]);
      const bedrag = cent(await a.tekst('[data-bedrag="jumbo"]'));
      // Nog eens: niets veranderd.
      await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click();
      await a.uitslag();
      gelijk([/Je prijzen kloppen nog\./.test(await a.tekst('dialog')), await a.op('neem-over').innerText()], [true, 'Klaar']);
      await a.klik('neem-over');
      await a.weg();
      // Negen dagen later is alleen de penne duurder.
      await a.c.clock.fastForward(9 * 24 * 3600000);
      await a.herlaad();
      await a.scherm('Voorraad');
      eis(/Je prijzen: AH uit de week van maandag 4 jan, Jumbo van dinsdag 5 jan\./.test(await a.tekst('.prijsbron')), await a.tekst('.prijsbron'));
      nu = function (w) { const l = lijst(w, { dag: '2027-01-14' }); l.producten.forEach(function (p) { if (w === 'jumbo' && p.voor === 'Penne') p.cent += 40; }); return l; };
      await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click();
      await a.uitslag();
      const t = await a.tekst('dialog');
      eis(/Voor 1 product is iets veranderd\./.test(t) && /was bij jou € \d,\d\d/.test(t) && /51 producten hebben nog dezelfde prijs/.test(t), t.slice(0, 600));
      await a.foto('prijzen-later');
      const n = ECHT.jumbo.filter(function (r) { return r.voor === 'Penne'; }).length;
      gelijk(recht(await a.op('neem-over').innerText()), 'Neem ' + n + (n === 1 ? ' prijs' : ' prijzen') + ' over');
      await a.klik('neem-over');
      await a.weg();
      const later = await a.winkelprijzen();
      gelijk([later.length, later.filter(function (x) { return !eerst.some(function (y) { return y[1] === x[1] && y[2] === x[2]; }); }).length], [SAMEN, n], 'niets dubbel, alleen de penne van Jumbo anders');
      eis(/Je prijzen: AH uit de week van maandag 11 jan, Jumbo van donderdag 14 jan\./.test(await a.tekst('.prijsbron')), 'ook wat gelijk bleef, is nu weer nagekeken');
      eis(bedrag > 0, 'bedrag');
      await a.c.close();
    });

    await stap('P10 De prijslijst komt niet, te laat of kapot, of er mist een product: de app zegt het en verzint niets', async function () {
      const a = winkelt(breid(await apparaat('haper', telefoon)));
      await a.eigen('Boodschappen');
      await a.zaai({ menu: { 'di-diner': 'penne-tomaat', 'wo-diner': 'penne-tomaat' }, budget: 3000 });
      const knop = a.p.locator('#scherm-lijst, #scherm-boodschappen').getByRole('button', { name: 'Haal prijzen op' }).first();
      await knop.waitFor();
      await a.foto('prijzen-lijst');
      await knop.click();
      await a.uitslag();
      eis(/^Geen prijzen gevonden Sluit De prijslijst is niet te bereiken\. Misschien ben je offline\. Probeer het later nog eens, of vul de prijzen zelf in\./.test(await a.tekst('dialog')), await a.tekst('dialog'));
      await a.foto('prijzen-weg');
      a.prijslijst = function () { return { status: 404, tekst: 'x' }; };
      await a.klik('opnieuw');
      await a.p.locator('dialog', { hasText: 'De prijslijst is er nu niet.' }).waitFor();
      a.prijslijst = function () { return { tekst: '<html>oeps</html>' }; };
      await a.klik('opnieuw');
      await a.p.locator('dialog', { hasText: 'De prijslijst is niet goed te lezen.' }).waitFor();
      gelijk(await a.winkelprijzen(), [], 'niets verzonnen');
      // Sluiten terwijl hij nog bezig is, verandert niets.
      a.prijslijst = function (w) { return { json: lijst(w), ms: 600 }; };
      await a.klik('opnieuw');
      await a.p.locator('dialog', { hasText: 'We halen de prijzen op…' }).waitFor();
      await a.sluit();
      await a.p.waitForTimeout(900);
      gelijk([await a.winkelprijzen(), await a.p.locator('dialog[open]').count()], [[], 0]);
      // Een product mist: de rest gaat mee, maar er komt geen totaal.
      a.prijslijst = function (w) { return { json: lijst(w, { zonder: ['Penne'], dag: w === 'ah' ? '2026-12-22' : '2026-12-29' }) }; };
      await knop.click();
      await a.uitslag();
      const t = await a.tekst('dialog');
      eis(/Niet in de lijst: penne\. Vul die prijs zelf in bij Voorraad en bon\./.test(t) && /AH Prijzen uit de week van maandag 21 dec, verzameld door AH Prijsindex\. Dat is een tijd geleden\. De prijs in de winkel kan nu anders zijn\. Jumbo Prijzen van dinsdag 29 dec, van Jumbo\.com\. Dat is een tijd geleden\./.test(t), t.slice(0, 300) + ' … ' + t.slice(-500));
      await a.klik('neem-over');
      await a.weg();
      await a.scherm('Voorraad');
      gelijk(cent(await a.tekst('[data-bedrag="vrij"]')), null, 'nog geen totaal, want de penne ontbreekt');
      // Zonder internet: de vorige lijst, met de melding erbij.
      await a.zetOffline(true);
      await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click();
      await a.uitslag();
      eis(/De prijslijst is niet te bereiken\. Misschien ben je offline\. Dit zijn de prijzen die je eerder ophaalde\./.test(await a.tekst('dialog')), await a.tekst('dialog'));
      await a.klik('neem-over');
      await a.weg();
      await a.zetOffline(false);
      // Alleen Jumbo komt binnen: van AH zie je de vorige lijst, met de melding erbij.
      a.prijslijst = function (w) { return w === 'ah' ? { status: 503, tekst: 'x' } : { json: lijst(w) }; };
      await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click();
      await a.uitslag();
      const half = await a.tekst('dialog');
      eis(/AH: de prijslijst is er nu niet\. Dit zijn de prijzen die je eerder ophaalde\./.test(half) && /Jumbo Prijzen van vandaag, van Jumbo\.com, gelezen om 05\.23 uur\./.test(half) && !/Jumbo: de prijslijst/.test(half), half.slice(0, 500));
      await a.foto('prijzen-half');
      await a.sluit();
      a.prijslijst = function (w) { return { json: lijst(w) }; };
      await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click();
      await a.uitslag();
      await a.klik('neem-over');
      await a.weg();
      eis(cent(await a.tekst('[data-bedrag="vrij"]')) > 0, 'nu wel een bedrag');
      await a.c.close();
    });

    await stap('P11 Prijzen ophalen op de laptop, met Google gekoppeld: op de telefoon staat dezelfde bon, zonder daar iets op te halen', async function () {
      const lap = winkelt(breid(await apparaat('lap', LAPTOP)));
      const tel = winkelt(breid(await apparaat('tel', telefoon)));
      lap.prijslijst = tel.prijslijst = function (w) { return { json: lijst(w) }; };
      await lap.eigen();
      await lap.zaai({ menu: { 'di-diner': 'penne-tomaat', 'wo-diner': 'penne-tomaat' }, budget: 3000 });
      await lap.knop('Koppel Google Sheets').click();
      await lap.knop('Kies mijn Google-account').click();
      await lap.knop('Maak mijn privéspreadsheet').click();
      await lap.dlg('Zet mijn gegevens in Google').click();
      await lap.status('Bijgewerkt om');
      if (await lap.knop('Sluit').count()) await lap.knop('Sluit').click();
      await lap.scherm('Voorraad');
      await lap.p.locator('[data-focus="zoek-prijzen"]:visible').first().click();
      await lap.uitslag();
      await lap.klik('neem-over');
      await lap.weg();
      await lap.verstuurd();
      const bon = async function (a) { return a.p.locator('[data-bedrag]').allInnerTexts().then(function (l) { return l.map(cent); }); };
      const hier = await bon(lap);
      eis(hier[0] > 0 && hier[1] > 0 && hier[2] > 0, 'bedragen op de laptop: ' + hier);
      await tel.eigen('Voorraad');
      await tel.knop('Koppel Google Sheets').tap();
      await tel.knop('Kies mijn Google-account').tap();
      await tel.status('Bijgewerkt om');
      if (await tel.knop('Sluit').count()) await tel.knop('Sluit').tap();
      await tel.p.waitForFunction(function (n) { return FE.gegevens.keuken.levend(FE.app.eigen.stand, 'winkelproduct').length === n; }, SAMEN, { timeout: 20000 });
      gelijk([await bon(tel), tel.lijstvragen.length], [hier, 0], 'telefoon');
      await lap.c.close();
      await tel.c.close();
    });

    await stap('P12 Overstappen van versie 4.1: oude prijzen van KoopWizer maken plaats voor nieuwe. Wat je zelf invulde blijft', async function () {
      const a = winkelt(breid(await apparaat('overstap', telefoon)));
      a.prijslijst = function (w) { return { json: lijst(w, { zonder: w === 'ah' ? ['Rijst'] : [] }) }; };
      await a.eigen('Voorraad');
      await a.zaai({ menu: { 'di-diner': 'penne-tomaat' }, budget: 3000 });
      await a.zelf('Penne', 'ah', 70, 'koopwizer', 'https://www.ah.nl/producten/product/wi1/penne');
      await a.zelf('Rijst', 'ah', 90, 'schatting', 'https://www.ah.nl/producten/product/wi2/rijst');
      await a.zelf('Tofu', 'ah', 199, 'zelf');
      await a.zelf('Penne', 'jumbo', 60, 'koopwizer', 'https://www.jumbo.com/producten/oude-penne-1ZK');
      const open = async function () { await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click(); await a.uitslag(); };
      await open();
      const t = await a.tekst('dialog');
      eis(/Haal één oude prijs weg De app haalde die eerder op, maar heeft er nu geen nieuwe prijs voor\./.test(t) && /Je eigen prijs blijft staan voor tofu bij AH\./.test(t), t.slice(-600));
      await a.op('rest-weg').scrollIntoViewIfNeeded();
      await a.foto('prijzen-overstap');
      await a.klik('neem-over');
      await a.weg();
      const n = ECHT.jumbo.length + ECHT.ah.filter(function (r) { return r.voor !== 'Rijst' && r.voor !== 'Tofu'; }).length;
      const na = await a.winkelprijzen();
      gelijk(na.filter(function (x) { return x[3] !== x[0]; }), [['ah', 'Mijn tofu', 199, 'zelf']], 'alleen je eigen prijs is nog van jou');
      gelijk(na.length, n + 1);
      await a.toast(n + ' prijzen overgenomen');
      await open();
      eis(!/oude prijs|oude prijzen/.test(await a.tekst('dialog')), 'de tweede keer staat het er niet meer');
      await a.sluit();
      await a.c.close();
    });

    await stap('P13 Is er een prijs veranderd, dan meldt de app dat vanzelf op je menu en je boodschappen. Er verandert niets tot jij het overneemt', async function () {
      const a = winkelt(breid(await apparaat('melding', telefoon)));
      let nu = function (w) { return lijst(w); };
      a.prijslijst = function (w) { const j = nu(w); return j ? { json: j } : { status: 404, tekst: 'x' }; };
      const melding = a.p.locator('[data-nieuws]:visible');
      await a.eigen('Voorraad');
      await a.zaai({ menu: { 'di-diner': 'penne-tomaat', 'wo-diner': 'penne-tomaat' }, budget: 3000 });
      await a.herlaad();
      await a.p.waitForTimeout(500);
      gelijk([a.lijstvragen.length, await melding.count()], [0, 0], 'nog nooit prijzen opgehaald: dan kijkt de app ook niet vanzelf');
      // Eerst is alleen de lijst van Jumbo er, net als bij de start van versie 4.3.
      nu = function (w) { return w === 'jumbo' ? lijst(w) : null; };
      await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click();
      await a.uitslag();
      await a.klik('neem-over');
      await a.weg();
      gelijk(await melding.count(), 0, 'net overgenomen, dus niets te melden');
      const eerst = cent(await a.tekst('[data-bedrag="jumbo"]'));
      // Dezelfde dag wordt de penne duurder, en de lijst van AH is er nu ook.
      nu = function (w) { const l = lijst(w); l.producten.forEach(function (p) { if (w === 'jumbo' && p.voor === 'Penne') p.cent += 40; }); return l; };
      await a.herlaad();
      await melding.first().waitFor();
      const n = ECHT.jumbo.filter(function (r) { return r.voor === 'Penne'; }).length;
      const tekst = (n === 1 ? 'Eén prijs is' : n + ' prijzen zijn') + ' veranderd sinds je ze overnam. Er staan ook ' + ECHT.ah.length + ' nieuwe prijzen van AH klaar. Bekijk nieuwe prijzen';
      gelijk([recht(await melding.innerText()), cent(await a.tekst('[data-bedrag="jumbo"]'))], [tekst, eerst], 'wel een melding, nog geen andere bon');
      await a.foto('nieuws-voorraad');
      for (const scherm of ['Boodschappen', 'Weekmenu']) {
        await a.scherm(scherm);
        gelijk([await melding.count(), recht(await melding.innerText())], [1, tekst], scherm);
        eis(await a.p.evaluate(function () { return document.documentElement.scrollWidth <= innerWidth; }), 'past op het scherm');
        await melding.evaluate(function (e) { e.scrollIntoView({ block: 'center' }); });
        await a.foto('nieuws-' + scherm.toLowerCase());
      }
      await melding.getByRole('button').click();
      await a.uitslag();
      const ah1 = a.p.locator('dialog .prijskeuze-vak[data-winkel="ah"] input').first();
      await ah1.uncheck(); // deze wil je niet
      await a.klik('neem-over');
      await a.weg();
      gelijk(await melding.count(), 0, 'overgenomen, dus de melding is weg');
      await a.herlaad();
      await a.p.waitForTimeout(500);
      gelijk([await melding.count(), (await a.winkelprijzen()).length], [0, SAMEN - 1], 'over wat je bewust oversloeg begint de app niet opnieuw');
      await a.scherm('Voorraad');
      eis(cent(await a.tekst('[data-bedrag="jumbo"]')) > eerst, 'nu rekent de bon met de nieuwe prijs');
      // Zonder verbinding of met een kapotte lijst: geen melding en geen fout.
      nu = function () { return null; };
      await a.herlaad();
      await a.p.waitForTimeout(500);
      gelijk(await melding.count(), 0);
      await a.c.close();
    });

    await stap('P14 Je betaalt in de winkel iets anders: de app onthoudt die prijs voor jouw winkel, en jij kunt terug naar de lijstprijs', async function () {
      const a = winkelt(breid(await apparaat('kassa', telefoon)));
      a.prijslijst = function (w) { return { json: lijst(w) }; };
      await a.eigen('Voorraad');
      await a.zaai({ menu: { 'di-diner': 'penne-tomaat' }, budget: 3000 });
      await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click();
      await a.uitslag();
      await a.klik('neem-over');
      await a.weg();
      await a.scherm('Boodschappen');
      await a.klik('kopen');
      const rij = a.p.locator('dialog .kassaregel', { hasText: 'penne' }).first();
      const vak = rij.getByLabel(/^Betaald voor/);
      const was = cent('€ ' + await vak.inputValue());
      gelijk(await a.p.locator('.onthoud').count(), 0, 'zonder ander bedrag wordt er niets gevraagd');
      const geef = async function (c) { await vak.focus(); await a.p.keyboard.press('Control+A'); await a.p.keyboard.type((c / 100).toFixed(2).replace('.', ',')); await a.p.keyboard.press('Tab'); await a.p.waitForTimeout(120); };
      await geef(was * 5);
      gelijk(await a.p.locator('.onthoud').count(), 0, 'een heel ander bedrag is vaak een tikfout');
      await geef(was + 14);
      const euro = function (c) { return '€ ' + (c / 100).toFixed(2).replace('.', ','); };
      const vraag = await a.tekst('.onthoud');
      eis(vraag.startsWith('Onthoud deze prijs van jouw winkel') && vraag.endsWith(': ' + euro(was + 14) + ' per pak. Dat was ' + euro(was) + '.'), vraag);
      await a.p.locator('.onthoud').evaluate(function (e) { e.scrollIntoView({ block: 'center' }); });
      await a.foto('winkelprijs-vraag');
      await a.klik('bevestig');
      await a.weg();
      const mijn = async function () { return (await a.winkelprijzen()).filter(function (x) { return x[3] === 'winkel'; }).map(function (x) { return x[2]; }); };
      gelijk(await mijn(), [was + 14]);
      // Haal je daarna weer prijzen op, dan blijft jouw prijs staan.
      await a.scherm('Voorraad');
      const open = async function () { await a.p.locator('.prijsbron [data-focus="zoek-prijzen"]').click(); await a.uitslag(); };
      await open();
      eis(/Je prijzen kloppen nog\./.test(await a.tekst('dialog')), 'geen nieuws');
      const jouw = a.p.locator('.prijskeuze-vak.van-jou');
      gelijk([await jouw.count(), await jouw.locator('input').isChecked()], [1, false]);
      eis(recht(await jouw.innerText()).endsWith('Jouw prijs van 5 jan blijft staan. Vink aan voor de lijstprijs van ' + euro(was) + '.'), await jouw.innerText());
      await jouw.evaluate(function (e) { e.scrollIntoView({ block: 'center' }); });
      await a.foto('winkelprijs-venster');
      await a.klik('neem-over');
      await a.weg();
      gelijk(await mijn(), [was + 14], 'jouw prijs staat er nog');
      await open();
      await jouw.locator('input').check();
      eis(recht(await jouw.innerText()).endsWith('De lijstprijs vervangt jouw prijs van ' + euro(was + 14) + '.'), await jouw.innerText());
      gelijk(recht(await a.op('neem-over').innerText()), 'Neem 1 prijs over');
      await a.klik('neem-over');
      await a.weg();
      gelijk([await mijn(), (await a.winkelprijzen()).length], [[], SAMEN], 'weer de lijstprijs, niets dubbel');
      await a.c.close();
    });
  }

  // ==================== Voorraad, controle en veranderde plannen ====================

  if (DEEL === 'voorraad') {
    await stap('V01 Veel tegelijk typen, nakijken, plus en min, en datums per verpakking. Dure dingen tellen nooit vanzelf als gratis', async function () {
      const a = breid(await apparaat('invoer', telefoon));
      await a.eigen('Voorraad');
      await a.klik('voorraad-nieuw');
      await a.p.getByLabel('Wat heb je in huis?').fill('200 g penne, 2 paprika’s, halve courgette\nrijst\n6 eieren');
      await a.dlg('Kijk na').click();
      gelijk([await a.p.getByLabel('Hoeveelheid van Penne').inputValue(), await a.p.getByLabel('Hoeveelheid van Paprika').inputValue(), await a.p.getByLabel('Hoeveelheid van Courgette').inputValue(), await a.p.getByLabel('Hoeveelheid van Rijst').inputValue()], ['200', '2', '0,5', ''], 'gelezen');
      eis(/Weet je het niet\? Laat het leeg\./.test(await a.p.locator('dialog').innerText()), 'onbekend mag');
      await a.foto('nakijken');
      await a.p.getByLabel('Hoeveelheid van Paprika').fill('3');
      await a.dlg('Bewaar in voorraad').click();
      await a.weg();
      let s = await a.stand();
      gelijk([s.huis.Penne, s.huis.Paprika, s.huis.Rijst, s.huis.Eieren], [200, 3, 0, 6], 'onbekende rijst telt als nul');
      gelijk(await a.p.locator('.vak-voorraad [data-partij]').count(), 5, 'geen basisproducten zonder jouw vinkje');
      // Twee keer plus is één wijziging van twee.
      const meer = a.p.getByRole('button', { name: 'Meer paprika' });
      await meer.click(); await meer.click();
      await a.p.getByRole('button', { name: 'Minder paprika' }).click();
      await a.p.waitForFunction(function () { return FE.gegevens.keuken.levend(FE.app.eigen.stand, 'voorraadmutatie').length || JSON.stringify(Array.from(FE.app.eigen.stand.records.values()).map(function (r) { return r.velden; })).includes('"aantal":4'); });
      await a.p.waitForTimeout(200);
      gelijk((await a.stand()).huis.Paprika, 4, 'plus en min');
      // Een tweede pak met een andere datum blijft een eigen regel.
      await a.klik('voorraad-nieuw');
      await a.p.getByLabel('Wat heb je in huis?').fill('100 g penne');
      await a.dlg('Kijk na').click();
      await a.klik('meer-0');
      await a.p.getByLabel('Gebruiken t/m').fill('2027-01-09');
      await a.dlg('Bewaar in voorraad').click();
      await a.weg();
      gelijk([await a.p.locator('.vak-voorraad [data-partij]', { hasText: 'Penne' }).count(), (await a.stand()).huis.Penne], [2, 300], 'twee partijen');
      eis(/9 jan/.test(await a.tekst('.vak-voorraad')), 'datum staat erbij');
      await a.foto('voorraad');
      // Basisproducten: alleen wat jij aanvinkt.
      gelijk(await a.p.evaluate(function () { const s = FE.app.eigen.stand; return FE.gegevens.keuken.partijen(s, FE.gegevens.keuken.ingredienten(s)).filter(function (p) { return p.basis; }).length; }), 0, 'niets is stilzwijgend gratis');
      await a.c.close();
    });

    await stap('V02 T36 Acht eieren nodig, dozen van zes, nul tot vier in huis: “Heb je nog minstens twee eieren?” Later verandert niets', async function () {
      const a = breid(await apparaat('eieren', telefoon));
      await a.eigen();
      await a.zaai({ artikelen: [['ah', 'Eieren', 6, 'stuks', 250], ['jumbo', 'Eieren', 6, 'stuks', 260]], eet: [{ naam: 'Omelet', dagen: 1, ingredienten: [['Eieren', 8, 'stuks']] }], menu: {}, budget: 2000, voorraad: [{ naam: 'Eieren', hoeveelheid: { aantal: 0, eenheid: 'stuks', schatting: { tot: 4 } }, plaats: 'koelkast' }] });
      const partij = function () { return a.p.evaluate(function () { const s = FE.app.eigen.stand; const p = FE.gegevens.keuken.partijen(s, FE.gegevens.keuken.ingredienten(s))[0]; return [FE.reken.voorraad.aanwezig(p), p.tot === undefined ? null : FE.reken.voorraad.hooguit(p)]; }); };
      const vraag = a.p.locator('[data-vraag]');
      gelijk([await vraag.count(), await a.nog(), await partij()], [1, 500, [0, 4]], 'één vraag, twee dozen op de lijst');
      eis((await a.tekst('[data-vraag]')).startsWith('Heb je nog minstens twee eieren? Dan hoef je één verpakking minder te kopen. Dat scheelt € 2,50.'), await a.tekst('[data-vraag]'));
      eis(/Dat kost je hooguit € 2,50 extra\./.test(await a.tekst('#controle')), await a.tekst('#controle'));
      await a.foto('vraag');
      const voor = await a.alles();
      // Ook als bewaren even duurt, mag je na het tikken meteen verversen.
      await a.p.evaluate(function () { const o = FE.app.eigen.opslag; const echt = o.zetInstelling; o.zetInstelling = function (k, w) { return new Promise(function (ok) { setTimeout(ok, 300); }).then(function () { return echt(k, w); }); }; });
      await vraag.getByRole('button', { name: /^Later/ }).click();
      await vraag.waitFor({ state: 'detached' });
      gelijk([await a.nog(), await partij(), await a.alles() === voor], [500, [0, 4], true], '“Later” voegt niets toe');
      await a.herlaad();
      gelijk(await vraag.count(), 0, 'zelfde stand, niet opnieuw vragen');
      await a.klik('controleer');
      await vraag.getByRole('button', { name: /^Ja/ }).click();
      await vraag.waitFor({ state: 'detached' });
      await a.p.locator('.bedragen .bon-rij', { hasText: 'Nog te kopen' }).filter({ hasText: '2,50' }).waitFor(); // de bon volgt direct na de voorraad
      gelijk([await a.nog(), await partij()], [250, [2, 4]], 'ja: één doos minder');
      // Drie tot vijf: het antwoord verandert niets aan je boodschappen, dus geen vraag.
      await a.scherm('Voorraad');
      await a.p.locator('.vak-voorraad [data-partij] button', { hasText: 'Eieren' }).first().click();
      await a.p.locator('dialog').getByText('Ongeveer', { exact: true }).click();
      await a.p.getByLabel('Minstens').fill('3');
      await a.p.getByLabel('Hooguit').fill('5');
      await a.dlg('Bewaar').click();
      await a.weg();
      await a.scherm('Boodschappen');
      gelijk([await vraag.count(), await a.nog(), await partij()], [0, 250, [3, 5]], 'drie tot vijf');
      await a.c.close();
    });

    await stap('V03 T37 Diner afgezegd met een lunch eraan. € 12,00 blijft betaald, € 18,00 beschikbaar, vaste diners blijven. Annuleren, toepassen, terugdraaien', async function () {
      const a = breid(await apparaat('plannen', LAPTOP));
      await a.eigen();
      await a.zaai({ prijzen: true, budget: 3000, basis: ['Olijfolie'], menu: { 'di-diner': 'chili-sin-carne', 'wo-lunch': { velden: { wat: 'rest', van: 'di-diner' } }, 'do-diner': { recept: 'penne-tomaat', velden: { vast: true } }, 'vr-diner': { recept: 'nasi-groente', velden: { vast: true } }, 'za-diner': 'noedels-tofu' } });
      await a.klik('kopen');
      const d = a.p.locator('dialog').last();
      const rijen = await d.locator('[data-koop]').count();
      const over = [];
      for (let i = 0; i < rijen; i++) {
        const r = d.locator('[data-koop]').nth(i);
        const naam = await r.locator('.kassatekst strong').innerText();
        if (/^(Penne|Passata)/.test(naam)) { await r.locator('input[inputmode=decimal]').first().fill(over.length ? '2,00' : '10,00'); over.push(naam); } else await r.getByRole('checkbox').first().uncheck();
      }
      gelijk(over.length, 2, 'penne en passata');
      await a.dlg('Bevestig aankoop').click();
      await a.toast('Aankoop bewaard: € 12,00');
      gelijk(await a.betaald(), 1200, 'betaald');
      await a.scherm('Weekmenu');
      const menu = function () { return a.p.evaluate(function () { return FE.gegevens.weekmenu.lees(FE.app.eigen.stand, FE.app.maandag).momenten; }); };
      const voor = await menu();
      const vast = function (m) { return JSON.stringify(['do-diner', 'vr-diner', 'za-diner'].map(function (id) { return m[id]; })); };
      const maak = async function () {
        await a.klik('veranderd');
        await a.klik('s-elders');
        await a.p.locator('dialog select').first().selectOption('di-diner');
        await a.klik('zoek');
        await a.op('toepassen').waitFor({ timeout: 20000 });
        return recht(await a.p.locator('dialog').last().innerText());
      };
      const t1 = await maak();
      gelijk((await a.p.locator('dialog [data-dag]').evaluateAll(function (l) { return l.map(function (x) { return x.dataset.dag; }); })).sort(), ['di-diner', 'wo-lunch'], 'alleen de gewijzigde maaltijden');
      const nogStraks = cent(/Nog te kopen € [\d,]+ (€ [\d,]+)/.exec(t1)[1]);
      const totaal = cent(/Weektotaal € [\d,]+ (€ [\d,]+)/.exec(t1)[1]);
      eis(nogStraks <= 1800 && totaal === nogStraks + 1200, 'nog ' + nogStraks + ', samen ' + totaal);
      eis(/Al betaald[^€]*€ 12,00/.test(t1), 'betaald bedrag staat erbij: ' + t1);
      await a.foto('voor-en-na');
      await a.dlg('Annuleren').click();
      await a.weg();
      gelijk([JSON.stringify(await menu()), (await a.stand()).betaald], [JSON.stringify(voor), 1200], 'annuleren verandert niets');
      const t2 = await maak();
      gelijk(t2, t1, 'zelfde voorstel');
      await a.klik('toepassen');
      await a.weg();
      const na = await menu();
      gelijk([na['di-diner'].wat, na['wo-lunch'].wat, vast(na)], ['elders', 'maken', vast(voor)], 'toegepast');
      eis(na['wo-lunch'].recept, 'de lunch heeft een nieuw gerecht');
      await a.scherm('Boodschappen');
      gelijk([await a.betaald(), await a.nog()], [1200, nogStraks], 'lijst klopt met het voorstel');
      await a.scherm('Weekmenu');
      await a.klik('ongedaan');
      await a.p.waitForFunction(function () { return FE.gegevens.weekmenu.lees(FE.app.eigen.stand, FE.app.maandag).momenten['di-diner'].wat === 'maken'; });
      gelijk([JSON.stringify(await menu()), (await a.stand()).betaald], [JSON.stringify(voor), 1200], 'teruggedraaid');
      await a.c.close();
    });

    await stap('V04 Je voorraad en je plan: in huis, gereserveerd, nog te koop en over. Elk restje krijgt een gerecht', async function () {
      const a = breid(await apparaat('overzicht', telefoon));
      await a.eigen('Voorraad');
      await a.zaai({ prijzen: true, budget: 3000, menu: { 'di-diner': 'penne-tomaat', 'wo-diner': 'groentecurry' }, voorraad: [{ naam: 'Penne', hoeveelheid: { aantal: 200, eenheid: 'g' }, plaats: 'voorraadkast' }, { naam: 'Feta', hoeveelheid: { aantal: 120, eenheid: 'g' }, plaats: 'koelkast', eerstOp: true, gebruikVoor: '2027-01-13' }] });
      await a.klik('voorraad-plan');
      const t = recht(await a.p.locator('dialog').innerText());
      ['In huis', 'Gereserveerd', 'Nog te koop', 'Verwacht over'].forEach(function (x) { eis(t.toLowerCase().includes(x.toLowerCase()), 'ontbreekt: ' + x + ' in ' + t.slice(0, 500)); });
      await a.foto('overzicht');
      await a.sluit();
      await a.klik('restjes');
      const r = recht(await a.p.locator('dialog').innerText());
      eis(/feta/i.test(r) && /€/.test(r), 'feta met een gerecht en wat erbij moet: ' + r.slice(0, 400));
      await a.foto('restjes');
      await a.c.close();
    });

    await stap('V05 De browser mag niets bewaren: een duidelijke waarschuwing, alles werkt deze keer en een reservekopie kan', async function () {
      const a = breid(await apparaat('zonderopslag', Object.assign({ zonderOpslag: true }, telefoon)));
      await a.eigen();
      eis(/bewaar/i.test(await a.tekst('#balk')), 'waarschuwing: ' + await a.tekst('#balk'));
      await a.scherm('Boodschappen');
      await a.zetErop('Melk', '1', 'l');
      await a.budget('25');
      await a.p.waitForTimeout(300);
      eis(/Melk/.test(await a.p.locator('#scherm-lijst').innerText()), 'Melk staat op de lijst');
      await a.foto('waarschuwing');
      const [bestand] = await Promise.all([a.p.waitForEvent('download'), a.p.locator('#balk').getByRole('button', { name: /reservekopie/i }).click()]);
      const k = JSON.parse(require('fs').readFileSync(await bestand.path(), 'utf8'));
      eis(/Melk/.test(JSON.stringify(k)) && /2500/.test(JSON.stringify(k)), 'reservekopie met lijst en budget');
      await a.herlaad();
      eis(!/Melk/.test(await a.p.locator('body').innerText()), 'na herladen is het weg, zoals de waarschuwing zegt');
      await a.c.close();
    });
  }

  // ==================== De winkellijst meenemen ====================

  if (DEEL === 'lijst') {
    const a = breid(await apparaat('telefoon', telefoon));
    await a.eigen();
    await a.zaai(Object.assign({ voorraad: penne(200) }, PASTA));

    await stap('L01 T61 De pastaproef als winkellijst: twee pakken bij AH en twee bij Jumbo voor € 5,90', async function () {
      gelijk([await a.regels('ah'), (await a.regels('jumbo')).sort(), await a.nog()], [['Passata 2 keer 200 g'], ['Passata 200 g', 'Penne 500 g'], 590], 'lijst');
      await vang(a, 'goed', 'goed');
      await a.klik('kopieer-beide');
      await a.toast('Gekopieerd');
      const t = (await gevangen(a)).klembord[0];
      gelijk([t.match(/^(Albert Heijn|Jumbo)$/gm), som(t.match(/^\d+/gm).map(Number)), /https|€/.test(t)], [['Albert Heijn', 'Jumbo'], 4, false], 'gezamenlijke tekst');
      await a.foto('lijst');
    });

    await stap('L02 T64 Exacte teksten voor kopiëren en delen. Elke link één keer, zonder gegevens erin', async function () {
      const voor = await a.alles();
      const rij = await a.p.evaluate(function () { return FE.app.eigen.opslag.leesWachtrij ? 1 : 0; });
      await vang(a, 'goed', 'goed');
      for (const f of ['kopieer-ah', 'kopieer-jumbo', 'deel-ah', 'deel-jumbo', 'deel-beide']) { await a.klik(f); await a.p.waitForTimeout(80); }
      const g = await gevangen(a);
      gelijk(g.klembord, ['2 × Passata 200 g', '1 × Passata 200 g\n1 × Penne 500 g'], 'kopiëren per winkel');
      gelijk(g.gedeeld, [{ text: 'Albert Heijn\n2 × Passata 200 g\nhttps://www.ah.nl/mijnlijst' }, { text: 'Jumbo\n1 × Passata 200 g\n1 × Penne 500 g\nhttps://www.jumbo.com/lijstjes' }, { text: SAMEN }], 'delen');
      gelijk(await a.alles(), voor, 'vinkjes, voorraad, betalingen en historie blijven gelijk');
      const links = await a.p.locator('#meenemen a[data-link]').evaluateAll(function (l) { return l.map(function (x) { return [x.textContent, x.href, x.rel, x.target]; }); });
      gelijk(links, [['Albert Heijn · Mijn lijst', 'https://www.ah.nl/mijnlijst', 'noopener noreferrer', '_blank'], ['Jumbo · Je lijstjes', 'https://www.jumbo.com/lijstjes', 'noopener noreferrer', '_blank']], 'winkelknoppen');
      eis(/De link opent je winkellijst\. Voeg de producten daar zelf toe\./.test(await a.tekst('#meenemen')), 'uitleg');
      eis(rij === 0 || rij === 1, '');
    });

    await stap('L03 T64 Geen deelmenu, klembord geweigerd, annuleren, dubbel tikken en offline', async function () {
      const voor = await a.alles();
      await vang(a, 'goed', 'geen');
      eis(/^Kopieer bericht/.test(await a.tekst('[data-focus="deel-ah"]')), 'zonder deelmenu wordt het kopiëren');
      await a.klik('deel-beide');
      await a.toast('Bericht gekopieerd');
      gelijk((await gevangen(a)).klembord, [SAMEN], 'zelfde bericht');
      await vang(a, 'weiger', 'goed');
      await a.klik('kopieer-ah');
      const vak = a.p.getByLabel('Je lijst als tekst');
      await vak.waitFor();
      gelijk(await vak.inputValue(), '2 × Passata 200 g', 'zelf kopiëren');
      eis(!(await a.p.locator('#toast').getByText('Gekopieerd').isVisible().catch(function () { return false; })), 'geen “Gekopieerd” als het niet lukte');
      await a.foto('zelf-kopieren');
      await a.klik('selecteer');
      gelijk(await vak.evaluate(function (v) { return v.value.slice(v.selectionStart, v.selectionEnd); }), '2 × Passata 200 g', 'alles geselecteerd');
      await a.sluit();
      await vang(a, 'geen', 'annuleer');
      await a.klik('deel-ah');
      await a.p.waitForTimeout(200);
      eis(!(await a.p.locator('dialog').count()), 'annuleren geeft geen melding');
      await vang(a, 'goed', 'traag');
      await a.op('deel-beide').evaluate(function (b) { b.click(); b.click(); });
      await a.p.waitForTimeout(900);
      gelijk((await gevangen(a)).gedeeld.length, 1, 'dubbel tikken opent het menu één keer');
      await a.zetOffline(true);
      await a.p.waitForFunction(function () { return /Je bent offline/.test(document.getElementById('meenemen').innerText); });
      await vang(a, 'goed', 'goed');
      await a.klik('kopieer-jumbo');
      await a.toast('Gekopieerd');
      await a.zetOffline(false);
      gelijk(await a.alles(), voor, 'je gegevens veranderden niet');
    });

    await stap('L04 T61 Met 300 g penne in huis verdwijnt alleen de penne: € 4,30', async function () {
      await a.scherm('Voorraad');
      await a.p.locator('.vak-voorraad [data-partij] button', { hasText: 'Penne' }).first().click();
      await a.p.getByLabel('Hoeveel is er nu?').fill('300');
      await a.dlg('Bewaar').click();
      await a.weg();
      await a.scherm('Boodschappen');
      gelijk([await a.regels('ah'), await a.regels('jumbo'), await a.nog()], [['Passata 2 keer 200 g'], ['Passata 200 g'], 430], 'zonder penne');
      eis(/Je lijst is anders dan die je meenam: .*Weg: 1 × Penne 500 g/.test(await a.tekst('[data-overdracht="jumbo"]')), await a.tekst('[data-overdracht="jumbo"]'));
    });

    await stap('L05 T62 Eén van drie gekocht, een vinkje, een artikel zonder winkel en de schakelaar', async function () {
      const b = breid(await apparaat('indelen', LAPTOP));
      await b.eigen();
      await vang(b, 'goed', 'geen');
      gelijk([await b.p.locator('[data-winkeldeel]').count(), await b.op('kopieer-beide').count(), await b.op('kopieer-ah').count()], [0, 0, 0], 'een lege lijst kun je niet kopiëren');
      await b.zaai({ artikelen: [['ah', 'Penne', 100, 'g', 100], ['ah', 'Passata', 400, 'g', 120]], eet: [{ naam: 'Pasta', dagen: 1, ingredienten: [['Penne', 300, 'g'], ['Passata', 300, 'g']] }], menu: {}, budget: 2000 });
      await vang(b, 'goed', 'geen');
      gelijk([await b.op('kopieer-ah').count(), await b.op('kopieer-jumbo').count(), await b.op('kopieer-beide').count()], [1, 0, 0], 'alleen AH');
      await b.klik('kopen');
      const d = b.p.locator('dialog').last();
      await d.locator('[data-koop]', { hasText: 'Passata' }).getByRole('checkbox').first().uncheck();
      for (let i = 0; i < 2; i++) await d.locator('[data-koop]', { hasText: 'Penne' }).getByRole('button', { name: /minder/i }).click();
      await b.dlg('Bevestig aankoop').click();
      await b.toast('Aankoop bewaard');
      await b.p.getByLabel('Passata afvinken').check();
      await b.p.waitForTimeout(150);
      await b.klik('kopieer-ah');
      await b.p.waitForTimeout(150);
      gelijk((await gevangen(b)).klembord.pop(), '2 × Penne 100 g', 'één van drie gekocht, passata afgevinkt');
      gelijk(await b.tekst('#weggelaten'), '1 afgevinkte regel gaat niet mee.', 'uitleg');
      await b.p.getByLabel('Neem ook mee wat je al afvinkte').click();
      await b.klik('kopieer-ah');
      await b.p.waitForTimeout(150);
      gelijk((await gevangen(b)).klembord.pop().split('\n').sort(), ['1 × Passata 400 g', '2 × Penne 100 g'], 'met de schakelaar');
      await b.p.getByLabel('Neem ook mee wat je al afvinkte').click();
      await b.zetErop('Crème fraîche & “bio”', '2');
      eis(/Nog zonder winkel, dus die gaan niet mee: crème fraîche & “bio”\./.test(await b.tekst('#meenemen')), await b.tekst('#meenemen'));
      await b.klik('indelen');
      await b.p.locator('dialog').getByText('Jumbo', { exact: true }).click();
      await b.p.waitForTimeout(150);
      await b.dlg('Klaar').click();
      await b.klik('kopieer-jumbo');
      await b.p.waitForTimeout(150);
      gelijk((await gevangen(b)).klembord.pop(), '2 × Crème fraîche & “bio”', 'speciale tekens');
      await b.foto('indelen');
      await b.c.close();
    });

    await stap('L06 T63 Nagebootste winkelkoppeling: gelukt, fout, deel en geen antwoord. Dan meteen kopiëren en delen, nooit dubbel', async function () {
      const b = breid(await apparaat('koppeling', LAPTOP));
      await b.eigen();
      await b.zaai(Object.assign({ voorraad: penne(200) }, PASTA));
      const sluitAan = async function (ah, jumbo) {
        await b.herlaad();
        await b.p.evaluate(function (o) {
          window.log = [];
          const maak = function (w, hoe) {
            return { bestemming: 'lijst', past: function (r) { return hoe === 'artikel' && r.naam === 'Penne' ? 'Dit artikelnummer klopt niet.' : null; }, voegToe: function (l) {
              window.log.push([w, l.map(function (r) { return r.aantal + ' ' + r.naam; })]);
              if (hoe === 'fout') return Promise.reject(new Error('storing'));
              if (hoe === 'stil') return new Promise(function () {});
              return new Promise(function (ok) { setTimeout(function () { ok({ overgenomen: (hoe === 'deel' ? l.slice(0, 1) : l).map(function (r) { return { sleutel: r.sleutel, aantal: hoe === 'deel' ? 1 : r.aantal }; }) }); }, 60); });
            } };
          };
          const A = FE.prijzen.winkelkoppeling.AANGESLOTEN;
          delete A.ah; delete A.jumbo;
          if (o.ah) A.ah = maak('ah', o.ah);
          if (o.jumbo) A.jumbo = maak('jumbo', o.jumbo);
          FE.app.toon();
        }, { ah: ah, jumbo: jumbo });
      };
      const zet = async function (w) { await b.klik('direct-' + w); await b.p.locator('dialog .knop.hoofd').evaluate(function (x) { x.click(); x.click(); }); };
      const log = function () { return b.p.evaluate(function () { return window.log; }); };
      const voor = await b.alles();
      await sluitAan(null, null);
      gelijk([await b.op('direct-ah').count(), await b.op('kopieer-ah').count(), await b.op('kopieer-jumbo').count()], [0, 1, 1], 'geen van beide');
      await sluitAan('goed', 'goed');
      gelijk([await b.op('kopieer-ah').count(), await b.op('direct-ah').count(), await b.op('direct-jumbo').count()], [0, 1, 1], 'beide');
      await zet('ah'); await b.p.locator('[data-overdracht="ah"]').getByText('Alles staat op je lijst bij Albert Heijn').waitFor();
      await zet('jumbo'); await b.p.locator('[data-overdracht="jumbo"]').getByText('Alles staat op je lijst bij Jumbo').waitFor();
      gelijk((await log()).length, 2, 'elke winkel één keer');
      await sluitAan('fout', null);
      await zet('ah');
      await b.op('kopieer-ah').waitFor();
      gelijk([await b.op('kopieer-jumbo').count(), await b.regels('ah')], [1, ['Passata 2 keer 200 g']], 'na een fout blijft de verdeling');
      await sluitAan(null, 'artikel');
      await zet('jumbo');
      await b.op('kopieer-jumbo').waitFor();
      await vang(b, 'goed', 'geen');
      await b.klik('kopieer-jumbo'); await b.p.waitForTimeout(120);
      gelijk((await gevangen(b)).klembord, ['1 × Penne 500 g'], 'alleen wat niet kon');
      await sluitAan('deel', null);
      await zet('ah');
      await b.op('kopieer-ah').waitFor();
      await vang(b, 'goed', 'geen');
      await b.klik('kopieer-ah'); await b.p.waitForTimeout(120);
      gelijk((await gevangen(b)).klembord, ['1 × Passata 200 g'], 'één van de twee overgenomen');
      await sluitAan(null, 'stil');
      await zet('jumbo');
      await b.c.clock.fastForward(16000);
      await b.op('gekeken-jumbo').waitFor();
      eis(/We weten niet of het is gelukt/.test(await b.tekst('[data-overdracht="jumbo"]')), await b.tekst('[data-overdracht="jumbo"]'));
      await b.foto('onzeker');
      await b.klik('gekeken-jumbo');
      await b.p.locator('dialog').getByLabel('1 × Passata 200 g').click();
      await b.dlg('Klaar').click();
      await vang(b, 'goed', 'geen');
      await b.klik('kopieer-jumbo'); await b.p.waitForTimeout(120);
      gelijk([(await gevangen(b)).klembord, (await log()).length], [['1 × Penne 500 g'], 1], 'alleen wat nog ontbreekt, en nooit twee keer verstuurd');
      gelijk(await b.alles(), voor, 'je eigen gegevens veranderden niet');
      await b.c.close();
    });

    await stap('L07 T12 Bon, lijst, gekopieerde bon en afdruk geven dezelfde bedragen. Het voorbeeld resetten raakt je eigen week niet', async function () {
      const b = breid(await apparaat('kloppend', LAPTOP));
      await b.eigen();
      await b.zaai({ prijzen: true, budget: 3000, menu: { 'di-diner': 'penne-tomaat', 'wo-lunch': { velden: { wat: 'rest', van: 'di-diner' } }, 'wo-diner': 'groentecurry', 'do-diner': 'ovenschotel-feta', 'do-ontbijt': 'havermout-appel' } });
      const eigen = await b.alles();
      const klopt = async function (wat) {
        await vang(b, 'goed', 'geen');
        await b.scherm('Boodschappen');
        const totaal = await b.nog();
        const lijst = {};
        for (const w of ['ah', 'jumbo']) lijst[w] = som((await b.p.locator('[data-winkel="' + w + '"] .regel-prijs').allInnerTexts()).map(function (x) { return cent(x) || 0; }));
        await b.p.evaluate(function () { window.print = function () {}; });
        await b.klik('afdrukken');
        await b.p.emulateMedia({ media: 'print' });
        const druk = {};
        for (const w of ['ah', 'jumbo']) druk[w] = [som((await b.p.locator('[data-druk="' + w + '"] tr[data-cent]').evaluateAll(function (l) { return l.map(function (x) { return Number(x.dataset.cent); }); }))), cent(await b.tekst('[data-druk="' + w + '"] tfoot'))];
        const eind = cent(await b.tekst('.druk-totaal'));
        eis(!(await b.p.locator('button:visible').count()), 'geen knoppen op papier');
        gelijk((await b.p.locator('.druk-menu thead th').allInnerTexts()).map(recht), ['', 'Ontbijt', 'Lunch', 'Avondeten'], 'drie kolommen');
        const papier = recht(await b.p.locator('#afdruk').innerText());
        await b.foto('druk-' + wat);
        await b.p.emulateMedia({ media: 'screen' });
        await b.p.evaluate(function () { window.dispatchEvent(new Event('afterprint')); });
        await b.scherm('Voorraad en bon');
        const bon = [];
        for (const s of await b.p.locator('.bon-papier .bon-winkel').all()) bon.push([som((await s.locator('.bon-regel, .bon-rij:not(.subtotaal):not(.korting)').allInnerTexts()).map(function (x) { const m = x.match(/€\s?\d+,\d\d(?!.*€)/s); return m ? cent(m[0]) : 0; })), s]);
        await b.knop('Kopieer bon').click();
        await b.toast('kopieerd');
        const tekst = (await gevangen(b)).klembord.pop();
        const los = tekst.split('\n').filter(function (r) { return / × /.test(r); }).map(cent);
        const per = tekst.split('\n').filter(function (r) { return /^Samen/.test(r); }).map(cent);
        gelijk([lijst.ah + lijst.jumbo, druk.ah[0], druk.ah[1], druk.jumbo[0], druk.jumbo[1], eind, cent(await b.tekst('#bon-totaal')), som(los), som(per), cent(/Totaal .*/.exec(tekst)[0])],
          [totaal, lijst.ah, lijst.ah, lijst.jumbo, lijst.jumbo, totaal, totaal, totaal, totaal, totaal], wat);
        eis(bon.length >= 1, 'bon per winkel');
        return papier;
      };
      const papier = await klopt('eigen');
      eis(/Kook 2 porties, ook voor woensdag lunch/.test(papier), 'extra koken staat op papier: ' + papier.slice(-500));
      await b.knop('Meer').click();
      await b.p.getByRole('button', { name: /^Bekijk het voorbeeld/ }).click();
      await b.p.locator('#telling').waitFor();
      await klopt('voorbeeld');
      await b.p.locator('.schermen').getByRole('button', { name: 'Boodschappen' }).click();
      await b.p.locator('[data-winkel] input[type=checkbox]').first().check();
      await b.p.waitForTimeout(150);
      await b.knop('Meer').click();
      await b.p.getByRole('button', { name: /^Herstel het voorbeeld/ }).click();
      await b.p.waitForTimeout(400);
      gelijk(await b.alles(), eigen, 'eigen gegevens ongewijzigd na openen, afvinken en herstellen van het voorbeeld');
      await b.c.close();
    });

    await stap('L08 Terug uit de winkel: je winkelkeuze en je plek op de pagina staan er nog', async function () {
      await a.scherm('Boodschappen');
      await a.p.locator('#winkelkeuze').getByText('Jumbo', { exact: true }).click();
      await a.p.locator('[data-winkeldeel="ah"]').waitFor({ state: 'hidden' }); // het scherm volgt zodra je keuze is bewaard
      gelijk([await a.p.locator('[data-winkeldeel="ah"]').isVisible(), await a.p.locator('[data-winkeldeel="jumbo"]').isVisible()], [false, true], 'alleen Jumbo');
      await a.p.evaluate(function () { window.scrollTo(0, 420); });
      await a.p.waitForTimeout(400);
      await a.p.evaluate(function () { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('pagehide')); });
      await a.p.waitForTimeout(200);
      await a.herlaad();
      await a.p.waitForTimeout(500);
      gelijk([await a.p.locator('[data-winkeldeel="ah"]').isVisible(), await a.p.locator('[data-winkeldeel="jumbo"]').isVisible()], [false, true], 'keuze bewaard');
      const y = await a.p.evaluate(function () { return window.scrollY; });
      eis(Math.abs(y - 420) < 60, 'plek op de pagina: ' + y);
      await a.c.close();
    });
  }

  // ==================== Twee apparaten met dezelfde spreadsheet ====================

  if (DEEL === 'samen') {
    const lap = breid(await apparaat('laptop', LAPTOP));
    const tel = breid(await apparaat('telefoon', telefoon));
    const D = [['Knoflook', 'Olijfolie', 'Uien', 'Geraspte kaas']];

    await stap('S01 T58 Kopen voor € 4,30 terwijl de verbinding wegvalt. Na opnieuw proberen staat alles er één keer', async function () {
      const a = lap;
      await a.eigen();
      await a.zaai({ artikelen: [['jumbo', 'Penne', 500, 'g', 280], ['jumbo', 'Passata', 400, 'g', 150], ['ah', 'Penne', 500, 'g', 380], ['ah', 'Passata', 400, 'g', 250]], basis: D[0], menu: { 'di-diner': { recept: 'penne-tomaat', velden: { eters: 1 } }, 'wo-lunch': { velden: { wat: 'rest', van: 'di-diner', eters: 1 } } }, budget: 3000 });
      await a.knop('Koppel Google Sheets').click();
      await a.knop('Kies mijn Google-account').click();
      await a.knop('Maak mijn privéspreadsheet').click();
      await a.dlg('Zet mijn gegevens in Google').click();
      await a.status('Bijgewerkt om');
      if (await a.knop('Sluit').count()) await a.knop('Sluit').click();
      await a.verstuurd();
      gelijk(await a.nog(), 430, 'bon');
      google.stoor({ als: /POST sheets:batchUpdate/, moment: 'na', netwerk: true }); // de rijen komen aan, het antwoord niet
      await a.klik('kopen');
      await a.dlg('Bevestig aankoop').click();
      await a.toast('Aankoop bewaard: € 4,30');
      await a.p.waitForTimeout(500);
      await a.c.clock.fastForward(20000);
      await a.nu();
      const s = await a.stand();
      gelijk([s.betaald, s.aankopen, s.huis.Penne, s.huis.Passata, await a.betaald(), await a.nog()], [430, 2, 500, 400, 430, 0], 'laptop na opnieuw proberen');
    });

    await stap('S02 T58 Koken op de telefoon. Verbruik en het gekoppelde restje tellen op beide apparaten één keer', async function () {
      await tel.knop('Mijn eigen week').tap();
      await tel.knop('Koppel Google Sheets').tap();
      await tel.knop('Kies mijn Google-account').tap();
      await tel.status('Bijgewerkt om');
      if (await tel.knop('Sluit').count()) await tel.knop('Sluit').tap();
      let s = await tel.stand();
      gelijk([s.betaald, s.aankopen, s.huis.Penne], [430, 2, 500], 'telefoon ziet de aankoop één keer');
      await tel.scherm('Weekmenu');
      await tel.p.locator('[data-moment="di-diner"]').tap();
      await tel.klik('gekookt-knop');
      await tel.dlg('Gekookt').tap();
      await tel.toast('gekookt');
      await tel.sluit();
      await tel.p.locator('[data-moment="wo-lunch"]').tap();
      await tel.klik('gegeten-knop');
      await tel.toast('Restje gegeten');
      await tel.sluit();
      await tel.verstuurd();
      await lap.nu();
      await lap.herlaad();
      await lap.knop('Opnieuw verbinden').click(); // het toegangsbewijs van Google staat nergens opgeslagen
      await lap.status('Bijgewerkt om');
      await tel.nu();
      const x = await lap.stand();
      s = await tel.stand();
      gelijk(x, s, 'zelfde administratie');
      gelijk([x.bereidingen, x.gegeten, x.betaald, x.aankopen, x.huis.Penne < 500], [1, 1, 430, 2, true], 'één keer gekookt en gegeten');
      await lap.scherm('Weekmenu');
      eis(/Gekookt/.test(await lap.tekst('[data-moment="di-diner"]')) && /Gegeten/.test(await lap.tekst('[data-moment="wo-lunch"]')), 'merken op de laptop');
    });

    await stap('S03 T58 Een nieuwe prijs verandert het betaalde bedrag niet, op geen van beide apparaten', async function () {
      await lap.zaai({ artikelen: [['jumbo', 'Penne', 500, 'g', 999], ['jumbo', 'Passata', 400, 'g', 888]] });
      await lap.verstuurd();
      await tel.nu();
      for (const a of [lap, tel]) {
        await a.scherm('Boodschappen');
        gelijk(await a.betaald(), 430, a.naam);
        await a.klik('mijn-weken');
        gelijk([cent(await a.tekst('[data-feit="betaald"]')), /2 van 2 porties met bekende kosten|bekende kosten/.test(await a.tekst('[data-feit="portie"]'))], [430, true], a.naam + ' historie: ' + await a.tekst('[data-feit="portie"]'));
        await a.sluit();
      }
      await tel.foto('historie');
    });

    await stap('S04 T62 Een ander menu op de laptop geeft op de telefoon de juiste nieuwe lijst', async function () {
      await vang(tel, 'goed', 'geen');
      await lap.zaai({ artikelen: [['ah', 'Rijst', 400, 'g', 109], ['jumbo', 'Spinazie', 450, 'g', 119]], eet: [{ naam: 'Rijst met spinazie', dagen: 4, ingredienten: [['Rijst', 300, 'g'], ['Spinazie', 400, 'g']] }] });
      await lap.verstuurd();
      await tel.nu();
      await tel.klik('kopieer-beide');
      await tel.p.waitForTimeout(150);
      gelijk((await gevangen(tel)).klembord.pop(), 'Albert Heijn\n1 × Rijst 400 g\n\nJumbo\n1 × Spinazie 450 g', 'telefoon');
      await lap.zaai({ eet: [{ naam: 'Nog meer rijst', dagen: 5, ingredienten: [['Rijst', 500, 'g']] }] });
      await lap.verstuurd();
      await tel.nu();
      eis(/anders dan die je meenam/.test(await tel.tekst('[data-overdracht="ah"]')), 'de telefoon meldt dat de lijst anders is');
      await tel.klik('kopieer-ah');
      await tel.p.waitForTimeout(150);
      gelijk((await gevangen(tel)).klembord.pop(), '2 × Rijst 400 g', 'nieuwe lijst op de telefoon');
    });

    await stap('S05 Kopiëren en delen zet niets in de wachtrij en stuurt niets naar Google', async function () {
      const n = google.logboek.length;
      const status = await tel.p.locator('#status').textContent();
      for (const f of ['kopieer-ah', 'deel-ah', 'kopieer-beide', 'deel-beide']) await tel.klik(f);
      await tel.p.waitForTimeout(1500);
      eis(!google.logboek.slice(n).some(function (x) { return x.methode === 'POST'; }), 'er is iets geschreven');
      gelijk(await tel.p.locator('#status').textContent(), status, 'status');
      const alles = JSON.stringify(Array.from(google.bestanden.values()));
      eis(!/ah\.nl\/mijnlijst|jumbo\.com\/lijstjes/.test(alles), 'de lijst staat niet in de spreadsheet');
    });
  }

  await klaar();
})();
