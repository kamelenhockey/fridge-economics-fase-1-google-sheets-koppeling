# Voortgang

**Versie 3.0.0, fase 3 van 7. Status: stap A (weekplanner) en stap B (prioriteiten en budget) zijn gebouwd en getest met de testbron. Nog niet online gezet. De controle op je echte laptop, iPhone en Google Sheet staat nog open.**

## Wat werkt

Nieuw in fase 3:

- Een weekmenu met ontbijt, lunch en avondeten per dag. Per maaltijd kies je het aantal personen, zet je iets vast, wissel je, versleep of verplaats je, of zet je hem op buiten de deur.
- Vijftien recepten: drie ontbijten, vier lunches en acht avondmaaltijden, met stappen, tijd, afwas en hoeveelheden die meeschalen. Je eigen vaste ontbijt voeg je zelf toe.
- Restjes: één keer koken, later opeten. De boodschappen tellen één keer. Haal je het avondeten weg, dan meldt de app dat je lunch vervalt.
- Je eetprofiel: smaak, dieet, wat je nooit eet, doelen, afwisseling, moeite, meeneemlunch en je pannen en apparaten. Wat niet kan of mag, valt af en krijgt een reden.
- Zeven losse schuifregelaars, vijf snelle weekprofielen naast je standaard, en prioriteiten per week.
- **Optimaliseer mijn week** toont eerst een voorstel naast je echte bon. Bij een te laag budget staat er eerlijk hoeveel je tekortkomt en wat zou helpen.
- **Vergelijk budgetten** met een grafiek, en uitleg bij "Waarom deze week?" en "Waar gaat het geld heen?".
- "Wat kan ik vanavond al maken?", winkellijsten voor AH en Jumbo die uit de bon komen, en wat er per dag in je koelkast ligt.
- **Gegevens verwijderen** in **Meer** legt het verschil uit tussen stoppen op dit apparaat, iets op al je apparaten verwijderen, en de spreadsheet zelf. Dat laatste doet de app nooit.

Uit fase 1 en 2, onveranderd: weekbudget en boodschappenlijst, voorraad, eigen prijzen en aanbiedingen, drie bonnen, koppelen met Google Sheets, wachtrij, verschillen kiezen, offline werken, installeren, reservekopie en herstelkopie. Het kleine pastavoorbeeld van fase 2 vind je via **Meer**, **Klein rekenvoorbeeld**.

## Waar het project staat

Online en op branch `main` van de GitHub-repository staat versie 2.0.0. Alles op `main` wordt meteen gepubliceerd, daarom staat fase 3 daar nog niet. De ZIP van fase 3 bevat de volledige app. Een volgende fase begint met deze versie.

## Hoe je het opent

- Direct: pak de ZIP uit en dubbelklik op `index.html` (zonder Google).
- Met Google en op je iPhone: via je website, nadat fase 3 daar staat. Je client-ID staat al in `config.js`.

## Tests

### Echt uitgevoerd in deze fase

| Wat | Uitkomst | Bron |
|---|---|---|
| Tests van fase 1 en 2 vóór de eerste wijziging | 98 van 98, schermtests 19 van 19 en 13 van 13 | Testbron, Chromium |
| `tests/index.html`: 145 tests, in twee tijdzones (New York en Tokyo) | 145 geslaagd | Testbron, Chromium |
| `tests/e2e/week.js menu`: voorbeeldweek, maaltijden, restjes, keuken, winkellijst | 18 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/week.js keuze`: schuifregelaars, voorstel en budgetten | 13 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/week.js samen`: weekmenu op twee apparaten | 10 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/run.js`: schermtests van fase 1 herhaald | 19 geslaagd | Testbron, Chromium met iPhone-emulatie |
| Zelfde script met de echte wachttijd van 30 seconden | 7 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/bon.js`: schermtests van fase 2 herhaald | 13 geslaagd | Testbron, Chromium met iPhone-emulatie |
| Fase 2 echt gebruiken, daarna fase 3 op hetzelfde adres zetten | Gegevens, ID's, bon en koppeling precies gelijk. Openen schrijft niets in de Sheet. Nieuw weekmenu komt in hetzelfde bestand | Testbron, Chromium |
| 35 bewust ingebouwde fouten: merken de tests ze? | alle 35 gemerkt. Eén pas nadat test T23b erbij kwam | Node en Chromium |
| Acht keer 45 seconden willekeurig tikken en schuiven, 2770 handelingen | geen scriptfouten, niets buiten beeld | Chromium |
| De eerste zes stappen van "Controle van fase 3" uit `README.md` | kloppen op laptop- en iPhone-formaat | Chromium met iPhone-emulatie |
| 1389 aanvragen uit de tests vergeleken met de officiële API-beschrijving van Google (Drive en Sheets) | geen afwijkingen | Officiële beschrijving |

