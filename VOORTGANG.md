# Voortgang

**Versie 4.2.0, fase 4 van 7. Status: gebouwd en getest met de testbron en met de echte prijzen van Jumbo.com. Online staat nog versie 4.1.0. De dagelijkse taak op GitHub heeft nog niet echt gedraaid.**

## Nieuw in versie 4.2.0

Gemeld door de gebruiker over versie 4.1.0: "Ik zie prijzen maar ze kloppen vrijwel allemaal niet." Dat klopte. Nagemeten op 30 december 2026:

| Prijzen van KoopWizer in 4.1.0 | Fout |
|---|---|
| Albert Heijn, 27 producten | 16 (59%), bijvoorbeeld havermout € 0,75 in plaats van € 1,45 |
| Jumbo, 385 producten | 101 (26%), meestal een paar procent |

Daar kwamen geschatte inhouden bij, omdat die bij AH ontbraken. De prijzen komen nu ergens anders vandaan:

- **Jumbo: de echte prijs van Jumbo.com.** Een leesprogramma opent elke ochtend 92 vaste productpagina's. Elk product is met de hand gekozen, met de echte inhoud. Een prijs telt alleen als hij op twee plekken op de pagina gelijk is en de inhoud klopt met de kiloprijs. Anders blijft de vorige prijs staan, met zijn eigen dag, hooguit veertien dagen.
- **Haal prijzen op** vervangt **Zoek prijzen**. Eén tik haalt alles op, zonder wachten. Later zie je alleen wat er veranderde, met wat het bij jou was. Lopende aanbiedingen van Jumbo tellen mee op de juiste dagen.
- **Albert Heijn: geen automatische prijzen meer.** AH houdt programma's tegen, op de site en in de app. Andere projecten komen er alleen langs door zich voor te doen als de AH-app. Dat doet dit project niet. De oude prijzen gaan weg bij het ophalen, en er staat een link om een product op ah.nl op te zoeken.
- Richtprijzen met een geschatte inhoud worden niet meer gemaakt.
- Op de bon staat van welke dag de prijzen van Jumbo zijn. Ontbreken de prijzen van AH, dan zegt de app dat vergelijken nog niet kan.
- Je eigen prijzen blijven staan.

## Wat werkt

In fase 4 gebouwd:

- **Voorraad**: typ meerdere producten tegelijk, kijk ze na en bewaar ze. Losse verpakkingen met eigen datum en plek, plus en min, eerst opmaken en opzijzetten. Een onbekende of geschatte hoeveelheid blijft als onzeker staan.
- **Korte voorraadcontrole** vóór je boodschappen doet: hooguit drie vragen, de duurste eerst, met wat het scheelt. **Later** voegt nooit een aantal toe.
- **Prijzen en aanbiedingen**: de prijzen van Jumbo.com in één keer ophalen, folderaanbiedingen ophalen bij KoopWizer, plakken uit de site van de winkel, of zelf invullen. AH en Jumbo staan los van elkaar. Van elke prijs zie je waar die vandaan komt.
- **Boodschappenlijst** per winkel en afdeling. Elke regel kun je narekenen, en je ziet voor welke maaltijden hij is. Kopiëren, delen en afdrukken met je menu erbij.
- **Open je boodschappenlijstje** met de twee vaste links naar AH en Jumbo.
- **Aankoop bevestigen**, **Gekookt** en **Gegeten**: voorraad en budget veranderen precies één keer. Alles is terug te draaien.
- **Mijn plannen zijn veranderd**: elders eten, gasten, minder tijd, iets opgemaakt of verplaatsen, ook samen. Eerst voor en na, dan in één keer toepassen of terugdraaien.
- **Mijn weken**: wat je echt betaalde, kookte en opmaakte, per week, maand, drie maanden of eigen periode.
- **Restjes**: per product dat overblijft één gerecht, met wat je er nog bij koopt.
- Bewaart je browser niets, dan zegt de app dat en werkt ze die keer gewoon door, met een reservekopie.
- Acht extra recepten. Het zijn er nu 23.

Uit fase 1 tot en met 3, onveranderd: weekmenu, prioriteiten, budgetten vergelijken, eetprofiel, de drie bonnen, koppelen met Google Sheets, wachtrij, verschillen kiezen, offline werken, installeren en reservekopie. De voorbeeldweek geeft nog steeds € 29,42 en het pastavoorbeeld € 5,90, € 4,30 en € 7,30.

## Waar het project staat

De hoofdversie staat in de GitHub-repository, branch `main`, met `index.html` in de hoofdmap. Alles op `main` wordt meteen gepubliceerd. De prijzen komen op een aparte tak `prijzen`, zodat `main` alleen verandert als er een nieuwe versie is. De ZIP bevat versie 4.2.0. Een volgende fase begint met deze versie.

## Hoe je het opent

- Direct: pak de ZIP uit en dubbelklik op `index.html` (zonder Google).
- Met Google en op je iPhone: via je website. Je client-ID staat al in `config.js`.

## Tests

