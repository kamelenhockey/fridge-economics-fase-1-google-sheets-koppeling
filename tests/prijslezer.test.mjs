/*
  Test de prijslezer met zelfgemaakte pagina's. Er gaat niets naar het internet.

  node --test tests/prijslezer.test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { leesPagina, inhoudKlopt, maakLijst, nummerVan } from '../prijzen/lees-jumbo.mjs';
import { bewaar, dagVan, leesVorige } from '../prijzen/lijst.mjs';
import * as ah from '../prijzen/lees-ah.mjs';

const VANDAAG = '2026-12-30';
const NU = new Date(VANDAAG + 'T05:00:00Z');

/** Een nagebouwde productpagina: dezelfde twee blokken met gegevens als op een echte pagina, met verzonnen inhoud. */
function pagina({ nummer = '1ZK', naam = 'Proefpenne 500 g', prijs = 100, per = [200, 'kg'], actiePrijs = null, zoekprijs = prijs, acties = [], leverbaar = true, ander = null }) {
  const lijst = [];
  const zet = (w) => {
    const plek = lijst.push(null) - 1;
    if (w && typeof w === 'object') lijst[plek] = Array.isArray(w) ? w.map(zet) : Object.fromEntries(Object.entries(w).map(([k, v]) => [k, zet(v)]));
    else lijst[plek] = w === undefined ? null : w;
    return plek;
  };
  const product = (n, p) => ({ sku: n, title: naam, price: { price: p, promoPrice: actiePrijs, pricePerUnit: per ? { price: per[0], unit: per[1] } : null }, promotions: acties, availability: { isAvailable: leverbaar } });
  if (ander) zet(product('99ZK', ander)); // een ander product dat ook op de pagina staat
  zet(product(nummer, prijs));
  const zoek = { '@type': 'Product', sku: nummer, offers: { '@type': 'AggregateOffer', highPrice: zoekprijs / 100, lowPrice: (actiePrijs || zoekprijs) / 100 } };
  return `<html><script type="application/ld+json">{"@type":"Organization"}</script><script type="application/ld+json">${JSON.stringify(zoek)}</script><script type="application/json" id="__NUXT_DATA__">${JSON.stringify(lijst)}</script></html>`;
}
const dag = (date, monthShort) => ({ date, monthShort });

test('Een gewone pagina: naam, prijs en kiloprijs. Een ander product op dezelfde pagina telt niet', () => {
  assert.deepEqual(leesPagina(pagina({ ander: 999 }), '1ZK', VANDAAG), { naam: 'Proefpenne 500 g', cent: 100, nuCent: null, per: { cent: 200, eenheid: 'kg' }, acties: [], leverbaar: true });
  assert.throws(() => leesPagina(pagina({}), '2ZK', VANDAAG), /staat niet op de pagina/);
});

test('De prijs moet op twee plekken gelijk zijn. Anders nemen we hem niet over', () => {
  assert.throws(() => leesPagina(pagina({ zoekprijs: 120 }), '1ZK', VANDAAG), /onduidelijk/);
  for (const prijs of [0, -5, 1.5, null, 100001]) assert.throws(() => leesPagina(pagina({ prijs }), '1ZK', VANDAAG), /onduidelijk/);
  for (const html of ['', '<html></html>', '<script id="__NUXT_DATA__">[]</script>', '<script id="__NUXT_DATA__">{kapot</script>']) assert.throws(() => leesPagina(html, '1ZK', VANDAAG));
});

test('Aanbiedingen: met dag, over de jaarwisseling, en zonder bezorgacties of wat voorbij is', () => {
  const p = leesPagina(pagina({ prijs: 139, actiePrijs: 99, acties: [
    { group: 'Actie', tags: [{ text: 'voor 0,99' }], start: dag(28, 'dec'), end: dag(3, 'jan') },
    { group: 'Actie', tags: [{ text: '1+1 gratis' }, { text: 'Alleen online' }], start: dag(28, 'dec.'), end: dag(5, 'jan') },
    { group: 'GeenBestelkosten', tags: [{ text: 'Gratis bezorging' }], start: dag(28, 'dec'), end: dag(3, 'jan') },
    { group: 'Actie', tags: [{ text: 'voorbij' }], start: dag(1, 'dec'), end: dag(29, 'dec') },
    { group: 'Actie', tags: [{ text: 'zonder dag' }], start: null, end: null }] }), '1ZK', VANDAAG);
  assert.equal(p.nuCent, 99);
  assert.deepEqual(p.acties, [{ tekst: 'voor 0,99', van: '2026-12-28', tm: '2027-01-03', online: false }, { tekst: '1+1 gratis', van: '2026-12-28', tm: '2027-01-05', online: true }]);
});

