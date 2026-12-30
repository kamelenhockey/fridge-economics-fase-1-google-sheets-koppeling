/*
  De keuken: welke apparaten en welk gerei de recepten kunnen vragen, met een kleine lijntekening.
  Bij pannen, schalen en de airfryer telt hoeveel porties erin passen. vervangt: hiervoor mag je dit ook gebruiken.
*/
(function (FE) {
  'use strict';

  // tekening: paden in een vak van 48 bij 48
  const SPULLEN = [
    { id: 'kookplaat', naam: 'Kookplaat', groep: 'apparaat', tel: 'pitten', max: 6, tekening: 'M6 12h36v26H6zM16 20a4 4 0 1 0 .1 0M32 20a4 4 0 1 0 .1 0M16 33h.1M32 33h.1' },
    { id: 'oven', naam: 'Oven', groep: 'apparaat', tekening: 'M8 6h32v36H8zM8 15h32M13 20h22v16H13zM14 10.500h.1M20 10.500h.1M30 10.500h5' },
    { id: 'magnetron', naam: 'Magnetron', groep: 'apparaat', tekening: 'M5 12h38v24H5zM9 16h22v16H9zM36 18h3M36 23h3M37.500 30a1.500 1.500 0 1 0 .1 0M10 36v3M38 36v3' },
    { id: 'airfryer', naam: 'Airfryer', groep: 'apparaat', porties: true, tekening: 'M12 8q12-5 24 0l3 28q0 5-5 5H14q-5 0-5-5zM11 22h26M20 22v7h8v-7M20 13h8' },
    { id: 'grill', naam: 'Grill', groep: 'apparaat', tekening: 'M7 16h34v8a14 8 0 0 1-34 0zM14 16v11M21 16v14M28 16v14M35 16v11M16 32l-4 9M32 32l4 9' },
    { id: 'blender', naam: 'Blender', groep: 'apparaat', tekening: 'M14 7h20l-3 23H17zM16 30h16l2 11H14zM33 11h5v11h-6M18 4h12M22 36h4M16 15h7' },
    { id: 'staafmixer', naam: 'Staafmixer', groep: 'apparaat', tekening: 'M20 4h8l1 15h-10zM22 19v14h4V19M17 41q0-8 7-8t7 8zM24 9v4' },
    { id: 'keukenmachine', naam: 'Keukenmachine', groep: 'apparaat', tekening: 'M12 12h22v18H12zM8 30h30v11H8zM19 5h8v7M34 16h5v9h-5M15 36h6M23 17v9M18 21l10 1' },
    { id: 'rijstkoker', naam: 'Rijstkoker', groep: 'apparaat', porties: true, tekening: 'M8 18h32v14q0 8-8 8H16q-8 0-8-8zM10 18q3-9 14-9t14 9M24 9V6M4 22h4M40 22h4M20 32h8' },
    { id: 'tosti-ijzer', naam: 'Tosti-ijzer', groep: 'apparaat', tekening: 'M6 26h30v5H6zM6 34h30v5H6zM36 28h8M36 36h8M9 26q12-9 24 0M12 39v3M30 39v3' },
    { id: 'kookpan', naam: 'Kookpan', groep: 'gerei', porties: true, max: 4, pan: true, tekening: 'M9 18h26v18q0 4-4 4H13q-4 0-4-4zM35 22h9M7 18h30M14 13q8-5 16 0M22 11V8' },
    { id: 'koekenpan', naam: 'Koekenpan', groep: 'gerei', porties: true, max: 3, pan: true, tekening: 'M4 24h26v3q0 7-7 7H11q-7 0-7-7zM30 26l15-6M10 19q1-3 0-6M17 19q1-3 0-6M24 19q1-3 0-6' },
    { id: 'wok', naam: 'Wok', groep: 'gerei', porties: true, pan: true, tekening: 'M4 20h30q0 17-15 17T4 20zM34 21l11-5M12 37h14M10 15q8-6 17 0' },
    { id: 'hapjespan', naam: 'Hapjespan', groep: 'gerei', porties: true, max: 2, pan: true, tekening: 'M5 21h28v11q0 4-4 4H9q-4 0-4-4zM33 24h12M3 21h32M9 17q10-6 20 0M19 14v-3' },
    { id: 'grote-pan', naam: 'Grote pan', groep: 'gerei', porties: true, pan: true, tekening: 'M9 15h30v22q0 5-5 5H14q-5 0-5-5zM4 20h5M39 20h5M7 15h34M12 10q12-6 24 0M24 7V4' },
    { id: 'ovenschaal', naam: 'Ovenschaal', groep: 'gerei', porties: true, max: 3, tekening: 'M8 18h32l-3 17q0 2-2 2H13q-2 0-2-2zM3 18h42M15 13q1-3 0-6M24 13q1-3 0-6M33 13q1-3 0-6' },
    { id: 'bakplaat', naam: 'Bakplaat', groep: 'gerei', porties: true, tekening: 'M4 30l6-14h28l6 14zM4 30v4h40v-4M16 22h.1M24 21h.1M32 22h.1M20 26h.1M29 26h.1' },
    { id: 'vergiet', naam: 'Vergiet', groep: 'gerei', tekening: 'M7 17h34q0 18-17 18T7 17zM3 17h42M17 39h14M16 22h.1M22 22h.1M28 22h.1M33 22h.1M19 28h.1M25 28h.1M30 28h.1' },
    { id: 'rasp', naam: 'Rasp', groep: 'gerei', tekening: 'M15 15h18l5 27H10zM18 15q0-10 6-10t6 10M18 22h3M26 22h3M17 28h3M25 28h3M16 34h3M24 34h3M31 34h2' },
    { id: 'garde', naam: 'Garde', groep: 'gerei', tekening: 'M24 28v15M24 28q-11-12 0-23 11 11 0 23M24 28q-5-12 0-23 5 11 0 23M22 34h4' },
    { id: 'maatbeker', naam: 'Maatbeker', groep: 'gerei', tekening: 'M9 9h25l-3 31H13zM9 9L5 6M33 14h8v15h-9M14 18h7M15 25h6M16 32h5' },
    { id: 'weegschaal', naam: 'Weegschaal', groep: 'gerei', tekening: 'M9 8h30M12 8q0 8 12 8t12-8M10 20h28l3 21H7zM24 26a6 6 0 1 0 .1 0M24 32l3-3' },
    { id: 'mes', naam: 'Mes', groep: 'gerei', tekening: 'M5 27L31 8q5 10-7 18L9 32zM24 26l13 13q3 3 5 0t0-5L29 21' },
    { id: 'snijplank', naam: 'Snijplank', groep: 'gerei', tekening: 'M9 14h30v26H9zM20 14V6h8v8M24 10h.1M15 22h18M15 28h18M15 34h10' }
  ];
  const PER_ID = new Map(SPULLEN.map(function (s) { return [s.id, s]; }));
  // Voor deze vraag mag je ook dit gebruiken, als het vrij is.
  const VERVANGT = { kookpan: ['grote-pan', 'hapjespan'], koekenpan: ['hapjespan', 'wok'], hapjespan: ['wok', 'grote-pan'], wok: ['koekenpan', 'hapjespan'], 'grote-pan': ['kookpan'] };
  const KLEIN = 2;
  const GROOT = { airfryer: 4, rijstkoker: 6, kookpan: 4, koekenpan: 4, wok: 4, hapjespan: 5, 'grote-pan': 8, ovenschaal: 6, bakplaat: 6 };

  function set(lijst) {
    const uit = {};
    lijst.forEach(function (x) {
      const s = PER_ID.get(x[0]);
      uit[x[0]] = { aantal: x[1], porties: s.porties ? (x[2] === 'klein' ? KLEIN : GROOT[x[0]]) : null };
    });
    return uit;
  }
  /** Zonder eigen keuze gaat de app hiervan uit. */
  const AANGENOMEN = set([['kookplaat', 4], ['oven', 1], ['magnetron', 1], ['kookpan', 2], ['koekenpan', 1], ['hapjespan', 1], ['wok', 1], ['grote-pan', 1],
    ['ovenschaal', 1], ['bakplaat', 1], ['vergiet', 1], ['rasp', 1], ['garde', 1], ['maatbeker', 1], ['weegschaal', 1], ['mes', 1], ['snijplank', 1]]);
  const STUDENT = set([['kookplaat', 2], ['magnetron', 1], ['kookpan', 1, 'klein'], ['koekenpan', 1, 'klein'], ['vergiet', 1], ['maatbeker', 1], ['mes', 1], ['snijplank', 1]]);

  FE.gegevens.spullen = { SPULLEN, PER_ID, VERVANGT, KLEIN, GROOT, AANGENOMEN, STUDENT };
})(FE);
