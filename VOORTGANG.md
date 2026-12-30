# Voortgang

**Versie 2.0.0, fase 2 van 7. Status: gebouwd, getest met de testbron en op 30 december 2026 online gezet. De controle op je echte laptop, iPhone en Google Sheet staat nog open.**

## Wat werkt

Nieuw in fase 2:

- Een voorbeeld met voorraad, twee eetmomenten en een kassabon op één scherm. Voorraad penne, prijs en inhoud per winkel, klantkaarten en aankoopdag werken direct door. **Herstel voorbeeld** zet alles terug.
- Drie bonnen voor hetzelfde menu: vrij kiezen, alles bij AH, alles bij Jumbo. Met producten per winkel, korting, totaal, voordeel en wat er overblijft.
- Dezelfde bon voor je eigen week, met je eigen voorraad, eetmomenten, prijzen, aanbiedingen, klantkaarten en boodschappendag. Alles gaat via de bestaande opslag en je bestaande Google-bestand.
- Aanbiedingen: vaste actieprijs, procenten, 1+1, 2+1, tweede halve prijs en X voor € Y, met maximum, geldigheid, klantkaart en persoonlijke activering.
- Een ontbrekende of ongeldige prijs geeft "Niet compleet", nooit nul.

Uit fase 1, onveranderd: weekbudget en boodschappenlijst, koppelen met Google Sheets, wachtrij, verschillen kiezen, offline werken, installeren, reservekopie en herstelkopie.

## Waar het project staat

De hoofdversie staat in de GitHub-repository, branch `main`, met `index.html` in de hoofdmap. Alles op `main` wordt meteen gepubliceerd. De ZIP van fase 2 bevat dezelfde app. Een volgende fase begint met deze repository.

## Hoe je het opent

- Direct: pak de ZIP uit en dubbelklik op `index.html` (zonder Google).
- Met Google en op je iPhone: via je website. Je client-ID staat al in `config.js`.

## Tests

### Echt uitgevoerd in deze fase

| Wat | Uitkomst | Bron |
|---|---|---|
| Tests van fase 1 vóór de eerste wijziging | 52 van 52, schermtests 18 van 19 | Testbron, Chromium |
| `tests/index.html`: 98 tests, in twee tijdzones (New York en Tokyo) | 98 geslaagd | Testbron, Chromium |
| `tests/e2e/run.js`: 19 schermtests van fase 1 herhaald | 19 geslaagd | Testbron, Chromium met iPhone-emulatie |
| Zelfde script met de echte wachttijd van 30 seconden | 7 geslaagd | Testbron, Chromium met iPhone-emulatie |
| `tests/e2e/bon.js`: 13 schermtests voor het voorbeeld en je eigen bon | 13 geslaagd | Testbron, Chromium met iPhone-emulatie |
| Fase 1 echt gebruiken, daarna fase 2 op hetzelfde adres zetten | Gegevens, ID's, budget en koppeling precies gelijk | Testbron, Chromium |
| 23 bewust ingebouwde fouten: merken de tests ze? | alle 23 gemerkt | Rekentests in Node, de rest met de testbron |
| 1143 aanvragen uit de tests vergeleken met de officiële API-beschrijving van Google (Drive en Sheets) | geen afwijkingen | Officiële beschrijving |

De ene mislukte schermtest vooraf (E14) lag aan de test: die ging ervan uit dat `config.js` nog leeg was. Tijdens het bouwen mislukten E08 en E10 soms, omdat ze een vaste tijd wachtten in plaats van op het versturen. Beide zijn hersteld. De uitkomsten hierboven komen uit de uitgepakte ZIP.

### Uitkomst per opdracht

Nummers in `tests/index.html`: T01–T08, T31, T32 en R01–R19 rekenregels, D01–D03 het voorbeeld, V01–V14 eigen gegevens op twee apparaten, K, O en T49–T56 uit fase 1.

| Nr | Automatisch | Via het scherm |
|---|---|---|
| T01, T02 voorraad en heel pak | geslaagd | niet apart |
| T03, T04 1+1, tweede halve prijs, 3 voor € 2, 2+1 | geslaagd | 1+1 geslaagd |
| T05 huismerk goedkoper dan actie | geslaagd | niet apart |
| T06 actiedag en gebruiksdag | geslaagd | actiedag geslaagd |
| T07 kaart, activering, variant | geslaagd | kaart geslaagd |
| T08 € 22,90 en ook bij € 0,01 verschil. Herhalen met de schuifregelaars in fase 3 | geslaagd | niet uitgevoerd |
| T31 € 4,30 over twee winkels | geslaagd | geslaagd in het voorbeeld |
| T32 recept, extra eter en voorraad gewijzigd | geslaagd | eter en voorraad geslaagd |
| Voorbeeld € 5,90, € 4,30, € 7,30 (kaart uit én dag na actie) | geslaagd (D01–D03) | geslaagd op laptop- en iPhone-formaat (B01–B03) |
| Eigen hoeveelheid wijzigen op het ene apparaat, dezelfde bon op het andere | geslaagd, beide kanten op (V01) | geslaagd (B09) |
| Niets dubbel, geen voorbeeldgegevens in je administratie | geslaagd (V03, V10) | geslaagd (B11) |
| Prijsbron valt uit, Sheets werkt door, en andersom | geslaagd (V11) | niet apart |
| T49–T56 uit fase 1 | geslaagd | geslaagd |