test('De inhoud van het pak moet nog kloppen met de kiloprijs, ook tijdens een aanbieding', () => {
  const rij = { naam: 'x', jumbo: [0.5, 'kg'] };
  const p = (cent, per, eenheid = 'kg', nuCent = null, naam = 'x') => ({ naam, cent, nuCent, per: per ? { cent: per, eenheid } : null });
  assert.equal(inhoudKlopt(rij, p(65, 130)), true);
  assert.equal(inhoudKlopt(rij, p(139, 198, 'kg', 99)), true, 'de kiloprijs hoort bij de actieprijs');
  assert.equal(inhoudKlopt(rij, p(65, 144)), false, 'het pak werd 450 gram');
  assert.equal(inhoudKlopt(rij, p(65, 130, 'l')), false);
  assert.equal(inhoudKlopt(rij, p(65, null)), false);
  assert.deepEqual([inhoudKlopt({ naam: 'x' }, p(65, null)), inhoudKlopt({ naam: 'y' }, p(65, null))], [true, false], 'zonder kiloprijs moet de naam gelijk zijn');
});

const RIJEN = [1, 2, 3].map((n) => ({ voor: 'Penne', pagina: `proef-${n}ZK`, inhoud: 500, eenheid: 'g', jumbo: [0.5, 'kg'] }));
const geen = () => Promise.resolve();

test('De hele lijst: één voor één met een pauze. Wat mislukt, houdt de vorige prijs met zijn eigen dag', async () => {
  const gevraagd = [];
  const pauzes = [];
  const vorige = { producten: [{ voor: 'Penne', pagina: 'proef-2ZK', naam: 'Proefpenne 500 g', inhoud: 500, eenheid: 'g', cent: 90, nuCent: 80, acties: [{ tekst: 'voor 0,80', van: '2026-12-20', tm: '2026-12-27', online: false }], gezien: '2026-12-27' },
    { voor: 'Penne', pagina: 'proef-3ZK', naam: 'Proefpenne 500 g', inhoud: 500, eenheid: 'g', cent: 70, gezien: '2026-12-10' }] };
  const r = await maakLijst({ rijen: RIJEN, vorige, nu: NU, wacht: (ms) => { pauzes.push(ms); return geen(); }, haal: async (p) => { gevraagd.push(p); if (p !== 'proef-1ZK') throw new Error('Jumbo antwoordt met 503'); return pagina({}); } });
  assert.deepEqual([gevraagd, pauzes, r.vers, r.fouten.length], [['proef-1ZK', 'proef-2ZK', 'proef-3ZK'], [1500, 1500], 1, 2]);
  assert.deepEqual(r.lijst.producten, [{ voor: 'Penne', pagina: 'proef-1ZK', naam: 'Proefpenne 500 g', inhoud: 500, eenheid: 'g', cent: 100, gezien: VANDAAG },
    { voor: 'Penne', pagina: 'proef-2ZK', naam: 'Proefpenne 500 g', inhoud: 500, eenheid: 'g', cent: 90, gezien: '2026-12-27' }], 'de afgelopen aanbieding is weg, en een prijs van bijna drie weken oud ook');
});

test('Geeft Jumbo niets terug, dan vragen we na acht keer niet verder', async () => {
  let n = 0;
  const r = await maakLijst({ rijen: Array.from({ length: 30 }, (_, i) => ({ ...RIJEN[0], pagina: `proef-${i}ZK` })), vorige: null, nu: NU, wacht: geen, haal: async () => { n++; throw new Error('Jumbo antwoordt met 403'); } });
  assert.deepEqual([n, r.vers, r.lijst.producten], [8, 0, []]);
});

