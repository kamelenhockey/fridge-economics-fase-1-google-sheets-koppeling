/*
  Leren van wat je echt at. Alles wordt op dit apparaat uitgerekend uit je beoordelingen, en nooit opgeslagen of verstuurd.

  Twee stappen, allebei met een vaste grens:
  1. Het gerecht zelf. Het gemiddelde van je laatste drie beoordelingen verschuift de smaakscore hooguit 0,2.
  2. Een keuken, soort eten of smaak. Pas als minstens drie verschillende gerechten daarmee dezelfde kant op wijzen. Samen hooguit 0,1.
  Wat je zelf instelde gaat altijd voor: dan doet dit niets. Een afkeuring om de afwas, het werk of de portie zegt niets over je smaak.
*/
(function (FE) {
  'use strict';

  const { wensen } = FE.plan;
  const OORDELEN = [['heerlijk', 'Heerlijk, vaker maken', 0.2], ['lekker', 'Lekker', 0.1], ['prima', 'Prima', 0], ['liever', 'Liever niet meer', -0.2], ['nooit', 'Nooit meer voorstellen', -0.2]];
  const REDENEN = [['droog', 'Te droog'], ['flauw', 'Te flauw'], ['afwas', 'Te veel afwas'], ['werk', 'Te veel werk'], ['portie', 'Te kleine portie']];
  const PUNT = new Map(OORDELEN.map(function (x) { return [x[0], x[2]]; }));
  const PRAKTISCH = ['afwas', 'werk', 'portie'];
  const SOORTEN = { keuken: [0.06, wensen.KEUKENS], gerecht: [0.06, wensen.GERECHTEN], smaak: [0.04, wensen.SMAKEN] };
  const SAMEN = 0.1;      // alle kenmerken bij elkaar
  const GERECHTEN = 3;    // zoveel verschillende gerechten met hetzelfde kenmerk
  const LAATSTE = 3;      // zoveel beoordelingen tellen per gerecht
  const EXTRA = { afwas: 2, werk: 10 }; // twee dingen meer afwas, tien minuten meer werk

  /** Wat zegt deze beoordeling over je smaak? null als het alleen over afwas, werk of de portie ging. */
  function smaakpunt(x) {
    const p = PUNT.get(x.oordeel);
    if (p == null) return null;
    return p < 0 && x.redenen.length && x.redenen.every(function (r) { return PRAKTISCH.indexOf(r) !== -1; }) ? null : p;
  }
  /** Te droog of te flauw gaat over dit ene recept, niet over de hele Italiaanse keuken. */
  function algemeen(x) { const p = smaakpunt(x); return p != null && p < 0 && x.redenen.length ? null : p; }
  function gemiddeld(l) { return l.reduce(function (n, x) { return n + x; }, 0) / l.length; }
  function opDag(a, b) { return a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : a.id < b.id ? 1 : -1; }

  /**
   * lijst: [{ id, datum, naam, receptId, familie, oordeel, redenen, kenmerken: { keuken: [id], gerecht: [id], smaak: [id] } }]
   * o: { voorkeur, negeer: Set van 'soort:waarde' }
   * → { recept, keuken, gerecht, smaak: { id: verschuiving }, afwas, werk: { receptId: extra }, gevolgen: [{ sleutel, soort, waarde, naam, effect, staat, voorbeelden }] }
   * staat: 'telt', 'genegeerd' of 'zelf' (je stelde het zelf in, dus dit doet niets)
   */
  function bereken(lijst, o) {
    const uit = { recept: {}, keuken: {}, gerecht: {}, smaak: {}, afwas: {}, werk: {}, gevolgen: [] };
    const negeer = (o && o.negeer) || new Set();
    const voorkeur = (o && o.voorkeur) || wensen.LEEG.voorkeur;
    const op = lijst.slice().sort(opDag);
    const zet = function (soort, waarde, naam, effect, voorbeelden, zelf) {
      const sleutel = soort + ':' + waarde;
      const staat = negeer.has(sleutel) ? 'genegeerd' : zelf ? 'zelf' : 'telt';
      if (staat === 'telt') uit[soort][waarde] = effect;
      uit.gevolgen.push({ sleutel: sleutel, soort: soort, waarde: waarde, naam: naam, effect: effect, staat: staat, voorbeelden: voorbeelden.map(function (x) { return x.id; }) });
    };

    const per = new Map();
    op.forEach(function (x) { if (!per.has(x.receptId)) per.set(x.receptId, []); per.get(x.receptId).push(x); });
    per.forEach(function (alles, id) {
      const l = alles.filter(function (x) { return smaakpunt(x) != null; }).slice(0, LAATSTE);
      const n = l.length ? gemiddeld(l.map(smaakpunt)) : 0;
      const zelf = voorkeur.recept[id] || (/^gerecht:/.test(id) && voorkeur.recept[id.split(':').slice(0, 2).join(':')]);
      if (Math.abs(n) > 1e-9) zet('recept', id, alles[0].naam, n, l, !!zelf);
      // De laatste keer telt: zeg je daarna dat het meeviel, dan is het gevolg weg.
      ['afwas', 'werk'].forEach(function (r) { if (alles[0].redenen.indexOf(r) !== -1) zet(r, id, alles[0].naam, EXTRA[r], [alles[0]], false); });
    });

    Object.keys(SOORTEN).forEach(function (soort) {
      const groepen = new Map();
      op.forEach(function (x) {
        if (algemeen(x) == null) return;
        x.kenmerken[soort].forEach(function (k) { if (!SOORTEN[soort][1][k]) return; if (!groepen.has(k)) groepen.set(k, []); groepen.get(k).push(x); });
      });
      Array.from(groepen.keys()).sort().forEach(function (k) {
        const l = groepen.get(k);
        const families = new Map(); // hetzelfde gerecht telt één keer, hoe vaak je het ook at
        l.forEach(function (x) { if (!families.has(x.familie)) families.set(x.familie, []); families.get(x.familie).push(algemeen(x)); });
        const s = Array.from(families.values()).map(gemiddeld);
        const plus = s.filter(function (n) { return n > 1e-9; }).length;
        const min = s.filter(function (n) { return n < -1e-9; }).length;
        const meest = Math.max(plus, min);
        if (meest < GERECHTEN || Math.min(plus, min) * 5 > s.length) return;
        zet(soort, k, SOORTEN[soort][1][k], (plus > min ? 1 : -1) * SOORTEN[soort][0], l.filter(function (x) { return algemeen(x) * (plus > min ? 1 : -1) > 0; }), !!voorkeur[soort][k]);
      });
    });
    return uit;
  }

  /** Zoveel verschuift de smaakscore van dit gerecht. Stelde je zelf iets in voor dit gerecht, dan gaat dat voor. → { recept, algemeen, som } */
  function verschuiving(r, profiel) {
    const g = profiel.geleerd;
    const niets = { recept: 0, algemeen: 0, som: 0 };
    if (!g || wensen.oordeel(r, profiel.voorkeur)) return niets;
    const eigen = g.recept[r.id] || 0;
    let n = g.keuken[r.keuken] || 0;
    r.gerecht.forEach(function (k) { n += g.gerecht[k] || 0; });
    r.smaken.forEach(function (k) { n += g.smaak[k] || 0; });
    n = Math.max(-SAMEN, Math.min(SAMEN, n));
    return { recept: eigen, algemeen: n, som: eigen + n };
  }
  /** Extra afwas of werk, alleen voor het gerecht waar je dat zelf over zei. */
  function erbij(r, profiel, soort) { return (profiel.geleerd && profiel.geleerd[soort][r.id]) || 0; }

  FE.plan.leren = { OORDELEN, REDENEN, bereken, verschuiving, erbij, SAMEN, GERECHTEN };
})(FE);
