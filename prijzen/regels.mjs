/*
  Welk winkelproduct hoort bij welk ingrediënt? Dit zijn de regels. Ze zijn met de hand nagekeken op het hele assortiment.

  schap     in welke schappen we kijken, zie SCHAPPEN. Een product uit een ander schap telt nooit mee.
  ja        dit moet in de naam staan
  nee       dit mag er niet in staan. Daarnaast geldt NOOIT voor alles, behalve de woorden die een regel zelf noemt bij mag.
  stuk      zoveel gram rekenen we per stuk als de winkel per stuk verkoopt, of als het recept in stuks rekent
  uitlek    zoveel van het gewicht op het pak houd je over na afgieten. Jumbo rekent zelf al met wat je overhoudt.
  telt      voor recepten in stuks: 'pak' leest het aantal uit de naam of de maat ("6 stuks")
  brood     een heel brood heeft ongeveer 22 sneetjes, een half 11
  kilo      [laagste, hoogste] redelijke prijs in euro per kilo, liter of stuk. Alles daarbuiten is waarschijnlijk een vergissing en valt weg.
*/

// Verandert er iets in dit bestand, verhoog dan dit getal. Dan leest het programma de schappen van AH meteen opnieuw.
export const VERSIE = 1;

// In hele stuks en in milliliters, net als in de app (js/gegevens/ingredienten.js). De rest is in grammen.
export const STUKS = ['Paprika', 'Courgette', 'Aubergine', 'Appels', 'Bananen', 'Peren', 'Sinaasappels', 'Mandarijnen', 'Kiwi’s', 'Avocado’s', 'Schnitzels', 'Vissticks', 'Eieren', 'Brood', 'Wraps', 'Pitabroodjes', 'Naanbrood', 'Crackers', 'Groentebouillon'];
export const ML = ['Halfvolle melk', 'Kookroom', 'Kokosmelk', 'Olijfolie', 'Sojasaus', 'Ketjap'];

// Jumbo: het adres van het schap. ah: het nummer van het overzicht bij AH Prijsindex. Daar horen ook alle schappen onder te zitten die een maat kleiner zijn.
const AGF = 'aardappelen,-groente-en-fruit/';
const VLEES = 'vlees,-vis-en-vega/';
const WAREN = 'vleeswaren,-kaas-en-tapas/';
const ZUIVEL = 'zuivel,-boter-en-eieren/';
const BLIK = 'conserven,-soepen,-sauzen,-olien/';
const ONTBIJT = 'ontbijt,-broodbeleg-en-bakproducten/';
const WERELD = 'wereldkeukens,-kruiden,-pasta-en-rijst/';
export const SCHAPPEN = {
  groente: { jumbo: [AGF + 'groente', AGF + 'groentemix-en-stamppot', AGF + 'sla-en-salade', AGF + 'uien-en-knoflook'], ah: [1945, 5898, 1262, 5897, 1385, 1768, 7086, 5159, 1419, 1342, 10151, 1709] },
  aardappel: { jumbo: [AGF + 'aardappelen'], ah: [1789, 1709] },
  fruit: { jumbo: [AGF + 'fruit'], ah: [884, 20886, 20890, 20887, 20888] },
  blik: { jumbo: [BLIK + 'groenteconserven', AGF + 'pitten-en-zuidvruchten'], ah: [2723] },
  tomaat: { jumbo: [WERELD + 'mediterrane-keuken/tomatenblokjes-en-puree'], ah: [2723] },
  diepgroente: { jumbo: ['diepvries/groente'], ah: [5883] },
  diepfruit: { jumbo: ['diepvries/fruit'], ah: [5882] },
  droogfruit: { jumbo: [AGF + 'pitten-en-zuidvruchten', ONTBIJT + 'bakproducten/baktoevoegingen/gedroogde-vruchten'], ah: [8342, 1352, 10299] },
  vlees: { jumbo: [VLEES + 'gehakt,-worst-en-burgers', VLEES + 'kip-en-kalkoen', VLEES + 'varkensvlees', VLEES + 'halal'], ah: [1226, 1479, 1477, 1643, 9184, 44150] },
  vis: { jumbo: [VLEES + 'vis', 'diepvries/vis'], ah: [6539, 1492, 6360, 10239, 2601, 44880] },
  visblik: { jumbo: [BLIK + 'visconserven'], ah: [2726] },
  vega: { jumbo: [VLEES + 'vleesvervangers'], ah: [19359, 18041] },
  hummus: { jumbo: [WAREN + 'broodsalades,-hummus-en-spreads/hummus'], ah: [9551] },
  vleeswaren: { jumbo: [WAREN + 'gesneden-vleeswaren-en-worst/ham', WAREN + 'gesneden-vleeswaren-en-worst/kipfilet,-kalkoenfilet', WAREN + 'gesneden-vleeswaren-en-worst/spek,-bacon'], ah: [19914, 19945] },
  kaas: { jumbo: [WAREN + 'kaas-voor-de-maaltijd', WAREN + 'kaas-voor-op-brood', WAREN + 'kaas-voor-de-borrel/geitenkaas,-schapenkaas'], ah: [18541, 8444, 8572, 18549, 18539] },
  zuivel: { jumbo: [ZUIVEL + 'verse-melk', ZUIVEL + 'yoghurt-en-kwark/yoghurt-en-skyr/halfvolle-yoghurt', ZUIVEL + 'yoghurt-en-kwark/yoghurt-en-skyr/griekse-yoghurt', ZUIVEL + 'yoghurt-en-kwark/yoghurt-en-skyr/skyr', ZUIVEL + 'yoghurt-en-kwark/kwark/magere-kwark', ZUIVEL + 'slagroom,-creme-fraiche-en-kookroom', ZUIVEL + 'boter-en-margarine/roomboter'], ah: [1319, 2326, 20878, 1544, 951] },
  eieren: { jumbo: [ZUIVEL + 'eieren'], ah: [2335] },
  brood: { jumbo: ['brood-en-gebak/broden'], ah: [2186] },
  platbrood: { jumbo: ['brood-en-gebak/afbakbrood/pita', WERELD + 'mexicaanse-keuken/wraps-en-tacos', WERELD + 'middenoosterse-keuken', WERELD + 'aziatische-keuken/indiase-keuken'], ah: [2186, 3301, 20195, 4182, 21300, 10206] },
  crackers: { jumbo: [ONTBIJT + 'beschuit,-crackers-en-rijstwafels/crackers,-knackebrod'], ah: [2206] },
  ontbijt: { jumbo: [ONTBIJT + 'ontbijtgranen/havermout', ONTBIJT + 'ontbijtgranen/muesli'], ah: [1019] },
  beleg: { jumbo: [ONTBIJT + 'zoet-broodbeleg/pindakaas', ONTBIJT + 'zoet-broodbeleg/jam', ONTBIJT + 'zoet-broodbeleg/honing'], ah: [962] },
  bakken: { jumbo: [ONTBIJT + 'bakproducten/basismelen'], ah: [10299] },
  pasta: { jumbo: [WERELD + 'pasta'], ah: [1405, 2235, 6893] },
  rijst: { jumbo: [WERELD + 'rijst,-mie-en-noedels', WERELD + 'couscous,-quinoa-en-bulgur'], ah: [1451, 1326, 1014, 10206] },
  kokos: { jumbo: [WERELD + 'aziatische-keuken/kokosmelk'], ah: [10206] },
  boemboe: { jumbo: [WERELD + 'aziatische-keuken/boemboe-en-currypasta', WERELD + 'aziatische-keuken/indonesische-keuken'], ah: [10206] },
  aziesaus: { jumbo: [WERELD + 'aziatische-keuken/bijgerechten-en-sauzen'], ah: [10206, 10480] },
  pesto: { jumbo: [WERELD + 'mediterrane-keuken/pesto'], ah: [2235, 10480] },
  mexicaans: { jumbo: [WERELD + 'mexicaanse-keuken/kruidenmixen', WERELD + 'maaltijdpakketten-en-mixen/maaltijdkruidenmixen'], ah: [4182, 20447] },
  kruiden: { jumbo: [WERELD + 'kruiden-en-specerijen/gedroogde-kruiden', WERELD + 'kruiden-en-specerijen/kruidenmix-voor-vlees', WERELD + 'kruiden-en-specerijen/meer-kruidenmixen'], ah: [20447, 2235, 21300] },
  olie: { jumbo: [BLIK + 'olien-en-frituurvet/olijfolie'], ah: [20448] },
  bouillon: { jumbo: [BLIK + 'soep/bouillon-en-fond'], ah: [1070] }
};

