/*
  Leest de prijzen van een vaste, met de hand gecontroleerde lijst producten (producten.json) op de productpagina's van Jumbo.

  Draait elke ochtend bij GitHub, zie .github/workflows/prijzen.yml. Niet in de app zelf: een winkelpagina is vanuit een browser niet te lezen.
  Er gaat niets over jou mee. Jumbo ziet alleen dat een programma een paar openbare pagina's opent, één voor één en met een pauze ertussen.
  robots.txt van Jumbo staat productpagina's toe en de zoekfunctie niet. Zoeken doen we hier dus niet.

  Een prijs telt alleen als hij twee keer hetzelfde op de pagina staat en de inhoud van het pak nog klopt. Anders blijft de vorige prijs staan, met zijn eigen datum.

  Gebruik: node prijzen/lees-jumbo.mjs <vorige lijst> <nieuwe lijst>
*/
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const BASIS = 'https://www.jumbo.com/producten/';
const PAUZE = 1500;
const WACHTTIJD = 20000;
const PER_DAG = 86400000;
const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

const cent = (w) => (Number.isInteger(w) && w > 0 && w <= 100000 ? w : null);
const tekst = (w, max = 120) => (typeof w === 'string' && w.trim() ? w.replace(/\s+/g, ' ').trim().slice(0, max) : null);
export const nummerVan = (pagina) => (/-(\d+[A-Z]{2,3})$/.exec(pagina) || [])[1] || null;
/** De datum in Nederland. */
export const dagVan = (tijd) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(tijd);

/** Jumbo bewaart de gegevens van de pagina als één lange lijst waarin alles naar elkaar verwijst. */
function uitpakken(html) {
  const m = /<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  const lijst = m ? JSON.parse(m[1]) : [];
  const los = (i, diep) => {
    const w = lijst[i];
    if (diep > 5 || !w || typeof w !== 'object') return w;
    if (!Array.isArray(w)) return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, los(v, diep + 1)]));
    return typeof w[0] === 'string' ? los(w[1], diep + 1) : w.map((v) => los(v, diep + 1));
  };
  return { lijst, los };
}

/** "28 dec" zonder jaar: het jaar dat het dichtst bij vandaag ligt. */
function dagIn(d, vandaag) {
  const m = d ? MAANDEN.indexOf(String(d.monthShort).toLowerCase().slice(0, 3)) : -1;
  if (m < 0 || !Number.isInteger(d.date) || d.date < 1 || d.date > 31) return null;
  const jaar = Number(vandaag.slice(0, 4));
  return [jaar - 1, jaar, jaar + 1].map((j) => `${j}-${String(m + 1).padStart(2, '0')}-${String(d.date).padStart(2, '0')}`)
    .sort((a, b) => Math.abs(Date.parse(a) - Date.parse(vandaag)) - Math.abs(Date.parse(b) - Date.parse(vandaag)))[0];
}

/** Eén productpagina. → { naam, cent, nuCent, per: { cent, eenheid } | null, acties: [{ tekst, van, tm, online }], leverbaar }. Klopt er iets niet, dan komt er een fout. */
export function leesPagina(html, nummer, vandaag = dagVan(new Date())) {
  const { lijst, los } = uitpakken(html);
  const plek = lijst.findIndex((w) => w && typeof w === 'object' && !Array.isArray(w) && 'sku' in w && 'price' in w && 'promotions' in w && lijst[w.sku] === nummer);
  if (plek < 0) throw new Error('dit product staat niet op de pagina');
  const bron = lijst[plek];
  const prijs = los(bron.price, 0) || {};
  const gewoon = cent(prijs.price);
  // Dezelfde prijs staat ook in de gegevens voor zoekmachines.
  const zoek = [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } }).find((p) => p && p['@type'] === 'Product' && p.sku === nummer);
  const ook = zoek && zoek.offers ? Math.round(Number(zoek.offers.highPrice ?? zoek.offers.price) * 100) : null;
  if (!gewoon || gewoon !== ook) throw new Error(`de prijs is onduidelijk (${prijs.price} en ${ook})`);
  const per = prijs.pricePerUnit && cent(prijs.pricePerUnit.price) ? { cent: prijs.pricePerUnit.price, eenheid: String(prijs.pricePerUnit.unit) } : null;
  const nu = cent(prijs.promoPrice);
  const acties = (los(bron.promotions, 0) || []).filter((a) => a && a.group !== 'GeenBestelkosten').map((a) => {
    const t = (a.tags || []).map((x) => tekst(x && x.text, 60)).filter(Boolean);
    return { tekst: t.filter((x) => !/online/i.test(x)).join(', '), van: dagIn(a.start, vandaag), tm: dagIn(a.end, vandaag), online: t.some((x) => /online/i.test(x)) };
  }).filter((a) => a.tekst && a.tm && a.tm >= vandaag);
  const er = los(bron.availability, 0);
  return { naam: tekst(lijst[bron.title]), cent: gewoon, nuCent: nu && nu < gewoon ? nu : null, per, acties, leverbaar: !er || er.isAvailable !== false };
}

