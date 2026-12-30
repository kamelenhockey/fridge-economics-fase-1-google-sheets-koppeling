/*
  De app met de échte prijsbron. Alle andere tests gebruiken vaste, verzonnen antwoorden.

  node tests/e2e/live.js [laptop|iphone]

  Stelt ongeveer 15 vragen aan KoopWizer. Draai dit dus niet steeds opnieuw: de bron staat 60 vragen per minuut toe.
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

  eis(vragen.every(function (v) { return v.host === 'www.koopwizer.com' && v.methode === 'GET' && !v.inhoud && /^\/api\/v1\/(retailers|deals\?retailer=\w+&page=\d+&limit=50|products\/search\?q=Penne&retailers=[\w%]+&sort=cheapest&limit=20)$/.test(v.adres); }), 'Alleen winkel, pagina of zoekwoord gaan mee', vragen.length + ' vragen');
  eis(!fouten.length, 'Geen scriptfouten', fouten.join(' '));
  console.log(new Date().toISOString() + ', ' + (TELEFOON ? 'telefoonformaat' : 'laptopformaat') + ', Chromium: ' + (mis ? mis + ' mislukt' : 'alles geslaagd'));
  await browser.close();
  server.close();
  process.exit(mis ? 1 : 0);
})();
