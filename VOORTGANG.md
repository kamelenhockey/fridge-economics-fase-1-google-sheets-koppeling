# Voortgang

**Versie 1.0.0, fase 1 van 7. Status: afgerond. Online, en de synchronisatie werkt met een echte Google Sheet, laptop en iPhone, ook na offline werken en via het icoon op het beginscherm.**

## Wat werkt

- Eén scherm met koelkast, weekkiezer, weekbudget en boodschappenlijst: toevoegen, wijzigen, afvinken, terugzetten en verwijderen.
- Een voorbeeld met verzonnen gegevens, los van je eigen week (eigen database, nooit naar Google).
- Koppelen met Google Sheets: account kiezen, bestand terugvinden, na jouw keuze aanmaken, vergelijken en samenvoegen, ontkoppelen.
- Synchroniseren met wachtrij, verschillen kiezen, herstel na fouten en offline werken.
- Installeerbare webapp die offline opent. Reservekopie en herstelkopie via Meer.

## Waar het project staat

De hoofdversie staat in de GitHub-repository van deze fase, branch `main`, met `index.html` in de hoofdmap. De ZIP bevat dezelfde bestanden. Een volgende fase begint met deze repository.

## Hoe je het opent

- Direct: dubbelklik op `index.html` (zonder Google).
- Met Google en op je iPhone: volg `README.md` en daarna `GOOGLE-SHEETS.md`.

## Tests

### Echt uitgevoerd in deze fase

| Wat | Uitkomst | Bron |
|---|---|---|
| `tests/index.html`: 52 tests (K01–K13, O01–O09, T49a–T56c), in twee tijdzones | 52 geslaagd | Testbron, Chromium |
| `tests/e2e/run.js`: 19 schermtests met twee tot drie gescheiden browsers en service worker, in een map met een andere naam | 19 geslaagd | Testbron, Chromium met iPhone-emulatie |
| Vinkje komt zonder klik op de laptop, met de echte wachttijd van 30 seconden | geslaagd | Testbron, Chromium |
| Acht bewust ingebouwde fouten: merken de tests ze? | alle acht gemerkt | Testbron |
| 757 aanvragen vergeleken met Google's officiële API-beschrijving (discovery, versies 20261216 en 20261215) | geen afwijkingen | Officiële beschrijving |
| Echte Google-bibliotheek laadt, de knop opent het echte Google-venster, sluiten geeft een nette melding | geslaagd | Echte Google-bibliotheek, verzonnen client-ID |
| Echte servers van Drive en Sheets weigeren een ongeldig token en de app herkent dat | geslaagd | Echte Google-servers, zonder account |

### Nagelezen in Google's documentatie

De zeven genoemde pagina's zijn gelezen, plus die over fouten, eigenschappen van bestanden en Drive-limieten. Gevolgen:

- Google staat **60 leesverzoeken per minuut per gebruiker** toe, over al je apparaten samen. Een minuut lang snel wijzigen kon daar overheen gaan. Hersteld: na drie snelle rondes volgt er één per vijf seconden. Test T56c bewaakt dit.
- `drive.file` is *niet gevoelig* en genoeg voor alles wat de app doet.
- Een gegroepeerde aanvraag wordt helemaal uitgevoerd of helemaal niet. Daar rekent de app op.
- De standaardlaag van de Sheets- en Drive-API levert volgens Google nooit kosten op. Zet in het Google-project geen *Scaled Tier* aan.

### Uitkomst per opdracht

