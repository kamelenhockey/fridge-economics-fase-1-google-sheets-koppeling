/*
  Je eigen recepten: van concept naar recept, versies, archiveren en in je week zetten.
  Een concept staat alleen op dit apparaat. Een opgeslagen recept hoort bij je gegevens en gaat na koppeling naar het tabblad Recepten.
*/
(function (FE) {
  'use strict';

  const { soorten, hoeveelheid, ids, schema } = FE.kern;
  const { invullen, weekmenu, receptlezer } = FE.gegevens;
  const { naarBasis, rond } = FE.reken.eenheden;
  const W = FE.plan.week;

  const CONCEPTEN = 'receptconcepten';
  const HOOGSTENS = 30;
  // Deze eet of koop je altijd heel. Ook bij een oneven aantal eters.
  const HEEL = ['ingredient:brood', 'ingredient:eieren', 'ingredient:wraps', 'ingredient:hamburgers', 'ingredient:hamburgerbroodjes', 'ingredient:groentebouillon'];
  const GEEN_AFWAS = ['kookplaat', 'oven', 'magnetron', 'weegschaal'];

  function nieuw(velden) {
    return Object.assign({ id: ids.uuid(), gewijzigd: 0, receptId: null, van: null, tekst: '', naam: '', soorten: ['diner'], porties: null, portiesVraag: null, regels: [], stappen: [], actief: null, totaal: null,
      spullen: [], keuken: null, gerecht: null, smaken: [], bewaren: 0, vriezer: false, koud: null, koelkast: null, maxPorties: null, tekening: null, link: '', notities: '' }, velden);
  }
  function legeRegel() { return { bron: '', naam: '', woord: '', ingredientId: null, zeker: true, aantal: null, eenheid: 'g', vraag: null, let: null }; }
  function legeStap(tekst) { return { tekst: tekst || '', bezig: null, wacht: null, tegelijk: false }; }

  // Waar gaat een stap over? Alleen woorden die er echt staan.
  const GEREI = [['oven', /\boven\b(?!schaal|schotel)/i], ['ovenschaal', /ovenschaal|ovenschotel/i], ['bakplaat', /bakplaat/i], ['koekenpan', /koekenpan/i], ['wok', /\bwok\b/i], ['hapjespan', /hapjespan|braadpan/i], ['grote-pan', /grote pan|soeppan/i],
    ['kookpan', /kookpan|steelpan|pan met (?:ruim )?water|\bkook (?:de|het|water)/i], ['mes', /\bsnij|\bsnipper|\bhak\b|mes\b|blokjes|plakjes|ringen|reepjes/i], ['snijplank', /\bsnij|\bsnipper|\bhak\b|snijplank/i], ['vergiet', /vergiet|giet[^.]* af|afgieten/i], ['rasp', /\brasp/i], ['garde', /garde|\bklop/i],
    ['staafmixer', /staafmixer|pureer/i], ['blender', /blender/i], ['airfryer', /airfryer/i], ['magnetron', /magnetron/i], ['tosti-ijzer', /tosti-ijzer/i], ['grill', /\bgrill/i]];
  function gereiIn(tekst) { return GEREI.filter(function (g) { return g[1].test(tekst); }).map(function (g) { return g[0]; }); }
  function raadSpullen(stappen) { return Array.from(new Set(stappen.reduce(function (uit, s) { return uit.concat(gereiIn(s.tekst)); }, []))); }

  /** Geplakte tekst → een concept om na te kijken. */
  function uitTekst(tekst, kent) {
    const g = receptlezer.lees(tekst, kent);
    const stappen = g.stappen.map(legeStap);
    return nieuw({ tekst: String(tekst), naam: g.naam, porties: g.porties, portiesVraag: g.portiesVraag, regels: g.regels, stappen: stappen, actief: g.tijd.actief, totaal: g.tijd.totaal, overig: g.overig,
      spullen: raadSpullen(stappen), gerecht: receptlezer.raadGerecht(g.naam, g.regels), link: g.link || '' });
  }
  /** Een bestaand recept openen om te wijzigen (kopie: false) of als begin van een eigen recept (kopie: true). r: uitgewerkt of ruw. */
  function uitRecept(r, kopie, ingredienten) {
    const y = Array.isArray(r.gerecht) ? r : FE.plan.recept.maak(r, null);
    const x = y.groter ? Object.assign({}, y, { porties: y.porties * y.groter, groter: null }) : y; // je recept zelf, zonder het kwart extra
    const naam = function (id) { return (ingredienten.get(id) || { naam: 'Onbekend' }).naam; };
    const kook = x.kook || (x.eigen ? null : FE.gegevens.kookstappen.van(x));
    const per = new Map(x.ingredienten.map(function (i) { return [i.ingredientId, i]; }));
    const teksten = FE.plan.recept.stappen(x, x.porties, function (id) { return FE.plan.recept.inWoorden(ingredienten.get(id), per.get(id)); });
    return nieuw({ receptId: kopie ? null : x.id, van: kopie ? { id: x.id, naam: x.naam } : x.van || null, naam: kopie ? x.naam + ' (mijn versie)' : x.naam, soorten: x.soorten.slice(), porties: x.porties, tekst: x.brontekst || '',
      regels: x.ingredienten.map(function (i) { return { bron: '', naam: naam(i.ingredientId), woord: (x.woorden || {})[i.ingredientId] || naam(i.ingredientId).toLowerCase(), ingredientId: i.ingredientId, zeker: true, aantal: i.aantal, eenheid: i.eenheid, vraag: null, let: null }; })
        .concat((x.los || []).map(function (t) { return Object.assign(legeRegel(), { bron: t, naam: t, los: true }); })),
      stappen: teksten.map(function (t, i) { const k = kook && kook[i] ? kook[i] : {}; return { tekst: t.replace(/\u00a0/g, ' '), bezig: k.bezig == null ? null : k.bezig, wacht: k.wacht || null, tegelijk: x.eigen ? !!k.tegelijk : i > 0 && !!k.na && k.na.indexOf(kook[i - 1].id) === -1 }; }),
      actief: x.tijd ? x.tijd.actief : null, totaal: x.tijd ? x.tijd.totaal : null, spullen: (x.spullen || []).map(function (s) { return s[0]; }), keuken: x.keuken, gerecht: x.gerecht[0] === 'eigen' ? null : x.gerecht[0], smaken: (x.smaken || []).slice(),
      bewaren: x.bewaren || 0, vriezer: !!x.vriezer, koud: x.koud == null ? null : x.koud, koelkast: x.koelkast == null ? null : x.koelkast, maxPorties: x.maxPorties || null, tekening: x.tekening || null, link: x.link || '', notities: x.notities || '' });
  }

  // ---------- Wat ontbreekt er nog? ----------

  /** De vraag bij één regel, of null als hij klopt. ingredienten: Map(id → ingrediënt) */
  function vraagBij(r, ingredienten) {
    if (r.los) return null;
    const i = r.nieuw ? { eenheid: r.nieuw.eenheid } : r.ingredientId ? ingredienten.get(r.ingredientId) : null;
    if (!i) return r.naam.trim() ? r.ingredientId == null && r.vraag ? r.vraag : 'Welk product is dit?' : 'Vul een ingrediënt in.';
    if (!r.zeker) return r.vraag || 'Klopt dit product?';
    if (r.aantal == null) return r.vraag || 'Hoeveel gebruik je?';
    if (r.nieuw ? (FE.reken.eenheden.BASIS[r.eenheid] || [r.eenheid])[0] !== i.eenheid : naarBasis({ aantal: r.aantal, eenheid: r.eenheid }, i) == null) return hoeveelheid.alsTekst(r) + ' kunnen we niet omrekenen naar ' + i.eenheid + '. Hoeveel ' + (i.eenheid === 'g' ? 'gram' : i.eenheid) + ' is dat?';
    return null;
  }
  /** Zolang hier iets in staat, blijft het een concept. → [{ plek, tekst }] */
  function mist(c, ingredienten) {
    const uit = [];
    if (!c.naam.trim()) uit.push({ plek: 'naam', tekst: 'Geef je recept een naam.' });
    if (!c.porties) uit.push({ plek: 'porties', tekst: c.portiesVraag || 'Voor hoeveel personen is dit recept?' });
    if (!c.soorten.length) uit.push({ plek: 'soorten', tekst: 'Wanneer eet je dit: ontbijt, lunch of avondeten?' });
    c.regels.forEach(function (r, n) { const v = vraagBij(r, ingredienten); if (v) uit.push({ plek: 'regel-' + n, tekst: (r.bron || r.naam || 'Ingrediënt ' + (n + 1)) + ': ' + v }); });
    if (!c.regels.some(function (r) { return !r.los; })) uit.push({ plek: 'regels', tekst: 'Zet er minstens één ingrediënt bij.' });
    return uit;
  }
  /** Mag ontbreken, maar je ziet wel wat dat betekent. */
  function letOp(c, ingredienten) {
    const uit = [];
    if (!c.stappen.some(function (s) { return s.tekst.trim(); })) uit.push('Er staan geen stappen in. Je kunt het wel plannen, maar de kookstand heeft dan niets om te laten zien.');
    if (tijdVan(c).totaal == null) uit.push('De tijd is onbekend. Heb je een grens voor kooktijd ingesteld, dan plannen we dit gerecht daar niet vanzelf in.');
    c.regels.forEach(function (r) {
      if (r.los) return;
      const i = r.nieuw || ingredienten.get(r.ingredientId);
      if (i && i.dier == null) uit.push('Van ' + r.naam.toLowerCase() + ' is niet bekend of er vlees, vis, ei of zuivel in zit.');
    });
    return uit;
  }
  function tijdVan(c) {
    const s = c.stappen.filter(function (x) { return x.tekst.trim(); });
    const bekend = s.length > 0 && s.every(function (x) { return x.bezig != null; });
    const som = bekend ? s.reduce(function (n, x) { return n + x.bezig; }, 0) : null;
    const actief = c.actief != null ? c.actief : som;
    const rij = bekend ? s.reduce(function (n, x) { return n + x.bezig + (x.wacht || 0); }, 0) : null;
    const totaal = c.totaal != null ? c.totaal : rij;
    return { actief: actief, totaal: totaal == null ? null : Math.max(totaal, actief || 0), extra: 0 };
  }

  // ---------- Opslaan ----------

  /** De velden van één versie. ids: Map(regel → ingredientId) voor nieuwe producten. */
  function naarVersie(c, idVan, ingredienten) {
    const samen = new Map();
    const woorden = {};
    const los = [];
    const klaar = [];
    c.regels.forEach(function (r) {
      if (r.los) { los.push(r.bron || r.naam); return; }
      const id = idVan(r);
      const al = samen.get(id);
      const i = ingredienten.get(id);
      if (al) { const a = naarBasis(al, i); const b = naarBasis(r, i); al.aantal = rond(a + b); al.eenheid = i.eenheid; } // hetzelfde product staat er twee keer: samen tellen
      else samen.set(id, { ingredientId: id, aantal: r.aantal, eenheid: r.eenheid, heel: HEEL.indexOf(id) !== -1 && r.aantal === Math.round(r.aantal) });
      if (r.woord && r.woord !== i.naam.toLowerCase()) woorden[id] = woorden[id] || r.woord;
      klaar.push({ ingredientId: id, naam: i.naam, woord: r.woord, aantal: r.aantal, eenheid: r.eenheid });
    });
    const stappen = c.stappen.filter(function (s) { return s.tekst.trim(); });
    const pannen = c.spullen.filter(function (s) { const d = FE.gegevens.spullen.PER_ID.get(s); return d && d.pan; }).length;
    return {
      naam: c.naam.trim(), soorten: c.soorten.slice(), porties: c.porties, ingredienten: Array.from(samen.values()), woorden: woorden, los: los,
      stappen: stappen.map(function (s) { return receptlezer.koppel(s.tekst.trim(), klaar.filter(function (x) { return klaar.filter(function (y) { return y.ingredientId === x.ingredientId; }).length === 1; }), Array.from(ingredienten.values())); }),
      kook: stappen.map(function (s) { return { bezig: s.bezig, wacht: s.wacht || null, tegelijk: !!s.tegelijk, met: gereiIn(s.tekst) }; }),
      tijd: tijdVan(c), spullen: c.spullen.map(function (s) { return [s, 1]; }), pitten: pannen, afwas: c.spullen.filter(function (s) { return GEEN_AFWAS.indexOf(s) === -1; }),
      keuken: c.keuken || null, gerecht: c.gerecht || 'eigen', smaken: c.smaken.slice(), bewaren: c.bewaren || 0, vriezer: !!c.vriezer, koud: c.koud, koelkast: c.koelkast, maxPorties: c.maxPorties || null,
      tekening: c.tekening || null, link: c.link.trim() || null, notities: c.notities.trim() || null, brontekst: c.tekst ? c.tekst.slice(0, 8000) : null, van: c.van || null
    };
  }

  /** Waar staat dit recept nog op je menu, vanaf vandaag en nog niet gekookt? → [{ week, id, datum, versie }] */
  function gepland(stand, id, vandaag) {
    return Array.from(stand.records.values()).filter(function (r) { return r.recordType === 'weekplan' && !r.verwijderd; }).reduce(function (uit, r) {
      const plan = weekmenu.lees(stand, r.velden.week);
      return uit.concat(W.lijst(plan).filter(function (m) { return m.wat === 'maken' && m.recept && m.recept.id === id && !m.klaar && m.datum >= vandaag; }).map(function (m) { return { week: plan.week, id: m.id, datum: m.datum, versie: m.recept.versie }; }));
    }, []).sort(function (a, b) { return a.datum < b.datum ? -1 : 1; });
  }
  /** Komt dit recept ergens voor in een week, een bereiding of een beoordeling? Dan archiveren we het in plaats van het te verwijderen. */
  function inGebruik(stand, id) {
    return Array.from(stand.records.values()).some(function (r) {
      if (r.verwijderd) return false;
      if (r.velden.receptId === id && (r.recordType === 'bereiding' || r.recordType === 'gegeten' || r.recordType === 'beoordeling')) return true;
      return r.recordType === 'weekplan' && FE.kern.plansoorten.PLEKKEN.some(function (p) { const m = r.velden[p]; return m && m.recept && m.recept.id === id; });
    });
  }
  /** Welke versies mogen niet weg? Alles waar een week of een bereiding naar verwijst. */
  function gebruikteVersies(stand, id) {
    const uit = new Set();
    stand.records.forEach(function (r) {
      if (r.velden.receptId === id && (r.velden.receptversie || r.velden.versie)) uit.add(r.velden.receptversie || r.velden.versie);
      if (r.recordType === 'weekplan') FE.kern.plansoorten.PLEKKEN.forEach(function (p) { const m = r.velden[p]; if (m && m.recept && m.recept.id === id) uit.add(m.recept.versie); });
    });
    return uit;
  }

  /**
   * Alles wat bij opslaan hoort, als één handeling. o: { vandaag, levering, toekomst: geplande maaltijden ook bijwerken }
   * → { recordId, versie, wijzigingen }. Mag alleen als mist() leeg is.
   */
  function bewaar(stand, c, o) {
    let lijst = [];
    const namen = new Map();
    c.regels.filter(function (r) { return r.nieuw && !r.los; }).forEach(function (r) {
      const s = invullen.schijn(stand, lijst);
      const x = invullen.ingredient(s, r.naam.trim(), r.nieuw.eenheid, r.nieuw.bederfelijk);
      namen.set(r, x.id);
      lijst = lijst.concat(x.wijzigingen.map(function (w) { return r.nieuw.dier ? Object.assign({}, w, { velden: Object.assign({}, w.velden, { dier: r.nieuw.dier }) }) : w; }));
      const p = r.nieuw.prijs;
      if (p && p.cent != null && p.aantal) lijst = lijst.concat(invullen.prijs(invullen.schijn(stand, lijst), { ingredientId: x.id, winkel: p.winkel, naam: r.naam.trim(), inhoud: { aantal: p.aantal, eenheid: p.eenheid || r.nieuw.eenheid }, prijs: { cent: p.cent, per: 'verpakking', soort: 'normaal' } }, null, o.vandaag));
    });
    const na = invullen.schijn(stand, lijst);
    const ing = new Map(FE.gegevens.keuken.ingredienten(na).map(function (i) { return [i.id, i]; }));
    const v = naarVersie(c, function (r) { return namen.get(r) || r.ingredientId; }, ing);
    const houd = c.receptId ? gebruikteVersies(stand, c.receptId) : new Set();
    const r = weekmenu.zetEigenRecept(na, c.receptId, v, houd);
    lijst = lijst.concat(r.wijzigingen);
    if (o.toekomst && c.receptId) lijst = lijst.concat(werkBij(stand, lijst, r, Object.assign({ naam: v.naam }, o)));
    return { recordId: r.recordId, versie: r.versie, wijzigingen: lijst };
  }
  function werkBij(stand, lijst, r, o) {
    const plekken = gepland(stand, r.recordId, o.vandaag);
    return Array.from(new Set(plekken.map(function (p) { return p.week; }))).reduce(function (uit, week) {
      const s = invullen.schijn(stand, lijst.concat(uit));
      let plan = weekmenu.lees(s, week);
      plekken.filter(function (p) { return p.week === week; }).forEach(function (p) { plan = W.zet(plan, p.id, { recept: { id: r.recordId, versie: r.versie, variant: null, naam: o.naam } }); });
      return uit.concat(weekmenu.bewaar(s, plan, null, o.vandaag, o.levering));
    }, []);
  }

  function verwijder(stand, id) {
    const r = stand.records.get(id);
    return inGebruik(stand, id) ? { archief: true, wijzigingen: invullen.zet(stand, 'eigenrecept', id, { gearchiveerd: true }) } : { archief: false, wijzigingen: [invullen.weg(r)] };
  }
  function zetTerug(stand, id) { return invullen.zet(stand, 'eigenrecept', id, { gearchiveerd: false }); }
  /** De laatste versie van elk recept in het archief. */
  function archief(stand) {
    const uit = new Map();
    weekmenu.eigen(stand, true).forEach(function (r) { const x = stand.records.get(r.id); if (x.verwijderd || !x.velden.gearchiveerd) return; const al = uit.get(r.id); if (!al || al.versie < r.versie) uit.set(r.id, r); });
    return Array.from(uit.values());
  }

  // ---------- Concepten, alleen op dit apparaat ----------

  async function leesConcepten(opslag) { const l = await opslag.leesInstelling(CONCEPTEN); return Array.isArray(l) ? l.filter(function (c) { return c && c.id && Array.isArray(c.regels) && Array.isArray(c.stappen); }).map(nieuw) : []; }
  let beurt = Promise.resolve();
  function wijzigConcepten(opslag, doe) { beurt = beurt.catch(function () {}).then(async function () { await opslag.zetInstelling(CONCEPTEN, doe(await leesConcepten(opslag)).slice(0, HOOGSTENS)); }); return beurt; }
  function bewaarConcept(opslag, c, nu) { const k = Object.assign({}, c, { gewijzigd: nu }); return wijzigConcepten(opslag, function (l) { return [k].concat(l.filter(function (x) { return x.id !== c.id; })); }); }
  function wisConcept(opslag, id) { return wijzigConcepten(opslag, function (l) { return l.filter(function (x) { return x.id !== id; }); }); }

  FE.gegevens.eigenrecepten = { nieuw, legeRegel, legeStap, uitTekst, uitRecept, raadSpullen, vraagBij, mist, letOp, tijdVan, naarVersie, bewaar, gepland, inGebruik, verwijder, zetTerug, archief, leesConcepten, bewaarConcept, wisConcept };
})(FE);
