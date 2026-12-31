/*
  Test de prijslezers met zelfgemaakte pagina's. Er gaat niets naar het internet.

  node --test tests/prijslezer.test.mjs
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as jumbo from '../prijzen/lees-jumbo.mjs';
import * as ah from '../prijzen/lees-ah.mjs';
import { koppel, leesMaat, REGELS } from '../prijzen/koppel.mjs';
import { bewaar, dagVan, maakRegels, leesVorige } from '../prijzen/lijst.mjs';
import { BRUIKBAAR, RIJEN, SCHAPPEN, STUKS, ML, VERSIE } from '../prijzen/regels.mjs';

const VANDAAG = '2026-12-30';
const NU = new Date(VANDAAG + 'T05:00:00Z');
const geen = () => Promise.resolve();
const storing = () => { throw Object.assign(new Error('de site antwoordt met 502'), { storing: true }); };
const weigert = () => { throw new Error('de site antwoordt met 403'); };

// ---------- Jumbo ----------

const PASTA = SCHAPPEN.pasta.jumbo[0];
/** Eén product in een schap, met verzonnen inhoud. */
const pak = (nummer, naam, prijs, per, extra) => ({ sku: nummer, inAssortment: true, title: naam, link: `/producten/proef-${nummer}`, sponsored: false, price: { price: prijs, promoPrice: null, pricePerUnit: per ? { price: per[0], unit: per[1] } : null }, promotions: [], availability: { isAvailable: true }, ...extra });
/** Een nagebouwd schap: dezelfde lijst vol verwijzingen als op een echte pagina. */
function schap(producten, count = producten.length) {
  const lijst = [];
  const zet = (w) => {
    const plek = lijst.push(null) - 1;
    if (w && typeof w === 'object') lijst[plek] = Array.isArray(w) ? w.map(zet) : Object.fromEntries(Object.entries(w).map(([k, v]) => [k, zet(v)]));
    else lijst[plek] = w === undefined ? null : w;
    return plek;
  };
  zet({ pageHeader: 'Proefschap', count, products: producten });
  return `<html><script type="application/json" id="__NUXT_DATA__">${JSON.stringify(lijst)}</script></html>`;
}
const dag = (date, monthShort) => ({ date, monthShort });

test('Jumbo: een schap geeft alle producten met prijs en kiloprijs. Reclame, uitverkocht en zonder prijs valt weg', () => {
  const p = jumbo.leesSchap(schap([pak('1ZK', 'Proef Penne 500 g', 100, [200, 'kg']), pak('2ZK', 'Reclame Penne', 90, null, { sponsored: true }), pak('3ZK', 'Op Penne', 90, null, { availability: { isAvailable: false } }),
    ...[0, -5, 1.5, null, 100001].map((prijs, i) => pak(`9${i}ZK`, 'Fout', prijs, null)), pak('4ZK', ' ', 90, null), pak('5ZK', 'Vreemd adres', 90, null, { link: 'https://ergens.example/x' })], 77), VANDAAG);
  assert.deepEqual(p, { totaal: 77, producten: [{ pagina: 'proef-1ZK', naam: 'Proef Penne 500 g', cent: 100, nuCent: null, per: { cent: 200, eenheid: 'kg' }, acties: [] }] });
  for (const html of ['', '<html></html>', '<script id="__NUXT_DATA__">[]</script>', '<script id="__NUXT_DATA__">{kapot</script>']) assert.throws(() => jumbo.leesSchap(html, VANDAAG));
});

test('Jumbo: aanbiedingen met dag, over de jaarwisseling, en zonder bezorgacties of wat voorbij is', () => {
  const p = jumbo.leesSchap(schap([pak('1ZK', 'Proef Penne 500 g', 139, null, { price: { price: 139, promoPrice: 99, pricePerUnit: null }, promotions: [
    { group: 'Actie', tags: [{ text: 'voor 0,99' }], start: dag(28, 'dec'), end: dag(3, 'jan') },
    { group: 'Actie', tags: [{ text: '1+1 gratis' }, { text: 'Alleen online' }], start: dag(28, 'dec.'), end: dag(5, 'jan') },
    { group: 'GeenBestelkosten', tags: [{ text: 'Gratis bezorging' }], start: dag(28, 'dec'), end: dag(3, 'jan') },
    { group: 'Actie', tags: [{ text: 'voorbij' }], start: dag(1, 'dec'), end: dag(29, 'dec') },
    { group: 'Actie', tags: [{ text: 'zonder dag' }], start: null, end: null }] })]), VANDAAG).producten[0];
  assert.equal(p.nuCent, 99);
  assert.deepEqual(p.acties, [{ tekst: 'voor 0,99', van: '2026-12-28', tm: '2027-01-03', online: false }, { tekst: '1+1 gratis', van: '2026-12-28', tm: '2027-01-05', online: true }]);
});