"Testbron" is een nagebouwde Google op de computer van de bouwer. Ook KoopWizer en de prijslijst zijn in de tests nagebouwd, met verzonnen prijzen. Alleen `tests/e2e/live.js` gebruikt de echte bronnen. "iPhone-emulatie" is Chromium op telefoonformaat, geen echte iPhone en geen Safari.

### Echt uitgevoerd voor versie 4.2.0, 31 december 2026

| Wat | Uitkomst | Bron |
|---|---|---|
| `prijzen/lees-jumbo.mjs`: de hele lijst op Jumbo.com | 92 van de 92 prijzen gelezen, 4 lopende aanbiedingen, ongeveer 4 minuten | Echte productpagina's van Jumbo |
| Die prijzen vergeleken met een aparte uitlezing van een dag eerder | 88 van de 88 gelijk. De andere 4 zaten niet in die uitlezing | Echte prijzen van Jumbo |
| `tests/index.html`: 173 tests, ook met de klok van New York en Tokyo | 173 geslaagd | Testbron, Chromium |
| `tests/prijslezer.test.mjs`: het leesprogramma (nieuw) | 8 van 8 geslaagd | Zelfgemaakte pagina's |
| `tests/e2e/winkel.js zoeken`: week zonder prijzen, een week later, lijst kapot of te laat, twee gekoppelde apparaten, overstap | 6 van 6 geslaagd | Vaste voorbeeldlijst, Chromium met iPhone-emulatie |
| Alle andere schermtests herhaald: `run.js`, `bon.js`, `week.js` en `winkel.js` | 26, 13, 41 en 36 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/live.js` met de lijst die net was gelezen, laptopformaat en telefoonformaat | 10 van 10, twee keer. Een hele week kwam uit op € 23,99 bij Jumbo | Echte prijzen, Chromium |
| Versie 4.1.0 gebruiken met prijzen van KoopWizer, daarna 4.2.0 op hetzelfde adres zetten | Gegevens gelijk, openen schrijft niets. Na **Haal prijzen op** zijn alle oude prijzen vervangen of weg, en staat de eigen prijs er nog | Testbron, Chromium |
| De opdrachten uit `.github/workflows/prijzen.yml`, drie keer achter elkaar in een lege proefopslag | Tak gemaakt, bijgewerkt, en bij een fout bleef de vorige lijst staan. `main` veranderde niet | Lokaal, niet bij GitHub |
| 34 bewust ingebouwde fouten in lezen en overnemen | 28 meteen gemerkt. Voor 3 zijn de tests strenger gemaakt. De andere 3 zaten in overbodige regels, die zijn weggehaald | Chromium en Node |

Niet uitgevoerd: de dagelijkse taak bij GitHub zelf, Safari, een echte iPhone, je website en je echte Google Sheet. De taak kan pas draaien als deze versie online staat.

Fouten die tijdens het testen boven kwamen en zijn hersteld:

- De app wees productpagina's met hoofdletters in het nummer af (nu test W12).
- Een richtprijs uit versie 4.1 zonder link werd aangezien voor een eigen schatting en bleef staan (nu test W16).
- Bij een product dat niet in de lijst staat, ontbrak de naam in de melding (nu test P10).

### Echt uitgevoerd voor versie 4.1.0, 30 december 2026

| Wat | Uitkomst | Bron |
|---|---|---|
| `tests/index.html`: 173 tests, ook met de klok van New York en Tokyo | 173 geslaagd | Testbron, Chromium |
| `tests/e2e/winkel.js zoeken`: week zonder prijzen, alle recepten met wachttijd, limiet, geen internet, twee gekoppelde apparaten (nieuw) | 5 van 5 geslaagd | Vaste voorbeeldantwoorden, Chromium met iPhone-emulatie |
| Alle andere schermtests herhaald: `run.js`, `bon.js`, `week.js` en `winkel.js` | 26, 13, 41 en 36 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/live.js`: de echte KoopWizer, nu ook met **Zoek prijzen**, op laptopformaat en telefoonformaat | 10 van 10, twee keer. Voor 29 van de 29 producten een prijs: 58 prijzen, waarvan 34 richtprijzen. Daarna een voorstel met een bedrag | Echte prijsbron, Chromium |
| Alle recepten met de echte KoopWizer | 52 van de 52 producten bij beide winkels, 59 zoekvragen, met één keer wachten ongeveer 70 seconden | Echte prijsbron, Chromium |
| 17 bewust ingebouwde fouten in het zoeken en kiezen | 16 gemerkt, waarvan één nadat de test strenger was gemaakt. De andere veranderde niets aan de uitkomst, omdat een tweede controle hem opving | Chromium |

Niet uitgevoerd: Safari, een echte iPhone, je website en je echte Google Sheet. Dat is stap P in `README.md`.

### Echt uitgevoerd voor versie 4.0.0

