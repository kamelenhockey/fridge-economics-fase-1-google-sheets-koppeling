/*
  Wat vind je lekker? Zoeken in alles wat de app kent (ingrediënten, gerechten, soorten eten en keukens) en je lijstje teruglezen.
  Bewaard wordt een gewoon smaakrecord: { soort, waarde, oordeel }. Een gerecht met vrije plekken bewaren we zonder vulling: 'gerecht:lasagne'.
*/
(function (FE) {
  'use strict';

  const { wensen } = FE.plan;
  const { normaal } = FE.gegevens.woorden;

  // Hoe je een gerecht met vrije plekken gewoon noemt. Achter de streep staan andere woorden waarop je het vindt.
  const TITEL = {
    roerbak: 'Roerbak met rijst of noedels|wok|roerbakschotel', satesaus: 'Noedels of rijst met satésaus|pindasaus|sate', nasi: 'Nasi|gebakken rijst|nasi goreng', bami: 'Bami|bami goreng|gebakken noedels', 'pasta-tomaat': 'Pasta met tomatensaus|spaghetti bolognese|pasta bolognese|spaghetti|penne', 'pasta-room': 'Pasta met roomsaus|spaghetti|tagliatelle', 'pasta-pesto': 'Pasta pesto|spaghetti pesto|groene pesto',
    macaronischotel: 'Pasta uit de oven|macaronischotel|macaroni|mac and cheese', lasagne: 'Lasagne', agv: 'Aardappels, groente en vlees of vis|avg|agv', stamppot: 'Stamppot|boerenkool|hutspot|zuurkool|andijvie', ovenplaat: 'Alles van de bakplaat|traybake|ovengroente|oven', curry: 'Curry|kokoscurry', kerrie: 'Kerrierijst|kip kerrie', chili: 'Chili con of sin carne|chili con carne|chili sin carne', wraps: 'Wraps|fajitas|tortilla', pita: 'Pita|pita shoarma|broodje shoarma',
    graanschotel: 'Couscous of bulgur met groente|couscous|bulgur', maaltijdsoep: 'Maaltijdsoep|soep', bonensoep: 'Bruinebonensoep|bruine bonensoep|soep', boerenomelet: 'Boerenomelet|omelet', gnocchi: 'Gnocchi', 'vis-oven': 'Vis uit de oven|ovenvis', aardappelschotel: 'Aardappelschotel uit de oven|ovenschotel|gratin', burritokom: 'Burritobowl|burrito bowl|mexicaanse rijst|rijstkom', wrappizza: 'Wrappizza', maaltijdsalade: 'Maaltijdsalade|salade', pannenkoek: 'Hartige pannenkoeken|spekpannenkoek|kaaspannenkoek|pannenkoeken',
    boterham: 'Boterhammen met beleg|boterham|brood', lunchwrap: 'Lunchwrap|wrap', lunchcrackers: 'Crackers met beleg|cracker', lunchsoep: 'Soep bij de lunch|soep|tomatensoep', graansalade: 'Pastasalade of couscoussalade|pastasalade|couscoussalade|rijstsalade', bonenlunch: 'Bonensalade', 'tosti-mix': 'Tosti|tosti ham kaas', omelet: 'Omelet op brood|omelet',
    pap: 'Havermoutpap|havermout|pap', zuivelkom: 'Yoghurt of kwark met muesli|yoghurt|kwark|muesli', nachtpap: 'Overnight oats|havermout uit de koelkast', broodfruit: 'Brood met fruit', crackerontbijt: 'Crackers met fruit', roerei: 'Roerei|scrambled eggs',
    woksaus: 'Wokgerecht met saus|teriyaki|chow mein|wok', 'thaise-curry': 'Thaise curry|rode curry|groene curry|gele curry', 'indiase-currysaus': 'Indiase curry|tikka masala|butter chicken|korma', dal: 'Dal|dahl|linzencurry', roti: 'Roti', pokebowl: 'Pokébowl|poke bowl|sushi bowl', 'gebakken-kom': 'Rijstkom met iets krokants|bibimbap|rijstkom', noedelsoep: 'Noedelsoep|ramen|pho|misosoep', 'gado-gado': 'Gado-gado', sate: 'Saté|kipsate|kipsaté', 'verse-loempia': 'Verse loempia’s|springrolls|spring rolls|rijstvellen',
    risotto: 'Risotto', tortellini: 'Tortellini of ravioli|gevulde pasta', 'pasta-potsaus': 'Pasta met saus uit een pot|pasta|spaghetti', 'pasta-rode-pesto': 'Pasta met rode pesto|rode pesto', carbonara: 'Pasta carbonara|carbonara|spaghetti carbonara', 'pasta-zalm': 'Pasta met zalm|pasta zalm|zalm', puttanesca: 'Pasta puttanesca', pizza: 'Pizza', pizzabodem: 'Snelle pizza|pizza', burger: 'Hamburger|burger|cheeseburger', 'friet-vlees': 'Friet met vlees of een snack|patat|friet', 'friet-vis': 'Fish and chips|kibbeling|lekkerbek|gebakken vis',
    'kip-appelmoes': 'Kip met friet en appelmoes|kip met appelmoes|kinderbord', spareribs: 'Spareribs|ribs', stoofpot: 'Stoofvlees|stoofpot|hachee|draadjesvlees', goulash: 'Goulash', kipstoof: 'Kipstoof|coq au vin|kippenstoof', hutspot: 'Hutspot', erwtensoep: 'Erwtensoep|snert', kapucijners: 'Kapucijners met spek|kapucijners', tajine: 'Tajine|tagine|marokkaans', parelcouscous: 'Parelcouscous met harissa|harissa', shakshuka: 'Shakshuka|eieren in tomatensaus', gyros: 'Gyros of shoarma|gyros|shoarma|kebab|grieks', kapsalon: 'Kapsalon',
    taco: 'Taco’s|taco|mexicaans', enchilada: 'Enchilada’s|enchilada', chilibonen: 'Snelle chili|chili', quiche: 'Quiche|hartige taart', 'hele-kip': 'Kip uit de oven|braadkip|kippenpoten', zoetzuur: 'Zoetzure kip of vlees|zoetzuur|babi pangang|foe yong hai', krokant: 'Schnitzel of kipnuggets|schnitzel|nuggets|kipschnitzel|krokante kip', 'gehaktbal-jus': 'Gehaktbal met jus|gehaktballen|bal gehakt|slavink', stoofpeer: 'Vlees met stoofpeertjes|stoofperen|stoofpeer', polenta: 'Romige polenta|polenta', 'zoete-pannenkoeken': 'Zoete pannenkoeken|pannenkoeken|poffertjes', mosselpan: 'Pasta met mosselen|mosselen|spaghetti vongole', vissoep: 'Vissoep|bouillabaisse',
    kippensoep: 'Kippensoep|soep', bonenschotel: 'Bonenschotel', 'halloumi-salade': 'Salade met halloumi of geitenkaas|halloumi|geitenkaassalade', 'bloemkool-tahin': 'Geroosterde bloemkool met tahin|bloemkool', 'pasta-plantaardig': 'Romige plantaardige pasta|vegan pasta', 'luxe-broodje': 'Luxe belegd broodje|broodje brie|broodje zalm|broodje', 'broodje-gezond': 'Broodje gezond', uitsmijter: 'Uitsmijter|gebakken ei', quesadilla: 'Quesadilla’s|quesadilla', 'tosti-luxe': 'Luxe tosti|tosti', caprese: 'Caprese|tomaat mozzarella', aardappelsalade: 'Aardappelsalade|huzarensalade', noedelsalade: 'Noedelsalade', rogge: 'Roggebrood met beleg|roggebrood', 'bonen-toast': 'Witte bonen op toast|beans on toast',
    'pap-noten': 'Havermout met noten|havermout', 'zuivel-noten': 'Yoghurt met granola en noten|granola|yoghurt', chiapudding: 'Chiapudding|chia', beschuit: 'Beschuit', ontbijtpannenkoekjes: 'Dikke ontbijtpannenkoekjes|american pancakes|pancakes', ovenhavermout: 'Havermout uit de oven|baked oats',
    'mac-cheese': 'Mac and cheese|mac en cheese|macaroni met kaas|macaronischotel', 'loaded-friet': 'Loaded fries|friet met gehakt|friet', 'friet-oorlog': 'Patatje oorlog|friet oorlog|patat oorlog|friet|patat', 'friet-stoofvlees': 'Friet met stoofvlees|friet stoofvlees|stoofvlees', roomschnitzel: 'Vlees met champignonroomsaus|schnitzel|jagerschnitzel|champignonroomsaus',
    'sate-friet': 'Saté met friet|sate met friet|kipsate|sate', 'fried-chicken': 'Krokante kip uit de oven|fried chicken|kfc|krokante kip', 'pulled-kip': 'Broodje pulled chicken|pulled chicken|pulled pork', gehaktballetjes: 'Pasta met gehaktballetjes|spaghetti met balletjes|gehaktballetjes', 'kruidenkaas-pasta': 'Pasta met kruidenkaas|boursin|pasta met boursin|romige pasta',
    'gnocchi-oven': 'Gnocchi uit de oven|gnocchi', 'macaroni-oud': 'Ouderwetse macaroni|macaroni|macaroni met ham en kaas|macaroni met gehakt', moussaka: 'Moussaka', jachtschotel: 'Jachtschotel|philosoof|shepherds pie', zuurkoolschotel: 'Zuurkoolschotel|zuurkool|zuurkool uit de oven',
    'ham-kaassaus': 'Witlof met ham en kaas|witlofschotel|prei met ham en kaas|bloemkool met kaassaus', gratin: 'Aardappelgratin|gratin', tartiflette: 'Tartiflette|aardappelschotel met spek en kaas', pastei: 'Hartige pastei|kippastei|pot pie|ragout', stroganoff: 'Stroganoff|biefstuk stroganoff',
    'worst-puree': 'Worst met puree en jus|braadworst|slavink|worst', 'gepofte-aardappel': 'Gepofte aardappel|gevulde aardappel|jacket potato', nachoschotel: 'Nachoschotel|nachos', 'turkse-pizza': 'Turkse pizza|lahmacun', broodpizza: 'Pizzabrood|pizza van brood|pizza', boterkip: 'Romige botercurry|butter chicken|boterkip', ketjapstoof: 'Vlees in ketjapsaus|babi ketjap|babi kecap|ajam ketjap',
    uiensoep: 'Uiensoep|soep', 'tomatensoep-tosti': 'Tomatensoep met een tosti|tomatensoep|soep|tosti', worstenbroodjes: 'Worstenbroodjes|saucijzenbroodje|worstenbroodje', croque: 'Croque monsieur|croque|tosti', 'broodje-warm': 'Broodje warm vlees|broodje hete kip|broodje shoarma', 'broodje-bal': 'Broodje gehaktbal|broodje bal', hotdog: 'Hotdog|hot dog|broodje knakworst|broodje worst',
    wentelteefjes: 'Wentelteefjes|french toast|verloren brood', 'broodje-ei-spek': 'Broodje ei met spek|broodje ei|bacon and eggs', 'pannenkoekjes-spek': 'Pannenkoekjes met spek|pannenkoeken|american pancakes'
  };
  const PER = FE.gegevens.gerechten.SJABLONEN.map(function (s) { const w = (TITEL[s.id] || s.id).split('|'); return { id: 'gerecht:' + s.id, naam: w[0], woorden: w.map(normaal), soort: s.soort || 'diner' }; });
  const TITELS = new Map(PER.map(function (x) { return [x.id, x.naam]; }));

  const WAT = { ingredient: 'Ingrediënt', recept: 'Gerecht', gerecht: 'Soort eten', keuken: 'Keuken', smaak: 'Smaak' };
  const BIJ = { ontbijt: 'Ontbijt', lunch: 'Lunch', diner: 'Avondeten' };
  const EXTRA = { comfort: 'comfort food|troostvoer|ongezond|fastfood|snacken', 'hoofd:kip': 'kipgerechten|alles met kip', 'hoofd:gehakt': 'gehaktgerechten', 'hoofd:rund': 'rundvlees', 'hoofd:varken': 'varkensvlees', 'hoofd:kikkererwten': 'kikkererwten', 'hoofd:bonen': 'bonen', 'hoofd:linzen': 'linzen', 'hoofd:tofu': 'tofu en tempeh', 'hoofd:kaas': 'kaasgerechten' };

  /** Hoe goed past dit woord? 0 is precies, 1 begint ermee, 2 ergens in de naam, null past niet. */
  function past(woorden, n) {
    let beste = null;
    woorden.forEach(function (w) { const p = w === n ? 0 : w.indexOf(n) === 0 ? 1 : (' ' + w).indexOf(' ' + n) !== -1 ? 2 : n.length > 3 && w.indexOf(n) !== -1 ? 3 : null; if (p != null && (beste == null || p < beste)) beste = p; });
    return beste;
  }

  /**
   * Alles wat bij je zoekwoord hoort, het best passende eerst. → [{ soort, waarde, naam, wat }]
   * ingredienten: [ingrediënt], recepten: de vaste en eigen recepten
   */
  function zoek(tekst, ingredienten, recepten, aantal) {
    const n = normaal(tekst);
    if (n.length < 2) return [];
    const uit = [];
    const zet = function (soort, waarde, naam, wat, p, voor) { if (p != null && (n.length > 2 || p < 2) && !uit.some(function (x) { return normaal(x.naam) === normaal(naam); })) uit.push({ soort: soort, waarde: waarde, naam: naam, wat: wat, p: p, voor: voor }); };
    Object.keys(wensen.HOOFD).forEach(function (id) { zet('ingredient', id, wensen.HOOFD[id], 'Alle gerechten hiermee', past([normaal(wensen.HOOFD[id])].concat(EXTRA[id] ? EXTRA[id].split('|').map(normaal) : [], normaal(id.slice(6))), n), 0); });
    Object.keys(wensen.GROEPEN).forEach(function (id) { zet('ingredient', id, wensen.GROEPEN[id], 'Alle gerechten hiermee', past([normaal(wensen.GROEPEN[id])], n), 0); });
    Object.keys(wensen.GERECHTEN).forEach(function (id) { zet('gerecht', id, wensen.GERECHTEN[id], WAT.gerecht, past([normaal(wensen.GERECHTEN[id]), id].concat(EXTRA[id] ? EXTRA[id].split('|').map(normaal) : []), n), 1); });
    const precies = FE.gegevens.woorden.zoek(tekst, ingredienten);
    const kent = new Map(FE.gegevens.woorden.vulAan(tekst, ingredienten, 40).map(function (i) { return [i.id, i]; }));
    ingredienten.forEach(function (i) {
      const p = past([normaal(i.naam)], n);
      if (precies && precies.zeker && precies.ingredient.id === i.id) zet('ingredient', i.id, i.naam, WAT.ingredient, 0, 2);
      else if (p != null) zet('ingredient', i.id, i.naam, WAT.ingredient, p, 2);
      else if (kent.has(i.id) && n.length > 3) zet('ingredient', i.id, i.naam, WAT.ingredient, 3, 2);
    });
    PER.forEach(function (x) { const p = past(x.woorden, n); zet('recept', x.id, x.naam, 'Gerecht voor ' + BIJ[x.soort].toLowerCase(), p === 0 && normaal(x.naam) !== n ? 0.5 : p, 3); });
    recepten.forEach(function (r) { const p = past([normaal(r.naam)], n); zet('recept', r.id, r.naam, 'Gerecht voor ' + BIJ[r.soorten[0]].toLowerCase(), p == null ? null : p + 0.5, 4); });
    Object.keys(wensen.KEUKENS).forEach(function (id) { zet('keuken', id, wensen.KEUKENS[id], WAT.keuken, past([normaal(wensen.KEUKENS[id])], n), 5); });
    Object.keys(wensen.SMAKEN).forEach(function (id) { zet('smaak', id, wensen.SMAKEN[id], WAT.smaak, past([normaal(wensen.SMAKEN[id])], n), 6); });
    return uit.sort(function (a, b) { return a.p - b.p || a.voor - b.voor || (a.naam < b.naam ? -1 : 1); }).slice(0, aantal || 12).map(function (x) { return { soort: x.soort, waarde: x.waarde, naam: x.naam, wat: x.wat }; });
  }

  /** Je lijstje: alles met dit oordeel. → [{ soort, waarde, naam, oordeel }] in vaste volgorde */
  function lijst(voorkeur, naamVan, oordelen) {
    const uit = [];
    ['recept', 'gerecht', 'ingredient', 'keuken', 'smaak'].forEach(function (soort) {
      const eigen = [];
      Object.keys(voorkeur[soort]).forEach(function (id) {
        if (oordelen.indexOf(voorkeur[soort][id]) === -1) return;
        const naam = { recept: TITELS.get(id), gerecht: wensen.GERECHTEN[id], keuken: wensen.KEUKENS[id], smaak: wensen.SMAKEN[id], ingredient: wensen.HOOFD[id] || wensen.GROEPEN[id] }[soort] || naamVan(soort, id);
        if (naam) eigen.push({ soort: soort, waarde: id, naam: naam, oordeel: voorkeur[soort][id] });
      });
      uit.push.apply(uit, eigen.sort(function (a, b) { return a.naam < b.naam ? -1 : 1; }));
    });
    return uit;
  }

  /** Welke dingen van je lijstje zitten er in dit gerecht? → [naam] */
  function inGerecht(r, profiel, ingredienten) {
    return FE.plan.meten.lekker(r, profiel, ingredienten).map(function (id) {
      const k = id.slice(id.indexOf(':') + 1);
      return id === r.id ? r.naam : id.indexOf('soort:') === 0 ? wensen.GERECHTEN[k] : id.indexOf('keuken:') === 0 ? wensen.KEUKENS[k] : wensen.HOOFD[id] || wensen.GROEPEN[id] || TITELS.get(id) || (ingredienten.get(id) || {}).naam;
    }).filter(function (n, i, l) { return n && l.indexOf(n) === i; });
  }

  FE.gegevens.lekker = { TITELS, zoek, lijst, inGerecht, WAT };
})(FE);
