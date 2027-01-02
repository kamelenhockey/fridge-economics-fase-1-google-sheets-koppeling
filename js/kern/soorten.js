/*
  De gegevenssoorten van fase 2: voorraad, eetmomenten, eigen prijzen en aanbiedingen.
  Ze passen in de bestaande tabbladen en kolommen. Een app van fase 1 bewaart ze zonder ze te tonen.

  Waarden die alleen samen kloppen, zoals aantal en eenheid, staan in één veld.
  Onbekende winkels, kaarten en actiesoorten worden bewaard en niet geweigerd: die kan een latere fase toevoegen.
*/
(function (FE) {
  'use strict';

  const { schema, geld, datum, hoeveelheid, ids } = FE.kern;
  const WINKELNAAM = { ah: 'AH', jumbo: 'Jumbo' };
  const KAARTNAAM = { ahBonus: 'AH Bonuskaart', jumboExtras: 'Jumbo Extra’s' };
  const PLAATSEN = { koelkast: 'Koelkast', voorraadkast: 'Voorraadkast', vriezer: 'Vriezer' };

  // ---------- Controles ----------

  function tekst(max) { return function (w) { return typeof w === 'string' && w.trim() !== '' && w.length <= max; }; }
  function ofLeeg(f) { return function (w) { return w === null || f(w); }; }
  function janee(w) { return typeof w === 'boolean'; }
  function verwijzing(w) { return typeof w === 'string' && /^[\w:.-]{3,120}$/.test(w); }
  function personen(w) { return w === null || (Number.isInteger(w) && w >= 0 && w <= 50); }
  /** schatting: { tot } is de bovengrens, null als je het niet weet. verwerkt: gebeurtenissen die al in deze telling zitten. */
  function voorraad(w) {
    if (!(hoeveelheid.isGeldig(w) ? w !== null : !!w && w.aantal === 0 && hoeveelheid.EENHEDEN.indexOf(w.eenheid) !== -1)) return false;
    if (w.schatting != null && !(object(w.schatting) && (w.schatting.tot === null || (Number.isFinite(w.schatting.tot) && w.schatting.tot >= w.aantal && w.schatting.tot <= 100000)))) return false;
    return w.verwerkt == null || (Array.isArray(w.verwerkt) && w.verwerkt.length <= 500 && w.verwerkt.every(verwijzing));
  }
  function voorraadtekst(w) {
    if (!w || !w.schatting) return hoeveelheid.alsTekst(w);
    if (w.schatting.tot === null) return w.aantal ? 'minstens ' + hoeveelheid.alsTekst(w) : 'weet ik niet';
    return hoeveelheid.getal(w.aantal) + ' tot ' + hoeveelheid.alsTekst({ aantal: w.schatting.tot, eenheid: w.eenheid });
  }
  function reservering(w) { return object(w) && Number.isFinite(w.aantal) && w.aantal > 0 && hoeveelheid.EENHEDEN.indexOf(w.eenheid) !== -1 && tekst(80)(w.voor); }
  function object(w) { return !!w && typeof w === 'object' && !Array.isArray(w); }
  /** Een prijs van nul of een half ingevulde prijs komt er niet in. */
  function prijs(w) { return object(w) && geld.isCent(w.cent) && w.cent > 0 && tekst(20)(w.per) && tekst(20)(w.soort); }
  const link = schema.TYPES.boodschap.velden.productlink;
  function periode(w) { return object(w) && datum.isDatum(w.van) && datum.isDatum(w.tm) && w.van <= w.tm; }

  // ---------- Soorten ----------

  function naamVan(standVan, id) {
    const v = standVan && standVan(id);
    return (v && v.naam) || String(id || '').replace(/^[^:]+:/, '');
  }
  function aantalKolommen(h) { return { Hoeveelheid: h ? h.aantal : null, Eenheid: h ? h.eenheid : null }; }

  schema.registreerType('ingredient', {
    tab: 'Voorkeuren',
    velden: { naam: tekst(120), eenheid: tekst(10), bederfelijk: janee, dier: ofLeeg(function (w) { return Array.isArray(w) && w.every(function (x) { return typeof x === 'string'; }); }) }, // dier: wat erin zit, als je dat hebt ingevuld
    verplicht: ['naam', 'eenheid'],
    leesbaar: function (v) { return { Onderdeel: 'Ingrediënt', Waarde: v.naam, Toelichting: 'Rekent in ' + v.eenheid }; },
    omschrijf: function (v) { return v.naam || 'Ingrediënt'; }
  });

  schema.registreerType('voorraadpartij', {
    tab: 'Voorraad',
    velden: { ingredientId: verwijzing, begin: voorraad, plaats: tekst(40), gebruikVoor: ofLeeg(datum.isDatum), bevestigdOp: datum.isDatum,
      eerstOp: janee, gereserveerd: ofLeeg(reservering), aankoopId: ofLeeg(verwijzing) },
    verplicht: ['ingredientId', 'begin', 'plaats'],
    hoogste: ['bevestigdOp'],
    leesbaar: function (v, standVan) {
      return Object.assign({ Datum: v.bevestigdOp, Product: naamVan(standVan, v.ingredientId), Locatie: PLAATSEN[v.plaats] || v.plaats,
        Gereserveerd: v.gereserveerd ? hoeveelheid.alsTekst(v.gereserveerd) + ' voor ' + v.gereserveerd.voor : null, 'Uiterste gebruiksdag': v.gebruikVoor,
        Toelichting: [v.aankoopId ? 'Gekocht' : 'Beginvoorraad', v.begin && v.begin.schatting ? 'geschat: ' + voorraadtekst(v.begin) : null, v.eerstOp ? 'eerst opmaken' : null].filter(Boolean).join(', ') }, aantalKolommen(v.begin));
    },
    omschrijf: function (v, standVan) { return naamVan(standVan, v.ingredientId) + ' in huis'; }
  });

  schema.registreerType('eetmoment', {
    tab: 'Weekmenu',
    // De hoeveelheden gelden voor 'porties' personen. 'eters' is hoeveel er echt mee-eten.
    velden: { week: datum.isMaandag, datum: datum.isDatum, naam: tekst(120), porties: personen, eters: personen },
    verplicht: ['week', 'datum', 'naam'],
    leesbaar: function (v) { return { Week: v.week, Datum: v.datum, Eetmoment: 'Eten', Recept: v.naam, Porties: v.eters }; },
    omschrijf: function (v) { return v.naam || 'Eetmoment'; }
  });

  schema.registreerType('behoefte', {
    tab: 'Weekmenu',
    velden: { week: datum.isMaandag, eetmomentId: verwijzing, ingredientId: verwijzing, hoeveelheid: hoeveelheid.isGeldig },
    verplicht: ['week', 'eetmomentId', 'ingredientId', 'hoeveelheid'],
    leesbaar: function (v, standVan) {
      return { Week: v.week, Eetmoment: 'Ingrediënt', Recept: naamVan(standVan, v.eetmomentId),
        Toelichting: hoeveelheid.alsTekst(v.hoeveelheid) + ' ' + naamVan(standVan, v.ingredientId) };
    },
    omschrijf: function (v, standVan) { return naamVan(standVan, v.ingredientId) + ' voor ' + naamVan(standVan, v.eetmomentId); }
  });

  schema.registreerType('winkelproduct', {
    tab: 'Historie',
    velden: {
      ingredientId: verwijzing, winkel: tekst(40), naam: tekst(120), variant: ofLeeg(tekst(120)),
      inhoud: function (w) { return w !== null && hoeveelheid.isGeldig(w); }, prijs: ofLeeg(prijs),
      artikelnummer: ofLeeg(tekst(80)), bronnummer: ofLeeg(tekst(80)), bron: tekst(80), gecontroleerd: datum.isDatum,
      geldig: ofLeeg(periode), productlink: ofLeeg(link) // een tijdelijke prijs vervalt buiten deze dagen
    },
    verplicht: ['ingredientId', 'winkel', 'naam', 'inhoud', 'prijs'],
    hoogste: ['gecontroleerd'],
    leesbaar: function (v) {
      return Object.assign({ Datum: v.gecontroleerd, Soort: 'Prijs', Product: v.naam, Winkel: WINKELNAAM[v.winkel] || v.winkel,
        Bedrag: v.prijs ? { cent: v.prijs.cent } : null, Toelichting: v.prijs ? prijsuitleg(v.prijs) : 'Prijs onbekend' }, aantalKolommen(v.inhoud));
    },
    omschrijf: function (v) { return v.naam + ' bij ' + (WINKELNAAM[v.winkel] || v.winkel); }
  });

  schema.registreerType('aanbieding', {
    tab: 'Historie',
    velden: {
      winkel: tekst(40), naam: tekst(120), regel: function (w) { return object(w) && tekst(40)(w.soort); },
      productIds: function (w) { return Array.isArray(w) && w.length > 0 && w.length <= 200 && w.every(verwijzing); },
      periode: periode, kaart: ofLeeg(tekst(40)), maxKeer: function (w) { return w === null || (Number.isInteger(w) && w >= 1 && w <= 999); },
      persoonlijk: janee, geactiveerd: janee, alleenOnline: janee, combineren: janee, stapelen: janee,
      status: tekst(40), bron: tekst(80), gecontroleerd: datum.isDatum
    },
    verplicht: ['winkel', 'naam', 'regel', 'productIds', 'periode', 'status'],
    hoogste: ['gecontroleerd'],
    leesbaar: function (v) {
      return { Datum: v.gecontroleerd, Soort: 'Aanbieding', Product: v.naam, Winkel: WINKELNAAM[v.winkel] || v.winkel,
        Toelichting: [v.periode.van + ' t/m ' + v.periode.tm, v.kaart ? KAARTNAAM[v.kaart] || v.kaart : null,
          v.maxKeer ? 'hooguit ' + v.maxKeer + ' keer' : null].filter(Boolean).join(', ') };
    },
    omschrijf: function (v) { return v.naam + ' bij ' + (WINKELNAAM[v.winkel] || v.winkel); }
  });

  schema.registreerType('boodschappendag', {
    tab: 'Voorkeuren',
    velden: { week: datum.isMaandag, datum: datum.isDatum },
    verplicht: ['week', 'datum'],
    leesbaar: function (v) { return { Week: v.week, Onderdeel: 'Boodschappendag', Waarde: v.datum }; },
    omschrijf: function () { return 'Boodschappendag'; }
  });

  schema.registreerType('klantkaart', {
    tab: 'Voorkeuren',
    velden: { kaart: tekst(40), actief: janee },
    verplicht: ['kaart', 'actief'],
    leesbaar: function (v) { return { Onderdeel: KAARTNAAM[v.kaart] || v.kaart, Waarde: v.actief ? 'ja' : 'nee' }; },
    omschrijf: function (v) { return KAARTNAAM[v.kaart] || 'Klantkaart'; }
  });

  // ---------- Vaste kenmerken ----------

  /** Zelfde naam geeft op elk apparaat hetzelfde kenmerk, zodat Penne nooit twee keer bestaat. */
  function kort(naam) {
    const s = naam.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    return s || 'x' + ids.controlegetal(naam);
  }
  function ingredientId(naam) { return 'ingredient:' + kort(naam); }
  /** Eén ingrediënt komt per eetmoment één keer voor, ook als twee apparaten het tegelijk toevoegen. */
  function behoefteId(eetmomentId, ingredient) { return 'behoefte:' + eetmomentId.replace(/^eetmoment:/, '') + ':' + ingredient.replace(/^ingredient:/, ''); }
  function aanbiedingId(productId) { return 'aanbieding:' + productId.replace(/^winkelproduct:/, ''); }
  function boodschappendagId(maandag) { return 'boodschappendag:' + maandag; }
  function klantkaartId(kaart) { return 'klantkaart:' + kaart; }

  // ---------- Leesbaar maken, ook voor het kiezen bij een verschil ----------

  const PER_TEKST = { verpakking: 'per verpakking', kg: 'per kilo', l: 'per liter', stuk: 'per stuk' };
  function prijsuitleg(p) { return (PER_TEKST[p.per] || p.per) + (p.soort === 'verkoop' ? ', gewone prijs onbekend' : ''); }
  function jaNee(w) { return w ? 'Ja' : 'Nee'; }
  function dag(w) { return w == null ? 'Geen datum' : datum.lang(w); }

  const VELDEN = {
    geldig: ['geldig', function (w) { return w ? datum.kort(w.van) + ' t/m ' + datum.kort(w.tm) : 'Altijd'; }], productlink: ['link'],
    naam: ['naam'], eenheid: ['eenheid'], bederfelijk: ['bederfelijk', jaNee], ingredientId: ['ingrediënt'],
    begin: ['hoeveelheid', voorraadtekst], inhoud: ['inhoud', hoeveelheid.alsTekst], plaats: ['plek', function (w) { return PLAATSEN[w] || w; }],
    gebruikVoor: ['gebruiksdag', dag], datum: ['dag', dag],
    porties: ['porties'], eters: ['aantal eters'], winkel: ['winkel', function (w) { return WINKELNAAM[w] || w || 'Leeg'; }], variant: ['variant'],
    prijs: ['prijs', function (w) { return w ? geld.alsEuro(w.cent) + ' ' + prijsuitleg(w) : 'Geen prijs'; }],
    regel: ['actie', function (w) { return FE.reken.acties ? FE.reken.acties.tekst({ regel: w }) : w.soort; }],
    periode: ['geldigheid', function (w) { return datum.kort(w.van) + ' t/m ' + datum.kort(w.tm); }],
    kaart: ['klantkaart', function (w) { return w ? KAARTNAAM[w] || w : 'Geen kaart nodig'; }], actief: ['klantkaart', jaNee],
    maxKeer: ['maximum', function (w) { return w == null ? 'Geen maximum' : 'Hooguit ' + w + ' keer'; }],
    persoonlijk: ['persoonlijke aanbieding', jaNee], geactiveerd: ['geactiveerd', jaNee], alleenOnline: ['alleen online', jaNee],
    combineren: ['varianten samen', jaNee], productIds: ['producten', function (w) { return w.length + (w.length === 1 ? ' product' : ' producten'); }]
  };

  FE.kern.soorten = {
    WINKELNAAM, KAARTNAAM, PLAATSEN, VELDEN, prijsuitleg, voorraadtekst, kort, ingredientId, behoefteId, aanbiedingId, boodschappendagId, klantkaartId
  };
})(FE);
