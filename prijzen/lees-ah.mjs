/*
  Leest de prijzen van Albert Heijn bij ahprijsindex.nl, voor een vaste, met de hand gecontroleerde lijst producten (producten-ah.json).

  Albert Heijn houdt programma's tegen. AH Prijsindex is een aparte site, niet van Albert Heijn, die elke week de prijzen van ah.nl verzamelt.
  Wij openen daar alleen de pagina's van onze eigen producten, één voor één, met een pauze, en zodra de prijs van deze week binnen is die week niet meer.
  Er gaat niets over jou mee. De app noemt de site als bron.

  Een prijs telt alleen als hij twee keer hetzelfde op de pagina staat, echt is gemeten en de maat van het pak nog klopt.
  Een prijs hoort bij een week. Als dag noemen we de maandag van die week.

  Gebruik: node prijzen/lees-ah.mjs <vorige lijst> <nieuwe lijst>
*/
import { pathToFileURL } from 'node:url';
import { bewaar, cent, dagVan, haalPagina, leesBestand, leesVorige, maakLijst as loop, tekst } from './lijst.mjs';

const BASIS = 'https://ahprijsindex.nl/product/';
const PER_DAG = 86400000;
const plus = (dag, n) => new Date(Date.parse(dag) + n * PER_DAG).toISOString().slice(0, 10);
const inCent = (w) => (/^\d{1,4}([.,]\d{1,2})?$/.test(String(w)) ? cent(Math.round(Number(String(w).replace(',', '.')) * 100)) : null);
const maat = (w) => String(w || '').toLowerCase().replace(/\./g, ',').replace(/\s+/g, ' ').trim();

/** De maandag van de week waar deze dag in valt. */
export const maandagVan = (dag) => plus(dag, -((new Date(dag).getUTCDay() + 6) % 7));
/** De maandag van een weeknummer. 4 januari valt altijd in week 1. */
export const maandagVanWeek = (jaar, week) => plus(maandagVan(`${jaar}-01-04`), (week - 1) * 7);

/** "[2026-12-28,2027-01-04)" loopt tot en met 3 januari. */
function periode(w) {
  const m = /^\[(\d{4}-\d\d-\d\d),(\d{4}-\d\d-\d\d)\)$/.exec(w || '');
  return m && m[1] < m[2] ? { van: m[1], tm: plus(m[2], -1) } : null;
}

/** "voor 1.99" wordt "voor 1,99", zoals bij Jumbo. */
const komma = (t) => t && t.replace(/(\d)\.(\d\d)(?!\d)/g, '$1,$2');

/** Eén productpagina. → { naam, cent, nuCent, acties: [{ tekst, van, tm, online }], gezien: maandag }. Klopt er iets niet, dan komt er een fout. */
export function leesPagina(html, rij, vandaag = dagVan(new Date())) {
  const m = /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  const p = m ? JSON.parse(m[1]).props.pageProps : {};
  const info = p.productInfo;
  if (!info || info.product_id !== rij.nummer) throw new Error('dit product staat niet op de pagina');
  if (maat(info.product_size) !== maat(rij.maat)) throw new Error(`de inhoud van het pak is veranderd (${info.product_size})`);
  // De nieuwste week die echt is gemeten. Tussenliggende weken vult de site soms zelf in.
  const laatste = (Array.isArray(p.prices) ? p.prices : []).filter((x) => x && x.is_interpolated === false && Number.isInteger(x.isoyear) && Number.isInteger(x.isoweek))
    .map((x) => ({ cent: inCent(x.price), dag: maandagVanWeek(x.isoyear, x.isoweek) })).filter((x) => x.dag <= vandaag).sort((a, b) => (a.dag < b.dag ? 1 : -1))[0];
  if (!laatste || !laatste.cent) throw new Error('er staat geen prijs');
  if (laatste.dag < plus(maandagVan(vandaag), -7)) throw new Error(`de prijs is te oud (week van ${laatste.dag})`);
  const ook = /€\s*([\d.,]+)\s*<span[^>]*>\s*huidig/.exec(html);
  if (!ook || inCent(ook[1]) !== laatste.cent) throw new Error('de prijs is onduidelijk');
  // Van de Bonus nemen we wat nu loopt, of anders wat het eerst begint.
  const bonus = (Array.isArray(p.discounts) ? p.discounts : []).map((x) => ({ ...periode(x && x.bonus_range), tekst: komma(tekst(x && x.bonus_shieldtext, 60)), cent: inCent(x && x.bonus_price) }))
    .filter((x) => x.van && x.tekst && x.tm >= vandaag).sort((a, b) => (a.van > b.van ? 1 : -1))[0];
  // "voor 1.99" of "25% korting" geeft de prijs van één pak. Bij "2 voor 3.00" of "1 + 1 gratis" staat er de gewone prijs.
  const los = bonus && /^(voor\s|\d+\s*%)/i.test(bonus.tekst) && bonus.cent && bonus.cent < laatste.cent ? bonus.cent : null;
  // De inhoud komt achter de naam, zoals bij Jumbo. De app haalt hem weg als hij dubbel zou staan.
  const titel = tekst(info.product_title);
  if (!titel) throw new Error('er staat geen naam');
  const naam = titel + (/^\d+([.,]\d+)?\s*(kg|g|l|ml|stuks)$/i.test(rij.maat) ? ' ' + rij.maat : '');
  return { naam, cent: laatste.cent, nuCent: los, acties: bonus ? [{ tekst: bonus.tekst, van: bonus.van, tm: bonus.tm, online: /online/i.test(bonus.tekst) }] : [], gezien: laatste.dag };
}

/**
 * De hele lijst van Albert Heijn. haal(nummer) → html.
 * Een prijs van deze week vragen we niet nog eens. En staat bij drie producten de nieuwe week er nog niet, dan kijken we morgen weer.
 */
export function maakLijst({ rijen, haal, ...rest }) {
  let nogOud = 0;
  const al = (rij, was, vandaag) => was.gezien === maandagVan(vandaag) || (nogOud >= 3 && was.gezien === plus(maandagVan(vandaag), -7));
  const lees = async (rij, vandaag) => {
    const p = leesPagina(await haal(rij.nummer), rij, vandaag);
    if (p.gezien < maandagVan(vandaag)) nogOud++; else nogOud = -Infinity;
    return p;
  };
  return loop({ winkel: 'ah', rijen, sleutel: (rij) => 'wi' + rij.nummer, al, lees, ...rest });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [van, naar] = process.argv.slice(2);
  const rijen = await leesBestand('./producten-ah.json');
  const vorige = await leesVorige(van);
  await bewaar(await maakLijst({ rijen, vorige, haal: (nummer) => haalPagina(BASIS + nummer), pauze: 2500, nogEens: 4, geduld: 20, duur: 20 * 60000 }), rijen.length, naar, vorige);
}