| Wat | Uitkomst | Bron |
|---|---|---|
| Tests van fase 1 tot en met 3 vóór de eerste wijziging | alles geslaagd | Testbron, Chromium |
| `tests/index.html`: 170 tests, ook met de klok van New York en Tokyo | 170 geslaagd | Testbron, Chromium |
| `tests/e2e/winkel.js kopen`: kopen, koken, terugdraaien, Mijn weken, toetsenbord | 7 van 7 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/winkel.js prijzen`: prijsbron, één product opzoeken, plakken, offline, geblokkeerd | 8 van 8 geslaagd | Vaste voorbeeldantwoorden, Chromium |
| `tests/e2e/winkel.js voorraad`: invoer, voorraadcontrole, plannen veranderd, restjes, browser zonder opslag | 6 van 6 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/winkel.js lijst`: winkellijsten, kopiëren, delen, afdrukken | 9 van 9 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/winkel.js samen`: kopen en koken op twee apparaten | 6 van 6 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/live.js`: de echte KoopWizer, op laptopformaat en telefoonformaat, 30 december 2026 | 8 van 8, twee keer | Echte prijsbron, Chromium |
| Schermtests van fase 1, 2 en 3 herhaald (`run.js`, `bon.js`, `week.js`) | 19 en 7, 13, en 18, 13 en 10 geslaagd | Testbron, Chromium met iPhone-emulatie |
| Fase 3 echt gebruiken, daarna fase 4 op hetzelfde adres zetten | Gegevens, ID's, menu, budget en koppeling gelijk. Openen schrijft niets in de Sheet. De eerste aankoop komt in hetzelfde bestand | Testbron, Chromium |
| 25 bewust ingebouwde fouten in de nieuwe rekenbestanden | 23 gemerkt, waarvan vier pas nadat de tests strenger waren gemaakt. De andere twee veranderden niets aan de uitkomst, omdat een tweede controle ze opving | Chromium |
| Drie keer 45 seconden willekeurig tikken en schuiven, 984 handelingen | geen scriptfouten, niets buiten beeld | Chromium |
| De eerste vijf stappen van "Controle van fase 4" uit `README.md` | kloppen op iPhone-formaat | Chromium met iPhone-emulatie |
| 1134 aanvragen uit de tests vergeleken met de officiële API-beschrijving van Google (Drive en Sheets) | geen afwijkingen | Officiële beschrijving |

Fouten die tijdens het testen boven kwamen en zijn hersteld:

- Typte je een bedrag en tikte je meteen op een knop, dan ging die tik verloren (nu tests K04, V01 en V03).
- **Ongedaan maken** was niet aan te tikken als er nog een venster openstond (nu test K02).
- "Gekopieerd" bleef staan terwijl een volgende keer kopiëren was geweigerd (nu test L03).
- De tabel **Je voorraad en je plan** was op een telefoon niet te lezen.
- De echte antwoorden van KoopWizer hadden andere velden dan de samenvatting waar de eerste versie op was gebouwd. Een prijs kan daar voor twee pakken samen gelden. De app rekent dat nu goed uit en vraagt om controle als de folder het niet duidelijk zegt (nu test W13).
- "Kies gerechten" stond er nog als alles al gekocht en gekookt was.

### Uitkomst per opdracht

In `tests/index.html` staan T-nummers en W01 tot en met W16. In de schermtests staat K voor kopen en koken, P voor prijzen, V voor voorraad en plannen, L voor de lijst en S voor samen op twee apparaten.

| Nr | Automatisch | Wat via het scherm is bediend |
|---|---|---|
| T10 plannen, kopen, koken, verversen, ongedaan maken | geslaagd | geslaagd (K01, K02, K03) |
| T11 één winkel uit, vier regels plakken, offline, verlopen | geslaagd | geslaagd (P01, P04, P05). Offline is nagebootst |
| T12 regels, totaal, kopie en afdruk gelijk; voorbeeld apart | geslaagd | geslaagd (L07). De afdruk is bekeken, niet op papier gezet |
| Prijzen van Jumbo ophalen en overnemen | geslaagd (W12, W14, W15, W16) | geslaagd (P08 tot en met P12) |
| T30 prijsbron geblokkeerd | geslaagd | geslaagd (P06), lokaal. Op GitHub Pages: externe controle nodig |
| T36 grensvraag over twee eieren | geslaagd | geslaagd (V02) |
| T37 diner met lunch afgezegd, € 12 en € 18 | geslaagd | geslaagd (V03) |
| T39 € 3 korting en apart € 1 | geslaagd | geslaagd (K05) |
| T58 kopen zonder verbinding, koken op het andere apparaat | geslaagd | geslaagd (S01, S02, S03), met de testbron |
| T61 pastaproef als winkellijst | geslaagd | geslaagd (L01, L04) |
| T62 één winkel, beide of geen; deels gekocht; zonder winkel | geslaagd | geslaagd (L05, S04) |
| T63 rechtstreeks toevoegen | geslaagd als simulatie | geslaagd als simulatie (L06). Bewijst geen echte import |
| T64 exacte teksten, delen, weigeren, offline | geslaagd | geslaagd (L02, L03, S05). Het deelmenu en het klembord zijn nagebootst |
| T01 tot en met T09, T13 tot en met T26, T31 tot en met T33, T49 tot en met T57 | geslaagd, voor zover ze in fase 1 tot en met 3 bestonden | geslaagd, zoals in fase 3 |

### De prijsbron: is er echt iets opgehaald?

