/* Wat de twee prijslezers gemeen hebben: pagina's vragen met een pauze ertussen, oude prijzen bewaren als er iets misging, en de uitkomst opslaan. */
import { readFile, writeFile } from 'node:fs/promises';

const WACHTTIJD = 25000;
const PER_DAG = 86400000;

export const cent = (w) => (Number.isInteger(w) && w > 0 && w <= 100000 ? w : null);
export const tekst = (w, max = 120) => (typeof w === 'string' && w.trim() ? w.replace(/\s+/g, ' ').trim().slice(0, max) : null);
/** De datum in Nederland. */
export const dagVan = (tijd) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(tijd);

/**
 * Vraagt pagina's één voor één, met een pauze ertussen.
 * nogEens: zo vaak proberen we een pagina opnieuw als de site een storing geeft.
 * geduld: lukt er zoveel keer achter elkaar niets, dan vragen we niet verder. Een weigering telt vier keer zo zwaar als een storing.
 * duur: na zoveel milliseconden vragen we niets meer. Zo komt er altijd iets uit, ook als een site traag is. De rest komt de volgende keer.
 */
export function maakVrager({ haal, pauze = 1500, nogEens = 2, geduld = 24, duur = Infinity, klok = Date.now, wacht = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  const einde = klok() + duur;
  let gevraagd = 0;
  let mis = 0;
  return async function vraag(wat) {
    for (let keer = 0; ; keer++) {
      if (mis >= geduld) throw new Error('niet gevraagd, want de site geeft niets terug');
      if (klok() > einde) throw new Error('niet gevraagd, want de tijd was op');
      if (gevraagd++) await wacht(keer ? pauze * 2 : pauze);
      try { const html = await haal(wat); mis = 0; return html; }
      catch (e) { mis += e.storing ? 1 : 4; if (!e.storing || keer >= nogEens) throw e; }
    }
  };
}

/** Eén pagina ophalen. Er gaat niets over jou mee. Een storing bij de site proberen we later nog eens. */
export async function haalPagina(adres) {
  let r;
  try { r = await fetch(adres, { headers: { 'User-Agent': 'boodschappen-prijslezer/1.0', 'Accept-Language': 'nl' }, signal: AbortSignal.timeout(WACHTTIJD) }); }
  catch (e) { throw Object.assign(new Error('de site antwoordt niet'), { storing: true }); }
  if (!r.ok) throw Object.assign(new Error(`de site antwoordt met ${r.status}`), { storing: r.status >= 500 });
  return r.text();
}

/**
 * Van gekoppelde producten naar regels voor de app. Elk product hoort bij één ingrediënt: de eerste regel die past.
 * gekoppeld: Map ingrediënt → [product], zie koppel.mjs
 */
export function maakRegels(gekoppeld, vandaag) {
  const uit = new Map();
  gekoppeld.forEach((lijst, voor) => lijst.forEach((p) => {
    if (uit.has(p.pagina)) return;
    uit.set(p.pagina, { voor, pagina: p.pagina, naam: p.naam, inhoud: p.inhoud, eenheid: p.eenheid, ...(p.ongeveer ? { ongeveer: true } : {}), cent: p.cent, ...(p.nuCent ? { nuCent: p.nuCent } : {}), ...(p.acties && p.acties.length ? { acties: p.acties } : {}), gezien: p.gezien || vandaag });
  }));
  return [...uit.values()];
}

/** Wat er nu niet bij zat, houden we nog even: hooguit twee weken, en zonder afgelopen aanbieding. */
export function metVorige(nieuw, vorige, vandaag) {
  const al = new Set(nieuw.map((p) => p.pagina));
  return nieuw.concat(((vorige && vorige.producten) || []).filter((p) => !al.has(p.pagina) && Date.parse(vandaag) - Date.parse(p.gezien) <= 14 * PER_DAG).map((p) => {
    if ((p.acties || []).some((a) => a.tm >= vandaag)) return p;
    const { nuCent, acties, ...rest } = p;
    return rest;
  }));
}

export const leesVorige = (pad) => (pad ? readFile(pad, 'utf8').then(JSON.parse).catch(() => null) : null);

/**
 * Bewaart de uitkomst. r: { lijst, vers: zoveel schappen gelezen, aantal: zoveel schappen, fouten }
 * Lukte het bij minder dan zes op de tien schappen, dan krijgt de stap een rood kruisje. Zou de lijst daardoor korter worden, dan blijft de vorige staan.
 */
export async function bewaar(r, naar, vorige) {
  r.fouten.forEach((f) => console.log('Overgeslagen – ' + f));
  console.log(`${r.vers} van de ${r.aantal} schappen gelezen: ${r.lijst.gelezen} producten bekeken, ${r.lijst.producten.length} passen bij de recepten.`);
  const was = ((vorige && vorige.producten) || []).length;
  const weinig = r.vers < r.aantal * 0.6;
  if (weinig) { console.log('Dat is te weinig. De volgende keer proberen we de rest opnieuw.'); process.exitCode = 1; }
  if (!r.lijst.producten.length || (weinig && r.lijst.producten.length < was)) { console.log('De vorige lijst blijft staan.'); return; }
  const { producten, ...kop } = r.lijst;
  await writeFile(naar, JSON.stringify(kop).slice(0, -1) + ',"producten":[\n' + producten.map((p) => '  ' + JSON.stringify(p)).join(',\n') + '\n]}\n');
}
