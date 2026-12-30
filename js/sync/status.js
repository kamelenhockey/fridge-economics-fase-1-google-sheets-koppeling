/* Eén eerlijke statusregel. Zegt altijd of er nog iets alleen op dit apparaat staat. */
(function (FE) {
  'use strict';

  function aantal(n, een, meer) { return n + ' ' + (n === 1 ? een : meer); }

  /**
   * s: { demo, soort, gekoppeld, online, toegang, bezig, wachtend, verschillen, pauze, fout, gestopt,
   *      wachtTot, laatsteUpdate, nu }
   * Geeft { toon, tekst, uitleg } met toon: rustig | goed | bezig | let-op
   */
  function status(s) {
    const { tijd, tijdstip } = FE.kern.datum;
    const wachten = aantal(s.wachtend, 'wijziging wacht', 'wijzigingen wachten');
    const hier = s.wachtend ? ' ' + aantal(s.wachtend, 'wijziging staat', 'wijzigingen staan') + ' alleen op dit apparaat.' : '';

    if (s.demo) return { toon: 'rustig', tekst: 'Voorbeeld', uitleg: 'Verzonnen gegevens. Ze blijven op dit apparaat.' };
    if (s.soort !== 'google') {
      return { toon: 'rustig', tekst: 'Alleen op dit apparaat', uitleg: 'Je gegevens staan alleen in deze browser.' };
    }
    if (!s.gekoppeld) {
      return { toon: 'let-op', tekst: 'Ontkoppeld' + (s.wachtend ? ' · ' + wachten : ''), uitleg: 'Er gaat niets naar Google.' + hier };
    }
    if (s.verschillen) {
      return { toon: 'let-op', tekst: 'Controleer ' + aantal(s.verschillen, 'verschil', 'verschillen'),
        uitleg: 'Twee apparaten wijzigden hetzelfde. Kies wat klopt.' + hier };
    }
    if (s.pauze) return { toon: 'let-op', tekst: 'Controle nodig', uitleg: s.pauze.uitleg + ' Versturen is gepauzeerd.' + hier };
    if (!s.online) {
      return { toon: 'let-op', tekst: s.wachtend ? 'Offline · ' + wachten : 'Offline',
        uitleg: 'Je kunt gewoon doorwerken.' + hier };
    }
    if (!s.toegang) {
      return { toon: 'let-op', tekst: 'Google-toegang vernieuwen' + (s.wachtend ? ' · ' + wachten : ''),
        uitleg: 'Verbind opnieuw om bij te werken.' + hier };
    }
    if (s.bezig) return { toon: 'bezig', tekst: 'Bijwerken…', uitleg: 'Bezig met Google Sheets.' + hier };
    if (s.fout) {
      const straks = s.wachtTot > s.nu && !s.gestopt ? ' Nieuwe poging om ' + tijd(s.wachtTot) + '.' : '';
      const stop = s.gestopt ? ' Automatisch proberen is gestopt. Tik op “Nu synchroniseren”.' : '';
      return { toon: 'let-op', tekst: s.wachtend ? 'Niet bijgewerkt · ' + wachten : 'Niet bijgewerkt',
        uitleg: s.fout.message + straks + stop + hier };
    }
    if (s.wachtend) return { toon: 'bezig', tekst: wachten, uitleg: 'Wordt zo verstuurd.' + hier };
    if (!s.laatsteUpdate) return { toon: 'bezig', tekst: 'Nog niet bijgewerkt', uitleg: 'Wacht op Google Sheets.' };
    return { toon: 'goed', tekst: 'Bijgewerkt om ' + tijdstip(s.laatsteUpdate, new Date(s.nu)), uitleg: 'Alles staat in je Google-spreadsheet.' };
  }

  FE.sync.status = status;
})(FE);