| Winkel | Omgeving | Uitkomst |
|---|---|---|
| Jumbo, gewone prijzen | Leesprogramma op de computer van de bouwer, 31 december 2026 | **Ontvangen**: 92 van de 92 prijzen, rechtstreeks van Jumbo.com |
| Jumbo, gewone prijzen | Dagelijkse taak bij GitHub | Nog niet uitgevoerd. Of Jumbo de computers van GitHub toelaat, blijkt pas bij de eerste keer |
| AH, gewone prijzen | ah.nl en de dienst achter de app, 30 december 2026 | **Geblokkeerd** (403), ook met een eerlijke programmanaam |
| AH, folder | Echte KoopWizer, app geopend op de computer van de bouwer, laptopformaat en telefoonformaat in Chromium | **Ontvangen**: 189 aanbiedingen |
| Jumbo, folder | Zelfde proef | **Ontvangen**: 406 aanbiedingen |
| AH en Jumbo | Lokale test met verzonnen antwoorden | Werkt: ophalen, één winkel uit, 429, traag antwoord, offline en geblokkeerd |
| AH en Jumbo | GitHub Pages, echte laptop en iPhone | Nog niet uitgevoerd, externe controle nodig (stap P en A). KoopWizer en GitHub staan vragen vanaf elke website toe, dus ophalen hoort te werken |

### Naar de winkel: wat werkt per winkel en apparaat

Testdatum: 30 december 2026.

| Winkel en apparaat | Kopiëren en delen | Link naar de winkel | Rechtstreeks toevoegen |
|---|---|---|---|
| AH, laptop (Chromium) | Tekst gekopieerd, klopt exact (T61, T64) | Adres klopt en opent in een nieuw tabblad. De pagina zelf is niet gezien: AH hield de browser van de bouwer tegen (403) | Niet beschikbaar |
| AH, telefoon (iPhone-emulatie) | Tekst gekopieerd. Delen is een simulatie | Zelfde. Winkelapp niet geopend | Niet beschikbaar |
| Jumbo, laptop (Chromium) | Tekst gekopieerd, klopt exact (T61, T64) | Adres klopt en opent in een nieuw tabblad. De pagina zelf is niet gezien: Jumbo gaf de browser van de bouwer geen antwoord | Niet beschikbaar |
| Jumbo, telefoon (iPhone-emulatie) | Tekst gekopieerd. Delen is een simulatie | Zelfde. Winkelapp niet geopend | Niet beschikbaar |
| Echte iPhone, beide winkels | niet uitgevoerd | niet uitgevoerd | Niet beschikbaar |

- In geen van de winkelapps is een lijst bekeken. Dat is stap 8 en 9 uit `README.md`.
- **Partnervoorwaarden.** Er is geen openbare, officiële beschrijving gevonden waarmee deze website producten op een lijst mag zetten. Jumbo begon in 2021 een proef met een bestelknop op tien foodblogs, via softwarebedrijf Food Influencers United. Dat artikel is gelezen (MarketingTribune, 8 juni 2021). AH heeft een nieuwsbericht over een widget voor receptensites, maar dat bericht was vanaf de computer van de bouwer niet te openen. Ook de andere pagina's van AH en Jumbo openden daar niet. Of deze routes nu nog bestaan en onder welke voorwaarden, is dus niet bevestigd.
- Voor beide winkels geldt daarom de tweede route: kopiëren of delen en de vaste link. Krijgt een winkel later een officiële koppeling, dan komt die in `AANGESLOTEN` in `js/prijzen/winkelkoppeling.js`. Het scherm en de tests zijn daar klaar voor.

### Externe controle nodig

Niet uitgevoerd door de bouwer, want daarvoor is jouw account, toestel of website nodig. De stappen met verwachte uitkomst staan in `README.md`.

| Controle | Status |
|---|---|
| GitHub Pages: prijsbron, verversen van het adres met map erachter, en opslag (T30, stap P en A tot en met C) | nog niet uitgevoerd |
| Van versie 3 naar 4 op je eigen apparaten: alles staat er nog (fase 4, stap 6) | nog niet uitgevoerd |
| Kopen en koken op echte laptop en iPhone via de echte Google Sheet (T58, stap 10 tot en met 12) | nog niet uitgevoerd |
| Kopiëren, delen en de winkellinks op een echte iPhone (T61, T63, T64, stap 8 en 9) | nog niet uitgevoerd |
| Afdrukken op papier of als PDF op een echt apparaat (T12, stap 4) | nog niet uitgevoerd |
| Fase 3: weekmenu en prioriteiten gelijk op echte apparaten (T57) | nog niet gemeld |
| Fase 2: eigen bon gelijk op echte apparaten | nog niet gemeld |
| Verschil kiezen (T52), bestand hernoemen (T49), toegang verlopen of geweigerd (T53) met echte apparaten | nog niet gemeld |

### Gemeld door de gebruiker over versie 1.0.0, 30 december 2026

| Controle | Verwacht | Waargenomen |
|---|---|---|
| Website via GitHub Pages, laptop koppelen, iPhone koppelen in Safari | Eén spreadsheet, dezelfde lijst | Geslaagd |
| Penne afvinken op de iPhone | Vinkje verschijnt vanzelf op de laptop | Geslaagd |
| iPhone offline: Melk toevoegen, sluiten, openen, weer online | Melk komt één keer op de laptop | Geslaagd |
| Openen en koppelen via het icoon op het beginscherm | Google-venster werkt, dezelfde lijst | Geslaagd |

