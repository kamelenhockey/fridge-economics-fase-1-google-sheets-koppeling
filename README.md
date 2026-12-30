# Fridge Economics

Je weekbudget en boodschappenlijst op je laptop en je iPhone. Dit is versie 1.0.0, fase 1 van 7.

De app rekent in je browser. Je gegevens staan op je apparaat en, na koppelen, in één privéspreadsheet in je eigen Google Drive. Er is geen server, abonnement of betaalde dienst nodig.

## Meteen uitproberen

Pak de ZIP uit en dubbelklik op `index.html`. Je ziet een voorbeeld met verzonnen boodschappen. Met **Mijn eigen week** begin je je eigen, lege week.

Zo werkt alles op dat ene apparaat. Koppelen met Google en installeren op je iPhone kan alleen via een website. Dat zijn de stappen hieronder.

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

## Korte controle met € 35 en Penne

Doe dit na het koppelen. Schrijf op wat je ziet.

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
- **Een vinkje is geen aankoop.** Het boekt niets af van je budget.

## Als het icoon niet wil koppelen

Op sommige iPhones blijft het Google-venster leeg of komt het niet terug als je de app via het icoon opent. Dat ligt aan hoe iOS vensters van zulke apps behandelt en is hier niet getest. Gebruik de app dan voorlopig in Safari zelf en meld het bij de volgende fase.

## Tests

Open `tests/index.html` met een dubbelklik. De tests draaien vanzelf, met een nagebouwde Google. Ze raken je eigen gegevens niet aan. Onderaan staat wat alleen jij met echte apparaten kunt controleren.

## Een nieuwe versie plaatsen

Staat de nieuwe versie al in je repository, dan hoef je niets te uploaden. Werk je met een ZIP, upload dan de inhoud over de oude heen, maar **bewaar je eigen `config.js`** of vul je client-ID opnieuw in. In de app verschijnt dan "Er is een nieuwe versie". Je gegevens blijven staan.
