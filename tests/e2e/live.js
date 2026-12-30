/*
  De app met de échte prijsbron. Alle andere tests gebruiken vaste, verzonnen antwoorden.

  node tests/e2e/live.js [laptop|iphone]

  Stelt ongeveer 50 vragen aan KoopWizer. Wacht daarom een minuut tussen twee keer: de bron staat 60 vragen per minuut toe.
  Er wordt niets gekoppeld, gekocht of naar Google gestuurd. Echte prijzen worden niet in het project bewaard.
*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const MAP = '/fridge-economics/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png' };
const TELEFOON = process.argv[2] === 'iphone';

const server = http.createServer(function (q, a) {
  const bestand = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(MAP, '') || 'index.html');
  if (!bestand.startsWith(ROOT) || !fs.existsSync(bestand) || fs.statSync(bestand).isDirectory()) { a.writeHead(404); a.end(); return; }
  a.writeHead(200, { 'Content-Type': TYPES[path.extname(bestand)] || 'text/plain' });
  a.end(fs.readFileSync(bestand));
});
let mis = 0;
function eis(goed, naam, wat) { if (!goed) mis++; console.log((goed ? 'geslaagd  ' : 'MISLUKT   ') + naam + (wat ? ': ' + wat : '')); }

(async function () {
  await new Promise(function (ok) { server.listen(0, 'localhost', ok); });
  const proxy = process.env.HTTPS_PROXY;
  const browser = await chromium.launch(proxy ? { proxy: { server: proxy, bypass: 'localhost' } } : {});
  const c = await browser.newContext(Object.assign({ locale: 'nl-NL', timezoneId: 'Europe/Amsterdam' }, TELEFOON ? devices['iPhone 13'] : { viewport: { width: 1360, height: 900 } }, { defaultBrowserType: undefined }));
  c.setDefaultTimeout(20000);
  const vragen = [];
  const fouten = [];
  c.on('request', function (r) { const u = new URL(r.url()); if (u.hostname !== 'localhost') vragen.push({ host: u.hostname, adres: u.pathname + u.search, methode: r.method(), inhoud: r.postData() }); });
  const p = await c.newPage();
  p.on('pageerror', function (e) { fouten.push(e.message); });
  const tekst = async function (s) { return (await p.locator(s).first().innerText()).replace(/\s+/g, ' '); };

  await p.goto('http://localhost:' + server.address().port + MAP);
  await p.locator('#telling').waitFor();
  eis(!vragen.length, 'Het voorbeeld vraagt niets op');
  await p.evaluate(function () { window.FE.app.naarEigen(); });
  await p.locator('#naar-bon').click();
  for (const w of ['ah', 'jumbo']) {
    await p.locator('[data-bron="' + w + '"]:is([data-soort="online"], [data-soort="fout"], [data-soort="eerder"])').waitFor({ timeout: 60000 });
    eis(await p.locator('[data-bron="' + w + '"][data-soort="online"]').count() === 1, 'Aanbiedingen van ' + w, await tekst('[data-bron="' + w + '"] dd'));
  }
  const telling = await p.evaluate(function () {
    const uit = { alles: 0, herkend: 0, samen: 0, controle: 0, stil: 0 };
    ['ah', 'jumbo'].forEach(function (w) {
      window.FE.app.prijzen.status(w).deals.forEach(function (d) {
        const r = window.FE.gegevens.aanbiedingen.vanDeal(d, [], window.FE.app.vandaag());
        uit.alles++;
        if (r.ingredient) uit.herkend++;
        if (d.samen > 1) uit.samen++;
        if (r.mist.length) uit.controle++;
        // Een prijs voor meer pakken zonder die voorwaarde zou de bon te laag maken.
        if (d.samen > 1 && !(r.regel && (r.regel.stuks === d.samen || r.regel.soort === 'gratis'))) uit.stil++;
      });
    });
    return uit;
  });
  eis(telling.alles > 0, 'Leesbaar', telling.alles + ' aanbiedingen, ' + telling.herkend + ' lijken op een ingrediënt, ' + telling.samen + ' gelden voor meer pakken samen, ' + telling.controle + ' vragen om controle');
  eis(telling.stil === 0, 'Geen prijs voor meer pakken als prijs voor één pak');

  await p.locator('[data-focus="een"]').click();
  await p.locator('dialog [data-focus="product-0"]').fill('Penne');
  await p.keyboard.press('Tab');
  await p.locator('dialog [data-focus="winkel-0"]').selectOption('jumbo');
  await p.locator('[data-focus="zoek-online"]').click();
  await p.locator('.zoekresultaat button').first().waitFor();
  eis(true, 'Eén product opzoeken', await tekst('.zoekresultaat button'));

  // Prijzen zoeken voor een heel weekmenu.
  await p.locator('dialog').getByRole('button', { name: 'Sluit', exact: true }).click();
  await p.locator('.schermen').getByRole('button', { name: 'Weekmenu' }).click();
  await p.getByRole('button', { name: 'Volgende week' }).click();
  await p.getByRole('button', { name: 'Hele week' }).click();
  await p.locator('.voorstel [data-focus="zoek-prijzen"]').waitFor({ timeout: 40000 });
  const zonder = await tekst('#voorstel-bedrag');
  await p.locator('.voorstel [data-focus="zoek-prijzen"]').click();
  await p.locator('dialog [data-focus="zoek"]').click();
  await p.locator('dialog .prijskeuze, dialog [data-focus="opnieuw"]').first().waitFor({ timeout: 90000 });
  const gevonden = /Voor (\d+) van de (\d+) producten/.exec(await tekst('dialog')) || [0, 0, 1];
  eis(zonder === 'Nog niet compleet' && gevonden[1] / gevonden[2] >= 0.8, 'Prijzen zoeken voor het weekmenu', gevonden[1] + ' van ' + gevonden[2] + ' producten, ' + await p.locator('.prijskeuze-vak').count() + ' prijzen, waarvan ' + await p.locator('.prijskeuze-vak[data-geschat]').count() + ' richtprijzen');
  await p.locator('[data-focus="neem-over"]').click();
  await p.waitForFunction(function () { return /€/.test((document.querySelector('#voorstel-bedrag') || {}).textContent); }, null, { timeout: 40000 }).catch(function () {});
  eis(/€/.test(await tekst('#voorstel-bedrag')), 'Daarna staat er een bedrag op het voorstel', await tekst('#voorstel-bedrag'));

  eis(vragen.every(function (v) { return v.host === 'www.koopwizer.com' && v.methode === 'GET' && !v.inhoud && /^\/api\/v1\/(retailers|deals\?retailer=\w+&page=\d+&limit=50|products\/search\?q=[^&]+&retailers=[\w%]+&sort=(cheapest|relevance)&limit=20)$/.test(v.adres); }), 'Alleen winkel, pagina of zoekwoord gaan mee', vragen.length + ' vragen');
  eis(!fouten.length, 'Geen scriptfouten', fouten.join(' '));
  console.log(new Date().toISOString() + ', ' + (TELEFOON ? 'telefoonformaat' : 'laptopformaat') + ', Chromium: ' + (mis ? mis + ' mislukt' : 'alles geslaagd'));
  await browser.close();
  server.close();
  process.exit(mis ? 1 : 0);
})();