test('Jumbo: de hele lijst, alle pagina\'s van elk schap, één voor één met een pauze. Wat mislukt houdt de vorige prijs met zijn eigen dag', async () => {
  const gevraagd = [];
  const pauzes = [];
  const rij = (n, cent, gezien, extra) => ({ voor: 'Penne', pagina: 'proef-' + n, naam: 'Proef Penne', inhoud: 500, eenheid: 'g', cent, ...extra, gezien });
  const vorige = { regels: VERSIE, producten: [rij('8ZK', 90, '2026-12-27', { nuCent: 80, acties: [{ tekst: 'voor 0,80', van: '2026-12-20', tm: '2026-12-27', online: false }] }), rij('9ZK', 70, '2026-12-10')] };
  const veel = Array.from({ length: 30 }, (_, i) => pak(`${100 + i}ZK`, i % 2 ? 'Proef Penne 500 g' : 'Proef Kattenvoer 500 g', 100 + i, [200 + 2 * i, 'kg']));
  const doe = (haal, o) => jumbo.maakLijst({ schappen: [PASTA, 'stuk'], vorige, nu: NU, wacht: (ms) => { pauzes.push(ms); return geen(); }, haal: async (s, vanaf) => { gevraagd.push([s, vanaf]); return haal(s, vanaf); }, ...o });
  const r = await doe((s, vanaf) => (s === 'stuk' ? weigert() : schap(veel.slice(vanaf, vanaf + 24), 30)));
  assert.deepEqual([gevraagd, pauzes, r.vers, r.aantal, r.fouten], [[[PASTA, 0], [PASTA, 24], ['stuk', 0]], [1500, 1500], 1, 2, ['stuk: de site antwoordt met 403']]);
  assert.deepEqual([r.lijst.gelezen, r.lijst.producten.length], [30, 16], 'alleen de penne, plus één vorige');
  assert.deepEqual(r.lijst.producten[0], { voor: 'Penne', pagina: 'proef-101ZK', naam: 'Proef Penne 500 g', inhoud: 500, eenheid: 'g', cent: 101, gezien: VANDAAG });
  assert.deepEqual(r.lijst.producten[15], rij('8ZK', 90, '2026-12-27'), 'de afgelopen aanbieding is weg, en een prijs van bijna drie weken oud ook');
  const alles = await doe((s, vanaf) => schap(veel.slice(vanaf, vanaf + 24), 30), { schappen: [PASTA] });
  assert.equal(alles.lijst.producten.length, 15, 'is alles gelezen, dan is een product dat er niet meer bij zit echt weg');
  const met = async (regels) => (await doe((s) => (s === 'stuk' ? weigert() : schap(veel.slice(0, 4))), { vorige: { ...vorige, regels } })).lijst.producten.length;
  assert.deepEqual([await met(VERSIE), await met(BRUIKBAAR), await met(BRUIKBAAR - 1)], [3, 3, 2], 'zijn er alleen regels bij gekomen, dan houden we de vorige prijs. Een lijst met verkeerde regels telt niet meer');
});

