/*
  Test de prijslezer met zelfgemaakte pagina's. Er gaat niets naar het internet.

  node --test tests/prijslezer.test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { leesPagina, inhoudKlopt, maakLijst, nummerVan, dagVan } from '../prijzen/lees-jumbo.mjs';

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

test('De dag is altijd de dag in Nederland', () => {
  assert.deepEqual([dagVan(new Date('2026-12-30T23:30:00Z')), dagVan(new Date('2026-07-01T21:59:00Z')), dagVan(new Date('2026-07-01T22:00:00Z'))], ['2026-12-31', '2026-07-01', '2026-07-02']);
});
