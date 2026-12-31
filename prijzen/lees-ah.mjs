/*
  Leest alle prijzen van Albert Heijn in de schappen waar onze ingrediënten liggen, bij ahprijsindex.nl.

  Albert Heijn houdt programma's tegen. AH Prijsindex is een aparte site, niet van Albert Heijn, die elke week de prijzen van ah.nl verzamelt.
  De prijzen vragen we één keer per week: één overzicht per schap, één voor één en met een pauze. De Bonus staat op één pagina, die vragen we elke keer.
  Er gaat niets over jou mee. De app noemt de site als bron.

  Een prijs hoort bij een week. Als dag noemen we de maandag van die week.
  Welk product bij welk ingrediënt hoort en hoeveel erin zit, staat in regels.mjs en koppel.mjs. Alleen wat past, komt in de lijst van de app.

  Gebruik: node prijzen/lees-ah.mjs <vorige lijst> <nieuwe lijst>
*/
import { pathToFileURL } from 'node:url';
import { koppel } from './koppel.mjs';
import { bewaar, cent, dagVan, haalPagina, leesVorige, maakRegels, maakVrager, metVorige, tekst } from './lijst.mjs';
import { BRUIKBAAR, SCHAPPEN, VERSIE } from './regels.mjs';

const BASIS = 'https://ahprijsindex.nl/';
const PER_DAG = 86400000;
const plus = (dag, n) => new Date(Date.parse(dag) + n * PER_DAG).toISOString().slice(0, 10);
const inCent = (w) => (/^\d{1,4}([.,]\d{1,2})?$/.test(String(w)) ? cent(Math.round(Number(String(w).replace(',', '.')) * 100)) : null);

/** De maandag van de week waar deze dag in valt. */
export const maandagVan = (dag) => plus(dag, -((new Date(dag).getUTCDay() + 6) % 7));
/** De maandag van een weeknummer. 4 januari valt altijd in week 1. */
export const maandagVanWeek = (jaar, week) => plus(maandagVan(`${jaar}-01-04`), (week - 1) * 7);

function gegevens(html) {
  const m = /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('er staan geen gegevens op de pagina');
  return JSON.parse(m[1]).props.pageProps;
}
const open = (w) => (typeof w === 'string' ? JSON.parse(w) : w);
const komma = (t) => t && t.replace(/(\d)\.(\d\d)(?!\d)/g, '$1,$2');

/** Eén overzicht. → { week: maandag, totaal, producten: [{ pagina, naam, maat, cent, gezien }], onder: [nummers van de kleinere schappen] } */
export function leesOverzicht(html) {
  const p = gegevens(html);
  const d = open(p.initData);
  if (!d || !Array.isArray(d.products) || !Number.isInteger(d.isoyear2) || !Number.isInteger(d.isoweek2)) throw new Error('dit is geen overzicht');
  const week = maandagVanWeek(d.isoyear2, d.isoweek2);
  const producten = d.products.map((x) => {
    const naam = tekst(x.product_title);
    const prijs = inCent(x.price2);
    return Number.isInteger(x.product_id) && x.product_id > 0 && naam && prijs ? { pagina: 'wi' + x.product_id, naam, maat: tekst(x.product_size, 40) || '', cent: prijs, gezien: week } : null;
  }).filter(Boolean);
  const boom = open(p.taxonomyHierarchy);
  return { week, totaal: Number(d.n) || producten.length, producten, onder: ((boom && boom.children) || []).map((k) => k.tax_id).filter(Number.isInteger) };
}

/** De Bonuspagina. → { week: maandag, acties: Map pagina → { tekst, cent } } */
export function leesBonus(html) {
  const p = gegevens(html);
  const rijen = open(p.result);
  if (!Array.isArray(rijen) || !Number.isInteger(p.initYear) || !Number.isInteger(p.initDOY)) throw new Error('dit is geen Bonuspagina');
  const acties = new Map();
  rijen.forEach((x) => { const t = komma(tekst(x && x.bonus_shieldtext, 60)); if (t && Number.isInteger(x.product_id)) acties.set('wi' + x.product_id, { tekst: t, cent: inCent(x.bonus_price) }); });
  return { week: maandagVan(plus(`${p.initYear}-01-01`, p.initDOY - 1)), acties };
}

/** Zet de Bonus van deze week erbij. Een Bonusweek loopt van maandag tot en met zondag. */
export function metBonus(p, bonus) {
  const { nuCent, acties, ...rest } = p;
  const b = bonus.acties.get(p.pagina);
  if (!b) return rest;
  // "voor 1,99" of "25% korting" geeft de prijs van één pak. Bij "2 voor 3,00" of "1 + 1 gratis" staat er de gewone prijs.
  const los = /^(voor\s|\d+\s*%)/i.test(b.tekst) && b.cent && b.cent < p.cent ? b.cent : null;
  const { gezien, ...voor } = rest;
  return { ...voor, ...(los ? { nuCent: los } : {}), acties: [{ tekst: b.tekst, van: bonus.week, tm: plus(bonus.week, 6), online: /online/i.test(b.tekst) }], gezien };
}