test('Geeft een site niets terug, dan houden we op. Is de tijd op, dan bewaren we wat er al is', async () => {
  const tel = async (haal, o) => { let n = 0; const r = await jumbo.maakLijst({ schappen: Array.from({ length: 60 }, (_, i) => PASTA + '/' + i), vorige: null, nu: NU, wacht: geen, haal: async (s, v) => { n++; return haal(s, v); }, ...o }); return { n, ...r }; };
  const nee = await tel(weigert);
  const uit = await tel(storing, { nogEens: 0 });
  assert.deepEqual([nee.n, nee.vers, nee.lijst.producten, uit.n], [6, 0, [], 24], 'een weigering telt vier keer zo zwaar');
  let tijd = 0;
  const op = await tel((s) => { tijd += 10; return schap([pak(s.split('/').pop() + 'ZK', 'Proef Penne 500 g', 100, null)]); }, { duur: 25, klok: () => tijd });
  assert.deepEqual([op.n, op.vers, op.lijst.producten.length], [3, 3, 3]);
  assert.ok(op.fouten.every((f) => /de tijd was op/.test(f)));
  let keer = 0;
  const later = await tel(() => (++keer < 3 ? storing() : schap([])), { schappen: [PASTA], nogEens: 2 });
  assert.deepEqual([later.n, later.vers], [3, 1], 'een storing proberen we later nog eens');
});

// ---------- Welk product hoort waarbij? ----------

test('Hoeveel zit erin: kilo, liter, stuks, meer pakken bij elkaar en ongeveer', () => {
  const m = (t) => { const x = leesMaat(t); return [x.gram && Math.round(x.gram), x.stuks, x.ongeveer]; };
  assert.deepEqual(['500 g', '1,5 kg', '2 x 150 g', 'ca. 400 g', '6 stuks', 'per stuk', '1 l', '750 ml', '3 x 8 stuks', 'los per 500 g', 'per kilo', '', 'bakje'].map(m),
    [[500, null, false], [1500, null, false], [300, 2, false], [400, null, true], [null, 6, false], [null, 1, false], [1000, null, false], [750, null, false], [null, 24, false], [500, null, false], [1000, null, false], [null, null, false], [null, null, false]]);
});

test('Koppelen: alleen wat echt past telt. Een pastasaus is nooit droge pasta, en twijfel is nee', () => {
  const j = (schapnaam, naam, cent, per) => ({ pagina: naam, naam, cent, nuCent: null, per: per ? { cent: per[0], eenheid: per[1] } : null, acties: [], schap: [SCHAPPEN[schapnaam].jumbo[0]] });
  const bij = (naam, producten) => koppel({ jumbo: producten }).get(naam).jumbo.map((p) => [p.naam, p.inhoud, p.eenheid]);
  const pasta = [j('pasta', 'Proef Penne 500 g', 100, [200, 'kg']), j('pasta', 'Proef Penne Pastasaus 500 g', 100, [200, 'kg']), j('pasta', 'Proef Penne Glutenvrij 400 g', 100, [250, 'kg']), j('groente', 'Proef Penne 500 g elders', 100, [200, 'kg']), j('pasta', 'Proef Penne zonder maat', 100, null), j('pasta', 'Proef Penne 500 g duur', 9900, [19800, 'kg'])];
  assert.deepEqual(bij('Penne', pasta).map((x) => x[0]).filter((n) => /saus|elders|zonder|duur/.test(n)), [], 'saus, ander schap, zonder maat of een gekke prijs');
  assert.deepEqual(bij('Penne', pasta)[0], ['Proef Penne 500 g', 500, 'g']);
  assert.deepEqual(bij('Penne', [j('pasta', 'Proef Penne 500 g', 100, [100, 'kg'])]), [], 'de naam zegt 500 gram en de kiloprijs een kilo');
  assert.deepEqual(bij('Penne', [j('pasta', 'Proef Penne', 100, [200, 'kg'])]), [['Proef Penne', 500, 'g']], 'zonder maat in de naam volgt de inhoud uit de kiloprijs');
  assert.deepEqual(bij('Penne', [j('pasta', 'Proef Penne Maaltijdpakket 500 g', 100, [200, 'kg'])]), [], 'een pakket is geen los ingrediënt');
});

