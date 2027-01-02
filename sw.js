/*
  Bewaart alleen de eigen, vaste bestanden van de app, zodat die offline opent.
  Google, toegangsgegevens en jouw lijst komen hier nooit langs: die staan in IndexedDB.
  Verhoog VERSIE bij elke nieuwe versie van de app.
*/
'use strict';

const VERSIE = '6.0.0';
const VOORVOEGSEL = 'fridge-economics-app-';
const CACHE = VOORVOEGSEL + VERSIE;
const BESTANDEN = [
  'index.html', 'config.js', 'manifest.webmanifest',
  'css/basis.css', 'css/week.css', 'css/tafel.css', 'css/vensters.css', 'css/plan.css',
  'css/koelkast.css', 'css/scene.css', 'css/telefoon.css',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'js/naamruimte.js', 'js/app.js',
  'js/kern/geld.js', 'js/kern/datum.js', 'js/kern/ids.js', 'js/kern/hoeveelheid.js', 'js/kern/schema.js', 'js/kern/samenvoegen.js', 'js/kern/soorten.js',
  'js/kern/plansoorten.js',
  'js/reken/structuur.js', 'js/reken/eenheden.js', 'js/reken/behoefte.js', 'js/reken/voorraad.js', 'js/reken/acties.js', 'js/reken/prijs.js', 'js/reken/mand.js',
  'js/reken/winkels.js', 'js/reken/prijsbron.js', 'js/reken/bontekst.js',
  'js/gegevens/ingredienten.js', 'js/gegevens/meer-recepten.js', 'js/gegevens/recepten.js', 'js/gegevens/meer-gerechten.js', 'js/gegevens/comfort-gerechten.js', 'js/gegevens/gerechten.js', 'js/gegevens/spullen.js', 'js/gegevens/pasta.js', 'js/gegevens/keuken.js', 'js/gegevens/invullen.js',
  'js/gegevens/weekmenu.js', 'js/gegevens/weekdemo.js', 'js/gegevens/demo.js',
  'js/plan/recept.js', 'js/plan/geschikt.js', 'js/plan/week.js', 'js/plan/wensen.js', 'js/plan/meten.js', 'js/plan/prijzer.js', 'js/plan/kansen.js', 'js/plan/rangschik.js',
  'js/plan/zoeken.js', 'js/plan/planner.js', 'js/plan/uitleg.js', 'js/plan/kosten.js', 'js/plan/vanavond.js', 'js/plan/aanpassen.js',
  'js/opslag/db.js', 'js/opslag/opslag.js', 'js/opslag/werkblad.js',
  'js/google/api.js', 'js/google/toegang.js', 'js/google/bestand.js',
  'js/sync/slot.js', 'js/sync/motor.js', 'js/sync/koppeling.js', 'js/sync/planner.js', 'js/sync/status.js', 'js/sync/verbinding.js',
  'js/schermen/dom.js', 'js/schermen/week.js', 'js/schermen/voorraad.js', 'js/schermen/eten.js', 'js/schermen/kassabon.js', 'js/schermen/proef.js',
  'js/schermen/vragen.js', 'js/schermen/keuken.js', 'js/schermen/tafel.js', 'js/schermen/plaatjes.js', 'js/schermen/tekenproduct.js', 'js/schermen/tekengerecht.js', 'js/schermen/velden.js', 'js/schermen/voorstel.js',
  'js/schermen/prioriteiten.js', 'js/schermen/maaltijd.js', 'js/schermen/weekinstellen.js', 'js/schermen/inventaris.js', 'js/schermen/profiel.js', 'js/schermen/smaak.js',
  'js/schermen/budgetten.js', 'js/schermen/vanavond.js', 'js/schermen/cijfers.js', 'js/schermen/weekmenu.js', 'js/schermen/verschil.js', 'js/schermen/google.js',
  'js/schermen/meer.js', 'js/schermen/balk.js',
  'js/kern/winkelsoorten.js', 'js/reken/grens.js', 'js/plan/restgerecht.js', 'js/plan/tijdlijn.js', 'js/plan/veranderd.js', 'js/opslag/geheugen.js',
  'js/gegevens/woorden.js', 'js/gegevens/lekker.js', 'js/gegevens/lezen.js', 'js/gegevens/administratie.js', 'js/gegevens/tijdlijn.js', 'js/gegevens/inhoud.js', 'js/gegevens/historie.js', 'js/gegevens/overdracht.js',
  'js/gegevens/aanbiedingen.js', 'js/gegevens/prijslaag.js', 'js/prijzen/koopwizer.js', 'js/prijzen/cache.js', 'js/prijzen/prijslijst.js', 'js/prijzen/winkelkoppeling.js', 'js/schermen/invoer.js',
  'js/schermen/controle.js', 'js/schermen/overzicht.js', 'js/schermen/aankoop.js', 'js/schermen/aanbiedingen.js', 'js/schermen/prijszoeker.js', 'js/schermen/goedkoop.js', 'js/schermen/overdracht.js',
  'js/schermen/lijst.js', 'js/schermen/afdruk.js', 'js/schermen/weken.js', 'js/schermen/veranderd.js',
  'js/schermen/tekenkast.js', 'js/schermen/samenhang.js', 'js/schermen/voorraadlijst.js', 'js/schermen/tijdbalk.js', 'js/schermen/detail.js', 'js/schermen/koelkast.js', 'js/schermen/dagweergave.js',
  'js/schermen/receptenboek.js', 'js/schermen/vandaag.js', 'css/winkel.css', 'css/smaak.css',
  'js/plan/koken.js', 'js/plan/kooksessie.js', 'js/plan/leren.js', 'js/gegevens/kookstappen.js', 'js/gegevens/extra-recepten.js', 'js/gegevens/receptlezer.js', 'js/gegevens/eigenrecepten.js', 'js/gegevens/oordelen.js',
  'js/schermen/kookstand.js', 'js/schermen/eigenrecept.js', 'js/schermen/beoordeling.js', 'css/kook.css', 'css/recept.css', 'css/oordeel.css'
];