## Open punten

1. **Prijzen van Albert Heijn komen niet vanzelf.** AH houdt programma's tegen. De beste route die overblijft: je opent zelf je lijst op ah.nl, kopieert de tekst en plakt die in de app, die dan alle prijzen in één keer bijwerkt. Daarvoor is één echt voorbeeld van zo'n gekopieerde tekst nodig. Dat is nog niet gebouwd en wacht op de keuze van de gebruiker.
2. **Rechtstreeks op de lijst van AH of Jumbo zetten is niet bewezen** en staat daarom uit. Kopiëren, delen en de links werken wel.
3. **De prijzen van Jumbo hangen af van hoe hun pagina's eruitzien.** Verandert Jumbo de site, dan faalt de dagelijkse taak en blijven de vorige prijzen staan, met hun dag erbij. `prijzen/lees-jumbo.mjs` moet dan worden aangepast. Hun robots.txt staat productpagina's toe en de zoekfunctie niet. Het programma zoekt dus niet. KoopWizer, nu alleen nog voor folders, noemt de eigen voorwaarden een concept. De folder zegt vaak niet of een prijs voor één pak geldt, daarom vraagt elke opgehaalde aanbieding om jouw controle.
4. **Het zoeken naar een weekmenu is snel maar niet volledig.** De app zegt daarom "voordeligste gevonden" en nooit "laagst mogelijke".
5. **Voedingswaarden zijn afgeronde schattingen.** Heb je een allergie, lees dan het etiket.
6. **De begeleide kookstand en je oordeel na het koken** komen in fase 5 en 6. De knop **Gekookt** werkt al.
7. **Eén week exporteren** komt in fase 7. De volledige reservekopie werkt.
8. **Mixacties** kent de rekenmotor wel, het invulvenster nog niet.
9. **Toegang geldt ongeveer een uur.** Daarna is één tik op "Opnieuw verbinden" nodig.
10. Safari en Firefox zijn niet door de bouwer getest. De iPhone-tests zijn een emulatie in Chromium.

## Voor de volgende fase

### Aankopen, koken en historie

Elke gebeurtenis is één record met een vast kenmerk. Bevestigen twee apparaten hetzelfde, dan ontstaat er één gebeurtenis. Wat die met voorraad en budget doet, wordt altijd uitgerekend en nergens dubbel bewaard. Terugdraaien is de gebeurtenis verwijderen.

| Soort | Tabblad | Vaste ID |
|---|---|---|
| `aankoop` | Boodschappen | `aankoop:<maandag>:<product>:<volgnummer>` |
| `ronde` | Historie | `ronde:<maandag>:<controlegetal>`, de vergelijking op het moment van afrekenen |
| `bereiding` | Historie | `bereiding:<maandag>:<maaltijd>` |
| `gegeten` | Historie | `gegeten:<maandag>:<maaltijd>` |
| `verbruik` | Voorraad | nieuw per keer |
| `basisproduct` | Voorkeuren | `basisproduct:<ingrediënt>` |

- Bestaande soorten kregen extra velden: `voorraadpartij` (eerst opmaken, gereserveerd, aankoop, schatting) en `winkelproduct` (geldig, link). De schemaversie blijft 1. Een app van fase 3 bewaart alles zonder het te tonen.
- `js/gegevens/administratie.js` maakt de lijst voor `blad.voerUit(lijst)`. Eén bevestiging is één handeling. `js/gegevens/historie.js` rekent **Mijn weken** uit. Actiekorting en winkels combineren worden nooit opgeteld.
- Een nieuwe telling vervangt eerdere afschrijvingen en noemt ze in `begin.verwerkt`. Zo blijft een telling staan als je het koken later terugdraait.

### Prijzen en winkels

