/*
  TESTBRON – geen echte Google.

  Een nagebouwd stukje Drive en Sheets in het geheugen, alleen voor tests. De app laadt dit bestand nooit.
  Het beantwoordt dezelfde webaanvragen als Google, dus de echte API-code van de app wordt getest.
  Onbekende of onvolledige opdrachten weigert de testbron, net als Google, met foutcode 400.
*/
(function (wereld) {
  'use strict';

  const SHEET = 'application/vnd.google-apps.spreadsheet';

  function maakTestGoogle(opties) {
    const o = Object.assign({ nu: Date.now, paginagrootte: 100 }, opties);
    const tokens = new Map();      // token → { permissionId, email, verlopen }
    const bestanden = new Map();
    const storingen = [];
    const logboek = [];
    let teller = 0;

    // ---------- Hulp ----------

    function fout(status, reden, tekst) {
      const e = new Error(tekst || reden);
      e.status = status;
      e.lichaam = { error: { code: status, message: tekst || reden, status: reden, errors: [{ reason: reden }] } };
      return e;
    }
    function eis(voorwaarde, tekst) { if (!voorwaarde) throw fout(400, 'INVALID_ARGUMENT', tekst); }
    function alleen(obj, namen, plek) {
      Object.keys(obj).forEach(function (k) { eis(namen.indexOf(k) !== -1, 'Unknown name "' + k + '" at ' + plek); });
    }

    function nieuwBestand(eigenaar, gegevens) {
      const id = 'testbestand_' + String(++teller).padStart(4, '0');
      const tijd = new Date(o.nu()).toISOString();
      const b = Object.assign({
        id, name: 'Naamloos', mimeType: SHEET, trashed: false, eigenaar: eigenaar.permissionId, shared: false,
        createdTime: tijd, modifiedTime: tijd, webViewLink: 'https://docs.google.com/spreadsheets/d/' + id + '/edit',
        appProperties: {}, bladen: [{ sheetId: 0, title: 'Blad1', rijen: 1000, kolommen: 26, cellen: [], beschermd: [], vast: 0 }]
      }, gegevens);
      bestanden.set(id, b);
      return b;
    }
    function metadata(b, wie) {
      return { id: b.id, name: b.name, mimeType: b.mimeType, trashed: b.trashed, ownedByMe: b.eigenaar === wie.permissionId,
        shared: b.shared, createdTime: b.createdTime, modifiedTime: b.modifiedTime, webViewLink: b.webViewLink, appProperties: b.appProperties };
    }
    function vind(id, wie) {
      const b = bestanden.get(id);
      if (!b || (b.eigenaar !== wie.permissionId && !b.shared)) throw fout(404, 'notFound', 'Requested entity was not found.');
      return b;
    }

    // ---------- Sheets ----------

    function kolomIndex(l) { return l.split('').reduce(function (n, c) { return n * 26 + c.charCodeAt(0) - 64; }, 0) - 1; }

    function leesBereik(b, tekst) {
      const m = /^(?:'((?:[^']|'')+)'|([^'!]+))!([A-Z]+)(\d+)(?::([A-Z]+)(\d+)?)?$/.exec(tekst);
      eis(m, 'Unable to parse range: ' + tekst);
      const naam = m[1] ? m[1].replace(/''/g, "'") : m[2];
      const blad = b.bladen.find(function (s) { return s.title === naam; });
      eis(blad, 'Unable to parse range: ' + tekst);
      const r1 = +m[4] - 1;
      const k1 = kolomIndex(m[3]);
      const k2 = m[5] ? kolomIndex(m[5]) : k1;
      const r2 = m[6] ? +m[6] - 1 : m[5] ? blad.rijen - 1 : r1;
      eis(r1 < blad.rijen && k1 < blad.kolommen, 'Range (' + tekst + ') exceeds grid limits.');
      const uit = [];
      for (let r = r1; r <= Math.min(r2, blad.cellen.length - 1); r++) {
        const rij = [];
        for (let k = k1; k <= k2; k++) {
          const c = (blad.cellen[r] || [])[k];
          rij.push(c ? ('formule' in c ? '#FORMULE' : c.waarde) : '');
        }
        while (rij.length && rij[rij.length - 1] === '') rij.pop();
        uit.push(rij);
      }
      while (uit.length && !uit[uit.length - 1].length) uit.pop();
      return uit.length ? { values: uit } : {};
    }

    function cel(d, plek) {
      alleen(d, ['userEnteredValue', 'userEnteredFormat'], plek);
      if (!d.userEnteredValue) return null;
      const w = d.userEnteredValue;
      alleen(w, ['stringValue', 'numberValue', 'boolValue', 'formulaValue'], plek);
      eis(Object.keys(w).length === 1, 'Exactly one value expected');
      if ('stringValue' in w) {
        eis(typeof w.stringValue === 'string', 'stringValue must be a string');
        eis(w.stringValue.length <= 50000, 'Your input contains more than the maximum of 50000 characters in a single cell.');
        return { waarde: w.stringValue };
      }
      if ('numberValue' in w) { eis(typeof w.numberValue === 'number', 'numberValue must be a number'); return { waarde: w.numberValue, opmaak: d.userEnteredFormat }; }
      if ('formulaValue' in w) return { formule: w.formulaValue };
      return { waarde: w.boolValue };
    }

    function voerOpdrachtUit(b, opdracht) {
      const namen = Object.keys(opdracht);
      eis(namen.length === 1, 'Exactly one request kind expected');
      const a = opdracht[namen[0]];
      const blad = function (id) {
        const s = b.bladen.find(function (x) { return x.sheetId === id; });
        eis(s, 'No grid with id: ' + id);
        return s;
      };
      const doe = {
        updateSheetProperties: function () {
          alleen(a, ['properties', 'fields'], 'updateSheetProperties');
          eis(a.fields, 'At least one field must be listed');
          const s = blad(a.properties.sheetId);
          if (a.properties.title) s.title = a.properties.title;
          if (a.properties.gridProperties) s.vast = a.properties.gridProperties.frozenRowCount || 0;
        },
        addSheet: function () {
          const p = a.properties;
          alleen(p, ['sheetId', 'title', 'index', 'gridProperties'], 'addSheet');
          eis(!b.bladen.some(function (s) { return s.title === p.title; }), 'A sheet with the name "' + p.title + '" already exists.');
          eis(!b.bladen.some(function (s) { return s.sheetId === p.sheetId; }), 'Sheet id already exists');
          b.bladen.splice(p.index, 0, { sheetId: p.sheetId, title: p.title, rijen: p.gridProperties.rowCount,
            kolommen: p.gridProperties.columnCount, cellen: [], beschermd: [], vast: p.gridProperties.frozenRowCount });
        },
        updateCells: function () {
          alleen(a, ['start', 'rows', 'fields'], 'updateCells');
          eis(a.fields, 'At least one field must be listed');
          const s = blad(a.start.sheetId);
          a.rows.forEach(function (r, i) {
            const ri = a.start.rowIndex + i;
            eis(ri < s.rijen, 'Attempting to write row beyond the grid');
            s.cellen[ri] = s.cellen[ri] || [];
            r.values.forEach(function (d, k) {
              eis(a.start.columnIndex + k < s.kolommen, 'Attempting to write column beyond the grid');
              s.cellen[ri][a.start.columnIndex + k] = cel(d, 'updateCells');
            });
          });
        },
        appendCells: function () {
          alleen(a, ['sheetId', 'rows', 'fields'], 'appendCells');
          eis(a.fields, 'At least one field must be listed');
          const s = blad(a.sheetId);
          let eind = s.cellen.length;
          while (eind && !(s.cellen[eind - 1] || []).some(Boolean)) eind--;
          s.cellen.length = eind;
          a.rows.forEach(function (r) {
            eis(r.values.length <= s.kolommen, 'Too many columns');
            s.cellen.push(r.values.map(function (d) { return cel(d, 'appendCells'); }));
          });
          s.rijen = Math.max(s.rijen, s.cellen.length);
        },
        updateDimensionProperties: function () {
          alleen(a, ['range', 'properties', 'fields'], 'updateDimensionProperties');
          const s = blad(a.range.sheetId);
          eis(a.fields === 'pixelSize' && a.range.dimension === 'COLUMNS' && a.range.endIndex <= s.kolommen, 'Invalid dimension range');
        },
        addProtectedRange: function () {
          const p = a.protectedRange;
          alleen(p, ['range', 'warningOnly', 'description'], 'addProtectedRange');
          blad(p.range.sheetId).beschermd.push(p);
        }
      }[namen[0]];
      eis(doe, 'Unknown name "' + namen[0] + '"');
      doe();
    }

    // ---------- Aanvragen ----------

    function behandel(methode, url, koppen, lichaam) {
      const u = new URL(url);
      const auth = koppen.Authorization || koppen.authorization || '';
      const wie = tokens.get(auth.replace(/^Bearer /, ''));
      if (!wie || wie.verlopen) throw fout(401, 'UNAUTHENTICATED', 'Request had invalid authentication credentials.');
      const p = u.searchParams;

      if (u.hostname === 'www.googleapis.com') {
        if (u.pathname === '/drive/v3/about') {
          eis(p.get('fields'), 'The "fields" parameter is required for this method.');
          return { user: wie.permissionId ? { permissionId: wie.permissionId, emailAddress: wie.email } : {} };
        }
        if (u.pathname === '/drive/v3/files' && methode === 'GET') {
          const q = p.get('q');
          eis(/trashed=false/.test(q) && /'me' in owners/.test(q) && q.indexOf("mimeType='" + SHEET + "'") !== -1, 'q');
          const m = /appProperties has \{ key='([^']+)' and value='([^']+)' \}/.exec(q);
          eis(m, 'Invalid Value: q');
          const alle = Array.from(bestanden.values()).filter(function (b) {
            return !b.trashed && b.eigenaar === wie.permissionId && b.appProperties[m[1]] === m[2] && !b.onvindbaar;
          }).sort(function (a, b) { return a.modifiedTime < b.modifiedTime ? 1 : -1; });
          const begin = +(p.get('pageToken') || 0);
          const eind = begin + o.paginagrootte;
          return { files: alle.slice(begin, eind).map(function (b) { return metadata(b, wie); }), incompleteSearch: false,
            nextPageToken: eind < alle.length ? String(eind) : undefined };
        }
        if (u.pathname === '/drive/v3/files' && methode === 'POST') {
          alleen(lichaam, ['name', 'mimeType', 'appProperties'], 'file');
          return metadata(nieuwBestand(wie, lichaam), wie);
        }
        const id = /^\/drive\/v3\/files\/([^/]+)$/.exec(u.pathname);
        if (id && methode === 'GET') return metadata(vind(decodeURIComponent(id[1]), wie), wie);
      }

      if (u.hostname === 'sheets.googleapis.com') {
        const m = /^\/v4\/spreadsheets\/([^/:]+)(\/values:batchGet|:batchUpdate)?$/.exec(u.pathname);
        if (m) {
          const b = vind(decodeURIComponent(m[1]), wie);
          if (m[2] === '/values:batchGet' && methode === 'GET') {
            eis(p.get('valueRenderOption') === 'UNFORMATTED_VALUE', 'valueRenderOption');
            return { valueRanges: p.getAll('ranges').map(function (r) { return leesBereik(b, r); }) };
          }
          if (m[2] === ':batchUpdate' && methode === 'POST') {
            alleen(lichaam, ['requests'], 'batchUpdate');
            const reserve = JSON.stringify(b.bladen);
            try {
              lichaam.requests.forEach(function (r) { voerOpdrachtUit(b, r); });
            } catch (e) { b.bladen = JSON.parse(reserve); throw e; } // alles of niets
            b.modifiedTime = new Date(o.nu()).toISOString();
            return { spreadsheetId: b.id };
          }
          if (!m[2] && methode === 'GET') {
            return { spreadsheetId: b.id, sheets: b.bladen.map(function (s) { return { properties: { sheetId: s.sheetId, title: s.title } }; }) };
          }
        }
      }
      throw fout(404, 'notFound', 'Onbekend adres in de testbron: ' + methode + ' ' + u.pathname);
    }

    /** Verwerkt één aanvraag. Geeft { status, koppen, lichaam } of gooit 'netwerk' als de lijn wegvalt. */
    function verwerk(methode, url, koppen, tekst) {
      const u = new URL(url);
      const soort = methode + ' ' + u.hostname.split('.')[0] + (/:(\w+)$/.exec(u.pathname) || [':' + u.pathname.split('/')[3]])[0];
      logboek.push({ soort, methode, url, lichaam: tekst || null, tijd: o.nu() });
      const i = storingen.findIndex(function (s) { return !s.als || s.als.test(soort); });
      const storing = i === -1 ? null : storingen[i];
      if (storing && storing.keer !== Infinity && --storing.keer <= 0) storingen.splice(i, 1);
      if (storing && storing.moment !== 'na') return storingAntwoord(storing);
      let uit;
      try {
        uit = { status: 200, koppen: {}, lichaam: behandel(methode, url, koppen, tekst ? JSON.parse(tekst) : null) };
      } catch (e) {
        if (!e.status) throw e;
        uit = { status: e.status, koppen: {}, lichaam: e.lichaam };
      }
      return storing ? storingAntwoord(storing) : uit;
    }
    function storingAntwoord(s) {
      if (s.netwerk) throw new TypeError('Failed to fetch');
      return { status: s.status, koppen: s.retryAfter ? { 'Retry-After': String(s.retryAfter) } : {},
        lichaam: fout(s.status, s.reden || 'backendError').lichaam };
    }

    return {
      bestanden, logboek, storingen, verwerk, nieuwBestand,
      /** Geeft een testtoken voor een testaccount. */
      token: function (account) {
        const t = 'TESTTOKEN-' + account.permissionId + '-' + (++teller) + '-geheim';
        tokens.set(t, Object.assign({}, account));
        return t;
      },
      laatVerlopen: function (t) { tokens.get(t).verlopen = true; },
      /** { als: /POST sheets/, moment: 'voor'|'na', status, reden, retryAfter, netwerk, keer } */
      stoor: function (s) { storingen.push(Object.assign({ keer: 1, moment: 'voor' }, s)); },
      blad: function (id, naam) { return bestanden.get(id).bladen.find(function (s) { return s.title === naam; }); },
      fetch: async function (url, opt) {
        const r = opt || {};
        await new Promise(function (ok) { setTimeout(ok, 0); });
        const a = verwerk(r.method || 'GET', url, r.headers || {}, r.body);
        return new Response(JSON.stringify(a.lichaam), { status: a.status, headers: a.koppen });
      }
    };
  }

  wereld.maakTestGoogle = maakTestGoogle;
  if (typeof module !== 'undefined') module.exports = maakTestGoogle;
})(typeof window !== 'undefined' ? window : globalThis);