| Nr | Testbron | Echte Google Sheet | Echte iPhone |
|---|---|---|---|
| T49 bestand maken, hernoemen, terugvinden | geslaagd | maken en terugvinden geslaagd; hernoemen nog niet uitgevoerd | terugvinden geslaagd |
| T50 € 35, Penne en het vinkje | geslaagd | geslaagd | geslaagd in Safari |
| T51 offline, herstart, time-out | geslaagd | offline en herstart geslaagd; time-out niet uitgevoerd | geslaagd in Safari |
| T52 samen wijzigen en verschil kiezen | geslaagd | externe controle nodig | externe controle nodig |
| T53 zonder ID, geweigerd, verlopen, geblokkeerd | geslaagd | externe controle nodig | externe controle nodig |
| T54 onbereikbaar, meerdere, verkeerd account, schema, limiet | geslaagd | niet uitgevoerd | niet uitgevoerd |
| T55 demo, leeg apparaat, vergelijken, `=1+1` | geslaagd | externe controle nodig | niet uitgevoerd |
| T56 alleen ophalen als zichtbaar, online en bevoegd | geslaagd | externe controle nodig | koppelen geslaagd in Safari en via het icoon |

De stappen met verwachte uitkomst staan in `README.md` onder "Korte controle".

### Echte controles door de gebruiker

Gemeld door de gebruiker op 30 december 2026. De bouwer kan het account en de apparaten niet zelf bekijken.

| Controle | Verwacht | Waargenomen |
|---|---|---|
| Website openen via GitHub Pages | Koelkast met voorbeeldboodschappen | Geslaagd |
| Laptop koppelen met Google | Toestemming, daarna één privéspreadsheet | Geslaagd |
| iPhone koppelen in Safari met hetzelfde account | Vindt dezelfde spreadsheet | Geslaagd |
| Penne afvinken op de iPhone | Vinkje verschijnt vanzelf op de laptop | Geslaagd |
| iPhone offline: Melk toevoegen, Safari sluiten en openen, weer online | Melk blijft staan en komt één keer op de laptop | Geslaagd |
| App via het icoon op het beginscherm openen en koppelen | Google-venster werkt, dezelfde lijst | Geslaagd |

Zelf gecontroleerd zonder account: de client-ID heeft de juiste vorm, en Google toont voor dit webadres het gewone inlogscherm.

## Open punten

1. **Google-venster vanuit het iPhone-icoon.** Werkt op de iPhone van de gebruiker. Er zijn meldingen dat zulke vensters op andere toestellen of iOS-versies niet altijd terugkeren. De app legt het dan uit en verwijst naar Safari.
2. **Toegang geldt ongeveer een uur.** Zonder eigen server kan de app die niet zelf verlengen. Daarna is één tik op "Opnieuw verbinden" nodig.
3. **Alleen met de testbron getest:** een verschil tussen twee apparaten (T52), het bestand hernoemen (T49), verlopen of geweigerde toegang (T53), problemen met het bestand (T54) en `=1+1` (T55). Firefox is niet getest.
4. Bij het samenvoegen van twee lijsten worden dubbele producten gemeld, niet samengevoegd.

## Voor de volgende fase

### Gegevens lezen en wijzigen

Schermen gebruiken alleen het werkblad (`js/opslag/werkblad.js`). Opslaan, wachtrij en versturen gaan dan vanzelf.

```js
const blad = FE.app.blad();                       // eigen week of voorbeeld
blad.stand.records                                // Map: recordId → { velden, verschillen, verwijderd }
blad.voerUit([{ recordType, recordId, velden }])  // één handeling, meerdere wijzigingen horen bij elkaar
blad.pasAan(record, { veld: waarde })             // bouwt voort op wat de gebruiker zag
```