const BASIS = new URL('./', self.location).href; // werkt in elke projectmap
const TOEGESTAAN = new Set(BESTANDEN.map(function (b) { return BASIS + b; }));
const INDEX = BASIS + 'index.html';
const CONFIG = BASIS + 'config.js';

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(BESTANDEN.map(function (b) { return new Request(BASIS + b, { cache: 'reload' }); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (namen) {
    return Promise.all(namen.filter(function (n) { return n.indexOf(VOORVOEGSEL) === 0 && n !== CACHE; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) { if (e.data === 'activeer') self.skipWaiting(); });

/** config.js komt bij voorkeur vers van de site, zodat een nieuwe client-ID meteen werkt. */
async function versOfBewaard(verzoek) {
  const c = await caches.open(CACHE);
  try {
    const stop = new AbortController();
    const klok = setTimeout(function () { stop.abort(); }, 3000);
    const vers = await fetch(verzoek.url, { cache: 'no-cache', signal: stop.signal });
    clearTimeout(klok);
    if (vers.ok) { await c.put(CONFIG, vers.clone()); return vers; }
  } catch (e) { /* offline of traag: gebruik de bewaarde versie */ }
  return (await c.match(CONFIG)) || Response.error();
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  const adres = e.request.url.split(/[?#]/)[0];
  const doel = adres === BASIS ? INDEX : adres;
  if (!TOEGESTAAN.has(doel)) return; // al het andere, ook Google, gaat hier ongemoeid voorbij
  e.respondWith(doel === CONFIG ? versOfBewaard(e.request)
    : caches.open(CACHE).then(function (c) { return c.match(doel); }).then(function (r) { return r || fetch(e.request); }));
});