test('Blik zonder vocht: de app rekent met wat je overhoudt, en elk product hoort bij één ingrediënt', () => {
  const inhoud = (winkel, p) => koppel({ [winkel]: [{ nuCent: null, per: null, acties: [], schap: [SCHAPPEN.blik[winkel][0]], ...p }] }).get('Kikkererwten')[winkel].map((x) => [x.inhoud, x.ongeveer]);
  assert.deepEqual(inhoud('ah', { pagina: 'wi1', naam: 'Proef Kikkererwten', maat: '400 g', cent: 89 }), [[260, true]], 'AH noemt het hele blik: ongeveer 65% zijn kikkererwten');
  assert.deepEqual(inhoud('jumbo', { pagina: 'a-1ZK', naam: 'Proef Kikkererwten 400 g', cent: 89, per: { cent: 371, eenheid: 'kg' } }), [[240, false]], 'Jumbo rekent zelf al zonder vocht');
  const p = { pagina: 'b-2ZK', naam: 'Proef', cent: 100, inhoud: 500, eenheid: 'g' };
  const r = maakRegels(new Map([['Kipfilet', [p]], ['Kiprollade', [p, { ...p, pagina: 'c-3ZK' }]]]), '2027-01-05');
  assert.deepEqual(r.map((x) => [x.voor, x.pagina]), [['Kipfilet', 'b-2ZK'], ['Kiprollade', 'c-3ZK']], 'de eerste regel die past');
});

test('Vers of uit blik: alleen bij blik gaat het vocht eraf. Kant-en-klare bouillon is geen blokje', () => {
  const van = (naam, schap, p) => koppel({ ah: [{ nuCent: null, per: null, acties: [], schap: [SCHAPPEN[schap].ah[0]], pagina: 'wi1', ...p }] }).get(naam).ah.map((x) => x.inhoud);
  assert.deepEqual([van('Tuinbonen', 'diepgroente', { naam: 'Proef Tuinbonen', maat: '500 g', cent: 200 }), van('Tuinbonen', 'blik', { naam: 'Proef Tuinbonen', maat: '500 g', cent: 200 })], [[500], [310]]);
  assert.deepEqual([van('Kippenbouillon', 'bouillon', { naam: 'Proef Kippenbouillon', maat: '10 stuks', cent: 100 }), van('Kippenbouillon', 'bouillon', { naam: 'Proef Kippenbouillon', maat: '500 ml', cent: 100 })], [[10], []]);
});

test('Nieuwe ingrediënten: de naam alleen is niet genoeg, het moet ook echt dat product zijn', () => {
  const past = (naam, schap, namen, maat = '200 g', cent = 250) => koppel({ ah: namen.map((n, i) => ({ nuCent: null, per: null, acties: [], schap: [SCHAPPEN[schap].ah[0]], pagina: 'wi' + i, naam: n, maat, cent })) }).get(naam).ah.map((x) => x.naam);
  assert.deepEqual(past('Oregano', 'kruiden', ['Proef Oregano', 'Proef Tomaat oregano', 'Proef Verse oregano'], '20 g', 120), ['Proef Oregano']);
  assert.deepEqual(past('Lamsvlees', 'vlees', ['Proef Lamsbout', 'Proef Lamsburger', 'Proef Vegan lams'], '400 g', 800), ['Proef Lamsbout']);
});