/** Zit er nog evenveel in als toen we de lijst nakeken? De kiloprijs is afgerond en hoort bij wat je nu betaalt, dus ook bij een aanbieding. */
export function inhoudKlopt(rij, p) {
  if (!rij.jumbo) return p.naam === rij.naam; // zonder kiloprijs moet de naam precies hetzelfde zijn, daar staat de inhoud in
  if (!p.per || p.per.eenheid !== rij.jumbo[1]) return false;
  const betaal = p.nuCent || p.cent;
  return Math.abs(betaal / p.per.cent / rij.jumbo[0] - 1) <= 0.02 + 0.5 / p.per.cent + 0.5 / betaal;
}

/**
 * Loopt de hele lijst langs. haal(pagina) → html. vorige: de vorige uitkomst, of null.
 * → { lijst, vers, fouten: [tekst] }
 */
export async function maakLijst({ rijen, vorige, haal, nu = new Date(), wacht = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  const vandaag = dagVan(nu);
  const oud = new Map(((vorige && vorige.producten) || []).map((p) => [p.pagina, p]));
  const producten = [];
  const fouten = [];
  let vers = 0;
  for (const [n, rij] of rijen.entries()) {
    if (n) await wacht(PAUZE);
    try {
      const p = leesPagina(await haal(rij.pagina), nummerVan(rij.pagina), vandaag);
      if (!inhoudKlopt(rij, p)) throw new Error('de inhoud van het pak is veranderd');
      producten.push({ voor: rij.voor, pagina: rij.pagina, naam: p.naam, inhoud: rij.inhoud, eenheid: rij.eenheid, ...(rij.ongeveer ? { ongeveer: true } : {}), cent: p.cent, ...(p.nuCent ? { nuCent: p.nuCent } : {}), ...(p.acties.length ? { acties: p.acties } : {}), ...(p.leverbaar ? {} : { op: true }), gezien: vandaag });
      vers++;
    } catch (e) {
      fouten.push(`${rij.pagina}: ${e.message}`);
      const al = oud.get(rij.pagina); // de prijs van een eerdere dag, maar niet langer dan twee weken en zonder afgelopen aanbieding
      if (al && al.inhoud === rij.inhoud && Date.parse(vandaag) - Date.parse(al.gezien) <= 14 * PER_DAG) {
        const { nuCent, acties, ...rest } = al;
        const loopt = (acties || []).filter((a) => a.tm >= vandaag);
        producten.push(loopt.length ? al : rest);
      }
      if (n >= 7 && !vers) { fouten.push('Jumbo geeft niets terug. We stoppen en vragen niet verder.'); break; }
    }
  }
  return { lijst: { vorm: 1, winkel: 'jumbo', gemaakt: nu.toISOString(), producten }, vers, fouten };
}

async function haalPagina(pagina) {
  const r = await fetch(BASIS + pagina, { headers: { 'User-Agent': 'boodschappen-prijslezer/1.0', 'Accept-Language': 'nl' }, signal: AbortSignal.timeout(WACHTTIJD) });
  if (!r.ok) throw new Error(`Jumbo antwoordt met ${r.status}`);
  return r.text();
}

async function start([van, naar]) {
  const rijen = JSON.parse(await readFile(new URL('./producten.json', import.meta.url), 'utf8'));
  const vorige = van ? await readFile(van, 'utf8').then(JSON.parse).catch(() => null) : null;
  const r = await maakLijst({ rijen, vorige, haal: haalPagina });
  r.fouten.forEach((f) => console.log('Overgeslagen – ' + f));
  console.log(`${r.vers} van de ${rijen.length} prijzen zijn van vandaag.`);
  if (r.vers < rijen.length * 0.6) { console.log('Dat is te weinig. De vorige lijst blijft staan.'); process.exitCode = 1; return; }
  const regels = r.lijst.producten.map((p) => '  ' + JSON.stringify(p)).join(',\n');
  await writeFile(naar, `{"vorm":1,"winkel":"jumbo","gemaakt":"${r.lijst.gemaakt}","producten":[\n${regels}\n]}\n`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await start(process.argv.slice(2));
