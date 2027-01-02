/*
  De gegevenssoorten van fase 4: wat je echt kocht, kookte, at en opmaakte. Dat is samen de administratie.

  Elke gebeurtenis heeft een vast kenmerk. Bevestigen twee apparaten hetzelfde, dan ontstaat er dus één gebeurtenis en geen twee.
  Wat een gebeurtenis met je voorraad en je budget doet, wordt altijd uitgerekend en nooit nog eens apart opgeslagen.
  Terugdraaien is daarom hetzelfde als de gebeurtenis verwijderen. Een oudere app bewaart deze rijen zonder ze te tonen.
*/
(function (FE) {
  'use strict';

  const { schema, geld, datum, hoeveelheid, ids, soorten, plansoorten } = FE.kern;
  const { WINKELNAAM, VELDEN: V } = soorten;

  function tekst(max) { return function (w) { return typeof w === 'string' && w.trim() !== '' && w.length <= max; }; }
  function ofLeeg(f) { return function (w) { return w === null || f(w); }; }
  function janee(w) { return typeof w === 'boolean'; }
  function verwijzing(w) { return typeof w === 'string' && /^[\w:.-]{3,120}$/.test(w); }
  function heel(van, tot) { return function (w) { return Number.isInteger(w) && w >= van && w <= tot; }; }
  function object(w) { return !!w && typeof w === 'object' && !Array.isArray(w); }
  function lijst(max, f) { return function (w) { return Array.isArray(w) && w.length <= max && w.every(f); }; }
  function bedragen(w) { return object(w) && Object.keys(w).every(function (k) { return w[k] === null || geld.isCent(w[k]); }); }
  function gebruik(w) { return object(w) && (w.partijId === null || verwijzing(w.partijId)) && verwijzing(w.ingredientId) && Number.isFinite(w.aantal) && w.aantal > 0 && tekst(10)(w.eenheid); }
  function naamVan(standVan, id) { const v = standVan && standVan(id); return (v && v.naam) || String(id || '').replace(/^[^:]+:/, ''); }
  function plek(w) { return plansoorten.PLEKKEN.indexOf(w) !== -1; }

  schema.registreerType('basisproduct', {
    tab: 'Voorkeuren',
    velden: { ingredientId: verwijzing, naam: tekst(120), aanwezig: janee },
    verplicht: ['ingredientId', 'naam', 'aanwezig'],
    leesbaar: function (v) { return { Onderdeel: 'Basisproduct', Waarde: v.naam, Toelichting: v.aanwezig ? 'altijd in huis' : 'niet in huis' }; },
    omschrijf: function (v) { return v.naam || 'Basisproduct'; }
  });

  // Eén bevestigde koopregel. betaaldCent is wat jij bevestigt. Latere winkelprijzen veranderen hier niets aan.
  schema.registreerType('aankoop', {
    tab: 'Boodschappen',
    velden: {
      week: datum.isMaandag, datum: datum.isDatum, winkel: tekst(40), productId: ofLeeg(verwijzing), ingredientId: ofLeeg(verwijzing),
      naam: tekst(120), variant: ofLeeg(tekst(120)), inhoud: hoeveelheid.isGeldig, aantal: heel(1, 999), betaaldCent: ofLeeg(geld.isCent), normaalCent: ofLeeg(geld.isCent),
      acties: lijst(20, tekst(120)), bron: ofLeeg(tekst(80)), boodschapId: ofLeeg(verwijzing)
    },
    verplicht: ['week', 'datum', 'winkel', 'naam', 'aantal', 'betaaldCent'],
    hoogste: ['datum', 'normaalCent', 'acties', 'bron'], // uitgerekend of vanzelf ingevuld: daar valt niets te kiezen
    leesbaar: function (v) {
      return { Week: v.week, Product: v.naam, Hoeveelheid: v.aantal, Eenheid: 'gekocht', Afgevinkt: 'gekocht', Winkel: WINKELNAAM[v.winkel] || v.winkel,
        Bedrag: v.betaaldCent == null ? null : { cent: v.betaaldCent }, Variant: v.variant, Verpakkingsinhoud: hoeveelheid.alsTekst(v.inhoud) };
    },
    omschrijf: function (v) { return 'Aankoop ' + (v.naam || ''); }
  });

  // Eén keer afrekenen. referentie: wat hetzelfde op dat moment bij één winkel kostte, met de acties van die dag.
  // voorraadCent: zoveel meer had je moeten kopen zonder wat je al in huis had.
  schema.registreerType('ronde', {
    tab: 'Historie',
    velden: { week: datum.isMaandag, datum: datum.isDatum, aankopen: lijst(200, verwijzing), referentie: bedragen, voorraadCent: ofLeeg(geld.isCent), peildatum: ofLeeg(datum.isDatum), bronnen: lijst(20, tekst(80)) },
    verplicht: ['week', 'datum', 'aankopen'],
    hoogste: ['datum', 'aankopen', 'referentie', 'voorraadCent', 'peildatum', 'bronnen'],
    leesbaar: function (v) {
      const r = v.referentie || {};
      return { Datum: v.datum, Soort: 'Boodschappen gedaan', Kortingsgrondslag: Object.keys(r).filter(function (w) { return r[w] != null; }).map(function (w) { return 'Alles bij ' + (WINKELNAAM[w] || w) + ' ' + geld.alsEuro(r[w]); }).join(', ') || null };
    },
    omschrijf: function (v) { return 'Boodschappen van ' + (v.datum ? datum.kort(v.datum) : 'een dag'); }
  });

  schema.registreerType('bereiding', {
    tab: 'Historie',
    velden: {
      week: datum.isMaandag, plek: ofLeeg(plek), eetmomentId: ofLeeg(verwijzing), datum: datum.isDatum, naam: tekst(160), receptId: ofLeeg(verwijzing), receptversie: ofLeeg(heel(1, 100000)), familie: ofLeeg(tekst(120)),
      porties: heel(0, 60), eters: heel(0, 50), gebruikt: lijst(60, gebruik), tekort: lijst(60, gebruik), basis: lijst(60, verwijzing), eerstOp: lijst(60, verwijzing),
      vriezer: heel(0, 60), op: janee // sinds fase 5: zoveel bewaarde porties liggen in het vriesvak, en is alles wat over was weg?
    },
    verplicht: ['week', 'datum', 'naam', 'porties', 'gebruikt'],
    hoogste: ['datum', 'tekort', 'basis', 'eerstOp'],
    leesbaar: function (v, standVan) {
      return { Datum: v.datum, Soort: 'Gekookt', Product: v.naam, Hoeveelheid: v.porties, Eenheid: v.porties === 1 ? 'portie' : 'porties',
        Toelichting: v.gebruikt.map(function (g) { return hoeveelheid.getal(g.aantal) + ' ' + g.eenheid + ' ' + naamVan(standVan, g.ingredientId).toLowerCase(); }).join(', ') };
    },
    omschrijf: function (v) { return v.naam + ' gekookt'; }
  });

  // Een restje dat je hebt opgegeten. Het kostte bij het koken al ingrediënten en trekt dus niets meer van je voorraad af.
  // Wat je ervan vond. Het kenmerk volgt uit de maaltijd, dus een maaltijd heeft altijd hooguit één beoordeling.
  const OORDEEL = { heerlijk: 'Heerlijk, vaker maken', lekker: 'Lekker', prima: 'Prima', liever: 'Liever niet meer', nooit: 'Nooit meer voorstellen' };
  const WAAROM = { droog: 'te droog', flauw: 'te flauw', afwas: 'te veel afwas', werk: 'te veel werk', portie: 'te kleine portie' };
  const waaromTekst = function (w) { return (w || []).map(function (x) { return WAAROM[x] || x; }).join(', '); };
  schema.registreerType('beoordeling', {
    tab: 'Recepten',
    velden: { maaltijdId: verwijzing, week: datum.isMaandag, datum: datum.isDatum, naam: tekst(160), receptId: ofLeeg(verwijzing), receptversie: ofLeeg(heel(1, 100000)), oordeel: tekst(40), redenen: lijst(10, tekst(40)) },
    verplicht: ['maaltijdId', 'datum', 'naam', 'oordeel'],
    hoogste: ['datum'],
    leesbaar: function (v) { return { Recept: v.naam, Receptversie: v.receptversie, Soort: 'Gegeten op ' + datum.kort(v.datum), Beoordeling: OORDEEL[v.oordeel] || v.oordeel, Toelichting: waaromTekst(v.redenen) || null }; },
    omschrijf: function (v) { return 'Je beoordeling van ' + (v.naam || 'een maaltijd'); }
  });

  schema.registreerType('gegeten', {
    tab: 'Historie',
    velden: { week: datum.isMaandag, plek: plek, datum: datum.isDatum, bereidingId: verwijzing, naam: tekst(160), porties: heel(1, 50) },
    verplicht: ['week', 'plek', 'datum', 'bereidingId', 'porties'],
    hoogste: ['datum'],
    leesbaar: function (v) { return { Datum: v.datum, Soort: 'Restje gegeten', Product: v.naam, Hoeveelheid: v.porties, Eenheid: v.porties === 1 ? 'portie' : 'porties' }; },
    omschrijf: function (v) { return 'Restje ' + (v.naam || ''); }
  });

  schema.registreerType('verbruik', {
    tab: 'Voorraad',
    velden: { datum: datum.isDatum, partijId: verwijzing, ingredientId: verwijzing, aantal: function (w) { return Number.isFinite(w) && w > 0 && w <= 100000; }, eenheid: tekst(10), reden: tekst(40), eerstOp: janee },
    verplicht: ['datum', 'partijId', 'ingredientId', 'aantal', 'eenheid', 'reden'],
    leesbaar: function (v, standVan) { return { Datum: v.datum, Product: naamVan(standVan, v.ingredientId), Hoeveelheid: -v.aantal, Eenheid: v.eenheid, Toelichting: REDEN[v.reden] || v.reden }; },
    omschrijf: function (v, standVan) { return naamVan(standVan, v.ingredientId) + ' opgemaakt'; }
  });
  const REDEN = { gegeten: 'buiten het plan gegeten', weg: 'weggegooid' };

  // ---------- Vaste kenmerken ----------

  /** Dezelfde koopregel op twee apparaten krijgt hetzelfde nummer. volgnr telt eerdere aankopen van dit product in deze week. */
  function aankoopId(maandag, productId, volgnr) {
    const p = String(productId).replace(/^[a-z]+:/, '').slice(0, 80);
    return ('aankoop:' + maandag + ':' + p + ':' + volgnr).replace(/[^\w:.-]/g, '-');
  }
  function rondeId(maandag, aankoopIds) { return 'ronde:' + maandag + ':' + ids.controlegetal(aankoopIds.slice().sort().join('|')); }
  function partijVanAankoop(id) { return id.replace(/^aankoop:/, 'voorraadpartij:'); }
  function bereidingId(maandag, plekOfMoment) { return 'bereiding:' + maandag + ':' + String(plekOfMoment).replace(/^eetmoment:/, ''); }
  function beoordelingId(maaltijdId) { return 'beoordeling:' + maaltijdId; }
  function gegetenId(maandag, p) { return 'gegeten:' + maandag + ':' + p; }
  function basisproductId(ingredient) { return 'basisproduct:' + ingredient.replace(/^ingredient:/, ''); }

  // ---------- Kiezen bij een verschil ----------

  const euro = function (w) { return w == null ? 'Onbekend' : geld.alsEuro(w); };
  const jaNee = function (w) { return w ? 'Ja' : 'Nee'; };
  V.eerstOp = ['eerst opmaken', function (w) { return Array.isArray(w) ? w.length + ' producten' : jaNee(w); }];
  V.gereserveerd = ['gereserveerd', function (w) { return w ? hoeveelheid.alsTekst(w) + ' voor ' + w.voor : 'Niets'; }];
  V.aanwezig = ['altijd in huis', jaNee];
  const smaakOordeel = V.oordeel[1];
  V.oordeel = ['oordeel', function (w) { return w === 'nooit' ? 'Nooit' : OORDEEL[w] || smaakOordeel(w); }];
  V.redenen = ['redenen', function (w) { return waaromTekst(w) || 'Geen'; }];
  V.leren = ['leren van mijn beoordelingen', jaNee];
  V.gearchiveerd = ['in je archief', jaNee];
  V.receptversie = ['receptversie'];
  V.dier = ['vlees, vis of zuivel', function (w) { return Array.isArray(w) ? w.join(', ') || 'Nee' : 'Onbekend'; }];
  V.betaaldCent = ['betaald', euro];
  V.normaalCent = ['normale prijs', euro];
  V.aantal = ['aantal'];
  V.aankopen = ['aankopen', function (w) { return w.length + ' regels'; }];
  V.referentie = ['prijs bij één winkel', function (w) { return Object.keys(w).map(function (k) { return (WINKELNAAM[k] || k) + ' ' + euro(w[k]); }).join(', '); }];
  V.gebruikt = ['gebruikt', function (w) { return w.map(function (g) { return hoeveelheid.getal(g.aantal) + ' ' + g.eenheid + ' ' + g.ingredientId.replace(/^ingredient:/, ''); }).join(', ') || 'Niets'; }];
  V.vriezer = ['porties in het vriesvak'];
  V.op = ['restjes op of weg', jaNee];
  V.tekort = ['kwam tekort', V.gebruikt[1]];
  V.voorraadCent = ['voordeel van je voorraad', euro];
  V.status = ['status', function (w) { return { bevestigd: 'Doet mee', controle: 'Controle nodig', uit: 'Uitgeschakeld' }[w] || w; }];

  Object.assign(soorten, { aankoopId, rondeId, partijVanAankoop, bereidingId, gegetenId, beoordelingId, basisproductId, REDEN });
})(FE);
