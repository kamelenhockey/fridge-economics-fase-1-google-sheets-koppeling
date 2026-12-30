# Fridge Economics

Je weekmenu binnen je budget, met de voordeligste kassabon bij AH en Jumbo, op je laptop en je iPhone. Dit is versie 3.0.0, fase 3 van 7.

De app rekent in je browser. Je gegevens staan op je apparaat en, na koppelen, in één privéspreadsheet in je eigen Google Drive. Er is geen server, abonnement of betaalde dienst nodig.

## Meteen uitproberen

Pak de ZIP uit en dubbelklik op `index.html`. Je ziet een voorbeeldweek met verzonnen prijzen: vijf keer ontbijt, lunch en avondeten, met rechts de kassabon. Op je telefoon staat de week onder elkaar en blijven de bedragen onderin in beeld. Met **Mijn eigen week** open je je eigen week.

Zo werkt alles op dat ene apparaat. Koppelen met Google en installeren op je iPhone kan alleen via een website. Dat zijn de stappen hieronder.

## Je weekmenu

Bovenin wissel je tussen **Weekmenu**, **Boodschappen** en **Voorraad en bon**.

1. Kies welke maaltijden je thuis eet, met **Zelf kiezen** of een van de snelle keuzes. Bij **Week instellen** wijzig je dat later.
2. Vul je weekbudget in en tik op **Optimaliseer mijn week**. Je ziet eerst een voorstel. Pas na **Toepassen** verandert je menu.
3. Tik op een maaltijd om te wisselen, vast te zetten, het aantal personen te wijzigen of het recept te bekijken. Bij avondeten staat ook **Maak morgen mijn lunch**.
4. Open **Mijn prioriteiten** voor de zeven schuifregelaars. Ze staan los van elkaar en hoeven samen geen 100 te zijn.
5. Met **Vergelijk budgetten** zie je wat een paar euro meer of minder je oplevert.

Wat je lekker vindt, niet eet, en welke pannen je hebt, vul je in bij **Meer**, **Mijn eetprofiel**.

De app zoekt snel, maar niet eindeloos. "Voordeligste gevonden" betekent dus: het beste dat ze vond, niet het bewezen minimum.

## Je eigen kassabon

Je eigen week begint zonder prijzen. Die vul je in bij **Voorraad en bon**.

1. **Zet in voorraad** wat je al hebt, bijvoorbeeld rijst, 400 g.
2. Je weekmenu staat er al. Eet je iets buiten het weekmenu, voeg dan een **Nieuw eetmoment** toe en daarna wat je ervoor nodig hebt.
3. Kies de dag waarop je boodschappen doet en zet je klantkaarten aan.
4. Vul bij AH en Jumbo de prijs en de inhoud van het pak in. Staat er een aanbieding bij, vul die dan ook in.

De bon laat daarna drie bedragen zien: vrij kiezen, alles bij AH en alles bij Jumbo. Ontbreekt er een prijs, dan staat er "Niet compleet" en nooit een te laag bedrag.

De app kent nog geen echte winkelprijzen. Ze rekent met wat jij invult. "Laagste prijs" betekent dus: volgens wat je hebt ingevuld.

## De website online zetten met GitHub Pages

Je doet dit één keer. Het duurt ongeveer tien minuten. De code wordt openbaar zichtbaar, maar er staan geen gegevens van jou in.

Staat de code al in je repository, zodat je `index.html` in de lijst ziet? Begin dan bij stap 5.

1. Maak op github.com een nieuwe repository, bijvoorbeeld `fridge-economics`. Kies **Public**.
2. Kies **uploading an existing file** (of **Add file**, **Upload files**).
3. Sleep de *inhoud* van de uitgepakte map naar het venster, dus niet de map zelf. `index.html` moet direct in de lijst staan.
4. Klik op **Commit changes**.
5. Ga naar **Settings**, **Pages**. Kies bij *Source* **Deploy from a branch**, daarna branch **main** en map **/ (root)**. Klik op **Save**.
6. Wacht een paar minuten en ververs de pagina. Bovenaan staat je adres, bijvoorbeeld `https://jouwnaam.github.io/fridge-economics/`.

Daarna volg je **GOOGLE-SHEETS.md**. Daar koppel je Google, ook één keer.

## Op je iPhone zetten

1. Open je adres in **Safari**.
2. Tik op de deelknop en kies **Zet op beginscherm**.
3. Open de app via het nieuwe icoon.

Safari en het icoon hebben elk hun eigen opslag. Koppel daarom in het icoon zelf. Lukt het Google-venster daar niet, lees dan "Als het icoon niet wil koppelen" onderaan.

## Controle van fase 3

Schrijf op wat je ziet. De eerste zes doe je in het voorbeeld, ook zonder Google. Bij een andere uitkomst: noteer het nummer en wat er stond.