test('Is de tijd op, dan bewaren we wat er al is en vragen we niets meer', async () => {
  let tijd = 0;
  const gevraagd = [];
  const rijen = Array.from({ length: 6 }, (_, i) => ({ ...RIJEN[0], pagina: `proef-${i}ZK` }));
  const vorige = { producten: [{ voor: 'Penne', pagina: 'proef-5ZK', naam: 'Proefpenne 500 g', inhoud: 500, eenheid: 'g', cent: 90, gezien: '2026-12-29' }] };
  const r = await maakLijst({ rijen, vorige, nu: NU, wacht: geen, nogEens: 3, duur: 25, klok: () => tijd, haal: async (p) => { gevraagd.push(p); tijd += 10; if (p === 'proef-1ZK') throw Object.assign(new Error('de site antwoordt met 502'), { storing: true }); return pagina({ nummer: nummerVan(p) }); } });
  assert.deepEqual([gevraagd, r.vers], [['proef-0ZK', 'proef-1ZK', 'proef-2ZK'], 2]);
  assert.deepEqual(r.lijst.producten.map((p) => [p.pagina, p.cent, p.gezien]), [['proef-0ZK', 100, VANDAAG], ['proef-2ZK', 100, VANDAAG], ['proef-5ZK', 90, '2026-12-29']]);
  assert.ok(r.fouten.some((f) => /de tijd was op/.test(f)));
});