De prijsfunctie en de goedkoopste mand zijn vergeleken met een aparte, volledige telling van alle combinaties: 400 willekeurige kleine manden, geen verschil (R14).

### Externe controle nodig

Niet uitgevoerd door de bouwer, want daarvoor is jouw account of toestel nodig. De stappen met verwachte uitkomst staan in `README.md` onder "Controle van fase 2".

| Controle | Status |
|---|---|
| Voorbeeld op een echte iPhone | nog niet uitgevoerd |
| Eigen bon gelijk op echte laptop en iPhone, via de echte Google Sheet | nog niet uitgevoerd |
| Verschil kiezen (T52), bestand hernoemen (T49), toegang verlopen of geweigerd (T53) met echte apparaten | nog niet uitgevoerd |

### Gemeld door de gebruiker over versie 1.0.0, 30 december 2026

| Controle | Verwacht | Waargenomen |
|---|---|---|
| Website via GitHub Pages, laptop koppelen, iPhone koppelen in Safari | Eén spreadsheet, dezelfde lijst | Geslaagd |
| Penne afvinken op de iPhone | Vinkje verschijnt vanzelf op de laptop | Geslaagd |
| iPhone offline: Melk toevoegen, sluiten, openen, weer online | Melk komt één keer op de laptop | Geslaagd |
| Openen en koppelen via het icoon op het beginscherm | Google-venster werkt, dezelfde lijst | Geslaagd |

## Open punten

1. **Geen echte winkelprijzen.** De app rekent met wat je invult. Daarom zegt ze bij je eigen bon dat er iets goedkopers kan zijn. De online prijsbron komt later.
2. **Voorraad verandert niet vanzelf na koken of kopen.** De rekenmotor kan al omgaan met bevestigde mutaties en reserveringen (R09), maar er is nog geen scherm voor. Dat hoort bij fase 4.
3. **Mixacties en acties die alleen online gelden** kent de rekenmotor wel, het invulvenster nog niet. Acties die mogen stapelen rekent de app niet mee; ze meldt dat dan.
4. **Meer dan 200 pakken van één product** rekent de app niet door. Dat staat dan onder de bon.
5. **De bon zet niets op je boodschappenlijst.** Je kunt hem kopiëren.
6. **Toegang geldt ongeveer een uur.** Daarna is één tik op "Opnieuw verbinden" nodig.
7. Safari en Firefox zijn niet door de bouwer getest. De iPhone-tests zijn een emulatie in Chromium.

## Voor de volgende fase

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

### Nieuwe soorten gegevens (schemaversie blijft 1)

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
- Migratie: niet nodig. Er zijn geen kolommen of databases veranderd. Een app van fase 1 bewaart de nieuwe soorten zonder ze te tonen, en omgekeerd blijven gegevens uit fase 1 gelijk (V06 en de proef met de echte versie 1.0.0).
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
| `js/reken/` structuur, eenheden, behoefte, voorraad, acties, prijs, mand, winkels, prijsbron, bontekst | De rekenmotor |
| `js/kern/soorten.js` | De nieuwe soorten gegevens |
| `js/gegevens/` pasta, keuken, invullen | Het voorbeeld, en lezen en wijzigen van je eigen keuken |
| `js/schermen/` tafel, proef, keuken, voorraad, eten, kassabon, vragen | Het scherm "Voorraad en bon" |
| `css/tafel.css`, `img/voorraad.svg` | Uiterlijk en tekening |
| `tests/reken.test.js`, `tests/keuken.test.js` | Rekentests en tests met eigen gegevens |
| `tests/e2e/bon.js`, `tests/e2e/opzet.js` | Schermtests voor de bon, en de gedeelde opzet |

**Gewijzigd**

| Bestand | Wat |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, `js/naamruimte.js`, `js/app.js` | Versie 2.0.0, twee schermen, nieuwe bestanden |
| `js/kern/` geld, datum, hoeveelheid, schema, samenvoegen | Prijs en voorraad lezen, dagnamen, leesbare kolommen, telling van nieuwe soorten |
| `js/sync/koppeling.js`, `js/schermen/` google, verschil, balk, meer | Nieuwe soorten meetellen en benoemen bij koppelen en kiezen |
| `css/basis.css`, `css/vensters.css` | Achtergrond warm gebroken wit, kleine uitlijning |
| `tests/index.html`, `tests/start.js`, `tests/e2e/run.js` | Nieuwe tests laden, lijst met externe controles, E14 hersteld |
| `README.md`, `VOORTGANG.md` | Bijgewerkt |

Ongewijzigd: `config.js` met je client-ID, `GOOGLE-SHEETS.md`, `js/opslag/`, `js/google/` en de rest van `js/sync/`.

## Eerstvolgende stap

Doe de controle van fase 2 uit `README.md`. Daarna kan fase 3 beginnen. Herhaal daar T08 met de echte schuifregelaars.
