/*
  Leest alle prijzen in de schappen van Jumbo waar onze ingrediënten liggen: groente, vlees, zuivel, pasta en zo verder.

  Draait een paar keer per dag bij GitHub, zie .github/workflows/prijzen.yml. Niet in de app zelf: een winkelpagina is vanuit een browser niet te lezen.
  Er gaat niets over jou mee. Jumbo ziet alleen dat een programma een paar openbare pagina's opent, één voor één en met een pauze ertussen.
  robots.txt van Jumbo staat de schappen toe en de zoekfunctie niet. Zoeken doen we hier dus niet.

  Welk product bij welk ingrediënt hoort en hoeveel erin zit, staat in regels.mjs en koppel.mjs. Alleen wat past, komt in de lijst van de app.

  Gebruik: node prijzen/lees-jumbo.mjs <vorige lijst> <nieuwe lijst>
*/
import { pathToFileURL } from 'node:url';
import { koppel } from './koppel.mjs';
import { bewaar, cent, dagVan, haalPagina, leesVorige, maakRegels, maakVrager, metVorige, tekst } from './lijst.mjs';
import { SCHAPPEN, VERSIE } from './regels.mjs';

const BASIS = 'https://www.jumbo.com/producten/';
const PER_PAGINA = 24;
const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

/** Jumbo bewaart de gegevens van de pagina als één lange lijst waarin alles naar elkaar verwijst. */
function uitpakken(html) {
  const m = /<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  const lijst = m ? JSON.parse(m[1]) : [];
  const los = (i, diep = 0) => {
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

/**
 * Eén pagina van een schap. → { totaal, producten: [{ pagina, naam, cent, nuCent, per: { cent, eenheid } | null, acties: [{ tekst, van, tm, online }] }] }
 * Reclame, uitverkochte producten en producten zonder duidelijke prijs slaan we over.
 */
export function leesSchap(html, vandaag = dagVan(new Date())) {
  const { lijst, los } = uitpakken(html);
  const uitslag = lijst.find((w) => w && !Array.isArray(w) && typeof w === 'object' && 'products' in w && 'count' in w && 'pageHeader' in w);
  const totaal = uitslag ? los(uitslag.count) : null;
  if (!Number.isInteger(totaal)) throw new Error('dit is geen schap');
  const producten = lijst.filter((w) => w && typeof w === 'object' && !Array.isArray(w) && 'sku' in w && 'inAssortment' in w && 'price' in w && 'promotions' in w).map((bron) => {
    const prijs = los(bron.price) || {};
    const link = /^\/producten\/([^/?#]+)$/.exec(los(bron.link) || '');
    const naam = tekst(los(bron.title));
    const er = los(bron.availability);
    if (los(bron.sponsored) === true || !link || !naam || !cent(prijs.price) || (er && er.isAvailable === false)) return null;
    const nu = cent(prijs.promoPrice);
    const per = prijs.pricePerUnit && cent(prijs.pricePerUnit.price) ? { cent: prijs.pricePerUnit.price, eenheid: String(prijs.pricePerUnit.unit) } : null;
    const acties = (los(bron.promotions) || []).filter((a) => a && a.group !== 'GeenBestelkosten').map((a) => {
      const t = (a.tags || []).map((x) => tekst(x && x.text, 60)).filter(Boolean);
      return { tekst: t.filter((x) => !/online/i.test(x)).join(', '), van: dagIn(a.start, vandaag), tm: dagIn(a.end, vandaag), online: t.some((x) => /online/i.test(x)) };
    }).filter((a) => a.tekst && a.tm && a.tm >= vandaag);
    return { pagina: link[1], naam, cent: prijs.price, nuCent: nu && nu < prijs.price ? nu : null, per, acties };
  }).filter(Boolean);
  return { totaal, producten };
}

/** Alle schappen. haal(schap, vanaf) → html. → { lijst, vers, aantal, fouten } */
export async function maakLijst({ schappen = [...new Set(Object.values(SCHAPPEN).flatMap((s) => s.jumbo))], haal, vorige, nu = new Date(), ...rest }) {
  const vandaag = dagVan(nu);
  const vraag = maakVrager({ haal: ([schap, vanaf]) => haal(schap, vanaf), ...rest });
  const alle = new Map();
  const fouten = [];
  for (const schap of schappen) {
    try {
      for (let vanaf = 0, totaal = 1; vanaf < totaal; vanaf += PER_PAGINA) {
        const p = leesSchap(await vraag([schap, vanaf]), vandaag);
        totaal = Math.min(p.totaal, 2000);
        p.producten.forEach((x) => { const al = alle.get(x.pagina); if (al) { if (!al.schap.includes(schap)) al.schap.push(schap); } else alle.set(x.pagina, { ...x, schap: [schap] }); });
      }
    } catch (e) { fouten.push(`${schap}: ${e.message}`); }
  }
  const nieuw = maakRegels(new Map([...koppel({ jumbo: [...alle.values()] })].map(([naam, w]) => [naam, w.jumbo])), vandaag);
  // Is alles gelezen, dan is een product dat er niet meer bij zit echt weg. Zijn de regels veranderd, dan vertrouwen we de vorige koppeling niet meer.
  return { lijst: { vorm: 1, winkel: 'jumbo', gemaakt: nu.toISOString(), gelezen: alle.size, regels: VERSIE, producten: fouten.length && vorige && vorige.regels === VERSIE ? metVorige(nieuw, vorige, vandaag) : nieuw }, vers: schappen.length - fouten.length, aantal: schappen.length, fouten };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [van, naar] = process.argv.slice(2);
  const vorige = await leesVorige(van);
  await bewaar(await maakLijst({ vorige, haal: (schap, vanaf) => haalPagina(`${BASIS}${schap}/${vanaf ? '?offSet=' + vanaf : ''}`), duur: 20 * 60000 }), naar, vorige);
}