test('De regels passen bij de app: elk ingrediënt één regel, in dezelfde eenheid, met een schap bij beide winkels', async () => {
  const bron = await readFile(new URL('../js/gegevens/ingredienten.js', import.meta.url), 'utf8');
  const inApp = Object.fromEntries([...bron.matchAll(/^\s*\['([^']+)', (G|'ml'|'stuks'), /gm)].map(([, naam, e]) => [naam, e === 'G' ? 'g' : e.slice(1, -1)]));
  assert.equal(Object.keys(inApp).length, 398);
  assert.deepEqual(REGELS.map((r) => r.naam).sort(), Object.keys(inApp).sort());
  assert.equal(new Set(RIJEN.map((r) => r[0])).size, RIJEN.length);
  for (const r of REGELS) {
    assert.equal(r.eenheid, inApp[r.naam], r.naam);
    assert.ok(r.kilo[0] > 0 && r.kilo[1] > r.kilo[0] && r.schap.every((s) => SCHAPPEN[s]), r.naam);
    for (const winkel of ['ah', 'jumbo']) assert.ok(r.schap.some((s) => SCHAPPEN[s][winkel].length), r.naam + ' heeft geen schap bij ' + winkel);
  }
  assert.ok(STUKS.concat(ML).every((n) => inApp[n]));
});

// ---------- Albert Heijn, via AH Prijsindex ----------

const WEEK = '2026-12-28';
const PENNE = SCHAPPEN.pasta.ah[0];
const rij = (id, naam, prijs, maat = '500 g') => ({ product_id: id, product_title: naam, price2: prijs, product_size: maat });
const next = (pageProps) => `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps } })}</script></html>`;
/** Een nagebouwd overzicht van AH Prijsindex, met verzonnen inhoud. */
const overzicht = (producten, { week = 53, jaar = 2026, n = producten.length, onder = [] } = {}) => next({ initData: JSON.stringify({ products: producten, n, isoyear2: jaar, isoweek2: week }), taxonomyHierarchy: { children: onder.map((x) => ({ tax_id: x })) } });
const bonuspagina = (rijen, dagnummer = 362, jaar = 2026) => next({ initYear: jaar, initDOY: dagnummer, result: rijen.map(([id, tekst, prijs]) => ({ product_id: id, bonus_shieldtext: tekst, bonus_price: prijs })) });

test('AH: een overzicht geeft naam, maat, prijs en de maandag van de week', () => {
  const p = ah.leesOverzicht(overzicht([rij(1, 'AH Proefpenne', '2.65'), rij(2, 'Zonder prijs', null), rij(3, 'Gek', '2.655'), rij(4, 'Nul', '0'), rij('5', 'Tekst als nummer', '1.00'), rij(6, null, '1.00')], { n: 200, onder: [7, 8] }));
  assert.deepEqual(p, { week: WEEK, totaal: 200, producten: [{ pagina: 'wi1', naam: 'AH Proefpenne', maat: '500 g', cent: 265, gezien: WEEK }], onder: [7, 8] });
  for (const html of ['', '<html></html>', '<script id="__NEXT_DATA__">{kapot</script>', '<script id="__NEXT_DATA__">{}</script>', next({ initData: '{}' })]) assert.throws(() => ah.leesOverzicht(html));
});

test('AH: weken en jaren, ook rond nieuwjaar', () => {
  assert.deepEqual([ah.maandagVanWeek(2026, 53), ah.maandagVanWeek(2027, 1), ah.maandagVanWeek(2026, 1), ah.maandagVanWeek(2025, 1), ah.maandagVanWeek(2026, 14)], ['2026-12-28', '2027-01-04', '2025-12-29', '2024-12-30', '2026-03-30']);
  assert.deepEqual(['2026-12-28', '2026-12-31', '2027-01-03', '2027-01-04'].map(ah.maandagVan), ['2026-12-28', '2026-12-28', '2026-12-28', '2027-01-04']);
});

test('AH: Bonus loopt van maandag tot en met zondag. Alleen een prijs voor één pak telt als prijs van nu', () => {
  const b = ah.leesBonus(bonuspagina([[1, 'voor 1.99', '1.99'], [2, '1 + 1 gratis', '1.33'], [3, null, '1.00'], [4, '25% korting', '1.99'], [5, '2 voor 4.00', '2.65'], [6, 'voor 2.99', '2.99'], [7, '1 + 1 gratis alleen online', '2.65']]));
  assert.deepEqual([b.week, b.acties.size], [WEEK, 6]);
  const met = (n) => ah.metBonus({ voor: 'Penne', pagina: 'wi' + n, cent: 265, nuCent: 1, acties: ['oud'], gezien: WEEK }, b);
  assert.deepEqual(met(1), { voor: 'Penne', pagina: 'wi1', cent: 265, nuCent: 199, acties: [{ tekst: 'voor 1,99', van: WEEK, tm: '2027-01-03', online: false }], gezien: WEEK });
  assert.deepEqual([2, 4, 5, 6].map((n) => met(n).nuCent), [undefined, 199, undefined, undefined]);
  assert.deepEqual([met(7).acties[0].online, met(9)], [true, { voor: 'Penne', pagina: 'wi9', cent: 265, gezien: WEEK }], 'geen Bonus meer, dan verdwijnt de oude');
});

const ahLijst = async (haal, vorige, o) => {
  const gevraagd = [];
  const r = await ah.maakLijst({ schappen: [PENNE, SCHAPPEN.pasta.ah[1], SCHAPPEN.pasta.ah[2]], vorige, nu: NU, wacht: geen, ...o, haal: async (pad) => { const wat = pad.replace('overview/', ''); gevraagd.push(wat); return haal(wat, gevraagd.filter((x) => x === wat).length); } });
  return { ...r, gevraagd, prijzen: r.lijst.producten.map((p) => [p.pagina, p.cent, p.gezien]) };
};
const S = [PENNE, SCHAPPEN.pasta.ah[1], SCHAPPEN.pasta.ah[2]].map(String);
const gewoon = (extra) => (wat) => (wat === 'discount' ? bonuspagina([[1, '1 + 1 gratis', '1.00']]) : overzicht([rij(S.indexOf(wat) + 1, 'AH Proef Penne', '1.0' + S.indexOf(wat)), rij(50 + S.indexOf(wat), 'AH Kattenvoer', '1.00')], extra));

test('AH: eerst de Bonus, dan elk schap. Een schap van deze week vragen we niet nog eens', async () => {
  const eerst = await ahLijst(gewoon(), null);
  assert.deepEqual([eerst.gevraagd, eerst.vers, eerst.fouten, eerst.prijzen], [['discount', ...S], 3, [], [['wi1', 100, WEEK], ['wi2', 101, WEEK], ['wi3', 102, WEEK]]]);
  assert.deepEqual(eerst.lijst.producten[0], { voor: 'Penne', pagina: 'wi1', naam: 'AH Proef Penne', inhoud: 500, eenheid: 'g', cent: 100, acties: [{ tekst: '1 + 1 gratis', van: WEEK, tm: '2027-01-03', online: false }], gezien: WEEK });
  const later = await ahLijst((wat) => (wat === 'discount' ? bonuspagina([[2, '1 + 1 gratis', '1.00']]) : weigert()), eerst.lijst);
  assert.deepEqual([later.gevraagd, later.vers, later.prijzen, later.lijst.producten.map((p) => !!p.acties)], [['discount'], 3, eerst.prijzen, [false, true, false]], 'alleen de Bonus is nieuw');
  const regels = await ahLijst(gewoon(), { ...eerst.lijst, regels: VERSIE - 1, producten: [...eerst.lijst.producten, { ...eerst.lijst.producten[0], pagina: 'wi99' }] });
  assert.deepEqual([regels.gevraagd.length, regels.prijzen.length], [4, 3], 'zijn de regels veranderd, dan lezen we alles opnieuw en vervalt de oude koppeling');
  const mis = (wat) => (wat === S[1] ? weigert() : gewoon()(wat));
  const half = await ahLijst(mis, { ...eerst.lijst, regels: BRUIKBAAR });
  assert.deepEqual([half.gevraagd.length, half.prijzen.length, half.lijst.regels, Object.keys(half.lijst.schappen).length], [4, 3, VERSIE, 2], 'lukt een schap dan niet, dan houden we zijn vorige prijs en proberen we het de volgende keer opnieuw');
  const fout = await ahLijst(mis, { ...eerst.lijst, regels: BRUIKBAAR - 1 });
  assert.equal(fout.prijzen.length, 2, 'een lijst met verkeerde regels telt niet meer');
  const zonder = await ahLijst((wat) => (wat === 'discount' ? weigert() : gewoon()(wat)), null);
  assert.deepEqual([zonder.vers, zonder.fouten, zonder.lijst.producten.some((p) => p.acties)], [3, ['Bonus: de site antwoordt met 403'], false]);
  const straks = await ahLijst((wat, keer) => (wat === 'discount' && keer < 2 ? weigert() : gewoon()(wat)), null);
  assert.deepEqual([straks.gevraagd, straks.fouten, straks.lijst.producten.map((p) => !!p.acties)], [['discount', ...S, 'discount'], [], [true, false, false]], 'gaf de Bonus een storing, dan proberen we het aan het eind nog eens');
  const oudeBonus = await ahLijst((wat) => (wat === 'discount' ? bonuspagina([[1, '1 + 1 gratis', '1.00']], 355) : gewoon()(wat)), null);
  assert.deepEqual([oudeBonus.fouten, oudeBonus.lijst.producten.some((p) => p.acties)], [['Bonus: de pagina is nog van vorige week'], false]);
});

test('AH: past een schap niet op één pagina, dan lezen we ook de kleinere schappen', async () => {
  const r = await ahLijst((wat) => (wat === 'discount' ? bonuspagina([]) : wat === S[0] ? overzicht([rij(1, 'AH Proef Penne', '1.00')], { n: 300, onder: [901, 902] }) : overzicht([rij(Number(wat), 'AH Proef Penne ' + wat, '1.10')])), null, { schappen: [PENNE] });
  assert.deepEqual([r.gevraagd, r.prijzen.map((p) => p[0]), r.vers], [['discount', S[0], '901', '902'], ['wi1', 'wi901', 'wi902'], 1]);
});

test('AH: staat de nieuwe week er nog niet, dan stoppen we na twee schappen en houden we de prijzen van vorige week', async () => {
  const vorige = (await ahLijst(gewoon(), null)).lijst;
  const maandag = { nu: new Date('2027-01-04T05:00:00Z') };
  const nog = await ahLijst(gewoon(), vorige, maandag);
  assert.deepEqual([nog.gevraagd, nog.vers, nog.prijzen.map((p) => p[2]), nog.lijst.producten.some((p) => p.acties)], [['discount', S[0], S[1]], 3, [WEEK, WEEK, WEEK], false], 'de Bonus van vorige week is wel weg');
  const nieuw = await ahLijst((wat) => (wat === 'discount' ? bonuspagina([], 4, 2027) : wat === S[0] ? overzicht([rij(1, 'AH Proef Penne', '1.20')], { week: 1, jaar: 2027 }) : overzicht([], { week: 1, jaar: 2027 })), vorige, maandag);
  assert.deepEqual([nieuw.gevraagd.length, nieuw.prijzen], [4, [['wi1', 120, '2027-01-04']]], 'alles van de nieuwe week gelezen: wat er niet meer bij zit is weg');
  const half = await ahLijst((wat) => (wat === S[2] ? weigert() : overzicht([rij(S.indexOf(wat) + 1, 'AH Proef Penne', '1.20')], { week: 1, jaar: 2027 })), vorige, maandag);
  assert.deepEqual([half.vers, half.prijzen], [2, [['wi1', 120, '2027-01-04'], ['wi2', 120, '2027-01-04'], ['wi3', 102, WEEK]]]);
  const oud = await ahLijst(gewoon({ week: 51 }), null);
  assert.deepEqual([oud.vers, oud.prijzen], [0, []], 'prijzen van twee weken terug nemen we niet over');
  const weken = await ahLijst(() => storing(), vorige, { nu: new Date('2027-01-12T05:00:00Z') });
  assert.deepEqual([weken.vers, weken.prijzen], [0, []], 'na twee weken verdwijnt een oude prijs');
});

// ---------- Bewaren ----------

test('Bewaren: bij te weinig schappen een rood kruisje, en de vorige lijst blijft staan als er iets uit zou verdwijnen', async (t) => {
  t.mock.method(console, 'log', () => {});
  const map = await mkdtemp(join(tmpdir(), 'prijzen-'));
  const maak = (n, vers) => ({ lijst: { vorm: 1, winkel: 'ah', gemaakt: NU.toISOString(), gelezen: 99, producten: Array.from({ length: n }, (_, i) => ({ voor: 'Penne', pagina: 'wi' + i })) }, vers, aantal: 10, fouten: [] });
  const proef = async (naam, r, vorige) => {
    process.exitCode = 0;
    await bewaar(r, join(map, naam), vorige);
    const rood = process.exitCode;
    process.exitCode = 0;
    const uit = await leesVorige(join(map, naam));
    return [rood, uit && uit.producten.length];
  };
  assert.deepEqual(await proef('goed', maak(9, 6), maak(10, 0).lijst), [0, 9]);
  assert.deepEqual([await proef('half', maak(5, 5), null), await proef('gelijk', maak(10, 5), maak(10, 0).lijst), await proef('minder', maak(9, 5), maak(10, 0).lijst), await proef('niets', maak(0, 10), null)], [[1, 5], [1, 10], [1, null], [0, null]]);
  assert.deepEqual(await leesVorige(join(map, 'goed')), maak(9, 6).lijst);
  await rm(map, { recursive: true });
});

test('De dag is altijd de dag in Nederland', () => {
  assert.deepEqual([dagVan(new Date('2026-12-30T23:30:00Z')), dagVan(new Date('2026-07-01T21:59:00Z')), dagVan(new Date('2026-07-01T22:00:00Z'))], ['2026-12-31', '2026-07-01', '2026-07-02']);
});