Fouten die tijdens het testen boven kwamen en zijn hersteld:

- Een open voorstel bleef staan als je naar een andere week ging, en gaf in een nieuwe week een scriptfout (nu test S12).
- Alleen een maaltijd toevoegen aan een bestaande week werd niet bewaard (nu test O11).
- Stippen in de budgetgrafiek die bijna gelijk lagen, waren niet aan te tikken (nu test S08).
- Vensters staken op een scherm van 320 pixels een stukje uit (nu test W16).

De uitkomsten hierboven komen uit de uitgepakte ZIP, behalve de ingebouwde fouten en het willekeurig tikken. Die draaiden op de projectmap.

### Uitkomst per opdracht

In `tests/index.html`: T01–T08, T31, T32, R en D zijn de rekenregels van fase 2, V, K, O en T49–T56 de opslag en koppeling, Z01–Z13 de planner. In de schermtests staat W voor het weekmenu, S voor schuiven en kiezen, en G voor samen op twee apparaten.

| Nr | Automatisch | Wat via het scherm is bediend |
|---|---|---|
| T08 goedkoopste combinatie, ook bij € 0,01 en bij elke sliderstand | geslaagd (T08, T08b) | niet uitgevoerd |
| T09 woensdag vast, te laag budget, onbekende prijs | geslaagd (T09a, T09b) | geslaagd (S07, G02): vastzetten, budget 20 en 5, optimaliseren, week zonder prijzen |
| T13 vier diners en acht porties, negen en zestien, terug | geslaagd | geslaagd (W02): dagen, eters en maaltijden kiezen |
| T14 350 g havermout, één pak, 250 g over | geslaagd | niet uitgevoerd |
| T15 één brood, vier sneetjes over, filter | geslaagd | geslaagd (W03): alleen de filterknoppen |
| T16 drie porties, één bereiding, waarschuwing | geslaagd | geslaagd (W04): "Maak morgen mijn lunch" en diner weghalen |
| T17 lunch zonder magnetron, ontbijt de avond ervoor | geslaagd | geslaagd (W05) |
| T18 oven uit, één pit, airfryer in rondes | geslaagd | geslaagd (W06): oven en pitten. Airfryer niet via het scherm |
| T19 10 en 20 minuten, daarna 50 | geslaagd | geslaagd (W07) |
| T20 favoriet en uitsluiting | geslaagd | geslaagd (W08): "nooit" instellen. Favoriet niet via het scherm |
| T21 gezond op 100 en 10, onbekende waarde | geslaagd | niet uitgevoerd |
| T23 vaste formule met A en B, ook bij € 25 | geslaagd | weekprofielen geslaagd (S03) |
| T24 alles op nul, daarna alleen variatie | geslaagd | geslaagd (S04) |
| T25 kookwerk tegenover afwas | geslaagd | niet uitgevoerd |
| T26 twee weken los, herladen, annuleren, snel slepen, jaarwisseling | geslaagd (T26a–c) | geslaagd (S05, S06), ook week 53 |
| T33 € 1,70 extra, grens € 31,10, plateau, annuleren | geslaagd | geslaagd (S08): vergelijken, stip kiezen en annuleren |
| T57 weekmenu en zeven prioriteiten op twee apparaten | geslaagd | geslaagd (G02–G06) |
| T01–T07, T31, T32 en het voorbeeld van € 5,90, € 4,30 en € 7,30 | geslaagd | geslaagd (B01–B12) |
| T49–T56 | geslaagd | geslaagd (E01–E19) |

De snelle prijsberekening van de planner geeft voor 200 willekeurige weekmenu's dezelfde centen als de gewone (Z02). Bij een kleine week vindt het zoeken hetzelfde als alles uitproberen (Z03). Met 21 maaltijden is het zoeken hier in ongeveer 2,3 seconden klaar en stond het scherm hooguit 50 milliseconden stil (S11). Op een telefoon kan dat langer duren.

### Externe controle nodig

Niet uitgevoerd door de bouwer, want daarvoor is jouw account of toestel nodig. De stappen met verwachte uitkomst staan in `README.md`.

| Controle | Status |
|---|---|
| Van versie 2 naar 3 op je eigen apparaten: alles staat er nog (fase 3, stap 7) | nog niet uitgevoerd |
| Weekmenu, restje en prioriteiten gelijk op echte laptop en iPhone via de echte Google Sheet (T57, stap 8 tot en met 11) | nog niet uitgevoerd |
| Schuiven met je vinger en de budgetgrafiek op een echte iPhone (stap 1 tot en met 6) | nog niet uitgevoerd |
| Eigen bon van fase 2 gelijk op echte laptop en iPhone | nog niet gemeld |
| Verschil kiezen (T52), bestand hernoemen (T49), toegang verlopen of geweigerd (T53) met echte apparaten | nog niet gemeld |

