/*
  De boodschappen: elk product zelf getekend, zonder merken. Kent geen voorraad, alleen vormen.

  teken(ingredient, o) → { w, h, svg }
    o.aantal    hoeveel er ligt, in de eenheid van het ingrediënt. Losse dingen (eieren, tomaten) tekenen we per stuk
    o.inhoud    hoeveel er in één pak past, als we dat weten. Dan zie je hoe vol het pak nog is
  bakje(kleuren, porties) → een bakje met restjes
  w en h zijn in honderdsten van de hoogte tussen twee planken. Zo blijft een melkpak groter dan een eierdoos.
*/
(function (FE) {
  'use strict';

  const { vorm } = FE.schermen.plaatjes;
  const DONKER = '#153f32';

  // ---------- Klein gereedschap ----------

  function v(d, vul, x) { return vorm('path', Object.assign({ d: d, fill: vul }, x)); }
  function rh(x, y, w, h, r, vul, e) { return vorm('rect', Object.assign({ x: x, y: y, width: w, height: h, rx: r, fill: vul }, e)); }
  function c(x, y, r, vul, e) { return vorm('circle', Object.assign({ cx: x, cy: y, r: r, fill: vul }, e)); }
  function ov(x, y, a, b, vul, e) { return vorm('ellipse', Object.assign({ cx: x, cy: y, rx: a, ry: b, fill: vul }, e)); }
  function lijn(d, kleur, dik, e) { return vorm('path', Object.assign({ d: d, fill: 'none', stroke: kleur, 'stroke-width': dik, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, e)); }
  function groep(delen, e) { const g = vorm('g', e || {}); g.append.apply(g, delen); return g; }
  const glans = function (d) { return lijn(d, '#fff', 2, { opacity: 0.55 }); };
  const schaduw = function (d) { return v(d, DONKER, { opacity: 0.12 }); };
  function tussen(n, a, b) { return Math.max(a, Math.min(b, n)); }

  /** Hoe vol: het lege deel van een dichte verpakking wordt lichter, met een streepje op de hoogte van de inhoud. */
  function peil(x, y, w, h, vol) {
    if (vol == null || vol >= 0.97) return [];
    const top = h * (1 - tussen(vol, 0.04, 1));
    return [rh(x, y, w, top, 1, '#f7f4eb', { opacity: 0.55 }), lijn('M' + x + ' ' + (y + top) + 'h' + w, DONKER, 1.4, { opacity: 0.6 })];
  }

  // ---------- Verpakkingen ----------
  // Elke tekening krijgt { kleur, kleur2, vol, n, rest } en geeft [breedte, hoogte, delen].

  const VORMEN = {
    /** Melkpak met een vouwrand bovenaan. */
    pak: function (o) {
      return [36, 88, [v('M2 24h25v62a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z', '#fdfbf4'), v('M27 24l7-3v62q0 2-2 2.500l-7 2.500q2 0 2-2z', '#d9dccf'), v('M2 24L7 11h17l3 13z', '#f1efe4'), v('M27 24l-3-13 4-1 6 11z', '#c9cdbf'),
        rh(6, 4, 21, 8, 1.5, '#fdfbf4'), lijn('M6 8.500h21', '#c9cdbf', 1), v('M2 52q7-8 13-2t12-3v30H2z', o.kleur), v('M27 47l7-3v29l-7 4z', o.kleur, { opacity: 0.8 }), v('M14 33q-5 7 0 10 5-3 0-10z', o.kleur)]
        .concat(peil(2, 24, 25, 62, o.vol)).concat([glans('M5 29v50')])];
    },
    pakje: function (o) {
      return [28, 50, [v('M2 14h19v34a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z', '#fdfbf4'), v('M21 14l5-3v34q0 2-2 2.500l-5 2q2 0 2-2z', '#d9dccf'), v('M2 14l4-8h12l3 8z', '#f1efe4'), rh(5, 2, 14, 5, 1, '#fdfbf4'), v('M21 14l-3-8 3-1 5 6z', '#c9cdbf'),
        v('M2 29h19v14H2z', o.kleur), v('M21 29l5-2v13l-5 3z', o.kleur, { opacity: 0.8 }), c(11.5, 22, 3.2, o.kleur)].concat(peil(2, 14, 19, 34, o.vol)).concat([glans('M4.500 18v26')])];
    },
    /** Yoghurt: een beker met een foliedeksel waar een lipje aan zit. */
    beker: function (o) {
      return [40, 54, [v('M4 11h32l-3 39q-.3 4-4 4H11q-3.700 0-4-4z', '#fffdf7'), v('M36 11l-3 39q-.3 4-4 4h-4q3.700 0 4-4l2-39z', '#dfe2d8'), v('M5.200 25h29.700l-1.400 18H6.600z', o.kleur), ov(20, 34, 7, 5.500, '#fffdf7'), v('M16 35q4-6 8-1-3 4-8 1z', o.kleur2 || o.kleur, { opacity: 0.55 })]
        .concat(peil(5, 12, 29, 41, o.vol)).concat([v('M2 8q18-5 36 0l-1 4q-17 3-34 0z', '#cfd6d8'), v('M2 8q18-5 36 0-18 4-36 0z', '#eef2f3'), v('M35 8l4 5q-2 2-5-1z', '#b9c2c5'), lijn('M9 7.500q5 1 7 0M21 8q5 1 9-1', '#b9c2c5', 0.9), glans('M8.500 16l2 32')])];
    },
    /** Laag bakje met een deksel, zoals hummus of smeerkaas. */
    kuipje: function (o) {
      return [42, 28, [v('M4 9h34l-3 15q-.5 4-4 4H11q-3.500 0-4-4z', o.kleur), v('M38 9l-3 15q-.5 4-4 4h-5q3.500 0 4-4l2-15z', DONKER, { opacity: 0.12 })].concat(peil(5, 10, 32, 17, o.vol)).concat([rh(2, 4, 38, 6, 3, '#fdfbf4'), rh(2, 7, 38, 3, 1.5, '#d9dccf'), rh(12, 14, 18, 8, 2, '#fdfbf4', { opacity: 0.85 }), glans('M9 13l1.500 10')])];
    },
    /** Glazen pot: je ziet hoeveel erin zit. */
    pot: function (o) {
      const h = 32 * (o.vol == null ? 0.94 : tussen(o.vol, 0.06, 0.94));
      return [32, 48, [v('M4 15q0-4 4-5h16q4 1 4 5v28q0 5-5 5H9q-5 0-5-5z', '#e6eee6'), v('M6 ' + (46 - h) + 'h20v' + (h - 4) + 'q0 4-4 4H10q-4 0-4-4z', o.kleur), ov(16, 46 - h, 10, 1.6, o.kleur2 || o.kleur), rh(4, 23, 24, 15, 1, '#fdfbf4', { opacity: 0.92 }), c(16, 30.5, 4.4, o.kleur),
        lijn('M12 30q4-4 8 0', '#fdfbf4', 1.2, { opacity: 0.7 }), rh(5, 2, 22, 9, 2.5, o.dop || '#b98a45'), rh(5, 7, 22, 4, 1.5, DONKER, { opacity: 0.18 }), glans('M7.500 16v4M7.500 41v2')]];
    },
    /** Glazen fles met een etiket. */
    fles: function (o) {
      const h = 52 * (o.vol == null ? 0.92 : tussen(o.vol, 0.05, 1));
      return [26, 90, [v('M9 8h8v18q0 5 4 9t4 10v40q0 5-5 5H6q-5 0-5-5V45q0-6 4-10t4-9z', o.glas || '#d6e3d4'), v('M3 ' + (88 - h) + 'h20v' + (h - 4) + 'q0 4-4 4H7q-4 0-4-4z', o.kleur), rh(1, 50, 24, 22, 1, '#fdfbf4'), v('M1 64q6-7 12-2t12-3v13H1z', o.kleur2 || o.kleur, { opacity: 0.75 }), rh(8, 1, 10, 9, 2, o.dop || '#c4472d'), rh(8, 6, 10, 4, 1, DONKER, { opacity: 0.2 }), glans('M5 48v34')]];
    },
    /** Knijpfles op zijn dop, zoals ketchup. */
    knijpfles: function (o) {
      return [28, 72, [v('M5 6q0-4 4-4h10q4 0 4 4l3 50q0 4-4 4H6q-4 0-4-4z', o.kleur), v('M23 6l3 50q0 4-4 4h-5q4 0 4-4L18 2h1q4 0 4 4z', DONKER, { opacity: 0.16 }), rh(6, 20, 16, 24, 4, '#fdfbf4'), c(14, 32, 5, o.kleur)].concat(peil(4, 3, 20, 56, o.vol)).concat([rh(8, 60, 12, 12, 2, o.dop || '#fdfbf4'), rh(8, 60, 12, 3, 1, DONKER, { opacity: 0.18 }), glans('M7.500 10l-1.500 42')])];
    },
    /** Conservenblik. */
    blik: function (o) {
      return [32, 42, [v('M2 6v31q0 5 14 5t14-5V6z', '#b9c2c0'), v('M2 11v22q0 4 14 4t14-4V11q-14 5-28 0z', o.kleur), ov(16, 25, 7.500, 6, '#fdfbf4'), c(13.5, 25, 2.4, o.kleur2 || o.kleur), c(18, 23.5, 2.4, o.kleur2 || o.kleur), c(17.5, 27.5, 2.2, o.kleur2 || o.kleur), v('M24 8v32q6-1 6-4V7z', DONKER, { opacity: 0.14 }), ov(16, 6, 14, 4, '#e3e8e6'), ov(16, 6, 11, 2.8, '#cbd3d0'), glans('M5.500 13v20')]];
    },
    /** Kartonnen doos, een beetje van opzij. */
    doos: function (o) {
      return [44, 68, [rh(2, 6, 31, 62, 1.5, o.kleur), v('M33 7l9-4v58l-9 7z', o.kleur), v('M33 7l9-4v58l-9 7z', DONKER, { opacity: 0.22 }), v('M2 7l9-5h31l-9 5z', o.kleur), v('M2 7l9-5h31l-9 5z', '#fff', { opacity: 0.3 }), rh(6, 13, 23, 11, 1.5, '#fdfbf4'), lijn('M9 17h17M9 20.500h11', o.kleur, 1.6), c(17.5, 43, 11, '#fdfbf4'), v('M9 44q8.500 9 17 0z', o.kleur2 || o.kleur), c(14, 41, 2.3, o.kleur2 || o.kleur), c(20, 40, 2.6, o.kleur2 || o.kleur)].concat(peil(2, 7, 31, 61, o.vol)).concat([glans('M4.500 12v50')])];
    },
    /** Doorzichtige zak met een dichte bovenkant. o.korrel tekent wat erin zit. */
    zak: function (o) {
      const h = 46 * (o.vol == null ? 0.9 : tussen(o.vol, 0.12, 0.95));
      const top = 62 - h;
      const delen = [v('M6 8h28l3 50q0 5-5 5H8q-5 0-5-5z', '#eef2ea'), v('M4.500 ' + top + 'q15-4 31 0l1 ' + (h - 6) + 'q0 5-5 5H8.500q-5 0-5-5z', o.kleur)];
      if (o.korrel) for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { const py = 58 - y * 9 - (x % 2) * 4; if (py > top + 3) delen.push(o.korrel(10 + x * 7, py, x * 47 + y * 31, o)); }
      return [40, 64, delen.concat([rh(9, 33, 22, 16, 2, '#fdfbf4'), v('M12 42q8-9 16 0z', o.kleur2 || o.kleur), rh(5, 3, 30, 7, 1, '#dfe5dc'), lijn('M8 3v7M12 3v7M16 3v7M20 3v7M24 3v7M28 3v7M32 3v7', '#b9c4b8', 0.9), glans('M8.500 14l-1.500 40')])];
    },
    /** Papieren pak met een omgevouwen bovenkant: bloem, suiker. */
    papier: function (o) {
      return [38, 54, [v('M3 10h26v40q0 3-3 3H6q-3 0-3-3z', '#f6efdd'), v('M29 10l7-3v39l-7 7z', '#dccfae'), v('M3 10l6-6h26l-6 6z', '#fbf7ea'), rh(3, 9, 26, 6, 1, '#eadfc4'), v('M3 24h26v17H3z', o.kleur), v('M29 24l7-3v17l-7 3z', o.kleur, { opacity: 0.75 }), ov(16, 32.5, 8, 5.500, '#fdfbf4')].concat(peil(3, 10, 26, 43, o.vol)).concat([glans('M6 18v30')])];
    },
    /** Kruidenpotje. */
    kruid: function (o) {
      const h = 21 * (o.vol == null ? 0.8 : tussen(o.vol, 0.1, 0.95));
      return [20, 40, [rh(2, 12, 16, 28, 3, '#e6eee6'), v('M3.500 ' + (38.500 - h) + 'h13v' + (h - 2) + 'q0 2-2 2h-9q-2 0-2-2z', o.kleur), rh(2, 21, 16, 9, 0, '#fdfbf4', { opacity: 0.9 }), lijn('M5 25.500h10', DONKER, 1.2, { opacity: 0.5 }), rh(1, 3, 18, 10, 2, o.dop || '#2f5346'), lijn('M5 5v6M10 5v6M15 5v6', '#fff', 0.8, { opacity: 0.35 }), glans('M4.500 15v4')]];
    },
    /** Vlees of vis in een schaaltje met folie. o.stuk tekent wat erin ligt. */
    schaaltje: function (o) {
      return [52, 26, [v('M2 12h48l-4 11q-1 3-4 3H10q-3 0-4-3z', '#33463d'), v('M2 12l6-9h36l6 9z', '#41574d'), groep(o.stuk(o)), v('M2 12l6-9h36l6 9z', '#fff', { opacity: 0.18 }), lijn('M12 5l-4 6M17 5l-2.500 4', '#fff', 1.6, { opacity: 0.7 }), rh(17, 15, 18, 8, 1.5, '#fdfbf4'), lijn('M20 18h12M20 20.500h7', DONKER, 1.1, { opacity: 0.55 })]];
    },
    /** Pakje plakjes: ham, kaas, salami. */
    plakjes: function (o) {
      return [44, 36, [rh(2, 2, 40, 34, 4, '#e6eee6'), v('M6 15q15-7 32 0v14q0 4-4 4H10q-4 0-4-4z', o.kleur), lijn('M7 20q15-7 30 0M7 25q15-7 30 0M7 30q15-6 30 0', DONKER, 1, { opacity: 0.22 }), rh(2, 2, 40, 9, 3, o.kleur2 || o.kleur), rh(10, 4, 24, 5, 1.5, '#fdfbf4', { opacity: 0.9 }), glans('M5.500 14v16')]];
    },
    /** Een punt kaas met gaten. */
    kaas: function (o) {
      const b = 48 * (o.vol == null ? 1 : tussen(o.vol, 0.35, 1));
      const x = 50 - b;
      return [52, 32, [v('M' + x + ' 18L50 4v13z', '#f9dc87'), v('M' + x + ' 18l' + b + '-1v13q0 2-2 2H' + (x + 2) + 'q-2 0-2-2z', o.kleur), v('M50 4v26q0 2-2 2h2q2 0 2-2V6q0-2-2-2z', '#b5642b'), ov(x + b * 0.3, 25, 3, 2.400, DONKER, { opacity: 0.16 }), ov(x + b * 0.62, 22.500, 4, 2.900, DONKER, { opacity: 0.16 }), ov(x + b * 0.8, 28, 2.200, 1.700, DONKER, { opacity: 0.16 }), glans('M' + (x + 4) + ' 20.500h' + (b * 0.25))]];
    },
    /** Een blok in een wikkel: feta, boter, mozzarella. */
    blok: function (o) {
      return [42, 24, [v('M2 9l6-7h32l-6 7z', '#fffdf7'), rh(2, 9, 32, 15, 2, o.kleur2 || '#f3efe2'), v('M34 9l6-7v14l-6 8z', '#cdd3c6'), v('M9 9h18v15H9z', o.kleur), v('M9 9l6-7h18l-6 7z', o.kleur, { opacity: 0.75 }), rh(12, 13, 12, 6, 1.5, '#fdfbf4')].concat(peil(2, 9, 32, 14, o.vol)).concat([glans('M4.500 12v8')])];
    },
    /** Papieren eierdoos met zichtbare eieren. */
    eieren: function (o) {
      const breed = o.n > 6 ? 5 : 3;
      const w = breed === 5 ? 62 : 46;
      const stap = (w - 10) / breed;
      const ei = function (i, rij) { const x = 5 + stap * (i + 0.5) + (rij ? 0 : 2); const y = rij ? 19 : 14.5; const tint = ['#f0cfae', '#f7e6cf', '#e9bd95'][(i + rij) % 3]; return groep([ov(x, y, 4.900, 6.200, tint), ov(x - 1.500, y - 2.400, 1.300, 1.900, '#fff', { opacity: 0.5 })]); };
      const delen = [v('M5 16L7 3q.5-2 3-2h' + (w - 20) + 'q2.500 0 3 2l2 13z', '#a5927a'), v('M8 15L9.500 5h' + (w - 19) + 'l1.500 10z', '#8d7b64')];
      const n = Math.min(o.n, breed * 2);
      const voor = Math.min(n, breed); // eerst de voorste rij: dan tel je ze in één blik
      for (let i = 0; i < n - voor; i++) delen.push(ei(i, 0));
      for (let i = 0; i < voor; i++) delen.push(ei(i, 1));
      let rand = 'M3 20';
      for (let i = 0; i < breed; i++) rand += 'q' + (w - 6) / breed / 2 + ' 7 ' + (w - 6) / breed + ' 0';
      return [w, 36, delen.concat([v(rand + 'l-1.500 13q-.4 3-3.500 3H8q-3 0-3.500-3z', '#bba88d'), v(rand + 'l-.5 4H3.500z', '#cbb99f'), lijn('M' + w * 0.36 + ' 26v8M' + w * 0.66 + ' 26v8', '#9c8970', 1.2)])];
    },
    /** Bakje met restjes: doorzichtig, met een deksel. */
    bakje: function (o) {
      const k = o.stukjes || [];
      return [46, 30, [v('M3 9h40l-3 17q-.6 4-4 4H10q-3.400 0-4-4z', '#e3ece4'), v('M5.300 15q18-4 35.400 0l-2 10.500q-.6 3-4 3H11q-3.400 0-4-3z', o.kleur)].concat([[11, 19], [19, 23], [27, 18.5], [34, 22], [15, 25.5], [30, 25.5], [22, 17.5]].map(function (p, i) { return rh(p[0] - 2.500, p[1] - 2, 5.500, 4, 1.8, k[i % (k.length || 1)] || '#fdfbf4', { transform: 'rotate(' + i * 37 + ' ' + p[0] + ' ' + p[1] + ')' }); }))
        .concat([rh(1, 4, 44, 6.500, 3, '#91ad99'), rh(1, 7.500, 44, 3, 1.5, '#5f7d5c'), glans('M7.500 13l1.800 12')])];
    },

    // ---------- Groente en fruit ----------

    rond: function (o) { // tomaat, appel, ui, sinaasappel: per stuk, in een stapeltje
      const n = tussen(o.n, 1, 6);
      const r = o.r || 9;
      const plek = { 1: [[0, 0]], 2: [[-1, 0], [1, 0]], 3: [[-1, 0], [1, 0], [0, 1]], 4: [[-1.9, 0], [0, 0], [1.9, 0], [-0.9, 1]], 5: [[-1.9, 0], [0, 0], [1.9, 0], [-0.95, 1], [0.95, 1]], 6: [[-1.9, 0], [0, 0], [1.9, 0], [-0.95, 1], [0.95, 1], [0, 2]] }[n];
      const w = (n === 1 ? 2 : n < 4 ? 4 : 5.8) * r + 4;
      const h = (n < 3 ? 2 : n < 6 ? 3.7 : 5.400) * r + 5;
      const een = function (p) {
        const x = w / 2 + p[0] * r; const y = h - r - p[1] * r * 1.700;
        const delen = [c(x, y, r, o.kleur), v('M' + (x + r * 0.55) + ' ' + (y - r * 0.83) + 'a' + r + ' ' + r + ' 0 0 1-' + r * 0.9 + ' ' + r * 1.8 + 'a' + r * 1.3 + ' ' + r * 1.3 + ' 0 0 0 ' + r * 0.9 + '-' + r * 1.8 + 'z', DONKER, { opacity: 0.12 }), ov(x - r * 0.38, y - r * 0.4, r * 0.22, r * 0.32, '#fff', { opacity: 0.5 })];
        return groep(delen.concat(o.kroon ? o.kroon(x, y - r, r) : []));
      };
      return [w, h, plek.map(een)];
    },
    paprika: function (o) {
      const n = tussen(Math.ceil(o.n), 1, 3);
      const half = o.n < 1;
      const kleuren = [o.kleur, '#f0b429', '#4f8f3f'];
      const delen = [];
      for (let i = n - 1; i >= 0; i--) {
        const x = i * 15;
        const k = o.vast ? o.kleur : kleuren[i];
        delen.push(groep([v('M4 16q-3-9 5-9 4-2 7 0 9 0 6 10 0 14-5 19-2 2-4 0-2 2-4 0-5-6-5-20z', k), v('M13 7.500q-3 14 0 28', 'none', { stroke: DONKER, 'stroke-width': 1.2, opacity: 0.18 }), v('M19 9q4 2 3 8 0 14-5 19-1 1-2 1 3-12 4-28z', DONKER, { opacity: 0.12 }), glans('M7 14q-1 5 1 12'), v('M12 8q-1-5 2-7l2 1q-2 2-1 6z', '#3f7a3a'), v('M8 8q5-3 10 0-5 3-10 0z', '#4f8f3f')], { transform: 'translate(' + x + ' 0)' }));
      }
      if (half) return [26, 38, [v('M4 16q-3-9 5-9 4-2 7 0 9 0 6 10 0 14-5 19-2 2-4 0-2 2-4 0-5-6-5-20z', o.kleur), v('M7 17q-1-6 4-6 2-1 4 0 5 0 4 6-1 11-4 15-4 1-5 0-3-5-3-15z', '#f7e3c6'), c(11, 16, 1.2, '#e9c48c'), c(14, 18, 1.2, '#e9c48c'), c(12, 21, 1.2, '#e9c48c'), v('M12 8q-1-5 2-7l2 1q-2 2-1 6z', '#3f7a3a')]];
      return [25 + (n - 1) * 15, 38, delen];
    },
    /** Langwerpig en liggend: courgette, komkommer, aubergine, prei, wortel. */
    lang: function (o) {
      const n = tussen(Math.ceil(o.n), 1, 3);
      const dik = o.dik || 11;
      const een = function (i) {
        const y = 2 + (n - 1 - i) * (dik - 1);
        const kort = o.n - Math.floor(o.n) > 0.05 && i === n - 1 ? tussen(o.n - Math.floor(o.n), 0.4, 1) : 1; // aangesneden: dan is het stuk korter en zie je de binnenkant
        const b = 50 * kort;
        const x = (i % 2) * 3;
        const d = 'M' + (x + dik / 2) + ' ' + y + 'H' + (x + b - (kort < 1 ? 0 : dik / 2)) + (kort < 1 ? 'v' + dik : 'a' + dik / 2 + ' ' + dik / 2 + ' 0 0 1 0 ' + dik) + 'H' + (x + dik / 2) + 'a' + dik / 2 + ' ' + dik / 2 + ' 0 0 1 0-' + dik + 'z';
        const delen = [v(d, o.kleur), rh(x + dik / 2, y + dik * 0.62, b - dik, dik * 0.38, 2, DONKER, { opacity: 0.14 }), lijn('M' + (x + dik * 0.7) + ' ' + (y + dik * 0.28) + 'h' + (b * 0.5), '#fff', 1.6, { opacity: 0.4 })];
        if (kort < 1) delen.push(ov(x + b, y + dik / 2, 2.600, dik / 2, o.binnen || '#eaf0cf'), ov(x + b, y + dik / 2, 1.100, dik / 4, '#cfdca0'));
        else if (o.kop) delen.push(rh(x + b - 2, y + dik / 2 - 2, 6, 4, 1.5, o.kop));
        return groep(delen);
      };
      const delen = [];
      for (let i = n - 1; i >= 0; i--) delen.push(een(i));
      return [58, n * (dik - 1) + 4, delen];
    },
    wortel: function (o) {
      const n = tussen(o.n, 1, 4);
      const delen = [];
      for (let i = 0; i < n; i++) {
        const y = 20 - i * 6 + (i % 2);
        const x = (i % 2) * 4;
        delen.unshift(groep([lijn('M' + (x + 12) + ' ' + y + 'q-7-5-9-9M' + (x + 12) + ' ' + y + 'q-8-1-11 1M' + (x + 12) + ' ' + y + 'q-6 2-8 6', '#4f8f3f', 2.2), v('M' + (x + 11) + ' ' + (y - 5) + 'q24 1 40 6-16 5-40 4-5-5 0-10z', o.kleur), lijn('M' + (x + 19) + ' ' + (y - 2) + 'v4M' + (x + 27) + ' ' + (y - 1) + 'v3M' + (x + 35) + ' ' + y + 'v2', DONKER, 0.9, { opacity: 0.22 })]));
      }
      return [58, 27, delen];
    },
    broccoli: function (o) {
      const bol = [[12, 16, 9], [34, 16, 9], [23, 11, 11], [17, 22, 8], [30, 22, 8]];
      return [46, 42, [v('M17 22h12l-2 18q-4 3-8 0z', o.steel || '#a9c57f'), v('M25 22h4l-2 18-3 1.500z', DONKER, { opacity: 0.12 })].concat(bol.map(function (b) { return c(b[0], b[1], b[2], o.kleur); })).concat([[10, 12], [17, 6], [26, 5], [33, 11], [22, 14], [14, 20], [31, 20]].map(function (p) { return c(p[0], p[1], 2.6, o.kleur2); }))];
    },
    /** Kool, sla: een ronde krop. */
    krop: function (o) {
      return [44, 38, [c(22, 20, 18, o.kleur), v('M22 38Q2 36 5 17q9 2 17 21z', o.kleur2), v('M22 38q20-2 17-21-9 2-17 21z', o.kleur2), v('M22 38Q11 22 22 6q11 16 0 32z', o.licht || '#dfeaba'), lijn('M22 36V13M22 28l-5-6M22 28l5-6M22 21l-3-5M22 21l3-5', o.nerf || '#a8c07a', 1.1), lijn('M9 21q6 4 10 13M35 21q-6 4-10 13', o.nerf || '#a8c07a', 1)]];
    },
    /** Zakje blad: spinazie, rucola, veldsla. */
    blad: function (o) {
      const blad = function (x, y, d) { return groep([v('M' + x + ' ' + y + 'q-7-6 0-14 7 8 0 14z', o.kleur), lijn('M' + x + ' ' + y + 'v-10', '#dfeaba', 0.9)], { transform: 'rotate(' + d + ' ' + x + ' ' + (y - 6) + ')' }); };
      return [44, 44, [v('M4 8h36l2 31q0 4-4 4H6q-4 0-4-4z', '#e9f0e6')].concat([[11, 38, -30], [20, 40, 10], [30, 39, 35], [36, 36, -15], [14, 28, 30], [25, 29, -25], [33, 26, 15], [9, 24, 5], [20, 22, -40]].map(function (p) { return blad(p[0], p[1], p[2]); })).concat([rh(4, 3, 36, 7, 1, '#91ad99'), rh(13, 21, 18, 10, 2, '#fdfbf4', { opacity: 0.92 }), lijn('M16 26h12', DONKER, 1.2, { opacity: 0.5 }), glans('M7 14l-1 24')])];
    },
    /** Bosje kruiden. */
    bos: function (o) {
      const blad = [[10, 8], [18, 4], [26, 8], [14, 13], [22, 13], [7, 16], [29, 16], [18, 10]];
      return [36, 44, [lijn('M18 42Q17 28 9 16M18 42V12M18 42q1-14 10-26M17 42q0-12-4-28M19 42q0-12 4-28', '#6f9a57', 1.8)].concat(blad.map(function (p, i) { return ov(p[0], p[1], 5, 4, i % 2 ? o.kleur : o.kleur2, { transform: 'rotate(' + (i * 40) + ' ' + p[0] + ' ' + p[1] + ')' }); })).concat([rh(12, 28, 12, 5, 2, '#c4472d')])];
    },
    champignons: function (o) {
      const een = function (x, y) { return groep([rh(x - 3, y, 6, 7, 2, '#f3ead8'), v('M' + (x - 8) + ' ' + (y + 1) + 'q0-9 8-9t8 9q-8 3-16 0z', o.kleur), lijn('M' + (x - 4) + ' ' + (y - 4) + 'q2-2 4-2', '#fff', 1.2, { opacity: 0.6 })]); };
      return [48, 30, [een(12, 10), een(25, 8), een(37, 10), een(18, 16), een(31, 16), v('M2 18h44l-3 9q-1 3-4 3H9q-3 0-4-3z', '#4a6d8c'), v('M2 18h44l-1 3H3z', '#6b8da9')]];
    },
    banaan: function (o) {
      const n = tussen(o.n, 1, 4);
      const delen = [];
      for (let i = 0; i < n; i++) delen.push(groep([v('M9 4q-3 24 20 28 9 1 13-3l-1-3q-20 3-25-22z', o.kleur), lijn('M12 9q4 18 24 20', DONKER, 0.9, { opacity: 0.2 }), v('M9 4l1-3 4-.5 2 3.500q-3 2-7 0z', '#7c5a2c')], { transform: 'translate(' + i * 3.5 + ' ' + i * 1.500 + ') rotate(' + i * -7 + ' 12 4)' }));
      return [52, 38, delen];
    },
    peer: function (o) {
      const n = tussen(o.n, 1, 3);
      const delen = [];
      for (let i = 0; i < n; i++) delen.push(groep([v('M11 5q-4 1-4 8 0 4-4 9-4 10 8 11 12-1 8-11-4-5-4-9 0-7-4-8z', o.kleur), lijn('M11 6q0-3 3-5', '#6b4a2b', 1.800), glans('M7.500 19q-2 4-.5 8')], { transform: 'translate(' + i * 15 + ' 0)' }));
      return [22 + (n - 1) * 15, 34, delen];
    },
    druiven: function (o) {
      const delen = [lijn('M20 8V2l6-1', '#6b4a2b', 2)];
      [[8, 11], [15, 9], [22, 9], [29, 11], [11, 18], [18, 17], [26, 18], [15, 25], [22, 25], [19, 32]].forEach(function (p) { delen.push(c(p[0] + 1, p[1], 4.800, o.kleur), c(p[0] - 0.500, p[1] - 1.500, 1.200, '#fff', { opacity: 0.5 })); });
      return [38, 38, delen];
    },
    /** Besjes of ander los spul in een doorzichtig bakje. */
    bes: function (o) {
      const delen = [v('M3 12h38l-3 16q-.5 3-4 3H10q-3.500 0-4-3z', '#e3ece4')];
      [[9, 13], [17, 11], [25, 12], [33, 11], [12, 19], [21, 18], [30, 18], [36, 16], [15, 25], [24, 25], [32, 24]].forEach(function (p, i) { delen.push(c(p[0], p[1], 4.500, i % 3 ? o.kleur : o.kleur2 || o.kleur), c(p[0] - 1.300, p[1] - 1.500, 1.100, '#fff', { opacity: 0.45 })); });
      return [44, 32, delen.concat([v('M3 12h38l-3 16q-.5 3-4 3H10q-3.500 0-4-3z', '#fff', { opacity: 0.25 })])];
    },
    net: function (o) { // een net aardappelen, uien of sinaasappels
      const delen = [v('M15 8q-14 10-12 26 1 12 21 12t21-12Q47 18 33 8z', '#e9dcc0')];
      [[13, 34], [24, 37], [35, 34], [10, 24], [20, 26], [31, 25], [38, 24], [17, 16], [28, 16]].forEach(function (p, i) { delen.push(ov(p[0], p[1], 7, 5.600, o.kleur, { transform: 'rotate(' + i * 33 + ' ' + p[0] + ' ' + p[1] + ')' }), ov(p[0] - 1.500, p[1] - 2, 2, 1.200, '#fff', { opacity: 0.35 })); });
      return [48, 48, delen.concat([lijn('M10 16l26 28M5 26l19 20M18 10l26 24M38 16L12 44M43 26L24 46M30 10L4 34', '#c4472d', 0.8, { opacity: 0.5 }), rh(16, 2, 16, 8, 2, '#c4472d'), rh(19, 4, 10, 3, 1, '#fdfbf4')])];
    },
    pompoen: function (o) { return [46, 38, [ov(13, 23, 11, 14, o.kleur), ov(33, 23, 11, 14, o.kleur), ov(23, 23, 11, 15, o.kleur), lijn('M16 11q-5 12 0 24M30 11q5 12 0 24', DONKER, 1.3, { opacity: 0.22 }), v('M21 9q-1-5 3-8l3 2q-3 2-2 6z', '#6b7f3a'), glans('M8 17q-2 6 0 11')]]; },

    // ---------- Brood ----------

    brood: function (o) {
      const b = 48 * (o.vol == null ? 1 : tussen(o.vol, 0.3, 1));
      const x = 54 - b;
      const snee = []; for (let i = 0; i < b / 7 - 1; i++) snee.push('M' + (x + 8 + i * 7) + ' 9v22');
      return [56, 36, [v('M' + x + ' 14q0-10 8-10h' + (b - 14) + 'q8 0 8 10v18q0 2-2 2H' + (x + 2) + 'q-2 0-2-2z', o.kleur), v('M' + x + ' 14q0-10 8-10h2q-6 2-6 10v18q0 2 2 2h-4q-2 0-2-2z', '#f0dcb4'), lijn(snee.join(''), DONKER, 1, { opacity: 0.2 }), rh(x + b * 0.3, 16, b * 0.4, 12, 1.500, '#fdfbf4', { opacity: 0.9 }), lijn('M' + (x + 8) + ' 7h' + (b - 20), '#fff', 2, { opacity: 0.4 })]];
    },
    stokbrood: function (o) { return [58, 18, [v('M3 12Q5 3 18 3h24q12 0 14 8-2 6-14 6H16Q4 17 3 12z', o.kleur), lijn('M16 5l5 8M26 4l5 9M36 4l5 9', '#f3ddb0', 2.4), lijn('M12 15h32', DONKER, 1.400, { opacity: 0.2 })]]; },
    wraps: function (o) { return [52, 20, [ov(26, 12, 24, 7, '#dcc394'), ov(26, 10, 24, 7, o.kleur), ov(26, 8, 24, 7, '#f6e6c4'), c(17, 8, 1.600, '#d3a964'), c(28, 6, 1.800, '#d3a964'), c(35, 9.500, 1.500, '#d3a964'), rh(16, 12.5, 20, 6, 1.5, '#fdfbf4')]]; },
    bollen: function (o) {
      const n = tussen(o.n, 1, 4);
      const een = function (x, y) { return groep([v('M' + (x - 11) + ' ' + y + 'q0-11 11-11t11 11z', o.kleur), rh(x - 11, y, 22, 5, 2.5, '#efd9ae'), c(x - 4, y - 6, 0.9, '#fdf3d9'), c(x + 1, y - 8, 0.9, '#fdf3d9'), c(x + 5, y - 5, 0.9, '#fdf3d9')]); };
      const plek = [[13, 31], [36, 31], [24.5, 16], [47, 16]].slice(0, n);
      return [n === 1 ? 26 : n < 4 ? 49 : 60, n < 3 ? 36 : 36, plek.map(function (p) { return een(p[0], n < 3 ? 31 : p[1]); })];
    },
    /** Los klein spul: bouillonblokjes, pakje. */
    blokjes: function (o) {
      const n = tussen(o.n, 1, 6);
      const delen = [];
      for (let i = 0; i < n; i++) { const x = 2 + (i % 3) * 13; const y = i < 3 ? 16 : 3; delen.push(rh(x, y, 11, 11, 1.500, o.kleur), v('M' + x + ' ' + (y + 1) + 'l5.500 4.500 5.500-4.500v-1h-11z', '#fdfbf4', { opacity: 0.7 }), rh(x, y + 8, 11, 3, 1, DONKER, { opacity: 0.15 })); }
      return [n < 3 ? 4 + n * 13 : 43, n < 4 ? 28 : 28, delen];
    },
    /** We weten niet wat het is: een papieren pakje met een touwtje. De naam komt er als etiket op te staan. */
    neutraal: function (o) { return [50, 42, [rh(2, 4, 40, 38, 2.5, '#d8c3a0'), v('M42 5l7-3v34l-7 6z', '#b99f78'), v('M2 6l7-4h40l-7 4z', '#e8d8bb'), lijn('M22 4v38M2 12h40', '#fdfbf4', 1.400, { opacity: 0.8 })].concat(peil(2, 5, 40, 37, o.vol))]; }
  };

  // ---------- Wat er in een zak of schaaltje ligt ----------

  const penne = function (x, y, d) { return rh(x - 4.5, y - 1.6, 9, 3.4, 1.2, '#e2ad45', { transform: 'rotate(' + (d % 90 - 45) + ' ' + x + ' ' + y + ')', stroke: '#c98f2c', 'stroke-width': 0.6 }); };
  const sliert = function (x, y, d, o) { return lijn('M' + (x - 4) + ' ' + y + 'q4-3 8 0', o.kleur2 || '#c98f2c', 1.1); };
  const korrel = function (x, y, d, o) { return groep([ov(x - 2, y, 1.9, 0.9, o.kleur3 || '#fff'), ov(x + 2, y - 4, 1.9, 0.9, o.kleur3 || '#fff'), ov(x + 1, y + 3, 1.9, 0.9, o.kleur3 || '#fff')], { transform: 'rotate(' + d + ' ' + x + ' ' + y + ')' }); };
  const noot = function (x, y, d, o) { return groep([ov(x, y, 3.6, 2.5, o.kleur3 || '#a8713c', { transform: 'rotate(' + d + ' ' + x + ' ' + y + ')' }), ov(x - 0.8, y - 0.8, 1, 0.6, '#fff', { opacity: 0.4 })]); };
  const bol = function (x, y, d, o) { return groep([c(x, y, 3.1, o.kleur3), c(x - 1, y - 1, 0.9, '#fff', { opacity: 0.5 })]); };
  const friet = function (x, y, d) { return rh(x - 5, y - 1.400, 10, 2.900, 0.600, '#efc55c', { transform: 'rotate(' + (d % 120) + ' ' + x + ' ' + y + ')' }); };

  const filet = function (o) { return [v('M12 10q0-6 9-6 10-1 11 3 0 4-9 5-10 1-11-2z', o.kleur), v('M28 10q0-5 7-5 8 0 7 4-1 3-7 3-6 0-7-2z', o.kleur), lijn('M17 7q5-1 9 0M33 8q4-1 6 0', o.kleur2 || '#fff', 1, { opacity: 0.6 })]; };
  const gehakt = function (o) { const uit = [v('M10 11q-1-6 7-7h18q8 1 7 7z', o.kleur)]; for (let i = 0; i < 14; i++) uit.push(c(12 + (i * 7) % 28, 5 + (i * 3) % 6, 1.200, i % 2 ? '#fff' : o.kleur2 || '#8f2f22', { opacity: i % 2 ? 0.35 : 0.6 })); return uit; };
  const zalm = function (o) { return [v('M9 11q1-6 8-7h22q5 0 4 4l-1 3z', o.kleur), lijn('M16 10q2-3 5-5M23 10q2-3 5-5M30 10q2-3 5-5M37 10q1-2 3-4', o.kleur2 || '#fbd9c6', 1.200)]; };
  const worst = function (o) { return [v('M9 11Q7 5 14 4h24q8 1 6 5-1 3-6 2-12-3-22 0-5 2-7 0z', o.kleur), lijn('M14 6.500h22', '#fff', 1.300, { opacity: 0.45 })]; };
  const schijf = function (o) { return [ov(17, 7.5, 8, 3.800, o.kleur), ov(35, 7.5, 8, 3.800, o.kleur), lijn('M13 7h7M31 7h7', o.kleur2 || '#fff', 1.100, { opacity: 0.5 })]; };

  const steeltje = function (x, y, r) { return [lijn('M' + x + ' ' + (y + 1) + 'q0-3 2-4', '#6b4a2b', 1.700), v('M' + (x + 1) + ' ' + (y - 1) + 'q4-4 7-1-3 3-7 1z', '#5f8f3f')]; };
  const ster = function (x, y, r) { return [v('M' + x + ' ' + (y - 2) + 'l1.500 2.500 4-.5-2.500 2.500 1.500 2.500-4.500-1.500-4.500 1.500 1.500-2.500-2.500-2.500 4 .5z', '#4f8f3f')]; };
  const sprietje = function (x, y, r) { return [v('M' + (x - 3) + ' ' + (y + 2) + 'q3-3 2-7l2 0q-1 4 2 7z', '#c99a5b')]; };
  const tipje = function (x, y, r) { return [ov(x, y + 0.600, 2.200, 1.400, '#b8d070')]; };

  // ---------- Welk ingrediënt krijgt welke tekening ----------
  // [patroon op de naam, vorm, kenmerken]. De eerste die past telt. per: zoveel gram of stuks is één ding.

  const REGELS = [
    [/^eieren/i, 'eieren', { per: 1 }], [/^pindakaas/i, 'pot', { kleur: '#b5783a' }], [/sticks$|bladerdeeg/i, 'doos', { kleur: '#5f93ba', kleur2: '#e0a93c' }],
    [/melk$|^melk|drink$/i, 'pak', { kleur: '#3f78a8' }], [/room$|margarine|^kokosmelk/i, 'pakje', { kleur: '#c4472d' }],
    [/yoghurt|kwark|skyr/i, 'beker', { kleur: '#5f93ba', kleur2: '#c4472d' }], [/crème fraîche|zure room|mascarpone|ricotta|hüttenkäse/i, 'beker', { kleur: '#91ad99' }],
    [/geraspte/i, 'zak', { kleur: '#f6dc8d', kleur2: '#e0a93c', korrel: sliert }], [/^feta|^boter|^halloumi|^geitenkaas|^mozzarella|^burrata|^mini-moz/i, 'blok', { kleur: '#3f78a8' }],
    [/kaasplak|^smeerkaas|roomkaas|^hummus|^filet americain|^satésaus$/i, 'kuipje', { kleur: '#e2c08a' }], [/kaas$|^cheddar|^emmentaler|^brie|^camembert/i, 'kaas', { kleur: '#f0bd4a' }],
    [/pesto$/i, 'pot', { kleur: '#5f8f3f', kleur2: '#7fae52' }], [/ketchup|mayonaise|knoflooksaus|barbecue|sriracha|sladressing/i, 'knijpfles', { kleur: '#c4472d' }],
    [/^(sojasaus|ketjap|vissaus|oestersaus|hoisin|teriyaki|woksaus|zoete chili)/i, 'fles', { kleur: '#4a2c1c', kleur2: '#c4472d' }], [/olie$/i, 'fles', { kleur: '#d9b83c', kleur2: '#7fae52', dop: '#153f32' }], [/azijn$/i, 'fles', { kleur: '#a8532e', kleur2: '#8f2f22', dop: '#153f32' }],
    [/pastasaus|pizzasaus|passata|gepelde|satésaus|currysaus|tacosaus|chutney|appelmoes|harissa|sambal|tahin/i, 'pot', { kleur: '#c4472d', kleur2: '#d9634a' }],
    [/^(jam|honing|appelstroop|mosterd|currypasta|misopasta|gochujang|tomatenpuree|olijven|augurken|kappertjes|artisjok|zongedroogde|geroosterde|jalape)/i, 'pot', { kleur: '#b5783a' }],
    [/bouillon/i, 'blokjes', { kleur: '#d9a53c', per: 1 }], [/uit blik|^witte bonen in|^(kikkererwten|kidneybonen|maïs|witte bonen|bruine bonen|zwarte bonen|chilibonen|linzen|tonijn|sardines|ansjovis|knakworst|tomatenblokjes|doperwten en wortels|kapucijners)$/i, 'blik', { kleur: '#c4472d', kleur2: '#e0a93c' }],
    [/kruiden$|poeder$|^(kaneel|komijn|kurkuma|oregano|tijm|laurier|nootmuskaat|chilivlokken|garam|ras el|gemalen|rozemarijn)/i, 'kruid', { kleur: '#a8632e' }],
    [/spaghetti|linguine|tagliatelle|vermicelli|noedels|^mie$|rijstvellen/i, 'zak', { kleur: '#efcf83', kleur2: '#c4472d', korrel: sliert }], [/penne|fusilli|macaroni|farfalle|rigatoni|gnocchi|orzo|pasta$/i, 'zak', { kleur: '#f1d793', kleur2: '#c4472d', korrel: penne }], [/lasagne|^tacoschelp/i, 'doos', { kleur: '#3f78a8', kleur2: '#e0a93c' }],
    [/rijst$/i, 'zak', { kleur: '#f3eee0', kleur2: '#5f93ba', korrel: korrel }], [/couscous|bulgur|quinoa|polenta/i, 'doos', { kleur: '#e0a93c', kleur2: '#efcf83' }], [/noten|amandelen|pinda|pitten|zaad|kokos$/i, 'zak', { kleur: '#e9cfa4', korrel: noot }],
    [/linzen|spliterwten/i, 'zak', { kleur: '#e8925a', kleur2: '#c4472d', kleur3: '#d9703a', korrel: korrel }], [/havermout|muesli|granola|cornflakes|crackers|beschuit|rijstwafels|paneermeel/i, 'doos', { kleur: '#5f8f6f', kleur2: '#e0b56a' }], [/bloem$|suiker|bakmeel|mix$|maizena/i, 'papier', { kleur: '#5f93ba' }],
    [/rozijnen|abrikozen|cranberry|dadels|gebakken uitjes|kroepoek/i, 'zak', { kleur: '#c98a5a', kleur3: '#8a4b2c', korrel: noot }],
    [/^(ham$|hamblokjes|rauwe ham|kipfiletplakken|salami|chorizo|rosbief|rookvlees|ontbijtspek|gerookte zalm)/i, 'plakjes', { kleur: '#eaa39a', kleur2: '#c4472d' }],
    [/gehakt|balletjes/i, 'schaaltje', { kleur: '#b8402e', stuk: gehakt }], [/zalm/i, 'schaaltje', { kleur: '#ee8f6a', stuk: zalm }], [/worst|chipolata|slavink/i, 'schaaltje', { kleur: '#b5603c', stuk: worst }], [/burgers|schnitzels|cordon|lekkerbek|falafel/i, 'schaaltje', { kleur: '#a8632e', stuk: schijf }],
    [/^(speklap|spekblok|shoarmavlees|varkens|biefstuk|runder|karbonade|sparerib|gyros|lamsvlees|vega)/i, 'schaaltje', { kleur: '#cf6a5a', stuk: filet }], [/^(kip|hele kip|kalkoen)/i, 'schaaltje', { kleur: '#f3c9ae', stuk: filet }], [/^(tofu|tempeh|aardappelpuree)/i, 'blok', { kleur: '#5f8f3f' }], [/vis|haring|makreel|forel|mossel|kibbeling|garnalen|surimi/i, 'schaaltje', { kleur: '#dfe3df', kleur2: '#91ad99', stuk: zalm }],
    [/deeg$|^verse pasta|^gevulde pasta/i, 'plakjes', { kleur: '#f1dca8', kleur2: '#5f8f3f' }],
    [/paprika$/i, 'paprika', { kleur: '#c4472d', per: 1 }], [/pepers/i, 'paprika', { kleur: '#c4472d', vast: true, per: 2 }],
    [/^(cherry|snoep)?tomaten/i, 'rond', { kleur: '#d2452f', kroon: ster, per: 80 }], [/^appels/i, 'rond', { kleur: '#c8472f', kroon: steeltje, per: 1, r: 10 }], [/citroen/i, 'rond', { kleur: '#f2cf3f', kroon: tipje, per: 1, r: 8.5 }], [/limoen/i, 'rond', { kleur: '#8fbf4f', kroon: tipje, per: 1, r: 8 }],
    [/sinaasappel|mandarijn|grapefruit|kaki/i, 'rond', { kleur: '#ef9430', kroon: tipje, per: 1, r: 10 }], [/granaat/i, 'rond', { kleur: '#b8324a', kroon: sprietje, per: 1, r: 11 }], [/kiwi/i, 'rond', { kleur: '#8a6a3a', per: 1, r: 8 }], [/mango/i, 'rond', { kleur: '#e8a03c', kroon: tipje, per: 1, r: 11 }], [/avocado/i, 'peer', { kleur: '#4a5f35', per: 1 }],
    [/bieten/i, 'rond', { kleur: '#7d2744', kroon: ster, per: 120, r: 10 }], [/radijs/i, 'rond', { kleur: '#cf3b5a', kroon: ster, per: 20, r: 6 }], [/^(rode uien)/i, 'rond', { kleur: '#8a3a5a', kroon: sprietje, per: 90 }], [/uien$|sjalot/i, 'rond', { kleur: '#d99a4a', kroon: sprietje, per: 90 }], [/knoflook$/i, 'rond', { kleur: '#f3ead8', kroon: sprietje, per: 45, r: 8 }], [/gember/i, 'rond', { kleur: '#d3b27a', per: 40, r: 7 }], [/knolselderij|koolrabi/i, 'rond', { kleur: '#d9dcae', kroon: ster, per: 500, r: 14 }],
    [/courgette/i, 'lang', { kleur: '#4f7d3a', kop: '#a8c07a', per: 1 }], [/komkommer/i, 'lang', { kleur: '#3f7a3a', per: 350 }], [/aubergine/i, 'lang', { kleur: '#55305f', kop: '#4f8f3f', dik: 16, per: 1, binnen: '#f3ead8' }], [/prei|bleekselderij|bosui|asperges/i, 'lang', { kleur: '#a9c98a', kop: '#5f8f3f', per: 150, dik: 10 }], [/pastinaak/i, 'wortel', { kleur: '#efe0b4', per: 90 }], [/wortels$/i, 'wortel', { kleur: '#e87f2e', per: 65 }],
    [/bloemkool/i, 'broccoli', { kleur: '#f3ecd6', kleur2: '#fffaf0', steel: '#a9c57f' }], [/broccoli|bimi/i, 'broccoli', { kleur: '#4f8f3f', kleur2: '#74ad55' }], [/rodekool/i, 'krop', { kleur: '#8a3a6a', kleur2: '#a85a88', licht: '#d9aecb', nerf: '#f0d9e8' }], [/kool$|sla$|paksoi|andijvie|witlof|spruit|venkel/i, 'krop', { kleur: '#7fae52', kleur2: '#9cc46c' }],
    [/spinazie|rucola|veldsla|boerenkool|gemengde sla|wokgroente|roerbak|nasigroente|italiaanse groente|hutspot|soepgroente|taugé/i, 'blad', { kleur: '#4f8f3f' }], [/^verse /i, 'bos', { kleur: '#4f8f3f', kleur2: '#74ad55' }], [/champignon|paddenst/i, 'champignons', { kleur: '#e9dcc0' }],
    [/bonen$|peultjes|sugarsnaps|haricots|edamame/i, 'blad', { kleur: '#5f9f45' }], [/pompoen/i, 'pompoen', { kleur: '#e0812c' }], [/^bananen/i, 'banaan', { kleur: '#f2cb45', per: 1 }], [/peren$/i, 'peer', { kleur: '#b9c25a', per: 1 }], [/^druiven/i, 'druiven', { kleur: '#7d9f45' }],
    [/aardbei/i, 'bes', { kleur: '#cf3b3b' }], [/bessen|bramen/i, 'bes', { kleur: '#4a4f8a' }], [/frambozen/i, 'bes', { kleur: '#cf3b5a' }], [/krieltjes|aardappelen$/i, 'net', { kleur: '#d3b06a' }], [/ananas|meloen/i, 'pompoen', { kleur: '#e0b53c' }],
    [/stokbrood|ciabatta/i, 'stokbrood', { kleur: '#d39a4e' }], [/wraps|pita|naan|rotivel|pizzabodem|turks/i, 'wraps', { kleur: '#ecd2a0' }], [/broodjes/i, 'bollen', { kleur: '#cf9346', per: 1 }], [/brood$/i, 'brood', { kleur: '#b97a3c' }],
    [/friet|partjes|rösti|kroketjes|schijfjes/i, 'zak', { kleur: '#dfe8ee', kleur2: '#e0a93c', korrel: friet }], [/fruit$/i, 'zak', { kleur: '#e9dfe8', kleur3: '#8a3a6a', kleur2: '#8a3a6a', korrel: bol }], [/doperwten|tuinbonen/i, 'zak', { kleur: '#dfe8dc', kleur3: '#5f9f45', kleur2: '#5f9f45', korrel: bol }]
  ];
  // Kleine verschillen tussen dingen met dezelfde vorm.
  const KLEUR = { 'Volle melk': '#2f5a8a', 'Magere melk': '#8fb9d3', 'Karnemelk': '#5f8f3f', 'Haverdrink': '#c99a4a', 'Sojadrink': '#7fae52', 'Amandeldrink': '#b9855a', 'Kookroom': '#3f78a8', 'Slagroom': '#c4472d', 'Kokosmelk': '#5f8f3f', 'Magere kwark': '#5f93ba', 'Griekse yoghurt': '#3f5f9a', 'Skyr': '#4a7f8a',
    'Feta': '#3f78a8', 'Boter': '#e0b53c', 'Mozzarella': '#4f8f3f', 'Hummus': '#d9b37a', 'Kruidenroomkaas': '#7fae52', 'Roomkaas': '#8fb9d3', 'Mayonaise': '#f0dc9a', 'Knoflooksaus': '#f3ead8', 'Mosterd': '#d9a53c', 'Jam': '#a8324a', 'Honing': '#e0a02c', 'Pindakaas': '#b5783a', 'Rode pesto': '#b8402e', 'Currypasta': '#c9702c', 'Olijven': '#6b7f3a', 'Augurken': '#6f8f3a', 'Appelmoes': '#e0c070', 'Satésaus': '#8a5a32', 'Indiase currysaus': '#d98a2c',
    'Kikkererwten': '#5f8f6f', 'Kidneybonen': '#8a2f2f', 'Maïs': '#e0b53c', 'Witte bonen': '#5f93ba', 'Tonijn': '#3f78a8', 'Kaneel': '#9a5a2c', 'Kurkuma': '#e0a02c', 'Kerriepoeder': '#d9a02c', 'Chilikruiden': '#b8402e', 'Paprikapoeder': '#c4472d', 'Shoarmakruiden': '#c98a3a', 'Havermout': '#4a7f6a', 'Muesli': '#b5703a', 'Cornflakes': '#e0a93c', 'Crackers': '#c99a5b', 'Garnalen': '#f0a58a', 'Rundergehakt': '#b0372a', 'Kipgehakt': '#eab9a0', 'Groentebouillon': '#7fae52' };

  function regel(naam) { return REGELS.find(function (r) { return r[0].test(naam); }) || null; }

  function blad(uit, klasse) {
    const svg = vorm('svg', { viewBox: '0 0 ' + uit[0] + ' ' + uit[1], class: klasse || 'product-tekening', 'aria-hidden': 'true', focusable: 'false' });
    svg.append.apply(svg, uit[2]);
    return { w: uit[0], h: uit[1], svg: svg };
  }

  /** i: { naam, eenheid }. Kennen we het niet, dan een neutrale verpakking: { onbekend: true }, en zet jij de naam erop. */
  function teken(i, o) {
    const x = o || {};
    const r = regel(i.naam);
    const k = r ? Object.assign({}, r[2]) : {};
    if (KLEUR[i.naam]) k.kleur = KLEUR[i.naam];
    const pakken = x.inhoud && x.aantal != null ? x.aantal / x.inhoud : null;
    k.vol = pakken == null ? null : pakken - Math.ceil(pakken - 1e-9) + 1; // hoe vol het aangebroken pak is
    if (k.per) k.n = x.aantal == null ? 1 : i.eenheid === 'stuks' || k.per > 1 ? x.aantal / k.per : Math.ceil(x.aantal / 100);
    if (k.per && ['paprika', 'lang'].indexOf(r[1]) === -1) k.n = Math.max(1, Math.ceil(k.n - 0.05));
    const uit = blad(VORMEN[r ? r[1] : 'neutraal'](k));
    uit.onbekend = !r;
    uit.pakken = k.per || pakken == null ? 1 : Math.max(1, Math.ceil(pakken - 1e-9));
    uit.vorm = r ? r[1] : 'neutraal';
    return uit;
  }
  /** Een bakje met een restje, in de kleuren van het gerecht. */
  function bakje(beeld) { const b = beeld || {}; return blad(VORMEN.bakje({ kleur: b.vulling || '#e0b56a', stukjes: b.stukjes })); }

  FE.schermen.tekenproduct = { teken, bakje, regel, vorm: { v, rh, c, ov, lijn, groep } };
})(FE);
