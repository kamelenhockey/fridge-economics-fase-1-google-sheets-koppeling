/* Je eetprofiel en je zeven prioriteiten: de vaste namen, beginstanden en weekprofielen. */
(function (FE) {
  'use strict';

  // De volgorde is vast en geldt overal, ook in de weekprofielen.
  const DOELEN = [
    { id: 'kosten', naam: 'Kosten laag houden', kort: 'Kosten', begin: 100, uitleg: 'Het bedrag dat je deze week echt afrekent, na voorraad en korting.' },
    { id: 'gezond', naam: 'Gezond eten', kort: 'Gezond', begin: 70, uitleg: 'Meer groente, fruit, volkoren en peulvruchten, en jouw eigen wensen.' },
    { id: 'kookwerk', naam: 'Weinig kookwerk', kort: 'Kookwerk', begin: 60, uitleg: 'Minder minuten bezig, minder snijden, eenvoudiger koken.' },
    { id: 'afwas', naam: 'Weinig afwas', kort: 'Afwas', begin: 45, uitleg: 'Minder pannen, schalen, messen en planken om schoon te maken.' },
    { id: 'variatie', naam: 'Veel variatie', kort: 'Variatie', begin: 60, uitleg: 'Verschillende gerechten, keukens en manieren van koken.' },
    { id: 'voorraad', naam: 'Voorraad opmaken', kort: 'Voorraad', begin: 65, uitleg: 'Eerst gebruiken wat je al hebt, vooral wat op moet.' },
    { id: 'smaak', naam: 'Favoriete smaken', kort: 'Smaken', begin: 75, uitleg: 'Vaker de gerechten, ingrediënten en keukens die jij lekker vindt.' }
  ];
  const IDS = DOELEN.map(function (d) { return d.id; });

  function standen(rij) { const uit = {}; IDS.forEach(function (id, i) { uit[id] = rij[i]; }); return uit; }
  const BEGIN = standen(DOELEN.map(function (d) { return d.begin; }));
  const PROFIELEN = [
    { id: 'standaard', naam: 'Mijn standaard', standen: null },
    { id: 'budget', naam: 'Strak budget', standen: standen([100, 40, 25, 20, 20, 80, 35]) },
    { id: 'druk', naam: 'Drukke week', standen: standen([80, 60, 100, 90, 30, 50, 55]) },
    { id: 'gezond', naam: 'Gezond & gevarieerd', standen: standen([75, 100, 40, 35, 95, 55, 70]) },
    { id: 'koelkast', naam: 'Koelkast leegmaken', standen: standen([85, 55, 45, 50, 30, 100, 60]) },
    { id: 'prijs', naam: 'Alleen op prijs', standen: standen([100, 0, 0, 0, 0, 0, 0]) }
  ];

  function isStand(n) { return Number.isInteger(n) && n >= 0 && n <= 100 && n % 5 === 0; }
  function zijnStanden(w) { return !!w && typeof w === 'object' && !Array.isArray(w) && IDS.every(function (id) { return isStand(w[id]); }); }
  function gelijk(a, b) { return IDS.every(function (id) { return a[id] === b[id]; }); }
  /** Welk weekprofiel hoort bij deze standen? Geen enkel: dan is het je eigen mix. */
  function profielVan(s, standaard) {
    const p = PROFIELEN.find(function (x) { return gelijk(s, x.standen || standaard || BEGIN); });
    return p ? p.naam : 'Eigen mix';
  }
  function soort(s) {
    if (IDS.every(function (id) { return !s[id]; })) return 'geen';
    return IDS.every(function (id) { return id === 'kosten' || !s[id]; }) ? 'prijs' : 'mix';
  }
  /** De twee hoogste, voor op de knop. */
  function samenvatting(s) {
    if (soort(s) === 'geen') return 'Geen voorkeuren';
    return DOELEN.slice().sort(function (a, b) { return s[b.id] - s[a.id]; }).filter(function (d) { return s[d.id] > 0; }).slice(0, 2)
      .map(function (d) { return d.kort + ' ' + s[d.id]; }).join(', ');
  }

  // ---------- Eetprofiel ----------

  const KOOKZIN = {
    'bijna-geen': { naam: 'Bijna geen werk', actief: 10, uitleg: 'Tot 10 minuten bezig' },
    makkelijk: { naam: 'Makkelijk', actief: 20, uitleg: 'Tot 20 minuten bezig' },
    normaal: { naam: 'Normaal', actief: 30, uitleg: 'Rond 30 minuten bezig' },
    uitgebreid: { naam: 'Uitgebreid', actief: null, uitleg: 'Mag langer duren' }
  };
  const KEUKENS = { italiaans: 'Italiaans', mexicaans: 'Mexicaans', nederlands: 'Nederlands', mediterraan: 'Mediterraan', 'midden-oosters': 'Midden-Oosters', indiaas: 'Indiaas', 'oost-aziatisch': 'Oost-Aziatisch', amerikaans: 'Amerikaans' };
  const GERECHTEN = { pasta: 'Pasta', rijst: 'Rijst', ovenschotel: 'Ovenschotels', wrap: 'Wraps', salade: 'Salades', aardappel: 'Aardappels', soep: 'Soep', curry: 'Curry', eenpans: 'Eenpansgerechten', brood: 'Brood', pap: 'Pap en yoghurt', couscous: 'Couscous',
    pizza: 'Pizza', lasagne: 'Lasagne', burger: 'Burgers', friet: 'Friet', nasi: 'Nasi en bami', noedels: 'Noedels', roerbak: 'Roerbak', sate: 'Saté', kom: 'Rijstkommen en poké', taco: 'Taco’s en burrito’s', shoarma: 'Shoarma en gyros',
    stamppot: 'Stamppot', stoof: 'Stoofpotten', risotto: 'Risotto en polenta', quiche: 'Quiche', ei: 'Eiergerechten', pannenkoek: 'Pannenkoeken', tosti: 'Tosti’s', comfort: 'Comfortfood' };
  const SMAKEN = { romig: 'Romig', fris: 'Fris', hartig: 'Hartig', kruidig: 'Kruidig', knapperig: 'Knapperig', pittig: 'Pittig', zoet: 'Zoet' };
  const PIT = ['Mild', 'Een beetje pittig', 'Pittig', 'Extra pittig'];
  const OORDELEN = { favoriet: 'Favoriet', prima: 'Prima', liever: 'Liever niet', nooit: 'Nooit gebruiken' };
  const DIETEN = { alles: 'Ik eet alles', vegetarisch: 'Vegetarisch', veganistisch: 'Veganistisch' };
  const GROEPEN = { 'groep:vlees': 'Vlees', 'groep:vis': 'Vis', 'groep:ei': 'Ei', 'groep:zuivel': 'Zuivel' };

  // Eén hartje voor alle gerechten waarin dit de hoofdrol speelt, in plaats van tien soorten kip los.
  const HOOFD = { 'hoofd:kip': 'Kip', 'hoofd:gehakt': 'Gehakt', 'hoofd:rund': 'Rundvlees', 'hoofd:varken': 'Varkensvlees', 'hoofd:bonen': 'Bonen', 'hoofd:kikkererwten': 'Gerechten met kikkererwten', 'hoofd:linzen': 'Gerechten met linzen', 'hoofd:tofu': 'Tofu en tempeh', 'hoofd:kaas': 'Kaasgerechten' };
  // Eet je iets nooit, dan telt ook waar het in zit. Half-om-halfgehakt is ook varkensvlees.
  const ZIT_IN = {
    'hoofd:kip': ['Kipgehakt', 'Hele kip', 'Kippenbouillon'], 'hoofd:gehakt': ['Hamburgers', 'Kipburgers'],
    'hoofd:rund': ['Rundergehakt', 'Half-om-halfgehakt', 'Runderstoofvlees', 'Slavinken', 'Soepballetjes', 'Knakworst', 'Salami', 'Runderbouillon'],
    'hoofd:varken': ['Half-om-halfgehakt', 'Slavinken', 'Soepballetjes']
  };
  let onder = null; // hoofd:… → de id's van alles wat daaronder valt
  function valtOnder(hoofd, id) {
    if (!onder) {
      const { ingredientId } = FE.kern.soorten;
      const T = FE.gegevens.gerechten.TABEL;
      onder = new Map(Object.keys(HOOFD).map(function (h) { return [h, new Set((ZIT_IN[h] || []).map(ingredientId))]; }));
      Object.keys(T).forEach(function (plek) { Object.keys(T[plek]).forEach(function (naam) { const s = onder.get('hoofd:' + T[plek][naam].hoofd); if (s) s.add(ingredientId(naam)); }); });
    }
    return onder.has(hoofd) && onder.get(hoofd).has(id);
  }
  // Vleesvervangers zijn vaak het goedkoopst en zouden anders overal in zitten. Eet je vlees, dan komen ze alleen langs als je erom vraagt.
  const VERVANGERS = ['Vegaburgers', 'Vegaschnitzels', 'Vegaworst', 'Vegaballetjes', 'Vegaspekjes', 'Vegetarische kipstukjes', 'Vegetarisch gehakt', 'Tofu', 'Tempeh'];
  /** Laten we dit ingrediënt weg omdat het een vleesvervanger is? Niet als je vegetarisch eet, als je ze aanzette of als je dit lekker vindt. */
  function vervanger(id, profiel) {
    if (profiel.vervangers || (profiel.dieet || 'alles') !== 'alles' || !VERVANGERS.some(function (n) { return FE.kern.soorten.ingredientId(n) === id; })) return false;
    const v = (profiel.voorkeur || {}).ingredient || {};
    return v[id] !== 'favoriet' && !Object.keys(HOOFD).some(function (h) { return v[h] === 'favoriet' && valtOnder(h, id); });
  }
  /** De recepten van de app zonder die met vleesvervangers. Je eigen recepten en je favorieten blijven altijd. */
  function zonderVervangers(recepten, profiel) {
    return recepten.filter(function (r) { return r.eigen || oordeel(r, profiel.voorkeur) === 'favoriet' || !r.ingredienten.some(function (x) { return vervanger(Array.isArray(x) ? FE.kern.soorten.ingredientId(x[0]) : x.ingredientId, profiel); }); });
  }
  /** Een soort eten of keuken die je nooit wilt. r mag een recept zijn of een gerecht met vrije plekken. → de naam, of null */
  function nooit(r, voorkeur) {
    const v = voorkeur || {};
    const g = [].concat(r.gerecht || [], r.ook || []).find(function (x) { return (v.gerecht || {})[x] === 'nooit'; });
    return g ? GERECHTEN[g] || g : (v.keuken || {})[r.keuken] === 'nooit' ? KEUKENS[r.keuken] || r.keuken : null;
  }
  /** Wat vind je van dit recept? Een gerecht met vrije plekken kun je ook in het algemeen lekker vinden: 'gerecht:lasagne'. */
  function oordeel(r, voorkeur) { const v = (voorkeur || {}).recept || {}; return v[r.id] || (r.sjabloon && v['gerecht:' + r.sjabloon]) || undefined; }

  const LEEG = {
    eters: 1, dieet: 'alles', pit: null, comfort: 3, // zoveel avonden per week comfortfood
    vlees: 5, // zoveel avonden per week vlees of vis, 0 = maakt niet uit
    vervangers: false, // mogen er vleesvervangers in, ook als je vlees eet?
    kookzin: 'normaal', vooraf: true, restjes: false,
    tijd: { ochtend: null, middag: null, avond: null },
    grenzen: { totaal: null, pannen: null, eenPan: false },
    ontbijt: { smaak: 'beide', warmte: 'beide', mee: false, ritme: null },
    lunchplek: { koelkast: null, magnetron: null, koud: false },
    voeding: { wensen: [], doelen: {} },
    variatie: {}, richtbedragen: {},
    voorkeur: { ingredient: {}, recept: {}, keuken: {}, gerecht: {}, smaak: {} }
  };
  const WENSEN = { groente: 'Meer groente', volkoren: 'Vaker volkoren', peulvrucht: 'Meer peulvruchten', eiwit: 'Eiwitrijk' };

  /** Vult ontbrekende delen aan met de standaardinstellingen. */
  function profiel(eigen) {
    const uit = Object.assign({}, LEEG, eigen);
    ['tijd', 'grenzen', 'ontbijt', 'lunchplek', 'voeding', 'voorkeur'].forEach(function (n) { uit[n] = Object.assign({}, LEEG[n], (eigen || {})[n]); });
    if (!uit.keuken) uit.keuken = { spullen: FE.gegevens.spullen.AANGENOMEN, ingesteld: false };
    return uit;
  }

  FE.plan.wensen = { DOELEN, IDS, BEGIN, PROFIELEN, KOOKZIN, KEUKENS, GERECHTEN, SMAKEN, PIT, OORDELEN, DIETEN, GROEPEN, HOOFD, oordeel, nooit, valtOnder, VERVANGERS, vervanger, zonderVervangers, WENSEN, LEEG, standen, isStand, zijnStanden, gelijk, profielVan, soort, samenvatting, profiel };
})(FE);
