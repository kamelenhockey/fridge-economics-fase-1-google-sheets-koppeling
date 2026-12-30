/*
  Praat met Google Drive en Google Sheets via gewone webaanvragen.
  Het token komt per aanvraag uit het geheugen en gaat alleen in de Authorization-header.
*/
(function (FE) {
  'use strict';

  const { schema } = FE.kern;
  const DRIVE = 'https://www.googleapis.com/drive/v3/';
  const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets/';
  const SHEET_TYPE = 'application/vnd.google-apps.spreadsheet';
  const BESTAND_VELDEN = 'id,name,mimeType,trashed,ownedByMe,shared,modifiedTime,createdTime,webViewLink,appProperties';

  /*
    soort: offline | netwerk | timeout | toegang | rechten | api-uit | limiet | niet-gevonden | server |
           ongeldig | opslag-vol | structuur | schema | account | bestand
    tijdelijk: opnieuw proberen heeft zin
    onzeker: het is niet bekend of Google de aanvraag heeft uitgevoerd
  */
  class GoogleFout extends Error {
    constructor(soort, bericht, extra) {
      super(bericht);
      this.name = 'GoogleFout';
      this.soort = soort;
      Object.assign(this, { tijdelijk: false, onzeker: false, wachtMs: null, reden: null }, extra);
    }
  }

  const LIMIETREDENEN = /rateLimitExceeded|userRateLimitExceeded|quotaExceeded|dailyLimitExceeded|RATE_LIMIT|RESOURCE_EXHAUSTED/i;

  function wachttijd(kop, nu) {
    if (!kop) return null;
    if (/^\d+$/.test(kop.trim())) return parseInt(kop, 10) * 1000;
    const t = Date.parse(kop);
    return Number.isNaN(t) ? null : Math.max(0, t - nu);
  }

  /** Vertaalt een foutantwoord van Google naar één duidelijke soort. */
  function vertaalFout(status, lichaam, retryAfter, nu) {
    const e = (lichaam && lichaam.error) || {};
    const redenen = [e.status].concat((e.errors || []).map(function (x) { return x.reason; }),
      (e.details || []).map(function (x) { return x.reason; })).filter(Boolean).join(' ');
    const extra = { reden: redenen || String(status), wachtMs: wachttijd(retryAfter, nu) };
    const tijdelijk = Object.assign({ tijdelijk: true }, extra);

    if (status === 401) return new GoogleFout('toegang', 'De toegang tot Google is verlopen.', extra);
    if (status === 429 || (status === 403 && LIMIETREDENEN.test(redenen))) {
      return new GoogleFout('limiet', 'Google vraagt om even te wachten.', tijdelijk);
    }
    if (status === 403 && /storageQuotaExceeded/i.test(redenen)) {
      return new GoogleFout('opslag-vol', 'Je Google-opslag is vol. Maak ruimte vrij in Google Drive.', extra);
    }
    if (status === 403 && /accessNotConfigured|SERVICE_DISABLED/i.test(redenen)) {
      return new GoogleFout('api-uit', 'De Google Sheets API of Google Drive API staat nog niet aan in je Google Cloud-project.', extra);
    }
    if (status === 403) return new GoogleFout('rechten', 'Google geeft de app geen toegang tot dit bestand.', extra);
    if (status === 404) return new GoogleFout('niet-gevonden', 'Google kan de spreadsheet niet vinden met dit account.', extra);
    if (status === 408 || status >= 500) {
      return new GoogleFout('server', 'Google reageert op dit moment niet goed.', Object.assign({ onzeker: true }, tijdelijk));
    }
    return new GoogleFout('ongeldig', 'Google kon deze aanvraag niet verwerken.', extra);
  }

  /** opties: { fetch, token(): tekst of null, opVerlopen(), online(), timeoutMs, nu() } */
  function maakApi(opties) {
    const o = Object.assign({ timeoutMs: 20000, nu: Date.now, online: function () { return true; }, opVerlopen: function () {} }, opties);

    async function verzoek(methode, url, lichaam) {
      // Het token gaat uitsluitend naar deze twee adressen.
      if (url.indexOf(DRIVE) !== 0 && url.indexOf(SHEETS) !== 0) throw new Error('Onverwacht adres.');
      const token = o.token();
      if (!token) throw new GoogleFout('toegang', 'Verbind opnieuw met Google.');
      if (!o.online()) throw new GoogleFout('offline', 'Er is geen internetverbinding.', { tijdelijk: true });

      const stop = new AbortController();
      const wekker = setTimeout(function () { stop.abort(); }, o.timeoutMs);
      const koppen = { Authorization: 'Bearer ' + token };
      if (lichaam) koppen['Content-Type'] = 'application/json';
      try {
        const antwoord = await o.fetch(url, {
          method: methode, headers: koppen, body: lichaam ? JSON.stringify(lichaam) : undefined, signal: stop.signal,
          cache: 'no-store', credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin', redirect: 'error'
        });
        let inhoud = null;
        const tekst = await antwoord.text();
        try { inhoud = tekst ? JSON.parse(tekst) : null; } catch (e) { /* hieronder afgehandeld */ }
        if (!antwoord.ok) {
          if (antwoord.status === 401) o.opVerlopen();
          throw vertaalFout(antwoord.status, inhoud, antwoord.headers.get('Retry-After'), o.nu());
        }
        if (!inhoud) throw new GoogleFout('server', 'Google gaf een onleesbaar antwoord.', { tijdelijk: true, onzeker: true });
        return inhoud;
      } catch (e) {
        if (e instanceof GoogleFout) throw e;
        if (stop.signal.aborted) {
          throw new GoogleFout('timeout', 'Google antwoordde niet op tijd.', { tijdelijk: true, onzeker: true });
        }
        throw new GoogleFout('netwerk', 'De verbinding met Google viel weg.', { tijdelijk: true, onzeker: true });
      } finally {
        clearTimeout(wekker);
      }
    }

    function q(params) {
      const p = new URLSearchParams();
      Object.keys(params).forEach(function (k) {
        [].concat(params[k]).forEach(function (w) { if (w != null) p.append(k, w); });
      });
      return '?' + p.toString();
    }
    const sheetUrl = function (id) { return SHEETS + encodeURIComponent(id); };

    return {
      async wieBenIk() {
        const a = await verzoek('GET', DRIVE + 'about' + q({ fields: 'user(permissionId,emailAddress)' }));
        const u = a.user || {};
        if (!u.permissionId || !u.emailAddress) {
          throw new GoogleFout('account', 'Google liet niet weten welk account dit is. Er is niets verstuurd.');
        }
        return { accountId: String(u.permissionId), email: u.emailAddress };
      },

      /** Zoekt alleen eigen, niet-verwijderde bestanden met de markering van deze app. Leest alle pagina's. */
      async zoekBestanden() {
        const vraag = "mimeType='" + SHEET_TYPE + "' and 'me' in owners and trashed=false and appProperties has { key='" +
          schema.KENMERK.sleutel + "' and value='" + schema.KENMERK.waarde + "' }";
        const uit = [];
        let pagina = null;
        for (let i = 0; i < 50; i++) {
          const a = await verzoek('GET', DRIVE + 'files' + q({
            q: vraag, spaces: 'drive', corpora: 'user', pageSize: 100, pageToken: pagina,
            orderBy: 'modifiedTime desc', fields: 'nextPageToken,incompleteSearch,files(' + BESTAND_VELDEN + ')'
          }));
          if (!Array.isArray(a.files) || a.incompleteSearch) {
            throw new GoogleFout('server', 'Google heeft niet alles kunnen doorzoeken. Probeer het opnieuw.', { tijdelijk: true });
          }
          uit.push.apply(uit, a.files);
          pagina = a.nextPageToken;
          if (!pagina) return uit;
        }
        throw new GoogleFout('server', 'De zoekopdracht was te lang.', { tijdelijk: true });
      },

      leesBestand(id) {
        return verzoek('GET', DRIVE + 'files/' + encodeURIComponent(id) + q({ fields: BESTAND_VELDEN }));
      },
      maakBestand(naam, aanmaakId) {
        const eigenschappen = { aanmaakId: aanmaakId };
        eigenschappen[schema.KENMERK.sleutel] = schema.KENMERK.waarde;
        return verzoek('POST', DRIVE + 'files' + q({ fields: BESTAND_VELDEN }),
          { name: naam, mimeType: SHEET_TYPE, appProperties: eigenschappen });
      },
      leesTabs(id) {
        return verzoek('GET', sheetUrl(id) + q({ fields: 'spreadsheetId,sheets(properties(sheetId,title))' }))
          .then(function (a) { return (a.sheets || []).map(function (s) { return s.properties; }); });
      },
      /** Leest meerdere bereiken in één aanvraag. Formules komen als waarde terug, tekst letterlijk. */
      leesBereiken(id, bereiken) {
        return verzoek('GET', sheetUrl(id) + '/values:batchGet' + q({
          ranges: bereiken, majorDimension: 'ROWS', valueRenderOption: 'UNFORMATTED_VALUE', fields: 'valueRanges(values)'
        })).then(function (a) {
          const lijst = a.valueRanges || [];
          if (lijst.length !== bereiken.length) throw new GoogleFout('server', 'Google gaf een onvolledig antwoord.', { tijdelijk: true });
          return lijst.map(function (v) { return v.values || []; });
        });
      },
      /** Alle opdrachten slagen samen, of geen enkele. */
      werkBij(id, opdrachten) {
        return verzoek('POST', sheetUrl(id) + ':batchUpdate' + q({ fields: 'spreadsheetId' }), { requests: opdrachten });
      }
    };
  }

  FE.google.Fout = GoogleFout;
  FE.google.vertaalFout = vertaalFout;
  FE.google.maakApi = maakApi;
  FE.google.SHEET_TYPE = SHEET_TYPE;
})(FE);
