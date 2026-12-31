/*
  De app met de échte prijslijsten en de échte aanbiedingen. Alle andere tests gebruiken vaste, verzonnen antwoorden.

  node tests/e2e/live.js [laptop|iphone] [map]

  Met een tweede woord leest de app ah.json en jumbo.json uit die map op je eigen computer, bijvoorbeeld de lijsten die je net met prijzen/lees-ah.mjs en prijzen/lees-jumbo.mjs hebt gemaakt.
  Stelt ongeveer 15 vragen aan KoopWizer. Dat staat 60 vragen per minuut toe.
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
const LIJSTEN = process.argv[3];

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
  if (LIJSTEN) await c.route('https://raw.githubusercontent.com/**', function (r) { return r.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, body: fs.readFileSync(path.join(LIJSTEN, path.basename(new URL(r.request().url()).pathname)), 'utf8') }); });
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

  // De prijzen van AH en Jumbo voor een heel weekmenu.
  await p.locator('.schermen').getByRole('button', { name: 'Weekmenu' }).click();
  await p.getByRole('button', { name: 'Volgende week' }).click();
  await p.getByRole('button', { name: 'Hele week' }).click();
  await p.locator('.voorstel [data-focus="zoek-prijzen"]').waitFor({ timeout: 40000 });
  const zonder = await tekst('#voorstel-bedrag');
  const n = vragen.length;
  await p.locator('.voorstel [data-focus="zoek-prijzen"]').click();
  await p.locator('dialog [data-focus="neem-over"], dialog [data-focus="opnieuw"]').first().waitFor();
  const venster = await tekst('dialog');
  const pakken = await p.locator('.prijskeuze-vak').count();
  eis(zonder === 'Nog niet compleet' && pakken >= 160 && !/Niet in de lijst/.test(venster), 'Prijzen van AH en Jumbo' + (LIJSTEN ? ' (lijsten van deze computer)' : ''), pakken + ' prijzen');
  eis(/AH Prijzen van[^.]*AH Prijsindex\./.test(venster) && /Jumbo Prijzen van[^.]*Jumbo\.com(, gelezen om \d\d\.\d\d uur)?\./.test(venster), 'Bij elke winkel staat van welke dag of week en waar het vandaan komt', (/AH Prijzen van.*?Jumbo\.com(, gelezen om \d\d\.\d\d uur)?\./.exec(venster) || [venster.slice(0, 200)])[0]);
  const telt = /AH bij (\d+) en Jumbo bij (\d+) producten/.exec(venster);
  eis(!!telt && +telt[1] > 0 && +telt[2] > 0, 'Vergeleken', telt ? 'AH ' + telt[1] + ' keer het goedkoopst, Jumbo ' + telt[2] + ' keer' : '');
  const lijst = vragen.slice(n).filter(function (v) { return v.host === 'raw.githubusercontent.com'; });
  eis(lijst.length === 2 && lijst.every(function (v) { return v.methode === 'GET' && !v.inhoud && /\/prijzen\/(ah|jumbo)\.json$/.test(v.adres); }), 'Eén verzoek per winkel, zonder iets over jou');
  await p.locator('[data-focus="neem-over"]').click();
  await p.waitForFunction(function () { return /€/.test((document.querySelector('#voorstel-bedrag') || {}).textContent); }, null, { timeout: 40000 }).catch(function () {});
  eis(/€/.test(await tekst('#voorstel-bedrag')), 'Daarna staat er een bedrag op het voorstel', await tekst('#voorstel-bedrag'));

  await p.locator('.voorstel').getByRole('button', { name: 'Toepassen' }).click();
  await p.locator('.schermen').getByRole('button', { name: 'Voorraad en bon' }).click();
  const bon = await tekst('.bon-keuze:visible');
  eis((bon.match(/€ ?\d/g) || []).length === 3, 'Op de bon staan drie bedragen: vrij kiezen, alles bij AH en alles bij Jumbo', bon);

  eis(vragen.every(function (v) { return lijst.indexOf(v) !== -1 || (v.host === 'www.koopwizer.com' && v.methode === 'GET' && !v.inhoud && /^\/api\/v1\/(retailers|deals\?retailer=\w+&page=\d+&limit=50)$/.test(v.adres)); }), 'Voor aanbiedingen gaan alleen winkel en pagina mee', (vragen.length - lijst.length) + ' vragen');
  eis(!fouten.length, 'Geen scriptfouten', fouten.join(' '));
  console.log(new Date().toISOString() + ', ' + (TELEFOON ? 'telefoonformaat' : 'laptopformaat') + ', Chromium: ' + (mis ? mis + ' mislukt' : 'alles geslaagd'));
  await browser.close();
  server.close();
  process.exit(mis ? 1 : 0);
})();
