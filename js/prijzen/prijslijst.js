/*
  De prijzen van Albert Heijn en Jumbo. Een programma bij GitHub leest vier keer per dag Jumbo.com en AH Prijsindex, en maakt per winkel één klein bestand. Zie de map prijzen.
  Er staan alle producten in die bij een ingrediënt van de app horen: ruim tweeduizend.
  De app haalt die twee bestanden in hun geheel op. Er gaat dus nooit iets mee over wat jij eet, hebt of zoekt.
  Er staat niets in dat we zomaar vertrouwen: een regel die niet precies klopt, valt weg.
*/
(function (FE) {
  'use strict';

  const { datum, soorten } = FE.kern;
  const BASIS = 'https://raw.githubusercontent.com/kamelenhockey/fridge-economics-fase-1-google-sheets-koppeling/prijzen/';
  // week: de prijs hoort bij een week, en de dag is de maandag daarvan. kaart: die heb je nodig voor de aanbiedingen.
  const LIJSTEN = {
    ah: { adres: BASIS + 'ah.json', sleutel: 'prijslijst-ah', pagina: /^wi\d{1,9}$/, link: 'https://www.ah.nl/producten/product/', kaart: 'ahBonus', week: true },
    jumbo: { adres: BASIS + 'jumbo.json', sleutel: 'prijslijst', pagina: /^[A-Za-z0-9][A-Za-z0-9,._-]{2,149}$/, link: 'https://www.jumbo.com/producten/', kaart: null, week: false }
  };
  const WACHTTIJD = 12000;

  function cent(w) { return Number.isInteger(w) && w > 0 && w <= 100000 ? w : null; }

  const MAAT = { kg: ['g', 1000], g: ['g', 1], gram: ['g', 1], l: ['ml', 1000], ml: ['ml', 1], stuk: ['stuks', 1], stuks: ['stuks', 1] };
  /** De app zet de inhoud zelf achter de naam. Staat hij er al in, dan halen we hem eruit: niet "Knoflook 100 g 100 g". */
  function kort(naam, i, aantal) {
    const m = /^(.*?\S)(?:\s+ca\.?)?\s+(\d+(?:[.,]\d+)?)\s*(kg|g|gram|l|ml|stuks?)$/i.exec(naam);
    if (!m) return naam;
    const maat = MAAT[m[3].toLowerCase()];
    const n = Math.round(Number(m[2].replace(',', '.')) * maat[1]);
    if (maat[0] !== i.eenheid) return naam;
    return n === aantal ? m[1] : i.staat === 'uitgelekt' && n > aantal ? m[1] + ' (met vocht ' + n + ' g)' : naam;
  }

  /** Eén aanbieding uit de lijst. Zonder duidelijke regel of einddatum rekenen we er niet mee. */
  function actie(p, vandaag) {
    const a = (Array.isArray(p.acties) ? p.acties : []).find(function (x) { return x && typeof x.tekst === 'string' && datum.isDatum(x.van) && datum.isDatum(x.tm) && x.van <= x.tm && x.tm >= vandaag; });
    if (!a) return null;
    const nu = cent(p.nuCent);
    const g = FE.gegevens.lezen.actie(a.tekst);
    // Noemt de winkel zelf de prijs van nu, dan is die zekerder dan een percentage. Behalve als je er meer moet kopen: dan geldt die prijs niet voor één pak.
    const samen = !!(g && g.regel) && ['x-voor-y', 'gratis', 'tweede-halve-prijs'].indexOf(g.regel.soort) !== -1;
    const regel = nu && nu < p.cent && !samen ? { soort: 'vaste-prijs', cent: nu } : g && g.regel && FE.reken.acties.SOORTEN[g.regel.soort].klopt(g.regel) ? g.regel : null;
    return regel && !(regel.soort === 'vaste-prijs' && regel.cent >= p.cent) ? { tekst: a.tekst.slice(0, 60), regel: regel, van: a.van, tm: a.tm, online: a.online === true } : null;
  }

  /** → { winkel, gemaakt: datum, tijd: Date, producten: [{ winkel, ingredientId, naam, cent, inhoud, ongeveer, actie, op: nu niet te koop, gezien, link }] } of null als dit de lijst van deze winkel niet is */
  function lees(j, winkel, vandaag) {
    const soort = LIJSTEN[winkel];
    if (!j || j.vorm !== 1 || j.winkel !== winkel || !Array.isArray(j.producten)) return null;
    const uit = [];
    const al = new Set();
    j.producten.slice(0, 4000).forEach(function (p) {
      const i = p && typeof p.voor === 'string' && FE.gegevens.ingredienten.PER_ID.get(soorten.ingredientId(p.voor));
      if (!i || p.eenheid !== i.eenheid || !(Number.isFinite(p.inhoud) && p.inhoud > 0 && p.inhoud <= 20000) || !cent(p.cent) || typeof p.naam !== 'string' || !p.naam.trim()) return;
      if (!datum.isDatum(p.gezien) || p.gezien > datum.verschuif(vandaag, 1) || typeof p.pagina !== 'string' || !soort.pagina.test(p.pagina) || al.has(p.pagina)) return;
      al.add(p.pagina);
      uit.push({ winkel: winkel, ingredientId: i.id, naam: kort(p.naam.replace(/\s+/g, ' ').trim(), i, p.inhoud).slice(0, 120), cent: p.cent, inhoud: { aantal: p.inhoud, eenheid: p.eenheid }, ongeveer: p.ongeveer === true, actie: actie(p, vandaag), op: p.op === true, gezien: p.gezien, link: soort.link + p.pagina });
    });
    const dag = new Date(j.gemaakt);
    return uit.length && !isNaN(dag) ? { winkel: winkel, gemaakt: datum.vandaag(dag), tijd: dag, producten: uit } : null;
  }

  /** o: { fetch, opslag, nu: () → Date, wachttijd } */
  function maak(o) {
    /** Haalt de lijst van één winkel op. Lukt dat niet, dan krijg je de vorige. → { winkel, lijst | null, fout: tekst | null } */
    async function een(winkel) {
      const soort = LIJSTEN[winkel];
      const vandaag = datum.vandaag(o.nu());
      const stop = new AbortController();
      const klok = setTimeout(function () { stop.abort(); }, o.wachttijd || WACHTTIJD);
      let fout;
      try {
        const r = await o.fetch(soort.adres, { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache', signal: stop.signal });
        if (r.ok) {
          const j = await r.json().catch(function () { return null; });
          const lijst = lees(j, winkel, vandaag);
          if (lijst) { await o.opslag.zetInstelling(soort.sleutel, j).catch(function () {}); return { winkel: winkel, lijst: lijst, fout: null }; }
          fout = 'De prijslijst is niet goed te lezen.';
        } else fout = 'De prijslijst is er nu niet.';
      } catch (e) { fout = stop.signal.aborted ? 'De prijslijst komt niet op tijd binnen.' : 'De prijslijst is niet te bereiken. Misschien ben je offline.'; }
      finally { clearTimeout(klok); }
      const oud = await o.opslag.leesInstelling(soort.sleutel).catch(function () { return null; });
      return { winkel: winkel, lijst: lees(oud, winkel, vandaag), fout: fout };
    }
    /** Beide winkels tegelijk. Gaat het bij de ene mis, dan heb je de andere nog. */
    return {
      haal: function () { return Promise.all(Object.keys(LIJSTEN).map(een)); },
      /** Wat er nog op dit apparaat staat van de vorige keer. Zo heb je ook zonder internet meteen prijzen. → [lijst] */
      bewaard: async function () {
        const vandaag = datum.vandaag(o.nu());
        const uit = [];
        for (const w of Object.keys(LIJSTEN)) { const l = lees(await o.opslag.leesInstelling(LIJSTEN[w].sleutel).catch(function () { return null; }), w, vandaag); if (l) uit.push(l); }
        return uit;
      }
    };
  }

  FE.prijzen.prijslijst = { maak, lees, LIJSTEN };
})(FE);
