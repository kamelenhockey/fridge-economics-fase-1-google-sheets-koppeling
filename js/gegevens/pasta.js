/*
  Het kleine pastavoorbeeld. Volledig verzonnen: prijzen, actie en datums horen bij geen enkele echte winkelweek.
  Blijft bestaan als vaste testset. Verwachte uitkomsten staan in tests/reken.test.js, niet hier.
*/
(function (FE) {
  'use strict';

  const DEMOWEEK = '2027-01-04'; // maandag
  const DAGEN = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07'];
  const ACTIE = { van: DAGEN[0], tm: DAGEN[2] };

  const INGREDIENTEN = [
    { id: 'ingredient:penne', naam: 'Penne', eenheid: 'g', bederfelijk: false },
    { id: 'ingredient:passata', naam: 'Passata', eenheid: 'g', bederfelijk: false },
    { id: 'ingredient:kaas', naam: 'Geraspte kaas', eenheid: 'g', bederfelijk: true },
    { id: 'ingredient:olie', naam: 'Olijfolie', eenheid: 'ml', bederfelijk: false }
  ];
  const vraag = function (id, aantal, eenheid) { return { ingredientId: 'ingredient:' + id, hoeveelheid: { aantal: aantal, eenheid: eenheid } }; };
  const EETMOMENTEN = [
    { id: 'eetmoment:demo-1', datum: '2027-01-07', naam: 'Penne met tomatensaus',
      ingredienten: [vraag('penne', 150, 'g'), vraag('passata', 400, 'g'), vraag('kaas', 40, 'g'), vraag('olie', 15, 'ml')] },
    { id: 'eetmoment:demo-2', datum: '2027-01-08', naam: 'Penne uit de oven',
      ingredienten: [vraag('penne', 150, 'g'), vraag('passata', 200, 'g'), vraag('kaas', 60, 'g'), vraag('olie', 15, 'ml')] }
  ];
  const PRODUCTEN = [
    { id: 'demo:ah-penne', winkel: 'ah', ingredientId: 'ingredient:penne', naam: 'Penne' },
    { id: 'demo:jumbo-penne', winkel: 'jumbo', ingredientId: 'ingredient:penne', naam: 'Penne' },
    { id: 'demo:ah-passata', winkel: 'ah', ingredientId: 'ingredient:passata', naam: 'Passata' },
    { id: 'demo:jumbo-passata', winkel: 'jumbo', ingredientId: 'ingredient:passata', naam: 'Passata' }
  ];

  /** De knoppen van het voorbeeld in hun beginstand. null betekent: niet of ongeldig ingevuld. */
  function begin() {
    return {
      penne: 200, datum: DAGEN[1], kaarten: { ahBonus: true, jumboExtras: false },
      prijzen: {
        'demo:ah-penne': { cent: 190, inhoud: 500 }, 'demo:jumbo-penne': { cent: 160, inhoud: 500 },
        'demo:ah-passata': { cent: 240, inhoud: 200 }, 'demo:jumbo-passata': { cent: 190, inhoud: 200 }
      }
    };
  }

  /** De prijsbron van het voorbeeld. Kent precies deze producten, dus de dekking is volledig. */
  function bron(stand) {
    return {
      id: 'demo', naam: 'Het voorbeeld',
      lees: function () {
        return {
          artikelen: PRODUCTEN.map(function (p) {
            const x = stand.prijzen[p.id];
            return Object.assign({ koppeling: 'bevestigd', variant: null, artikelnummer: null, bronnummer: null,
              inhoud: x.inhoud == null ? null : { aantal: x.inhoud, eenheid: 'g' },
              prijs: x.cent == null ? null : { cent: x.cent, per: 'verpakking', soort: 'normaal' },
              herkomst: { bron: 'demo', gecontroleerd: DEMOWEEK } }, p);
          }),
          aanbiedingen: [{
            id: 'demo:actie-passata', winkel: 'ah', naam: 'Passata 1+1 gratis', regel: { soort: 'gratis', betaal: 1, gratis: 1 },
            productIds: ['demo:ah-passata'], combineren: false, van: ACTIE.van, tm: ACTIE.tm, kaart: 'ahBonus',
            persoonlijk: false, geactiveerd: false, alleenOnline: false, maxKeer: 1, stapelen: false, status: 'bevestigd',
            herkomst: { bron: 'demo', gecontroleerd: DEMOWEEK }
          }],
          peildatum: DEMOWEEK, dekking: { ah: 'volledig', jumbo: 'volledig' }
        };
      }
    };
  }

  function partijen(stand) {
    return [
      { id: 'partij:demo-penne', ingredientId: 'ingredient:penne', plaats: 'voorraadkast', begin: stand.penne, mutaties: [], reserveringen: [], gebruikVoor: null },
      { id: 'partij:demo-olie', ingredientId: 'ingredient:olie', plaats: 'voorraadkast', begin: 500, mutaties: [], reserveringen: [], gebruikVoor: null },
      { id: 'partij:demo-kaas', ingredientId: 'ingredient:kaas', plaats: 'koelkast', begin: 150, mutaties: [], reserveringen: [], gebruikVoor: '2027-01-15' }
    ];
  }

  /** Alles wat de rekenmotor nodig heeft. */
  function invoer(stand, levering) {
    return {
      ingredienten: INGREDIENTEN, eetmomenten: EETMOMENTEN, partijen: partijen(stand),
      levering: levering || FE.reken.prijsbron.controleer(bron(stand).lees()),
      keuze: { datum: stand.datum, kaarten: stand.kaarten }
    };
  }

  FE.gegevens.pasta = { DEMOWEEK, DAGEN, ACTIE, PRODUCTEN, begin, bron, invoer };
})(FE);