| Nr | Wat je doet | Wat je hoort te zien | Gezien |
|---|---|---|---|
| 1 | Open het voorbeeld (**Meer**, **Bekijk het voorbeeld**, daarna **Herstel het voorbeeld**) | 15 eetmomenten. Vrij kiezen € 29,42, alles bij AH € 30,43, alles bij Jumbo € 32,57 | |
| 2 (T09) | Tik op het avondeten van woensdag en zet het vast. Zet het budget op 20 en tik op **Optimaliseer mijn week** | Een voorstel binnen € 20. Woensdag blijft hetzelfde gerecht. Je gewone bon verandert nog niet | |
| 3 (T09) | Tik op **Terug**. Zet het budget op 5 en optimaliseer opnieuw | "Geen passend menu gevonden binnen € 5,00" met het bedrag erboven. Geen groene melding | |
| 4 (T16) | Herstel het voorbeeld. Tik op het avondeten van maandag, kies **Maak morgen mijn lunch** en daarna **Vervang** | Dinsdag lunch wordt een restje penne. Nog steeds 15 eetmomenten, maar 14 keer koken | |
| 5 (T24) | Open **Mijn prioriteiten** en sleep alle zeven naar 0. Schuif daarna alleen **Veel variatie** omhoog | Bij alles op 0: "Geen voorkeuren, laagste kassaprijs eerst". De zes andere blijven op 0 staan | |
| 6 (T33) | Tik op **Annuleren** en daarna op **Vergelijk budgetten**. Bekijk een paar bedragen en sluit het venster | Een grafiek en een vergelijking. Na sluiten zijn je menu en budget hetzelfde | |
| 7 | Laptop, eigen week: kijk of alles van versie 2 er nog is | Je lijst, budget, voorraad en prijzen staan er. Bij **Meer** staat "Versie 3.0.0, fase 3 van 7" | |
| 8 (T57) | Laptop, eigen week: plan één avondmaaltijd, zet het aantal personen op 4 en zet die maaltijd vast. Kies **Maak morgen mijn lunch**. Wijzig twee prioriteiten en tik op **Toepassen** | De status wordt "Bijgewerkt om …" | |
| 9 (T57) | iPhone: open **Weekmenu**, tik zo nodig op **Opnieuw verbinden** | Dezelfde maaltijd voor 4 personen, vastgezet, met het restje en dezelfde prioriteiten. Ook dezelfde bon | |
| 10 (T57) | iPhone: schuif een paar regelaars en tik op **Annuleren**. Wacht 30 seconden | Op de laptop verandert er niets | |
| 11 | Kijk in je spreadsheet bij Weekmenu en Voorkeuren | Je eigen week met de namen van de gerechten. Nog steeds één bestand in Drive, zonder de voorbeeldweek | |

## Controle van fase 2

Schrijf op wat je ziet. De eerste vier kunnen meteen, ook zonder Google. Dit kleine voorbeeld vind je nu via **Meer**, **Klein rekenvoorbeeld**.

| Nr | Wat je doet | Wat je hoort te zien | Gezien |
|---|---|---|---|
| 1 | Open het voorbeeld (**Meer**, **Bekijk het voorbeeld**, daarna **Meer**, **Klein rekenvoorbeeld**) | Vrij kiezen € 5,90, alles bij AH € 6,70, alles bij Jumbo € 7,30. Penne: 400 g over | |
| 2 | Zet penne in de voorraadkast op 300 g | Vrij kiezen € 4,30. Penne: 0 g over | |
| 3 | Tik op **Herstel voorbeeld** en zet de AH Bonuskaart uit | Vrij kiezen € 7,30, alleen Jumbo op de bon | |
| 4 | Tik op **Herstel voorbeeld** en kies **do 7** | Weer € 7,30. Onder de bon staat dat de actie niet meetelt en waarom | |
| 5 | Laptop, eigen week: vul één product in huis, één eetmoment en twee prijzen in | De bon toont wat je moet kopen en de status wordt "Bijgewerkt om …" | |
| 6 | iPhone: open **Voorraad en bon**, tik zo nodig op **Opnieuw verbinden** | Precies dezelfde bon | |
| 7 | iPhone: verander hoeveel je in huis hebt. Laat de laptop open staan | Binnen ongeveer 30 seconden toont de laptop dezelfde nieuwe bon | |
| 8 | Kijk in je spreadsheet bij Voorraad, Weekmenu en Historie | Je eigen gegevens. Geen passata of penne uit het voorbeeld, tenzij je die zelf hebt ingevuld | |

## Korte controle met € 35 en Penne

Deze hoort bij fase 1. Doe dit na het koppelen. Schrijf op wat je ziet.

