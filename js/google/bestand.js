/* Het spreadsheetbestand: herkennen, controleren en één keer inrichten. */
(function (FE) {
  'use strict';

  const { schema, ids } = FE.kern;

  function fout(soort, bericht, extra) { return new FE.google.Fout(soort, bericht, extra); }

  /** Is dit echt ons eigen bestand? Gooit een fout met uitleg als dat niet zo is. */
  function controleerBestand(b) {
    if (b.trashed) {
      throw fout('bestand', 'Je spreadsheet ligt in de prullenbak van Google Drive. Zet het bestand daar terug en probeer opnieuw.');
    }
    const p = b.appProperties || {};
    if (b.mimeType !== FE.google.SHEET_TYPE || p[schema.KENMERK.sleutel] !== schema.KENMERK.waarde) {
      throw fout('bestand', 'Dit bestand is niet herkenbaar als Fridge Economics. De app laat het ongemoeid.');
    }
    if (b.ownedByMe !== true) throw fout('bestand', 'Dit bestand is niet van dit Google-account. De app laat het ongemoeid.');
    return b;
  }

  function leesBeheer(rijen) {
    const w = {};
    schema.BEHEER_SLEUTELS.forEach(function (naam, i) {
      const rij = rijen[i + 1] || [];
      if (rij[0] !== naam) throw fout('structuur', 'Het tabblad Beheer is gewijzigd.');
      w[naam] = rij[1];
    });
    if (w.App !== 'Fridge Economics' || w.Kenmerk !== schema.KENMERK.sleutel + '/' + schema.KENMERK.waarde || !w['Administratie-ID']) {
      throw fout('structuur', 'Het tabblad Beheer is gewijzigd.');
    }
    const versie = w.Schemaversie;
    if (versie !== schema.VERSIE) {
      throw fout('schema', typeof versie === 'number' && versie > schema.VERSIE
        ? 'Deze spreadsheet is gemaakt met een nieuwere versie van de app. Vernieuw de app op dit apparaat.'
        : 'De app kent de indeling van deze spreadsheet niet. Er wordt niets geschreven.');
    }
    return { administratieId: String(w['Administratie-ID']), markering: String(w.Wijzigingsmarkering || '') };
  }

  function controleerKop(t, rij) {
    if (!rij || !t.kolommen.every(function (k, i) { return rij[i] === k; })) {
      throw fout('structuur', 'De kopregel van het tabblad ' + t.naam + ' is gewijzigd.');
    }
  }

  /**
   * Kijkt wat er in een gevonden bestand zit, zonder iets te veranderen.
   * status: 'klaar' | 'leeg' (aanmaken is halverwege gestopt)
   */
  async function onderzoek(api, bestandId) {
    const tabs = await api.leesTabs(bestandId);
    const ids_ = {};
    tabs.forEach(function (t) { ids_[t.title] = t.sheetId; });

    if (!(schema.BEHEER.naam in ids_)) {
      if (tabs.length === 1) {
        const naam = "'" + tabs[0].title.replace(/'/g, "''") + "'";
        const [inhoud] = await api.leesBereiken(bestandId, [naam + '!A1:Z100']);
        if (!inhoud.length) return { status: 'leeg', eersteTab: tabs[0].sheetId };
      }
      throw fout('structuur', 'Het tabblad Beheer ontbreekt in deze spreadsheet.');
    }
    const mist = schema.TABS.filter(function (t) { return !(t.naam in ids_); }).map(function (t) { return t.naam; });
    if (mist.length) throw fout('structuur', 'In de spreadsheet ontbreekt: ' + mist.join(', ') + '.');

    const [beheer] = await api.leesBereiken(bestandId, [schema.BEHEER.naam + '!A1:B7']);
    return { status: 'klaar', tabIds: ids_, beheer: leesBeheer(beheer) };
  }

  function cel(w, extra) {
    if (w === '' || w == null) return Object.assign({}, extra);
    return Object.assign({ userEnteredValue: typeof w === 'number' ? { numberValue: w } : { stringValue: String(w) } }, extra);
  }
  const kleur = function (hex) {
    const n = parseInt(hex, 16);
    return { rgbColor: { red: (n >> 16) / 255, green: ((n >> 8) & 255) / 255, blue: (n & 255) / 255 } };
  };

  /**
   * Zet alle zeven tabbladen klaar in één aanvraag. Die slaagt helemaal of helemaal niet,
   * dus een half ingericht bestand kan niet ontstaan.
   */
  async function richtIn(api, bestandId, eersteTab, nu) {
    const administratieId = 'adm-' + ids.uuid();
    const markering = 'm-' + ids.uuid();
    const opdrachten = [];
    const kop = function (tekst, technisch) {
      return cel(tekst, { userEnteredFormat: {
        backgroundColorStyle: kleur(technisch ? 'E3E8E1' : 'A9BEA3'),
        textFormat: { bold: !technisch, foregroundColorStyle: kleur(technisch ? '5B6B60' : '1D2E25') }
      } });
    };
    const breedte = function (sheetId, van, tot, px) {
      opdrachten.push({ updateDimensionProperties: {
        range: { sheetId, dimension: 'COLUMNS', startIndex: van, endIndex: tot }, properties: { pixelSize: px }, fields: 'pixelSize'
      } });
    };
    const bescherm = function (sheetId) {
      opdrachten.push({ addProtectedRange: { protectedRange: {
        range: { sheetId }, warningOnly: true, description: 'De app schrijft hier. Pas gegevens aan in Fridge Economics.'
      } } });
    };

    opdrachten.push({ updateSheetProperties: {
      properties: { sheetId: eersteTab, title: schema.BEHEER.naam, gridProperties: { frozenRowCount: 1 } },
      fields: 'title,gridProperties.frozenRowCount'
    } });
    opdrachten.push({ updateCells: {
      start: { sheetId: eersteTab, rowIndex: 0, columnIndex: 0 },
      rows: schema.beheerRijen(administratieId, markering, nu.toISOString()).map(function (r, i) {
        return { values: r.map(function (w) { return i === 0 ? kop(w, false) : cel(w); }) };
      }),
      fields: 'userEnteredValue,userEnteredFormat'
    } });
    breedte(eersteTab, 0, 1, 190);
    breedte(eersteTab, 1, 2, 330);
    breedte(eersteTab, 2, 3, 620);
    bescherm(eersteTab);

    schema.TABS.forEach(function (t, i) {
      opdrachten.push({ addSheet: { properties: {
        sheetId: t.sheetId, title: t.naam, index: i + 1,
        gridProperties: { rowCount: 200, columnCount: t.kolommen.length, frozenRowCount: 1 }
      } } });
      opdrachten.push({ updateCells: {
        start: { sheetId: t.sheetId, rowIndex: 0, columnIndex: 0 },
        rows: [{ values: t.kolommen.map(function (k, n) { return kop(k, n >= t.begintechnisch); }) }],
        fields: 'userEnteredValue,userEnteredFormat'
      } });
      t.leesbaar.forEach(function (k, n) { breedte(t.sheetId, n, n + 1, k[1]); });
      breedte(t.sheetId, t.begintechnisch, t.kolommen.length, 110);
      bescherm(t.sheetId);
    });
    await api.werkBij(bestandId, opdrachten);
  }

  /** Zet één waarde om naar een cel. Tekst is altijd letterlijke tekst, ook als die met = begint. */
  function naarCel(w) {
    if (w && typeof w === 'object') {
      return { userEnteredValue: { numberValue: w.cent / 100 },
        userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '"€" #,##0.00' } } };
    }
    return cel(w);
  }

  FE.google.bestand = { controleerBestand, leesBeheer, controleerKop, onderzoek, richtIn, naarCel };
})(FE);
