/*
  Een geplakt of getypt recept lezen. Alles gebeurt op dit apparaat: er gaat niets naar een website of een AI-dienst.
  De lezer raadt niet. Wat er niet duidelijk staat, komt als vraag terug en de gelezen regel staat er altijd letterlijk bij.
*/
(function (FE) {
  'use strict';

  const { lezen, woorden } = FE.gegevens;
  const { naarBasis, rond } = FE.reken.eenheden;
  const { ingredientId } = FE.kern.soorten;

  const KOP = [
    ['ingredienten', /^(?:ingredi[eë]nten(?:lijst)?|boodschappen|(?:dit )?heb je nodig|wat heb je nodig|dit heb je nodig|nodig)\b/i],
    ['stappen', /^(?:(?:zo )?bereid(?:ing|ingswijze)?|bereidingswijze|zo maak je (?:het|dit)|instructies?|werkwijze|aan de slag|stappen(?:plan)?|(?:de )?stappen|maken)\b/i],
    ['overig', /^(?:keukenspullen|keukengerei|materialen|benodigdheden|voedingswaarden?|voedingsinformatie|tips?|variatietips?|bewaartips?|reacties|beoordelingen|deel dit recept|lekker met|serveertips?)\b/i]
  ];
  const TIJDNAAM = '(voorbereiding(?:stijd)?|bereidingstijd|bereiding|kooktijd|baktijd|oventijd|wachttijd|rusttijd|totale tijd|totaal|klaar in|tijd)';
  const DUUR = '(?:(\\d+(?:[.,]\\d+)?) ?(?:uur|uren|u)\\b)?(?: ?(?:en )?(\\d+) ?(?:minuten|minuut|min)\\b\\.?)?';
  const AANTAL = '(?:\\d+(?:[.,]\\d+)?|[½¼¾⅓⅔]|een|één|twee|drie|vier|vijf|zes|zeven|acht|halve?|kwart|anderhalve?|paar|wat|beetje|scheutje?|snufje?|handje?(?:vol)?|handvol|enkele|klontje)';
  const PERSOON = '(?:personen|persoon|pers\\.?|porties|portie|eters|mensen|man)';
  const LEPEL = { el: 15, eetlepel: 15, eetlepels: 15, tl: 5, kl: 5, theelepel: 5, theelepels: 5, koffielepel: 5, koffielepels: 5 };
  // Woorden die zeggen hoe je iets snijdt of hoe groot het is. Het product blijft hetzelfde.
  const BIJWOORD = /^(?:grote?|kleine?|middelgrote?|flinke?|dikke?|dunne?|verse?|rijpe?|biologische?|ongezouten|gezouten|gesneden|fijngesneden|fijngehakte?|gehakte?|geperste?|geschilde?|gewassen|gesnipperde?|gekookte?|uitgelekte?|extra|vierge|goede?|mooie?|losse?|optioneel|eventueel|ca\.?|circa|ongeveer|plusminus|±)$/i;

  function minuten(uur, min) { return uur == null && min == null ? null : Math.round((uur ? Number(uur.replace(',', '.')) * 60 : 0) + (min ? Number(min) : 0)); }
  function tijdVan(s) {
    const t = s.replace(/^totale bereidingstijd/i, 'totale tijd').replace(/^actieve (?:bereidings)?tijd/i, 'bereidingstijd');
    const m = new RegExp('^' + TIJDNAAM + '\\s*:?\\s*(?:ca\\.?|circa|ongeveer|±)?\\s*' + DUUR + '\\s*$', 'i').exec(t) || null;
    if (m) { const n = minuten(m[2], m[3]); return n == null ? null : { soort: m[1].toLowerCase(), minuten: n }; }
    const los = new RegExp('^' + DUUR + '(?:\\s+(bereiden|bereidingstijd|voorbereiden|voorbereiding|oventijd|wachten|wachttijd|koken|in de oven|totaal))?\\s*$', 'i').exec(t);
    const n = los ? minuten(los[1], los[2]) : null;
    return n == null ? null : { soort: (los[3] || 'tijd').toLowerCase(), minuten: n };
  }
  /** "Voor 2 personen", "4 porties", "Aantal personen: 2". Een bereik zoals 2-4 is een vraag, geen antwoord. */
  function portiesVan(s) {
    const bereik = new RegExp('(\\d+) ?(?:-|–|à|a|tot|of) ?(\\d+) ?' + PERSOON, 'i').exec(s);
    if (bereik) return { van: +bereik[1], tot: +bereik[2] };
    const m = new RegExp('(?:voor|aantal)? ?(?:^|\\b)(\\d+|een|één|twee|drie|vier|vijf|zes|acht) ?' + PERSOON + '\\b', 'i').exec(s) || /^(?:aantal )?(?:personen|porties)\s*:?\s*(\d+)\s*$/i.exec(s);
    if (!m) return null;
    const n = /^\d/.test(m[1]) ? +m[1] : woorden.TELWOORD[m[1].toLowerCase().replace('één', 'een')];
    return n >= 1 && n <= 24 ? { n: n } : null;
  }

  // ---------- Eén ingrediënt ----------

  /**
   * Eén regel → { bron, naam, woord, ingredientId | null, zeker, aantal | null, eenheid, vraag | null, let | null }
   * woord: zoals jij het schrijft. Daarmee vinden we het terug in de stappen.
   */
  function regel(bron, kent) {
    let s = bron.trim().replace(/^[-–•*·▢☐□✓]+\s*/, '');
    // Tussen haakjes en na een komma staat meestal hoe je het snijdt. Een hoeveelheid laten we staan.
    s = s.replace(/\(([^)]*)\)/g, function (heel, in_) { return /\d/.test(in_) ? ' (' + in_ + ') ' : ' '; }).replace(/,(?!\d).*$/, '').replace(/\s+/g, ' ').trim();
    const smaak = /\b(?:naar smaak|naar wens|om te (?:bakken|bestrooien|garneren)|voor erbij)\b/i.test(s);
    s = s.replace(/\b(?:naar smaak|naar wens|om te (?:bakken|bestrooien|garneren)|voor erbij)\b/gi, '').trim();
    s = s.split(' ').filter(function (w) { return !BIJWOORD.test(w); }).join(' ');
    let vraag = null;
    const bereik = /^(\d+(?:[.,]\d+)?) ?(?:-|–|à|tot) ?(\d+(?:[.,]\d+)?)(?= |[a-z])/i.exec(s);
    if (bereik) s = bereik[2] + s.slice(bereik[0].length);
    let lepel = null;
    s = s.replace(new RegExp('(^|[ \\d½¼¾⅓⅔])(' + Object.keys(LEPEL).sort(function (a, b) { return b.length - a.length; }).join('|') + ')\\.?(?= )', 'i'), function (m, voor, w) { lepel = w.toLowerCase(); return voor + ' '; }).replace(/\s+/g, ' ').trim();
    const v = lezen.voorraadregel(s, kent);
    const i = v.ingredient;
    const woord = v.naam && i && v.zeker ? kaal(s) : v.naam.toLowerCase();
    const uit = { bron: bron.trim(), naam: i ? i.naam : v.naam, woord: woord || v.naam.toLowerCase(), ingredientId: i ? i.id : null, zeker: !!v.zeker, aantal: v.aantal, eenheid: v.eenheid, vraag: null, let: v.let || null };
    if (lepel) {
      const keer = lezen.voorraadregel(s.replace(/^([^a-z]*).*/i, '$1') + ' stuks', []).aantal || 1;
      const kan = i && naarBasis({ aantal: 1, eenheid: 'ml' }, i) != null;
      uit.aantal = kan ? rond(keer * LEPEL[lepel]) : null;
      uit.eenheid = kan ? 'ml' : i ? i.eenheid : 'ml';
      if (kan) uit.let = 'Een ' + (LEPEL[lepel] === 15 ? 'eetlepel' : 'theelepel') + ' is ' + LEPEL[lepel] + ' ml.';
      else if (i) vraag = 'Hoeveel ' + (i.eenheid === 'g' ? 'gram' : i.eenheid) + ' is dat?';
      else uit.aantal = rond(keer * LEPEL[lepel]);
    }
    if (bereik) { vraag = 'Er staat ' + bereik[1] + ' tot ' + bereik[2] + '. Hoeveel neem je?'; uit.aantal = null; }
    if (!i) uit.vraag = 'Welk product is dit?';
    else if (!v.zeker) uit.vraag = 'Bedoel je ' + i.naam.toLowerCase() + '?';
    else if (vraag) uit.vraag = vraag;
    else if (uit.aantal == null) uit.vraag = smaak || v.uitleg === 'Je hebt geen hoeveelheid genoemd.' ? 'Er staat geen hoeveelheid. Hoeveel gebruik je?' : v.uitleg || 'Hoeveel precies?';
    return uit;
  }
  /** Zonder aantal en maat: "0,25 l melk" wordt "melk". */
  function kaal(s) {
    const maten = Object.keys(woorden.MAAT).concat(Object.keys(woorden.VERPAKKING), Object.keys(woorden.TELWOORD), woorden.VAAG, ['één', 'van', 'met', 'teen', 'teentje', 'teentjes', 'tenen', 'sneetje', 'sneetjes', 'plakje', 'plakjes', 'stukje', 'stukjes']);
    return s.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[\d.,/½¼¾⅓⅔]+(?=[a-z ]|$)/g, ' ').split(/\s+/).filter(function (w) { return w && maten.indexOf(w) === -1; }).join(' ').trim();
  }
  /** "peper en zout" zijn er twee. */
  function splits(r) {
    const m = /^(?:snufje )?(peper|zout) en (peper|zout)\b/i.exec(r.replace(/^[-–•*·]+\s*/, ''));
    return m ? [m[1], m[2]].map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase(); }) : [r];
  }

  // ---------- Het hele recept ----------

  const isStap = /^(?:stap\s*)?(\d{1,2})\s*(?:[.):]|-\s)\s*(?=\D|$)/i;
  function isIngredient(s) { return s.length <= 90 && new RegExp('^[-–•*·▢☐□]?\\s*' + AANTAL + '(?=[\\s\\dgml½¼¾]|$)', 'i').test(s) && !/[.!]$/.test(s.replace(/\b(?:el|tl|gr|ca)\.$/i, '')) && !isStap.test(s); }

  /**
   * De tekst zoals je hem plakt → { naam, porties | null, portiesVraag | null, tijd: { actief | null, totaal | null }, regels, stappen: [tekst], overig: [regel], link | null }
   * overig: wat we niet konden plaatsen. Niets verdwijnt ongemerkt.
   */
  function lees(tekst, kent) {
    const uit = { naam: '', porties: null, portiesVraag: null, tijd: { actief: null, totaal: null }, regels: [], stappen: [], overig: [], link: null };
    const tijden = [];
    let deel = null;
    let genummerd = false;
    let losNummer = false;
    String(tekst || '').replace(/\r/g, '').replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/\t/g, ' ').split('\n').forEach(function (ruw) {
      const r = ruw.replace(/\s+/g, ' ').trim();
      if (!r) return;
      const url = /^(?:bron:?\s*)?(https?:\/\/\S+)$/i.exec(r);
      if (url) { uit.link = uit.link || url[1]; return; }
      const titel = /^(?:titel|naam|recept)\s*:\s*(.+)$/i.exec(r);
      if (titel && !uit.naam) { uit.naam = titel[1].trim(); return; }
      // Tijden staan vaak achter elkaar op één regel.
      const stukken = r.split(/\s*[|•]\s*/).filter(Boolean);
      const t = stukken.map(tijdVan);
      const p = portiesVan(r);
      if (!isStap.test(r) && deel !== 'stappen') {
        if (t.every(Boolean)) { tijden.push.apply(tijden, t); return; }
        const kop = KOP.find(function (k) { return k[1].test(r); });
        const isKop = kop && r.length <= 60 && !tijdVan(r);
        if (p && r.length <= 60 && (isKop || !isIngredient(r) || /^\d+ ?(?:personen|persoon|pers|porties|portie)/i.test(r))) {
          if (p.n) uit.porties = uit.porties || p.n; else uit.portiesVraag = 'Er staat ' + p.van + ' tot ' + p.tot + ' personen. Voor hoeveel reken je?';
          if (isKop) deel = kop[0];
          stukken.map(tijdVan).filter(Boolean).forEach(function (x) { tijden.push(x); });
          return;
        }
        if (isKop) { deel = kop[0]; return; }
      } else if (deel === 'stappen' && !isStap.test(r)) {
        const kop = KOP.find(function (k) { return k[1].test(r); });
        if (kop && kop[0] !== 'stappen' && r.length <= 40 && !/[.!]$/.test(r)) { deel = kop[0]; return; }
      }
      const nr = isStap.exec(r);
      if (nr && (deel !== 'ingredienten' || /^stap/i.test(r) || r.length > 40 || /[.!]$/.test(r.slice(nr[0].length)))) {
        deel = 'stappen'; genummerd = true;
        const rest = r.slice(nr[0].length).trim();
        if (rest) uit.stappen.push(rest); else losNummer = true;
        return;
      }
      if (deel === 'stappen' && /^\d{1,2}$/.test(r)) { genummerd = true; losNummer = true; return; }
      if (deel === 'stappen') {
        if (genummerd && !losNummer && uit.stappen.length) uit.stappen[uit.stappen.length - 1] += ' ' + r;
        else uit.stappen.push(r);
        losNummer = false;
        return;
      }
      if (deel === 'overig') { uit.overig.push(r); return; }
      if (deel === 'ingredienten') {
        if (/:$/.test(r) || /^voor (?:de|het|erbij|erover)\b/i.test(r) && !/\d/.test(r)) { uit.overig.push(r); return; }
        if (r.length > 70 && /[.!]$/.test(r)) { deel = 'stappen'; uit.stappen.push(r); return; }
        splits(r).forEach(function (x) { uit.regels.push(regel(x, kent)); });
        return;
      }
      if (!uit.naam && !isIngredient(r) && r.length <= 120 && !/[.!]$/.test(r)) { uit.naam = r; return; }
      if (isIngredient(r)) { uit.regels.push(regel(r, kent)); return; }
      if (uit.regels.length) { deel = r.length > 30 || /[.!]$/.test(r) ? 'stappen' : null; if (deel) { uit.stappen.push(r); return; } uit.regels.push(regel(r, kent)); return; }
      uit.overig.push(r);
    });
    const som = function (test) { const l = tijden.filter(function (t) { return test.test(t.soort); }); return l.length ? l.reduce(function (n, t) { return n + t.minuten; }, 0) : null; };
    const totaal = som(/^(?:totale tijd|totaal|klaar in)$/);
    const wacht = som(/^(?:oventijd|in de oven|wachttijd|wachten|rusttijd|baktijd)$/);
    const werk = som(/^(?:voorbereiding(?:stijd)?|voorbereiden|bereidingstijd|bereiding|bereiden|kooktijd|koken)$/);
    const los = som(/^tijd$/);
    uit.tijd.actief = werk;
    uit.tijd.totaal = totaal != null ? totaal : werk != null ? werk + (wacht || 0) : los;
    return uit;
  }

  // ---------- Stappen en ingrediënten bij elkaar ----------

  function veilig(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  /** Alle manieren waarop dit ingrediënt in een stap kan staan. */
  function vormen(x) {
    const i = FE.gegevens.ingredienten.PER_ID.get(x.ingredientId);
    const l = [x.woord, x.naam].concat(i && i.stuk ? i.stuk : []).filter(function (w) { return w && w.length > 1; }).map(function (w) { return w.toLowerCase(); });
    l.slice().forEach(function (w) { if (/en$/.test(w) && w.length > 4) l.push(w.slice(0, -2)); else if (/s$/.test(w) && w.length > 4) l.push(w.slice(0, -1)); });
    return Array.from(new Set(l)).sort(function (a, b) { return b.length - a.length; });
  }
  const MAATWOORD = '(?:g|gr|gram|kg|kilo|ml|cl|dl|l|liter|el|eetlepels?|tl|theelepels?|stuks?|sneetjes?|plakjes?|teentjes?|teen|tenen)';
  /**
   * Zet een hoeveelheid in een stap vast aan het ingrediënt: "Snijd ½ courgette" wordt "Snijd {Courgette}".
   * Dan klopt hij ook als je voor meer mensen kookt. Alleen als de hoeveelheid dezelfde is als in je lijst; bij een deel ervan blijft je tekst staan.
   */
  function koppel(stap, regels, kent) {
    let uit = stap;
    regels.forEach(function (x) {
      if (!x.ingredientId || x.aantal == null) return;
      const re = new RegExp('(?<![\\p{L}\\d.,{])((?:\\d+(?:[.,]\\d+)?|\\d* ?[½¼¾⅓⅔]|\\d+/\\d+|een|één|twee|drie|vier|halve|een halve)\\s*(?:' + MAATWOORD + '\\s+)?)(' + vormen(x).map(veilig).join('|') + ')(?![\\p{L}])', 'giu');
      uit = uit.replace(re, function (heel, n, naam) {
        const v = regel(n + ' ' + x.woord, kent);
        const i = (kent || []).concat(FE.gegevens.ingredienten.LIJST).find(function (k) { return k.id === x.ingredientId; });
        const a = v.aantal == null ? null : naarBasis(v, i);
        return a != null && a === naarBasis(x, i) ? '{' + x.naam + '}' : heel;
      });
    });
    return uit;
  }
  /** Welke ingrediënten noemt deze stap zonder hoeveelheid? woordenPerId: { id: zoals jij het schrijft } → [ingredientId] */
  function genoemd(stap, ingredienten, woordenPerId, naamVan) {
    const t = stap.toLowerCase();
    return ingredienten.filter(function (x) {
      const naam = naamVan(x.ingredientId);
      if (stap.indexOf('{' + naam + '}') !== -1) return false;
      const w = (woordenPerId || {})[x.ingredientId] || naam;
      return new RegExp('(?<!\\p{L})(?:' + vormen({ ingredientId: x.ingredientId, naam: naam, woord: w }).map(veilig).join('|') + ')(?!\\p{L})', 'u').test(t);
    }).map(function (x) { return x.ingredientId; });
  }

  // ---------- Hoe ziet het eruit? ----------

  const SOORT = [['soep', /soep|bouillon$/i], ['pizza', /pizza/i], ['stamppot', /stamppot|hutspot|boerenkool/i], ['risotto', /risotto/i], ['lasagne', /lasagn/i], ['quiche', /quiche|hartige taart/i], ['ovenschotel', /ovenschotel|ovengerecht|gratin|uit de oven/i], ['curry', /curry|dahl|dal\b|masala/i],
    ['tosti', /tosti/i], ['burger', /burger/i], ['taco', /taco|burrito|nacho/i], ['wrap', /wrap|tortilla|pita|shoarma|d[öo]ner/i], ['salade', /salade|sla\b/i], ['pannenkoek', /pannenkoek|flens|poffert/i], ['nasi', /nasi|gebakken rijst/i], ['stoof', /stoof|goulash|chili|ragout/i], ['roerbak', /roerbak|wok/i], ['noedels', /noedel|bami|ramen|mie\b/i],
    ['pap', /\bpap\b|havermout|kwark|yoghurt|granola/i], ['ei', /omelet|shakshuka|frittata|roerei/i], ['brood', /brood|boterham|toast|sandwich|ontbijtkoek/i], ['pasta', /pasta|spaghetti|penne|macaroni|fusilli|tagliatelle|gnocchi|rigatoni|farfalle/i], ['couscous', /couscous|bulgur/i], ['friet', /friet|patat/i], ['rijst', /rijst/i], ['aardappel', /aardappel|krieltje|puree/i]];
  /** Een eerste gok voor de soort gerecht, aan de naam en daarna aan de ingrediënten. Je kunt hem zelf wijzigen. */
  function raadGerecht(naam, regels) {
    const a = SOORT.find(function (s) { return s[1].test(naam); });
    if (a) return a[0];
    const l = regels.map(function (r) { return r.naam || ''; });
    const b = SOORT.slice().filter(function (s) { return ['pasta', 'noedels', 'rijst', 'couscous', 'aardappel', 'wrap', 'friet', 'pap', 'ei', 'brood'].indexOf(s[0]) !== -1; }).find(function (s) { return l.some(function (n) { return s[1].test(n); }); });
    return b ? b[0] : null;
  }

  FE.gegevens.receptlezer = { lees, regel, koppel, genoemd, raadGerecht, ingredientId };
})(FE);
