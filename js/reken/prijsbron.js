/*
  De aansluiting voor prijzen. Een bron levert alleen gegevens aan en rekent zelf niets uit.

  bron: { id, naam, lees({ datum }) → Levering of een belofte daarvan }
  Levering: { artikelen: [Winkelproduct], aanbiedingen: [Actie], peildatum, dekking: { ah, jumbo } }
  dekking zegt hoeveel van het assortiment de bron kent: 'volledig', 'gedeeltelijk' of 'onbekend'.

  Valt een bron uit, dan komt er een lege levering met status 'niet-beschikbaar'. De rest van de app merkt daar niets van:
  je lijst, je voorraad en Google Sheets hangen er niet van af.
*/
(function (FE) {
  'use strict';

  const { WINKELS, DEKKING, isDatum } = FE.reken.structuur;

  function leeg(status, uitleg) {
    const dekking = {};
    Object.keys(WINKELS).forEach(function (w) { dekking[w] = 'onbekend'; });
    return { artikelen: [], aanbiedingen: [], peildatum: null, dekking: dekking, status: status, uitleg: uitleg || null };
  }

  /** Neemt alleen over wat een bruikbare vorm heeft. Of een prijs of actie klopt, beoordeelt de rekenmotor zelf. */
  function controleer(ruw) {
    if (!ruw || !Array.isArray(ruw.artikelen) || !Array.isArray(ruw.aanbiedingen)) return leeg('niet-beschikbaar', 'De prijsbron gaf een onleesbaar antwoord.');
    const uit = leeg('ok');
    const gezien = new Set();
    uit.artikelen = ruw.artikelen.filter(function (p) {
      const goed = p && typeof p.id === 'string' && !gezien.has(p.id) && p.winkel in WINKELS && !!p.naam;
      if (goed) gezien.add(p.id);
      return goed;
    });
    uit.aanbiedingen = ruw.aanbiedingen.filter(function (a) { return a && typeof a.id === 'string' && a.winkel in WINKELS; });
    uit.peildatum = isDatum(ruw.peildatum) ? ruw.peildatum : null;
    const afgevallen = uit.artikelen.length < ruw.artikelen.length || uit.aanbiedingen.length < ruw.aanbiedingen.length;
    Object.keys(uit.dekking).forEach(function (w) {
      const d = (ruw.dekking || {})[w];
      uit.dekking[w] = DEKKING.indexOf(d) === -1 ? 'onbekend' : afgevallen && d === 'volledig' ? 'gedeeltelijk' : d;
    });
    return uit;
  }

  /** Leest een bron en geeft altijd een levering terug, ook als de bron faalt. */
  async function haal(bron, vraag) {
    try { return controleer(await bron.lees(vraag)); }
    catch (e) { return leeg('niet-beschikbaar', bron.naam + ' is nu niet bereikbaar.'); }
  }

  FE.reken.prijsbron = { controleer, haal, leeg };
})(FE);