test('De vaste productlijst: elk product één keer, met een echt nummer en een inhoud', async () => {
  const rijen = JSON.parse(await readFile(new URL('../prijzen/producten.json', import.meta.url), 'utf8'));
  assert.ok(rijen.length >= 90);
  assert.equal(new Set(rijen.map((r) => r.pagina)).size, rijen.length);
  for (const r of rijen) {
    assert.match(r.pagina, /^[A-Za-z0-9][A-Za-z0-9,._-]{2,149}$/);
    assert.ok(nummerVan(r.pagina), r.pagina);
    assert.ok(r.inhoud > 0 && ['g', 'ml', 'stuks'].includes(r.eenheid) && (r.jumbo ? r.jumbo[0] > 0 && ['kg', 'l', 'pieces'].includes(r.jumbo[1]) : r.naam), r.pagina);
  }
  // Voor elk product uit de recepten staat er minstens één pak in, in de eenheid waarin de app rekent.
  const nodig = {};
  const bron = await readFile(new URL('../js/gegevens/ingredienten.js', import.meta.url), 'utf8');
  for (const [, naam, eenheid] of bron.matchAll(/^\s*\['([^']+)', (G|'ml'|'stuks'), /gm)) nodig[naam] = eenheid === 'G' ? 'g' : eenheid.slice(1, -1);
  assert.equal(Object.keys(nodig).length, 52);
  for (const [naam, eenheid] of Object.entries(nodig)) assert.ok(rijen.some((r) => r.voor === naam && r.eenheid === eenheid), 'geen pak voor ' + naam);
});

// ---------- Albert Heijn, via AH Prijsindex ----------

const PENNE = { voor: 'Penne', nummer: 62027, maat: '500 g', inhoud: 500, eenheid: 'g' };
const week = (price, isoweek = 53, isoyear = 2026, extra) => ({ price, isoweek, isoyear, is_interpolated: false, ...extra });
/** Een nagebouwde productpagina van AH Prijsindex, met verzonnen inhoud. */
function indexpagina({ nummer = 62027, naam = 'AH Proefpenne', maat = '500 g', prijzen = [week('2.65'), week('2.55', 52)], bonus = [], huidig = String(prijzen.length ? prijzen[0].price : '').replace('.', ',') }) {
  const blok = { props: { pageProps: { productInfo: { product_id: nummer, product_title: naam, product_size: maat }, prices: prijzen, discounts: bonus } } };
  return `<html><h2>€${huidig}<span style="color:#6c757d">huidig</span></h2><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(blok)}</script></html>`;
}
const korting = (bonus_shieldtext, bonus_price, bonus_range = '[2026-12-28,2027-01-04)') => ({ bonus_shieldtext, bonus_price, bonus_range });
const lees = (o, dag = VANDAAG) => ah.leesPagina(indexpagina(o), PENNE, dag);

test('AH: een gewone pagina geeft naam, prijs en de maandag van de week', () => {
  assert.deepEqual(lees({}), { naam: 'AH Proefpenne 500 g', cent: 265, nuCent: null, acties: [], gezien: '2026-12-28' });
  assert.equal(ah.leesPagina(indexpagina({ maat: 'per stuk' }), { ...PENNE, maat: 'per stuk' }, VANDAAG).naam, 'AH Proefpenne', 'alleen een echte inhoud komt achter de naam');
  assert.throws(() => lees({ naam: null }), /geen naam/);
});

test('AH: een andere maat, een ander product, twee verschillende prijzen of een oude prijs nemen we niet over', () => {
  assert.throws(() => lees({ nummer: 1 }), /staat niet op de pagina/);
  assert.throws(() => lees({ maat: '450 g' }), /inhoud van het pak is veranderd \(450 g\)/);
  assert.throws(() => lees({ huidig: '2,55' }), /onduidelijk/);
  assert.throws(() => lees({ prijzen: [] }), /geen prijs/);
  for (const prijs of ['0', '-1', 'x', '', null, '2.655', '1001.00']) assert.throws(() => lees({ prijzen: [week(prijs)] }), /geen prijs|onduidelijk/, String(prijs));
  assert.throws(() => lees({ prijzen: [week('2.65', 51)] }), /te oud \(week van 2026-12-14\)/);
  assert.equal(lees({ prijzen: [week('2.65', 52)] }).gezien, '2026-12-21', 'van vorige week mag');
  assert.throws(() => lees({ prijzen: [week('2.65', 53, 2026, { is_interpolated: true })] }), /geen prijs/, 'zelf ingevuld door de site');
  assert.equal(lees({ prijzen: [week('2.65', 1, 2027), week('2.55')], huidig: '2,55' }).cent, 255, 'een week die nog moet komen telt niet');
  for (const html of ['', '<html></html>', '<script id="__NEXT_DATA__">{kapot</script>', '<script id="__NEXT_DATA__">{}</script>']) assert.throws(() => ah.leesPagina(html, PENNE, VANDAAG));
});

test('AH: Bonus loopt tot en met zondag. Alleen een prijs voor één pak telt als prijs van nu', () => {
  assert.deepEqual(lees({ bonus: [korting('voor 1.99', '1.99')] }), { naam: 'AH Proefpenne 500 g', cent: 265, nuCent: 199, acties: [{ tekst: 'voor 1,99', van: '2026-12-28', tm: '2027-01-03', online: false }], gezien: '2026-12-28' });
  assert.deepEqual([lees({ bonus: [korting('25% korting', '1.99')] }).nuCent, lees({ bonus: [korting('2 voor 4.00', '2.65')] }).nuCent, lees({ bonus: [korting('1 + 1 gratis', '1.33')] }).nuCent, lees({ bonus: [korting('voor 2.99', '2.99')] }).nuCent], [199, null, null, null]);
  const b = (l) => lees({ bonus: l }).acties.map((a) => a.van);
  assert.deepEqual(b([korting('voor 1.50', '1.50', '[2027-01-04,2027-01-11)'), korting('voor 1.99', '1.99'), korting('voor 0.99', '0.99', '[2026-12-21,2026-12-28)')]), ['2026-12-28'], 'wat nu loopt gaat voor');
  assert.deepEqual([b([korting('voor 0.99', '0.99', '[2026-12-21,2026-12-28)')]), b([korting('voor 0.99', '0.99', 'binnenkort')]), b([korting(null, '0.99')]), b([korting('voor 0.99', '0.99', '[2027-01-04,2026-12-28)')])], [[], [], [], []]);
  assert.equal(lees({ bonus: [korting('1 + 1 gratis alleen online', '2.65')] }).acties[0].online, true);
});

test('AH: weken en jaren, ook rond nieuwjaar', () => {
  assert.deepEqual([ah.maandagVanWeek(2026, 53), ah.maandagVanWeek(2027, 1), ah.maandagVanWeek(2026, 1), ah.maandagVanWeek(2025, 1), ah.maandagVanWeek(2026, 14)], ['2026-12-28', '2027-01-04', '2025-12-29', '2024-12-30', '2026-03-30']);
  assert.deepEqual(['2026-12-28', '2026-12-31', '2027-01-03', '2027-01-04'].map(ah.maandagVan), ['2026-12-28', '2026-12-28', '2026-12-28', '2027-01-04']);
});

const AHRIJEN = Array.from({ length: 6 }, (_, i) => ({ ...PENNE, nummer: 100 + i }));
const ahLijst = async (haal, vorige, o) => {
  const gevraagd = [];
  const r = await ah.maakLijst({ rijen: AHRIJEN, vorige, nu: NU, wacht: geen, ...o, haal: async (n) => { gevraagd.push(n - 100); return haal(n, gevraagd.filter((x) => x === n - 100).length); } });
  return { ...r, gevraagd, prijzen: r.lijst.producten.map((p) => [p.pagina, p.cent, p.gezien]) };
};
const storing = () => { throw Object.assign(new Error('de site antwoordt met 502'), { storing: true }); };

test('AH: een prijs van deze week vragen we niet nog eens, en een storing proberen we later opnieuw', async () => {
  const eerst = await ahLijst((n, keer) => (n === 102 && keer < 3 ? storing() : indexpagina({ nummer: n })), null, { nogEens: 2 });
  assert.deepEqual([eerst.gevraagd, eerst.vers, eerst.fouten, eerst.lijst.winkel, eerst.prijzen[2]], [[0, 1, 2, 3, 4, 5, 2, 2], 6, [], 'ah', ['wi102', 265, '2026-12-28']]);
  assert.deepEqual(eerst.lijst.producten[0], { voor: 'Penne', pagina: 'wi100', naam: 'AH Proefpenne 500 g', inhoud: 500, eenheid: 'g', cent: 265, gezien: '2026-12-28' });
  const later = await ahLijst(() => { throw new Error('mag niet'); }, eerst.lijst);
  assert.deepEqual([later.gevraagd, later.vers, later.prijzen], [[], 6, eerst.prijzen]);
  const anders = AHRIJEN.map((r) => (r.nummer === 101 ? { ...r, inhoud: 1000 } : r));
  const groter = await ahLijst(() => storing(), eerst.lijst, { rijen: anders });
  assert.deepEqual([groter.gevraagd, groter.prijzen.map((x) => x[0])], [[1], ['wi100', 'wi102', 'wi103', 'wi104', 'wi105']], 'is het pak in de vaste lijst veranderd, dan geldt de oude prijs niet meer');
  const stuk = await ahLijst((n) => (n === 102 ? storing() : indexpagina({ nummer: n })), null, { nogEens: 2 });
  assert.deepEqual([stuk.gevraagd.length, stuk.vers, stuk.fouten], [8, 5, ['wi102: de site antwoordt met 502']]);
  const weigert = await ahLijst((n) => { if (n === 102) throw new Error('de site antwoordt met 404'); return indexpagina({ nummer: n }); }, null, { nogEens: 2 });
  assert.deepEqual([weigert.gevraagd.length, weigert.vers], [6, 5], 'een pagina die niet bestaat vragen we één keer');
});

test('AH: staat de nieuwe week er nog niet, dan stoppen we na drie pagina\'s en houden we de prijzen van vorige week', async () => {
  const vorige = (await ahLijst((n) => indexpagina({ nummer: n, bonus: [korting('voor 1.99', '1.99')] }), null)).lijst;
  const maandag = { nu: new Date('2027-01-04T05:00:00Z') };
  const nog = await ahLijst((n) => indexpagina({ nummer: n }), vorige, maandag);
  assert.deepEqual([nog.gevraagd, nog.vers, nog.prijzen.every((p) => p[1] === 265 && p[2] === '2026-12-28')], [[0, 1, 2], 6, true]);
  const nieuw = await ahLijst((n) => indexpagina({ nummer: n, prijzen: n === 100 || n === 103 ? [week('2.65')] : [week('2.75', 1, 2027), week('2.65')] }), vorige, maandag);
  assert.deepEqual([nieuw.gevraagd, nieuw.prijzen.map((p) => p[1])], [[0, 1, 2, 3, 4, 5], [265, 275, 275, 265, 275, 275]], 'één product dat achterloopt houdt de rest niet tegen');
  const los = await ahLijst((n) => indexpagina({ nummer: n, prijzen: n === 100 ? [week('2.75', 1, 2027)] : [week('2.65')] }), vorige, maandag);
  assert.deepEqual(los.gevraagd, [0, 1, 2, 3, 4, 5], 'is de nieuwe week er bij één product, dan vragen we ook de rest');
  const weken = await ahLijst(() => storing(), vorige, { nu: new Date('2027-01-12T05:00:00Z') });
  assert.deepEqual([weken.vers, weken.lijst.producten], [0, []], 'na twee weken verdwijnt een oude prijs');
});

test('AH: ligt de site eruit, dan houden we na twintig keer op. Weigert hij, dan na acht', async () => {
  const rijen = Array.from({ length: 60 }, (_, i) => ({ ...PENNE, nummer: 100 + i }));
  const uit = await ahLijst(() => storing(), null, { rijen, geduld: 20, nogEens: 0 });
  const nee = await ahLijst(() => { throw new Error('de site antwoordt met 403'); }, null, { rijen, geduld: 20, nogEens: 3 });
  assert.deepEqual([uit.gevraagd.length, nee.gevraagd.length], [20, 8]);
});

test('AH: de vaste productlijst past bij de recepten', async () => {
  const lijst = (naam) => readFile(new URL('../prijzen/' + naam, import.meta.url), 'utf8').then(JSON.parse);
  const [rijen, jumbo] = [await lijst('producten-ah.json'), await lijst('producten.json')];
  assert.equal(new Set(rijen.map((r) => r.nummer)).size, rijen.length);
  const soort = new Map(jumbo.map((r) => [r.voor, r.eenheid]));
  for (const r of rijen) assert.ok(Number.isInteger(r.nummer) && r.maat && r.inhoud > 0 && soort.get(r.voor) === r.eenheid, r.voor + ' ' + r.nummer);
  assert.equal(new Set(rijen.map((r) => r.voor)).size, 52);
});

test('Bewaren: bij te weinig prijzen een rood kruisje, en de vorige lijst blijft staan als er iets uit zou verdwijnen', async (t) => {
  t.mock.method(console, 'log', () => {});
  const map = await mkdtemp(join(tmpdir(), 'prijzen-'));
  const maak = (n, vers) => ({ lijst: { vorm: 1, winkel: 'ah', gemaakt: NU.toISOString(), producten: Array.from({ length: n }, (_, i) => ({ voor: 'Penne', pagina: 'wi' + i })) }, vers, fouten: [] });
  const proef = async (naam, r, vorige) => {
    process.exitCode = 0;
    await bewaar(r, 10, join(map, naam), vorige);
    const rood = process.exitCode;
    process.exitCode = 0;
    const uit = await leesVorige(join(map, naam));
    return [rood, uit && uit.producten.length];
  };
  assert.deepEqual(await proef('goed', maak(9, 6), maak(10, 0).lijst), [0, 9]);
  assert.deepEqual([await proef('half', maak(5, 5), null), await proef('gelijk', maak(10, 5), maak(10, 0).lijst), await proef('minder', maak(9, 5), maak(10, 0).lijst), await proef('niets', maak(0, 0), null)], [[1, 5], [1, 10], [1, null], [1, null]]);
  assert.deepEqual(await leesVorige(join(map, 'goed')), maak(9, 6).lijst);
  await rm(map, { recursive: true });
});

test('De dag is altijd de dag in Nederland', () => {
  assert.deepEqual([dagVan(new Date('2026-12-30T23:30:00Z')), dagVan(new Date('2026-07-01T21:59:00Z')), dagVan(new Date('2026-07-01T22:00:00Z'))], ['2026-12-31', '2026-07-01', '2026-07-02']);
});
