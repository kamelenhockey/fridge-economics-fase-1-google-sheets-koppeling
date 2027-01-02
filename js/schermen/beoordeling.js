/* "Hoe was het?" na een maaltijd, en het scherm "Wat heb ik van jou geleerd?" met de maaltijden die erachter zitten. */
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { levend, schakel, uitklap } = FE.schermen.velden;
  const { leren } = FE.plan;
  const { oordelen, weekmenu } = FE.gegevens;
  const TEKST = new Map(leren.OORDELEN.map(function (x) { return [x[0], x[1]]; }));
  const REDEN = new Map(leren.REDENEN);
  const OVER = { heerlijk: 0, lekker: 0.14, prima: 0.34, liever: 0.66, nooit: 1 }; // zoveel ligt er nog op je bord
  const hoofd = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  const klein = function (t) { return t.charAt(0).toLowerCase() + t.slice(1); };
  const wacht = new Map(); // maaltijd → true: je koos "nooit meer", en de app vraagt of dat klopt

  const NS = 'http://www.w3.org/2000/svg';
  function vorm(naam, e) { const x = document.createElementNS(NS, naam); Object.keys(e).forEach(function (k) { x.setAttribute(k, e[k]); }); return x; }
  /** Een bord dat leger is naarmate je het lekkerder vond. */
  function bord(oordeel) {
    const s = vorm('svg', { viewBox: '0 0 32 32', class: 'oordeel-bord', 'aria-hidden': 'true', focusable: 'false' });
    s.append(vorm('circle', { cx: 16, cy: 16, r: 15, class: 'bord-rand' }), vorm('circle', { cx: 16, cy: 16, r: 10.5, class: 'bord-vlak' }));
    const deel = OVER[oordeel];
    if (deel >= 1) s.append(vorm('circle', { cx: 16, cy: 16, r: 9, class: 'bord-eten' }));
    else if (deel) {
      const h = Math.PI * 2 * deel;
      const punt = function (a) { return (16 + 9 * Math.sin(a)).toFixed(2) + ' ' + (16 - 9 * Math.cos(a)).toFixed(2); };
      s.append(vorm('path', { d: 'M16 16 L' + punt(-h / 2) + ' A9 9 0 ' + (deel > 0.5 ? 1 : 0) + ' 1 ' + punt(h / 2) + ' Z', class: 'bord-eten' }));
    }
    return s;
  }

  /** Voert uit, en tekent alles opnieuw. f(stand) → wijzigingen */
  async function doe(app, f, teken) {
    const ok = await app.wijzig(function (blad) { const l = f(blad.stand); return l.length ? blad.voerUit(l) : null; });
    if (teken) teken();
    return ok;
  }

  /**
   * De vraag bij één gegeten maaltijd. record: de bereiding of het restje. teken: tekent het scherm eromheen opnieuw.
   * o: { overslaan } toont een knop om het hierbij te laten
   */
  function blok(app, record, teken, o) {
    const stand = app.blad().stand;
    const id = record.recordId;
    const m = oordelen.maaltijd(stand, id);
    if (!m) return null;
    const r = oordelen.van(stand, id);
    const nu = r ? r.velden.oordeel : null;
    const redenen = r ? r.velden.redenen || [] : [];
    const vraagt = wacht.has(id);
    const zet = function (oordeel, l) { wacht.delete(id); return doe(app, function (s) { return oordelen.bewaar(s, id, oordeel, l); }, teken); };
    const kies = function (x) {
      if (x === nu && !vraagt) return;
      if (x === 'nooit' && m.receptId) { wacht.set(id, true); teken(); return; }
      zet(x, redenen);
    };
    return el('section', { class: 'oordeelvraag', 'aria-label': 'Hoe was het?', 'data-oordeel': id },
      el('h3', null, 'Hoe was het?'),
      r || vraagt ? null : el('p', { class: 'klein' }, 'Beantwoorden hoeft niet. Het kan later ook nog, bij Mijn weken.'),
      el('div', { class: 'oordeelrij', role: 'group', 'aria-label': 'Hoe was ' + m.naam + '?' }, leren.OORDELEN.map(function (x) {
        return el('button', { type: 'button', 'aria-pressed': String(vraagt ? x[0] === 'nooit' : x[0] === nu), 'data-focus': 'vond-' + x[0], onclick: function () { kies(x[0]); } }, bord(x[0]), el('span', null, x[1]));
      })),
      vraagt ? el('div', { class: 'kader', role: 'alert' }, el('p', null, 'We stellen ' + klein(m.naam) + ' dan nooit meer voor. Dat geldt alleen voor dit gerecht. De ingrediënten blijven gewoon meedoen.'), el('div', { class: 'knoppen' },
        knop('Blokkeer dit gerecht', 'hoofd', async function () { if (await zet('nooit', redenen)) toast(m.naam + ' komt niet meer in je voorstellen'); }, { 'data-focus': 'nooit-ja' }),
        knop('Toch niet', '', function () { wacht.delete(id); teken(); }, { 'data-focus': 'nooit-nee' }))) : null,
      r && !vraagt ? [el('div', null, el('p', { class: 'klein', id: 'waarom-oordeel' }, 'Was er iets? Dat hoeft niet.'), el('div', { class: 'redenrij', role: 'group', 'aria-labelledby': 'waarom-oordeel' }, leren.REDENEN.map(function (x) {
        const aan = redenen.indexOf(x[0]) !== -1;
        return el('button', { type: 'button', 'aria-pressed': String(aan), 'data-focus': 'reden-' + x[0], onclick: function () { zet(nu, aan ? redenen.filter(function (y) { return y !== x[0]; }) : redenen.concat(x[0])); } }, x[1]);
      }))), redenen.indexOf('portie') !== -1 && m.receptId ? portie(app, m, teken) : null, gevolgzin(stand, m, nu, redenen),
        el('div', { class: 'knoppen' }, knop('Verwijder beoordeling', 'tekst klein', async function () { if (await doe(app, function (s) { return oordelen.wis(s, r.recordId); }, teken)) toast('Je beoordeling is weg', 'Zet terug', function () { doe(app, function (s) { return oordelen.bewaar(s, id, nu, redenen); }, function () { app.toon(); teken(); }); }); }, { 'data-focus': 'oordeel-weg' }),
          knop('Wat heb ik van jou geleerd?', 'tekst klein', function () { open(app, teken); }, { 'data-focus': 'naar-geleerd' }))] : null,
      !r && !vraagt && o && o.overslaan ? el('div', { class: 'knoppen' }, knop('Sla over', 'tekst', o.overslaan, { 'data-focus': 'oordeel-over' })) : null);
  }

  /** Zegt in één zin wat je antwoord doet. */
  function gevolgzin(stand, m, oordeel, redenen) {
    const t = !oordelen.leertMee(stand) ? 'Bewaard. Leren van je beoordelingen staat uit.'
      : oordeel === 'nooit' ? 'Bewaard. Dit gerecht stellen we niet meer voor.'
        : oordeel === 'liever' && redenen.length && redenen.every(function (x) { return ['afwas', 'werk', 'portie'].indexOf(x) !== -1; }) ? 'Bewaard. Dit zegt niets over je smaak' + (redenen.indexOf('afwas') !== -1 || redenen.indexOf('werk') !== -1 ? '. We schatten ' + [redenen.indexOf('afwas') !== -1 ? 'de afwas' : null, redenen.indexOf('werk') !== -1 ? 'het werk' : null].filter(Boolean).join(' en ') + ' van dit gerecht voortaan hoger in' : '') + '.'
          : oordeel === 'prima' ? 'Bewaard. Dit verandert niets aan je voorstellen.' : 'Bewaard. Dit gerecht krijgt voortaan ' + (oordeel === 'liever' ? 'minder' : 'meer') + ' voorrang.';
    return el('p', { class: 'klein', role: 'status' }, t);
  }

  /** Te kleine portie: een voorstel met de meerprijs. Er verandert pas iets als je ja zegt. */
  function portie(app, m, teken) {
    const b = app.voorstel.basis();
    const r = b.ctx.zoek(m.receptId, m.receptversie || 1, null);
    if (!r) return null;
    const aan = oordelen.groot(b.stand).some(function (x) { return x.id === m.receptId; });
    const zet = function (x) { return function () { return doe(app, function (s) { return oordelen.zetGroter(s, m.receptId, m.naam, x); }, teken); }; };
    if (aan) return el('div', { class: 'kader' }, el('p', null, 'Je maakt voortaan een kwart meer van dit gerecht.'), knop('Terug naar de gewone portie', 'tekst', zet(false), { 'data-focus': 'portie-terug' }));
    const n = b.plan ? b.plan.eters : b.ctx.profiel.eters;
    const p = oordelen.meerprijs(r, n, b.ctx);
    return el('div', { class: 'kader' }, el('p', null, 'Volgende keer een kwart meer maken? ', p.cent == null ? 'Wat dat extra kost weten we niet: de prijs van ' + p.onbekend.slice(0, 2).join(' en ').toLowerCase() + ' is onbekend.' : 'Dat kost voor ' + n + (n === 1 ? ' persoon' : ' personen') + ' ongeveer ' + geld.alsEuro(p.cent) + ' meer.'),
      el('p', { class: 'klein' }, 'Dit geldt elke keer dat je dit gerecht plant, ook voor maaltijden die al klaarstaan in je weekmenu.'),
      knop('Maak voortaan een kwart meer', '', zet(true), { 'data-focus': 'portie-ja' }));
  }

  /** Een eigen venster met de vraag, voor een maaltijd van eerder. */
  function vraag(app, maaltijdId, klaar) {
    const w = levend(function () {
      const r = app.blad().stand.records.get(maaltijdId);
      if (!r || r.verwijderd) return null;
      return { titel: r.velden.naam, delen: [el('p', { class: 'klein' }, (r.recordType === 'gegeten' ? 'Restje gegeten op ' : 'Gekookt op ') + datum.lang(r.velden.datum) + '.'), blok(app, r, function () { w.teken(); })] };
    }, { bijSluiten: function () { app.toon(); if (klaar) klaar(); } });
  }
  /** Een kleine knop met je oordeel, of de vraag als je nog niets zei. */
  function knopje(app, maaltijdId, naam, klaar) {
    const r = oordelen.van(app.blad().stand, maaltijdId);
    return knop(r ? TEKST.get(r.velden.oordeel) || 'Beoordeeld' : 'Hoe was het?', 'tekst klein', function () { vraag(app, maaltijdId, klaar); }, { 'data-focus': 'vraag-' + maaltijdId, 'aria-label': r ? naam + ': ' + TEKST.get(r.velden.oordeel) + '. Wijzig je beoordeling' : 'Hoe was ' + naam + '?' });
  }

  // ---------- Wat heb ik van jou geleerd? ----------

  function open(app, klaar) {
    let wis = false;
    const w = levend(function () {
      const stand = app.blad().stand;
      const aan = oordelen.leertMee(stand);
      const lijst = oordelen.lijst(stand);
      const per = new Map(lijst.map(function (x) { return [x.id, x]; }));
      const weg = oordelen.geblokkeerd(stand);
      const groot = oordelen.groot(stand);
      const g = oordelen.gevolgen(stand, weekmenu.profiel(stand).voorkeur).gevolgen.filter(function (x) { return !(x.soort === 'recept' && weg.some(function (y) { return y.id === x.waarde; })); });
      const gerecht = g.filter(function (x) { return ['recept', 'afwas', 'werk'].indexOf(x.soort) !== -1; });
      const breed = g.filter(function (x) { return gerecht.indexOf(x) === -1; });
      const teken = function () { w.teken(); };
      return { titel: 'Wat heb ik van jou geleerd?', delen: [
        el('div', { class: 'formulier' }, schakel('Leer van mijn beoordelingen', aan, function (x) { doe(app, function (s) { return weekmenu.zetProfiel(s, { leren: x }); }, teken); }, 'leren')),
        el('p', { class: 'klein' }, (aan ? 'Je beoordelingen wegen licht mee in je voorstellen. ' : 'Je beoordelingen tellen nu niet mee. Ze blijven wel bewaard. ') + 'Wat je zelf instelt gaat altijd voor. Alles wordt op dit apparaat uitgerekend.'),
        !lijst.length ? el('p', { class: 'kader' }, 'Nog niets. Zeg na een maaltijd hoe het was, dan zie je hier wat de app daaruit opmaakt.') : null,
        gerecht.length ? el('section', { class: 'geleerd' }, el('h3', null, 'Over gerechten'), el('ul', null, gerecht.map(function (x) { return gevolg(x, per, aan); }))) : null,
        lijst.length ? el('section', { class: 'geleerd' }, el('h3', null, 'Over je smaak'), breed.length ? el('ul', null, breed.map(function (x) { return gevolg(x, per, aan); }))
          : el('p', null, 'Nog geen conclusie. Daarvoor zijn minstens drie verschillende gerechten nodig die dezelfde kant op wijzen.')) : null,
        weg.length ? el('section', { class: 'geleerd' }, el('h3', null, 'Nooit meer voorstellen'), el('ul', null, weg.map(function (x) {
          return el('li', { 'data-geblokkeerd': x.id }, el('p', null, el('strong', null, x.naam)), knop('Mag weer', '', async function () { if (await doe(app, function (s) { return weekmenu.zetSmaak(s, 'recept', x.id, x.naam, 'prima', null); }, teken)) toast(x.naam + ' mag weer in je voorstellen'); }, { 'data-focus': 'mag-' + x.id, 'aria-label': x.naam + ' mag weer' }));
        }))) : null,
        groot.length ? el('section', { class: 'geleerd' }, el('h3', null, 'Een kwart meer'), el('ul', null, groot.map(function (x) {
          return el('li', { 'data-groot': x.id }, el('p', null, el('strong', null, x.naam)), knop('Gewone portie', '', function () { doe(app, function (s) { return oordelen.zetGroter(s, x.id, x.naam, false); }, teken); }, { 'data-focus': 'gewoon-' + x.id, 'aria-label': x.naam + ' weer in de gewone portie' }));
        }))) : null,
        lijst.length ? uitklap('geleerd-alles', 'Al je beoordelingen', lijst.length + (lijst.length === 1 ? ' maaltijd' : ' maaltijden'), el('ul', { class: 'geleerd-lijst' }, lijst.map(function (x) {
          return el('li', { 'data-beoordeling': x.maaltijdId }, el('p', null, el('strong', null, x.naam), el('small', null, datum.kort(x.datum) + ', ' + klein(TEKST.get(x.oordeel) || x.oordeel) + redentekst(x))), knop('Wijzig', 'tekst', function () { vraag(app, x.maaltijdId, teken); }, { 'data-focus': 'wijzig-' + x.maaltijdId, 'aria-label': 'Wijzig je beoordeling van ' + x.naam }));
        }))) : null,
        lijst.length || g.length || groot.length ? wis ? el('div', { class: 'kader', role: 'alert' }, el('p', null, 'Al je beoordelingen verdwijnen, op al je gekoppelde apparaten. Blokkeringen en grotere porties die eruit kwamen ook. Je historie en wat je zelf instelde blijven staan.'), el('div', { class: 'knoppen' },
          knop('Wis alles', 'hoofd', async function () { wis = false; if (await doe(app, oordelen.wisAlles, teken)) toast('Alles wat de app van je leerde is weg'); }, { 'data-focus': 'wis-ja' }), knop('Toch niet', '', function () { wis = false; w.teken(); }, { 'data-focus': 'wis-nee' })))
          : knop('Wis alles wat je leerde', 'tekst', function () { wis = true; w.teken(); }, { 'data-focus': 'wis' }) : null
      ] };
    }, { bijSluiten: function () { app.toon(); if (klaar) klaar(); } });

    function redentekst(x) { return x.redenen.length ? ', ' + x.redenen.map(function (r) { return klein(REDEN.get(r) || r); }).join(', ') : ''; }
    function zin(x) {
      const meer = x.effect > 0;
      if (x.soort === 'recept') return [x.naam, meer ? 'krijgt iets meer voorrang' : 'krijgt minder voorrang'];
      if (x.soort === 'afwas') return [x.naam, 'geeft meer afwas dan we dachten. Je smaak verandert hierdoor niet'];
      if (x.soort === 'werk') return [x.naam, 'vraagt meer werk dan we dachten. Je smaak verandert hierdoor niet'];
      return [hoofd(x.naam), (meer ? 'lijk je lekker te vinden' : 'lijkt minder iets voor jou') + '. Dit weegt heel licht mee'];
    }
    function gevolg(x, per, aan) {
      const z = zin(x);
      const uit = x.staat !== 'telt' || !aan;
      const voorbeelden = x.voorbeelden.map(function (id) { return per.get(id); }).filter(Boolean);
      return el('li', { 'data-gevolg': x.sleutel, 'data-staat': aan ? x.staat : 'uit', class: uit ? 'telt-niet' : null },
        el('div', null, el('p', null, el('strong', null, z[0]), ' ' + z[1] + '.'),
          x.staat === 'zelf' ? el('p', { class: 'klein' }, 'Dit doet nu niets, want je hebt het zelf ingesteld.') : x.staat === 'genegeerd' ? el('p', { class: 'klein' }, 'Genegeerd. Dit telt niet mee.') : null,
          el('details', null, el('summary', { 'data-focus': 'vb-' + x.sleutel }, 'Waardoor denk je dat?'), el('ul', { class: 'punten' }, voorbeelden.map(function (v) { return el('li', null, v.naam + ', ' + datum.kort(v.datum) + ': ' + klein(TEKST.get(v.oordeel) || v.oordeel) + redentekst(v)); })))),
        x.staat === 'zelf' ? null : knop(x.staat === 'genegeerd' ? 'Herstel' : 'Negeer', '', function () { doe(app, function (s) { return oordelen.negeer(s, x.sleutel, x.naam, x.staat !== 'genegeerd'); }, function () { w.teken(); }); }, { 'data-focus': 'negeer-' + x.sleutel, 'aria-label': (x.staat === 'genegeerd' ? 'Herstel: ' : 'Negeer: ') + z[0] + ' ' + z[1] }));
    }
  }

  FE.schermen.beoordeling = { blok, vraag, knopje, open };
})(FE);
