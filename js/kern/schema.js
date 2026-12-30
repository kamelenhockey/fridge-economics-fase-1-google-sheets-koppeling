/*
  Schema van de gedeelde spreadsheet.

  Elk inhoudelijk tabblad is een logboek: één rij = één bevestigde wijziging.
  Links staan kolommen om te lezen, rechts de technische kolommen.
  De app leest alleen de technische kolommen terug. De linkerkolommen zijn een leesbare kopie.

  Een volgende fase voegt een gegevenssoort toe met FE.kern.schema.registreerType(...).
  De tabbladen en kolommen hoeven daarvoor niet te veranderen.
*/
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, ids } = FE.kern;

  const VERSIE = 1;
  const BESTANDSNAAM = 'Fridge Economics – Mijn keuken';
  const KENMERK = { sleutel: 'fridgeEconomics', waarde: 'personal' };
  const MAX_CEL = 40000;            // Google staat 50.000 tekens per cel toe
  const VERWIJDERD = '_verwijderd'; // verwijderen is ook gewoon een veld met een versie
  const ACTIES = ['zet', 'verwijder', 'herstel', 'oplossing'];

  const TECHNISCH = [
    'Transactie-ID', 'Deel', 'Delen', 'Bewerking-ID', 'Stuk', 'Stukken', 'Recordtype', 'Record-ID',
    'Bedrijfs-ID', 'Actie', 'Basisversie', 'Versie', 'Apparaat-ID', 'Schemaversie', 'Tijdstip (UTC)',
    'Inhoud', 'Controle'
  ];

  // naam, sheetId en de leesbare kolommen met hun breedte in pixels
  const TABS = [
    { naam: 'Voorraad', sheetId: 101, uitleg: 'Partijen, aantallen, locatie, reserveringen en verbruik.', leesbaar: [
      ['Datum', 95], ['Product', 200], ['Hoeveelheid', 95], ['Eenheid', 75], ['Locatie', 110],
      ['Gereserveerd', 100], ['Uiterste gebruiksdag', 140], ['Toelichting', 220]] },
    { naam: 'Weekmenu', sheetId: 102, uitleg: 'Eetmomenten, recepten, porties en planning.', leesbaar: [
      ['Week', 95], ['Datum', 95], ['Eetmoment', 110], ['Recept', 220], ['Receptversie', 110],
      ['Porties', 75], ['Vastgezet', 80], ['Toelichting', 220]] },
    { naam: 'Boodschappen', sheetId: 103, uitleg: 'Boodschappenregels, vinkjes en bevestigde aankopen.', leesbaar: [
      ['Week', 95], ['Product', 220], ['Hoeveelheid', 95], ['Eenheid', 75], ['Afgevinkt', 80], ['Winkel', 120],
      ['Bedrag', 90], ['Keten', 110], ['Artikelnummer', 120], ['Variant', 120], ['Verpakkingsinhoud', 130],
      ['Productlink', 180]] },
    { naam: 'Recepten', sheetId: 104, uitleg: 'Eigen recepten, wijzigingen, favorieten en beoordelingen.', leesbaar: [
      ['Recept', 240], ['Receptversie', 110], ['Soort', 110], ['Porties', 75], ['Favoriet', 80],
      ['Beoordeling', 95], ['Toelichting', 240]] },
    { naam: 'Voorkeuren', sheetId: 105, uitleg: 'Weekbudget, prioriteiten, smaak, keukengerei en instellingen.', leesbaar: [
      ['Week', 95], ['Onderdeel', 180], ['Waarde', 200], ['Bedrag', 90], ['Toelichting', 220]] },
    { naam: 'Historie', sheetId: 106, uitleg: 'Bevestigde uitgaven, prijzen, bereidingen en herstelboekingen.', leesbaar: [
      ['Datum', 95], ['Soort', 120], ['Product', 200], ['Hoeveelheid', 95], ['Eenheid', 75], ['Winkel', 120],
      ['Bedrag', 90], ['Kortingsgrondslag', 140], ['Toelichting', 220]] }
  ];
  TABS.forEach(function (t) {
    t.leesbaar.push(['Wijziging', 110], ['Apparaat', 85]);
    t.kolommen = t.leesbaar.map(function (k) { return k[0]; }).concat(TECHNISCH);
    t.begintechnisch = t.leesbaar.length;
    t.laatsteKolom = kolomletter(t.kolommen.length - 1);
  });

  const BEHEER = { naam: 'Beheer', markeringRij: 6 };
  const BEHEER_SLEUTELS = ['App', 'Kenmerk', 'Administratie-ID', 'Schemaversie', 'Wijzigingsmarkering', 'Aangemaakt op (UTC)'];

  function beheerRijen(administratieId, markering, tijd) {
    const rijen = [
      ['Onderdeel', 'Waarde', 'Uitleg'],
      ['App', 'Fridge Economics', 'Hieraan herkent de app dit bestand.'],
      ['Kenmerk', KENMERK.sleutel + '/' + KENMERK.waarde, 'Niet wijzigen.'],
      ['Administratie-ID', administratieId, 'Blijft gelijk, ook als je het bestand hernoemt.'],
      ['Schemaversie', VERSIE, 'Indeling van de tabbladen.'],
      ['Wijzigingsmarkering', markering, 'Verandert bij elke wijziging, zodat je andere apparaat weet dat er iets nieuws is.'],
      ['Aangemaakt op (UTC)', tijd, ''],
      ['', '', ''],
      ['Let op', 'De app schrijft in dit bestand', 'Kijken mag altijd. Wijzig, sorteer of wis hier geen rijen: pas gegevens aan in de app.'],
      ['Eén rij', 'is één wijziging', 'De tabbladen zijn een logboek. De app berekent daaruit de actuele stand.'],
      ['Geheimen', 'staan hier niet', 'Er worden geen wachtwoorden of toegangscodes bewaard.']
    ];
    TABS.forEach(function (t) { rijen.push(['Tabblad', t.naam, t.uitleg]); });
    return rijen;
  }

  function kolomletter(index) {
    let s = '';
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s;
    return s;
  }

  function tab(naam) { return TABS.find(function (t) { return t.naam === naam; }); }

  // ---------- Gegevenssoorten ----------

  const TYPES = {};

  /**
   * type: {
   *   tab: naam van het tabblad,
   *   velden: { veldnaam: controlefunctie },
   *   verplicht: [veldnamen bij aanmaken],
   *   hoogste: [veldnamen waarbij twee waarden geen verschil zijn; de hoogste geldt],
   *   leesbaar: function (velden, standVan) → { kolomnaam: waarde },
   *   omschrijf: function (velden, standVan) → korte naam voor meldingen
   *   standVan(recordId) geeft de velden van een ander record, bijvoorbeeld voor de naam van een ingrediënt
   * }
   */
  function registreerType(naam, type) {
    if (!tab(type.tab)) throw new Error('Onbekend tabblad: ' + type.tab);
    TYPES[naam] = type;
  }

  function tekst(max, leegMag) {
    return function (w) {
      return (leegMag && w === null) || (typeof w === 'string' && w.trim() !== '' && w.length <= max);
    };
  }
  function janee(w) { return typeof w === 'boolean'; }
  function openbareLink(w) {
    // Geen zoekdeel, anker of inloggegevens: daar kan sessie-informatie in zitten.
    return w === null || (typeof w === 'string' && w.length <= 500 && /^https:\/\/[^\s?#@]+$/.test(w));
  }

  registreerType('weekbudget', {
    tab: 'Voorkeuren',
    velden: {
      week: datum.isMaandag,
      budgetCent: function (w) { return w === null || geld.isCent(w); }
    },
    verplicht: ['week', 'budgetCent'],
    leesbaar: function (v) {
      return { Week: v.week, Onderdeel: 'Weekbudget', Bedrag: v.budgetCent == null ? null : { cent: v.budgetCent } };
    },
    omschrijf: function () { return 'Weekbudget'; }
  });

  registreerType('boodschap', {
    tab: 'Boodschappen',
    velden: {
      week: datum.isMaandag,
      naam: tekst(120, false),
      hoeveelheid: hoeveelheid.isGeldig,
      afgevinkt: janee,
      winkel: tekst(80, true),
      // Voor fase 4. Blijft leeg zolang het onbekend is.
      keten: tekst(80, true),
      artikelnummer: tekst(80, true),
      variant: tekst(120, true),
      verpakkingsinhoud: hoeveelheid.isGeldig,
      productlink: openbareLink
    },
    verplicht: ['week', 'naam', 'afgevinkt'],
    leesbaar: function (v) {
      const h = v.hoeveelheid || {};
      return {
        Week: v.week, Product: v.naam, Hoeveelheid: h.aantal, Eenheid: h.eenheid,
        Afgevinkt: v.afgevinkt ? 'ja' : 'nee', Winkel: v.winkel, Keten: v.keten,
        Artikelnummer: v.artikelnummer, Variant: v.variant,
        Verpakkingsinhoud: hoeveelheid.alsTekst(v.verpakkingsinhoud), Productlink: v.productlink
      };
    },
    omschrijf: function (v) { return v.naam || 'Boodschap'; }
  });

  function weekbudgetId(maandag) { return 'weekbudget:' + maandag; }
  function nieuwId(type) { return type + ':' + ids.uuid(); }

  // ---------- Bewerkingen controleren ----------

  function isId(w) { return typeof w === 'string' && /^[\w:.-]{3,120}$/.test(w); }

  /**
   * Geeft null als de bewerking in orde is, anders een korte uitleg.
   * Onbekende soorten en velden zijn toegestaan: die komen van een nieuwere app en blijven bewaard.
   */
  function controleerBewerking(b) {
    if (!isId(b.operationId) || !isId(b.transactieId) || !isId(b.versie)) return 'kenmerk ontbreekt';
    if (!isId(b.recordId) || !/^[a-z][a-z0-9-]{1,40}$/i.test(b.recordType || '')) return 'record is onleesbaar';
    if (ACTIES.indexOf(b.actie) === -1) return 'onbekende actie';
    if (!Array.isArray(b.basis) || !b.basis.every(isId)) return 'basisversie is onleesbaar';
    if (typeof b.tijd !== 'string' || !/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(b.tijd)) return 'tijdstip is onleesbaar';
    if (!b.velden || typeof b.velden !== 'object' || Array.isArray(b.velden)) return 'inhoud ontbreekt';
    const namen = Object.keys(b.velden);
    if (!namen.length) return 'inhoud is leeg';
    if (VERWIJDERD in b.velden && !janee(b.velden[VERWIJDERD])) return 'verwijdermarkering is onleesbaar';
    const type = TYPES[b.recordType];
    if (!type) return null;
    for (const n of namen) {
      if (n !== VERWIJDERD && type.velden[n] && !type.velden[n](b.velden[n])) return 'waarde van "' + n + '" klopt niet';
    }
    if (b.actie === 'zet' && b.basis.length === 0) {
      const mist = type.verplicht.find(function (n) { return !(n in b.velden); });
      if (mist) return '"' + mist + '" ontbreekt';
    }
    return null;
  }

  // ---------- Bewerking ↔ rijen ----------

  /** Knipt lange inhoud in stukken, zonder een teken (zoals een emoji) doormidden te knippen. */
  function knip(tekst, max) {
    const uit = [];
    let i = 0;
    while (i < tekst.length) {
      let eind = Math.min(i + max, tekst.length);
      const c = tekst.charCodeAt(eind - 1);
      if (eind < tekst.length && c >= 0xd800 && c <= 0xdbff) eind--;
      uit.push(tekst.slice(i, eind));
      i = eind;
    }
    return uit;
  }

  function controleVan(technisch) { return ids.controlegetal(technisch.join('\u001f')); }

  function wijzigingstekst(b) {
    if (b.actie === 'verwijder') return 'Verwijderd';
    if (b.actie === 'herstel') return 'Teruggezet';
    if (b.actie === 'oplossing') return 'Verschil opgelost';
    if (b.basis.length === 0) return 'Nieuw';
    if (Object.keys(b.velden).join() === 'afgevinkt') return b.velden.afgevinkt ? 'Afgevinkt' : 'Vinkje weg';
    return 'Aangepast';
  }

  /**
   * Zet één transactie (één of meer bewerkingen) om naar rijen per tabblad.
   * standVan(recordId) geeft de volledige velden, alleen voor de leesbare kolommen.
   * Resultaat: [{ tab, waarden: [...] }] met waarden als tekst, getal, null of { cent }.
   */
  function naarRijen(bewerkingen, standVan) {
    const stukken = [];
    bewerkingen.forEach(function (b) {
      const inhoud = JSON.stringify({ velden: b.velden, apparaat: b.apparaat });
      const delen = knip(inhoud, MAX_CEL);
      delen.forEach(function (d, i) { stukken.push({ b: b, inhoud: d, stuk: i + 1, stukken: delen.length }); });
    });
    return stukken.map(function (s, i) {
      const b = s.b;
      const type = TYPES[b.recordType]; // onbekend = afkomstig van een nieuwere app
      const t = tab(type ? type.tab : b.tab);
      const lees = Object.assign({},
        type ? type.leesbaar(Object.assign({}, standVan ? standVan(b.recordId) : null, b.velden), standVan) : null,
        { Wijziging: wijzigingstekst(b), Apparaat: b.apparaat });
      const technisch = [
        b.transactieId, i + 1, stukken.length, b.operationId, s.stuk, s.stukken, b.recordType, b.recordId,
        b.bedrijfsId || '', b.actie, b.basis.join(' '), b.versie, b.apparaatId, VERSIE, b.tijd, s.inhoud
      ];
      return {
        tab: t.naam,
        waarden: t.leesbaar.map(function (k) { return lees[k[0]] == null ? null : lees[k[0]]; })
          .concat(technisch, controleVan(technisch))
      };
    });
  }

  /** Leest één rij uit Sheets. Geeft { regel } of { fout, teNieuw }. */
  function vanRij(tabnaam, rij) {
    const t = tab(tabnaam);
    const c = t.kolommen.map(function (_, i) { return rij[i] == null ? '' : rij[i]; }).slice(t.begintechnisch);
    if (c.every(function (x) { return x === ''; })) return { fout: 'lege of onbekende rij' };
    if (typeof c[13] === 'number' && c[13] > VERSIE) return { fout: 'gemaakt met een nieuwere app', teNieuw: true };
    if (controleVan(c.slice(0, 16)) !== c[16]) return { fout: 'met de hand gewijzigd of beschadigd' };
    const heel = [c[1], c[2], c[4], c[5]];
    if (!heel.every(function (n) { return Number.isInteger(n) && n >= 1; }) || c[1] > c[2] || c[4] > c[5]) {
      return { fout: 'nummering klopt niet' };
    }
    return { regel: {
      transactieId: c[0], deel: c[1], delen: c[2], operationId: c[3], stuk: c[4], stukken: c[5],
      recordType: c[6], recordId: c[7], bedrijfsId: c[8] || null, actie: c[9],
      basis: c[10] === '' ? [] : String(c[10]).split(' '), versie: c[11], apparaatId: c[12],
      schema: c[13], tijd: c[14], inhoud: String(c[15]), tab: tabnaam
    } };
  }

  /** Vingerafdruk van de technische kolommen. Zo ziet de app later of de vorige rijen nog op hun plek staan. */
  function ankerVan(tabnaam, rij) {
    const t = tab(tabnaam);
    return ids.controlegetal(t.kolommen.slice(t.begintechnisch).map(function (_, i) {
      const w = rij[t.begintechnisch + i];
      return w == null ? '' : w;
    }).join('\u001f'));
  }

  /**
   * Voegt losse regels van één transactie samen.
   * Geeft { compleet: false }, { compleet: true, bewerkingen } of { fout }.
   */
  function voegRegelsSamen(regels) {
    const totaal = regels[0].delen;
    const perDeel = new Map();
    for (const r of regels) {
      if (r.delen !== totaal) return { fout: 'onderdelen van één handeling spreken elkaar tegen' };
      const eerder = perDeel.get(r.deel);
      if (eerder && (eerder.operationId !== r.operationId || eerder.inhoud !== r.inhoud)) {
        return { fout: 'onderdelen van één handeling spreken elkaar tegen' };
      }
      perDeel.set(r.deel, r);
    }
    if (perDeel.size < totaal) return { compleet: false };

    const perBewerking = new Map();
    Array.from(perDeel.values()).sort(function (a, b) { return a.deel - b.deel; }).forEach(function (r) {
      if (!perBewerking.has(r.operationId)) perBewerking.set(r.operationId, []);
      perBewerking.get(r.operationId).push(r);
    });
    const bewerkingen = [];
    for (const rs of perBewerking.values()) {
      const r = rs[0];
      if (rs.length !== r.stukken) return { fout: 'inhoud is niet volledig' };
      let inhoud;
      try { inhoud = JSON.parse(rs.map(function (x) { return x.inhoud; }).join('')); } catch (e) { inhoud = null; }
      if (!inhoud) return { fout: 'inhoud is onleesbaar' };
      const b = {
        operationId: r.operationId, transactieId: r.transactieId, recordType: r.recordType, recordId: r.recordId,
        bedrijfsId: r.bedrijfsId, actie: r.actie, basis: r.basis, versie: r.versie, apparaatId: r.apparaatId,
        apparaat: ['laptop', 'telefoon', 'tablet'].indexOf(inhoud.apparaat) === -1 ? 'apparaat' : inhoud.apparaat,
        schema: r.schema, tijd: r.tijd, tab: r.tab, velden: inhoud.velden
      };
      const fout = controleerBewerking(b);
      if (fout) return { fout: fout };
      bewerkingen.push(b);
    }
    return { compleet: true, bewerkingen: bewerkingen };
  }

  FE.kern.schema = {
    VERSIE, BESTANDSNAAM, KENMERK, TABS, TECHNISCH, TYPES, BEHEER, BEHEER_SLEUTELS, VERWIJDERD, MAX_CEL,
    beheerRijen, kolomletter, tab, registreerType, weekbudgetId, nieuwId, controleerBewerking,
    naarRijen, vanRij, ankerVan, voegRegelsSamen
  };
})(FE);
