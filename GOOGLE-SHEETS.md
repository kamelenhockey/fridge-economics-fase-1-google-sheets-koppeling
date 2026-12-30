# Google Sheets koppelen

Je doet dit één keer, op je laptop. Reken op een kwartier. Je hebt nodig:

- je eigen Google-account;
- het adres van je website uit README.md, bijvoorbeeld `https://jouwnaam.github.io/fridge-economics/`.

Aan het eind heb je één openbare code: de **client-ID**. Die mag gezien worden. Deel nooit een wachtwoord, een *client secret* of een sleutelbestand, ook niet in een chat. De app heeft die niet nodig.

De schermen van Google veranderen soms. Heet een knop bij jou net anders, kies dan wat er het meest op lijkt.

## Stap 1. Maak een project

1. Open https://console.cloud.google.com en log in met je eigen account.
2. Klik bovenaan op de projectkiezer en kies **New project** (Nieuw project).
3. Noem het `Fridge Economics` en klik op **Create** (Maken).
4. Controleer dat dit project bovenaan is gekozen.

## Stap 2. Zet twee API's aan

1. Zoek bovenaan op `Google Sheets API`, open het resultaat en klik op **Enable** (Inschakelen).
2. Doe hetzelfde met `Google Drive API`.

## Stap 3. Beschrijf je app

1. Open in het menu **Google Auth Platform** en klik op **Get started** (Aan de slag).
2. Appnaam: `Fridge Economics`. Kies je eigen e-mailadres als ondersteuningsadres.
3. Doelgroep: **External** (Extern).
4. Vul je e-mailadres in als contact en rond af.
5. Ga naar **Audience** (Doelgroep) en voeg bij **Test users** (Testgebruikers) je eigen e-mailadres toe.
6. Ga naar **Data Access** (Gegevenstoegang), kies **Add or remove scopes** en vink alleen deze aan:
   `https://www.googleapis.com/auth/drive.file`
   Daarmee kan de app alleen bij bestanden die ze zelf heeft gemaakt. Sla op.

## Stap 4. Maak de client-ID

1. Ga naar **Clients** en klik op **Create client** (Client maken).
2. Type: **Web application** (Webapplicatie). Naam: `Fridge Economics website`.
3. Klik bij **Authorized JavaScript origins** (Geautoriseerde JavaScript-herkomsten) op **Add URI**.
4. Vul alleen het begin van je adres in, zonder map en zonder schuine streep op het eind:

   | Goed | Fout |
   |---|---|
   | `https://jouwnaam.github.io` | `https://jouwnaam.github.io/fridge-economics/` |

5. Laat **Authorized redirect URIs** leeg.
6. Klik op **Create**. Kopieer de **Client ID**. Die eindigt op `.apps.googleusercontent.com`. Het *client secret* sla je over.

Twijfel je over de juiste herkomst? Open je website en klik op **Koppel Google Sheets**. Zolang de client-ID ontbreekt, staat de juiste tekst daar kant-en-klaar.

## Stap 5. Vul config.js in

1. Open in je GitHub-repository het bestand `config.js` en klik op het potlood.
2. Plak de client-ID tussen de aanhalingstekens:

   ```js
   GOOGLE_CLIENT_ID: "123456789-abc.apps.googleusercontent.com"
   ```

3. Klik op **Commit changes**. Wacht een paar minuten en open je website opnieuw. GitHub kan een oud bestand tot ongeveer tien minuten vasthouden.

Je hoeft verder niets in de code te wijzigen, nu niet en in volgende fases niet.

## Stap 6. Koppel je laptop, daarna je iPhone

1. Laptop: kies **Mijn eigen week**, dan **Koppel Google Sheets** en **Kies mijn Google-account**.
2. Zegt Google dat de app niet is geverifieerd? Dat klopt: het is jouw eigen app. Ga door via **Continue** (Doorgaan) of **Advanced** (Geavanceerd).
3. Staat er een vakje bij Google Drive, vink dat dan aan.
4. Klik op **Maak mijn privéspreadsheet**.
5. iPhone: open dezelfde website en koppel met **hetzelfde account**. De app vindt de spreadsheet vanzelf.

Loop daarna de controle met € 35 en Penne in README.md na.

## Later: niet elke week opnieuw toestemming geven

Zolang je app bij Google op **Testing** staat, vervalt je toestemming na zeven dagen. Je geeft haar dan opnieuw. Je gegevens blijven staan. Werkt alles naar wens, dan kun je bij **Audience** op **Publish app** klikken. De beperkte toegang die deze app vraagt, valt bij Google onder *niet gevoelig*.

## Testen op je eigen computer (niet nodig)

Draai je de map via een lokale webserver, voeg dan bij stap 4 ook `http://localhost` en het adres met poort toe, bijvoorbeeld `http://localhost:8000`. Bij dubbelklikken op `index.html` staat Google koppelen niet toe.

## Als er iets misgaat

| Wat je ziet | Wat je doet |
|---|---|
| "origin_mismatch" of "Error 400" in het Google-venster | De herkomst in stap 4 klopt niet letterlijk. Verbeter die en wacht vijf minuten |
| "invalid_client" | De client-ID in `config.js` is niet volledig gekopieerd |
| "Access blocked" of "access_denied" | Voeg je e-mailadres toe als testgebruiker (stap 3) |
| "De Google Sheets API of Google Drive API staat nog niet aan" | Stap 2, en wacht een paar minuten |
| "Het Google-venster werd tegengehouden" | Sta pop-ups toe voor je website |
| "Google laden…" blijft staan | Zet een advertentieblokkeerder uit voor je website en tik op **Probeer opnieuw** |
| "Dit is een ander account" | Kies het account waarmee je de spreadsheet maakte |
| "Controle nodig" | Open **Meer**, **Google Sheets** en volg de uitleg |

## Bronnen

De koppeling volgt de officiële documentatie van Google:

- [Machtigingen voor Sheets](https://developers.google.com/workspace/sheets/api/scopes)
- [Client-ID en JavaScript-herkomst](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
- [Tokenmodel](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [Bibliotheek laden](https://developers.google.com/identity/oauth2/web/guides/load-3p-authorization-library)
- [Bestanden zoeken in Drive](https://developers.google.com/workspace/drive/api/guides/search-files)
- [Gegroepeerde bewerkingen in Sheets](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate)
- [Gebruiksgrenzen](https://developers.google.com/workspace/sheets/api/limits)
