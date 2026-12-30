/*
  Telt een aanbieding mee? Dat hangt af van de aankoopdatum, je klantkaart en wat er bevestigd is.
  Bij twijfel is het antwoord "controle nodig" en rekent de app met de gewone prijs.
*/
(function (FE) {
  'use strict';

  const { datum, geld } = FE.kern;
  const { KAARTEN, heel, bedrag } = FE.reken.structuur;

  /*
    regel.soort bepaalt hoe de korting werkt:
      vaste-prijs         { cent }              elk exemplaar voor dit bedrag
      percentage          { procent }           elk exemplaar met korting
      gratis              { betaal, gratis }    1+1 is { 1, 1 }, 2+1 is { 2, 1 }
      tweede-halve-prijs  {}
      x-voor-y            { stuks, cent }       bijvoorbeeld 3 voor € 2,00
    groep: hoeveel exemplaren samen één keer de actie vormen
  */
  const SOORTEN = {
    'vaste-prijs': { groep: function () { return 1; }, klopt: function (r) { return bedrag(r.cent); },
      tekst: function (r) { return 'nu ' + geld.alsEuro(r.cent); } },
    'percentage': { groep: function () { return 1; }, klopt: function (r) { return r.procent > 0 && r.procent < 100; },
      tekst: function (r) { return String(r.procent).replace('.', ',') + '% korting'; } },
    'gratis': { groep: function (r) { return r.betaal + r.gratis; }, klopt: function (r) { return heel(r.betaal, 1, 20) && heel(r.gratis, 1, 20); },
      tekst: function (r) { return r.betaal + '+' + r.gratis + ' gratis'; } },
    'tweede-halve-prijs': { groep: function () { return 2; }, klopt: function () { return true; },
      tekst: function () { return 'tweede halve prijs'; } },
    'x-voor-y': { groep: function (r) { return r.stuks; }, klopt: function (r) { return heel(r.stuks, 2, 50) && bedrag(r.cent); },
      tekst: function (r) { return r.stuks + ' voor ' + geld.alsEuro(r.cent); } }
  };

  function isRegel(r) { return !!r && !!SOORTEN[r.soort] && SOORTEN[r.soort].klopt(r); }
  function groepVan(regel) { return SOORTEN[regel.soort].groep(regel); }
  function tekst(actie) { return isRegel(actie.regel) ? SOORTEN[actie.regel.soort].tekst(actie.regel) : 'onduidelijke actie'; }

  /**
   * actie en keuze: zie structuur.js. De aankoopdatum telt, niet de dag waarop je kookt.
   * → { telt, status: 'geldig' | 'vervalt' | 'controle', reden }
   */
  function beoordeel(actie, product, keuze) {
    const nee = function (reden) { return { telt: false, status: 'vervalt', reden: reden }; };
    const twijfel = function (reden) { return { telt: false, status: 'controle', reden: 'Controle nodig: ' + reden }; };
    if (product.winkel !== actie.winkel) return nee('hoort bij een andere winkel');
    if (!Array.isArray(actie.productIds)) return twijfel('welke producten meedoen is onbekend');
    if (actie.productIds.indexOf(product.id) === -1) return nee('dit product doet niet mee');
    if (actie.status === 'uit') return nee('je hebt deze actie uitgezet');
    if (actie.alleenOnline) return nee('geldt alleen online');
    if (!isRegel(actie.regel)) return twijfel('de voorwaarden zijn onduidelijk');
    if (!datum.isDatum(actie.van) || !datum.isDatum(actie.tm) || actie.van > actie.tm) return twijfel('de geldigheid is onbekend');
    if (keuze.datum < actie.van) return nee('begint op ' + datum.kort(actie.van));
    if (keuze.datum > actie.tm) return nee('was geldig t/m ' + datum.kort(actie.tm));
    if (actie.kaart && !(keuze.kaarten || {})[actie.kaart]) return nee('alleen met ' + (KAARTEN[actie.kaart] ? KAARTEN[actie.kaart].naam : 'klantkaart'));
    if (actie.persoonlijk && actie.geactiveerd !== true) return nee('je hebt deze persoonlijke aanbieding niet geactiveerd');
    if (actie.status !== 'bevestigd') return twijfel('nog niet bevestigd');
    if (product.prijs && product.prijs.soort === 'verkoop') return nee('de ingevulde prijs is al een actieprijs');
    return { telt: true, status: 'geldig', reden: 'geldig t/m ' + datum.kort(actie.tm) };
  }

  FE.reken.acties = { SOORTEN, isRegel, groepVan, tekst, beoordeel };
})(FE);
