/* Je voorraad bijhouden zonder administratie: veel tegelijk typen, één regel wijzigen, iets opmaken en je vaste basisproducten. */
(function (FE) {
  'use strict';

  const { datum, hoeveelheid, soorten } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { keuzerij, schakel, lijst, levend } = FE.schermen.velden;
  const { keuken, invullen, administratie, lezen, woorden } = FE.gegevens;
  const { passend, alsTekst } = FE.reken.eenheden;
  const voorraad = FE.reken.voorraad;
  const EENHEDEN = ['g', 'kg', 'ml', 'l', 'stuks'];
  const HOE = [['exact', 'Precies'], ['schatting', 'Ongeveer'], ['onbekend', 'Weet ik niet']];
  const PLAATSEN = Object.keys(soorten.PLAATSEN).map(function (p) { return [p, soorten.PLAATSEN[p]]; });
  // Alleen een vertrekpunt om aan te vinken. Er telt niets mee tot jij dat zegt.
  const BASIS = ['Olijfolie', 'Zout', 'Peper', 'Knoflook', 'Sojasaus', 'Groentebouillon', 'Kaneel', 'Chilikruiden', 'Shoarmakruiden'];
  const VAAK = ['Eieren', 'Halfvolle melk', 'Uien', 'Penne', 'Rijst', 'Belegen kaas', 'Brood', 'Paprika'];

  // ---------- Hoeveel is er? ----------

  /** Een veld dat meteen in f bewaart wat je typt, zonder het venster opnieuw te tekenen. */
  function veld(tekst, f, naam, focus, extra, uitleg) {
    const i = el('input', Object.assign({ value: f[naam], autocomplete: 'off', 'data-focus': focus, oninput: function () { f[naam] = i.value; } }, extra));
    return el('label', { class: 'veld' }, tekst, i, uitleg ? el('small', null, uitleg) : null);
  }
  function eenheden(i, nu) { const mag = i ? passend(i.eenheid) : EENHEDEN; return (mag.indexOf(nu) === -1 && nu ? [nu] : []).concat(mag).map(function (e) { return [e, e]; }); }

  /** f: { hoe, aantal, tot, eenheid } → { fout } of { waarde } */
  function leesHoeveel(f) {
    if (f.hoe === 'onbekend') return { waarde: { aantal: 0, eenheid: f.eenheid, schatting: { tot: null } } };
    const a = hoeveelheid.leesVoorraad(f.aantal);
    if (!a.ok) return { fout: a.fout };
    if (f.hoe === 'exact') return { waarde: { aantal: a.aantal, eenheid: f.eenheid } };
    const z = hoeveelheid.leesVoorraad(f.tot);
    if (!z.ok) return { fout: 'Vul in hoeveel er hooguit is.' };
    if (z.aantal < a.aantal) return { fout: 'Hooguit is minder dan minstens. Draai de getallen om.' };
    return { waarde: z.aantal === a.aantal ? { aantal: a.aantal, eenheid: f.eenheid } : { aantal: a.aantal, eenheid: f.eenheid, schatting: { tot: z.aantal } } };
  }
  /** Precies, ongeveer of weet ik niet. teken() tekent het venster opnieuw na een andere keuze. */
  function hoeveel(f, i, teken) {
    const eenheid = lijst('Eenheid', eenheden(i, f.eenheid), f.eenheid, function (x) { f.eenheid = x; }, 'eenheid');
    return el('section', null, keuzerij('Hoe zeker weet je het?', HOE, f.hoe, function (x) { f.hoe = x; teken(); }, 'hoe'),
      f.hoe === 'exact' ? el('div', { class: 'velden' }, veld('Hoeveel is er nu?', f, 'aantal', 'aantal', { inputmode: 'decimal', enterkeyhint: 'done' }), eenheid)
        : f.hoe === 'schatting' ? el('div', { class: 'velden drie' }, veld('Minstens', f, 'aantal', 'aantal', { inputmode: 'decimal' }), veld('Hooguit', f, 'tot', 'tot', { inputmode: 'decimal' }), eenheid)
          : el('p', { class: 'klein' }, 'We rekenen op niets. Maakt het verschil voor je boodschappen, dan vragen we ernaar.'));
  }

  // ---------- Veel tegelijk ----------

  /** Wat had je eerder vaak in huis? Aangevuld met gewone producten. */
  function vaak(stand) {
    const per = new Map();
    stand.records.forEach(function (r) { if ((r.recordType === 'voorraadpartij' || r.recordType === 'aankoop') && r.velden.ingredientId) per.set(r.velden.ingredientId, (per.get(r.velden.ingredientId) || 0) + 1); });
    const namen = new Map(keuken.ingredienten(stand).map(function (i) { return [i.id, i.naam]; }));
    const eigen = Array.from(per).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { return namen.get(x[0]); }).filter(Boolean);
    return Array.from(new Set(eigen.concat(VAAK))).slice(0, 8);
  }

  function rijVan(r, vandaag) {
    const i = r.ingredient;
    return { bron: r.bron, naam: i ? i.naam : r.naam, gelezen: r.naam, zeker: r.zeker, uitleg: r.uitleg, aantal: r.aantal == null ? '' : hoeveelheid.getal(r.aantal), tot: '', eenheid: r.eenheid || (i ? i.eenheid : 'stuks'),
      plaats: (i && i.plaats) || 'voorraadkast', gebruikVoor: '', eerstOp: false, vervang: false, open: false, vandaag: vandaag, fout: '' };
  }

  function veel(app, begin) {
    let tekst = begin || '';
    let rijen = null;
    let bezig = false;

    const w = levend(function () { return rijen ? nakijken() : typen(); }, { klasse: 'breed' });

    function eigen() { return keuken.eigenIngredienten(app.blad().stand); }

    function typen() {
      const hulp = el('div', { class: 'chips', role: 'group', 'aria-label': 'Aanvullen' });
      const vak = el('textarea', { rows: '4', 'data-focus': 'tekst', autofocus: true, autocomplete: 'off', enterkeyhint: 'enter', placeholder: '200 g penne, 2 paprika’s, halve courgette', oninput: function () { tekst = vak.value; vulAan(); } });
      vak.value = tekst;
      const laatste = function () { const m = /(?:^|\n|,(?!\d)|;)([^\n;]*)$/.exec(tekst.replace(/,(?=\d)/g, '\u0001')); return m ? m[1].split(/,/).pop().replace(/\u0001/g, ',') : ''; };
      const kies = function (naam) {
        const stuk = laatste();
        const r = stuk.trim() ? lezen.voorraadregel(stuk.trim(), eigen()) : null;
        const kern = r && r.naam ? stuk.toLowerCase().lastIndexOf(r.naam.toLowerCase()) : -1;
        tekst = tekst.slice(0, tekst.length - stuk.length) + (kern >= 0 ? stuk.slice(0, kern) + naam.toLowerCase() + stuk.slice(kern + r.naam.length) : (stuk.trim() ? stuk.trimEnd() + ' ' : stuk) + naam.toLowerCase());
        vak.value = tekst;
        vulAan();
        vak.focus();
      };
      const vulAan = function () {
        const stuk = laatste().trim();
        const r = stuk ? lezen.voorraadregel(stuk, eigen()) : null;
        const al = r && r.ingredient && woorden.normaal(r.ingredient.naam) === woorden.normaal(r.naam);
        const lijstje = r && r.naam.length > 1 && !al ? woorden.vulAan(r.naam, eigen(), 5) : [];
        hulp.replaceChildren.apply(hulp, lijstje.map(function (i) { return knop(i.naam, 'chip', function () { kies(i.naam); }); }));
      };
      vulAan();
      const verder = function () {
        const gelezen = lezen.voorraad(tekst, eigen());
        if (!gelezen.length) { fout.textContent = 'Typ eerst wat je in huis hebt.'; vak.focus(); return; }
        rijen = gelezen.map(function (r) { return rijVan(r, app.vandaag()); });
        w.teken(true);
      };
      const fout = el('p', { class: 'fout', role: 'alert' });
      return { titel: 'Zet in voorraad', delen: [
        el('label', { class: 'veld' }, 'Wat heb je in huis?', vak, el('small', null, 'Zet een komma of een nieuwe regel tussen je producten.')), hulp, fout,
        el('section', null, el('h3', null, 'Vaak in huis'), el('div', { class: 'chips' }, vaak(app.blad().stand).map(function (n) {
          return knop(n, 'chip', function () { tekst = tekst.replace(/[\s,;]+$/, ''); tekst += (tekst ? '\n' : '') + n + ' '; vak.value = tekst; vulAan(); vak.focus(); }, { 'aria-label': n + ' toevoegen' });
        }))),
        el('div', { class: 'knoppen' }, knop('Kijk na', 'hoofd', verder, { 'data-focus': 'verder' }))] };
    }

    function staatAl(r) {
      const id = soorten.ingredientId(r.naam.trim());
      return keuken.partijen(app.blad().stand, keuken.ingredienten(app.blad().stand)).filter(function (p) { return !p.basis && p.ingredientId === id && (voorraad.aanwezig(p) > 0 || p.tot !== undefined); });
    }

    function rij(r, n) {
      const i = keuken.ingredienten(app.blad().stand).find(function (x) { return x.id === soorten.ingredientId(r.naam.trim()); });
      const al = staatAl(r);
      const naam = el('input', { value: r.naam, maxlength: '120', autocomplete: 'off', 'aria-label': 'Product ' + (n + 1), 'data-focus': 'naam-' + n, onchange: function () { r.naam = naam.value.trim(); r.zeker = true; w.teken(); } });
      const aantal = el('input', { value: r.aantal, inputmode: 'decimal', autocomplete: 'off', placeholder: '?', 'aria-label': 'Hoeveelheid van ' + r.naam, 'data-focus': 'aantal-' + n, oninput: function () { r.aantal = aantal.value; }, onchange: function () { w.teken(); } });
      const eenheid = el('select', { 'aria-label': 'Eenheid van ' + r.naam, 'data-focus': 'eenheid-' + n, onchange: function () { r.eenheid = eenheid.value; } }, eenheden(i, r.eenheid).map(function (e) { return el('option', { value: e[0] }, e[1]); }));
      eenheid.value = r.eenheid;
      const merk = !r.zeker ? (i ? 'Je typte “' + r.gelezen + '”. Bedoel je ' + i.naam.toLowerCase() + '?' : '“' + r.gelezen + '” kennen we nog niet. Zo bewaren mag.')
        : !i ? 'Dit is een nieuw product.' : null;
      return el('li', { class: 'invoerregel' + (r.fout ? ' fout-rand' : ''), 'data-rij': String(n) },
        el('div', { class: 'invoervelden' }, naam, aantal, eenheid, knop('×', 'rond', function () { rijen.splice(n, 1); if (!rijen.length) rijen = null; w.teken(); }, { 'aria-label': r.naam + ' weghalen' })),
        r.fout ? el('p', { class: 'fout', role: 'alert' }, r.fout) : null,
        merk ? el('p', { class: 'klein' }, merk) : null,
        String(r.aantal).trim() === '' ? el('p', { class: 'klein' }, (r.uitleg ? r.uitleg + ' ' : '') + 'Weet je het niet? Laat het leeg. We vragen er alleen naar als het voor je boodschappen uitmaakt.') : r.uitleg ? el('p', { class: 'klein' }, r.uitleg) : null,
        al.length ? el('p', { class: 'klein' }, 'Er staat al ' + al.map(function (p) { return soorten.voorraadtekst(Object.assign({}, p.record.velden.begin, p.tot === undefined ? { aantal: voorraad.aanwezig(p), eenheid: i.eenheid } : null)); }).join(' en ') + (r.vervang ? '. Dat vervangen we.' : '. Dit komt erbij.')) : null,
        al.length === 1 ? schakel('Vervang wat er stond', r.vervang, function (x) { r.vervang = x; w.teken(); }, 'vervang-' + n) : null,
        el('details', { open: r.open, ontoggle: function (e) { r.open = e.target.open; } }, el('summary', { 'data-focus': 'meer-' + n }, soorten.PLAATSEN[r.plaats] + (r.gebruikVoor ? ', t/m ' + datum.kort(r.gebruikVoor) : '') + (r.eerstOp ? ', eerst opmaken' : '')),
          el('div', { class: 'velden drie' }, lijst('Waar ligt het?', PLAATSEN, r.plaats, function (x) { r.plaats = x; w.teken(); }, 'plaats-' + n),
            veld('Gebruiken t/m', r, 'gebruikVoor', 'dag-' + n, { type: 'date' }, 'Mag leeg blijven'), veld('Hooguit', r, 'tot', 'tot-' + n, { inputmode: 'decimal' }, 'Alleen bij een schatting')),
          schakel('Eerst opmaken', r.eerstOp, function (x) { r.eerstOp = x; w.teken(); }, 'eerst-' + n)));
    }

    function nakijken() {
      return { titel: 'Klopt dit?', delen: [
        el('ul', { class: 'invoerlijst' }, rijen.map(rij)),
        knop('Nog een product', 'tekst', function () { rijen.push(rijVan({ bron: '', naam: '', ingredient: null, zeker: true, aantal: null, eenheid: 'stuks', uitleg: null }, app.vandaag())); w.teken(); const v = w.el.querySelectorAll('.invoerregel'); v[v.length - 1].querySelector('input').focus(); }, { 'data-focus': 'erbij' }),
        el('div', { class: 'knoppen plakkend' }, knop('Bewaar in voorraad', 'hoofd', bewaar, { 'data-focus': 'bewaar' }), knop('Terug naar de tekst', '', function () { rijen = null; w.teken(true); }, { 'data-focus': 'terug' }))] };
    }

    async function bewaar() {
      if (bezig) return;
      let goed = true;
      const klaar = rijen.map(function (r) {
        const leeg = String(r.aantal).trim() === '';
        const h = leesHoeveel({ hoe: leeg ? 'onbekend' : String(r.tot).trim() ? 'schatting' : 'exact', aantal: r.aantal, tot: r.tot, eenheid: r.eenheid });
        r.fout = !r.naam.trim() ? 'Vul in wat het is.' : h.fout || '';
        if (r.fout) goed = false;
        return h.waarde;
      });
      if (!goed) { w.teken(); return; }
      bezig = true;
      const gelukt = await app.wijzig(function (blad) {
        const gemaakt = new Set();
        const uit = rijen.reduce(function (u, r, n) {
          const al = staatAl(r);
          const f = { naam: r.naam.trim(), hoeveelheid: klaar[n], plaats: r.plaats, gebruikVoor: r.gebruikVoor || null, eerstOp: r.eerstOp };
          const w1 = r.vervang && al.length === 1 ? administratie.tel(blad.stand, al[0].record, klaar[n], app.vandaag(), { plaats: f.plaats, gebruikVoor: f.gebruikVoor, eerstOp: f.eerstOp }) : invullen.voorraad(blad.stand, f, null, app.vandaag());
          return u.concat(w1.filter(function (x) { if (x.recordType !== 'ingredient') return true; if (gemaakt.has(x.recordId)) return false; gemaakt.add(x.recordId); return true; }));
        }, []);
        return uit.length ? blad.voerUit(uit) : null;
      });
      bezig = false;
      if (!gelukt) return;
      w.sluit();
      toast(rijen.length === 1 ? rijen[0].naam + ' staat in je voorraad' : rijen.length + ' producten in je voorraad gezet');
    }
  }

  // ---------- Eén regel wijzigen ----------

  /** hoe: 'exact' om meteen precies te tellen */
  function een(app, id, hoe) {
    const partij = function () { return keuken.partijen(app.blad().stand, keuken.ingredienten(app.blad().stand)).find(function (p) { return p.id === id; }); };
    const p0 = partij();
    if (!p0) return;
    const v = p0.record.velden;
    const ing = keuken.ingredienten(app.blad().stand).find(function (x) { return x.id === v.ingredientId; });
    const naam = ing ? ing.naam : 'Product';
    const aantal = p0.mutaties.length && ing ? { aantal: voorraad.aanwezig(p0), eenheid: ing.eenheid } : v.begin;
    const f = { hoe: p0.tot === undefined ? 'exact' : p0.tot === null && !voorraad.aanwezig(p0) ? 'onbekend' : 'schatting', aantal: hoeveelheid.getal(aantal.aantal), eenheid: aantal.eenheid,
      tot: p0.tot == null ? '' : hoeveelheid.getal(p0.mutaties.length ? voorraad.hooguit(p0) : v.begin.schatting.tot), plaats: v.plaats, gebruikVoor: v.gebruikVoor || '', eerstOp: !!v.eerstOp,
      opzij: v.gereserveerd ? hoeveelheid.getal(v.gereserveerd.aantal) : '', opzijEenheid: v.gereserveerd ? v.gereserveerd.eenheid : (ing ? ing.eenheid : v.begin.eenheid), voor: v.gereserveerd ? v.gereserveerd.voor : '' };
    if (f.hoe === 'onbekend' || hoe) f.aantal = f.hoe === 'exact' ? f.aantal : '';
    if (hoe) f.hoe = hoe;
    const eerst = JSON.stringify([f.hoe, f.aantal, f.tot, f.eenheid]);
    const op = { aantal: '', eenheid: f.opzijEenheid, reden: 'gegeten' };
    let fout = '';
    let bezig = false;

    const w = levend(function () {
      if (!partij()) return null;
      return { titel: naam + ' in huis', delen: [
        v.aankoopId ? el('p', { class: 'klein' }, 'Gekocht op ' + datum.lang(v.bevestigdOp || app.vandaag()) + '.') : null,
        hoeveel(f, ing, function () { w.teken(); }),
        el('div', { class: 'velden' }, lijst('Waar ligt het?', PLAATSEN, f.plaats, function (x) { f.plaats = x; }, 'plaats'),
          veld('Gebruiken t/m', f, 'gebruikVoor', 'dag', { type: 'date' }, f.gebruikVoor ? null : 'Geen datum? Kijk zelf op de verpakking.')),
        schakel('Eerst opmaken', f.eerstOp, function (x) { f.eerstOp = x; }, 'eerst'),
        el('details', { open: !!f.opzij }, el('summary', { 'data-focus': 'opzij' }, 'Opzijzetten voor iets anders'),
          el('p', { class: 'klein' }, 'Bijvoorbeeld voor een huisgenoot of een taart. Je weekmenu blijft daar dan af.'),
          el('div', { class: 'velden drie' }, veld('Hoeveel opzij?', f, 'opzij', 'opzij-aantal', { inputmode: 'decimal' }), lijst('Eenheid', eenheden(ing, f.opzijEenheid), f.opzijEenheid, function (x) { f.opzijEenheid = x; }, 'opzij-eenheid'), veld('Voor', f, 'voor', 'opzij-voor', { maxlength: '60', placeholder: 'huisgenoot' }))),
        el('p', { class: 'fout', role: 'alert' }, fout),
        el('div', { class: 'knoppen' }, knop('Bewaar', 'hoofd', bewaar, { 'data-focus': 'bewaar' }), knop('Verwijder', 'gevaar', verwijder)),
        el('details', null, el('summary', { 'data-focus': 'opgemaakt' }, 'Iets opgemaakt buiten je weekmenu'),
          el('div', { class: 'velden' }, veld('Hoeveel?', op, 'aantal', 'op-aantal', { inputmode: 'decimal' }), lijst('Eenheid', eenheden(ing, op.eenheid), op.eenheid, function (x) { op.eenheid = x; }, 'op-eenheid')),
          keuzerij('Wat gebeurde ermee?', [['gegeten', 'Opgegeten'], ['weg', 'Weggegooid']], op.reden, function (x) { op.reden = x; w.teken(); }, 'reden'),
          knop('Haal van voorraad af', '', opgemaakt, { 'data-focus': 'haalaf' }))] };
    });
    const zeg = function (t) { fout = t; w.teken(); };

    async function bewaar() {
      const h = leesHoeveel(f);
      if (h.fout) { zeg(h.fout); return; }
      let opzij = null;
      if (String(f.opzij).trim()) {
        const o = hoeveelheid.lees(f.opzij, f.opzijEenheid);
        if (!o.ok) { zeg('Opzijzetten: ' + o.fout); return; }
        opzij = o.waarde ? { aantal: o.waarde.aantal, eenheid: o.waarde.eenheid, voor: f.voor.trim() || 'iets anders' } : null;
      }
      const extra = { plaats: f.plaats, gebruikVoor: f.gebruikVoor || null };
      if (f.eerstOp !== !!v.eerstOp) extra.eerstOp = f.eerstOp;
      if (opzij || v.gereserveerd) extra.gereserveerd = opzij;
      const geteld = JSON.stringify([f.hoe, f.aantal, f.tot, f.eenheid]) !== eerst;
      await doe(function (blad) {
        const r = blad.stand.records.get(id);
        const l = geteld ? administratie.tel(blad.stand, r, h.waarde, app.vandaag(), extra) : invullen.gewijzigd(r, extra);
        return l.length ? blad.voerUit(l) : null;
      }, 'Voorraad bewaard');
    }
    function verwijder() { return doe(function (blad) { return blad.voerUit([invullen.weg(blad.stand.records.get(id))]); }, naam + ' is uit je voorraad'); }
    async function opgemaakt() {
      const h = hoeveelheid.lees(op.aantal, op.eenheid);
      if (!h.ok || !h.waarde) { zeg(h.fout || 'Vul in hoeveel er weg is.'); return; }
      const p = partij();
      const n = FE.reken.eenheden.naarBasis(h.waarde, ing);
      if (p.tot === undefined && n != null && n > voorraad.aanwezig(p)) { zeg('Er ligt nog ' + alsTekst(voorraad.aanwezig(p), ing.eenheid) + '. Meer kan er niet af.'); return; }
      const wijz = administratie.verbruik(app.blad().stand, p, h.waarde.aantal, h.waarde.eenheid, op.reden, app.vandaag());
      await doe(function (blad) { return blad.voerUit(wijz); }, hoeveelheid.alsTekst(h.waarde) + ' ' + naam.toLowerCase() + ' van je voorraad af', function () {
        app.wijzig(function (blad) { return blad.voerUit(administratie.terug(blad.stand, [blad.stand.records.get(wijz[0].recordId)])); });
      });
    }
    async function doe(f1, tekst, terug) {
      if (bezig) return;
      bezig = true;
      const ok = await app.wijzig(f1);
      bezig = false;
      if (!ok) return;
      w.sluit();
      toast(tekst, terug ? 'Ongedaan maken' : null, terug);
    }
  }

  // ---------- Basisproducten ----------

  function basis(app) {
    const bekend = new Map();
    const lees = function () {
      BASIS.forEach(function (n) { if (!bekend.has(n)) bekend.set(n, false); });
      keuken.levend(app.blad().stand, 'basisproduct').forEach(function (r) { bekend.set(r.velden.naam, r.velden.aanwezig); });
    };
    lees();
    let nieuw = '';
    const w = levend(function () {
      const veldNieuw = el('input', { value: nieuw, maxlength: '120', autocomplete: 'off', 'aria-label': 'Ander product', placeholder: 'Ander product', 'data-focus': 'nieuw', oninput: function () { nieuw = veldNieuw.value; } });
      return { titel: 'Altijd in huis', delen: [
        el('p', null, 'Wat je hier aanvinkt, zetten we nooit op je boodschappenlijst en rekenen we als € 0,00. Vink alleen aan wat er echt staat.'),
        el('div', { class: 'basislijst' }, Array.from(bekend.keys()).map(function (n) { return schakel(n, bekend.get(n), function (x) { zet(n, x); }, 'basis-' + n); })),
        el('form', { class: 'velden', onsubmit: function (e) { e.preventDefault(); const n = nieuw.trim(); if (!n) return; const g = woorden.zoek(n, keuken.eigenIngredienten(app.blad().stand)); nieuw = ''; zet(g && g.zeker ? g.ingredient.naam : n.charAt(0).toUpperCase() + n.slice(1), true); } }, veldNieuw, el('button', { class: 'knop' }, 'Vink aan')),
        el('p', { class: 'klein' }, 'Dure producten zoals vlees, vis of kaas horen in je gewone voorraad. Dan klopt je bon.')] };
    });
    async function zet(n, x) {
      const oud = bekend.get(n);
      bekend.set(n, x);
      const ok = await app.wijzig(function (blad) {
        const kent = FE.gegevens.ingredienten.PER_ID.get(soorten.ingredientId(n));
        const l = (kent ? [] : invullen.ingredient(blad.stand, n, 'g', false).wijzigingen).concat(invullen.basisproducten(blad.stand, [{ naam: n, aanwezig: x }]));
        return l.length ? blad.voerUit(l) : null;
      });
      if (!ok) bekend.set(n, oud);
      w.teken();
    }
  }

  FE.schermen.invoer = { veel, een, basis, veld, hoeveel, leesHoeveel };
})(FE);