// Samengestelde producten zijn nooit een los ingrediënt.
const NOOIT = 'soep|salade|maaltijd|meals|vers aan tafel|pakket|pizza|chips|snack|quiche|gourmet|fondue|spies|sate|burger|nugget|kroket|croquet|bitterbal|borrel|schotel|gevuld|kant.en.klaar|kids|kinder|baby|maanden|smoothie|sap|shot|superfruit|1fruit|toetje|koek|taart|ijs|popcorn|hapje|sushi|ravioli|tortellini|smaak|cadeau|kerst|mix|kit|spread|dip|rauwkost|kruidenboter|airfryer|en croute|bouillon met';

// [ingrediënt, schap, ja, nee, instellingen]
const RIJEN = [
  // ---------- Groente ----------
  ['Tomaten', 'groente', 'tomaten|tomaat', 'cherry|snoep|snack|gedroogd|mini|romatica|tros.*cherry|pomodor|gerst|coeur|kumato|tasty|honing|mozzarella|basil|olie|gegrild|geroosterd|saus|puree', { stuk: 100, kilo: [0.8, 9] }],
  ['Komkommer', 'groente', 'komkommer', 'snack|mini|snoep|zoetzuur|plak|sticks|gesneden|dille|augurk', { stuk: 350, kilo: [0.8, 9] }],
  ['Paprika', 'groente', 'paprika', 'snack|snoep|punt|zoete|mini|gesneden|reep|blok|gegrild|geroosterd|gemar|poeder|wok|\\bui\\b|groente|courgette|baba|aardappel|kruidenmix', { mag: 'mix', stuk: 160, telt: 'pak', kilo: [0.3, 3] }],
  ['Courgette', 'groente', 'courgette', 'spaghetti|gesneden|gegrild|gemar|reep|blok|plak|slierten|lint|paprika|mini|wok|groente|pasta|aubergine|gele', { stuk: 300, telt: 'pak', kilo: [0.4, 3] }],
  ['Aubergine', 'groente', 'aubergine', 'gegrild|gemar|plak|blok|mini|courgette|groente', { stuk: 300, telt: 'pak', kilo: [0.4, 3] }],
  ['Broccoli', 'groente|diepgroente', 'broccoli', 'rijst|bloemkool|rosti|puree|wok|groente|mini|bimi|kiem|scheut|roerbak|saus|kaas|wortel|linzen|pompoen', { stuk: 500, kilo: [1, 14] }],
  ['Bloemkool', 'groente|diepgroente', 'bloemkool', 'rijst|broccoli|rosti|puree|wok|groente|saus|kaas|roerbak|gekleurd|romanesco|curry', { stuk: 800, kilo: [1, 12] }],
  ['Spitskool', 'groente', 'spitskool', 'wortel|roerbak|wok|rauwkost|curry|rode|quinoa', { stuk: 700, kilo: [0.8, 10] }],
  ['Witte kool', 'groente', 'witte ?kool', 'zuur|rauwkost|coleslaw|wok', { stuk: 1200, kilo: [0.5, 8] }],
  ['Rodekool', 'groente|blik|diepgroente', 'rode ?kool', 'rauwkost|zuur|roerbak|spitskool', { stuk: 1000, kilo: [0.4, 9] }],
  ['Prei', 'groente|diepgroente', '\\bprei\\b|preiringen', 'roerbak|wok|\\bui\\b|champignon|bosui|kerrie|room|spek|groente|creme|peen|oven', { stuk: 200, kilo: [1, 12] }],
  ['Champignons', 'groente', 'champignon', 'gegrild|gemar|groente|\\bui\\b|reuze|portobello|spek|roerbak|wok|knoflook|kruiden', { kilo: [2.5, 14] }],
  ['Sperziebonen', 'groente|diepgroente', 'sperzieb', 'wok|roerbak|groente|wortel|spek|schnitzel', { kilo: [2, 14] }],
  ['Snijbonen', 'groente|diepgroente', 'snijbo', 'wok|roerbak|groente|kebab', { kilo: [2, 16] }],
  ['Andijvie', 'groente|diepgroente', 'andijvie', 'stamp|rauwkost|krul|a la|gehakt|puree', { stuk: 600, kilo: [1, 12] }],
  ['Witlof', 'groente', 'witlof', 'rood|rauwkost|gesneden rauw', { stuk: 120, kilo: [1.5, 12] }],
  ['Pompoen', 'groente|diepgroente', 'pompoen', 'pit|curry|wok|roerbak|zoete aard|groente|mini|spaghetti|risotto|wortel|puree', { stuk: 1000, kilo: [0.8, 12] }],
  ['Spruitjes', 'groente|diepgroente', 'spruit', 'kiem|tauge|taugé|bloem|spek|alfalfa|roerbak|wok|stamp|groente', { kilo: [1.2, 12] }],
  ['Chinese kool', 'groente', 'chinese ?kool', 'wok|roerbak', { stuk: 800, kilo: [0.8, 9] }],
  ['Paksoi', 'groente', 'paksoi|pak choi|bok choy', 'wok|roerbak|groente', { stuk: 300, kilo: [1.5, 14] }],
  ['Rode bieten', 'groente|blik', 'biet', 'geel|gele|chioggia|rauwkost|spaghetti|spiraal|zuur|pot|feta|hummus|appel|rauwe|gerasp|met ui|sticks|los$|bieten los|plakken|schijven|hak', { kilo: [0.8, 10], uitlek: 1 }],
  ['Wortels', 'groente|diepgroente', 'wortel|peen', 'snack|snoep|mini|pastinaak|spitskool|erwt|doperwt|bos|bio.*sap|rauwkost|groente|julienne|bundel|prei|hutspot|regenboog|knol|petersel|schorsen|gele|broccoli|geschrapt', { stuk: 90, kilo: [0.4, 7] }],
  ['Uien', 'groente', '\\bui\\b|\\buien\\b', 'lente|bos|zilver|gebakken|gefruit|sjalot|gesnipperd|gesneden|snipper|prei|ringen|champignon|zoete|paprika|wortel|kruiden|roerbak|rode|knoflook|hutspot|tomaat', { stuk: 90, kilo: [0.4, 6] }],
  ['Knoflook', 'groente', 'knoflook', 'gesneden|gepeld|zwarte|olie|kruiden|poeder|gehakt|champignon|teentjes|aardappel|puree|gemberpasta|roerbak|boter|saus', { stuk: 60, kilo: [3, 35] }],
  ['IJsbergsla', 'groente', 'ijsberg', 'gemengd|melange|rauwkost|mais|wortel', { stuk: 400, kilo: [1, 12], mag: 'ijs' }],
  ['Verse spinazie', 'groente', 'spinazie', 'a la|diepvries|gehakt|room|wok|rucola|melange|deelblok|gemengd|bladspinazie|boursin|hak ', { kilo: [2, 16] }],
  ['Spinazie', 'diepgroente', 'spinazie', 'a la|room|crème|creme|kaas|knoflook|wok|boursin', { kilo: [1, 8] }],
  ['Boerenkool', 'groente|diepgroente', 'boerenkool', 'stamp|chips|rauwkost|worst|aardappel|wok', { kilo: [1, 9] }],
  ['Wokgroente', 'groente', 'wok|roerbak', 'saus|rijst|noedel|mie|kip|spek|champignon mix|pasta|tauge|taugé|verspakket|aardappel|ui en|bonen|kruiden', { kilo: [2, 14], mag: 'mix' }],
  ['Zuurkool', 'groente|blik', 'zuurkool', 'spek|worst|stamp|ananas|rauwkost|curry|rode|kerrie', { kilo: [0.8, 9] }],
  ['Zoete aardappelen', 'aardappel', 'zoete aardappel|bataat', 'friet|puree|rösti|rosti|wedge|partjes|pompoen|wok|gekruid|kruiden|blok|gegrild|geschild', { stuk: 250, kilo: [1, 8] }],
  ['Krieltjes', 'aardappel', 'kriel', 'kruid|rozemarijn|knoflook|spek|gebakken|gegrild|paprika|provenc|oven|tijm|airfryer|zeezout|truffel|bbq|bistro|bourgond', { kilo: [0.9, 8] }],
  ['Aardappelen', 'aardappel', 'aardappel', 'zoete|kriel|friet|puree|rösti|rosti|partjes|wedge|schijf|gebakken|gratin|kruid|blok|frites|geschild|kruimels|spek|poffer|oven|plak|truffel|gegrild|knoflook|bak |rozemarijn|salade|airfryer|gegaard|parten', { kilo: [0.4, 3.5] }],
  ['Doperwten', 'diepgroente|blik', 'doperwt|erwten', 'wortel|groente|peul|kikker|split|kapucij|grauwe|spliterwt|wasabi|jonge peul|mais|met ', { kilo: [1, 9], uitlek: 0.62, vers: /diepvries/ }],
  // ---------- Fruit ----------
  ['Appels', 'fruit', 'appel|elstar|jonagold|goudrenet|braeburn|kanzi|pink lady|royal gala|\\bgala\\b|junami|granny|fuji', 'moes|sinaas|granaat|ananas|schijf|part|peer|gesneden|stukjes|mini|aard|kaneel|gedroogd|kaki|kool|gember|citroen|pruim|healthy', { stuk: 135, telt: 'pak', kilo: [0.12, 1.2] }],
  ['Bananen', 'fruit', 'banaan|bananen', 'bak|gedroogd|chips|kook|snoep|rood', { stuk: 180, telt: 'pak', kilo: [0.12, 0.8] }],
  ['Peren', 'fruit', '\\bper(en|e)\\b|\\bpeer\\b|conference|doyenn', 'appel|stoof|gedroogd|sap|nashi|siroop|gieser|kool|healthy|vriesvers', { stuk: 170, telt: 'pak', kilo: [0.15, 1.3] }],
  ['Sinaasappels', 'fruit', 'sinaasappel', 'bloed|gedroogd|part|labneh|olijven|aardbei|banaan|drank', { stuk: 200, telt: 'pak', kilo: [0.15, 1.3] }],
  ['Mandarijnen', 'fruit', 'mandarijn|clementine', 'part|sap|appel|gember', { stuk: 80, telt: 'pak', kilo: [0.06, 0.8] }],
  ['Kiwi’s', 'fruit', 'kiwi', 'gold|sungold|geel|yellow|bes|schijf|aardbei|druif|vriesvers', { stuk: 85, telt: 'pak', kilo: [0.1, 0.9] }],
  ['Druiven', 'fruit', 'druif|druiven', 'gedroogd|kiwi|appel|mix|aardbei|vriesvers', { kilo: [2, 14] }],
  ['Diepvriesfruit', 'diepfruit', 'fruit|bessen|frambozen|aardbeien|bosvruchten|mango|kersen|bramen', 'ijs|acai|açai|pitaya|avocado|yoghurt|ananas|balletjes|puree|iglo', { kilo: [2.5, 16], mag: 'mix|smoothie' }],
  ['Avocado’s', 'groente|fruit', 'avocado', 'guacamole|gesneden|diepvries|vriesvers|stukjes|olie', { stuk: 170, telt: 'pak', kilo: [0.4, 2.8] }],
  ['Rozijnen', 'droogfruit', 'rozijn', 'krent|yoghurt|choco|noten|studenten|gele|jumbo rozijnen|abrikoos|muesli|graan|peijnenburg|brinta|thompson|mix|walno', { kilo: [2, 20] }],
  // ---------- Vlees, vis en vega ----------
  ['Kipfilet', 'vlees', 'kipfilet', 'reep|blok|gemar|kruid|gerookt|plak|carpaccio|schnitzel|gepaneerd|krokant|haas|gegaard|gebraden|piri|kerrie|shoarma|pesto|knoflook|spek|bacon|cordon|gyros|rollade|kipfiletlap|italiaan|mexica|honing|hot|tandoori|minut|cajun|bbq|roerbak|paprika|stoofpeer|walnoot|peertjes|excellent', { kilo: [6, 26] }],
  ['Kipdijfilet', 'vlees', 'kipdij|dijfilet|kippendij', 'reep|blok|gemar|kruid|gerookt|gyros|shoarma|kerrie|pesto|knoflook|gepaneerd|krokant|piri|hot|honing|spare|souvlaki|ketjap|bbq|met bot|teriyaki|tandoori|mexica|cajun|paprika|vleugel|coq|doner|drumfilet|oven', { kilo: [6, 24] }],
  ['Kipdrumsticks', 'vlees', 'drumstick|kippenbout|kippenpoot|kippenpoten|kipdrums', 'kruid|gemar|gekruid|piri|hot|bbq|honing|gegaard|gebraden|krokant|knoflook|gepaneerd|mexica|sticky', { stuk: 110, kilo: [2.5, 14] }],
  ['Kipgehakt', 'vlees', 'kipgehakt|kippengehakt', 'bal|kruid|gekruid|staaf|slavink|rol', { kilo: [5, 18] }],
  ['Rundergehakt', 'vlees', 'rundergehakt|rundgehakt', 'half|bal|gekruid|kruid|staaf|tartaar|vega|plant|rol|italiaans|mexica|brood|slavink|deli', { kilo: [6, 24] }],
  ['Half-om-halfgehakt', 'vlees', 'half.?om.?half|gemengd gehakt|h.o.h', 'bal|gekruid|kruid|staaf|vega|rol|brood|slavink|saucijs|worst', { kilo: [5, 19] }],
  ['Speklappen', 'vlees', 'speklap', 'gemar|gekruid|kruid|gerookt|ketjap|bbq|zuurkool|gegaard|knoflook|plak|zeeuws|smokey|bacon', { kilo: [5, 22] }],
  ['Spekblokjes', 'vlees|vleeswaren', 'spekblok|spekreep|spekjes|spekdobbel|magere spek|baconblok|baconreep', 'vega|plant|\\bui\\b|kruid|champignon|kip|vetspek|drooggezouten', { kilo: [5, 24] }],
  ['Shoarmavlees', 'vlees', 'shoarma', 'kip|broodje|pita|kruiden|saus|vega|plant|schotel|lam|deeg', { kilo: [6, 24] }],
  ['Varkensfilet', 'vlees', 'varkensfilet|filetlap|varkenslap|hamlap|varkensfricandeau|varkensoester|varkensreep|varkensblok', 'gemar|kruid|gekruid|rollade|gegaard|gebraden|gerookt|plak|bbq|knoflook|pesto|haas|stoof|karbonade', { kilo: [5, 24] }],
  ['Verse worst', 'vlees', 'braadworst|verse worst|runderworst|varkensworst|saucijs|saucijzen', 'broodje|kip|vega|plant|chipolata|merguez|bbq|grill|mini|gegaard|venkel|lam|gekookt|deeg|kaas|uit|curry|rookworst|knak', { kilo: [5, 22] }],
  ['Rookworst', 'vlees', 'rookworst', 'mini|vega|plant|kip|plak|stamp|hotdog|broodje|kalkoen|cocktail|kaas', { kilo: [4, 20] }],
  ['Schnitzels', 'vlees', 'schnitzel', 'vega|plant|kip|kalkoen|kaas|cordon|mini|puree|saus|vis|\\bui\\b|zigeuner|naturel|ongepaneerd|valess|gehakt|mozzarella|gouda|hongaar', { telt: 'pak', stuk: 120, kilo: [0.6, 4] }],
  ['Ham', 'vleeswaren', '\\bham\\b|achterham|schouderham|beenham|boerenham|gekookte ham', 'rauw|parma|serrano|gerookt|kaas|vega|plant|blok|rauwe|ardenner|kalkoen|kip|coburg|iberico|prosciutto|salami|spek|ei|prei|hawai|stuk|zwarte woud|schwarz|cooked|gegrild|jamon|roasted|slagers.*ca', { kilo: [6, 32] }],
  ['Kipfiletplakken', 'vleeswaren', 'kipfilet', 'vega|plant|kruid|gerookt|kerrie|spek|pesto|salade|reep|blok|bacon|paprika|cajun|kalkoen|truffel|gegrild|honing|piri|carpaccio|rollade|chili|pittig|shoarma|roasted|zongedroogd|overgebakken|barbecue|oven|kruiden|mexica', { kilo: [8, 36] }],
  ['Zalmfilet', 'vis', 'zalm', 'gerookt|snipper|salade|gemar|kruid|burger|wrap|carpaccio|tartaar|sashimi|spinazie|blok|haas|pesto|mousse|bladerdeeg|roerbak|vega|sticks|ceviche|teriyaki|gravad|gegrild|warmgerookt|citroen|moot|plak|kibbeling|knoflook|dille|hot|smoked|honing|forel|warm|lak|croute|krokant|vivera|plantaard|daslook|tataki|excellent|pangasius', { stuk: 125, kilo: [12, 45] }],
  ['Witvis', 'vis', 'kabeljauw|koolvis|pangasius|tilapia|heek|witvis|schelvis|wijting|alaska pollak|panga', 'gepaneerd|krokant|kruid|gemar|kibbeling|stick|gebakken|spinazie|bordelaise|burger|lekkerbek|saus|kaas|broccoli|gerookt|pesto|filetblok|citroen|beslag|tempura|knoflook|provenc|fish|kids|leng|gratin|zalm|hot|teriyaki|vega|schnitzel|balletjes|garnalen', { kilo: [6, 38] }],
  ['Garnalen', 'vis', 'garnaal|garnalen|gamba|scampi', 'salade|knoflook|gemar|kruid|gepaneerd|hollandse|noorse|cocktail|vega|plant|krokant|tempura|argentijn|spies|kroket|olie|sambal|torpedo|chili|peper|wok|ongepeld|heel|saus|look|zalm|oven|pangasius|marinade|beslag|viskraam', { kilo: [9, 45] }],
  ['Tonijn', 'visblik', 'tonijn', 'salade|saus|spread|mais|bonen|pasta|couscous|citroen|chili|peper|tomaat|vega|knoflook|kruid|olijf.*capp|ventresca|filets|groente|pate|bowl', { uitlek: 0.72, kilo: [5, 40] }],
  ['Vissticks', 'vis', 'visstick|fish ?stick|fishstick', 'vega|plant|mini|zalm|vegan', { telt: 'pak', stuk: 28, kilo: [0.08, 0.7], mag: 'sticks|kids' }],
  ['Tofu', 'vega', 'tofu', 'gemar|gerookt|kruid|zijde|gebakken|reep|blok.*(teriyaki|sate)|teriyaki|zoet|curry|truffel|ketjap|pesto|gefrituurd|balletjes|puffs|spicy|knoflook|sesam|basil|silken|zachte|crispy|a la minute|chili', { kilo: [3, 18] }],
  ['Tempeh', 'vega', 'tempeh', 'gemar|kruid|ketjap|zoet|gebakken|chips|spicy|sambal|teriyaki|rendang|reep|stukjes|curry|aziatisch|crispy|gerookt|gochujang', { kilo: [4, 20] }],
  ['Vegetarisch gehakt', 'vega', '(plant|vega|terra|vivera).*gehakt', 'bal|kruid|gekruid|tex|mexic|rundergehakt|staaf|italiaan|kipgehakt|schnitzel|gebraden|vleesbrood', { kilo: [6, 26], mag: 'mix' }],
  ['Falafel', 'vega', 'falafel', 'saus|mix|wrap|broodje|kruiden|poeder|biet|zoete|tomaat|topping|courgette', { kilo: [4, 24] }],
  ['Hummus', 'hummus', 'hummus|houmous', 'chips|stick|mini|dip.*groente|trio|selectie|cup|broodje|falafel|pakket|paprika|tomaat|mango|paddenst|chipotle|citroen|knoflook|olijf|biet|truffel|harissa|avocado|zaatar|curry|kikkererwten|pesto|labneh|groente|pompoen', { kilo: [3.5, 24], mag: 'spread|dip' }],
  // ---------- Zuivel, kaas en eieren ----------
  ['Eieren', 'eieren', '\\beieren|eieren\\b', 'gekookt|struif|eiwit|wit\\b|gekleurd|kwartel|gepeld|dooier|vloeibaar|plant|vervang|paas|likeur|drink|yoghurt|kwark|spiegel|omelet', { telt: 'pak', stuk: 60, kilo: [0.14, 0.7] }],
  ['Halfvolle melk', 'zuivel', 'halfvolle.*melk', 'karne|choco|geit|lactose|koffie|protein|poeder|houdbaar|lang|optimel|vanille|gecondens|yoghurt|cup|lactofree|houdba', { kilo: [0.6, 3] }],
  ['Halfvolle yoghurt', 'zuivel', 'halfvolle.*yoghurt|yoghurt.*halfvol', 'vanille|aard|fruit|drink|honing|muesli|choco|bosvruchten|perzik|mango|stracciatella|kers|citroen|framboos|limoen|lactose|geit|protein|kokos|skyr|grieks|kwark|granaat|peer|krokant|granola', { kilo: [0.6, 5] }],
  ['Griekse yoghurt', 'zuivel', 'griekse.*yoghurt|yoghurt.*grieks|griekse stijl', 'vanille|aard|fruit|drink|honing|muesli|choco|bosvruchten|perzik|mango|stracciatella|kers|citroen|framboos|limoen|geit|kokos|granaat|peer|krokant|granola|vijg|walnoot|lemon|plant|soja|blauwe|passie|knoflook|cheesecake|appel', { kilo: [1.2, 9] }],
  ['Skyr', 'zuivel', 'skyr', 'vanille|aard|fruit|drink|honing|muesli|choco|bosvruchten|perzik|mango|stracciatella|kers|citroen|framboos|limoen|kokos|granaat|peer|krokant|granola|blauwe|bes|passie|appel|lemon|plant|soja|repen|caramel|koffie|banaan|noten|blueberry', { kilo: [1.8, 9] }],
  ['Magere kwark', 'zuivel', 'magere.*kwark|kwark.*mager', 'vanille|aard|fruit|drink|honing|muesli|choco|bosvruchten|perzik|mango|stracciatella|kers|citroen|framboos|limoen|kokos|granaat|peer|krokant|granola|blauwe|bes|passie|appel|lemon|plant|soja|caramel|koffie|banaan|noten|abrikoos|protein|lactose|zero|roomboter|orange', { kilo: [1.2, 7] }],
  ['Belegen kaas', 'kaas', 'belegen', 'jong|extra belegen|geit|schaap|komijn|kruid|blok|borrel|rasp|geraspt|smeer|vegan|plant|mosterd|truffel|stokbrood|tosti|lactose|reep|snack|pesto|peper|fenegriek|brandnetel|cumin', { kilo: [6, 24] }],
  ['Geraspte kaas', 'kaas', 'gerasp|rasp', 'vegan|plant|parmez|grana|mozz|pecorino|cheddar|pizza|mexic|padano|geit|gruy|emmen|reggiano|tex|fondue|gratin|romano|italia|flakes|burger|kruid|truffel|korrel', { kilo: [6, 24] }],
  ['Feta', 'kaas', '\\bfeta\\b|witte kaas|salade ?kaas|griekse kaas', 'blok.*(olie|kruid)|gemar|kruid|olie|vegan|plant|spread|olijf|dadel|paprika|knoflook|filo|honing|pesto|zongedroogd|tomaat|roomkaas|creme|philadelphia', { kilo: [5, 28], mag: 'salade' }],
  ['Mozzarella', 'kaas', 'mozzarella', 'rasp|geraspt|gerasp|sticks|vegan|plant|gerookt|tomaat|pesto|kruid|burrata|mini|parel|plak|pizza|snack|basil|lactose|bocconcini|piadina|salame|flatbread|bufala|buffel|violife|buffala|grated|flavour', { uitlek: 1, ah: 0.55, kilo: [5, 24] }],
  ['Geitenkaas', 'kaas', 'geit', 'belegen|oud|jong|plak|rasp|honing|kruid|spread|dadel|smeer|noten|gouda|vijg|hard|cranberry|truffel|gemberg|tijm|spek|roomkaas|melk|camem|brie|48|50\\+|borrel|zongedroogd|bieslook|knoflook|snippers', { kilo: [9, 38] }],
  ['Roomkaas', 'kaas', 'roomkaas|zuivelspread|monchou|philadelphia', 'kruid|zalm|bieslook|knoflook|komkommer|paprika|choco|tomaat|peper|plant|vegan|light.*kruid|geit|fijn|ui\\b|mini|snack|truffel|sweet|cheesecake|olijf|pesto|honing|jalap|sticks|cups|milka|feta|rolletje|boursin|herbs|avocado|aardbei|rollade|garlic|chili', { kilo: [4, 24], mag: 'spread' }],
  ['Hüttenkäse', 'kaas', 'h[uü]ttenk|cottage|h[uü]ttenkäse|huttenk', 'kruid|bieslook|ananas|fruit|komkommer|tomaat|peper|perzik|aard|chili|kaneel', { kilo: [3, 15] }],
  ['Kookroom', 'zuivel', 'kookroom|room culinair|culinair', 'plant|soja|haver|kokos|kruid|champignon|vegan|knoflook|spray|kaas|\\bui\\b|amandel|saus|bakken|braden|olijf', { kilo: [2, 11] }],
  ['Crème fraîche', 'zuivel', 'cr[eè]me fra[iî]che|zure room', 'plant|vegan|kruid|knoflook|bieslook|light.*kruid|blue band|avocado|zure', { kilo: [2.5, 12] }],
  ['Boter', 'zuivel', 'roomboter|\\bboter\\b', 'kruiden|halfvol|margarine|smeer|spread|plant|vegan|olijf|vloei|bak|braad|knoflook|geklaard|ghee|zeezout|truffel|wrapper|halva|cups|geit|light|mini|kuip|lactose|portie|bladerdeeg|blend|becel|cup|10 x|brood', { kilo: [5, 22] }],
  // ---------- Brood, granen en ontbijt ----------
  ['Brood', 'brood', 'volkoren', 'bol|broodje|pistolet|cracker|stok|baguette|ciabatta|croissant|roggebrood|wrap|pita|tortilla|rogge|glutenvrij|pasta|rijst|toast|mini|punt|bagel|couscous|mie|spaghetti|penne|fusilli|naan|bam|krenten|rozijn|beschuit|knäck|bake|spelt|bloem|macaroni|lasagne|koolhydraat|protein|desem.*(noten|zaden)|noten|tagliatelle', { brood: true, kilo: [0.04, 0.3] }],
  ['Wraps', 'platbrood', 'wrap|tortilla', 'chips|kit|kruiden|saus|mini|mais|maïs|corn|spinazie|tomaat|biet|protein|glutenvrij|dinner|taco|nacho|falafel|koolhydraat|mix|bowl|pocket|groente|piadina|kip|stand|wortel|paprika|flat', { telt: 'pak', stuk: 62, kilo: [0.1, 1] }],
  ['Pitabroodjes', 'platbrood', 'pita', 'chips|saus|mini|kruiden|gevuld|glutenvrij|gyros|shoarma', { telt: 'pak', stuk: 80, kilo: [0.1, 1] }],
  ['Naanbrood', 'platbrood', '\\bnaan\\b|naanbrood', 'mix|chips|mini|saus|pizza|kokos|chilli|honey|peshwari|eiwitrijk', { telt: 'pak', stuk: 130, kilo: [0.3, 1.8] }],
  ['Crackers', 'crackers', 'cracker|knäck|knack|crispbread', 'mini|chips|toast|glutenvrij|choco|yoghurt|melba|rijst|creme|kaas.*vuld|rozijn|cranberry|fruit|appel|borrel|tuc|kroepoek|matze|soepstengel|gerst|bosui|rozemarijn|truffel', { telt: 'gram', stuk: 13, kilo: [0.015, 0.25] }],
  ['Havermout', 'ontbijt', 'havermout|haver ?vlok', 'choco|rozijn|appel|honing|noten|kaneel|fruit|instant|pap|cup|overnight|banaan|protein|koek|reep|glutenvrij|aardbei|vanille|kokos|drink|sachet|portie', { kilo: [0.8, 6] }],
  ['Muesli', 'ontbijt', 'muesli', 'reep|cruesli|choco|crunchy|krokant|granola|yoghurt|protein|koek|bar|glutenvrij|kokos|cup', { kilo: [1.5, 11], mag: 'mix' }],
  ['Pindakaas', 'beleg', 'pindakaas', 'choco|karamel|caramel|reep|poeder|honing|cup|banaan|kokos|spicy|sambal|zeezout|cookie|speculaas|hagelslag|zero|protein|hot', { kilo: [2.5, 16] }],
  ['Jam', 'beleg', '\\bjam\\b|confiture|fruitspread|fruitbeleg', 'cup|mini|gember|zero|chili|ui\\b|vijg|rabarber|stevia|portie', { kilo: [2, 15], mag: 'spread' }],
  ['Honing', 'beleg', 'honing', 'mosterd|pindakaas|noten|gember|manuka|cup|raat|citroen|stroop|kruid|truffel|kinder|acacia|heide', { kilo: [5, 28] }],
  ['Bloem', 'bakken', 'tarwebloem|patentbloem|\\bbloem\\b', 'zelfrijz|aman|rijst|mais|maïs|glutenvrij|kokos|boekweit|spelt|pannen|amandel|pizza|tipo|brood', { kilo: [0.5, 5] }],
  // ---------- Pasta, rijst en andere droge waren ----------
  ['Penne', 'pasta', 'penne', 'integra|volkoren|saus|\\bverse?\\b|glutenvrij|linzen|kikkererwt|spelt|tricolore|kip|courgette|protein|roma|gluten', { kilo: [0.8, 7] }],
  ['Volkoren penne', 'pasta', 'volkoren.*penne|penne.*volkoren|penne.*integra', 'saus|\\bverse?\\b|glutenvrij|spelt', { kilo: [0.8, 7] }],
  ['Fusilli', 'pasta', 'fusilli', 'volkoren|saus|\\bverse?\\b|glutenvrij|linzen|kikkererwt|spelt|tricolore|protein|bucati|integra|gluten', { kilo: [0.8, 7] }],
  ['Macaroni', 'pasta', 'macaroni|elleboogjes|chifferi', 'volkoren|saus|\\bverse?\\b|glutenvrij|linzen|kruiden|spelt|cheese|kaas|mac |integra|kip|gluten', { kilo: [0.8, 7] }],
  ['Spaghetti', 'pasta', 'spaghetti', 'volkoren|saus|\\bverse?\\b|glutenvrij|linzen|kruiden|spelt|courgette|konjac|protein|integra|bolognese|carbonara|spaghettini|gluten', { kilo: [0.8, 7] }],
  ['Volkoren spaghetti', 'pasta', 'volkoren.*spaghetti|spaghetti.*volkoren|spaghetti.*integra', 'saus|\\bverse?\\b|glutenvrij|spelt', { kilo: [0.8, 7] }],
  ['Lasagnebladen', 'pasta', 'lasagne', 'saus|\\bverse?\\b|glutenvrij|kruiden|groente|bolognese|linzen|spelt|volkoren|besciamella|spinazie|verdi|\\bverse\\b', { kilo: [1.2, 12] }],
  ['Rijst', 'rijst', 'rijst', 'volkoren|zilvervlies|bruin|meergran|rood|zwart|wild|sushi|risotto|noedel|vermicelli|vellen|azijn|wafel|kook|pap|melk|bloem|minuten|voorgekookt|microgolf|magnetron|kruid|curry|nasi|gebakken|dessert|saffraan|mihoen|kokos|spaanse|paella|kant|papier|express|basilic|kip|tomaat|knoflook|glutinous|kleef|wijn|kroepoek', { kilo: [1, 7], mag: 'snack' }],
  ['Zilvervliesrijst', 'rijst', 'zilvervlies|volkoren.*rijst|bruine rijst', 'wafel|minuten|voorgekookt|magnetron|kruid|pasta|noedel|express|quinoa|linzen|snelkook|panklaar', { kilo: [1, 7] }],
  ['Couscous', 'rijst', 'couscous', 'parel|kruid|groente|minuten|tomaat|mediterraan|marokkaans|kip|tabou|knoflook|smaak|vega', { kilo: [1.2, 9] }],
  ['Bulgur', 'rijst', 'bulgur', 'kruid|groente|tomaat|quinoa|minuten|mix|linzen', { kilo: [1.2, 9] }],
  ['Quinoa', 'rijst', 'quinoa', 'kruid|groente|tomaat|minuten|bulgur|couscous|rijst|linzen|reep|gepoft|pasta|lunch|bonduelle|noten', { kilo: [2.5, 16] }],
  ['Noedels', 'rijst', 'noedel|noodle|mihoen', 'cup|instant|saus|\\bverse?\\b|kip|rund|kruid|curry|garnaal|groente|beef|chicken|spicy|udon|soba|konjac|shirataki|smaak|soup|kimchi|pad thai|bowl|tom yum|ramen.*(kip|beef)|glas|buldak|hot|yakisoba|sate|teriyaki|shrimp|pork|eend|duck|kaas|cheese|volkoren|curly|kant|precooked|voorgekookt|sesam', { kilo: [2, 14] }],
  ['Mie', 'rijst', '\\bmie\\b|mienest|eiermie|\\bmie', 'cup|instant|saus|\\bverse?\\b|kruid|kip|goreng|rund|speciaal|volkoren|groente|mihoen|bami|smaak|soto|spicy|beschuit|snack', { kilo: [1.5, 11] }],
  ['Gnocchi', 'pasta', 'gnocchi', 'saus|gevuld|tomaat|kaas|spinazie|pompoen|sardi|truffel|biet|zoete|pesto|glutenvrij|formaggi|mozzarella|pomodoro', { kilo: [2, 13] }],
  ['Kikkererwten', 'blik', 'kikkererwt', 'curry|kruid|saus|gedroogd|geroosterd|hummus|chips|groente|spinazie|snack|harissa|tomaat', { uitlek: 0.65, kilo: [1.2, 12] }],
  ['Kidneybonen', 'blik', 'kidney', 'mix|chili|saus|kruid|gedroogd|mais', { uitlek: 0.63, kilo: [1.2, 12] }],
  ['Witte bonen', 'blik', 'witte bonen|cannellini|cannelini|reuzebonen', 'tomaat|saus|curry|kruid|chili|gedroogd|ketchup|chorizo|spek|minder suiker|heinz|baked', { uitlek: 0.65, kilo: [1.2, 12] }],
  ['Bruine bonen', 'blik', 'bruine bonen', 'saus|kruid|gedroogd|spek|chili|uit de oven|met', { uitlek: 0.63, kilo: [1, 10] }],
  ['Zwarte bonen', 'blik', 'zwarte bonen|black beans', 'saus|kruid|gedroogd|chili|pasta|refried|mais|mix|gepureerd|spicy|gefermenteerd|salsa', { uitlek: 0.62, kilo: [1.2, 12] }],
  ['Linzen', 'blik', 'linzen', 'rode|gedroogd|kruid|curry|saus|pasta|groente|beluga.*zak|tomaat', { uitlek: 0.62, kilo: [1.2, 13] }],
  ['Rode linzen', 'blik', 'rode linzen', 'pasta|penne|fusilli|spaghetti|curry|saus|wafel|chips|kruid', { kilo: [2, 11] }],
  ['Maïs', 'blik|diepgroente', 'ma[iï]s', 'kolf|kolven|mini|baby|erwt|bonen|mix|popcorn|wortel|snack|mexic|paprika|creamed|kidney|groente', { uitlek: 0.84, kilo: [1.5, 12] }],
  ['Passata', 'tomaat', 'passata|gezeefde tomaten|tomaten gezeefd|tomaten passata|gezeefd', 'basil|kruid|knoflook|ui\\b|siciliaan|gegrild|arrabbiata|olijf|groente|cherry|rustica', { kilo: [0.8, 6] }],
  ['Tomatenblokjes', 'tomaat', 'tomatenblok|gesneden tomaten|tomaten.*blok|tomaten.*stukjes|tomaten.*gesneden|tomatenstuk|polpa|gehakte tomaten', 'kruid|basil|knoflook|ui\\b|chili|peper|oregano|italiaan|olijf|cherry|paprika|gegrild|mexic|arrabb|rucola|bouillon|soep|saus|frito', { kilo: [0.7, 7] }],
  ['Tomatenpuree', 'tomaat', 'tomatenpuree', 'kruid|basil|knoflook|harissa|ui\\b', { kilo: [2, 16] }],
  ['Kokosmelk', 'kokos', 'kokosmelk', 'drink|poeder|curry|light|yoghurt|rijst|kookroom|zoet|choco|blok|water|soep', { kilo: [1.5, 12] }],
  ['Groentebouillon', 'bouillon', 'groentebouillon|bouillon.*groente|tuinkruidenbouillon', 'vloeibaar|fond|drink|poeder|korrels|cup|liter|pasta|gel|pot|biest|aneto|zak', { telt: 'blokjes', stuk: 10, kilo: [0.03, 0.8] }],
  ['Olijfolie', 'olie', 'olijfolie', 'spray|truffel|knoflook|basil|citroen|chili|kruid|zonnebloem|peper|bakolie|mild.*zonne|wok|dressing|balsam|rozemarijn|peperoncino|tonijn|moot|pomace|vis|sardine|ansjovis', { kilo: [4, 30] }],
  ['Sojasaus', 'aziesaus|boemboe', 'soja ?saus|soya ?saus|shoyu|tamari', 'ketjap|zoet|gember|poke|sushi|spray|wasabi|yuzu|gyoza|sweet|sesam|glutenvrij.*mini|teriyaki|truffel|ponzu|citrus|poeder|tamarinde', { kilo: [4, 32] }],
  ['Ketjap', 'aziesaus|boemboe', 'ketjap', 'marinade|zoetzuur|kip|chips|saté|sate|mari|asin|stick|roerbak|wok|snelle|boemboe|sesam|bami', { kilo: [2.5, 18] }],
  ['Pesto', 'pesto', 'pesto', 'rosso|rood|rode|kaas|chips|vega.*rood|kip|dip|dressing|zongedroogd|calabrese|pistache|paprika|spinazie|truffel|rucola|tomaat|mayo|avocado|walnoot|chili|spaghetteria|presto|tartufo|piccante|saus|pasta', { kilo: [5, 40] }],
  ['Currypasta', 'boemboe', 'curry ?pasta|rode curry|gele curry|groene curry|curry kruidenpasta|boemboe.*curry', 'saus|kip|noedel|pakket|kit|poeder|soep|maaltijd|rijst|wok|massaman|katsu|rendang|creamy|tikka|korma|butter|hak|easy|sambal', { kilo: [6, 60], mag: 'mix' }],
  ['Nasikruiden', 'boemboe', 'boemboe.*(nasi|bami)|(nasi|bami) goreng mix|mix (nasi|bami) goreng', 'maaltijd|pakket|kit|kip|groente|rijst|saus|vers|diepvries|snack|chips|noedel|instant|sambal|mix voor|kruidenmix', { kilo: [4, 25], mag: 'mix' }],
  ['Chilikruiden', 'mexicaans', 'chili con carne|chili sin carne|mexicaanse kruiden|taco.*(kruiden|mix|seasoning)|burrito.*(kruiden|mix|seasoning)|fajita.*(kruiden|mix|seasoning)|chilikruiden', 'bonen|kit|pakket|saus|\\bverse?\\b|schotel|wrap|blik|soep|maaltijd|salsa|dinner|gehakt.*vers', { kilo: [8, 90], mag: 'mix' }],
  ['Shoarmakruiden', 'kruiden', 'shoarma', 'saus|vlees|kip|pita|broodje|vega|pakket|schotel', { kilo: [8, 90], mag: 'mix' }],
  ['Kerriepoeder', 'kruiden', 'kerrie|curry ?poeder|curry powder', 'saus|kruidenmix|blad|kip|worst|pasta|leaves|soep|bouillon|mayo|mix voor|kaas', { kilo: [8, 130] }],
  ['Italiaanse kruiden', 'kruiden', 'italiaanse (tuin)?kruiden|provencaalse kruiden', '\\bverse?\\b|saus|pot|mix|plant|bouillon|pasta|diepvries|olie|gehakt|kip|topping|salami|kaas|biscuit|tomaat', { kilo: [10, 360] }],
  ['Paprikapoeder', 'kruiden', 'paprikapoeder|paprika (mild|zoet|poeder|pittig|gemalen)', 'gerookt|\\bverse?\\b|mix|pimenton|pikant|hot|kip', { kilo: [8, 130] }],
  ['Kaneel', 'kruiden', 'kaneel', 'stok|suiker|pijp|speculaas|koek|appel|kruidnagel|thee|topping|honing|brood|thee|appel|heel|stokje|knabbel', { kilo: [8, 160] }]
];

export { NOOIT, RIJEN };
