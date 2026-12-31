/*
  Gewone tekst lezen: je voorraad in één keer, en aanbiedingen die je van een winkelsite kopieert.
  Dit bestand bewaart niets. Elke regel komt eerst als invulbare regel op het scherm; pas daarna sla je op.
*/
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { normaal, zoek, TELWOORD, BREUK, VAAG, MAAT, VERPAKKING, GEWICHT } = FE.gegevens.woorden;

  const GETAL = '\\d+(?:[.,]\\d+)?';
  function getal(s) { return Number(s.replace(/^(\d{1,3})\.(\d{3})$/, '$1$2').replace(',', '.')); }
  function rond(x) { return Math.round(x * 1000) / 1000; }
  function net(s) { const t = s.replace(/\s+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); }

  // Bij deze producten weegt een milliliter ongeveer een gram. Alleen daar rekenen we de één als de ander, en dat zeggen we erbij.
  const ALS_WATER = ['Passata', 'Halfvolle melk', 'Halfvolle yoghurt', 'Kokosmelk', 'Magere kwark', 'Tomatenblokjes', 'Sojasaus'];
  function omzet(h, i) {
    const b = FE.reken.eenheden.BASIS[h.eenheid];
    if (!b || b[0] === i.eenheid || ALS_WATER.indexOf(i.naam) === -1 || ['g', 'ml'].indexOf(b[0]) === -1 || ['g', 'ml'].indexOf(i.eenheid) === -1) return null;
    const n = { aantal: rond(h.aantal * b[1]), eenheid: i.eenheid };
    return { hoeveelheid: n, uitleg: FE.kern.hoeveelheid.alsTekst(h) + ' telt als ' + FE.kern.hoeveelheid.alsTekst(n) + '.' };
  }

  // ---------- Voorraad ----------

  /** Knipt op regeleinden, puntkomma's en komma's. De komma in 0,5 of 1,25 blijft heel. */
  function knip(tekst) {
    return String(tekst || '').replace(/\u00a0/g, ' ').split(/\n|;|•|,(?!\d)|(?<!\d),|(?<=[^\d\s½¼¾]\s*),|\s+en\s+(?=\d|[½¼¾]|(?:een|twee|drie|vier|vijf|zes|halve|half)\s)/i).map(function (s) { return s.replace(/^\s*[-*–]\s+/, '').trim(); }).filter(Boolean);
  }

  /**
   * Eén stukje tekst → { bron, naam, ingredient, zeker, aantal | null, eenheid, uitleg | null }
   * aantal null betekent: onbekend. Dat mag je als onzeker opslaan.
   */
  function voorraadregel(bron, eigen) {
    let s = ' ' + bron.toLowerCase().replace(/[½¼¾⅓⅔]/g, function (c) { return ' ' + String(rond(BREUK[c])).replace('.', ',') + ' '; }).replace(/['’‘`´]/g, '').replace(/[()]/g, ' ').replace(/[×*]/g, ' x ').replace(/\s+/g, ' ').trim() + ' ';
    s = s.replace(/ (\d+) (0,\d+) /, function (m, a, b) { return ' ' + String(rond(Number(a) + getal(b))).replace('.', ',') + ' '; }); // 1 ½
    s = s.replace(/ (?:(\d+) )?(\d+)\/(\d+) /, function (m, a, b, c) { return ' ' + String(rond((a ? Number(a) : 0) + Number(b) / Number(c))).replace('.', ',') + ' '; }); // 1 1/2
    let inhoud = null;   // { aantal, eenheid } van één verpakking, of het geheel
    let keer = null;
    let verpakking = null;
    let vaag = false;
    const maten = Object.keys(MAAT).sort(function (a, b) { return b.length - a.length; }).join('|');
    const maat = function (n, m) { return { aantal: rond(getal(n) * MAAT[m][1]), eenheid: MAAT[m][0] }; };
    s = s.replace(new RegExp(' (?:van |a |à |per |met )?(' + GETAL + ') ?(' + maten + ')(?: per stuk| elk| elke)?(?= )', 'i'), function (m, n, e) { inhoud = maat(n, e.toLowerCase()); return ' '; });
    s = s.replace(new RegExp(' (' + GETAL + ') ?x(?= )'), function (m, n) { keer = getal(n); return ' '; });
    if (keer == null) s = s.replace(new RegExp(' (' + GETAL + ')(?= )'), function (m, n) { keer = getal(n); return ' '; });
    if (keer == null) s = s.replace(new RegExp(' (' + Object.keys(TELWOORD).join('|') + ')(?= )'), function (m, w) { keer = TELWOORD[w]; return ' '; });
    s = s.replace(/ (?:een|één)(?= )/, ' ');
    s = s.replace(new RegExp(' (' + VAAG.join('|') + ')(?= )'), function () { vaag = true; return ' '; });
    // Een halve kilo, een kwart liter
    if (!inhoud && keer != null) s = s.replace(new RegExp(' (' + maten + ')(?= )'), function (m, e) { inhoud = maat(String(keer).replace('.', ','), e); keer = null; return ' '; });
    s = s.replace(new RegExp(' (' + Object.keys(VERPAKKING).join('|') + ')(?= )'), function (m, w) { verpakking = VERPAKKING[w]; return ' '; });
    const naam = s.replace(/ (?:van|met|a|à|x|stuks?)(?= )/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[-.,:]+|[-.,:]+$/g, '').trim();
    const g = naam ? zoek(naam, eigen) || zoek(naam.replace(/^(?:ah|jumbo|albert heijn) /, ''), eigen) : null;
    const uit = { bron: bron, naam: g && g.zeker ? g.ingredient.naam : net(naam || bron), ingredient: g ? g.ingredient : null, zeker: !!g && g.zeker, aantal: null, eenheid: null, uitleg: null };
    const eigenEenheid = g && g.ingredient.eenheid;
    if (vaag) { uit.eenheid = eigenEenheid || 'stuks'; uit.uitleg = 'Hoeveel precies is niet duidelijk.'; }
    else if (inhoud) { uit.aantal = rond(inhoud.aantal * (keer == null ? 1 : keer)); uit.eenheid = inhoud.eenheid; }
    else if (verpakking && verpakking !== 'stuks') {
      uit.eenheid = eigenEenheid || verpakking;
      if (g) uit.uitleg = (keer == null ? 'Een' : FE.kern.hoeveelheid.getal(keer)) + ' ' + verpakking + ', maar hoeveel zit erin?'; else uit.aantal = keer == null ? 1 : keer;
    } else if (keer != null) {
      const per = GEWICHT[normaal(naam)];
      if (per) { uit.aantal = rond(per * keer); uit.eenheid = 'g'; } else { uit.aantal = keer; uit.eenheid = 'stuks'; }
    } else { uit.eenheid = eigenEenheid || 'stuks'; uit.uitleg = 'Je hebt geen hoeveelheid genoemd.'; }
    const om = uit.aantal != null && g ? omzet({ aantal: uit.aantal, eenheid: uit.eenheid }, g.ingredient) : null;
    if (om) { uit.aantal = om.hoeveelheid.aantal; uit.eenheid = om.hoeveelheid.eenheid; uit.let = om.uitleg; }
    // Kan dit ingrediënt niet in deze eenheid, dan vragen we het liever dan dat we iets verzinnen.
    if (uit.aantal != null && g && FE.reken.eenheden.naarBasis({ aantal: uit.aantal, eenheid: uit.eenheid }, g.ingredient) == null) {
      uit.uitleg = FE.kern.hoeveelheid.alsTekst({ aantal: uit.aantal, eenheid: uit.eenheid }) + ' kunnen we niet omrekenen naar ' + eigenEenheid + '.';
      uit.aantal = null; uit.eenheid = eigenEenheid;
    }
    if (g && !g.zeker) uit.uitleg = 'Bedoel je ' + g.ingredient.naam.toLowerCase() + '?' + (uit.uitleg ? ' ' + uit.uitleg : '');
    return uit;
  }
  function voorraad(tekst, eigen) { return knip(tekst).map(function (s) { return voorraadregel(s, eigen); }); }

  // ---------- Aanbiedingen ----------

  function euros(s) { const r = geld.leesPrijs(s); return r.ok ? r.cent : null; }
  const EURO = '(?:€ ?)?(\\d{1,3}(?:[.,]\\d{2})?|\\d{1,3},-)';
  const MET_EURO = '(?:€ ?(\\d{1,3}(?:[.,]\\d{1,2})?)|(\\d{1,3}[.,]\\d{2}))';

  /** De actie in een stukje tekst → { regel, tekst } of null. twijfel: er staat een actie, maar de voorwaarde is niet compleet. */
  function actie(t) {
    const s = t.toLowerCase().replace(/\u00a0/g, ' ').replace(/,-/g, ',00');
    let m;
    if ((m = /(\d+) ?\+ ?(\d+) ?gratis/.exec(s))) return { regel: { soort: 'gratis', betaal: +m[1], gratis: +m[2] }, stuk: m[0] };
    if ((m = /(?:2e|tweede|2de)(?: stuk)? halve ?prijs/.exec(s))) return { regel: { soort: 'tweede-halve-prijs' }, stuk: m[0] };
    if ((m = /(?:2e|tweede|2de)(?: stuk)? gratis/.exec(s))) return { regel: { soort: 'gratis', betaal: 1, gratis: 1 }, stuk: m[0] };
    if ((m = new RegExp('van ' + EURO + ' (?:voor|nu) ' + EURO).exec(s))) return { regel: { soort: 'vaste-prijs', cent: euros(m[2]) }, normaal: euros(m[1]), stuk: m[0] };
    if ((m = new RegExp('(?<![\\d.,])(\\d{1,2}) ?(?:stuks |pakken |verpakkingen |stapelen )?(?:voor|x) ?' + EURO).exec(s)) && +m[1] > 1) { const c = euros(m[2]); return c ? { regel: { soort: 'x-voor-y', stuks: +m[1], cent: c }, stuk: m[0] } : null; }
    if ((m = /(\d{1,2}(?:[.,]\d)?) ?% ?(?:korting)?/.exec(s))) return { regel: { soort: 'percentage', procent: Number(m[1].replace(',', '.')) }, stuk: m[0] };
    if ((m = new RegExp('(?:nu|voor|actieprijs|bonusprijs) (?:maar )?' + EURO).exec(s))) return { regel: { soort: 'vaste-prijs', cent: euros(m[1]) }, stuk: m[0] };
    if (/\b(?:gratis|korting|actie|bonus|voordeel)\b/.test(s)) return { regel: null, stuk: null };
    return null;
  }
  function inhoudVan(s) {
    const m = new RegExp('(' + GETAL + ') ?(kg|kilo|gram|gr|g|ml|cl|dl|liter|ltr|l|stuks|stuk|st)\\b', 'i').exec(s);
    if (!m) return null;
    const e = MAAT[m[2].toLowerCase()];
    return { inhoud: { aantal: rond(getal(m[1]) * e[1]), eenheid: e[0] }, stuk: m[0] };
  }
  function perEenheid(s) {
    const m = new RegExp(MET_EURO + ' ?(?:per|/) ?(kg|kilo|l|liter|stuk)\\b', 'i').exec(s);
    return m ? { cent: euros(m[1] || m[2]), per: { kg: 'kg', kilo: 'kg', l: 'l', liter: 'l', stuk: 'stuk' }[m[3].toLowerCase()], stuk: m[0] } : null;
  }
  const MAANDEN = { jan: 1, feb: 2, mrt: 3, maa: 3, apr: 4, mei: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, nov: 11, dec: 12 };
  /** "t/m 3 januari" of "28 dec t/m 3 jan" → { van, tm } met lege velden waar niets staat */
  function periodeVan(s, vandaag) {
    const dag = '(\\d{1,2})(?:[-/ ](\\d{1,2})\\b|\\s*(jan|feb|mrt|maa|apr|mei|jun|jul|aug|sep|okt|nov|dec)[a-z]*)';
    const maak = function (d, m, naam) {
      const mnd = m ? +m : MAANDEN[naam];
      const jaar = +vandaag.slice(0, 4);
      // Het jaar staat er nooit bij: neem de datum die het dichtst bij vandaag ligt.
      return [jaar - 1, jaar, jaar + 1].map(function (j) { return j + '-' + String(mnd).padStart(2, '0') + '-' + String(d).padStart(2, '0'); }).filter(datum.isDatum)
        .sort(function (a, b) { return Math.abs(Date.parse(a) - Date.parse(vandaag)) - Math.abs(Date.parse(b) - Date.parse(vandaag)); })[0] || null;
    };
    let m = new RegExp(dag + '\\s*(?:t/m|tot en met|-|–)\\s*' + dag, 'i').exec(s);
    if (m) return { van: maak(m[1], m[2], m[3] && m[3].toLowerCase()), tm: maak(m[4], m[5], m[6] && m[6].toLowerCase()), stuk: m[0] };
    m = new RegExp('(?:geldig )?(?:t/m|tot en met) ' + dag, 'i').exec(s);
    return m ? { van: null, tm: maak(m[1], m[2], m[3] && m[3].toLowerCase()), stuk: m[0] } : null;
  }
  const WINKEL = [['ah', /^(?:ah|albert heijn)\b/i], ['jumbo', /^jumbo\b/i]];

  /**
   * Eén aanbieding, met alle stukken tekst die erbij horen.
   * → { bron, winkel | null, naam, ingredient, zeker, inhoud | null, prijs: { cent, per } | null, regel | null, kaart, alleenOnline, periode | null, mist: [veld] }
   */
  function aanbieding(bron, eigen, vandaag) {
    let s = bron.replace(/\u00a0/g, ' ').trim();
    const uit = { bron: bron, winkel: null, naam: '', ingredient: null, zeker: false, inhoud: null, prijs: null, regel: null, kaart: null, persoonlijk: false, alleenOnline: false, periode: null, mist: [] };
    const haal = function (stuk) { if (stuk) { const i = s.toLowerCase().indexOf(stuk.toLowerCase()); if (i !== -1) s = s.slice(0, i) + ' | ' + s.slice(i + stuk.length); } };
    WINKEL.forEach(function (w) { const m = w[1].exec(s); if (m && !uit.winkel) { uit.winkel = w[0]; s = s.slice(m[0].length); } });
    const p = periodeVan(s, vandaag);
    if (p) { uit.periode = { van: p.van, tm: p.tm }; haal(p.stuk); }
    if (/alleen online|online actie|online aanbieding/i.test(s)) { uit.alleenOnline = true; s = s.replace(/alleen online|online actie|online aanbieding/gi, ' | '); }
    if (/bonuskaart/i.test(s)) { uit.kaart = 'ahBonus'; s = s.replace(/(?:alleen )?(?:met |je )*bonuskaart/gi, ' | '); }
    if (/extra['’]?s/i.test(s) && /jumbo|pas|kaart/i.test(bron)) { uit.kaart = 'jumboExtras'; s = s.replace(/(?:alleen )?met (?:jumbo )?extra['’]?s(?:pas| pas|kaart)?/gi, ' | '); }
    const pe = perEenheid(s);
    if (pe) haal(pe.stuk);
    const a = actie(s);
    if (a) { uit.regel = a.regel; if (a.normaal) uit.prijs = { cent: a.normaal, per: 'verpakking', soort: 'normaal' }; haal(a.stuk); if (!a.regel) uit.mist.push('actie'); }
    const n = inhoudVan(s.replace(new RegExp(MET_EURO, 'g'), ' | '));
    if (n) { uit.inhoud = n.inhoud; haal(n.stuk); }
    const los = [];
    s = s.replace(new RegExp('(?:normaal|was|adviesprijs|voor)? ?' + MET_EURO, 'gi'), function (m, x, y) { const c = euros(x || y); if (c) los.push(c); return ' | '; });
    if (!uit.prijs && los.length) {
      if (los.length > 1 && !uit.regel) { los.sort(function (x, y) { return y - x; }); uit.prijs = { cent: los[0], per: 'verpakking', soort: 'normaal' }; uit.regel = { soort: 'vaste-prijs', cent: los[1] }; } // van en voor onder elkaar
      else uit.prijs = { cent: los[0], per: 'verpakking', soort: uit.regel ? 'normaal' : 'verkoop' };
    }
    if (!uit.prijs && pe) uit.prijs = { cent: pe.cent, per: pe.per, soort: 'normaal' };
    // Een actieprijs zonder prijs van vóór de actie is gewoon wat je betaalt. We verzinnen er geen besparing bij. Buiten de periode vervalt hij.
    if (!uit.prijs && uit.regel && uit.regel.soort === 'vaste-prijs') { uit.prijs = { cent: uit.regel.cent, per: 'verpakking', soort: 'verkoop' }; uit.regel = null; }
    const delen = s.split('|').map(function (x) { return x.replace(/\b(?:normaal|van|voor|nu|per|geldig|bonus|actie|aanbieding)\b/gi, ' ').replace(/^[\s,.:–-]+|[\s,.:–-]+$/g, '').replace(/\s+/g, ' ').trim(); }).filter(function (x) { return /[a-z]{2}/i.test(x); });
    uit.naam = net(delen.sort(function (x, y) { const zx = zoek(x, eigen); const zy = zoek(y, eigen); return (zy ? 1 : 0) - (zx ? 1 : 0) || y.length - x.length; })[0] || '');
    const g = uit.naam ? zoek(uit.naam, eigen) : null;
    if (g) { uit.ingredient = g.ingredient; uit.zeker = g.zeker; }
    const om = uit.inhoud && g ? omzet(uit.inhoud, g.ingredient) : null;
    if (om) { uit.let = om.uitleg; uit.inhoud = om.hoeveelheid; }
    if (!uit.naam) uit.mist.push('naam');
    if (!uit.ingredient) uit.mist.push('ingredient'); else if (!uit.zeker) uit.mist.push('koppeling');
    if (!uit.inhoud) uit.mist.push('inhoud');
    if (!uit.prijs) uit.mist.push('prijs');
    return uit;
  }

  /** Van een winkelsite komen naam, inhoud en prijs vaak onder elkaar. Een lege regel of een nieuwe winkel begint een nieuwe aanbieding. */
  function blokken(tekst) {
    const regels = String(tekst || '').replace(/\r/g, '').split('\n').map(function (r) { return r.trim(); });
    if (regels.some(function (r) { return r.split('|').length >= 3; })) return regels.filter(Boolean);
    const uit = [];
    let nu = [];
    const klaar = function () { if (nu.length) uit.push(nu.join(' | ')); nu = []; };
    const heeft = function (r) { return new RegExp(MET_EURO).test(r) || (actie(r) && actie(r).regel); };
    regels.forEach(function (r) {
      if (!r) { klaar(); return; }
      const nuCompleet = nu.some(heeft);
      const naamregel = !heeft(r) && !inhoudVan(r) && /[a-z]{3}/i.test(r) && !periodeVan(r, '2026-01-01') && !/bonuskaart|online|extra['’]s/i.test(r);
      if (nuCompleet && (naamregel || (heeft(r) && zoek(r.replace(/[€\d].*$/, '')) ))) klaar();
      nu.push(r);
    });
    klaar();
    return uit;
  }
  function aanbiedingen(tekst, eigen, vandaag) { return blokken(tekst).map(function (b) { return aanbieding(b, eigen, vandaag); }); }

  FE.gegevens.lezen = { knip, voorraad, voorraadregel, aanbieding, aanbiedingen, actie, periodeVan, inhoudVan };
})(FE);
