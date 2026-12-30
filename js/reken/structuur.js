/*
  De vaste vormen waarmee de rekenmotor werkt. Hier staat ook de controle ervan.
  Alles in js/reken rekent alleen: geen scherm, geen opslag, geen internet en geen klok. De datum komt altijd van buiten.

  Ingredient   { id, naam, eenheid: 'g' | 'ml' | 'stuks', bederfelijk, omrekening? }
               Wat een recept vraagt. omrekening { stuks: 60 } betekent: één stuk weegt 60 g. Alleen als dat bekend is.
  Eetmoment    { id, datum, naam, porties?, eters?, ingredienten: [{ ingredientId, hoeveelheid }] }
  Partij       { id, ingredientId, begin, mutaties: [{ aantal }], reserveringen: [{ eetmomentId, aantal }], gebruikVoor }
               Aantallen in de eenheid van het ingrediënt. begin = wat je bevestigde, mutaties = bevestigd bij of af.
  Winkelproduct{ id, ingredientId, koppeling: 'bevestigd' | 'voorstel', winkel, naam, variant, inhoud: { aantal, eenheid },
                 prijs: { cent, per: 'verpakking' | 'kg' | 'l' | 'stuk', soort: 'normaal' | 'verkoop' } | null,
                 artikelnummer, bronnummer, herkomst: { bron, gecontroleerd } }
               Wat je koopt. Dezelfde passata bij twee winkels zijn twee producten.
               id is ons eigen nummer, bronnummer dat van een prijsdienst. Alleen artikelnummer is van de winkel zelf.
               soort 'verkoop': een bevestigde losse prijs waarvan de prijs vóór korting onbekend is.
  Actie        { id, winkel, naam, regel, productIds, combineren, van, tm, kaart, persoonlijk, geactiveerd, alleenOnline,
                 maxKeer, stapelen, status: 'bevestigd' | 'controle', herkomst }
               van en tm tellen allebei mee. maxKeer = hoe vaak de actie op één bon mag. combineren = varianten samen.
  Keuze        { datum: aankoopdatum, kaarten: { ahBonus, jumboExtras } }
  Levering     { artikelen, aanbiedingen, peildatum, dekking: { ah, jumbo }, status } (zie prijsbron.js)
*/
(function (FE) {
  'use strict';

  const { geld, datum, soorten } = FE.kern;

  // De volgorde hieronder is ook de vaste volgorde bij een volledig gelijke uitkomst.
  const WINKELS = { ah: { naam: soorten.WINKELNAAM.ah }, jumbo: { naam: soorten.WINKELNAAM.jumbo } };
  const KAARTEN = {
    ahBonus: { naam: soorten.KAARTNAAM.ahBonus, winkel: 'ah' },
    jumboExtras: { naam: soorten.KAARTNAAM.jumboExtras, winkel: 'jumbo' }
  };
  const PER = { verpakking: null, kg: 'g', l: 'ml', stuk: 'stuks' };
  const DEKKING = ['volledig', 'gedeeltelijk', 'onbekend'];

  function heel(n, van, tot) { return Number.isInteger(n) && n >= van && n <= tot; }
  function bedrag(cent) { return geld.isCent(cent) && cent > 0; }

  /** Geeft null als een prijs bruikbaar is, anders wat eraan ontbreekt. Een prijs van nul bestaat niet. */
  function prijsfout(prijs) {
    if (!prijs || prijs.cent == null) return 'er is nog geen prijs';
    if (!bedrag(prijs.cent)) return 'de prijs klopt niet';
    if (!(prijs.per in PER)) return 'waar de prijs voor geldt is onbekend';
    if (prijs.soort !== 'normaal' && prijs.soort !== 'verkoop') return 'het soort prijs is onbekend';
    return null;
  }

  function inhoudfout(inhoud) {
    return inhoud && Number.isFinite(inhoud.aantal) && inhoud.aantal > 0 && inhoud.eenheid ? null : 'de inhoud van de verpakking is onduidelijk';
  }

  /** Vaste volgorde: eerst winkel, dan product. */
  function opWinkel(a, b) {
    const namen = Object.keys(WINKELS);
    return namen.indexOf(a.winkel) - namen.indexOf(b.winkel) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  }

  FE.reken.structuur = { WINKELS, KAARTEN, PER, DEKKING, heel, bedrag, prijsfout, inhoudfout, opWinkel, isDatum: datum.isDatum };
})(FE);
