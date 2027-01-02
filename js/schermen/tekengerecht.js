/*
  Een gerecht van bovenaf gezien, opgebouwd uit wat er echt in zit: bord, kom, pasta, rijst, saus, groente, vlees en garnering.
  Kent geen namen van gerechten: het recept zegt wat erin gaat en hoe je het opdient, en daaruit volgt de tekening.
  Dezelfde invoer geeft altijd dezelfde tekening.
*/
(function (FE) {
  'use strict';

  const { vorm } = FE.schermen.plaatjes;
  const { v, rh, c, ov, lijn, groep } = FE.schermen.tekenproduct.vorm;
  const INKT = '#153f32';

  /** Vaste toevalsgetallen uit een tekst: elk bord een beetje anders, maar altijd hetzelfde bord voor hetzelfde gerecht. */
  function dobbel(tekst) {
    let z = 7;
    for (let i = 0; i < tekst.length; i++) z = (z * 31 + tekst.charCodeAt(i)) % 233280;
    return function (a, b) { z = (z * 9301 + 49297) % 233280; return a + (b - a) * z / 233280; };
  }
  function draai(d, x, y) { return { transform: 'rotate(' + Math.round(d) + ' ' + Math.round(x * 10) / 10 + ' ' + Math.round(y * 10) / 10 + ')' }; }
  /** n plekken die netjes verdeeld zijn over een cirkel. */
  function strooi(n, cx, cy, r, k) {
    const uit = [];
    const begin = k(0, 6.28);
    for (let i = 0; i < n; i++) { const a = begin + i * 2.4; const s = r * Math.sqrt((i + 0.5) / n); uit.push([cx + Math.cos(a) * s + k(-1, 1), cy + Math.sin(a) * s + k(-1, 1)]); }
    return uit;
  }

  // ---------- Serviesgoed ----------

  const SERVIES = {
    bord: function () { return [ov(50, 52, 46, 46, INKT, { opacity: 0.1 }), c(50, 50, 46, '#fffdf7'), c(50, 50, 45, 'none', { stroke: '#91ad99', 'stroke-width': 1.6 }), c(50, 50, 34, '#f1f1e6'), c(50, 50, 34, 'none', { stroke: '#dfe2d4', 'stroke-width': 1 }), lijn('M12 34Q20 14 42 8', '#fff', 2.5)]; },
    kom: function () { return [ov(50, 53, 43, 43, INKT, { opacity: 0.12 }), c(50, 50, 43, '#5f7d5c'), c(50, 50, 40, '#91ad99'), c(50, 50, 36.5, '#3f5f4a'), lijn('M17 36Q24 18 42 12', '#dbe6dc', 2.2, { opacity: 0.8 })]; },
    kleinekom: function () { return [ov(50, 53, 41, 41, INKT, { opacity: 0.12 }), c(50, 50, 41, '#fffdf7'), c(50, 50, 40, 'none', { stroke: '#3f78a8', 'stroke-width': 2 }), c(50, 50, 35.5, '#e3e6da')]; },
    schaal: function () { return [rh(2, 38, 12, 24, 5, '#a8432c'), rh(86, 38, 12, 24, 5, '#a8432c'), rh(8, 17, 84, 68, 14, INKT, { opacity: 0.12 }), rh(8, 15, 84, 68, 14, '#c4472d'), rh(13, 20, 74, 58, 10, '#8f3222')]; },
    plank: function () { return [rh(5, 20, 90, 64, 8, INKT, { opacity: 0.1 }), rh(5, 17, 90, 64, 8, '#d8b27a'), lijn('M12 30h72M9 45h60M30 61h60M12 71h40', '#c0955b', 1.1, { opacity: 0.7 }), c(88, 24, 2.6, '#a87d45')]; },
    pan: function () { return [rh(70, 44, 30, 11, 5, '#2c3b34'), c(47, 50, 44, '#2c3b34'), c(47, 50, 39, '#45574e'), lijn('M16 36Q24 18 40 13', '#8fa197', 2)]; }
  };

  // ---------- Wat er op ligt ----------

  const rijst = function (x, y, r, k, kleur) { // een bergje losse korrels
    const delen = [v(bult(x, y, r, k), kleur || '#fdfaf0')];
    strooi(26, x, y, r * 0.95, k).forEach(function (p) { delen.push(ov(p[0], p[1], 2.3, 1, '#fff', Object.assign({ stroke: '#d9cfb2', 'stroke-width': 0.5 }, draai(k(0, 180), p[0], p[1])))); });
    return delen;
  };
  const couscous = function (x, y, r, k) { const delen = [v(bult(x, y, r, k), '#ebc977')]; strooi(40, x, y, r * 0.95, k).forEach(function (p, i) { delen.push(c(p[0], p[1], 1.15, i % 3 ? '#f7e2a6' : '#d6a94c')); }); return delen; };
  const slierten = function (x, y, r, k, kleur, donker) { // spaghetti of noedels: een nest van draaiende strengen
    const delen = [v(bult(x, y, r, k), kleur)];
    for (let i = 0; i < 13; i++) { const s = r * (0.25 + 0.06 * i); const a = k(0, 6.28); const b = a + k(2.2, 4); delen.push(lijn('M' + (x + Math.cos(a) * s) + ' ' + (y + Math.sin(a) * s * 0.9) + 'A' + s + ' ' + s * 0.9 + ' 0 ' + (b - a > Math.PI ? 1 : 0) + ' 1 ' + (x + Math.cos(b) * s) + ' ' + (y + Math.sin(b) * s * 0.9), i % 2 ? '#fff3cf' : donker, i % 2 ? 1.5 : 1)); }
    return delen;
  };
  const buisjes = function (x, y, r, k, n, kleur) { // penne en andere korte pasta
    return strooi(n, x, y, r, k).map(function (p) { return groep([rh(p[0] - 6.5, p[1] - 2.6, 13, 5.2, 1.4, kleur || '#eeb950', { stroke: '#c78a2a', 'stroke-width': 0.8 }), lijn('M' + (p[0] - 5) + ' ' + (p[1] - 0.6) + 'h9', '#fbe2a0', 1), ov(p[0] + 6.3, p[1], 1, 2.1, '#a86f1f')], draai(k(0, 360), p[0], p[1])); });
  };
  const boogjes = function (x, y, r, k, n) { return strooi(n, x, y, r, k).map(function (p) { return groep([lijn('M' + (p[0] - 4) + ' ' + (p[1] + 2) + 'q0-6 4-6t4 6', '#c78a2a', 5.2), lijn('M' + (p[0] - 4) + ' ' + (p[1] + 2) + 'q0-6 4-6t4 6', '#f2c75c', 3.8)], draai(k(0, 360), p[0], p[1])); }); };
  function bult(x, y, r, k) { // een onregelmatige ronde vorm
    let d = '';
    for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 4; const s = i === 8 ? 1 : 1 + k(-0.07, 0.07); const px = x + Math.cos(a) * r * s; const py = y + Math.sin(a) * r * s; const q = a - Math.PI / 8; d += i ? 'Q' + (x + Math.cos(q) * r * 1.12) + ' ' + (y + Math.sin(q) * r * 1.12) + ' ' + px + ' ' + py : 'M' + px + ' ' + py; }
    return d + 'z';
  }
  const saus = function (x, y, r, k, kleur) { return [v(bult(x, y, r, k), kleur), v(bult(x - r * 0.2, y - r * 0.25, r * 0.45, k), '#fff', { opacity: 0.13 })]; };

  // Groente: [hoeveel stukjes, tekening]. x en y zijn het midden.
  const munt = function (kleur, rand, kern) { return function (x, y) { return [c(x, y, 5.2, rand), c(x, y, 4.3, kleur), c(x, y, 1.8, kern)]; }; };
  const tomaat = function (x, y) { return [c(x, y, 6, '#b8351f'), c(x, y, 5, '#e0553a'), ov(x - 2, y - 1.4, 1.5, 1.9, '#f3a07a'), ov(x + 2, y - 1.4, 1.5, 1.9, '#f3a07a'), ov(x, y + 2.2, 1.9, 1.4, '#f3a07a')]; };
  const roosje = function (kleur, licht) { return function (x, y) { return [rh(x - 1.6, y, 3.2, 7, 1.4, '#a9c57f'), c(x - 3.5, y, 3.6, kleur), c(x + 3.5, y, 3.6, kleur), c(x, y - 2.8, 4, kleur), c(x - 1.5, y - 3.6, 1.2, licht), c(x + 3, y - 0.8, 1.1, licht), c(x - 4, y - 0.5, 1, licht)]; }; };
  const blad = function (kleur) { return function (x, y) { return [v('M' + x + ' ' + (y + 7) + 'q-7-6 0-14 7 8 0 14z', kleur), lijn('M' + x + ' ' + (y + 6) + 'v-10', '#cfe0a8', 0.9)]; }; };
  const reep = function (kleur) { return function (x, y) { return [lijn('M' + (x - 5) + ' ' + (y + 2) + 'q5-6 10-1', kleur, 3.4), lijn('M' + (x - 4) + ' ' + (y + 0.6) + 'q4-4 7-1', '#fff', 0.8, { opacity: 0.45 })]; }; };
  const boontje = function (kleur, n) { return function (x, y) { const uit = []; for (let i = 0; i < n; i++) uit.push(ov(x + (i - (n - 1) / 2) * 4.6, y + (i % 2) * 3, 2.9, 2, kleur), ov(x + (i - (n - 1) / 2) * 4.6 - 0.7, y + (i % 2) * 3 - 0.6, 0.8, 0.5, '#fff', { opacity: 0.55 })); return uit; }; };
  const erwt = function (kleur) { return function (x, y) { return [c(x - 2.4, y, 2.2, kleur), c(x + 2.2, y - 1.4, 2.2, kleur), c(x + 0.8, y + 2.6, 2.2, kleur), c(x - 3, y - 0.7, 0.6, '#fff', { opacity: 0.6 }), c(x + 1.6, y - 2, 0.6, '#fff', { opacity: 0.6 })]; }; };
  const staaf = function (kleur) { return function (x, y) { return [lijn('M' + (x - 8) + ' ' + y + 'q8 3 16-1', INKT, 4, { opacity: 0.16 }), lijn('M' + (x - 8) + ' ' + y + 'q8 3 16-1', kleur, 3)]; }; };
  const blok = function (kleur, kant) { return function (x, y) { return [rh(x - 3.8, y - 3, 8.4, 8, 1.3, kant), rh(x - 4.2, y - 4, 8.4, 7.4, 1.3, kleur)]; }; };
  const uitje = function (kleur) { return function (x, y) { return [lijn('M' + (x - 4) + ' ' + (y + 1) + 'a4.500 4.500 0 0 1 8 0', kleur, 1.7)]; }; };
  const zwam = function (x, y) { return [v('M' + (x - 5) + ' ' + y + 'q0-6 5-6t5 6q-3 1-3.500 0v4h-3v-4q-1 1-3.500 0z', '#e3cfa8'), lijn('M' + (x - 3) + ' ' + (y - 1) + 'q3 1 6 0', '#a88a5c', 0.9)]; };

  const GROENTE = [
    [/tomaten$|tomaatjes/i, tomaat], [/^wortels|^pompoen|^zoete aard/i, munt('#ee8a3a', '#cf6a1f', '#f7ab62')], [/broccoli|bimi/i, roosje('#3f7f35', '#7fb35c')], [/bloemkool/i, roosje('#efe6cc', '#fffdf4')], [/komkommer/i, munt('#dcebb8', '#3f7a3a', '#eef6d6')], [/courgette/i, munt('#eef0c8', '#4f7d3a', '#dfe3a5')],
    [/spinazie|boerenkool|andijvie|rucola|veldsla|sla$|paksoi/i, blad('#3f7a3a')], [/basilicum|peterselie|koriander|munt/i, blad('#5f9f45')], [/paprika|pepers/i, reep('#d2452f')], [/wokgroente|nasigroente|roerbak|italiaanse/i, function (x, y, i) { return [reep('#d2452f'), reep('#e8a33a'), erwt('#5f9f45'), munt('#ee8a3a', '#cf6a1f', '#f7ab62')][i % 4](x, y); }],
    [/kidney|bruine|zwarte bonen|chilibonen/i, boontje('#7d2b26', 3)], [/witte bonen/i, boontje('#f6ecd2', 3)], [/kikkererwt/i, erwt('#e5bf72')], [/linzen/i, erwt('#d9703a')], [/doperwt|tuinbonen|edamame/i, erwt('#6fae45')], [/maïs/i, erwt('#f4cf55')], [/sperzie|snijbonen|haricots|peultjes|asperges|sugarsnap/i, staaf('#5f8f3f')], [/prei|bosui|bleekselderij/i, munt('#d9ecae', '#6f9a45', '#f3f8dc')],
    [/champignon|paddenst/i, zwam], [/aubergine/i, munt('#efe6c8', '#55305f', '#d9cba0')], [/kool$|spruit/i, blad('#9cc46c')], [/uien|sjalot/i, uitje('#f6ead0')], [/appels|peren/i, function (x, y) { return [v('M' + (x - 6) + ' ' + (y + 2) + 'q6-10 12 0-6 3-12 0z', '#fbf1d0'), lijn('M' + (x - 6) + ' ' + (y + 2) + 'q6-10 12 0', '#c8452f', 1.9)]; }],
    [/bananen/i, munt('#fbeeb8', '#e8cd66', '#e3cc86')], [/bessen|bramen/i, erwt('#4a4f8a')], [/aardbei|frambo|diepvriesfruit/i, erwt('#cf3b4f')], [/olijven/i, munt('#6b7f3a', '#4a5f28', '#c4472d')], [/avocado/i, function (x, y) { return [v('M' + (x - 7) + ' ' + (y + 3) + 'q7-13 14 0-7 4-14 0z', '#4f7d3a'), v('M' + (x - 5.500) + ' ' + (y + 2) + 'q5.500-9 11 0-5.500 2.500-11 0z', '#d9e58a')]; }], [/augurk/i, munt('#c3d37a', '#6f8f3a', '#dfe8a8')], [/radijs/i, munt('#fffaf5', '#cf3f5e', '#f3cdd6')], [/biet/i, munt('#8a2f55', '#6b1f40', '#a8507a')]
  ];
  // Vlees, vis, ei, kaas: [patroon, aantal stukken, tekening]
  const stukkip = function (kleur, rand) { return function (x, y) { return [v('M' + (x - 7) + ' ' + (y + 1) + 'q0-6 6-5.500 8-1 8 4 0 5-7 5-7 0-7-3.500z', rand), v('M' + (x - 6.500) + ' ' + y + 'q0-5 5.500-4.500 7-1 7 3.500-1 4-6.500 4-6 0-6-3z', kleur), lijn('M' + (x - 3) + ' ' + (y - 2) + 'l6 2.500', rand, 1.100)]; }; };
  const spiegelei = function (x, y) { return [v('M' + (x - 13) + ' ' + y + 'q-2-9 7-10 6-5 12 0 9 2 7 10 1 9-8 9-7 4-12 0-7-2-6-9z', '#fffdf7', { stroke: '#e6dfc8', 'stroke-width': 0.8 }), c(x, y - 0.5, 5.600, '#f1ab2c'), ov(x - 1.800, y - 2.400, 1.600, 1.100, '#ffe3a0')]; };
  const EIWIT = [
    [/^kip|^hele kip|^kalkoen|shoarma|gyros/i, 6, stukkip('#e3ad6a', '#a8682f')], [/zalm|forel/i, 1, function (x, y) { return [v('M' + (x - 17) + ' ' + (y + 5) + 'q-2-13 9-14h16q11 1 9 9-1 8-10 8h-15q-7 0-9-3z', '#d9703f'), v('M' + (x - 15) + ' ' + (y + 3) + 'q-2-10 7-11h15q9 1 8 7-1 6-9 6.500h-13q-6 0-8-2.500z', '#f29b74'), lijn('M' + (x - 9) + ' ' + (y + 3) + 'q2-5 6-9M' + (x - 2) + ' ' + (y + 4) + 'q2-5 6-10M' + (x + 6) + ' ' + (y + 4) + 'q1-5 4-8', '#fbd3bd', 1.300)]; }],
    [/vis|haring|makreel|kibbeling|tonijn/i, 2, function (x, y) { return [v('M' + (x - 12) + ' ' + (y + 3) + 'q0-9 9-9h9q7 1 6 7-1 6-8 6h-9q-6 0-7-4z', '#d9a24e'), v('M' + (x - 10) + ' ' + (y + 1) + 'q0-6 7-6h8q5 1 5 5-1 4-7 4h-7q-5 0-6-3z', '#f0cb82')]; }], [/garnalen/i, 5, function (x, y) { return [lijn('M' + (x - 4) + ' ' + (y + 3) + 'q-2-8 4-8t4 7', '#ef8f6a', 3.600), lijn('M' + (x - 3) + ' ' + (y + 1) + 'q0-4 3-5', '#fbd3bd', 1)]; }],
    [/rookworst|knakworst|worst|chorizo/i, 6, function (x, y) { return [c(x, y, 5.600, '#8f3a26'), c(x, y, 4.700, '#cf6f52'), c(x - 1.500, y - 1, 0.800, '#f0b8a0'), c(x + 1.600, y + 1, 0.800, '#f0b8a0')]; }], [/^ham$|rauwe ham|hamblok|salami/i, 5, reep('#eda7a0')], [/spek/i, 7, blok('#e58a7c', '#b5523f')],
    [/hamburgers|vegaburgers|kipburgers/i, 1, function (x, y) { return [c(x, y, 14, '#5f3520'), c(x, y, 12.500, '#7d4a2c')]; }], [/balletjes/i, 6, function (x, y) { return [c(x, y, 5, '#6b3c22'), c(x - 0.600, y - 0.800, 4, '#8f5632')]; }], [/gehakt/i, 15, function (x, y) { return [c(x, y, 2.800, '#6b3320'), c(x + 2.500, y + 1, 2.200, '#8a4b2c'), c(x - 1, y - 1.400, 1, '#b5744c')]; }],
    [/rund|biefstuk|varken|lams|karbonade|spareribs|speklap|schnitzel/i, 4, stukkip('#9a5636', '#5f2f1c')], [/tofu|tempeh|vegetarische/i, 6, blok('#f6e6bd', '#c99a50')], [/falafel/i, 5, function (x, y) { return [c(x, y, 5.500, '#7a5226'), c(x - 0.800, y - 1, 4.300, '#a87638')]; }], [/^eieren/i, 1, spiegelei]
  ];
  const KAAS = [[/feta|geitenkaas|halloumi/i, blok('#fffdf7', '#d9d6c4')], [/mozzarella|burrata/i, function (x, y) { return [c(x, y, 5, '#e6e2d0'), c(x - 0.500, y - 0.600, 4.400, '#fffdf7')]; }], [/kaas|cheddar|emment/i, null]];

  const SAUS = [[/kokosmelk|currypasta|currysaus|kerrie/i, '#e29a32'], [/satésaus|pindakaas/i, '#a8713c'], [/passata|tomatenblokjes|gepelde|pastasaus|pizzasaus|tomatenpuree|in tomatensaus/i, '#cf4a2a'], [/pesto/i, '#6f9a3f'], [/kookroom|crème|mascarpone|slagroom|zure room|plantaardige kookroom/i, '#f8ecc8'], [/sojasaus|ketjap|teriyaki|woksaus|oestersaus|hoisin/i, '#8a5326']];
  const HAVER = [[/havermout/i, '#e6d3a6'], [/yoghurt|kwark|skyr|hüttenkäse/i, '#fffdf7'], [/melk|drink/i, '#f6efdd']];

  function zoek(lijst, namen) { const uit = []; namen.forEach(function (n) { const r = lijst.find(function (x) { return x[0].test(n); }); if (r && uit.indexOf(r) === -1) uit.push(r); }); return uit; }

  // ---------- Opdienen ----------

  function groenten(namen, k, x, y, r, n) { // een paar soorten door elkaar
    const g = zoek(GROENTE, namen).slice(0, 4);
    if (!g.length) return [];
    return strooi(n, x, y, r, k).map(function (p, i) { return groep(g[i % g.length][1](p[0], p[1], Math.floor(i / g.length)), draai(k(0, 360), p[0], p[1])); });
  }
  function eiwitten(namen, k, x, y, r, deel) {
    const uit = [];
    zoek(EIWIT, namen).slice(0, 2).forEach(function (e, j) { strooi(Math.max(1, Math.round(e[1] * (deel || 1))), x + j * 4, y + j * 3, e[1] === 1 ? 0.1 : r, k).forEach(function (p) { uit.push(groep(e[2](p[0], p[1]), e[1] === 1 ? {} : draai(k(-40, 40), p[0], p[1]))); }); });
    return uit;
  }
  function kazen(namen, k, x, y, r) {
    const uit = [];
    zoek(KAAS, namen).forEach(function (e) {
      if (e[1]) strooi(5, x, y, r, k).forEach(function (p) { uit.push(groep(e[1](p[0], p[1]), draai(k(0, 90), p[0], p[1]))); });
      else strooi(12, x, y, r, k).forEach(function (p) { uit.push(lijn('M' + (p[0] - 3) + ' ' + p[1] + 'q3-2 6 1', '#fff0bd', 1.700, draai(k(0, 360), p[0], p[1]))); });
    });
    return uit;
  }
  function blaadjes(k, x, y, n, r) { return strooi(n || 3, x, y, r || 9, k).map(function (p) { return groep([v('M' + p[0] + ' ' + (p[1] + 5) + 'q-5-4 0-10 5 6 0 10z', '#4f8f3f'), lijn('M' + p[0] + ' ' + (p[1] + 4) + 'v-7', '#a9cf8e', 0.7)], draai(k(0, 360), p[0], p[1])); }); }
  function snee(x, y, s, kleur, korst) { return [v('M' + x + ' ' + (y + 11) + 'q-3-11 8-11h16q11 0 8 11v20q0 4-4 4h-24q-4 0-4-4z', korst, { transform: 'translate(' + x * (1 - s) + ' ' + y * (1 - s) + ') scale(' + s + ')' }), v('M' + (x + 2.500) + ' ' + (y + 11.500) + 'q-2.500-9 6.500-9h14q9 0 6.500 9v18q0 3-3 3h-21q-3 0-3-3z', kleur, { transform: 'translate(' + x * (1 - s) + ' ' + y * (1 - s) + ') scale(' + s + ')' })]; }

  const has = function (namen, patroon) { return namen.some(function (n) { return patroon.test(n); }); };

  const zonderEi = function (n) { return n.filter(function (x) { return !/^eieren/i.test(x); }); };

  const SOORT = {
    pasta: function (n, k) {
      const s = zoek(SAUS, n);
      const kleur = s.length ? s[0][1] : '#f2d88c';
      const lang = has(n, /spaghetti|linguine|tagliatelle|vermicelli/i);
      const noedel = has(n, /noedels|^mie$/i);
      if (noedel) return SERVIES.kom().concat(slierten(50, 50, 33, k, '#dba552', '#a8713c'), groenten(n, k, 50, 50, 28, 10), eiwitten(n, k, 52, 50, 21, 0.9), strooi(9, 50, 50, 26, k).map(function (p) { return ov(p[0], p[1], 1.300, 0.800, '#fff6dc'); }));
      const pasta = lang ? slierten(50, 50, 31, k, '#f0c968', '#cf9a35') : has(n, /macaroni|fusilli|farfalle|gnocchi|orzo/i) ? [v(bult(50, 50, 31, k), '#e8b54c')].concat(boogjes(50, 50, 28, k, 22)) : [v(bult(50, 50, 31, k), '#dd9f3a')].concat(buisjes(50, 50, 27, k, 20, has(n, /volkoren/i) ? '#c48a4a' : null));
      const rood = kleur === '#cf4a2a';
      const midden = rood ? saus(50, 50, lang ? 19 : 17, k, kleur) : s.length ? strooi(5, 50, 50, 22, k).reduce(function (u, p) { return u.concat(saus(p[0], p[1], 5.500, k, kleur)); }, []) : [];
      const los = rood && !lang ? strooi(5, 50, 50, 27, k).map(function (p) { return v(bult(p[0], p[1], 3.500, k), kleur); }) : [];
      return SERVIES.bord().concat(pasta, los, midden, groenten(n.filter(function (x) { return !/uien|knoflook|tomatenblokjes/i.test(x) && !(rood && lang && /wortels/i.test(x)); }), k, 50, 50, 24, 7), eiwitten(zonderEi(n), k, 50, 50, rood ? 13 : 21), kazen(n, k, 50, 49, 16), blaadjes(k, 50, 48, 3, 5));
    },
    rijst: function (n, k) { // rijst aan de ene kant, de rest ernaast
      const s = zoek(SAUS, n);
      return SERVIES.bord().concat(saus(59, 53, 25, k, s.length ? s[0][1] : '#b5793a'), groenten(n, k, 60, 54, 19, 11), eiwitten(n, k, 61, 53, 14), rijst(33, 46, 18, k), kazen(n, k, 60, 52, 12), blaadjes(k, 62, 52, 2, 8));
    },
    nasi: function (n, k) { return SERVIES.bord().concat(rijst(50, 50, 30, k, '#f0d9a0'), groenten(n, k, 50, 50, 26, 13), eiwitten(n, k, 50, 48, 16, 0.8)); },
    curry: function (n, k) {
      const s = zoek(SAUS, n);
      const delen = SERVIES.kom().concat([c(50, 50, 36, s.length ? s[0][1] : '#e29a32'), v(bult(44, 42, 20, k), '#fff', { opacity: 0.1 })], groenten(n.filter(function (x) { return !/uien/i.test(x); }), k, 58, 55, 22, 13), eiwitten(n, k, 60, 56, 17), [lijn('M52 72q8 4 14-2t12-4', '#fff8e6', 2.200, { opacity: 0.85 })]);
      return delen.concat(rijst(33, 37, 17, k), blaadjes(k, 52, 46, 3, 7));
    },
    soep: function (n, k) {
      const s = zoek(SAUS, n);
      const kleur = s.length ? s[0][1] : has(n, /linzen/i) ? '#d98a3a' : has(n, /erwten/i) ? '#8fa84a' : '#edcb6a';
      const delen = SERVIES.kom().concat([c(50, 50, 36, kleur), c(50, 50, 33, 'none', { stroke: '#fff', 'stroke-width': 1, opacity: 0.28 })], has(n, /noedels|vermicelli/i) ? slierten(50, 52, 20, k, kleur, '#f7e6b4').slice(1) : [], groenten(n, k, 50, 52, 27, 11), eiwitten(n, k, 50, 52, 20, 0.7));
      if (s.length) delen.push(lijn('M30 46q8-9 17-2t17-2 8-4 6 2', '#fff8e6', 3));
      delen.push.apply(delen, blaadjes(k, 50, 50, 3, 9));
      if (has(n, /brood|ciabatta/i)) delen.push(groep(snee(68, 62, 0.85, '#f0d9a8', '#b97a3c'), draai(18, 80, 78)));
      return delen;
    },
    salade: function (n, k) {
      const basis = has(n, /couscous|bulgur|quinoa/i) ? couscous(50, 50, 35, k) : has(n, /penne|fusilli|farfalle|macaroni|orzo/i) ? [v(bult(50, 50, 34, k), '#dfa643')].concat(buisjes(50, 50, 29, k, 17)) : has(n, /rijst/i) ? rijst(50, 50, 34, k) : [c(50, 50, 35, '#5f8f3f')].concat(strooi(16, 50, 50, 30, k).map(function (p, i) { return groep([v('M' + p[0] + ' ' + (p[1] + 10) + 'q-10-8 0-20 10 11 0 20z', i % 2 ? '#8fbf5a' : '#6fa345'), lijn('M' + p[0] + ' ' + (p[1] + 8) + 'v-13', '#dfeaba', 0.900)], draai(k(0, 360), p[0], p[1])); }));
      return SERVIES.kleinekom().concat(basis, groenten(n, k, 50, 50, 28, 15), eiwitten(n, k, 50, 50, 20, 0.8), kazen(n, k, 50, 50, 24), has(n, /pesto/i) ? strooi(9, 50, 50, 27, k).map(function (p) { return v(bult(p[0], p[1], 2.200, k), '#4f8f3f'); }) : []);
    },
    pap: function (n, k) { // havermout, yoghurt, kwark
      const b = zoek(HAVER, n);
      const wit = b.some(function (x) { return x[1] === '#fffdf7'; });
      const haver = has(n, /havermout/i);
      const delen = SERVIES.kleinekom().concat([c(50, 50, 35, haver ? (wit ? '#f1e6c8' : '#e6d3a6') : wit ? '#fffdf7' : '#f6efdd'), lijn('M26 50q6-16 22-20M30 60q10 14 30 11', '#fff', 2.500, { opacity: 0.55 })]);
      if (haver) strooi(34, 50, 50, 33, k).forEach(function (p) { delen.push(ov(p[0], p[1], 2.500, 1.700, '#cfb27c', Object.assign({ opacity: 0.8 }, draai(k(0, 180), p[0], p[1])))); });
      if (has(n, /muesli|granola|cornflakes/i)) strooi(30, 42, 42, 17, k).forEach(function (p, i) { delen.push(ov(p[0], p[1], 2.600, 1.800, ['#b5793a', '#d9a95b', '#7a4a24'][i % 3], draai(k(0, 180), p[0], p[1]))); });
      const fruit = zoek(GROENTE, n)[0];
      if (fruit) for (let i = 0; i < 7; i++) { const x = 46 + i * 5; const y = 70 - Math.abs(i - 1) * 2 - i * 4; delen.push(groep(fruit[1](x, y, i), { transform: 'translate(' + x * -0.35 + ' ' + y * -0.35 + ') scale(1.35) rotate(' + i * 12 + ' ' + x + ' ' + y + ')' })); }
      if (has(n, /kaneel/i)) strooi(16, 40, 40, 13, k).forEach(function (p) { delen.push(c(p[0], p[1], 0.900, '#8a4b24')); });
      if (has(n, /noten|amandel|pitten/i)) strooi(6, 40, 40, 12, k).forEach(function (p) { delen.push(ov(p[0], p[1], 3.200, 2.200, '#a8713c', draai(k(0, 180), p[0], p[1]))); });
      return delen;
    },
    worstbrood: function (n, k) { // een worst in een langwerpig broodje
      const delen = SERVIES.plank();
      [[34, -6], [63, 5]].forEach(function (p) {
        const y = p[0];
        delen.push(groep([rh(16, y - 9, 66, 21, 10, INKT, { opacity: 0.12 }), rh(16, y - 11, 66, 21, 10, '#d9a04e'), rh(19, y - 6, 60, 10, 5, '#f6e3b8'), rh(12, y - 5, 74, 9, 4.500, '#a8482c'), lijn('M18 ' + (y - 2.500) + 'h60', '#d98a6a', 1.500), lijn('M20 ' + y + 'q5-5 10 0t10 0 10 0 10 0 10 0 8-1', '#f0c02c', 2)].concat([27, 47, 67].map(function (x) { return groep(groenten(n, k, x, y + 5, 0.1, 1), { transform: 'translate(' + x * 0.35 + ' ' + (y + 5) * 0.35 + ') scale(.65)' }); })), draai(p[1], 50, y)));
      });
      return delen;
    },
    deegrol: function (n) { // gehakt in een goudbruin rolletje bladerdeeg, met een bakje saus
      const delen = SERVIES.plank();
      [[12, 28, -5], [20, 46, 3], [11, 64, -2]].forEach(function (p) {
        const x = p[0]; const y = p[1]; const B = 52;
        const strepen = [10, 19, 28, 37].map(function (i) { return 'M' + (x + i) + ' ' + (y + 1) + 'l6 12'; }).join('');
        delen.push(groep([rh(x + 1, y + 2, B + 3, 15, 7, INKT, { opacity: 0.13 }), ov(x + B + 1, y + 7, 4, 5.500, '#9a5a34'), ov(x + B + 1.500, y + 7, 2.400, 3.600, '#b9764a'), rh(x, y, B, 14, 6, '#d08f38'), rh(x + 1, y + 1, B - 2, 9, 4.500, '#e9b55c'), lijn(strepen, '#b9762a', 1.300), lijn('M' + (x + 6) + ' ' + (y + 3) + 'h34', '#f8dc9c', 1.500, { opacity: 0.8 })], draai(p[2], x + B / 2, y + 7)));
      });
      const saus = has(n, /ketchup|chilisaus/i) ? '#c8402a' : '#e0b030';
      return delen.concat([c(83, 31, 9.500, '#fffdf7', { stroke: '#cfd6cc', 'stroke-width': 1.200 }), c(83, 31, 6.800, saus), lijn('M79 29q4-4 8 0', '#fff', 1.200, { opacity: 0.55 })]);
    },
    brood: function (n, k) { // twee belegde sneetjes naast elkaar
      if (has(n, /worst/i)) return SOORT.worstbrood(n, k);
      if (has(n, /bladerdeeg/i) && has(n, /gehakt/i)) return SOORT.deegrol(n, k);
      const wit = has(n, /wit brood|stokbrood|ciabatta|turks/i);
      const delen = SERVIES.plank();
      [[9, 29, -4], [52, 31, 5]].forEach(function (p, i) {
        const x = p[0]; const y = p[1]; const beleg = snee(x, y, 1.15, wit ? '#f9ebcb' : '#dfb67c', wit ? '#d09a50' : '#8f5a2a');
        const mx = x + 18.500; const my = y + 21;
        if (has(n, /hummus|pindakaas|roomkaas|smeerkaas|hüttenk|pesto|avocado/i)) beleg.push(v(bult(mx, my, 13, k), has(n, /pindakaas/i) ? '#b5793a' : has(n, /pesto|avocado/i) ? '#a9c25a' : has(n, /hummus/i) ? '#e2c08a' : '#fffdf7'));
        if (has(n, /kaas$|cheddar|emment|brie/i)) beleg.push(v('M' + (mx - 13) + ' ' + (my - 9) + 'l26-2 1 20-25 2z', '#f4cb58'), ov(mx - 5, my - 2, 2.300, 1.700, '#dba636'), ov(mx + 6, my + 4, 2.600, 1.900, '#dba636'));
        if (has(n, /^ham$|kipfiletplakken|salami|rosbief|rauwe ham/i) && !has(n, /^eieren/i)) beleg.push(v(bult(mx, my + 1, 12, k), '#eda7a0'), lijn('M' + (mx - 8) + ' ' + my + 'q8-5 16 1', '#fbd6d0', 1.400));
        const g = groenten(n.filter(function (z) { return !/uien/i.test(z); }), k, mx, my + 1, 9, 4);
        if (has(n, /^eieren/i)) beleg.push.apply(beleg, n.roer ? roerei(mx, my, k, n) : g.slice(0, 2).concat(groep(spiegelei(mx, my)))); else beleg.push.apply(beleg, g);
        const warm = n.filter(function (z) { return !/^eieren|^ham$|plakken|salami|rosbief|rauwe ham/i.test(z); });
        if (n.bal) beleg.push(c(mx, my + 1, 11, '#5f3520'), c(mx - 0.800, my, 9.800, '#8f5632'), ov(mx - 3.500, my - 3.500, 3.600, 2.400, '#b57a50'), lijn('M' + (mx - 9) + ' ' + (my + 6) + 'q4-4 9 0t9-1', has(n, /ketchup|chilisaus/i) ? '#c8402a' : has(n, /mayonaise|knoflook/i) ? '#f8ecc0' : '#e0b030', 2.600)); else beleg.push.apply(beleg, eiwitten(warm, k, mx, my, 8, 0.6));
        delen.push(groep(beleg, draai(p[2], mx, my)));
      });
      return delen;
    },
    tosti: function (n, k) {
      const delen = SERVIES.plank();
      [[10, 28, -6], [52, 32, 8]].forEach(function (p) {
        const x = p[0]; const y = p[1];
        delen.push(groep([v('M' + (x - 1) + ' ' + (y + 6) + 'L' + (x + 37) + ' ' + (y + 40) + 'l1 5L' + (x - 2) + ' ' + (y + 44) + 'z', '#f4cb58'), v('M' + x + ' ' + y + 'L' + (x + 38) + ' ' + (y + 38) + 'H' + (x + 3) + 'q-3 0-3-3z', '#d99a45', { stroke: '#a8682c', 'stroke-width': 2, 'stroke-linejoin': 'round' }), lijn('M' + (x + 6) + ' ' + (y + 14) + 'v18M' + (x + 14) + ' ' + (y + 20) + 'v14M' + (x + 22) + ' ' + (y + 28) + 'v7', '#8f5320', 2.400)], draai(p[2], x + 18, y + 20)));
      });
      return delen.concat(groenten(n, k, 66, 28, 8, 3));
    },
    wrap: function (n, k) {
      const delen = SERVIES.plank();
      [[12, 26, -5], [14, 53, 4]].forEach(function (p, i) {
        const x = p[0]; const y = p[1];
        const vul = groenten(n, k, x + 61, y + 10, 5.500, 4);
        delen.push(groep([rh(x, y + 2, 66, 20, 10, INKT, { opacity: 0.12 }), rh(x, y, 62, 20, 10, '#f0d8a6'), lijn('M' + (x + 8) + ' ' + (y + 5) + 'q24 5 46-1M' + (x + 16) + ' ' + (y + 15) + 'q18-4 34 0', '#d3a964', 1.200), c(x + 20, y + 9, 1.700, '#c99a50'), c(x + 38, y + 11, 2, '#c99a50'), ov(x + 61, y + 10, 8.500, 10, '#e2bd7e'), ov(x + 61, y + 10, 7, 8.500, has(n, /hummus/i) ? '#e9cd98' : '#fbf3de')].concat(vul, eiwitten(n, k, x + 61, y + 10, 4, 0.5)), draai(p[2], 50, y + 10)));
      });
      return delen;
    },
    taco: function (n, k) {
      const delen = SERVIES.plank();
      const klein = [];
      [[20, 34], [46, 52], [72, 34]].forEach(function (p, i) { const x = p[0]; const y = p[1]; klein.push(groep([c(x, y, 19, '#dfae5a')].concat(groenten(n, k, x, y + 2, 12, 6), eiwitten(n, k, x, y, 10, 0.5), kazen(n, k, x, y, 9), [v('M' + (x - 19) + ' ' + (y + 2) + 'a19 19 0 0 0 38 0q-19 9-38 0z', '#f2cd80'), c(x - 7, y + 11, 1.400, '#cf9a45'), c(x + 6, y + 12, 1.600, '#cf9a45')]), draai([-14, 6, 16][i], x, y))); });
      return delen.concat(groep(klein, { transform: 'translate(7.5 6.5) scale(.87)' }));
    },
    burger: function (n, k) {
      const friet = has(n, /aardappel|friet|partjes/i);
      const delen = SERVIES.plank().concat(groep([c(33, 50, 24, INKT, { opacity: 0.14 }), v(bult(33, 49, 24, k), '#6fa345'), c(33, 49, 21.500, '#7d4a2c'), v('M14 44l19-15 20 19-20 20z', '#f4c04a'), c(33, 47, 19.500, '#d9953f'), c(30, 43, 14, '#eab565', { opacity: 0.6 })].concat(strooi(14, 32, 45, 14, k).map(function (p) { return ov(p[0], p[1], 1.700, 1, '#fff1cf', draai(k(0, 180), p[0], p[1])); }))));
      if (friet) strooi(13, 74, 50, 15, k).forEach(function (p) { delen.push(v('M' + (p[0] - 8) + ' ' + (p[1] - 2) + 'q8-4 16 0-3 6-8 6t-8-6z', '#e0a33a', Object.assign({ stroke: '#b5762a', 'stroke-width': 0.8 }, draai(k(0, 360), p[0], p[1])))); });
      return delen.concat(groenten(n.filter(function (x) { return /komkommer|tomaten|augurk/i.test(x); }), k, 73, 73, 7, 3));
    },
    sate: function (n, k) {
      const delen = SERVIES.bord().concat(has(n, /rijst/i) ? rijst(33, 40, 17, k) : has(n, /noedels|^mie$|spaghetti/i) ? slierten(33, 42, 20, k, '#e0b05c', '#a8713c') : frieten(33, 40, 14, k, 16));
      [0, 1, 2].forEach(function (i) { const y = 47 + i * 9; const d = []; for (let j = 0; j < 4; j++) d.push(rh(39 + j * 9.500, y - 4, 9, 8, 3, '#b5702f'), lijn('M' + (41 + j * 9.500) + ' ' + (y - 1.500) + 'h4', '#dba35c', 1.200)); delen.push(groep([lijn('M28 ' + y + 'h58', '#e0c089', 1.800)].concat(d), draai(-12, 50, 52))); });
      delen.push(v('M44 50q10-8 18-2t16-5q5 9-6 13t-14 5-14-2-0-9z', '#9a6230'), lijn('M49 51q8-4 13 0t12-3', '#c48a50', 1.600));
      return delen.concat(groenten(n.filter(function (x) { return !/uien/i.test(x); }), k, 30, 66, 8, 5));
    },
    aardappel: function (n, k) { // aardappelen, groente en iets hartigs, elk op een eigen plek
      const delen = SERVIES.bord();
      strooi(6, 34, 41, 13, k).forEach(function (p) { delen.push(ov(p[0], p[1] + 0.800, 7.600, 6, '#d3ab55'), ov(p[0], p[1], 7.200, 5.600, '#f4dc97', draai(k(-30, 30), p[0], p[1])), ov(p[0] - 2, p[1] - 1.800, 2.500, 1.500, '#fff5d6', { opacity: 0.9 })); });
      delen.push.apply(delen, groenten(n.filter(function (x) { return !/uien/i.test(x); }), k, 64, 36, 13, 9));
      if (has(n, /gehakt/i)) delen.push(ov(51, 68, 19, 9, '#7d4a24', { opacity: 0.55 }), c(50, 66, 12, '#5f3520'), c(49, 64.500, 10.500, '#8a5230'), ov(45, 60, 3.500, 2.200, '#b5744c', { opacity: 0.7 })); else delen.push.apply(delen, eiwitten(n, k, 52, 67, 11, 0.8));
      return delen;
    },
    stamppot: function (n, k) {
      const groen = has(n, /boerenkool|andijvie|spinazie|spruit/i);
      const kleur = groen ? '#a9bf6a' : has(n, /wortels|hutspot/i) ? '#eeb468' : '#ecd9a0';
      const delen = SERVIES.bord().concat([v(bult(50, 50, 31, k), kleur), v(bult(45, 45, 20, k), '#fff', { opacity: 0.16 })]);
      strooi(30, 50, 50, 28, k).forEach(function (p, i) { delen.push(ov(p[0], p[1], 2.600, 1.500, groen ? (i % 3 ? '#4f7d3a' : '#dfe3a8') : i % 3 ? '#e0873a' : '#fbe9c0', draai(k(0, 180), p[0], p[1]))); });
      if (has(n, /rookworst|worst/i)) delen.push(lijn('M29 62q20 15 42-3', '#6b2a1a', 13), lijn('M29 61q20 15 42-3', '#a8432c', 10.500), lijn('M32 59q18 11 36-3', '#d98a6a', 1.800)); else delen.push.apply(delen, eiwitten(n, k, 50, 54, 13).concat(groenten(n.filter(function (x) { return /bonen|erwt/i.test(x); }), k, 50, 50, 20, 7)));
      return delen;
    },
    ovenschotel: function (n, k) {
      const rood = zoek(SAUS, n).some(function (s) { return s[1] === '#cf4a2a'; });
      const delen = SERVIES.schaal().concat([rh(15, 22, 70, 54, 8, rood ? '#c8502c' : '#e6b04e')]);
      if (has(n, /aardappel|krieltjes/i)) [[24, 32], [41, 30], [58, 33], [75, 31], [30, 49], [48, 48], [66, 50], [23, 66], [42, 66], [60, 67], [77, 65]].forEach(function (p) { delen.push(ov(p[0], p[1], 8.500, 7, '#c98f35'), ov(p[0], p[1] - 0.800, 7.600, 6, '#f2cf78')); });
      if (has(n, /penne|macaroni|fusilli|rigatoni/i)) delen.push.apply(delen, buisjes(50, 49, 27, k, 22));
      delen.push.apply(delen, groenten(n.filter(function (x) { return !/uien/i.test(x); }), k, 50, 49, 27, 12));
      delen.push.apply(delen, eiwitten(n, k, 50, 49, 20, 0.7));
      if (has(n, /geraspte|kaas$|cheddar|lasagne/i) && !has(n, /^feta/i)) [[28, 35, 11], [60, 38, 13], [42, 60, 12], [73, 62, 10]].forEach(function (p) { delen.push(v(bult(p[0], p[1], p[2], k), '#f6cf66', { opacity: 0.85 }), v(bult(p[0] + 2, p[1] + 1, p[2] * 0.35, k), '#c9812f', { opacity: 0.7 })); });
      return delen.concat(kazen(n, k, 50, 49, 24), blaadjes(k, 50, 48, 3, 16));
    },
    couscous: function (n, k) { return SERVIES.bord().concat(couscous(44, 46, 26, k), groenten(n, k, 62, 62, 14, 9), eiwitten(n, k, 46, 44, 15), has(n, /yoghurt/i) ? [v(bult(70, 38, 8, k), '#fffdf7', { stroke: '#dfe2d4', 'stroke-width': 1 }), c(70, 38, 2.400, '#6f9a57')] : []); },
    risotto: function (n, k) { return SERVIES.bord().concat(rijst(50, 50, 31, k, '#f2dfae'), groenten(n, k, 50, 50, 24, 10), eiwitten(n, k, 50, 50, 16), kazen(n, k, 50, 48, 18), blaadjes(k, 50, 48, 2, 5)); },
    stoof: function (n, k) { return SERVIES.kom().concat([c(50, 50, 36, '#8a4a24'), v(bult(42, 42, 17, k), '#fff', { opacity: 0.1 })], groenten(n, k, 50, 50, 28, 11), eiwitten(n, k, 50, 52, 20), blaadjes(k, 50, 48, 2, 6)); },
    roerbak: function (n, k) { return SERVIES.kom().concat([c(50, 50, 36, '#a86f33')], has(n, /rijst/i) ? rijst(36, 40, 18, k) : has(n, /noedels|mie/i) ? slierten(50, 52, 30, k, '#dba552', '#a8713c') : [], groenten(n, k, 54, 54, 25, 15), eiwitten(n, k, 56, 54, 19, 0.8), strooi(8, 54, 52, 22, k).map(function (p) { return ov(p[0], p[1], 1.300, 0.800, '#fff6dc'); })); },
    pizza: function (n, k) { return [rh(4, 6, 92, 88, 10, '#d8b27a'), c(50, 50, 42, '#c98a42'), c(50, 50, 39, '#eabf72'), v(bult(50, 50, 34, k), '#cf4a2a')].concat(strooi(10, 50, 50, 28, k).map(function (p) { return v(bult(p[0], p[1], 7, k), '#fbe7ae', { opacity: 0.92 }); }), groenten(n, k, 50, 50, 26, 9), eiwitten(n, k, 50, 50, 24, 1), blaadjes(k, 50, 50, 4, 20), [lijn('M50 8v84M13 29l74 42M13 71l74-42', '#a8682c', 1, { opacity: 0.55 })]); },
    friet: function (n, k) {
      const delen = SERVIES.bord();
      return delen.concat(frieten(36, 45, 18, k, 22), groenten(n.filter(function (x) { return !/uien/i.test(x); }), k, 66, 37, 12, 8), eiwitten(n, k, 62, 64, 11, 0.7), has(n, /mayonaise|knoflooksaus/i) ? [c(38, 71, 6, '#f8ecc0')] : []);
    },
    pannenkoek: function (n, k) { return SERVIES.bord().concat([v(bult(52, 54, 29, k), '#c98f3c'), v(bult(50, 51, 29, k), '#e3ae55'), v(bult(48, 48, 27, k), '#eebf6a')], strooi(9, 48, 48, 23, k).map(function (p) { return ov(p[0], p[1], 3, 2.200, '#b9772e', { opacity: 0.55 }); }), groenten(n, k, 50, 46, 14, 6), eiwitten(zonderEi(n), k, 50, 48, 16, 0.8), has(n, /suiker|stroop|honing/i) ? [lijn('M32 40q12 12 20 2t16 8', '#7a4518', 2.600, { opacity: 0.8 })] : []); },
    ei: function (n, k) { // een plat ei uit de pan: tortilla, omelet, shakshuka
      if (has(n, /tomatenblokjes|passata|gepelde/i)) return SERVIES.pan().concat([c(47, 50, 37, '#c8452a')], groenten(n.filter(function (x) { return !/tomatenblokjes|uien/i.test(x); }), k, 47, 50, 30, 9), [[34, 38], [60, 42], [45, 65]].map(function (p) { return groep(spiegelei(p[0], p[1])); }), blaadjes(k, 50, 52, 3, 12));
      const delen = SERVIES.pan().concat([c(47, 50, 37, '#d99a35'), c(47, 50, 35, '#f4cb58')]);
      strooi(14, 47, 50, 28, k).forEach(function (p, i) { if (has(n, /aardappel/i) && i % 2) delen.push(ov(p[0], p[1], 7, 5.500, '#f9e6ab', draai(k(0, 180), p[0], p[1]))); else delen.push(ov(p[0], p[1], 3.500, 2.200, '#d9962f', { opacity: 0.5 })); });
      return delen.concat(groenten(n.filter(function (x) { return !/uien/i.test(x); }), k, 47, 50, 26, 8), eiwitten(n.filter(function (x) { return !/eieren/i.test(x); }), k, 47, 50, 18, 0.7), kazen(n, k, 47, 50, 22));
    },
    quiche: function (n, k) { return [c(50, 52, 44, INKT, { opacity: 0.12 })].concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(function (i) { const a = i * Math.PI / 8; return c(50 + Math.cos(a) * 37, 50 + Math.sin(a) * 37, 8, i % 2 ? '#d9a04e' : '#c98a3c'); }), [c(50, 50, 36, '#f0c658')], groenten(n, k, 50, 50, 29, 11), eiwitten(zonderEi(n), k, 50, 50, 22, 0.8), kazen(n, k, 50, 50, 26)); },
    kom: function (n, k) { return SERVIES.kom().concat(rijst(38, 42, 22, k), groenten(n, k, 62, 56, 20, 12), eiwitten(n, k, 58, 60, 12, 0.8), blaadjes(k, 50, 44, 2, 8)); }
  };
  function frieten(x, y, r, k, n) { return strooi(n, x, y, r, k).map(function (p) { return rh(p[0] - 9, p[1] - 1.800, 18, 3.600, 1, '#eeb94a', Object.assign({ stroke: '#c48a2c', 'stroke-width': 0.7 }, draai(k(-70, 70), p[0], p[1]))); }); }
  function roerei(x, y, k, n) {
    const uit = strooi(9, x, y, 10, k).map(function (p, i) { return v(bult(p[0], p[1], 4.800, k), i % 2 ? '#f9dc74' : '#efc043'); });
    return uit.concat(has(n, /^ham$|spek/i) ? strooi(5, x, y, 9, k).map(function (p) { return rh(p[0] - 3, p[1] - 1.300, 6, 2.600, 1, '#eb9a92', draai(k(0, 180), p[0], p[1])); }) : [], strooi(4, x, y, 9, k).map(function (p) { return c(p[0], p[1], 1, '#4f8f3f'); }));
  }

  function hoe(r, namen) { // wat zie je als je dit op tafel zet?
    if (r.tekening && SOORT[r.tekening]) return r.tekening; // zelf gekozen bij een eigen recept
    const g = [].concat(r.gerecht || [], r.ookGerecht || []);
    const is = function (x) { return g.indexOf(x) !== -1; };
    const volgorde = ['pizza', 'quiche', 'soep', 'tosti', 'burger', 'taco', 'sate', 'stamppot', 'nasi', 'risotto', 'friet', 'pannenkoek'];
    for (let i = 0; i < volgorde.length; i++) if (is(volgorde[i])) return volgorde[i];
    if (is('ovenschotel') || is('lasagne')) return 'ovenschotel';
    if (is('salade')) return 'salade';
    if (is('pap')) return 'pap';
    if (is('brood')) return 'brood';
    if (is('ei')) return 'ei';
    if (is('wrap') || is('shoarma') && !is('couscous')) return has(namen, /wraps|pita|naan|rotivel/i) ? 'wrap' : 'rijst';
    if (is('curry')) return 'curry';
    if (is('roerbak') || is('noedels')) return has(namen, /noedels|^mie$/i) ? 'pasta' : 'roerbak';
    return [is('stoof') && 'stoof', is('couscous') && 'couscous', is('pasta') && 'pasta', is('rijst') && 'rijst', is('kom') && 'kom', is('aardappel') && 'aardappel'].find(Boolean) || null;
  }

  function naam(x) { const id = Array.isArray(x) ? x[0] : x.ingredientId; const i = FE.gegevens.ingredienten.PER_ID.get(id); return i ? i.naam : id; }

  /** r: recept (ruw of uitgewerkt). Geeft null als we niet weten hoe het eruitziet. */
  function teken(r) {
    if (!r || !r.ingredienten) return null;
    const namen = r.ingredienten.map(naam).filter(function (n) { return !/olie$|azijn$/i.test(n); });
    const s = hoe(r, namen);
    if (!s || !SOORT[s]) return null;
    namen.roer = /roer/i.test(r.familie || r.naam || '');
    namen.bal = /gehaktbal/i.test(r.naam || '');
    const svg = vorm('svg', { viewBox: '0 0 100 100', class: 'plaatje', 'aria-hidden': 'true', focusable: 'false', 'data-tekening': s });
    svg.append.apply(svg, SOORT[s](namen, dobbel(r.id || r.naam || '')));
    return svg;
  }

  FE.schermen.tekengerecht = { teken, hoe, SOORTEN: Object.keys(SOORT) };
})(FE);
