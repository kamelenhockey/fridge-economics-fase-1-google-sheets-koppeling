/*
  Je boodschappen meenemen naar Albert Heijn of Jumbo. Deze functies maken alleen tekst.
  Ze vinken niets af, boeken niets en versturen niets. In de tekst staan alleen producten en aantallen:
  geen prijzen, notities, recepten, gegevens over jou of nummers van de app.
*/
(function (FE) {
  'use strict';

  const { ids, hoeveelheid } = FE.kern;
  const { weekmenu, administratie } = FE.gegevens;

  // De enige plek met deze adressen. Ze staan ook in de gedeelde tekst.
  const LINKS = {
    ah: { titel: 'Albert Heijn · Mijn lijst', kop: 'Albert Heijn', kort: 'AH', url: 'https://www.ah.nl/mijnlijst', zoek: 'https://www.ah.nl/zoeken?query=', host: 'www.ah.nl' },
    jumbo: { titel: 'Jumbo · Je lijstjes', kop: 'Jumbo', kort: 'Jumbo', url: 'https://www.jumbo.com/lijstjes', zoek: 'https://www.jumbo.com/producten/?searchType=keyword&searchTerms=', host: 'www.jumbo.com' }
  };
  const WINKELS = Object.keys(LINKS);

  /** Eén regel tekst: geen regeleinden, tabs of onzichtbare tekens. */
  function schoon(s) { return String(s == null ? '' : s).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim(); }

  /** "2 × Passata 200 g", "3 × Paprika", "Gehakt 500 g" */
  function regel(r) {
    const naam = schoon(r.naam) + (r.variant ? ' ' + schoon(r.variant) : '');
    if (r.los) { // een eigen boodschap: de hoeveelheid is wat je zelf intypte
      const h = r.inhoud;
      if (!h) return naam;
      if (h.eenheid === 'stuks') return hoeveelheid.getal(h.aantal) + ' × ' + naam;
      return ['g', 'kg', 'ml', 'l'].indexOf(h.eenheid) !== -1 ? naam + ' ' + hoeveelheid.alsTekst(h) : hoeveelheid.getal(h.aantal) + ' × ' + naam + ' (' + h.eenheid + ')';
    }
    const een = r.inhoud && r.inhoud.eenheid === 'stuks' && r.inhoud.aantal === 1;
    return r.aantal + ' × ' + naam + (r.inhoud && !een ? ' ' + hoeveelheid.alsTekst(r.inhoud) : '');
  }
  /** Alleen dezelfde winkel, hetzelfde artikel, dezelfde variant en dezelfde maat horen bij elkaar. */
  function sleutel(r) { return ids.controlegetal(ids.stabiel([r.winkel, r.artikelnummer || null, schoon(r.naam).toLowerCase(), schoon(r.variant).toLowerCase(), r.inhoud || null, !!r.los])); }
  function voegSamen(regels) {
    const per = new Map();
    regels.forEach(function (r) {
      const s = sleutel(r);
      if (per.has(s) && !r.los) per.get(s).aantal += r.aantal; else if (per.has(s)) { const al = per.get(s); if (al.inhoud) al.inhoud = { aantal: al.inhoud.aantal + r.inhoud.aantal, eenheid: al.inhoud.eenheid }; } else per.set(s, Object.assign({}, r, { sleutel: s }));
    });
    return Array.from(per.values());
  }

  /**
   * Wat moet er nog gehaald worden? Voorraad en bevestigde aankopen zijn er al af.
   * o: { metAfgevinkt } → { ah: [regel], jumbo: [regel], weggelaten: { ah, jumbo }, zonderWinkel: [record], vinger }
   */
  function open(stand, week, o) {
    const met = !!(o && o.metAfgevinkt);
    const l = weekmenu.winkellijsten(stand, week);
    const uit = { weggelaten: { ah: 0, jumbo: 0 }, zonderWinkel: [] };
    WINKELS.forEach(function (w) {
      uit[w] = [];
      l[w].forEach(function (r) {
        const n = met ? r.aantal : r.aantal - r.gepakt;
        if (r.gepakt >= r.aantal) uit.weggelaten[w]++;
        if (n > 0) uit[w].push({ winkel: w, naam: r.naam, variant: r.variant, inhoud: r.inhoud, artikelnummer: r.artikelnummer, aantal: n });
      });
    });
    const gekocht = administratie.gekochteLosse(stand, week);
    FE.kern.samenvoegen.week(stand, week).regels.forEach(function (r) {
      const v = r.velden;
      if (gekocht.has(r.recordId)) return;
      if (!LINKS[v.winkel]) { if (!v.afgevinkt) uit.zonderWinkel.push(r); return; }
      if (v.afgevinkt) uit.weggelaten[v.winkel]++;
      if (met || !v.afgevinkt) uit[v.winkel].push({ winkel: v.winkel, naam: v.naam, variant: v.variant || null, inhoud: v.hoeveelheid || null, artikelnummer: v.artikelnummer || null, aantal: 1, los: true });
    });
    WINKELS.forEach(function (w) { uit[w] = voegSamen(uit[w]); });
    uit.vinger = vinger(uit);
    return uit;
  }
  function vinger(l) { return ids.controlegetal(ids.stabiel(WINKELS.map(function (w) { return l[w].map(function (r) { return [r.sleutel, r.aantal, r.inhoud]; }); }))); }

  /** Een mand uit de rekenmotor als dezelfde soort regels. */
  function uitMand(mand) {
    const uit = { weggelaten: { ah: 0, jumbo: 0 }, zonderWinkel: [] };
    WINKELS.forEach(function (w) { uit[w] = voegSamen(mand.regels.filter(function (r) { return r.winkel === w; }).map(function (r) { return { winkel: w, naam: r.naam, variant: r.variant, inhoud: r.inhoud, artikelnummer: r.artikelnummer, aantal: r.aantal }; })); });
    uit.vinger = vinger(uit);
    return uit;
  }

  // ---------- De teksten ----------

  function kopie(l, w) { return l[w].map(regel).join('\n'); }
  function bericht(l, w) { return l[w].length ? LINKS[w].kop + '\n' + kopie(l, w) + '\n' + LINKS[w].url : ''; }
  function gevuld(l) { return WINKELS.filter(function (w) { return l[w].length; }); }
  function kopieBeide(l) { return gevuld(l).map(function (w) { return LINKS[w].kop + '\n' + kopie(l, w); }).join('\n\n'); }
  function berichtBeide(l) { return gevuld(l).map(function (w) { return bericht(l, w); }).join('\n\n'); }

  /** Wat is er anders dan de lijst die je zag? → [{ winkel, tekst, van, naar }] */
  function verschil(oud, nieuw) {
    const uit = [];
    WINKELS.forEach(function (w) {
      const a = new Map(oud[w].map(function (r) { return [r.sleutel, r]; }));
      nieuw[w].forEach(function (r) { const v = a.get(r.sleutel); a.delete(r.sleutel); if (!v) uit.push({ winkel: w, tekst: regel(r), soort: 'erbij' }); else if (regel(v) !== regel(r)) uit.push({ winkel: w, tekst: regel(v) + ' wordt ' + regel(r), soort: 'anders' }); });
      a.forEach(function (r) { uit.push({ winkel: w, tekst: regel(r), soort: 'weg' }); });
    });
    return uit;
  }

  /** Alleen een gewone productpagina van de juiste winkel. */
  function productlink(url, winkel) {
    try { const u = new URL(url); return LINKS[winkel] && u.protocol === 'https:' && u.hostname === LINKS[winkel].host && /^\/producten\//.test(u.pathname) && !u.search && !u.hash ? u.href : null; } catch (e) { return null; }
  }

  /** De zoekpagina van de winkel voor één product. Die open je zelf. */
  function zoeklink(winkel, naam) { const n = schoon(naam).slice(0, 60); return LINKS[winkel] && n ? LINKS[winkel].zoek + encodeURIComponent(n) : null; }

  FE.gegevens.overdracht = { LINKS, WINKELS, regel, open, uitMand, kopie, bericht, gevuld, kopieBeide, berichtBeide, verschil, productlink, zoeklink };
})(FE);
