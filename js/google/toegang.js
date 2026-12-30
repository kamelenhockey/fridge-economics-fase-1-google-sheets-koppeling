/*
  Google-toestemming in de browser (Google Identity Services, tokenmodel).
  Het token staat alleen in een variabele hieronder. Sluit je de app, dan is het weg.
*/
(function (FE) {
  'use strict';

  const BIBLIOTHEEK = 'https://accounts.google.com/gsi/client';
  const SCOPE = 'https://www.googleapis.com/auth/drive.file';
  const MARGE_MS = 60000; // een token dat bijna verloopt gebruiken we niet meer

  /** Controleert het invulveld in config.js. Geeft null, of een uitleg waarom het nog niet klopt. */
  function controleerClientId(id) {
    if (!id) return 'leeg';
    if (/^GOCSPX-/i.test(id)) return 'geheim';
    return /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id) ? null : 'ongeldig';
  }

  /** opties: { clientId, protocol, document, google(), nu(), opWijziging() } */
  function maakToegang(opties) {
    const o = Object.assign({
      nu: Date.now, laadMs: 12000, google: function () { return globalThis.google; }, opWijziging: function () {}
    }, opties);
    let token = null;
    let verloopt = 0;
    let bibliotheek = 'niet-geladen'; // niet-geladen | laden | klaar | fout
    let laden = null;
    let open = null;                  // lopende toestemmingsvraag

    function zet(status) { bibliotheek = status; o.opWijziging(); }

    /** null als koppelen op deze plek kan, anders de reden waarom niet. */
    function belemmering() {
      if (!/^https?:$/.test(o.protocol)) return 'bestand';
      const id = controleerClientId(o.clientId);
      return id ? 'client-' + id : null;
    }

    function laadBibliotheek() {
      if (belemmering() || bibliotheek === 'klaar') return Promise.resolve(bibliotheek === 'klaar');
      if (laden) return laden;
      zet('laden');
      laden = new Promise(function (klaar) {
        const s = o.document.createElement('script');
        let af = false;
        const einde = function (goed) {
          if (af) return;
          af = true;
          clearTimeout(wekker);
          laden = null;
          const g = o.google();
          const ok = goed && !!(g && g.accounts && g.accounts.oauth2);
          if (!ok) s.remove();
          zet(ok ? 'klaar' : 'fout');
          klaar(ok);
        };
        const wekker = setTimeout(function () { einde(false); }, o.laadMs);
        s.src = BIBLIOTHEEK;
        s.async = true;
        s.onload = function () { einde(true); };
        s.onerror = function () { einde(false); };
        o.document.head.appendChild(s);
      });
      return laden;
    }

    /**
     * Vraagt toestemming. Roep dit rechtstreeks aan vanuit een klik, zonder eerst op iets te wachten:
     * anders houdt de browser het Google-venster tegen.
     * vraag: { kies: true } laat een account kiezen, { hint: e-mailadres } stelt het vorige account voor.
     */
    function vraagToestemming(vraag) {
      const Fout = FE.google.Fout;
      if (bibliotheek !== 'klaar') return Promise.reject(new Fout('bibliotheek', 'Google is nog niet geladen.'));
      if (open) open(new Fout('afgebroken', 'Je hebt een nieuw Google-venster geopend.'));
      return new Promise(function (ok, fout) {
        const stop = function (e, uitkomst) {
          if (open !== stop) return; // een oud venster antwoordt nog na
          open = null;
          o.opWijziging();
          if (e) fout(e); else ok(uitkomst);
        };
        open = stop;
        try {
          const client = o.google().accounts.oauth2.initTokenClient({
            client_id: o.clientId,
            scope: SCOPE,
            include_granted_scopes: false,
            prompt: vraag && vraag.kies ? 'select_account' : '',
            login_hint: vraag && !vraag.kies && vraag.hint ? vraag.hint : undefined,
            callback: function (a) {
              if (!a || a.error || !a.access_token) {
                stop(new Fout('geweigerd', a && a.error === 'access_denied'
                  ? 'Je hebt geen toestemming gegeven. Er is niets verstuurd.'
                  : 'Google gaf geen toestemming. Er is niets verstuurd.', { reden: a && a.error }));
                return;
              }
              if (!o.google().accounts.oauth2.hasGrantedAllScopes(a, SCOPE)) {
                stop(new Fout('geweigerd', 'Zet in het Google-venster het vinkje aan bij Google Drive. Anders kan de app je bestand niet openen.'));
                return;
              }
              token = a.access_token;
              verloopt = o.nu() + Number(a.expires_in || 0) * 1000;
              stop(null, true);
            },
            error_callback: function (e) {
              const type = e && e.type;
              stop(new Fout(type === 'popup_failed_to_open' ? 'venster' : 'geweigerd',
                type === 'popup_failed_to_open' ? 'Het Google-venster werd tegengehouden. Sta pop-ups toe voor deze website en tik nog eens.'
                  : type === 'popup_closed' ? 'Het Google-venster is gesloten voordat het klaar was. Er is niets verstuurd.'
                    : 'Het Google-venster gaf een fout. Er is niets verstuurd.', { reden: type }));
            }
          });
          client.requestAccessToken();
          o.opWijziging();
        } catch (e) {
          stop(new Fout('bibliotheek', 'Het Google-venster kon niet openen.'));
        }
      });
    }

    function geldig() { return !!token && o.nu() < verloopt - MARGE_MS; }

    return {
      belemmering, laadBibliotheek, vraagToestemming, geldig,
      token: function () { return geldig() ? token : null; },
      wis: function () { token = null; verloopt = 0; o.opWijziging(); },
      get bibliotheek() { return bibliotheek; },
      get wacht() { return !!open; },
      annuleer: function () { if (open) open(new FE.google.Fout('afgebroken', 'Verbinden is gestopt.')); }
    };
  }

  FE.google.maakToegang = maakToegang;
  FE.google.controleerClientId = controleerClientId;
  FE.google.SCOPE = SCOPE;
})(FE);
