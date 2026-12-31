/* Wat de twee prijslezers gemeen hebben: de lijst langslopen, de vorige prijs bewaren als er iets niet klopt, en de uitkomst opslaan. */
import { readFile, writeFile } from 'node:fs/promises';

const WACHTTIJD = 20000;
const PER_DAG = 86400000;

export const cent = (w) => (Number.isInteger(w) && w > 0 && w <= 100000 ? w : null);
export const tekst = (w, max = 120) => (typeof w === 'string' && w.trim() ? w.replace(/\s+/g, ' ').trim().slice(0, max) : null);
/** De datum in Nederland. */
export const dagVan = (tijd) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(tijd);

/**
 * Loopt de hele lijst langs.
 * lees(rij, vandaag) → { naam, cent, nuCent, acties, leverbaar, gezien }. al(rij, oude prijs, vandaag) → waar als we die pagina nu niet nog eens hoeven te openen.
 * nogEens: zo vaak proberen we aan het eind de pagina's opnieuw waar de site een storing gaf.
 * geduld: na zoveel storingen achter elkaar vragen we niet verder. Een weigering telt zwaarder: dan stoppen we na acht keer.
 * duur: na zoveel milliseconden vragen we niets meer. Zo komt er altijd iets uit, ook als een site traag is. De rest komt de volgende keer.
 * → { lijst, vers, fouten: [tekst] }
 */
export async function maakLijst({ winkel, rijen, sleutel, lees, al = () => false, vorige, nu = new Date(), pauze = 1500, nogEens = 0, geduld = 8, duur = Infinity, klok = Date.now, wacht = (ms) => new Promise((ok) => setTimeout(ok, ms)) }) {
  const vandaag = dagVan(nu);
  const oud = new Map(((vorige && vorige.producten) || []).map((p) => [p.pagina, p]));
  const uit = new Map();
  let fouten = new Map();
  let gevraagd = 0;
  let vers = 0;
  const einde = klok() + duur;
  for (let ronde = 0, over = rijen; over.length && ronde <= nogEens; ronde++) {
    fouten = new Map([...fouten].filter(([rij]) => !over.includes(rij)));
    let mis = 0; // zo vaak achter elkaar niets gekregen
    for (const rij of over) {
      const pagina = sleutel(rij);
      const was = oud.get(pagina);
      if (was && was.inhoud === rij.inhoud && al(rij, was, vandaag)) { uit.set(rij, was); vers++; continue; }
      if (mis >= geduld) { fouten.set(rij, new Error('niet gevraagd, want de site geeft niets terug')); continue; }
      if (klok() > einde) { fouten.set(rij, new Error('niet gevraagd, want de tijd was op')); continue; }
      if (gevraagd++) await wacht(ronde ? pauze * 2 : pauze);
      try {
        const p = await lees(rij, vandaag);
        uit.set(rij, { voor: rij.voor, pagina, naam: p.naam, inhoud: rij.inhoud, eenheid: rij.eenheid, ...(rij.ongeveer ? { ongeveer: true } : {}), cent: p.cent, ...(p.nuCent ? { nuCent: p.nuCent } : {}), ...(p.acties.length ? { acties: p.acties } : {}), ...(p.leverbaar === false ? { op: true } : {}), gezien: p.gezien || vandaag });
        vers++;
        mis = 0;
      } catch (e) { fouten.set(rij, e); mis += e.storing ? 1 : geduld / 8; }
    }
    over = [...fouten].filter(([, e]) => e.storing).map(([rij]) => rij);
  }
  const producten = rijen.map((rij) => {
    const er = uit.get(rij);
    if (er) return er;
    const was = oud.get(sleutel(rij)); // de prijs van een eerdere dag, maar niet langer dan twee weken en zonder afgelopen aanbieding
    if (!was || was.inhoud !== rij.inhoud || Date.parse(vandaag) - Date.parse(was.gezien) > 14 * PER_DAG) return null;
    const { nuCent, acties, ...rest } = was;
    return (acties || []).some((a) => a.tm >= vandaag) ? was : rest;
  }).filter(Boolean);
  return { lijst: { vorm: 1, winkel, gemaakt: nu.toISOString(), producten }, vers, fouten: [...fouten].map(([rij, e]) => `${sleutel(rij)}: ${e.message}`) };
}

/** Eén pagina ophalen. Er gaat niets over jou mee. Een storing bij de site proberen we later nog eens. */
export async function haalPagina(adres) {
  let r;
  try { r = await fetch(adres, { headers: { 'User-Agent': 'boodschappen-prijslezer/1.0', 'Accept-Language': 'nl' }, signal: AbortSignal.timeout(WACHTTIJD) }); }
  catch (e) { throw Object.assign(new Error('de site antwoordt niet'), { storing: true }); }
  if (!r.ok) throw Object.assign(new Error(`de site antwoordt met ${r.status}`), { storing: r.status >= 500 });
  return r.text();
}

export const leesBestand = (naam) => readFile(new URL(naam, import.meta.url), 'utf8').then(JSON.parse);
export const leesVorige = (pad) => (pad ? readFile(pad, 'utf8').then(JSON.parse).catch(() => null) : null);

/** Bewaart de uitkomst. Lukte het bij minder dan zes op de tien, dan krijgt de stap een rood kruisje. Er gaat dan ook niets verloren: verdwijnt er iets uit de lijst, dan blijft de vorige staan. */
export async function bewaar(r, aantal, naar, vorige) {
  r.fouten.forEach((f) => console.log('Overgeslagen – ' + f));
  console.log(`${r.vers} van de ${aantal} prijzen zijn bijgewerkt.`);
  if (r.vers < aantal * 0.6) {
    console.log('Dat is te weinig. De volgende keer proberen we de rest opnieuw.');
    process.exitCode = 1;
    if (!r.vers || r.lijst.producten.length < ((vorige && vorige.producten) || []).length) { console.log('De vorige lijst blijft staan.'); return; }
  }
  const regels = r.lijst.producten.map((p) => '  ' + JSON.stringify(p)).join(',\n');
  await writeFile(naar, `{"vorm":1,"winkel":"${r.lijst.winkel}","gemaakt":"${r.lijst.gemaakt}","producten":[\n${regels}\n]}\n`);
}
