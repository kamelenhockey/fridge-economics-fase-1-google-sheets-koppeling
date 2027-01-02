/*
  Gedeelde opzet van de schermtests: een webserver op localhost, een nagebouwde Google en gescheiden browsers.
  Gebruikt door run.js, bon.js, week.js en winkel.js.
*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');
const maakTestGoogle = require('../testbron.js');
const zaai = require('./zaai.js');

const ROOT = path.join(__dirname, '..', '..');
const MAP = '/een-andere-map/'; // bewust niet /fridge-economics/
const ANNE = { permissionId: '111', email: 'anne@test.invalid' };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const FOTO = process.env.FOTO;

const CLIENT_ID = '123456789-abc123def.apps.googleusercontent.com';
const levert = { clientId: CLIENT_ID, swVersie: null }; // wat de server onderweg vervangt
const server = http.createServer(function (q, a) {
  const pad = decodeURIComponent(q.url.split('?')[0]);
  if (!pad.startsWith(MAP)) { a.writeHead(404); a.end(); return; }
  const bestand = path.join(ROOT, pad.slice(MAP.length) || 'index.html');
  if (!bestand.startsWith(ROOT) || !fs.existsSync(bestand) || fs.statSync(bestand).isDirectory()) { a.writeHead(404); a.end(); return; }
  let inhoud = fs.readFileSync(bestand);
  if (pad.endsWith('config.js')) inhoud = String(inhoud).replace(/GOOGLE_CLIENT_ID: "[^"]*"/, 'GOOGLE_CLIENT_ID: "' + levert.clientId + '"');
  if (pad.endsWith('/sw.js') && levert.swVersie) inhoud = String(inhoud).replace(/const VERSIE = '[^']+'/, "const VERSIE = '" + levert.swVersie + "'");
  a.writeHead(200, { 'Content-Type': TYPES[path.extname(bestand)] || 'text/plain' });
  a.end(inhoud);
});

const uitslag = [];
const paginas = new Set();
async function stap(naam, doe) {
  if (process.env.ALLEEN && !new RegExp(process.env.ALLEEN).test(naam)) return; // ALLEEN=P13 draait één stap
  try { await doe(); uitslag.push([naam, null]); console.log('geslaagd ', naam); }
  catch (e) {
    let n = 0;
    if (FOTO) for (const p of paginas) if (!p.isClosed()) await p.screenshot({ path: path.join(FOTO, 'MISLUKT-' + naam.slice(0, 3) + '-' + n++ + '.png'), timeout: 3000 }).catch(function () {}); uitslag.push([naam, e]); console.log('MISLUKT  ', naam, '\n   ', e.message.split('\n').slice(0, 14).join('\n    ')); }
}
function eis(w, tekst) { if (!w) throw new Error(tekst); }

async function begin() {
  await new Promise(function (ok) { server.listen(0, 'localhost', ok); });
  const basis = 'http://localhost:' + server.address().port + MAP;
  const google = maakTestGoogle();
  const browser = await chromium.launch();
  const fouten = [];
  const tokens = [];

  async function apparaat(naam, opties) {
    const { klok, zonderOpslag, dicht, echtBegin, ...rest } = opties || {};
    const c = await browser.newContext(Object.assign({ locale: 'nl-NL', timezoneId: 'Europe/Amsterdam' }, rest));
    c.setDefaultTimeout(9000); // vlot melden als iets ontbreekt
    if (klok) await c.clock.install({ time: new Date(klok) }); // een vaste dag, zodat de week altijd hetzelfde is
    if (zonderOpslag) await c.addInitScript(function () { IDBFactory.prototype.open = function () { throw new DOMException('geblokkeerd', 'SecurityError'); }; Object.defineProperty(window, 'localStorage', { get: function () { throw new DOMException('geblokkeerd', 'SecurityError'); } }); });
    // De meeste stappen gaan over wat er in een uitgeklapt deel staat. Daarom klapt deze opzet alles alvast open, zoals een gebruiker dat doet. dicht: true laat dat aan de test over.
    if (!dicht) await c.addInitScript(function () { new MutationObserver(function () { document.querySelectorAll('details.uitklap:not([open]):not([data-gezien])').forEach(function (d) { d.dataset.gezien = 'ja'; d.open = true; }); }).observe(document, { childList: true, subtree: true }); });
    // prijsbron: null is geblokkeerd, zoals zonder toestemming van de site. Een functie geeft per adres een vast antwoord.
    const a = { naam, c, google: 'open', offline: false, prijsbron: null, bronvragen: [], prijslijst: null, lijstvragen: [] };
    await c.route('https://www.koopwizer.com/**', async function (r) {
      const url = new URL(r.request().url());
      a.bronvragen.push({ adres: url.pathname + url.search, methode: r.request().method(), inhoud: r.request().postData(), koppen: await r.request().allHeaders() });
      const x = a.prijsbron && !a.offline ? await a.prijsbron(url) : null;
      if (!x) return r.abort('failed');
      return r.fulfill({ status: x.status || 200, headers: Object.assign({ 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Retry-After' }, x.koppen), body: typeof x.tekst === 'string' ? x.tekst : JSON.stringify(x.json) });
    });
    // De prijslijsten: null is niet te bereiken, een functie krijgt de winkel ('ah' of 'jumbo') en geeft { status, json, tekst, ms } of null.
    await c.route('https://raw.githubusercontent.com/**', async function (r) {
      const q = r.request();
      a.lijstvragen.push({ adres: q.url(), methode: q.method(), inhoud: q.postData(), koppen: await q.allHeaders() });
      const x = a.prijslijst && !a.offline ? a.prijslijst(/(\w+)\.json$/.exec(q.url())[1]) : null;
      if (!x) return r.abort('failed');
      if (x.ms) await new Promise(function (ok) { setTimeout(ok, x.ms); });
      return r.fulfill({ status: x.status || 200, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' }, body: x.tekst || JSON.stringify(x.json) }).catch(function () {}); // de pagina kan al dicht zijn
    });
    // Nagebouwd Google-venster: antwoordt kort na de klik, zoals het echte.
    await c.exposeFunction('testToestemming', function () { const t = google.token(ANNE); tokens.push(t); return t; });
    await c.route('https://accounts.google.com/gsi/client', function (r) {
      if (a.google === 'geblokkeerd' || a.offline) return r.abort();
      return r.fulfill({ contentType: 'text/javascript', body: `window.google={accounts:{oauth2:{
        hasGrantedAllScopes:()=>true,
        initTokenClient:(c)=>({requestAccessToken(){ window.laatsteVraag={prompt:c.prompt,hint:c.login_hint,scope:c.scope,actief:navigator.userActivation.isActive};
          setTimeout(async()=>c.callback({access_token:await window.testToestemming(),expires_in:3599}),150);}})}}};` });
    });
    await c.route(/https:\/\/(www|sheets)\.googleapis\.com\//, async function (r) {
      const q = r.request();
      const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
      if (a.offline) return r.abort('internetdisconnected');
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      let x;
      try { x = google.verwerk(q.method(), q.url(), await q.allHeaders(), q.postData()); } catch (e) { return r.abort('connectionreset'); }
      return r.fulfill({ status: x.status, headers: Object.assign({ 'Content-Type': 'application/json' }, cors, x.koppen), body: JSON.stringify(x.lichaam) });
    });
    a.open = async function () {
      const p = await c.newPage();
      paginas.add(p);
      p.on('pageerror', function (e) { fouten.push(naam + ': ' + e.message); });
      p.on('console', function (m) { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) fouten.push(naam + ': ' + m.text()); });
      await p.goto(basis);
      a.p = p;
      await naarWeek(p);
      // Ook na herladen verder op het weekmenu, zoals de stappen het verwachten.
      const herlaad = p.reload.bind(p);
      p.reload = async function (o) { const r = await herlaad(o); await naarWeek(p); return r; };
      return p;
    };
    /** De meeste stappen gaan over de hele week in één raster. De telefoon begint op Vandaag en het weekmenu per dag: echtBegin: true laat dat zo. */
    async function naarWeek(p) {
      if (echtBegin) return;
      await p.waitForFunction(function () { return window.FE && FE.app && FE.app.maandag; }, null, { timeout: 8000 });
      await p.evaluate(function () { if (FE.app.weergave !== 'week') FE.app.zetWeergave('week'); if (FE.app.scherm === 'vandaag') FE.app.kiesScherm('menu'); });
    }
    a.zetOffline = async function (w) { a.offline = w; await c.setOffline(w); };
    a.status = function (tekst) { return a.p.waitForFunction(function (t) { return document.getElementById('status').textContent.startsWith(t); }, tekst, { timeout: 8000 }); };
    a.foto = async function (n) { if (FOTO) await a.p.screenshot({ path: path.join(FOTO, naam + '-' + n + '.png') }); };
    a.knop = function (n) { return a.p.getByRole('button', { name: n, exact: true }); };
    /** Naar een scherm: bovenaan op de laptop, in de onderste balk op de telefoon. Prioriteiten staan daar onder Meer. */
    a.scherm = async function (n) {
      const naam = n === 'Voorraad en bon' ? 'Voorraad' : n;
      if (await a.p.locator('.schermen').isVisible()) { await a.p.locator('.schermen').getByRole('button', { name: naam }).click(); return; }
      const onder = { Weekmenu: 'Week', Boodschappen: 'Lijst', Voorraad: 'Voorraad', Vandaag: 'Vandaag' }[naam];
      await a.p.locator('.onderbalk').getByRole('button', { name: onder || 'Meer', exact: true }).click();
      if (!onder) await a.p.locator('dialog[open]').getByRole('button', { name: /^Mijn prioriteiten/ }).click();
    };
    /** Naar je eigen week op het scherm Boodschappen, of een ander scherm. */
    a.eigenWeek = async function (n) { await a.knop('Mijn eigen week').click(); await a.scherm(n || 'Boodschappen'); };
    /** Verzonnen testgegevens in je eigen week, zie zaai.js. */
    a.zaai = function (o) { return a.p.evaluate(zaai, o); };
    a.budget = async function (w) { await a.p.fill('#budget-invoer', w); await a.p.press('#budget-invoer', 'Enter'); };
    /** Wacht tot er niets meer in de wachtrij staat. Na veel wijzigingen spaart de app haar verzoeken even op voor de limiet van Google. */
    a.verstuurd = async function () {
      await a.p.waitForTimeout(300);
      await a.p.waitForFunction(function () {
        const t = document.getElementById('status').textContent;
        return /^(Bijgewerkt om|Controleer)/.test(t) && !/wacht/.test(t);
      }, null, { timeout: 25000 }).catch(async function (e) { throw new Error('niet verstuurd, status: ' + await a.p.locator('#status').innerText() + '. ' + e.message); });
    };
    /** Meer, Google Sheets, Nu synchroniseren */
    a.nu = async function () {
      await a.knop('Meer').click();
      await a.p.getByRole('button', { name: /^Google Sheets/ }).click();
      await a.knop('Nu synchroniseren').click();
      await a.p.waitForTimeout(300);
      if (await a.knop('Sluit').count()) await a.knop('Sluit').click();
      await a.verstuurd();
    };
    a.zetErop = async function (n, h, e) {
      await a.p.fill('#nieuw-naam', n);
      if (h) await a.p.fill('#nieuw-aantal', h);
      if (e) await a.p.selectOption('#nieuw-eenheid', e);
      await a.knop('Zet erop').click();
      await a.p.locator('.regel', { hasText: n }).last().waitFor();
    };
    await a.open();
    return a;
  }

  const iphone = Object.assign({}, devices['iPhone 14']);
  delete iphone.defaultBrowserType;

  async function klaar() {
    await stap('E18 Geen scriptfouten in de console', async function () { eis(!fouten.length, fouten.join('\n')); });
    await browser.close();
    server.close();
    const mis = uitslag.filter(function (x) { return x[1]; }).length;
    console.log('\n' + (uitslag.length - mis) + ' van ' + uitslag.length + ' schermtests geslaagd');
    process.exit(mis ? 1 : 0);
  }
  return { basis, google, tokens, apparaat, iphone, klaar };
}

module.exports = { begin, stap, eis, levert, ROOT, ANNE, CLIENT_ID };