- `js/prijzen/koopwizer.js` leest de folderaanbiedingen. De velden zijn vergeleken met de echte antwoorden en met `https://www.koopwizer.com/api/v1/openapi.json`. Hij vertrouwt niets: alleen bekende velden, alleen links naar de juiste site, hooguit twaalf seconden wachten. `js/prijzen/cache.js` bewaart per winkel, alleen op dit apparaat. Na zes uur of op een nieuwe dag is de cache oud. Bij 429 wacht de app zo lang als de bron vraagt. Verversen kost ongeveer 14 vragen, de grens is 60 per minuut.
- **De prijslijst.** `prijzen/producten.json` is de vaste lijst: `voor` is het ingrediënt, `pagina` het laatste deel van het adres op Jumbo.com, `inhoud` en `eenheid` zoals de app rekent, `jumbo` de inhoud volgens hun kiloprijs en `ongeveer` als we omrekenen. Een nieuw ingrediënt krijgt daar minstens één regel, `tests/prijslezer.test.mjs` bewaakt dat. `prijzen/lees-jumbo.mjs` maakt er `jumbo.json` van, `.github/workflows/prijzen.yml` zet dat elke dag op de tak `prijzen`.
- `js/prijzen/prijslijst.js` haalt dat bestand op, laat alles weg wat niet precies klopt en bewaart het alleen op dit apparaat. `js/gegevens/prijszoek.js` vergelijkt het met je eigen gegevens en maakt een voorstel. Zo'n prijs krijgt bron `jumbo` en de dag waarop hij is gezien. Een volgende keer herkennen we het pak aan de link.
- Bron `schatting` met het veld `productlink` komt uit versie 4.1 en mag worden vervangen. Zonder dat veld is het een schatting van de gebruiker zelf.
- Een opgehaalde aanbieding komt pas in je gegevens als je hem kiest (`js/gegevens/aanbiedingen.js`). Wat je zelf verbeterde, blijft staan.
- `js/gegevens/lezen.js` leest geplakte regels, `js/gegevens/woorden.js` herkent producten.
- De twee winkellinks staan op één plek: `LINKS` in `js/gegevens/overdracht.js`.
- `js/reken/grens.js` bepaalt welke voorraadvraag geld scheelt. `js/plan/veranderd.js` past een lopende week aan, `js/plan/restgerecht.js` kiest een gerecht bij wat overblijft.

### Schermen

- `levend` in `js/schermen/velden.js` tekent een venster opnieuw en houdt je plek en selectie vast. `naLoslaten` in `js/schermen/dom.js` wacht met tekenen tot je de knop loslaat. Teken daarom nooit rechtstreeks bij `change`.
- `js/schermen/afdruk.js` bouwt de afdruk in `#afdruk`. Op het scherm is die verborgen.

### De planner

Alles staat in `js/plan/`, zonder scherm, opslag of klok. `FE.reken.bereken` blijft de enige berekening van een bon. `prijzer.js` is een snelle versie voor het zoeken, en test Z02 bewaakt dat die cent voor cent gelijk blijft.

| Bestand | Wat |
|---|---|
| `week.js` | Het weekmenu: maaltijden, restjes, verplaatsen, tellen en controleren |
| `recept.js`, `geschikt.js` | Meeschalen en tijden. Wat past bij dieet, keuken, tijd en lunchplek, met reden |
| `wensen.js`, `meten.js`, `rangschik.js` | De zeven prioriteiten, de weekprofielen, de metingen van 0 tot 1 en de volgorde |
| `prijzer.js`, `zoeken.js`, `planner.js` | Zoeken in kleine beurten, voorstel kiezen en budgetten vergelijken |
| `uitleg.js`, `kosten.js`, `aanpassen.js`, `vanavond.js` | Uitleg, kostenverdeling, tips bij te duur en "vanavond al maken" |

- Prijswaarde: `begrens(1 − (weekprijs − laagste gevonden prijs) / max(100, 0,25 × referentiebudget), 0, 1)` in centen (T23).
- Elk weekmenu krijgt eerst zijn eigen goedkoopste bon. De schuifregelaars kiezen daarna tussen weekmenu's, nooit tussen winkels (T08b).
- Een voorstel leeft alleen in het schermgeheugen (`js/schermen/voorstel.js`) en hoort bij één week. Pas **Toepassen** bewaart het, samen met de bon.
- Wijzigt een recept, maak dan een nieuwe versie in `js/gegevens/recepten.js` en laat de oude staan. Een bewaarde week noemt de versie.

### Soorten uit fase 3 (schemaversie blijft 1)

| Soort | Tabblad | Vaste ID |
|---|---|---|
| `weekplan` | Weekmenu | `weekplan:<maandag>`, met één veld per maaltijd |
| `menuvinkje` | Boodschappen | `menuvinkje:<maandag>:<product>` |
| `eetprofiel` | Voorkeuren | `eetprofiel:mijn` |
| `keukenspullen` | Voorkeuren | `keukenspullen:mijn` |
| `smaak` | Voorkeuren | `smaak:<soort>:<waarde>` |
| `eigenrecept` | Recepten | nieuw per recept |

- Lezen en wijzigen: `js/gegevens/weekmenu.js`. Definities en controles: `js/kern/plansoorten.js`.
- Migratie: er zijn geen kolommen of databases veranderd. Een app van fase 2 bewaart de nieuwe soorten zonder ze te tonen, en gegevens van fase 1 en 2 blijven gelijk (O03 en de proef met de echte versie 2.0.0).
- De bewaarde bon bij een weekmenu staat onder `hoogste`: die wordt afgeleid en geeft nooit een vraag. Past hij niet meer bij het menu, dan meldt de app dat.

### De rekenmotor

Alles staat in `js/reken/`, zonder scherm, opslag of klok. De vormen van ingrediënt, winkelproduct, actie, voorraadpartij, eetmoment en levering staan beschreven in `js/reken/structuur.js`.

```js
const u = FE.reken.bereken({ ingredienten, eetmomenten, partijen, levering, keuze: { datum, kaarten } });
u.manden.vrij   // ook .ah en .jumbo: { cent of null, volledig, regels, ontbreekt, resten }
u.voordeel      // { cent, winkel } tegenover de goedkoopste volledige winkel
u.problemen     // tekst voor de gebruiker; dan zijn er geen bedragen
```

