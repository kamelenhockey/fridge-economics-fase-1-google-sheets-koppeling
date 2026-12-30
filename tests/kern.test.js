/* K-tests: rekenen, datums, schema en samenvoegen */
(function () {
  'use strict';
  const { geld, datum, ids, hoeveelheid, schema, samenvoegen } = FE.kern;

  test('K01', 'Bedragen lezen en tonen in hele centen', function (t) {
    [['35', 3500], ['35,5', 3550], ['€ 35,50', 3550], ['35.50', 3550], ['1.234,56', 123456], ['1.000', 100000], ['0,07', 7], ['', null]]
      .forEach(function (x) { t.gelijk(geld.leesEuro(x[0]), { ok: true, cent: x[1] }, x[0]); });
    ['-5', 'abc', '1,234', '12.34.5', '=1+1', '999999999'].forEach(function (x) { t.waar(!geld.leesEuro(x).ok, x + ' hoort fout te zijn'); });
    t.gelijk(geld.alsEuro(3500), '€\u00a035,00');
    t.gelijk(geld.alsEuro(123456789), '€\u00a01.234.567,89');
    t.gelijk(geld.alsEuro(7), '€\u00a00,07');
  });

  test('K02', 'Datums in Europe/Amsterdam, ook rond middernacht en zomertijd', function (t) {
    t.gelijk(datum.vandaag(new Date('2026-12-31T23:30:00Z')), '2027-01-01');
    t.gelijk(datum.vandaag(new Date('2026-06-30T22:30:00Z')), '2026-07-01');
    t.gelijk(datum.tijd('2026-12-29T17:42:00Z'), '18.42');
    t.gelijk(datum.tijd('2026-07-01T16:42:00Z'), '18.42');
    t.gelijk(datum.maandagVan('2027-01-03'), '2026-12-28');
    t.gelijk(datum.weeknummer('2026-12-28'), { jaar: 2026, week: 53 });
    t.gelijk(datum.weeknummer('2027-01-04'), { jaar: 2027, week: 1 });
    t.gelijk(datum.verschuif('2026-03-23', 7), '2026-03-30', 'week met zomertijd');
    t.gelijk(datum.periode('2026-12-28'), '28 dec t/m 3 jan');
    t.waar(!datum.isDatum('2026-02-30'));
  });

  test('K03', 'Hoeveelheid en eenheid', function (t) {
    t.gelijk(hoeveelheid.lees('1,5', 'kg').waarde, { aantal: 1.5, eenheid: 'kg' });
    t.gelijk(hoeveelheid.lees('', 'kg').waarde, null);
    t.waar(!hoeveelheid.lees('0', 'kg').ok);
    t.waar(!hoeveelheid.lees('twee', 'kg').ok);
    t.gelijk(hoeveelheid.alsTekst({ aantal: 1, eenheid: 'stuks' }), '1 stuk');
  });

  // ---------- Hulp voor bewerkingen ----------
  let n = 0;
  function b(velden, basis, extra) {
    n++;
    return Object.assign({ operationId: 'o-' + n, transactieId: 't-' + n, recordType: 'boodschap', recordId: 'boodschap:x', bedrijfsId: null,
      actie: 'zet', basis: (basis || []).map(function (x) { return x.versie; }), versie: 'v-' + n, apparaatId: 'a-1', apparaat: 'laptop',
      schema: 1, tijd: '2026-12-29T10:00:' + String(n % 60).padStart(2, '0') + '.000Z', velden: velden }, extra);
  }
  const start = { week: '2026-12-28', naam: 'Penne', hoeveelheid: null, afgevinkt: false, winkel: null };
  function schud(lijst, i) { return lijst.slice(i).concat(lijst.slice(0, i)).reverse(); }

  test('K04', 'Bewerking naar rij en terug, letterlijke tekst en emoji', function (t) {
    const w = b(Object.assign({}, start, { naam: '=1+1 🧀' }));
    const rijen = schema.naarRijen([w]);
    t.gelijk(rijen.length, 1);
    t.gelijk(rijen[0].tab, 'Boodschappen');
    t.gelijk(rijen[0].waarden.length, schema.tab('Boodschappen').kolommen.length);
    const lees = schema.vanRij('Boodschappen', rijen[0].waarden);
    t.waar(lees.regel, lees.fout);
    t.gelijk(schema.voegRegelsSamen([lees.regel]).bewerkingen[0].velden, w.velden);
    t.gelijk(FE.google.bestand.naarCel('=1+1'), { userEnteredValue: { stringValue: '=1+1' } });
    const kapot = rijen[0].waarden.slice();
    kapot[kapot.length - 2] = String(kapot[kapot.length - 2]).replace('false', 'true ');
    t.waar(schema.vanRij('Boodschappen', kapot).fout, 'een met de hand gewijzigde rij wordt herkend');
  });

  test('K05', 'Lange tekst wordt gesplitst en foutloos samengevoegd', function (t) {
    schema.registreerType('testrecept', { tab: 'Recepten', velden: {}, verplicht: [], leesbaar: function () { return {}; }, omschrijf: String });
    const lang = 'Roer 🧀 en “proef”.\n'.repeat(5000);
    const w = b({ tekst: lang }, [], { recordType: 'testrecept', recordId: 'testrecept:1' });
    const rijen = schema.naarRijen([w]);
    t.waar(rijen.length > 1);
    t.waar(rijen.every(function (r) { return r.waarden.every(function (c) { return String(c || '').length <= 50000; }); }));
    const regels = rijen.map(function (r) { return schema.vanRij('Recepten', r.waarden).regel; });
    t.gelijk(schema.voegRegelsSamen(regels.slice(1)).compleet, false, 'onvolledig telt niet mee');
    t.gelijk(schema.voegRegelsSamen(regels.reverse()).bewerkingen[0].velden.tekst, lang);
    delete schema.TYPES.testrecept;
  });

  test('K06', 'Verschillende velden gaan vanzelf samen, in elke volgorde', function (t) {
    const a = b(start);
    const x = b({ afgevinkt: true }, [a], { apparaat: 'telefoon' });
    const y = b({ hoeveelheid: { aantal: 2, eenheid: 'pak' } }, [a]);
    const y2 = b({ hoeveelheid: { aantal: 3, eenheid: 'pak' } }, [y]);
    const alle = [a, x, y, y2];
    alle.forEach(function (_, i) {
      const r = samenvoegen.leidAf(schud(alle, i)).records.get('boodschap:x');
      t.gelijk(r.velden.afgevinkt, true);
      t.gelijk(r.velden.hoeveelheid.aantal, 3);
      t.gelijk(r.verschillen.length, 0);
    });
  });

  test('K07', 'Zelfde veld, zelfde basis: verschil met beide keuzes. De klok beslist niet', function (t) {
    const a = b(start);
    const x = b({ hoeveelheid: { aantal: 4, eenheid: 'pak' } }, [a]);
    const y = b({ hoeveelheid: { aantal: 2, eenheid: 'pak' } }, [a], { apparaat: 'telefoon', tijd: '2031-01-01T00:00:00.000Z' });
    let s = samenvoegen.leidAf([y, a, x]);
    t.gelijk(s.verschillen.length, 1);
    t.gelijk(s.verschillen[0].opties.map(function (o) { return o.bronnen[0].apparaat + ' ' + o.waarde.aantal; }).sort(), ['laptop 4', 'telefoon 2']);
    const r = s.records.get('boodschap:x');
    const keuze = b({ hoeveelheid: { aantal: 2, eenheid: 'pak' } }, [], { actie: 'oplossing', basis: samenvoegen.basisVoor(r, ['hoeveelheid']) });
    t.gelijk(keuze.basis.slice().sort(), [x.versie, y.versie].sort(), 'beide voorgangers');
    s = samenvoegen.leidAf([keuze, x, y, a]);
    t.gelijk(s.verschillen.length, 0);
    t.gelijk(s.records.get('boodschap:x').velden.hoeveelheid.aantal, 2);
    const zelfde = b({ hoeveelheid: { aantal: 4, eenheid: 'pak' } }, [a], { apparaat: 'telefoon' });
    t.gelijk(samenvoegen.leidAf([a, x, zelfde]).verschillen.length, 0, 'twee keer dezelfde keuze is geen verschil');
  });

  test('K08', 'Verwijderd komt niet terug. Een gelijktijdige wijziging wordt voorgelegd', function (t) {
    const a = b(start);
    const weg = b({ _verwijderd: true }, [a], { actie: 'verwijder' });
    let r = samenvoegen.leidAf([weg, a]).records.get('boodschap:x');
    t.waar(r.verwijderd);
    const oud = b({ afgevinkt: true }, [a], { apparaat: 'telefoon' });
    const s = samenvoegen.leidAf([a, weg, oud]);
    r = s.records.get('boodschap:x');
    t.waar(r.verwijderd, 'blijft verwijderd tot je kiest');
    t.gelijk(s.verschillen.map(function (v) { return v.soort; }), ['verwijderd-gewijzigd']);
    const terug = b({ _verwijderd: false }, [], { actie: 'oplossing', basis: samenvoegen.basisVoor(r, ['_verwijderd']) });
    const na = samenvoegen.leidAf([a, weg, oud, terug]);
    t.waar(!na.records.get('boodschap:x').verwijderd);
    t.waar(na.records.get('boodschap:x').velden.afgevinkt);
    t.gelijk(na.verschillen.length, 0);
    const houden = b({ _verwijderd: true }, [], { actie: 'oplossing', basis: samenvoegen.basisVoor(r, ['_verwijderd']) });
    t.gelijk(samenvoegen.leidAf([a, weg, oud, houden]).verschillen.length, 0);
  });

  test('K09', 'Onbekende gegevenssoort van een nieuwere app blijft bewaard zonder fout', function (t) {
    const w = b({ iets: 1 }, [], { recordType: 'aankoop', recordId: 'aankoop:1' });
    t.gelijk(schema.controleerBewerking(w), null);
    const s = samenvoegen.leidAf([w]);
    t.gelijk([s.records.size, s.onbekend], [0, 1]);
  });

  test('K10', 'Ongeldige gegevens worden geweigerd', function (t) {
    t.waar(schema.controleerBewerking(b({ week: '2026-12-29', budgetCent: 1 }, [], { recordType: 'weekbudget', recordId: 'weekbudget:1' })), 'geen maandag');
    t.waar(schema.controleerBewerking(b({ week: '2026-12-28', budgetCent: 35.5 }, [], { recordType: 'weekbudget', recordId: 'weekbudget:1' })), 'geen hele centen');
    t.waar(schema.controleerBewerking(b(Object.assign({}, start, { naam: '' }))), 'lege naam');
    const link = schema.TYPES.boodschap.velden.productlink;
    t.waar(link('https://www.voorbeeld.nl/product/123'));
    t.waar(!link('https://www.voorbeeld.nl/product/123?sessie=abc'));
    t.waar(!link('javascript:alert(1)'));
  });

  test('K11', 'Uitbreidbare controle na samenvoegen meldt een tekort', function (t) {
    samenvoegen.registreerControle('test', function (s) { return s.records.size > 0 ? ['Tekort: 200 g penne'] : []; });
    t.gelijk(samenvoegen.voerControlesUit(samenvoegen.leidAf([b(start)])), ['Tekort: 200 g penne']);
    samenvoegen.controles.delete('test');
  });

  test('K12', 'Client-ID in config.js wordt herkend', function (t) {
    const c = FE.google.controleerClientId;
    t.gelijk([c(''), c('GOCSPX-abc'), c('zomaar iets'), c('123456789-abc123def.apps.googleusercontent.com')], ['leeg', 'geheim', 'ongeldig', null]);
  });

  test('K13', 'Foutantwoorden van Google worden goed uit elkaar gehouden', function (t) {
    const v = function (status, reden, retry) { return FE.google.vertaalFout(status, { error: { errors: [{ reason: reden }] } }, retry, 0); };
    t.gelijk([v(401, 'authError').soort, v(403, 'rateLimitExceeded').soort, v(403, 'insufficientPermissions').soort, v(403, 'accessNotConfigured').soort,
      v(404, 'notFound').soort, v(429, 'x').soort, v(503, 'backendError').soort, v(400, 'badRequest').soort],
    ['toegang', 'limiet', 'rechten', 'api-uit', 'niet-gevonden', 'limiet', 'server', 'ongeldig']);
    t.gelijk(v(429, 'x', '17').wachtMs, 17000);
    t.waar(v(503, 'x').onzeker && !v(429, 'x').onzeker);
  });
})();
