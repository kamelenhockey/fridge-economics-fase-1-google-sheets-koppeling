/*
  Voor een heel weekmenu in één keer prijzen zoeken. Hier staat per ingrediënt welk woord we zoeken en welke naam op de verpakking klopt.
  Er staan bewust geen prijzen in: die komen van de prijsbron, en pas nadat jij ze overneemt.

  Streng: na het weglaten van merk, inhoud en woorden als "biologisch" moet de hele naam passen. Pastasaus of babyvoeding valt dus altijd af.
  Staat de inhoud er niet bij, dan nemen we die van hetzelfde soort pak bij de andere winkel, of een gewone maat. Dat heet dan een richtprijs.
*/
(function (FE) {
  'use strict';

  const { ingredienten, woorden, lezen, keuken, overdracht } = FE.gegevens;
  const WINKELS = ['ah', 'jumbo'];
  const OPGEHAALD = ['koopwizer', 'schatting']; // de rest is van jou en blijft staan

  // ingrediënt: [zoekwoorden, hele naam, gewone inhoud, minstens, hooguit, extra]. De inhoud staat in de eenheid van het ingrediënt.
  // uitgelekt: het recept rekent zonder vocht, de verpakking noemt het gewicht met vocht. los: zonder inhoud rekenen we de gewone maat.
  const RIJEN = {
    'Havermout': [['havermout'], '(volkoren )?havermout( (fijne|grove) vlokken)?( volkoren)?', 500, 300, 1200],
    'Halfvolle melk': [['halfvolle melk'], '(houdbare )?halfvolle melk( houdbaar)?', 1000, 400, 2500],
    'Halfvolle yoghurt': [['halfvolle yoghurt'], '(boeren )?(milde )?halfvolle yoghurt', 1000, 400, 2000],
    'Appels': [['elstar'], '(friszoet sappig )?elstar( schaal| zak| friszoet sappig)?|(kanzi|pink lady|jonagold|gala|royal gala|granny smith|braeburn|goudreinet|golden delicious)( appels)?( los)?', 7, 3, 20],
    'Bananen': [['fairtrade bananen', 'jumbo bananen'], '(fairtrade |dole |chiquita )*bananen( fairtrade)?( los)?', 6, 3, 12],
    'Kaneel': [['kaneel gemalen', 'strooier kaneel'], '(strooier |gemalen )?kaneel( gemalen|poeder)?', 30, 10, 100],
    'Brood': [['volkoren heel', 'jumbo fijn volkoren'], '(extra lang lekker |zaans |tijger |rond |fijn |boeren |waldkorn |vloerbrood )*volkoren( brood)? (heel|half)', 22, 8, 30, { maat: [[/\bheel\b/i, 22], [/\bhalf\b/i, 11]] }],
    'Eieren': [['scharreleieren'], '(10 |kakel )?(witte |bruine )?(scharrel ?|vrije uitloop )?eieren( bruin| wit)?( s m l| m l| s m| l xl| m| l| s)?', 6, 4, 30],
    'Tomaten': [['trostomaten', 'cherrytomaten'], '((tros|vlees|cherry|cherry tros|snoep|roma|mini roma|cocktail) ?)?(tros)?tomaten( los)?', 500, 200, 1500, { los: true }],
    'Belegen kaas': [['belegen kaas plakken'], '(goudse )?(kaas )?(jong |extra |royaal )?belegen( kaas)?( plakken)?|(goudse )?kaas( jong| extra)? belegen( plakken)?', 200, 100, 600],
    'Komkommer': [['komkommer'], 'komkommer', 350, 250, 500],
    'Couscous': [['couscous'], '(durum )?(volkoren )?couscous( volkoren| medium)?', 400, 250, 1100],
    'Kikkererwten': [['kikkererwten'], 'kikkererwten', 240, 100, 600, { uitgelekt: 0.6 }],
    'Passata': [['passata'], '(tomaten )?(passata|gezeefd passata|passata gezeefd|passata gezeefde( fluweelzachte)? tomaten|passata rustica)|gezeefde tomaten', 500, 300, 1500],
    'Rode linzen': [['rode linzen'], '(gedroogde )?rode linzen( heel| gedroogd)?', 500, 250, 1200],
    'Uien': [['uien'], '(gele |zoete )?uien( extra groot| los)?', 1000, 250, 3000],
    'Wortels': [['winterpeen', 'waspeen'], '(winterpeen|winterwortel|waspeen|bospeen|peen)( los)?', 500, 250, 2000, { los: true }],
    'Groentebouillon': [['groentebouillon'], '(groentebouillon|groente bouillon)( bouillonblokjes| blokjes| tabletten)?( x8)?', 8, 6, 30],
    'Wraps': [['tortilla naturel', 'jumbo tortilla'], '(mini |medium |large )?tortilla( volkoren| meergranen)?( wraps)?( volkoren| original)?( \\dx)?( mini| medium| large)?', 6, 4, 12],
    'Hummus': [['hummus naturel'], '(plantaardige )?hummus( classic| naturel| kvp)*', 200, 100, 500],
    'Spinazie': [['spinazie'], '(gehakte |blad|zachte )?spinazie( fijn gehakt| gehakt)?( deelblokjes)?', 450, 200, 1000],
    'Penne': [['penne'], '(mini )?penne( rigate| durum tarwe| pasta| tradizionali pasta| tradizionali| tricolori)?( n?[ro]?\\.? ?\\d+)?', 500, 300, 1100],
    'Volkoren penne': [['volkoren penne'], '(mini )?(volkoren penne( rigate)?|penne volkoren|penne rigate integrale)', 500, 300, 1100],
    'Knoflook': [['knoflook'], '(losse )?knoflook', 100, 30, 300],
    'Geraspte kaas': [['geraspte kaas'], '(pasta |pizza |ovengratin |emmentaler |cheddar )?gerasp?te? (jong |extra |oude |pizza |oven gratin )?(belegen )?kaas( jong| jong belegen| belegen| oud| originale| speciaal voor pizza)?', 150, 100, 600],
    'Olijfolie': [['olijfolie'], '(classico )?olijfolie( mild| traditioneel| classico)?( extra (vergine|vierge|virgen))?|extra (vergine|vierge) olijfolie', 500, 230, 1100],
    'Kidneybonen': [['kidneybonen'], '(groente )?(rode )?kidneybonen', 240, 100, 600, { uitgelekt: 0.6 }],
    'Maïs': [['maiskorrels'], '(mais ?korrels|crispy mais|mais)( fris en knapperig| zout toegevoegd)?', 285, 120, 600, { uitgelekt: 0.85 }],
    'Paprika': [['paprika rood'], '(rode |gele |groene |oranje )?paprika (rood|geel|groen|oranje)', 1, 1, 6],
    'Rijst': [['rijst'], '(zilvervlies|witte( snelkook)?|snelkook|langgraan|basmati|pandan|witte langgraan) ?rijst( langgraan| zilvervlies| basmati| pandan)?|rijst', 400, 300, 2000],
    'Chilikruiden': [['chilipoeder'], '(strooier )?chili ?(poeder|kruiden)( mild)?', 30, 10, 120],
    'Kokosmelk': [['kokosmelk'], 'kokosmelk( romig| light)?', 400, 160, 1000],
    'Currypasta': [['rode currypasta'], '(thaise )?(rode |gele |groene )?curry ?(pasta|paste|kruidenpasta)|(madras|yellow) curry ?paste', 70, 40, 250],
    'Aardappelen': [['kruimige aardappelen'], '(iets )?(kruimige |vastkokende )?aardappelen( kruimig| vastkokend| iets kruimig)?', 1000, 800, 5000],
    'Feta': [['feta'], '(griekse )?feta( kaas)?( plak| classic| plakken)?|(orginele|originele) griekse feta', 200, 100, 400],
    'Wokgroente': [['wokgroente'], '(thaise |chinese )?wokgroenten?( chinees| thais| oosters| klassiek)?', 400, 200, 800],
    'Sojasaus': [['sojasaus'], '(lichte |natuurlijk gebrouwen )?sojasaus', 150, 100, 1000],
    'Boerenkool': [['boerenkool'], '(gesneden |fijngesneden )?boerenkool( deelblokjes)?', 450, 250, 1000],
    'Rookworst': [['rookworst'], '(gelderse |veluwse |extra magere |hema )?rookworst( gelders varken| extra magere| fijn)?', 275, 200, 500],
    'Witte bonen': [['witte bonen'], 'witte bonen', 240, 100, 750, { uitgelekt: 0.6 }],
    'Kipfilet': [['kipfilet', 'scharrel kipfilet'], '(scharrel )?kipfilet', 300, 200, 1500, { sorteer: 'relevance', niet: /grootverpakking/i }],
    'Shoarmakruiden': [['kruidenmix voor shoarma'], '(kruiden)?mix voor shoarma', 30, 10, 120],
    'Zalmfilet': [['zalmfilet'], '(wilde )?zalmfilet( (met|zonder|op) huid)?', 250, 120, 800],
    'Broccoli': [['broccoli'], 'broccoli( roosjes)?|roosjes broccoli', 500, 250, 1000],
    'Magere kwark': [['magere kwark'], '(konings )?(milde |franse )?(magere |milde )*kwark( mager)?', 500, 400, 1000],
    'Muesli': [['muesli'], '(krokante |crunchy |volkoren )?muesli( volkoren)?( (met )?(rozijnen|vier noten|fruit en noten|fruit & noten|noten|noten en zaden))?', 500, 300, 1200],
    'Spaghetti': [['spaghetti'], 'spaghetti( vlugkokend| tradizionali| origineel)?( n?[ro]?\\.? ?\\d+)?', 500, 400, 1100],
    'Rundergehakt': [['rundergehakt'], '(mager )?rundergehakt( mager| minder vet)?', 300, 200, 1100],
    'Tomatenblokjes': [['tomatenblokjes'], 'tomaten ?blokjes', 400, 350, 1300],
    'Noedels': [['noedels'], '(eier|ei|mie|wok|udon|ramen )? ?(noedels|mie|mienestjes|mie nestjes)( fijn| breed)?', 250, 150, 600],
    'Tofu': [['tofu'], '(stevige )?tofu', 375, 180, 600],
    'Courgette': [['courgette'], 'courgette', 1, 1, 4]
  };
  const PER_ID = new Map(Object.keys(RIJEN).map(function (n) {
    const r = RIJEN[n];
    return [FE.kern.soorten.ingredientId(n), Object.assign({ naam: n, zoek: r[0], sorteer: 'cheapest', past: new RegExp('^(?:' + r[1] + ')$'), gewoon: r[2], min: r[3], max: r[4] }, r[5])];
  }));

  // Woorden die niets veranderen aan wat het is.
  const VULWOORD = /\b(biologische?|bio|verse?|van goede aarde|voordeel(verpakking|pak)?|(klein|groot)verpakking|kleintje|naturel|extra groot|in pak|pak|blik|zak|merkloos|\d+% ?vet|\d+([.,]\d+)?\+|nr|ca|\d+([.,]\d+)? ?(kg|gram|gr|g|ml|cl|l|liter|stuks?))\b/g;

  /** De naam zonder merk, inhoud en vulwoorden: "Biologische Kidneybonen 400 g" wordt "kidneybonen". */
  function kern(product) {
    return (' ' + woorden.normaal(product).replace(/[/&-]/g, ' ') + ' ').replace(/^ (ah|albert heijn|jumbo('?s)?) /, ' ').replace(/(\d)\+( |$)/g, '$1 vet ').replace(/ \d+% vet /g, ' ').replace(/ \d+ vet /g, ' ').replace(VULWOORD, ' ').replace(/[%+.,]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function isBio(r) { return /\bbio(logisch\w*)?\b/i.test(r.naam); }

  /** Huismerken onderling zijn te vergelijken, een bekend merk alleen met zichzelf. */
  function merkgroep(r) { return !r.merk || /^(jumbo|ah)\b/i.test(r.product || '') || /^(ah\b|albert heijn|de zaanse hoeve|jumbo|merkloos|neutraal)/i.test(r.merk) ? 'huismerk' : woorden.normaal(r.merk); }
  /** "8x medium", "x8" en "6 tabletten" noemen het aantal in de naam. */
  function telbaar(naam) { const m = /(?:^| )(\d{1,2}) ?(?:x\b|tabletten|blokjes|stuks?\b)|\bx ?(\d{1,2})\b/i.exec(naam); return m ? Number(m[1] || m[2]) : null; }

  /** Een inhoud van de verpakking in de eenheid van het ingrediënt. → { aantal, geschat } of null */
  function inEenheid(h, i) {
    if (!h) return null;
    if (h.eenheid === i.eenheid) return { aantal: h.aantal, geschat: false };
    const basis = FE.reken.eenheden.naarBasis(h, i);
    if (basis != null) return { aantal: basis, geschat: i.eenheid === 'g' && h.eenheid === 'stuks' };
    const g = FE.reken.eenheden.BASIS[h.eenheid];
    if (!g) return null;
    const n = h.aantal * g[1];
    if (g[0] === 'ml' && i.eenheid === 'g' || g[0] === 'g' && i.eenheid === 'ml') return { aantal: n, geschat: true }; // yoghurt en passata: een liter is ongeveer een kilo
    if (g[0] === 'g' && i.eenheid === 'stuks' && i.weegt) { const s = Math.floor(n / i.weegt); return s ? { aantal: s, geschat: true } : null; }
    return null;
  }

  /** Alleen de zoekresultaten die echt dit ingrediënt zijn. Multipakken en andere producten vallen af. */
  function passend(id, lijst) {
    const w = PER_ID.get(id);
    return w ? lijst.filter(function (r) { return !/\d ?-?(pack|pck)\b/i.test(r.naam) && !(w.niet && w.niet.test(r.naam)) && w.past.test(kern(r.product || r.naam)); }) : [];
  }

  /**
   * Kiest uit de zoekresultaten per winkel één gewoon pak: het voordeligste voor wat je nodig hebt.
   * lijst: van koopwizer.zoek. nodig: hoeveel het menu vraagt, in de eenheid van het ingrediënt.
   * → { ah | null, jumbo | null } met { winkel, naam, cent, nuCent, inhoud: { aantal, eenheid }, geschat, gezien, link }
   */
  function kies(id, lijst, nodig) {
    const w = PER_ID.get(id);
    const i = ingredienten.PER_ID.get(id);
    const uit = { ah: null, jumbo: null };
    if (!w || !i) return uit;
    const vraag = nodig > 0 ? nodig : w.gewoon;
    const alles = passend(id, lijst).map(function (r) {
      const uit = { r: r, h: null, bio: isBio(r), merk: merkgroep(r) };
      const g = lezen.inhoudVan(r.inhoud || r.naam);
      const maat = (w.maat || []).find(function (m) { return m[0].test(r.naam); });
      const n = i.eenheid === 'stuks' && !(g && g.inhoud && g.inhoud.eenheid === 'stuks') ? telbaar(r.naam) : null;
      if (maat) uit.h = { aantal: maat[1], geschat: true };
      else if (n) uit.h = { aantal: n, geschat: false };
      else if (g && g.inhoud) {
        uit.h = inEenheid(g.inhoud, i);
        if (!uit.h) return null; // de inhoud is bekend, maar zegt niets over wat het recept vraagt
        if (w.uitgelekt) uit.h = { aantal: Math.round(uit.h.aantal * w.uitgelekt / 5) * 5, geschat: true };
      } else if (i.eenheid === 'stuks' && w.gewoon === 1) uit.h = { aantal: 1, geschat: false }; // een paprika zonder inhoud is er één
      else if (i.eenheid === 'g' && i.weegt >= 300) uit.h = { aantal: i.weegt, geschat: true };
      return uit;
    }).filter(Boolean);
    const gewonePak = function (n) { return n >= w.min && n <= w.max; };
    const kosten = function (x) { return Math.ceil(vraag / x.h.aantal - 1e-9) * x.r.cent; };
    const beste = function (l) { return l.sort(function (a, b) { return kosten(a) - kosten(b) || a.r.cent / a.h.aantal - b.r.cent / b.h.aantal; })[0] || null; };
    const klaar = function (x, h, geschat) { return { winkel: x.r.winkel, naam: x.r.naam, cent: x.r.cent, nuCent: x.r.nuCent || null, actie: x.r.actie || null, inhoud: { aantal: Math.round(h * 100) / 100, eenheid: i.eenheid }, geschat: !!geschat, gezien: x.r.gezien || null, link: x.r.link || null }; };
    WINKELS.forEach(function (winkel) {
      const hier = alles.filter(function (x) { return x.r.winkel === winkel; });
      const weet = beste(hier.filter(function (x) { return x.h && gewonePak(x.h.aantal); }));
      const ander = alles.filter(function (x) { return x.r.winkel !== winkel && x.h; });
      // Zonder inhoud: hetzelfde soort pak bij de andere winkel met bijna dezelfde prijs. Dat is een schatting, en zo noemen we het ook.
      let gok = null;
      hier.filter(function (x) { return !x.h; }).forEach(function (x) {
        const huis = ander.filter(function (y) { return y.merk === x.merk; });
        const bio = huis.filter(function (y) { return y.bio === x.bio; });
        const lijkt = (bio.length ? bio : huis).map(function (y) { return { h: y.h.aantal, scheel: Math.abs(Math.log(x.r.cent / y.r.cent)) }; })
          .filter(function (y) { return y.scheel <= Math.log(1.35); }).sort(function (p, q) { return p.scheel - q.scheel || p.h - q.h; }); // bij twijfel het kleinste pak
        const zelfde = lijkt[0] || (w.los ? { h: w.gewoon, scheel: 1 } : null);
        if (!zelfde || !gewonePak(zelfde.h)) return;
        const prijs = Math.ceil(vraag / zelfde.h - 1e-9) * x.r.cent;
        if (!gok || prijs < gok.prijs || (prijs === gok.prijs && zelfde.scheel < gok.scheel)) gok = { x: x, h: zelfde.h, scheel: zelfde.scheel, prijs: prijs };
      });
      uit[winkel] = weet && !(gok && gok.prijs < kosten(weet) * 0.8) ? klaar(weet, weet.h.aantal, weet.h.geschat) : gok ? klaar(gok.x, gok.h, true) : null;
    });
    return uit;
  }

  /**
   * Per ingrediënt wat je kunt overnemen. gevonden: Map id → zoekresultaten. nodig: Map id → hoeveel het menu vraagt.
   * Heb je bij een winkel een eigen prijs, dan blijft die staan en stellen we niets voor.
   * Wat je eerder overnam en nu weer gevonden is, krijgt de prijs van nu.
   * → [{ id, naam, eigen: [winkel], rijen: [{ sleutel, winkel, cent, inhoud, geschat, gezien, link, naam, nuCent, actie, was, rij }] }], rij is voor aanbiedingen.bewaar
   */
  function voorstel(stand, ids, gevonden, nodig) {
    const bestaand = keuken.levend(stand, 'winkelproduct').filter(function (r) { return r.velden.prijs; });
    const namen = new Map(keuken.ingredienten(stand).map(function (i) { return [i.id, i.naam]; }));
    return ids.map(function (id) {
      const uit = { id: id, naam: namen.get(id) || 'Onbekend', eigen: [], rijen: [] };
      const lijst = gevonden.get(id) || [];
      const k = kies(id, lijst, nodig && nodig.get(id));
      WINKELS.forEach(function (w) {
        const hier = bestaand.filter(function (r) { return r.velden.ingredientId === id && r.velden.winkel === w; });
        if (hier.some(function (r) { return OPGEHAALD.indexOf(r.velden.bron) === -1; })) { uit.eigen.push(w); return; }
        const zelfde = function (r, x) { return !!r.velden.productlink && r.velden.productlink === overdracht.productlink(x.link, w); };
        const zet = function (x, al) {
          const inhoud = al && x.geschat ? al.velden.inhoud : x.inhoud;
          uit.rijen.push(Object.assign({}, x, { sleutel: id + '|' + w + '|' + uit.rijen.length, inhoud: inhoud, was: al ? al.velden.prijs.cent : null,
            rij: { winkel: w, naam: x.naam, ingredientId: id, inhoud: inhoud, prijs: { cent: x.cent, per: 'verpakking', soort: 'normaal' }, regel: null, tijdelijk: false, periode: null, bron: x.geschat ? 'schatting' : 'koopwizer', link: x.link, gezien: x.gezien || null, recordId: al ? al.recordId : null } }));
        };
        const nieuw = k[w];
        if (nieuw) zet(nieuw, hier.find(function (r) { return zelfde(r, nieuw); }));
        hier.forEach(function (r) {
          if (nieuw && zelfde(r, nieuw)) return;
          const x = lijst.find(function (y) { return y.winkel === w && zelfde(r, y); });
          if (x) zet(Object.assign({}, x, { inhoud: r.velden.inhoud, geschat: r.velden.bron === 'schatting' }), r);
        });
      });
      return uit;
    });
  }

  FE.gegevens.prijszoek = { PER_ID, kern, passend, kies, voorstel };
})(FE);