### Gemeld door de gebruiker over versie 1.0.0, 30 december 2026

| Controle | Verwacht | Waargenomen |
|---|---|---|
| Website via GitHub Pages, laptop koppelen, iPhone koppelen in Safari | Eén spreadsheet, dezelfde lijst | Geslaagd |
| Penne afvinken op de iPhone | Vinkje verschijnt vanzelf op de laptop | Geslaagd |
| iPhone offline: Melk toevoegen, sluiten, openen, weer online | Melk komt één keer op de laptop | Geslaagd |
| Openen en koppelen via het icoon op het beginscherm | Google-venster werkt, dezelfde lijst | Geslaagd |

## Open punten

1. **Geen echte winkelprijzen.** De app rekent met wat je invult. In je eigen week kost het dus werk om alle prijzen in te vullen. De online prijsbron komt later.
2. **Voorraad verandert niet vanzelf na koken of kopen.** Dat hoort bij fase 4.
3. **Het zoeken is snel maar niet volledig.** De app zegt daarom "voordeligste gevonden" en nooit "laagst mogelijke".
4. **Voedingswaarden zijn afgeronde schattingen** bij de recepten. Heb je een allergie, lees dan het etiket.
5. **Na het koken je oordeel geven** en een recept beoordelen komt in fase 6. Smaak stel je nu zelf in.
6. **Een eigen recept toevoegen** kan alleen voor een vast ontbijt. Je eigen ingrediënten daarin hebben geen voedingswaarde.
7. **Mixacties en acties die alleen online gelden** kent de rekenmotor wel, het invulvenster nog niet.
8. **Toegang geldt ongeveer een uur.** Daarna is één tik op "Opnieuw verbinden" nodig.
9. Safari en Firefox zijn niet door de bouwer getest. De iPhone-tests zijn een emulatie in Chromium.

## Voor de volgende fase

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

### Nieuwe soorten in fase 3 (schemaversie blijft 1)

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

**Vervallen: geen.**

**Nieuw**

| Bestand | Waarvoor |
|---|---|
| `js/plan/` week, recept, geschikt, wensen, meten, rangschik, prijzer, zoeken, planner, uitleg, kosten, aanpassen, vanavond | De weekplanner |
| `js/kern/plansoorten.js` | De nieuwe soorten gegevens |
| `js/gegevens/` ingredienten, recepten, spullen, weekmenu, weekdemo | Recepten, keukenspullen, je weekmenu en de voorbeeldweek |
| `js/schermen/` weekmenu, maaltijd, weekinstellen, prioriteiten, voorstel, budgetten, cijfers, profiel, inventaris, vanavond, velden, plaatjes | De nieuwe schermen |
| `css/plan.css` | Uiterlijk van het weekmenu |
| `tests/plan.test.js`, `tests/weekmenu.test.js`, `tests/e2e/week.js` | Nieuwe tests |

**Gewijzigd**

| Bestand | Wat |
|---|---|
| `index.html`, `sw.js`, `js/naamruimte.js`, `js/app.js` | Versie 3.0.0, scherm Weekmenu, nieuwe bestanden |
| `js/gegevens/` demo, keuken, invullen | Voorbeeldweek, weekmenu telt mee op de bon, betere basis bij nieuwe velden |
| `js/kern/samenvoegen.js`, `js/schermen/google.js` | Weekmenu's meetellen bij koppelen |
| `js/schermen/` week, tafel, keuken, kassabon, vragen, meer | Winkellijsten uit de bon, klein rekenvoorbeeld, eetprofiel en gegevens verwijderen in **Meer** |
| `css/` basis, tafel, vensters | Kleine uitlijning, vensters passen op smalle schermen |
| `tests/index.html`, `tests/start.js`, `tests/e2e/` run, bon, opzet | Nieuwe tests laden, lijst met externe controles, starten op het juiste scherm |
| `README.md`, `VOORTGANG.md` | Bijgewerkt |

Ongewijzigd: `config.js` met je client-ID, `GOOGLE-SHEETS.md`, `manifest.webmanifest`, `js/reken/`, `js/opslag/`, `js/google/` en `js/sync/`.

## Eerstvolgende stap

Zet fase 3 online en doe de controle van fase 3 uit `README.md`. Daarna kan fase 4 beginnen: voorraadmutaties na kopen en koken, en prijzen importeren.