- Eén winkel kiezen of vrij kiezen gebruikt dezelfde prijsfunctie. Het scherm, "Kopieer bon" en de tests roepen allemaal `bereken` aan.
- Je eigen week: `FE.gegevens.keuken.invoer(stand, maandag, vandaag, levering)`. Zonder `levering` gebruikt hij je eigen prijzen.
- Nieuwe prijsbron: maak `{ id, naam, lees({ datum }) }` en haal haar op met `FE.reken.prijsbron.haal(bron, vraag)`. Valt ze uit, dan komt er een lege levering en blijft de rest werken. De bron rekent zelf niets uit.
- Dekking `volledig` geeft de claim "laagste". Alles daaronder geeft "laagste bekende".
- Een interne ID en een nummer uit een prijsdienst (`bronnummer`) zijn geen `artikelnummer` van de supermarkt.

Gekozen regels: bij ongelijke prijzen krijgt het goedkoopste exemplaar de korting. Een halve cent bij tweede halve prijs rondt naar boven af en krijgt een melding. Een product met een mixactie krijgt niet ook nog een andere actie. Een reservering die overblijft, komt na dat eetmoment vrij. Een eerdere geplande week neemt eerst uit de voorraad.

### Soorten uit fase 2

| Soort | Tabblad | Vaste ID |
|---|---|---|
| `ingredient` | Voorkeuren | `ingredient:<naam>`, op elk apparaat gelijk |
| `voorraadpartij` | Voorraad | nieuw per partij. `begin` is wat jij hebt geteld |
| `eetmoment` | Weekmenu | nieuw per eetmoment |
| `behoefte` | Weekmenu | `behoefte:<eetmoment>:<ingrediënt>` |
| `winkelproduct` | Historie | winkel, ingrediënt en inhoud |
| `aanbieding` | Historie | `aanbieding:<winkelproduct>` |
| `boodschappendag` | Voorkeuren | `boodschappendag:<maandag>` |
| `klantkaart` | Voorkeuren | `klantkaart:<kaart>` |

- Lezen: `js/gegevens/keuken.js`. Wijzigen: `js/gegevens/invullen.js` geeft een lijst voor `blad.voerUit(lijst)`.
- Velden onder `hoogste` in een soort, zoals een controledatum, geven nooit een verschil. De laatste datum geldt.

### Regels uit fase 1 die blijven gelden

- Schermen gebruiken alleen het werkblad (`js/opslag/werkblad.js`). `blad.voerUit([...])` is één handeling met één transactie-ID; opslag, wachtrij en versturen gaan vanzelf.
- `recordId` is de vaste bedrijfs-ID. Waarden die alleen samen kloppen, horen in één veld.
- Controle na samenvoegen: `FE.kern.samenvoegen.registreerControle(naam, stand => [meldingen])`.
- Apparaatgebonden zaken, zoals het laatst geopende scherm: `opslag.zetInstelling`. Die gaan nooit naar Google.
- Tabbladen Voorraad tot en met Historie zijn een logboek, één rij per wijziging. De app leest alleen de technische kolommen terug. `Inhoud` is JSON, `Controle` herkent rijen die met de hand zijn gewijzigd. Beheer A2:B7 bevat de kenmerken; Drive herkent het bestand aan `appProperties` met `fridgeEconomics=personal`.
- Verschillen: per veld blijft over wat door niets is vervangen. Is dat meer dan één waarde, dan kiest de gebruiker. De klok beslist nooit.
- Lokale migratie: verhoog `DB_VERSIE` in `js/opslag/db.js` met één stap in `MIGRATIES`. Verhoog `VERSIE` in `js/kern/schema.js` alleen als kolommen veranderen.
- Nieuw bestand? Zet het in `index.html`, `tests/index.html` en `BESTANDEN` in `sw.js`, en verhoog `VERSIE` in `sw.js` en `js/naamruimte.js`. Test E17 controleert de lijst.
- Google staat 60 leesverzoeken per minuut per gebruiker toe. T56c bewaakt dat.

## Gewijzigde bestanden

### Van 4.1.0 naar 4.2.0

Vervallen: geen bestanden. Het zoeken bij KoopWizer is uit de code gehaald. De gegevens en de spreadsheet zijn niet van vorm veranderd.

| Bestand | Wat |
|---|---|
| `prijzen/producten.json` (nieuw) | De 92 vaste producten van Jumbo |
| `prijzen/lees-jumbo.mjs` (nieuw) | Leest de prijzen op de productpagina's |
| `.github/workflows/prijzen.yml` (nieuw) | Draait dat elke ochtend en bewaart de uitkomst op de tak `prijzen` |
| `js/prijzen/prijslijst.js` (nieuw) | Haalt de lijst op in de app |
| `tests/prijslezer.test.mjs` (nieuw) | Test het leesprogramma |
| `js/gegevens/prijszoek.js`, `js/schermen/prijszoeker.js` | Opnieuw geschreven voor de nieuwe lijst |
| `js/prijzen/` koopwizer, cache | Alleen nog folderaanbiedingen |
| `js/gegevens/` aanbiedingen, overdracht | Nieuwe bron `jumbo`, oude prijzen vervangen, zoeklink naar de winkel |
| `js/schermen/` aanbiedingen, kassabon, lijst, vragen en `js/reken/winkels.js` | De dag van de prijs op de bon, teksten en de link naar de winkel |
| `js/app.js`, `css/winkel.css`, `index.html`, `sw.js`, `js/naamruimte.js` | Nieuw bestand, opgeruimd, versie 4.2.0 |
| `tests/winkel.test.js`, `tests/index.html`, `tests/e2e/` opzet, winkel, live | W12 en W14 tot en met W16 en P07 tot en met P12 vernieuwd |
| `README.md`, `VOORTGANG.md` | Bijgewerkt |

