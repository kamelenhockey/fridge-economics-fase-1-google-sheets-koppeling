/*
  Leest de prijzen van een vaste, met de hand gecontroleerde lijst producten (producten.json) op de productpagina's van Jumbo.

  Draait vier keer per dag bij GitHub, zie .github/workflows/prijzen.yml. Jumbo verandert prijzen ook overdag. Niet in de app zelf: een winkelpagina is vanuit een browser niet te lezen.
  Er gaat niets over jou mee. Jumbo ziet alleen dat een programma een paar openbare pagina's opent, één voor één en met een pauze ertussen.
  robots.txt van Jumbo staat productpagina's toe en de zoekfunctie niet. Zoeken doen we hier dus niet.

  Een prijs telt alleen als hij twee keer hetzelfde op de pagina staat en de inhoud van het pak nog klopt. Anders blijft de vorige prijs staan, met zijn eigen datum.

  Gebruik: node prijzen/lees-jumbo.mjs <vorige lijst> <nieuwe lijst>
*/
import { pathToFileURL } from 'node:url';
import { bewaar, cent, dagVan, haalPagina, leesBestand, leesVorige, maakLijst as loop, tekst } from './lijst.mjs';

const BASIS = 'https://www.jumbo.com/producten/';
const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

export const nummerVan = (pagina) => (/-(\d+[A-Z]{2,3})$/.exec(pagina) || [])[1] || null;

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

/** De hele lijst van Jumbo. haal(pagina) → html. */
export function maakLijst({ rijen, haal, ...rest }) {
  return loop({ winkel: 'jumbo', rijen, sleutel: (rij) => rij.pagina, ...rest, lees: async (rij, vandaag) => {
    const p = leesPagina(await haal(rij.pagina), nummerVan(rij.pagina), vandaag);
    if (!inhoudKlopt(rij, p)) throw new Error('de inhoud van het pak is veranderd');
    return p;
  } });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [van, naar] = process.argv.slice(2);
  const rijen = await leesBestand('./producten.json');
  const vorige = await leesVorige(van);
  await bewaar(await maakLijst({ rijen, vorige, haal: (pagina) => haalPagina(BASIS + pagina), nogEens: 1, duur: 12 * 60000 }), rijen.length, naar, vorige);
}
