/*
  De gegevenssoorten van fase 3: weekmenu, eetprofiel, keuken, smaak, eigen recepten en vinkjes bij het weekmenu.
  Ze passen in de bestaande tabbladen en kolommen. Oudere apps bewaren ze zonder ze te tonen.

  Een weekmenu is één record met per eetmoment een eigen veld (ma-ontbijt … zo-diner). Zo gaan twee wijzigingen op
  verschillende dagen gewoon samen, en vraagt de app alleen iets als twee apparaten dezelfde maaltijd anders kozen.
  De bon hoort bij het menu en wordt afgeleid. Daar valt niets te kiezen: de laatste geldt, en klopt die niet meer, dan meldt de app dat.
*/
(function (FE) {
  'use strict';

  const { schema, soorten, datum, geld } = FE.kern;
  const DAGEN = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
  const MAALTIJDEN = { ontbijt: 'ontbijt', lunch: 'lunch', diner: 'avondeten' };
  const PLEKKEN = DAGEN.reduce(function (u, d) { return u.concat(Object.keys(MAALTIJDEN).map(function (s) { return d + '-' + s; })); }, []);
  const PRIORITEITEN = ['kosten', 'gezond', 'kookwerk', 'afwas', 'variatie', 'voorraad', 'smaak'];
  const WAT = ['maken', 'rest', 'elders', 'over'];

  function object(w) { return !!w && typeof w === 'object' && !Array.isArray(w); }
  function ofLeeg(f) { return function (w) { return w === null || f(w); }; }
  function tekst(max) { return function (w) { return typeof w === 'string' && w.trim() !== '' && w.length <= max; }; }
  function janee(w) { return typeof w === 'boolean'; }
  function heel(van, tot) { return function (w) { return Number.isInteger(w) && w >= van && w <= tot; }; }
  function standen(w) { return object(w) && PRIORITEITEN.every(function (n) { return heel(0, 100)(w[n]) && w[n] % 5 === 0; }); }
  /** Een maaltijd in het weekmenu. Onbekende extra's van een nieuwere app blijven staan. */
  function moment(w) {
    return object(w) && WAT.indexOf(w.wat) !== -1 && ofLeeg(heel(0, 12))(w.eters == null ? null : w.eters) &&
      (w.recept == null || (object(w.recept) && tekst(120)(w.recept.id) && Number.isInteger(w.recept.versie) && tekst(160)(w.recept.naam))) &&
      (w.van == null || PLEKKEN.indexOf(w.van) !== -1) && (w.extra == null || heel(0, 24)(w.extra));
  }
  function bon(w) { return object(w) && tekst(40)(w.vinger) && Array.isArray(w.regels) && w.regels.length <= 400 && (w.cent === null || geld.isCent(w.cent)); }

  const velden = { week: datum.isMaandag, eters: heel(1, 12), kookzin: ofLeeg(tekst(40)), prioriteiten: standen, bon: bon };
  PLEKKEN.forEach(function (p) { velden[p] = moment; });

  function kort(w) {
    if (!w || w.wat === 'over') return 'overslaan';
    if (w.wat === 'elders') return 'elders eten';
    if (w.wat === 'rest') return 'restje van ' + plekNaam(w.van);
    return w.recept ? w.recept.naam : 'nog kiezen';
  }
  function plekNaam(p) { return p ? datum.dagnaam(datum.verschuif('2024-01-01', DAGEN.indexOf(p.slice(0, 2)))).toLowerCase() + ' ' + MAALTIJDEN[p.slice(3)] : 'een ander moment'; }
  function momentTekst(w) {
    return kort(w).replace(/^./, function (c) { return c.toUpperCase(); }) + (w && w.wat === 'maken' && w.eters ? ', ' + w.eters + (w.eters === 1 ? ' persoon' : ' personen') : '') + (w && w.vast ? ', vastgezet' : '');
  }

  schema.registreerType('weekplan', {
    tab: 'Weekmenu',
    velden: velden,
    verplicht: ['week', 'eters'],
    hoogste: ['bon'], // bij twee bonnen geldt de laatste
    leesbaar: function (v) {
      const ids = PLEKKEN.filter(function (p) { return v[p] && v[p].wat !== 'over'; });
      const regels = ids.map(function (p) { return plekNaam(p) + ': ' + kort(v[p]); });
      return { Week: v.week, Datum: v.week, Eetmoment: 'Hele week', Recept: ids.length + (ids.length === 1 ? ' maaltijd' : ' maaltijden'), Porties: v.eters,
        Vastgezet: ids.some(function (p) { return v[p].vast; }) ? 'ja' : null,
        Toelichting: (v.bon && v.bon.cent != null ? 'Bon ' + geld.alsEuro(v.bon.cent) + '. ' : '') + regels.join('; ') };
    },
    omschrijf: function (v) { return 'Weekmenu van ' + datum.kort(v.week); }
  });

  const PROFIELVELDEN = {
    eters: heel(1, 12), dieet: tekst(40), pit: ofLeeg(heel(0, 3)), comfort: heel(0, 7), vlees: heel(0, 7), vervangers: janee, kookzin: tekst(40), vooraf: janee, restjes: janee,
    tijd: object, grenzen: object, ontbijt: object, lunchplek: object, voeding: object, variatie: object, richtbedragen: object, prioriteiten: standen, leren: janee
  };
  schema.registreerType('eetprofiel', {
    tab: 'Voorkeuren', velden: PROFIELVELDEN, verplicht: [],
    leesbaar: function (v) { return { Onderdeel: 'Eetprofiel', Waarde: v.eters ? v.eters + (v.eters === 1 ? ' persoon' : ' personen') : null, Toelichting: v.dieet && v.dieet !== 'alles' ? v.dieet : null }; },
    omschrijf: function () { return 'Mijn eetprofiel'; }
  });

  schema.registreerType('keukenspullen', {
    tab: 'Voorkeuren',
    velden: { spullen: function (w) { return object(w) && Object.keys(w).every(function (k) { return object(w[k]) && heel(0, 12)(w[k].aantal); }); }, ingesteld: janee },
    verplicht: ['spullen'],
    leesbaar: function (v) { return { Onderdeel: 'Keukenspullen', Waarde: v.ingesteld ? 'zelf ingesteld' : 'aangenomen', Toelichting: Object.keys(v.spullen || {}).map(function (k) { return k + (v.spullen[k].aantal > 1 ? ' ' + v.spullen[k].aantal : ''); }).join(', ') }; },
    omschrijf: function () { return 'Mijn keuken'; }
  });

  const OORDEEL = { favoriet: 'Favoriet', prima: 'Prima', liever: 'Liever niet', nooit: 'Nooit gebruiken', negeer: 'Niet van leren', groter: 'Een kwart meer' };
  schema.registreerType('smaak', {
    tab: 'Voorkeuren',
    velden: { soort: tekst(40), waarde: tekst(120), naam: tekst(160), oordeel: tekst(40), reden: ofLeeg(tekst(200)) },
    verplicht: ['soort', 'waarde', 'oordeel'],
    leesbaar: function (v) { return { Onderdeel: v.naam || v.waarde, Waarde: OORDEEL[v.oordeel] || v.oordeel, Toelichting: v.reden }; },
    omschrijf: function (v) { return v.naam || v.waarde; }
  });

  schema.registreerType('eigenrecept', {
    tab: 'Recepten',
    velden: { versies: function (w) { return Array.isArray(w) && w.length > 0 && w.length <= 200 && w.every(function (x) { return object(x) && Number.isInteger(x.versie) && tekst(160)(x.naam) && Array.isArray(x.ingredienten); }); }, gearchiveerd: janee },
    verplicht: ['versies'],
    leesbaar: function (v) { const x = v.versies[v.versies.length - 1]; return { Recept: x.naam, Receptversie: x.versie, Soort: (x.soorten || []).join(', '), Porties: x.porties }; },
    omschrijf: function (v) { return v.versies ? v.versies[v.versies.length - 1].naam : 'Eigen recept'; }
  });

  // Een vinkje is geen aankoop. Het onthoudt alleen hoeveel verpakkingen je al in je mandje legde.
  schema.registreerType('menuvinkje', {
    tab: 'Boodschappen',
    velden: { week: datum.isMaandag, productId: tekst(120), naam: tekst(120), winkel: tekst(40), aantal: heel(0, 999) },
    verplicht: ['week', 'productId', 'naam', 'winkel', 'aantal'],
    leesbaar: function (v) { return { Week: v.week, Product: v.naam, Hoeveelheid: v.aantal, Eenheid: 'pak', Afgevinkt: v.aantal ? 'ja' : 'nee', Winkel: soorten.WINKELNAAM[v.winkel] || v.winkel }; },
    omschrijf: function (v) { return v.naam || 'Vinkje'; }
  });

  // ---------- Kiezen bij een verschil ----------

  const V = soorten.VELDEN;
  PLEKKEN.forEach(function (p) { V[p] = [plekNaam(p), momentTekst]; });
  V.prioriteiten = ['prioriteiten', function (w) { return PRIORITEITEN.map(function (n) { return n + ' ' + w[n]; }).join(', '); }];
  V.kookzin = ['kookzin', function (w) { return w || 'Zoals in je profiel'; }];
  V.dieet = ['dieet'];
  V.oordeel = ['oordeel', function (w) { return OORDEEL[w] || w; }];
  V.spullen = ['keukenspullen', function (w) { return Object.keys(w).length + ' soorten: ' + Object.keys(w).slice(0, 6).join(', ') + (Object.keys(w).length > 6 ? ' en meer' : ''); }];
  V.ingesteld = ['zelf ingesteld', function (w) { return w ? 'Ja' : 'Nee'; }];
  V.versies = ['recept', function (w) { const x = w[w.length - 1]; return x.naam + ' (' + x.ingredienten.length + ' ingrediënten)'; }];
  V.pit = ['pittigheid', function (w) { return w == null ? 'Geen voorkeur' : ['Mild', 'Een beetje pittig', 'Pittig', 'Extra pittig'][w]; }];
  V.comfort = ['avonden comfortfood', function (w) { return w ? String(w) : 'Maakt niet uit'; }];
  [['tijd', 'tijd per dagdeel'], ['grenzen', 'grenzen'], ['ontbijt', 'ontbijtwensen'], ['lunchplek', 'lunchplek'], ['voeding', 'voedingswensen'], ['variatie', 'afwisseling'], ['richtbedragen', 'richtbedragen']].forEach(function (x) {
    V[x[0]] = [x[1], function (w) { return leesbaar(w); }];
  });
  V.vooraf = ['avond ervoor klaarmaken', function (w) { return w ? 'Ja' : 'Nee'; }];
  V.vlees = ['avonden met vlees of vis', function (w) { return w ? String(w) : 'Maakt niet uit'; }];
  V.vervangers = ['vleesvervangers', function (w) { return w ? 'Ja' : 'Nee'; }];
  V.restjes = ['restjes plannen', function (w) { return w ? 'Ja' : 'Nee'; }];
  function leesbaar(w) {
    if (w == null) return 'niet ingesteld';
    if (typeof w === 'boolean') return w ? 'ja' : 'nee';
    if (Array.isArray(w)) return w.map(leesbaar).join(', ') || 'geen';
    if (typeof w !== 'object') return String(w);
    return Object.keys(w).filter(function (k) { return w[k] != null; }).map(function (k) { return k + ' ' + leesbaar(w[k]); }).join(', ') || 'niets ingesteld';
  }

  soorten.weekplanId = function (maandag) { return 'weekplan:' + maandag; };
  soorten.smaakId = function (soort, waarde) { return 'smaak:' + soort + ':' + waarde.replace(/^(ingredient|recept|eigenrecept):/, ''); };
  soorten.menuvinkjeId = function (maandag, productId) { return ('menuvinkje:' + maandag + ':' + productId).slice(0, 120); };
  soorten.PROFIEL = 'eetprofiel:mijn';
  soorten.KEUKEN = 'keukenspullen:mijn';
  FE.kern.plansoorten = { PLEKKEN, PRIORITEITEN, plekNaam, momentTekst, PROFIELVELDEN: Object.keys(PROFIELVELDEN) };
})(FE);