/**
 * Alle schappen. haal(pad) → html. → { lijst, vers, aantal, fouten }
 * Een schap van deze week vragen we niet nog eens. Staat bij twee schappen de nieuwe week er nog niet, dan kijken we de volgende keer weer.
 */
export async function maakLijst({ schappen = [...new Set(Object.values(SCHAPPEN).flatMap((s) => s.ah))], haal, vorige: oud, nu = new Date(), ...rest }) {
  // Zijn er regels bij gekomen, dan lezen we alle schappen opnieuw. Tot die tijd houden we de prijzen die we al hadden.
  const vorige = oud && oud.regels >= BRUIKBAAR ? (oud.regels === VERSIE ? oud : { ...oud, schappen: {} }) : null;
  const vandaag = dagVan(nu);
  const maandag = maandagVan(vandaag);
  const vraag = maakVrager({ haal, ...rest });
  const klaar = { ...(vorige && vorige.schappen) };
  const alle = new Map();
  const fouten = [];
  let nogOud = 0;
  let vers = 0;
  let vorigeWeek = false;
  let gat = false; // er ontbreekt een stukje van een schap
  // Eerst de Bonus: die telt het meest, en is maar één pagina.
  let bonus = null;
  const leesDeBonus = async () => {
    try { const b = leesBonus(await vraag('discount')); if (b.week === maandag) bonus = b; else return 'Bonus: de pagina is nog van vorige week'; }
    catch (e) { return 'Bonus: ' + e.message; }
    return null;
  };
  let bonusFout = await leesDeBonus();
  const lees = async (nummer, diep) => {
    const p = leesOverzicht(await vraag('overview/' + nummer));
    if (p.week < plus(maandag, -7)) throw new Error(`de prijzen zijn te oud (week van ${p.week})`);
    let uit = p.producten;
    // Er staan er hooguit 150 op een pagina. Zijn het er meer, dan lezen we ook de kleinere schappen.
    // Geeft een kleiner schap een storing, dan houden we wat er wel is en vragen we het grote schap de volgende keer opnieuw.
    let half = false;
    if (p.totaal > p.producten.length && diep < 2) for (const n of p.onder) {
      try { const k = await lees(n, diep + 1); uit = uit.concat(k.producten); half = half || k.half; }
      catch (e) { gat = true; half = half || !!e.storing || /niet gevraagd/.test(e.message); fouten.push(`schap ${nummer}, deel ${n}: ${e.message}`); }
    }
    return { week: p.week, producten: uit, half };
  };
  for (const nummer of schappen) {
    if (klaar[nummer] === maandag || (nogOud >= 2 && klaar[nummer] === plus(maandag, -7))) { vers++; vorigeWeek = vorigeWeek || klaar[nummer] !== maandag; continue; }
    try {
      const p = await lees(nummer, 0);
      p.producten.forEach((x) => { const al = alle.get(x.pagina); if (al) { if (!al.schap.includes(nummer)) al.schap.push(nummer); } else alle.set(x.pagina, { ...x, schap: [nummer] }); });
      if (!p.half) klaar[nummer] = p.week;
      if (p.week < maandag) { nogOud++; vorigeWeek = true; } else nogOud = -Infinity;
      vers++;
    } catch (e) { fouten.push(`schap ${nummer}: ${e.message}`); }
  }

  // Gaf de Bonuspagina net een storing, dan proberen we hem aan het eind nog eens.
  if (bonusFout && !/vorige week/.test(bonusFout)) bonusFout = await leesDeBonus();
  if (bonusFout) fouten.push(bonusFout);

  const nieuw = maakRegels(new Map([...koppel({ ah: [...alle.values()] })].map(([naam, w]) => [naam, w.ah])), vandaag);
  let producten = metVorige(nieuw, vorige, vandaag);
  // Zijn alle schappen van deze week gelezen, dan is een prijs van vorige week van een product dat er niet meer is.
  // Waren de regels veranderd, dan is alles net opnieuw gelezen en telt een oude koppeling niet meer.
  if (vers === schappen.length && !vorigeWeek && !gat) producten = oud && oud.regels !== VERSIE ? nieuw : producten.filter((p) => p.gezien >= maandag);
  if (bonus) producten = producten.map((p) => metBonus(p, bonus));
  const gelezen = Math.max(alle.size, (vorige && vorige.gelezen) || 0);
  return { lijst: { vorm: 1, winkel: 'ah', gemaakt: nu.toISOString(), gelezen, regels: VERSIE, schappen: klaar, producten }, vers, aantal: schappen.length, fouten };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [van, naar] = process.argv.slice(2);
  const vorige = await leesVorige(van);
  await bewaar(await maakLijst({ vorige, haal: (pad) => haalPagina(BASIS + pad), pauze: 2000, nogEens: 6, duur: 48 * 60000 }), naar, vorige);
}
