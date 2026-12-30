/* Koppelen met Google Sheets en het beheer daarvan. */
(function (FE) {
  'use strict';

  const { datum, samenvoegen, schema } = FE.kern;
  const { el, knop, venster, toast } = FE.schermen.dom;

  function meervoud(n, een, meer) { return n + ' ' + (n === 1 ? een : meer); }
  function opsomming(delen) { return delen.length > 1 ? delen.slice(0, -1).join(', ') + ' en ' + delen[delen.length - 1] : delen.join(''); }
  function inhoudTekst(t) {
    const delen = [];
    if (t.budgetten) delen.push(meervoud(t.budgetten, 'weekbudget', 'weekbudgetten'));
    if (t.boodschappen) delen.push(meervoud(t.boodschappen, 'boodschap', 'boodschappen'));
    if (t.weekmenus) delen.push(meervoud(t.weekmenus, 'weekmenu', 'weekmenu’s'));
    if (t.eetmomenten) delen.push(meervoud(t.eetmomenten, 'eetmoment', 'eetmomenten'));
    const perWeek = delen.length && t.weken.length ? ' in week ' + t.weken.map(function (w) { return datum.weeknummer(w).week; }).join(', ') : '';
    const los = [];
    if (t.voorraad) los.push(meervoud(t.voorraad, 'product', 'producten') + ' in huis');
    if (t.prijzen) los.push(meervoud(t.prijzen, 'prijs', 'prijzen'));
    if (!delen.length && !los.length) return t.totaal ? 'alleen instellingen' : 'nog leeg';
    return [opsomming(delen) + perWeek, opsomming(los)].filter(Boolean).join(', en verder ');
  }
  function isLosseApp() {
    return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  }

  let huidig = null; // het open venster, zodat statuswijzigingen het kunnen bijwerken

  function open(app) {
    if (huidig && huidig.v.open) { huidig.begin(); return; }
    const vb = app.verbinding;
    let hintKlok = null;
    let toont = null; // 'begin' mag vanzelf verversen, een tussenstap niet

    venster('Google Sheets', function (v) {
      huidig = { v: v, begin: begin, ververs: ververs };
      begin();
    }, function () { clearTimeout(hintKlok); vb.toegang.annuleer(); huidig = null; });

    function ververs() { if (toont === 'begin') begin(); }
    function toon(naam, titel, delen) { clearTimeout(hintKlok); toont = naam; huidig.v.toon(titel, delen); }

    // ---------- Beginscherm ----------

    function begin() {
      if (!huidig || !huidig.v.open) return;
      clearTimeout(hintKlok);
      const w = app.eigen.werkruimte;
      if (w.soort === 'google') beheer(w); else uitleg();
      if (!vb.toegang.belemmering() && vb.toegang.bibliotheek === 'niet-geladen') vb.toegang.laadBibliotheek();
    }

    function uitleg() {
      const b = vb.toegang.belemmering();
      huidig.v.toon('Koppel Google Sheets', [
        el('p', null, 'Je weekbudget, boodschappen, voorraad, eetmomenten en prijzen komen in één privéspreadsheet in je eigen Google Drive. Zo zie je op je laptop en je telefoon hetzelfde.'),
        el('ul', { class: 'punten' },
          el('li', null, 'Je hebt alleen je eigen Google-account nodig.'),
          el('li', null, 'De app kan alleen bij het bestand dat ze zelf maakt, niet bij je andere bestanden.'),
          el('li', null, 'Later komen je recepten en uitgaven in hetzelfde bestand.'),
          el('li', null, 'Het voorbeeld wordt nooit verstuurd.')),
        b ? instelhulp(b) : toestemming('Kies mijn Google-account', 'hoofd', { kies: true }),
        el('div', { class: 'knoppen' }, knop('Alleen op dit apparaat', '', function () { huidig.v.sluit(); }))
      ]);
      toont = 'begin';
    }

    function instelhulp(b) {
      if (b === 'bestand') {
        return el('div', { class: 'kader' }, el('h3', null, 'Open eerst de website'),
          el('p', null, 'Je hebt index.html rechtstreeks geopend. Alles werkt dan op dit apparaat, maar Google staat koppelen alleen toe vanaf een website. In README.md staat hoe je de site online zet.'));
      }
      const tekst = {
        'client-leeg': 'Er is nog geen client-ID ingevuld. Dat doe je één keer, in het bestand config.js.',
        'client-geheim': 'In config.js staat een geheime sleutel (client secret). Haal die weg en maak in Google Cloud een nieuwe. Vul de openbare client-ID in.',
        'client-ongeldig': 'De client-ID in config.js klopt niet. Hij hoort te eindigen op .apps.googleusercontent.com.'
      }[b];
      return el('div', { class: 'kader' }, el('h3', null, 'Eenmalig instellen'), el('p', null, tekst),
        el('p', null, 'In GOOGLE-SHEETS.md staat elke stap. Vul bij Google deze JavaScript-herkomst in:'),
        el('p', null, el('code', null, location.origin)));
    }

    /** De knop is pas actief als de bibliotheek klaar is, zodat het Google-venster direct uit de tik komt. */
    function toestemming(tekst, soort, vraag, keuze) {
      const status = vb.toegang.bibliotheek;
      if (status === 'fout') {
        return el('div', { class: 'kader waarschuwing' },
          el('p', null, 'De aanmelding van Google laadt niet. Misschien ben je offline of houdt een blokkeerder haar tegen. Je lijst blijft gewoon werken.'),
          el('div', { class: 'knoppen' }, knop('Probeer opnieuw', '', function () { vb.toegang.laadBibliotheek(); })));
      }
      return knop(status === 'klaar' ? tekst : 'Google laden…', soort + (soort === 'hoofd' ? ' breed' : ''),
        function () { verbind(vraag, keuze); }, { disabled: status !== 'klaar' });
    }

    function verbind(vraag, keuze) {
      const belofte = vb.verbind(vraag, keuze); // eerst het venster openen, dan pas het scherm wijzigen
      const hint = el('p', { class: 'klein', role: 'status' });
      toon('wacht', 'Verbinden met Google', [
        el('p', null, 'Kies in het Google-venster je account en geef toestemming.'), hint,
        el('div', { class: 'knoppen' }, knop('Annuleren', '', function () { vb.toegang.annuleer(); }))
      ]);
      hintKlok = setTimeout(function () {
        hint.textContent = isLosseApp()
          ? 'Komt er niets terug? Op sommige iPhones blijft het Google-venster hangen als je de app vanaf het beginscherm opent. Open dezelfde website dan in Safari en koppel daar.'
          : 'Zie je geen venster? Kijk of je browser een pop-up heeft tegengehouden.';
      }, 12000);
      volg(belofte);
    }

    /** Wacht op een stap en toont wat daarna komt. */
    async function volg(belofte) {
      let r;
      try { r = await belofte; } catch (e) { if (huidig) fout(e); return; }
      if (!huidig) return;
      const doe = { geen: geenBestand, onzeker: onzeker, meerdere: meerdere, onvoltooid: onvoltooid, 'ander-account': anderAccount,
        vergelijk: vergelijk, klaar: klaar, bezet: bezet }[r.stap];
      doe(r);
    }
    function werk(tekst, belofte) {
      toon('wacht', 'Even geduld', el('p', { role: 'status' }, tekst));
      volg(belofte);
    }

    // ---------- Stappen na toestemming ----------

    function geenBestand(r) {
      toon('stap', 'Maak je privéspreadsheet', [
        el('p', null, r.eerderGeprobeerd
          ? 'De vorige poging is niet teruggevonden in je Google Drive. Je kunt het bestand nu opnieuw maken.'
          : 'In dit account staat nog geen spreadsheet van Fridge Economics.'),
        el('dl', { class: 'feiten' }, el('dt', null, 'Naam'), el('dd', null, r.naam), el('dt', null, 'Account'), el('dd', null, r.email),
          el('dt', null, 'Plek'), el('dd', null, 'Mijn Drive, alleen voor jou')),
        el('div', { class: 'knoppen' },
          knop('Maak mijn privéspreadsheet', 'hoofd', function () { werk('De spreadsheet wordt gemaakt en ingericht.', vb.maak()); }),
          knop('Kies een ander account', '', function () { verbind({ kies: true }); }))
      ]);
    }

    function onzeker(r) {
      toon('stap', 'Nog niet zeker', [
        el('p', null, 'Google antwoordde niet op tijd. Misschien is de spreadsheet toch gemaakt in ' + r.email + '. Zoek over een minuutje opnieuw. De app maakt nooit vanzelf een tweede bestand.'),
        el('div', { class: 'knoppen' }, knop('Zoek opnieuw', 'hoofd', function () { werk('Zoeken in je Google Drive.', vb.zoek({ opnieuwZoeken: true })); }))
      ]);
    }

    function meerdere(r) {
      toon('stap', 'Kies je spreadsheet', [
        el('p', null, 'In ' + r.email + ' staan meerdere spreadsheets van Fridge Economics. Welke gebruik je?'),
        r.bestanden.map(function (b) {
          return el('button', { type: 'button', class: 'keuze', onclick: function () { werk('Spreadsheet openen.', vb.open(b.id)); } },
            el('strong', null, b.name), el('span', null, 'Gewijzigd ' + datum.tijdstip(b.modifiedTime) + ', kenmerk ' + b.id.slice(-6)));
        })
      ]);
    }

    function onvoltooid(r) {
      toon('stap', 'Spreadsheet afmaken', [
        el('p', null, 'Het bestand “' + r.bestand.name + '” is gemaakt in ' + r.email + ', maar nog leeg. De app zet er de zeven tabbladen in.'),
        el('div', { class: 'knoppen' }, knop('Maak af', 'hoofd', function () { werk('De tabbladen worden klaargezet.', vb.maakAf(r.bestand.id)); }))
      ]);
    }

    function anderAccount(r) {
      const n = app.eigen.wachtend;
      toon('stap', 'Dit is een ander account', [
        el('p', null, 'Je koos ' + r.email + '. De gegevens op dit apparaat horen bij ' + r.verwacht + '. Ze gaan niet naar het andere account.'),
        n ? el('p', { class: 'kader waarschuwing' }, meervoud(n, 'wijziging wacht', 'wijzigingen wachten') + ' nog op ' + r.verwacht + '.') : null,
        el('div', { class: 'knoppen' },
          knop('Verbind met ' + r.verwacht, 'hoofd', function () { verbind({ hint: r.verwacht }); }),
          knop('Ga door met ' + r.email, '', function () { werk('Zoeken in je Google Drive.', vb.zoek({ anderAccount: true })); }))
      ]);
    }

    function vergelijk(r) {
      const googleLeeg = r.google.totaal === 0;
      toon('stap', googleLeeg ? 'Zet je gegevens in Google Sheets' : 'Er staat op twee plekken iets', [
        el('dl', { class: 'feiten' }, el('dt', null, 'Dit apparaat'), el('dd', null, inhoudTekst(r.lokaal)),
          el('dt', null, 'Google Sheets'), el('dd', null, inhoudTekst(r.google)), el('dt', null, 'Account'), el('dd', null, r.email)),
        r.verschillen.length ? el('div', { class: 'kader waarschuwing' }, el('h3', null, 'Hierna moet je kiezen'),
          el('ul', { class: 'punten' }, r.verschillen.map(function (x) {
            const week = /^weekbudget:(.+)$/.exec(x.recordId);
            return el('li', null, (week ? 'Budget week ' + datum.weeknummer(week[1]).week : FE.schermen.verschil.kopTekst(r.samen, x)) + ': ' + FE.schermen.verschil.beschrijf(x));
          }))) : null,
        r.dubbel.length ? el('p', { class: 'kader' }, 'Staat op beide lijsten en komt er dus dubbel op: ' + r.dubbel.join(', ') + '.') : null,
        el('p', { class: 'klein' }, 'De app bewaart eerst een herstelkopie op dit apparaat. Je vindt die onder Meer.'),
        el('div', { class: 'knoppen' },
          knop(googleLeeg ? 'Zet mijn gegevens in Google' : 'Voeg lokale wijzigingen samen', 'hoofd', function () {
            werk('Je gegevens worden samengevoegd.', vb.voegSamen(r));
          }),
          knop(googleLeeg ? 'Begin met een lege spreadsheet' : 'Gebruik Google-versie', '', function () {
            werk('De Google-versie wordt geopend.', vb.gebruikGoogle(r));
          }),
          knop('Annuleren', 'stil', function () { huidig.v.sluit(); toast('Er is niets gewijzigd'); }))
      ]);
    }

    function klaar(r) {
      huidig.v.sluit();
      if (r.nieuw) app.kiesWeekMetGegevens();
      const s = vb.status();
      toast(s.toon === 'goed' ? 'Verbonden met Google Sheets' : s.tekst);
    }
    function bezet() { fout(new Error('Een ander venster van de app is al bezig. Probeer het zo opnieuw.')); }

    function fout(e) {
      if (e.soort === 'afgebroken') { begin(); return; }
      const naarBegin = /geweigerd|venster|bibliotheek|toegang|account/.test(e.soort || '');
      const w = app.eigen.werkruimte;
      toon('fout', 'Dat lukte niet', [
        el('p', { role: 'alert' }, e.message),
        e.soort === 'api-uit' ? el('p', null, 'Zet beide API’s aan volgens stap 2 in GOOGLE-SHEETS.md en wacht een paar minuten.') : null,
        e.soort === 'niet-gevonden' ? el('p', null, 'Misschien is het bestand verwijderd of is de toestemming ingetrokken. Kijk in de prullenbak van Google Drive. De app maakt niet vanzelf een nieuw bestand.') : null,
        e.soort === 'structuur' ? el('p', null, 'Zet in Google Sheets via Bestand, Versiegeschiedenis een eerdere versie terug. Probeer het daarna opnieuw.') : null,
        el('p', { class: 'klein' }, 'Je gegevens op dit apparaat zijn niet veranderd.'),
        el('div', { class: 'knoppen' },
          naarBegin || !vb.toegang.geldig()
            ? knop('Terug', 'hoofd', begin)
            : knop('Probeer opnieuw', 'hoofd', function () { werk('Opnieuw proberen.', vb.zoek()); }),
          !naarBegin && w.soort === 'google' && /niet-gevonden|bestand/.test(e.soort || '')
            ? knop('Zoek opnieuw in Drive', '', function () { werk('Zoeken in je Google Drive.', vb.zoek({ opnieuwZoeken: true })); }) : null)
      ]);
    }

    // ---------- Beheer van een bestaande koppeling ----------

    function beheer(w) {
      const s = vb.status();
      const b = vb.toegang.belemmering();
      const delen = [
        el('p', { class: 'status', 'data-toon': s.toon, role: 'status' }, s.tekst),
        el('p', { class: 'klein' }, s.uitleg)
      ];
      if (w.pauze && vb.bevoegd()) delen.push(pauze(w.pauze));
      delen.push(el('dl', { class: 'feiten' },
        el('dt', null, 'Bestand'), el('dd', null, w.bestandNaam),
        el('dt', null, 'Account'), el('dd', null, w.email),
        el('dt', null, 'Laatste update'), el('dd', null, w.laatsteUpdate ? datum.tijdstip(w.laatsteUpdate) : 'nog niet'),
        el('dt', null, 'Wachtende wijzigingen'), el('dd', null, String(app.eigen.wachtend)),
        el('dt', null, 'Verschillen'), el('dd', null, String(app.eigen.stand.verschillen.length))));
      if (w.gedeeld) delen.push(el('p', { class: 'kader waarschuwing' }, 'Dit bestand is gedeeld met iemand anders. Controleer dat in Google Drive onder Delen.'));
      if (app.eigen.onvolledig) delen.push(el('p', { class: 'kader' }, meervoud(app.eigen.onvolledig, 'handeling is', 'handelingen zijn') + ' nog niet compleet opgehaald en telt nog niet mee.'));
      if (app.eigen.stand.verschillen.length) {
        delen.push(knop('Bekijk de verschillen', 'let-op breed', function () { huidig.v.sluit(); FE.schermen.verschil.open(app); }));
      }
      if (vb.bevoegd()) {
        delen.push(knop('Nu synchroniseren', 'hoofd breed', async function () {
          try { await vb.synchroniseerNu(); } catch (e) { /* staat in de status */ }
          if (huidig) begin();
        }, { disabled: vb.planner.stand.bezig }));
      } else {
        delen.push(b ? instelhulp(b) : toestemming('Opnieuw verbinden', 'hoofd', { hint: w.email }));
      }
      delen.push(el('div', { class: 'knoppen' },
        w.link && /^https:\/\/docs\.google\.com\//.test(w.link)
          ? knop('Open spreadsheet', '', function () { window.open(w.link, '_blank', 'noopener'); }) : null,
        vb.bevoegd() ? toestemming('Ander account', '', { kies: true }) : null,
        w.gekoppeld ? knop('Ontkoppelen', 'gevaar', vraagOntkoppel) : null));
      huidig.v.toon('Google Sheets', delen);
      toont = 'begin';
    }

    function pauze(p) {
      const opnieuw = function (tekst, keuze) {
        return knop(tekst, keuze ? '' : 'hoofd', async function () {
          toon('wacht', 'Even geduld', el('p', { role: 'status' }, 'Alles wordt opnieuw gelezen.'));
          try { await vb.herlees(keuze); toast('De spreadsheet klopt weer'); } catch (e) { /* de nieuwe pauze staat in beheer */ }
          if (huidig) begin();
        });
      };
      return el('div', { class: 'kader waarschuwing' }, el('h3', null, 'Versturen is gepauzeerd'), el('p', null, p.uitleg),
        p.details ? el('ul', { class: 'punten' }, p.details.map(function (d) { return el('li', null, d); })) : null,
        p.reden === 'structuur' ? el('p', null, 'Zet in Google Sheets via Bestand, Versiegeschiedenis een eerdere versie terug en lees daarna opnieuw.') : null,
        el('div', { class: 'knoppen' }, opnieuw('Lees opnieuw'),
          p.reden === 'rijen' ? opnieuw('Sla deze rijen over', { overslaan: true }) : null,
          p.reden === 'ontbrekend' ? opnieuw('Zet ze terug in Google', { herstel: true }) : null));
    }

    function vraagOntkoppel() {
      const n = app.eigen.wachtend;
      toon('stap', 'Ontkoppelen?', [
        n ? el('p', { class: 'kader waarschuwing' }, meervoud(n, 'wijziging staat', 'wijzigingen staan') +
          ' nog niet in Google en ' + (n === 1 ? 'wacht' : 'wachten') + ' op dit apparaat tot je weer koppelt.') : null,
        el('p', null, 'Dit apparaat stopt met bijwerken. Je spreadsheet blijft staan en je lijst blijft hier bruikbaar.'),
        el('div', { class: 'knoppen' },
          knop('Ontkoppelen', 'gevaar', async function () { await vb.ontkoppel(); huidig.v.sluit(); toast('Ontkoppeld'); }),
          knop('Annuleren', '', begin))
      ]);
    }
  }

  FE.schermen.google = { open, ververs: function () { if (huidig) huidig.ververs(); }, inhoudTekst };
})(FE);
