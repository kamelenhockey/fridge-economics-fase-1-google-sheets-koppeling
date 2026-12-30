/*
  Schermtest voor de bouwer: koppelen, synchroniseren, offline en vernieuwen. Jij hoeft dit niet te gebruiken; tests/index.html is genoeg.

  Start: node tests/e2e/run.js wachten   en tegelijk   node tests/e2e/run.js rest   en   node tests/e2e/bon.js
  "wachten" doet E01 t/m E06 met de echte 30 seconden wachttijd. "rest" doet alles, maar ververst in E06 met de knop.
  Vereist Playwright met Chromium.
  Twee gescheiden browsers (laptop en iPhone-emulatie) openen de echte app via http://localhost.
  Google is vervangen door tests/testbron.js. Dit is dus geen live test en geen echte iPhone.
*/
'use strict';
const fs = require('fs');
const path = require('path');
const { begin, stap, eis, levert, ROOT, ANNE, CLIENT_ID } = require('./opzet.js');
const DEEL = process.argv[2] || 'rest';

(async function () {
  const { basis, google, tokens, apparaat, iphone, klaar } = await begin();
  const laptop = await apparaat('laptop', { viewport: { width: 1280, height: 800 } });
  const tel = await apparaat('telefoon', iphone);

  await stap('E01 Eerste gebruik toont het voorbeeld met beide knoppen', async function () {
    await laptop.status('Voorbeeld');
    eis(await laptop.p.locator('#bon-totaal').isVisible(), 'het voorbeeld opent met de kassabon');
    await laptop.scherm('Boodschappen');
    eis(await laptop.p.locator('.menuregels .regel').count() === 23 && await laptop.p.locator('#lijst .regel').count() === 3, 'winkellijsten bij het weekmenu en drie eigen regels');
    await laptop.knop('Mijn eigen week').waitFor();
    await laptop.knop('Koppel Google Sheets').waitFor();
    await tel.foto('voorbeeld');
  });

  await stap('E02 Eigen week is leeg, zonder verzonnen producten', async function () {
    await laptop.eigenWeek();
    await laptop.status('Alleen op dit apparaat');
    eis(await laptop.p.locator('.regel').count() === 0, 'leeg');
    eis(await laptop.p.inputValue('#budget-invoer') === '', 'geen budget');
  });

  await stap('E03 T49/T50 Laptop koppelt en maakt pas na een keuze de spreadsheet', async function () {
    await laptop.knop('Koppel Google Sheets').click();
    await laptop.knop('Kies mijn Google-account').click();
    await laptop.knop('Maak mijn privéspreadsheet').waitFor();
    eis(google.bestanden.size === 0, 'nog geen bestand');
    eis(await laptop.p.getByText('Fridge Economics – Mijn keuken').isVisible() && await laptop.p.getByText(ANNE.email).isVisible(), 'naam en account zichtbaar');
    const v = await laptop.p.evaluate(function () { return window.laatsteVraag; });
    eis(v.actief && v.scope === 'https://www.googleapis.com/auth/drive.file' && v.prompt === 'select_account', 'venster komt rechtstreeks uit de klik');
    await laptop.foto('maken');
    await laptop.knop('Maak mijn privéspreadsheet').click();
    await laptop.status('Bijgewerkt om');
    eis(google.bestanden.size === 1, 'één bestand');
  });

  await stap('E04 T50 Laptop zet € 35 en Penne', async function () {
    await laptop.budget('35');
    await laptop.zetErop('Penne', '500', 'g');
    await laptop.status('Bijgewerkt om');
    eis(await laptop.p.inputValue('#budget-invoer') === '35,00', 'opmaak');
    await laptop.p.waitForTimeout(1500);
    await laptop.status('Bijgewerkt om');
    await laptop.foto('week');
  });

  await stap('E05 T50 Verse telefoon vindt het bestand vanzelf en toont dezelfde week', async function () {
    await tel.knop('Koppel Google Sheets').tap();
    await tel.foto('koppelen');
    await tel.knop('Kies mijn Google-account').tap();
    await tel.status('Bijgewerkt om');
    if (await tel.knop('Sluit').count()) await tel.knop('Sluit').tap();
    await tel.scherm('Boodschappen');
    await tel.p.locator('.regel', { hasText: 'Penne' }).waitFor();
    eis(await tel.p.inputValue('#budget-invoer') === '35,00', 'budget');
    eis((await tel.p.locator('.regel').innerText()).includes('500 g'), 'hoeveelheid');
    eis(google.bestanden.size === 1, 'geen tweede spreadsheet');
  });

  await stap('E06 T50 Vinkje op de telefoon komt op de laptop (' + (DEEL === 'wachten' ? 'vanzelf, echte wachttijd' : 'met de knop') + ')', async function () {
    await tel.p.getByRole('checkbox', { name: 'Penne afvinken' }).tap();
    if (DEEL !== 'wachten') { await tel.verstuurd(); await laptop.nu(); }
    await laptop.p.waitForFunction(function () { return document.querySelector('.regel input').checked; }, null, { timeout: 36000 });
    eis(await laptop.p.inputValue('#budget-invoer') === '35,00', 'budget blijft');
    eis(await laptop.p.locator('.regel').count() === 1, 'één regel');
    await tel.foto('week');
  });

  if (DEEL !== 'wachten') {
  await stap('E07 T51 Telefoon offline: herladen opent de app, wijziging wacht, daarna precies één keer', async function () {
    await tel.p.evaluate(function () { return navigator.serviceWorker.ready; });
    await tel.zetOffline(true);
    await tel.p.reload();
    await tel.p.locator('.regel', { hasText: 'Penne' }).waitFor();
    await tel.knop('Penne wijzigen').tap();
    await tel.p.getByLabel('Hoeveelheid').last().fill('750');
    await tel.knop('Bewaar').tap();
    await tel.status('Offline · 1 wijziging wacht');
    await tel.foto('offline');
    await tel.p.reload();
    await tel.status('Offline · 1 wijziging wacht');
    eis((await tel.p.locator('.regel').innerText()).includes('750 g'), 'blijft na herladen');
    await tel.zetOffline(false);
    await tel.status('Google-toegang vernieuwen · 1 wijziging wacht');
    await tel.foto('opnieuw');
    await tel.knop('Opnieuw verbinden').tap();
    await tel.status('Bijgewerkt om');
    const v = await tel.p.evaluate(function () { return window.laatsteVraag; });
    eis(v.hint === ANNE.email && v.prompt === '', 'stelt hetzelfde account voor');
    const b = Array.from(google.bestanden.keys())[0];
    eis(google.blad(b, 'Boodschappen').cellen.length === 4, 'kop, nieuw, vinkje, hoeveelheid');
  });

  await stap('E08 T52 Twee budgetten: verschil zichtbaar op beide, keuze geldt overal', async function () {
    await laptop.nu();
    await laptop.budget('45');
    await tel.budget('30');
    await laptop.verstuurd();
    await tel.verstuurd();
    await tel.nu(); await laptop.nu();
    await laptop.p.locator('#status', { hasText: 'Controleer 1 verschil' }).waitFor();
    await tel.p.locator('#status', { hasText: 'Controleer 1 verschil' }).waitFor();
    await tel.foto('balk-verschil');
    await tel.p.locator('#balk').getByRole('button', { name: 'Controleer 1 verschil' }).tap();
    await tel.foto('verschil');
    eis(await tel.p.locator('.keuze').count() === 2, 'beide keuzes');
    await tel.p.locator('.keuze', { hasText: '30,00' }).tap();
    await tel.verstuurd();
    await laptop.nu();
    for (const a of [laptop, tel]) {
      await a.status('Bijgewerkt om');
      eis(await a.p.inputValue('#budget-invoer') === '30,00', a.naam + ' toont de keuze');
    }
    await laptop.knop('Meer').click();
    await laptop.p.getByRole('button', { name: /^Google Sheets/ }).click();
    await laptop.foto('beheer');
    await laptop.knop('Sluit').click();
  });

  await stap('E09 T53 Geen token in opslag of cache; cache bevat alleen eigen bestanden', async function () {
    for (const a of [laptop, tel]) {
      const alles = await a.p.evaluate(async function () {
        const uit = [JSON.stringify(Object.assign({}, localStorage)), JSON.stringify(Object.assign({}, sessionStorage)), document.cookie, location.href];
        for (const d of await indexedDB.databases()) {
          const db = await new Promise(function (ok) { const v = indexedDB.open(d.name); v.onsuccess = function () { ok(v.result); }; });
          for (const n of Array.from(db.objectStoreNames)) {
            uit.push(JSON.stringify(await new Promise(function (ok) { const v = db.transaction(n).objectStore(n).getAll(); v.onsuccess = function () { ok(v.result); }; })));
          }
          db.close();
        }
        const urls = [];
        for (const n of await caches.keys()) {
          const c = await caches.open(n);
          for (const r of await c.keys()) { urls.push(r.url); if (/\.js$/.test(r.url)) uit.push(await (await c.match(r)).text()); }
        }
        return { tekst: uit.join('\n'), urls: urls };
      });
      eis(tokens.length && !tokens.some(function (t) { return alles.tekst.includes(t); }) && !/TESTTOKEN/.test(alles.tekst), 'token gevonden');
      eis(alles.urls.length > 30 && alles.urls.every(function (u) { return u.startsWith(basis); }), 'vreemd adres in cache');
    }
  });

  await stap('E10 Twee vensters op één laptop tonen hetzelfde en versturen niet dubbel', async function () {
    const eerste = laptop.p;
    const tweede = await laptop.open();
    await tweede.locator('.regel', { hasText: 'Penne' }).waitFor();
    laptop.p = eerste;
    await laptop.zetErop('Melk', '1', 'l');
    await tweede.locator('.regel', { hasText: 'Melk' }).waitFor({ timeout: 3000 });
    await laptop.verstuurd();
    await eerste.waitForTimeout(2000); // tijd waarin een dubbele verzending zou opvallen
    await tweede.close();
    const b = Array.from(google.bestanden.keys())[0];
    const rijen = google.blad(b, 'Boodschappen').cellen.filter(function (r) { return r.some(function (x) { return x && x.waarde === 'Melk'; }); }).length;
    eis(rijen === 1, 'één rij Melk, maar het zijn er ' + rijen);
  });

  await stap('E11 Verwijderen en terugzetten', async function () {
    await laptop.knop('Melk wijzigen').click();
    await laptop.knop('Verwijder').click();
    await laptop.p.locator('.regel', { hasText: 'Melk' }).waitFor({ state: 'detached' });
    await laptop.knop('Zet terug').click();
    await laptop.p.locator('.regel', { hasText: 'Melk' }).waitFor();
  });

  await stap('E12 Voorbeeld blijft los: wijzigingen daarin gaan niet naar Google', async function () {
    await laptop.verstuurd();
    const voor = google.logboek.filter(function (x) { return x.methode === 'POST'; }).length;
    await laptop.p.waitForTimeout(1800);
    const na = google.logboek.filter(function (x) { return x.methode === 'POST'; }).length;
    await laptop.knop('Meer').click();
    await laptop.p.getByRole('button', { name: /^Bekijk het voorbeeld/ }).click();
    await laptop.status('Voorbeeld');
    await laptop.scherm('Boodschappen');
    await laptop.zetErop('Alleen in de demo');
    await laptop.p.waitForTimeout(1800);
    eis(google.logboek.filter(function (x) { return x.methode === 'POST'; }).length === na, 'niets verstuurd (' + voor + ', ' + na + ')');
    eis(!JSON.stringify(Array.from(google.bestanden.values())).includes('Alleen in de demo'), 'demo in Sheet');
    await laptop.p.reload();
    await laptop.p.locator('.regel', { hasText: 'Penne' }).waitFor();
    eis(await laptop.p.locator('.regel', { hasText: 'Alleen in de demo' }).count() === 0, 'opent weer de eigen week');
  });

  await stap('E13 T53 Google-bibliotheek geblokkeerd: uitleg, lijst blijft werken', async function () {
    laptop.google = 'geblokkeerd';
    await laptop.p.reload();
    await laptop.p.getByText('De aanmelding van Google laadt niet').waitFor();
    await laptop.zetErop('Kaas');
    await laptop.status('Google-toegang vernieuwen');
    laptop.google = 'open';
    await laptop.knop('Probeer opnieuw').click();
    await laptop.knop('Opnieuw verbinden').click();
    await laptop.status('Bijgewerkt om');
  });

  await stap('E14 Nieuwe config.js laadt na herpublicatie, gegevens blijven', async function () {
    levert.clientId = '';
    await laptop.p.reload();
    await laptop.p.locator('.regel', { hasText: 'Penne' }).waitFor();
    eis(await laptop.p.evaluate(function () { return window.FRIDGE_ECONOMICS_CONFIG.GOOGLE_CLIENT_ID; }) === '', 'nieuwe config');
    await laptop.p.locator('#status').click();
    await laptop.p.getByText('Er is nog geen client-ID ingevuld').waitFor();
    eis(await laptop.p.locator('code').innerText() === new URL(basis).origin, 'toont de juiste herkomst, zonder map');
    levert.clientId = CLIENT_ID;
    await laptop.p.reload();
    await laptop.knop('Opnieuw verbinden').waitFor();
  });

  await stap('E15 Nieuwe appversie: melding, vernieuwen, gegevens en wachtrij blijven', async function () {
    await laptop.zetErop('Brood');
    await laptop.status('Google-toegang vernieuwen · 1 wijziging wacht');
    levert.swVersie = '9.9.9';
    await laptop.p.reload();
    await laptop.knop('Vernieuwen').click();
    await laptop.p.waitForEvent('load');
    await laptop.status('Google-toegang vernieuwen · 1 wijziging wacht');
    const namen = await laptop.p.evaluate(function () { return caches.keys(); });
    eis(namen.length === 1 && /9\.9\.9/.test(namen[0]), 'oude cache weg: ' + namen);
    levert.swVersie = null;
  });

  await stap('E16 Ontkoppelen waarschuwt bij wachtend werk en verwijdert niets', async function () {
    await laptop.p.locator('#status').click();
    await laptop.knop('Ontkoppelen').click();
    await laptop.p.getByText('1 wijziging staat nog niet in Google').waitFor();
    await laptop.foto('ontkoppelen');
    await laptop.p.locator('dialog').getByRole('button', { name: 'Ontkoppelen' }).click();
    await laptop.status('Ontkoppeld · 1 wijziging wacht');
    eis(google.bestanden.size === 1, 'bestand blijft');
  });

  await stap('E19 T55 Apparaat met eigen lijst: eerst vergelijken, annuleren verandert niets, dan samenvoegen', async function () {
    const oud = await apparaat('tablet', { viewport: { width: 820, height: 1100 } });
    await oud.eigenWeek();
    await oud.budget('60');
    await oud.zetErop('Penne', '2', 'pak');
    await oud.zetErop('Rijst', '1', 'kg');
    const schrijf = function () { return google.logboek.filter(function (x) { return x.methode === 'POST'; }).length; };
    const voor = schrijf();
    const koppel = async function () {
      await oud.knop('Koppel Google Sheets').click();
      await oud.knop('Kies mijn Google-account').click();
      await oud.knop('Gebruik Google-versie').waitFor();
    };
    await koppel();
    await oud.foto('vergelijk');
    eis(await oud.p.getByText('Penne').last().isVisible() && await oud.p.getByText(/Budget week \d+: /).isVisible(), 'dubbel en verschil vooraf zichtbaar');
    await oud.knop('Annuleren').click();
    await oud.status('Alleen op dit apparaat');
    eis(await oud.p.locator('.regel').count() === 2 && schrijf() === voor, 'annuleren verandert niets');
    await koppel();
    await oud.knop('Voeg lokale wijzigingen samen').click();
    await oud.status('Controleer 1 verschil');
    await oud.p.locator('.regel', { hasText: 'Rijst' }).waitFor();
    eis(await oud.p.locator('.regel', { hasText: 'Penne' }).count() === 2, 'beide lijsten samen');
    await oud.c.close();
  });

  await stap('E17 Manifest en iconen zijn relatief en kloppen', async function () {
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
    eis(m.start_url === './' && m.scope === './' && m.display === 'standalone', 'manifest');
    for (const x of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
      const b = fs.readFileSync(path.join(ROOT, 'icons', x[0]));
      eis(b.readUInt32BE(16) === x[1] && b.readUInt32BE(20) === x[1], x[0]);
    }
    // Alles wat index.html laadt moet ook offline beschikbaar zijn, en andersom bestaan.
    const nodig = Array.from(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').matchAll(/(?:src|href)="([^"#]+)"/g), function (x) { return x[1]; });
    const lijst = Array.from(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').matchAll(/'([\w./-]+\.(?:html|js|css|png|svg|woff2|webmanifest))'/g), function (x) { return x[1]; });
    eis(nodig.every(function (n) { return lijst.includes(n); }), 'ontbreekt in sw.js: ' + nodig.filter(function (n) { return !lijst.includes(n); }));
    const inMap = ['css', 'img'].flatMap(function (m) { return fs.readdirSync(path.join(ROOT, m)).map(function (n) { return m + '/' + n; }); });
    eis(inMap.every(function (n) { return lijst.includes(n); }), 'ontbreekt in sw.js: ' + inMap.filter(function (n) { return !lijst.includes(n); }));
    eis(lijst.every(function (n) { return fs.existsSync(path.join(ROOT, n)); }), 'sw.js noemt een bestand dat niet bestaat');
    const cdp = await laptop.c.newCDPSession(laptop.p);
    const r = await cdp.send('Page.getAppManifest');
    eis(!r.errors.length, JSON.stringify(r.errors));
    const i = await cdp.send('Page.getInstallabilityErrors');
    eis(!i.installabilityErrors.filter(function (x) { return x.errorId !== 'in-incognito'; }).length, JSON.stringify(i));
  });

  }

  await klaar();
})();