| Nr | Wat je doet | Wat je hoort te zien | Gezien |
|---|---|---|---|
| 1 (T49) | Laptop: **Koppel Google Sheets**, kies je account, **Maak mijn privéspreadsheet** | Status "Bijgewerkt om …". In Google Drive staat één bestand "Fridge Economics – Mijn keuken" | |
| 2 (T49) | Open de spreadsheet via **Meer**, **Google Sheets**, **Open spreadsheet** | Zeven tabbladen: Beheer, Voorraad, Weekmenu, Boodschappen, Recepten, Voorkeuren, Historie. Bij **Delen** sta alleen jij | |
| 3 (T50) | Laptop: vul budget **35** in en zet **Penne** op je lijst | Binnen een paar tellen weer "Bijgewerkt om …" | |
| 4 (T50) | iPhone: open de app, **Koppel Google Sheets**, kies hetzelfde account | Zonder verdere vragen € 35,00 en Penne. Geen tweede bestand in Drive | |
| 5 (T50) | iPhone: vink Penne af. Laat de app op de laptop open staan | Binnen ongeveer 30 seconden staat het vinkje op de laptop. Het budget is nog € 35,00 | |
| 6 (T51) | iPhone: vliegtuigstand aan. Wijzig de hoeveelheid, sluit de app en open haar opnieuw | "Offline · 1 wijziging wacht" en de nieuwe hoeveelheid | |
| 7 (T51) | iPhone: vliegtuigstand uit, tik op **Opnieuw verbinden** | "Bijgewerkt om …". In tabblad Boodschappen staat precies één nieuwe rij | |
| 8 (T52) | Zet beide apparaten offline. Laptop: budget 45. iPhone: budget 30. Daarna beide online | Beide tonen "Controleer 1 verschil". Na je keuze tonen beide hetzelfde bedrag | |
| 9 (T49) | Laptop: **Ontkoppelen**. Hernoem het bestand in Drive. Koppel opnieuw | Dezelfde lijst, dezelfde spreadsheet, met de nieuwe naam | |
| 10 (T55) | Zet `=1+1` op je lijst | In de spreadsheet staat letterlijk `=1+1`, niet `2` | |
| 11 (T56) | Koppel één keer in Safari en één keer via het icoon | Beide werken. Zo niet, noteer welke niet | |

## Goed om te weten

- **Opnieuw verbinden.** Google geeft toegang voor ongeveer een uur. Daarna, of als je de app opnieuw opent, tik je op **Opnieuw verbinden**. Je wijzigingen blijven intussen bewaard.
- **Bijwerken gebeurt als de app open is.** Je ziet wijzigingen van je andere apparaat binnen ongeveer 30 seconden. Een gesloten app werkt niet bij.
- **De spreadsheet is om in te kijken.** Wijzig, sorteer of wis daar geen rijen. Gebeurt het toch, dan pauzeert de app en helpt ze je herstellen.
- **Niet wissen.** Wis je de websitegegevens in je browser, dan verdwijnt wat nog niet in Google staat. Een reservekopie maak je via **Meer**.
- **Een vinkje is geen aankoop.** Het boekt niets af van je budget en verandert je voorraad niet.
- **Tel zelf opnieuw na het koken.** Een eetmoment dat geweest is, telt niet meer mee op de bon. Je voorraad past de app nog niet vanzelf aan.
- **Schuiven deelt niets.** Pas na **Toepassen** gaat je keuze naar je andere apparaat.
- **Je winkellijst hoort bij je menu.** Bij **Boodschappen** staan de lijsten voor AH en Jumbo, met je eigen boodschappen eronder. Verandert je voorraad, dan vraagt de app of ze de lijst mag bijwerken.
- **Voedingswaarden zijn schattingen.** Ze helpen bij het vergelijken en zijn geen medisch advies. Heb je een allergie, lees dan altijd zelf het etiket.

## Als het icoon niet wil koppelen

Op sommige iPhones blijft het Google-venster leeg of komt het niet terug als je de app via het icoon opent. Dat ligt aan hoe iOS vensters van zulke apps behandelt. Gebruik de app dan voorlopig in Safari zelf en meld het bij de volgende fase.

## Tests

Open `tests/index.html` met een dubbelklik. De tests draaien vanzelf, met een nagebouwde Google. Ze raken je eigen gegevens niet aan. Onderaan staat wat alleen jij met echte apparaten kunt controleren.

## Een nieuwe versie plaatsen

Staat de nieuwe versie al in je repository, dan hoef je niets te uploaden. Werk je met een ZIP, upload dan de inhoud over de oude heen, maar **bewaar je eigen `config.js`** of vul je client-ID opnieuw in. In de app verschijnt dan "Er is een nieuwe versie". Je gegevens blijven staan.
