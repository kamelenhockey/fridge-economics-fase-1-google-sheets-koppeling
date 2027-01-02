/* Kleine tekeningen: elk gerecht uit zijn eigen kleuren, elk keukenspul als lijntekening. Alles lokaal, geen foto's van anderen. */
(function (FE) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  function vorm(naam, e) { const x = document.createElementNS(NS, naam); Object.keys(e).forEach(function (k) { x.setAttribute(k, e[k]); }); return x; }
  function blad(maat, klasse) { return vorm('svg', { viewBox: '0 0 ' + maat + ' ' + maat, class: klasse, 'aria-hidden': 'true', focusable: 'false' }); }

  // vaste plekken voor de stukjes, zodat hetzelfde gerecht er altijd hetzelfde uitziet
  const PLEKKEN = [[25, 27, 0], [38, 23, 40], [47, 34, 80], [41, 46, 20], [27, 44, 60], [34, 34, 10], [20, 36, 30]];
  const STROOI = [[31, 24], [44, 28], [36, 41], [22, 31], [49, 42], [30, 50], [40, 35]];

  function vulling(svg, b, r) {
    svg.append(vorm('circle', { cx: 36, cy: 36, r: r, fill: b.vulling }));
    PLEKKEN.forEach(function (p, i) { svg.append(vorm('rect', { x: p[0] - 4, y: p[1] - 3, width: 9, height: 7, rx: 3, fill: b.stukjes[i % b.stukjes.length], transform: 'rotate(' + p[2] + ' ' + p[0] + ' ' + p[1] + ')' })); });
    STROOI.forEach(function (p) { svg.append(vorm('circle', { cx: p[0], cy: p[1], r: 1.5, fill: b.strooi })); });
  }

  /** r: het recept. Dan tekenen we wat er echt in zit. Zonder recept een bord in de kleuren van beeld. */
  function gerecht(beeld, r) {
    const echt = r ? FE.schermen.tekengerecht.teken(r) : null;
    if (echt) return echt;
    const b = beeld || { vorm: 'leeg' };
    const svg = blad(72, 'plaatje');
    if (b.vorm === 'kom' || b.vorm === 'soep') {
      svg.append(vorm('circle', { cx: 36, cy: 36, r: 32, fill: '#5f7d5c' }), vorm('circle', { cx: 36, cy: 36, r: 28, fill: '#cfdccb' }));
      vulling(svg, b, 24);
      if (b.vorm === 'soep') svg.append(vorm('path', { d: 'M24 38c5-8 12 6 18-3s8 0 8 0', fill: 'none', stroke: '#fffaf0', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    } else if (b.vorm === 'bord') {
      svg.append(vorm('circle', { cx: 36, cy: 36, r: 33, fill: '#fff' }), vorm('circle', { cx: 36, cy: 36, r: 32, fill: 'none', stroke: '#a9bea3', 'stroke-width': 2 }), vorm('circle', { cx: 36, cy: 36, r: 25, fill: '#eef2ea' }));
      vulling(svg, b, 22);
    } else if (b.vorm === 'schaal') {
      svg.append(vorm('rect', { x: 2, y: 27, width: 68, height: 18, rx: 8, fill: '#b98552' }), vorm('rect', { x: 8, y: 12, width: 56, height: 48, rx: 10, fill: '#d9a06a' }), vorm('rect', { x: 12, y: 16, width: 48, height: 40, rx: 7, fill: b.vulling }));
      PLEKKEN.forEach(function (p, i) { svg.append(vorm('rect', { x: p[0] - 5, y: p[1] - 4, width: 10, height: 8, rx: 3, fill: b.stukjes[i % b.stukjes.length] })); });
      STROOI.forEach(function (p) { svg.append(vorm('circle', { cx: p[0], cy: p[1], r: 1.5, fill: b.strooi })); });
    } else if (b.vorm === 'plank') {
      svg.append(vorm('rect', { x: 3, y: 14, width: 66, height: 46, rx: 10, fill: '#ead8b6' }));
      [[9, 0], [38, 1]].forEach(function (p) {
        svg.append(vorm('path', { d: 'M' + p[0] + ' 30q0-10 12-10t13 10v19q0 4-4 4H' + (p[0] + 4) + 'q-4 0-4-4z', fill: b.vulling }), vorm('rect', { x: p[0] + 4, y: 27, width: 17, height: 21, rx: 5, fill: b.stukjes[0] }),
          vorm('circle', { cx: p[0] + 12.5, cy: 38, r: 6, fill: b.stukjes[1] }), vorm('circle', { cx: p[0] + 7, cy: 31, r: 2, fill: b.strooi }));
      });
    } else if (b.vorm === 'wrap') {
      svg.append(vorm('rect', { x: 3, y: 14, width: 66, height: 46, rx: 10, fill: '#ead8b6' }));
      [22, 44].forEach(function (y, i) {
        svg.append(vorm('rect', { x: 10, y: y - 9, width: 50, height: 18, rx: 9, fill: b.vulling }), vorm('circle', { cx: 57, cy: y, r: 9, fill: b.strooi }), vorm('circle', { cx: 57, cy: y, r: 7, fill: b.stukjes[i] }), vorm('circle', { cx: 57, cy: y, r: 3, fill: b.stukjes[1 - i] }));
      });
    } else {
      svg.append(vorm('circle', { cx: 36, cy: 36, r: 31, fill: 'none', stroke: '#5f7d5c', 'stroke-width': 2, 'stroke-dasharray': '5 5' }));
      if (b.vorm === 'elders') svg.append(vorm('path', { d: 'M27 20v11q0 4 4 4v17M23 20v9M31 20v9M46 52V20q-7 4-7 15h7', fill: 'none', stroke: '#5f7d5c', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
      if (b.vorm === 'leeg') svg.append(vorm('path', { d: 'M36 27v18M27 36h18', stroke: '#5f7d5c', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    }
    return svg;
  }

  function spul(s) {
    const svg = blad(48, 'spul-tekening');
    svg.append(vorm('path', { d: s.tekening, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    return svg;
  }

  FE.schermen.plaatjes = { gerecht, spul, vorm };
})(FE);