### Van 4.0.0 naar 4.1.0

Vervallen: geen. De gegevens en de spreadsheet zijn niet van vorm veranderd.

| Bestand | Wat |
|---|---|
| `js/gegevens/prijszoek.js` (nieuw) | Per ingrediënt: zoekwoorden, wat past en welk pak we kiezen |
| `js/schermen/prijszoeker.js` (nieuw) | Het venster **Prijzen zoeken** en de knop |
| `js/prijzen/` koopwizer, cache | Merk en productnaam lezen, veel producten na elkaar zoeken |
| `js/gegevens/aanbiedingen.js` | Bewaart de dag waarop de prijs is gezien |
| `js/app.js` | Bewaart je keuze voordat het scherm verandert |
| `js/schermen/` weekmenu, keuken, lijst, aanbiedingen, kassabon en `js/reken/bontekst.js` | De knop, en "richtprijs" op de bon |
| `css/winkel.css`, `index.html`, `sw.js`, `js/naamruimte.js` | Uiterlijk, nieuwe bestanden, versie 4.1.0 |
| `tests/winkel.test.js`, `tests/index.html`, `tests/e2e/` winkel, live | Nieuwe tests W14 tot en met W16 en P08 tot en met P11 |
| `README.md`, `VOORTGANG.md` | Bijgewerkt |

### Van fase 3 naar 4.0.0

**Vervallen: geen.**

**Nieuw**

| Bestand | Waarvoor |
|---|---|
| `js/prijzen/` koopwizer, cache, winkelkoppeling | Aanbiedingen ophalen en bewaren, en de plek voor een latere winkelkoppeling |
| `js/gegevens/` administratie, historie, aanbiedingen, lezen, woorden, overdracht | Kopen, koken, Mijn weken, plakken en de winkellijsten |
| `js/kern/winkelsoorten.js`, `js/opslag/geheugen.js` | De nieuwe soorten gegevens, en doorwerken als de browser niets bewaart |
| `js/reken/grens.js`, `js/plan/veranderd.js`, `js/plan/restgerecht.js` | Voorraadvraag, week aanpassen en restjes |
| `js/schermen/` aankoop, aanbiedingen, afdruk, controle, invoer, lijst, overdracht, overzicht, veranderd, weken | De nieuwe schermen |
| `css/winkel.css` | Uiterlijk van lijst, aankoop, historie en afdruk |
| `tests/winkel.test.js`, `tests/e2e/` winkel, zaai, live | Nieuwe tests |

**Gewijzigd**

| Bestand | Wat |
|---|---|
| `index.html`, `sw.js`, `js/naamruimte.js`, `js/app.js` | Versie 4.0.0, nieuwe bestanden, prijzen ophalen bij je eigen week |
| `js/gegevens/` ingredienten, recepten, invullen, keuken, weekdemo, weekmenu | Acht recepten erbij, afdelingen, voorraad na kopen en koken |
| `js/kern/` geld, soorten en `js/opslag/db.js` | Geschatte voorraad, extra velden, werken zonder opslag |
| `js/reken/` acties, mand, voorraad, winkels | Geschatte voorraad en de grens daarvan. De uitkomsten van fase 2 zijn gelijk |
| `js/plan/` prijzer, uitleg, week, zoeken | Wat al gekookt is, blijft staan. Betaald bedrag telt mee in het budget |
| `js/schermen/` balk, budgetten, dom, keuken, maaltijd, meer, velden, voorraad, voorstel, vragen, week, weekmenu | Nieuwe knoppen en vensters, en tikken na typen gaat niet meer verloren |
| `tests/index.html`, `tests/start.js`, `tests/raamwerk.js`, `tests/kern.test.js`, `tests/plan.test.js`, `tests/e2e/` opzet, bon, week | Nieuwe tests laden en bestaande tests bij de nieuwe schermen |
| `README.md`, `VOORTGANG.md` | Bijgewerkt |

Ongewijzigd: `config.js` met je client-ID, `GOOGLE-SHEETS.md`, `manifest.webmanifest`, `js/google/` en `js/sync/`.

## Eerstvolgende stap

1. Versie 4.2.0 online zetten en de taak **Prijzen van Jumbo** één keer met de hand starten.
2. Stap P uit "Na het online zetten" in `README.md`.
3. Kiezen hoe de prijzen van Albert Heijn erin komen (open punt 1).
4. Daarna de rest van de controle van fase 4, en fase 5.
