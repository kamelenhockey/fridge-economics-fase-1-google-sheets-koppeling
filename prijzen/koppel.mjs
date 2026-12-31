/*
  Van een schap vol winkelproducten naar: dit pak hoort bij dit ingrediënt, en er zit zoveel in. De regels staan in regels.mjs.

  Twijfel is altijd nee. Weten we niet hoeveel er in een pak zit, of is de prijs per kilo onwaarschijnlijk, dan valt het product weg.
*/
import { ML, NOOIT, RIJEN, SCHAPPEN, STUKS } from './regels.mjs';

const kaal = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim();
const vorm = (t) => new RegExp(t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
/** Een paar korte woorden tellen alleen aan het begin van een woord. Anders valt met "ijs" ook "radijs" weg. */
const nooit = (mag) => vorm(NOOIT.split('|').filter((w) => !mag.split('|').includes(w)).map((w) => (/^(ijs|sap|dip|kit|shot|sate)$/.test(w) ? '\\b' + w : w)).join('|'));

export const REGELS = RIJEN.map(([naam, schap, ja, nee, x = {}]) => ({ naam, eenheid: STUKS.includes(naam) ? 'stuks' : ML.includes(naam) ? 'ml' : 'g', schap: schap.split('|'), ja: vorm(ja), nee: vorm(nee), nooit: nooit(x.mag || ''), ...x }));

const getal = (t) => Number(t.replace(',', '.'));
const GRAM = { kg: 1000, kilogram: 1000, kilo: 1000, g: 1, gr: 1, gram: 1, l: 1000, liter: 1000, ml: 1, cl: 10 };
/** "2 x 150 g", "ca. 1,5 kg", "los per 500 g", "6 stuks" → { gram, stuks, ongeveer } */
export function leesMaat(t) {
  const s = kaal(t);
  const uit = { gram: null, stuks: null, ongeveer: /\bca\b|ongeveer|minimaal/.test(s) };
  const keer = /(\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*(kg|kilogram|gram|gr|g|liter|l|ml|cl)\b/.exec(s);
  if (keer) { uit.gram = Number(keer[1]) * getal(keer[2]) * GRAM[keer[3]]; uit.stuks = Number(keer[1]); return uit; }
  const m = [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|kilogram|gram|gr|g|liter|l|ml|cl)\b/g)].pop();
  if (m) uit.gram = getal(m[1]) * GRAM[m[2]]; else if (/per kilo\b/.test(s)) uit.gram = 1000;
  const n = [...s.matchAll(/(\d+)\s*(?:stuks|stuk|st|pack|sticks|vissticks|broodjes|wraps|tortilla's|tortillas|eieren)\b/g)].pop();
  const dubbel = /(\d+)\s*x\s*(\d+)\s*(?:stuks|blokjes|tabletten)\b/.exec(s);
  if (dubbel) uit.stuks = Number(dubbel[1]) * Number(dubbel[2]); else if (n) uit.stuks = Number(n[1]); else if (/^(per )?stuk$/.test(s)) uit.stuks = 1;
  return uit;
}

/** Hoeveel zit erin, in de eenheid van het ingrediënt? → { inhoud, ongeveer } of null */
export function inhoudVan(p, r, eenheid) {
  const tekst = p.maat != null ? p.maat : p.naam;
  const m = leesMaat(tekst);
  const los = p.maat != null ? leesMaat(p.naam) : m;
  // Jumbo noemt de prijs per kilo. Daaruit volgt hoeveel erin zit, bij een blik al zonder het vocht.
  const betaal = p.nuCent && p.nuCent < p.cent ? p.nuCent : p.cent;
  let gram = m.gram;
  let ongeveer = m.ongeveer;
  let droog = false;
  if (p.per && (p.per.eenheid === 'kg' || p.per.eenheid === 'l')) {
    const uitPer = betaal / p.per.cent * 1000;
    const speling = 0.03 + 0.5 / p.per.cent + 0.5 / betaal;
    if (gram == null) { gram = uitPer; ongeveer = true; }
    else if (Math.abs(uitPer / gram - 1) > speling) {
      if (!r.uitlek && !r.telt && !r.brood && Math.abs(uitPer / gram - 1) > 0.25) return null; // de naam en de kiloprijs spreken elkaar tegen
      if (uitPer < gram) { gram = Math.round(uitPer / 5) * 5; droog = true; }
    }
  }
  if (gram != null && r.ah && p.maat != null && gram > 200) { gram = Math.round(gram * r.ah / 5) * 5; ongeveer = true; }
  if (gram != null && r.uitlek && r.uitlek < 1 && !droog && !(r.vers && p.vers)) { gram = Math.round(gram * r.uitlek / 5) * 5; ongeveer = true; }
  if (r.brood) return /\bhalf\b|halfje|halve/.test(kaal(p.naam)) ? { inhoud: 11, ongeveer: true } : gram && gram < 550 ? { inhoud: Math.max(4, Math.round(gram / 36)), ongeveer: true } : { inhoud: 22, ongeveer: true };
  if (eenheid !== 'stuks') {
    if (gram) return { inhoud: Math.round(gram), ongeveer: ongeveer || (p.maat != null && /\bl\b|liter/.test(kaal(p.maat)) && eenheid === 'g') };
    const n = m.stuks || los.stuks || (p.per && p.per.eenheid === 'pieces' ? Math.round(betaal / p.per.cent) : null) || (/bos|per stuk/.test(kaal(tekst)) ? 1 : null);
    return n && r.stuk ? { inhoud: n * r.stuk, ongeveer: true } : null;
  }
  if (r.telt === 'blokjes') { // bouillon: "3 x 8 stuks", "120 g" met blokjes van 10 gram
    const n = m.stuks || los.stuks;
    if (/\d ?(ml|cl|l|liter)\b/.test(kaal(tekst))) return null; // kant-en-klare bouillon in een pot is geen blokje
    return n && n > 3 ? { inhoud: n, ongeveer: false } : gram ? { inhoud: Math.round(gram / r.stuk), ongeveer: true } : null;
  }
  const n = m.stuks || los.stuks || (p.per && p.per.eenheid === 'pieces' ? Math.round(betaal / p.per.cent) : null);
  if (n && r.telt !== 'gram') return { inhoud: n, ongeveer: false };
  const een = r.naam === 'Wraps' ? (/small/.test(kaal(p.naam)) ? 25 : /medium/.test(kaal(p.naam)) ? 40 : r.stuk) : r.stuk;
  if (gram && een) { const k = Math.round(gram / een); return k ? { inhoud: k, ongeveer: true } : null; }
  return /tros/.test(kaal(tekst)) ? { inhoud: 5, ongeveer: true } : null;
}

const inSchap = (winkel, p, namen) => namen.some((n) => SCHAPPEN[n][winkel].some((s) => p.schap.some((x) => (winkel === 'ah' ? String(x) === String(s) : x === s || x.startsWith(s + '/')))));

/** Past dit product bij deze regel? Alleen op naam en schap. */
export function past(winkel, p, r) {
  const naam = kaal(p.naam);
  return r.ja.test(naam) && !r.nee.test(naam) && !r.nooit.test(naam) && inSchap(winkel, p, r.schap);
}

/**
 * producten: { jumbo: [{ pagina, naam, cent, nuCent, per, schap: [adres] }], ah: [{ pagina, naam, maat, cent, schap: [nummer] }] }
 * → Map ingrediënt → { ah: [rij], jumbo: [rij] }, goedkoopste per kilo, liter of stuk eerst
 */
export function koppel(producten) {
  const uit = new Map();
  REGELS.forEach((r) => {
    const eenheid = r.eenheid;
    const per = {};
    Object.keys(producten).forEach((winkel) => {
      per[winkel] = producten[winkel].filter((p) => past(winkel, p, r)).map((p) => {
        const i = inhoudVan(Object.assign({ vers: !p.schap.some((x) => /^conserven|\/pitten-en-zuidvruchten|^2723$/.test(String(x))) }, p), r, eenheid);
        if (!i || !(i.inhoud > 0)) return null;
        const maat = p.cent / 100 / i.inhoud * (eenheid === 'stuks' ? 1 : 1000);
        return maat < r.kilo[0] || maat > r.kilo[1] ? null : { ...p, inhoud: i.inhoud, eenheid, ongeveer: i.ongeveer, maatprijs: maat };
      }).filter(Boolean).sort((a, b) => a.maatprijs - b.maatprijs || (a.pagina < b.pagina ? -1 : 1));
    });
    uit.set(r.naam, per);
  });
  return uit;
}