- Nieuwe soort gegevens: `FE.kern.schema.registreerType('voorraadpartij', { tab: 'Voorraad', velden, verplicht, leesbaar, omschrijf })`. Verder is niets nodig: opslag en synchronisatie werken direct.
- Een aankoop die voorraad, bon en historie raakt: geef alle wijzigingen in één `voerUit`. Ze krijgen één transactie-ID, gaan in één aanvraag en tellen pas mee als alles er is.
- `recordId` is de vaste bedrijfs-ID. Maak die uit het plan (bijvoorbeeld `aankoop:<regel>`) als dezelfde bevestiging op twee apparaten hetzelfde moet zijn. Maak een nieuwe voor een bewust aparte aankoop. Voeg de vraag bij twijfel toe in fase 4.
- Waarden die alleen samen kloppen (aantal en eenheid) horen in één veld.
- Controle na samenvoegen, zoals te weinig voorraad: `FE.kern.samenvoegen.registreerControle(naam, stand => [meldingen])`.
- Apparaatgebonden zaken (open scherm, timer): `opslag.zetInstelling`. Die gaan nooit naar Google.
- Nieuw bestand? Zet het in `index.html`, `tests/index.html` én `BESTANDEN` in `sw.js`, en verhoog `VERSIE` in `sw.js` en `js/naamruimte.js`. Test E17 controleert de lijst.

### Schema van de Sheet (versie 1)

- **Beheer**: A2:B7 bevat App, Kenmerk, Administratie-ID, Schemaversie, Wijzigingsmarkering (B6) en aanmaakdatum. Daaronder uitleg.
- **Voorraad, Weekmenu, Boodschappen, Recepten, Voorkeuren, Historie**: een logboek, één rij per wijziging. Links leesbare kolommen, rechts zeventien technische: Transactie-ID, Deel, Delen, Bewerking-ID, Stuk, Stukken, Recordtype, Record-ID, Bedrijfs-ID, Actie, Basisversie, Versie, Apparaat-ID, Schemaversie, Tijdstip (UTC), Inhoud, Controle.
- De app leest alleen de technische kolommen terug. `Inhoud` is JSON met de gewijzigde velden, bedragen in centen. `Controle` herkent rijen die met de hand zijn gewijzigd.
- In gebruik: `weekbudget` (Voorkeuren) en `boodschap` (Boodschappen, met lege velden voor keten, artikelnummer, variant, verpakkingsinhoud en productlink). De kolommen van de andere tabbladen staan klaar.
- Herkenning in Drive: `appProperties` met `fridgeEconomics=personal`.

### Regels voor verschillen

Elke wijziging noemt de versies die je zag. Per veld blijft over wat door niets is vervangen. Is dat meer dan één waarde, dan kiest de gebruiker. De klok beslist nooit. Verwijderen is een markering.

### Migraties

- Lokaal: verhoog `DB_VERSIE` in `js/opslag/db.js` en voeg één stap toe aan `MIGRATIES`. Elke stap draait één keer.
- Sheet: extra soorten en velden vragen geen nieuwe schemaversie. Oudere apps bewaren wat ze niet kennen. Verhoog `VERSIE` in `js/kern/schema.js` alleen als kolommen veranderen, maak eerst een herstelkopie en leg de migratie hier vast.
- Deze fase had geen ouder project, dus er is nog geen migratie uitgevoerd.

## Gewijzigde bestanden

Alles is nieuw in deze fase.

| Map | Verantwoordelijkheid |
|---|---|
| `index.html`, `css/`, `img/`, `icons/`, `fonts/` | Uiterlijk. Lettertype Gabarito, vrije OFL-licentie |
| `config.js` | Alleen de openbare client-ID |
| `js/kern/` | Rekenen, datums, schema, samenvoegen |
| `js/opslag/` | IndexedDB, centrale opslag, werkblad |
| `js/google/` | Toestemming, API-aanvragen, bestand herkennen en inrichten |
| `js/sync/` | Motor, koppelstappen, planning, status |
| `js/schermen/`, `js/app.js` | Schermen en start |
| `js/gegevens/demo.js` | Verzonnen voorbeeld |
| `sw.js`, `manifest.webmanifest` | Installeren en offline openen |
| `tests/` | Testbron en tests, niet door de app geladen |

## Eerstvolgende stap

Fase 1 is afgerond. Begin met fase 2 vanuit deze repository. Een handige controle tussendoor is regel 8 in `README.md` (twee verschillende budgetten).
