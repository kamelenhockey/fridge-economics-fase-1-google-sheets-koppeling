/*
  De koelkast, de vriezer en de voorraadkast zelf, zonder inhoud. Alles in lagen: kast, binnenruimte, planken, licht en schaduw.
  Maten zijn in honderdsten van de breedte van de kast. maten(H) zegt waar de planken zitten, zodat tekening en producten precies kloppen.
*/
(function (FE) {
  'use strict';

  const { vorm } = FE.schermen.plaatjes;
  const { v, rh, ov, lijn, groep } = FE.schermen.tekenproduct.vorm;
  const INKT = '#153f32';
  const DIEP = 0.86;  // zo klein lijkt de achterwand vergeleken met de voorkant
  let teller = 0;

  function blad(H, klasse, b) {
    return vorm('svg', { viewBox: '0 0 ' + (b || 100) + ' ' + H, class: klasse, 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'none' });
  }
  /** Een verloop met zijn eigen naam, zodat twee tekeningen op één pagina elkaar niet raken. */
  function verloop(svg, soort, plek, stappen) {
    const id = 'kv' + (++teller);
    const g = vorm(soort, Object.assign({ id: id }, plek));
    stappen.forEach(function (s) { g.append(vorm('stop', Object.assign({ offset: s[0], 'stop-color': s[1] }, s[2] == null ? null : { 'stop-opacity': s[2] }))); });
    let defs = svg.querySelector('defs');
    if (!defs) { defs = vorm('defs', {}); svg.prepend(defs); }
    defs.append(g);
    return 'url(#' + id + ')';
  }
  const RECHTS = { x1: 0, y1: 0, x2: 1, y2: 0 };
  const OMLAAG = { x1: 0, y1: 0, x2: 0, y2: 1 };

  /** Waar zit alles bij deze hoogte? Alle maten in honderdsten van de breedte. */
  function maten(H, soort) {
    const boven = 5;
    const onder = H - 9;
    const I = onder - boven;
    const oog = boven + I * 0.28; // op deze hoogte kijk je recht naar voren
    const achter = function (y) { return oog + (y - oog) * DIEP; };
    const staan = function (y) { return y + (achter(y) - y) * 0.4; }; // producten staan iets naar achteren
    const uit = { H: H, boven: boven, onder: onder, oog: oog, achter: achter, rijen: {} };
    if (soort === 'koelkast') {
      const plank = I * 0.244;
      uit.plank = plank;
      ['zuivel', 'midden', 'onder'].forEach(function (z, n) { const y = boven + plank * (n + 1); uit.rijen[z] = { y: y, voet: staan(y), hoog: plank }; });
      uit.lade = { y: boven + plank * 3 + 2.4, h: I - plank * 3 - 3 };
      uit.rijen.lade = { y: uit.lade.y + uit.lade.h, voet: uit.lade.y + uit.lade.h - 3, hoog: uit.lade.h };
      uit.deur = [0.315, 0.6, 0.9].map(function (d) { return { y: 4 + (H - 10) * d, hoog: (H - 10) * 0.28 }; });
    } else {
      const zones = soort === 'vriezer' ? ['groente', 'vlees', 'rest'] : ['droog', 'blik', 'fles', 'brood'];
      const plank = I / zones.length;
      uit.plank = Math.min(plank, 40);
      zones.forEach(function (z, n) { const y = boven + plank * (n + 1) - (n === zones.length - 1 ? 1.5 : 0); uit.rijen[z] = { y: y, voet: soort === 'vriezer' ? y - 3.5 : staan(y), hoog: plank }; });
    }
    return uit;
  }

  /** De vier wanden om de achterwand heen, met de schaduw in de hoeken. */
  function binnen(svg, m, wand) {
    const a = m.achter(m.boven);
    const o = m.achter(m.onder);
    const l = 50 - 45 * DIEP;
    const r = 100 - l;
    return groep([
      rh(5, m.boven, 90, m.onder - m.boven, 1.5, wand.achter),
      v('M5 ' + m.boven + 'L' + l + ' ' + a + 'V' + o + 'L5 ' + m.onder + 'z', verloop(svg, 'linearGradient', RECHTS, [[0, wand.zij], [1, wand.hoek]])),
      v('M95 ' + m.boven + 'L' + r + ' ' + a + 'V' + o + 'L95 ' + m.onder + 'z', verloop(svg, 'linearGradient', RECHTS, [[0, wand.hoek], [1, wand.licht]])),
      v('M5 ' + m.boven + 'L' + l + ' ' + a + 'H' + r + 'L95 ' + m.boven + 'z', wand.top),
      v('M5 ' + m.onder + 'L' + l + ' ' + o + 'H' + r + 'L95 ' + m.onder + 'z', wand.bodem),
      lijn('M' + l + ' ' + a + 'V' + o + 'M' + r + ' ' + a + 'V' + o, INKT, 0.25, { opacity: 0.12 })
    ], { class: 'binnenruimte' });
  }

  /** Een glasplaat: het vlak dat je van boven of van onder ziet, en de voorrand die het licht vangt. */
  function glas(m, y) {
    const a = m.achter(y);
    const l = 50 - 45 * DIEP;
    return groep([
      v('M5 ' + y + 'L' + l + ' ' + a + 'H' + (100 - l) + 'L95 ' + y + 'z', '#dfeee8', { opacity: 0.55 }),
      rh(5, y, 90, 1.5, 0.3, '#bcd6cb'), rh(5, y, 90, 0.5, 0.2, '#fff'), rh(5, y + 1.5, 90, 1.8, 0, INKT, { opacity: 0.06 })
    ], { class: 'glasplaat' });
  }

  function romp(svg, H, kleur) {
    return groep([
      rh(6, H - 5, 88, 4, 0.8, '#2b3a33'), lijn('M12 ' + (H - 3.6) + 'h76M12 ' + (H - 2.4) + 'h76', '#4c5d52', 0.35),
      rh(0.3, 0.3, 99.4, H - 4.5, 6, verloop(svg, 'linearGradient', RECHTS, kleur.zij)),
      rh(0.3, 0.3, 99.4, H - 4.5, 6, verloop(svg, 'linearGradient', OMLAAG, [[0, '#fff', 0.45], [0.05, '#fff', 0], [0.93, INKT, 0], [1, INKT, 0.16]])),
      lijn('M1.2 7V' + (H - 11), '#fff', 0.7, { opacity: 0.55 })
    ], { class: 'kastromp' });
  }
  const SALIE = { zij: [[0, '#a9c0b0'], [0.06, '#97b29f'], [0.9, '#8aa793'], [1, '#708f7b']] };
  const CREME = { achter: '#f8f4e6', zij: '#e3dfce', hoek: '#eeead9', licht: '#f6f2e4', top: '#ebe7d6', bodem: '#efebdb' };

  /** De kast van de koelkast, van achter naar voren. Het licht is een eigen laag, want dat gaat aan als de deur opengaat. */
  function koelkast(m) {
    const svg = blad(m.H, 'kast-tekening');
    const licht = verloop(svg, 'radialGradient', { cx: 0.5, cy: 0, r: 0.9 }, [[0, '#fffdf0', 0.95], [0.45, '#fff6d2', 0.4], [1, '#fff6d2', 0]]);
    svg.append(romp(svg, m.H, SALIE),
      rh(3.4, 3.4, 93.2, m.onder - 1.6, 3, '#d3d1c4', { class: 'deurrand' }), rh(4.2, 4.2, 91.6, m.onder - 3.2, 2.4, '#b9b8ab'),
      binnen(svg, m, CREME),
      groep([v('M36 ' + (m.achter(m.boven) - 0.2) + 'h28l-1.5 2.600h-25z', '#fffdf2'), lijn('M37.5 ' + (m.achter(m.boven) + 2.4) + 'h25', '#e0dcc8', 0.4)], { class: 'lampje' }),
      rh(5, m.boven, 90, m.onder - m.boven, 1.5, licht, { class: 'licht' }),
      glas(m, m.rijen.zuivel.y), glas(m, m.rijen.midden.y), glas(m, m.rijen.onder.y));
    return svg;
  }

  /** De voorkant van de dichte deur: emaille met een zachte glans van het raam linksboven. */
  function deurVoor(H) {
    const svg = blad(H, 'deur-tekening');
    svg.append(rh(0.3, 0.3, 99.4, H - 0.6, 6, verloop(svg, 'linearGradient', { x1: 0, y1: 0, x2: 1, y2: 0.35 }, [[0, '#b4c9ba'], [0.18, '#9cb6a4'], [0.75, '#8dab96'], [1, '#7b9985']])),
      v('M7 ' + H * 0.06 + 'Q5 ' + H * 0.05 + ' 9 ' + H * 0.045 + 'H34L16 ' + H * 0.52 + 'Q9 ' + H * 0.6 + ' 7 ' + H * 0.5 + 'z', '#fff', { opacity: 0.13 }),
      lijn('M1.4 7V' + (H - 7), '#fff', 0.7, { opacity: 0.6 }), lijn('M7 ' + (H - 1) + 'H93', INKT, 0.7, { opacity: 0.2 }));
    return svg;
  }
  /** De binnenkant van de deur met drie vakken. De randjes vóór de flessen zijn een eigen laag, die komt over de producten heen. */
  function deurBinnen(m, H) {
    const svg = blad(H, 'deur-tekening');
    svg.append(rh(0.3, 0.3, 99.4, H - 0.6, 6, '#8fab98'), rh(3, 3, 94, H - 6, 4, '#c9c7ba'), rh(4.4, 4.4, 91.2, H - 8.8, 3.2, verloop(svg, 'linearGradient', RECHTS, [[0, '#f1edde'], [0.5, '#faf7ea'], [1, '#e9e5d4']])),
      rh(8, 8, 84, H - 16, 3, '#f5f1e2'), lijn('M8.500 11V' + (H - 11), INKT, 0.3, { opacity: 0.14 }));
    m.deur.forEach(function (d) { svg.append(v('M9 ' + (d.y - 2.5) + 'H91L93 ' + d.y + 'H7z', '#e2decb'), rh(7, d.y, 86, 1.6, 0.4, '#d5d1bd')); });
    return svg;
  }
  function deurRand(m, H) {
    const svg = blad(H, 'deur-tekening randjes');
    m.deur.forEach(function (d) { svg.append(rh(7, d.y - d.hoog * 0.26, 86, d.hoog * 0.26 + 1.6, 1.2, '#e4f0ea', { opacity: 0.55 }), rh(7, d.y - d.hoog * 0.26, 86, 1, 0.5, '#fff', { opacity: 0.9 }), lijn('M7.500 ' + (d.y + 1.6) + 'H92.500', INKT, 0.35, { opacity: 0.2 })); });
    return svg;
  }

  /** De doorzichtige voorkant van de groentelade, met een uitgespaarde greep. B bij h. */
  function ladeVoor(h) {
    const svg = blad(h, 'lade-tekening', 90);
    svg.append(rh(0.3, 0.3, 89.4, h - 0.6, 2, '#e6f1ea', { opacity: 0.5 }), rh(0.3, 0.3, 89.4, 4.2, 1.6, '#f6faf6', { opacity: 0.95 }), rh(31, 1.1, 28, 2.6, 1.3, '#8fab98'), rh(31, 1.1, 28, 1, 0.5, INKT, { opacity: 0.25 }),
      v('M4 7L20 7L10 ' + (h - 4) + 'L4 ' + (h - 4) + 'z', '#fff', { opacity: 0.28 }), vorm('rect', { x: 0.5, y: 0.5, width: 89, height: h - 1, rx: 2, fill: 'none', stroke: '#9dbcab', 'stroke-width': 0.6 }));
    return svg;
  }

  /** De bak van de lade als hij openstaat: je kijkt er schuin van boven in. */
  function ladeBak(h) {
    const svg = blad(h, 'lade-tekening bak', 90);
    const t = h * 0.16;
    svg.append(v('M0 ' + h + 'V' + h * 0.6 + 'L5 ' + t + 'H85L90 ' + h * 0.6 + 'V' + h + 'z', '#cddbd1'),
      v('M5 ' + t + 'H85L79 ' + h * 0.8 + 'H11z', verloop(svg, 'linearGradient', OMLAAG, [[0, '#dbe6de'], [1, '#f3f7f2']])),
      v('M5 ' + t + 'L11 ' + h * 0.8 + 'L0 ' + h + 'V' + h * 0.6 + 'z', '#bccdc1'), v('M85 ' + t + 'L79 ' + h * 0.8 + 'L90 ' + h + 'V' + h * 0.6 + 'z', '#c6d5ca'), lijn('M0 ' + h * 0.6 + 'L5 ' + t + 'H85L90 ' + h * 0.6, '#fff', 0.8));
    return svg;
  }

  function vriezer(m) {
    const svg = blad(m.H, 'kast-tekening');
    svg.append(romp(svg, m.H, SALIE), rh(3.4, 3.4, 93.2, m.onder - 1.6, 3, '#d3d1c4'), rh(4.2, 4.2, 91.6, m.onder - 3.2, 2.4, '#b9b8ab'),
      binnen(svg, m, { achter: '#eef4f3', zij: '#d5e0df', hoek: '#e2ebea', licht: '#ecf3f2', top: '#dde7e6', bodem: '#e3ecea' }),
      v('M11 ' + (m.boven + 0.6) + 'h78v2.600c-5 2-8-.5-13 .4s-9 2.600-15 .8-10-.6-16 1-11 .4-16-.6-12 1.800-18 .2z', '#fff', { opacity: 0.8 }));
    return svg;
  }
  /** De bak van één vriezerlade: doorzichtig, met een rand en een greep. */
  function vriesbak(m) {
    const svg = blad(m.H, 'kast-tekening bakken');
    Object.keys(m.rijen).forEach(function (z) {
      const r = m.rijen[z];
      const h = r.hoog * 0.5;
      svg.append(rh(6.5, r.y - h, 87, h - 1, 2, '#dcebec', { opacity: 0.55 }), rh(6.5, r.y - h, 87, 3.6, 1.5, '#f8fcfb', { opacity: 0.95 }), rh(38, r.y - h + 0.9, 24, 2, 1, '#9db9bb'), rh(6.5, r.y - 1, 87, 1.2, 0.5, INKT, { opacity: 0.14 }));
    });
    return svg;
  }

  function voorraadkast(m) {
    const svg = blad(m.H, 'kast-tekening');
    const HOUT = { achter: '#f6efdc', zij: '#cfa873', hoek: '#dcbb8b', licht: '#e6c99d', top: '#c79d66', bodem: '#e0c092' };
    svg.append(rh(4, m.H - 6, 7, 5.5, 1, '#8a5f33'), rh(89, m.H - 6, 7, 5.5, 1, '#8a5f33'),
      rh(0.3, 0.3, 99.4, m.H - 5.5, 2.5, verloop(svg, 'linearGradient', RECHTS, [[0, '#e0bb86'], [0.08, '#d3a869'], [0.92, '#c99b5b'], [1, '#aa7c42']])),
      lijn('M2.200 12q.8 30 0 60M97.600 30q-.8 30 0 70', '#a87940', 0.35, { opacity: 0.6 }), binnen(svg, m, HOUT));
    Object.keys(m.rijen).forEach(function (z) {
      const y = m.rijen[z].y;
      const a = m.achter(y);
      const l = 50 - 45 * DIEP;
      svg.append(groep([v('M5 ' + y + 'L' + l + ' ' + a + 'H' + (100 - l) + 'L95 ' + y + 'z', a < y ? '#e3c596' : '#b98d54'), rh(5, y, 90, 2.4, 0.3, '#d2a667'), rh(5, y, 90, 0.5, 0.2, '#f0d8ae'), rh(5, y + 2.4, 90, 1.8, 0, INKT, { opacity: 0.08 })], { class: 'houtplank' }));
    });
    return svg;
  }

  /** Het kleine koelkastje bij de naam van de app en op lege plekken. */
  function merk() {
    const svg = vorm('svg', { viewBox: '0 0 30 40', class: 'merkteken', 'aria-hidden': 'true', focusable: 'false' });
    svg.append(rh(5, 36, 4, 3, 1, INKT), rh(21, 36, 4, 3, 1, INKT), rh(2, 1, 26, 36, 6, '#91ad99'), lijn('M2 14.500h26', INKT, 1.6), lijn('M7.500 6.500v4.500M7.500 18.500v7', INKT, 2.200), ov(21, 7.800, 2.400, 2.400, '#c4472d'));
    return svg;
  }

  FE.schermen.tekenkast = { maten, koelkast, deurVoor, deurBinnen, deurRand, ladeVoor, ladeBak, vriezer, vriesbak, voorraadkast, merk };
})(FE);
