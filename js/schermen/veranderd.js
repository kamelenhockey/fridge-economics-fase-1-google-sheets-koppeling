/* "Mijn plannen zijn veranderd": doorgeven wat er anders is, het verschil bekijken en alles in één keer toepassen. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { stapper, keuzerij, lijst, levend } = FE.schermen.velden;
  const { week: W, planner, uitleg, veranderd } = FE.plan;
  const { keuken, weekmenu, invullen, administratie, overdracht } = FE.gegevens;
  const { alsTekst, naarBasis, passend, rond } = FE.reken.eenheden;
  const hoofd = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  const klein = function (s) { return s.charAt(0).toLowerCase() + s.slice(1); };
  const SOORTEN = [['elders', 'Ik eet ergens anders'], ['gasten', 'Ander aantal eters'], ['tijd', 'Ik heb minder tijd'], ['op', 'Iets is al opgemaakt'], ['verplaats', 'Een maaltijd verplaatsen']];

  function open(app, begin) {
    const v = app.voorstel;
    const loper = planner.loper({ nu: function () { return performance.now(); }, later: function (f) { setTimeout(f, 0); } }, 9);
    const rijen = [];
    const los = new Set();
    let hoe = 'min';
    let stap = 'vraag'; // 'vraag' | 'zoekt' | 'uit'
    let fout = '';
    let r = null;       // { b, ctx, mee, u, nieuw, cijfers }
    let dag = null;
    let bezig = false;
    if (!v.basis().plan) { toast('Plan eerst je week.'); return; }

    const w = levend(function () { return { vraag: vraagDelen, zoekt: zoektDelen, uit: uitDelen }[stap](); }, { klasse: 'breed', bijSluiten: function () { loper.stop(); } });

    // ---------- Wat is er anders? ----------

    function momenten(b, soort) {
      return veranderd.toekomst(b.plan, b.ctx).filter(function (m) { return soort === 'verplaats' || soort === 'tijd' ? m.wat === 'maken' && m.recept : m.wat === 'maken' || m.wat === 'rest'; });
    }
    function naamKort(b, m) {
      const bron = m.wat === 'rest' && m.van ? W.moment(b.plan, m.van) : m;
      return hoofd(W.naamVan(m.id)) + (bron && bron.recept ? ', ' + (m.wat === 'rest' ? 'restje ' : '') + klein(bron.recept.naam) : '');
    }
    function partijen() { const stand = app.blad().stand; return keuken.partijen(stand, keuken.ingredienten(stand)).filter(function (p) { return !p.basis && p.begin != null && (FE.reken.voorraad.aanwezig(p) > 0 || p.tot !== undefined); }); }
    function erbij(soort) {
      const b = v.basis();
      const m = momenten(b, soort);
      if (soort === 'op') {
        const p = partijen();
        if (!p.length) { toast('Er staat niets in je voorraad.'); return; }
        rijen.push({ soort: soort, partijId: p[0].id, aantal: '', eenheid: ingredientVan(p[0]).eenheid });
      } else {
        const vrij = m.filter(function (x) { return !rijen.some(function (y) { return y.soort === soort && y.id === x.id; }); });
        const kies = vrij.find(function (x) { return x.id === begin; }) || vrij.find(function (x) { return x.soort === 'diner'; }) || vrij[0];
        if (!kies) { toast('Er is geen maaltijd meer die je zo kunt veranderen.'); return; }
        rijen.push({ soort: soort, id: kies.id, eters: kies.eten + 1, minuten: 20, naar: '' });
      }
      fout = '';
      w.teken();
    }
    function ingredientVan(p) { return keuken.ingredienten(app.blad().stand).find(function (i) { return i.id === p.ingredientId; }); }

    function rij(b, x, n) {
      const weg = knop('×', 'rond', function () { rijen.splice(n, 1); w.teken(); }, { 'aria-label': 'Haal deze wijziging weg', 'data-focus': 'weg-' + n });
      const titel = SOORTEN.find(function (s) { return s[0] === x.soort; })[1];
      if (x.soort === 'op') {
        const ps = partijen();
        const p = ps.find(function (y) { return y.id === x.partijId; }) || ps[0];
        if (!p) return null;
        const i = ingredientVan(p);
        const veld = el('input', { value: x.aantal, inputmode: 'decimal', autocomplete: 'off', 'data-focus': 'op-' + n, oninput: function () { x.aantal = veld.value; } });
        return el('li', { class: 'wijziging', 'data-wijziging': x.soort }, el('div', { class: 'wijziging-kop' }, el('h3', null, titel), weg),
          lijst('Wat is er op?', ps.map(function (y) { const z = ingredientVan(y); return [y.id, z.naam + ', ' + alsTekst(FE.reken.voorraad.aanwezig(y), z.eenheid) + (y.gebruikVoor ? ', t/m ' + datum.kort(y.gebruikVoor) : '')]; }), p.id, function (id) { x.partijId = id; x.eenheid = ingredientVan(ps.find(function (y) { return y.id === id; })).eenheid; w.teken(); }, 'partij-' + n),
          el('div', { class: 'velden' }, el('label', { class: 'veld' }, 'Hoeveel is weg?', veld), lijst('Eenheid', passend(i.eenheid).map(function (e) { return [e, e]; }), x.eenheid, function (e) { x.eenheid = e; }, 'op-eenheid-' + n)));
      }
      const ms = momenten(b, x.soort);
      const m = ms.find(function (y) { return y.id === x.id; }) || ms[0];
      return el('li', { class: 'wijziging', 'data-wijziging': x.soort }, el('div', { class: 'wijziging-kop' }, el('h3', null, titel), weg),
        lijst('Welke maaltijd?', ms.map(function (y) { return [y.id, naamKort(b, y)]; }), m.id, function (id) { x.id = id; x.naar = ''; w.teken(); }, 'moment-' + n),
        x.soort === 'gasten' ? el('div', { class: 'blok' }, el('p', null, 'Met hoeveel eten jullie dan?'), stapper('Aantal eters', x.eters, 1, 12, function (y) { x.eters = y; w.teken(); }, 'eters-' + n)) : null,
        x.soort === 'tijd' ? el('div', { class: 'blok' }, el('p', null, 'Hoeveel tijd heb je tot het eten?'), keuzerij('Minuten', [10, 15, 20, 30].map(function (y) { return [y, y + ' min']; }), x.minuten, function (y) { x.minuten = y; w.teken(); }, 'min-' + n)) : null,
        x.soort === 'verplaats' ? lijst('Naar welke dag?', [['', 'Kies een dag']].concat(veranderd.toekomst(b.plan, b.ctx).filter(function (y) { return y.soort === m.soort && y.id !== m.id; }).map(function (y) { return [y.id, datum.dagnaam(y.datum) + (y.recept ? ', ruil met ' + klein(y.recept.naam) : '')]; })), x.naar, function (y) { x.naar = y; }, 'naar-' + n) : null);
    }

    function vraagDelen() {
      const b = v.basis();
      return { titel: 'Mijn plannen zijn veranderd', delen: [
        el('p', null, 'Wat is er anders? Je kunt meer dan één ding doorgeven. Er verandert nog niets.'),
        rijen.length ? el('ul', { class: 'wijzigingen' }, rijen.map(function (x, n) { return rij(b, x, n); })) : null,
        el('div', { class: 'chips', role: 'group', 'aria-label': rijen.length ? 'Nog iets' : 'Wat is er anders?' }, SOORTEN.map(function (s) { return knop(s[1], 'chip', function () { erbij(s[0]); }, { 'data-focus': 's-' + s[0] }); })),
        rijen.length ? el('div', { class: 'blok' }, el('p', null, el('strong', null, 'En de rest van je week?')), keuzerij('En de rest van je week?', [['min', 'Zo min mogelijk wijzigen'], ['alles', 'Optimaliseer de resterende week']], hoe, function (x) { hoe = x; w.teken(); }, 'hoe'),
          el('p', { class: 'klein' }, hoe === 'min' ? 'We veranderen alleen wat anders niet meer klopt.' : 'We kiezen alles opnieuw wat nog niet is gekookt of vastgezet.')) : null,
        el('p', { class: 'fout', role: 'alert' }, fout),
        rijen.length ? el('div', { class: 'knoppen plakkend' }, knop('Laat zien wat er verandert', 'hoofd', zoek, { 'data-focus': 'zoek' }), knop('Annuleren', '', function () { w.sluit(); })) : null] };
    }

    // ---------- Zoeken ----------

    function zoektDelen() { return { titel: 'Mijn plannen zijn veranderd', delen: [el('p', { class: 'zoekt', role: 'status' }, 'We kijken wat dit betekent voor je week…'), el('div', { class: 'knoppen' }, knop('Stop', '', function () { loper.stop(); stap = 'vraag'; w.teken(); }))] }; }

    function lees(b) {
      const wijz = [];
      const mee = [];
      const op = new Map();
      for (const x of rijen) {
        if (x.soort === 'op') {
          const p = partijen().find(function (y) { return y.id === x.partijId; });
          const i = p && ingredientVan(p);
          const h = hoeveelheid.lees(x.aantal, x.eenheid);
          const n = h.ok && h.waarde && i ? naarBasis(h.waarde, i) : null;
          if (n == null || n <= 0) return { fout: h.fout || 'Vul in hoeveel er weg is.' };
          op.set(p.id, rond((op.get(p.id) || 0) + n));
          if (p.tot === undefined && op.get(p.id) > FE.reken.voorraad.aanwezig(p)) return { fout: 'Van ' + i.naam.toLowerCase() + ' ligt er nog ' + alsTekst(FE.reken.voorraad.aanwezig(p), i.eenheid) + '. Meer kan er niet weg zijn.' };
          mee.push.apply(mee, administratie.verbruik(b.stand, p, h.waarde.aantal, h.waarde.eenheid, 'gegeten', b.vandaag));
        } else {
          if (x.soort === 'verplaats' && !x.naar) return { fout: 'Kies naar welke dag je de maaltijd verplaatst.' };
          if (x.soort === 'gasten' && W.eters(b.plan, W.moment(b.plan, x.id)) === x.eters) return { fout: 'Met ' + x.eters + ' eters verandert er niets aan ' + W.naamVan(x.id) + '.' };
          wijz.push(x.soort === 'elders' ? { soort: 'elders', id: x.id } : x.soort === 'gasten' ? { soort: 'gasten', id: x.id, eters: x.eters } : x.soort === 'tijd' ? { soort: 'tijd', id: x.id, minuten: x.minuten } : { soort: 'verplaats', id: x.id, naar: x.naar });
        }
      }
      los.forEach(function (id) { wijz.push({ soort: 'los', id: id }); });
      return { wijz: wijz, mee: mee };
    }
    function zoek() {
      const b = v.basis();
      if (!b.plan) { w.sluit(); return; }
      const f = lees(b);
      fout = f.fout || '';
      if (fout) { stap = 'vraag'; w.teken(); return; }
      const stand = f.mee.length ? invullen.schijn(b.stand, f.mee) : b.stand;
      const ctx = f.mee.length ? weekmenu.context(stand, b.week, b.vandaag, app.levering()) : b.ctx;
      stap = 'zoekt';
      w.teken(true);
      loper.start(veranderd.zoek(b.plan, f.wijz, ctx, b.standen, hoe), function (u) {
        const plan = u.plan || u.basis;
        const n = weekmenu.maakBon(stand, plan, b.vandaag, app.levering());
        r = { b: b, ctx: ctx, mee: f.mee, wijz: f.wijz, u: u, plan: plan, nieuw: n, cijfers: uitleg.samenvat(plan, ctx, n.uitkomst) };
        dag = dag || FE.schermen.overzicht.eersteDag(b);
        stap = 'uit';
        w.teken(true);
      }, function (e) { stap = 'vraag'; fout = 'Dat lukte niet. ' + (e && e.message ? e.message : ''); w.teken(true); });
    }

    // ---------- Voor en na ----------

    function dagenAnders() {
      const namen = new Map(uitleg.wissels(r.plan, r.b.plan, r.ctx.zoek).map(function (x) { return [x.id, x]; }));
      return W.IDS.reduce(function (uit, id) {
        const x = namen.get(id);
        if (x) { uit.push({ id: id, van: x.van, naar: x.naar }); return uit; }
        const a = W.moment(r.b.plan, id); const z = W.moment(r.plan, id);
        const n = function (p, m) { return m.wat === 'maken' ? W.porties(p, id) : W.eters(p, m); };
        if ((z.wat === 'maken' || z.wat === 'rest') && n(r.b.plan, a) !== n(r.plan, z)) { const t = function (y) { return y + (y === 1 ? ' portie' : ' porties'); }; uit.push({ id: id, van: (z.recept ? klein(z.recept.naam) + ', ' : 'restje, ') + t(n(r.b.plan, a)), naar: t(n(r.plan, z)) }); }
        return uit;
      }, []);
    }
    function vervallen() {
      const nu = new Map(r.nieuw.bon.regels.map(function (x) { return [x.productId, x]; }));
      return (r.b.bon ? r.b.bon.regels : []).filter(function (x) { const n = nu.get(x.productId); return x.volCent > x.cent && n && n.volCent === n.cent; }).map(function (x) { return x.acties.join(' en ') + ' op ' + x.naam.toLowerCase(); });
    }
    function uitDelen() {
      const { b, u, nieuw, cijfers } = r;
      const euro = function (c, vol) { return vol ? geld.alsEuro(c) : 'niet compleet'; };
      const oudVol = b.cijfers.volledig;
      const betaald = b.ctx.betaald;
      const dagen = dagenAnders();
      const bood = overdracht.verschil(overdracht.uitMand(b.bon || { regels: [] }), overdracht.uitMand(nieuw.bon));
      const kwijt = vervallen();
      const over = function (c) { return c.over.length ? c.over.map(function (o) { return alsTekst(o.totaal, o.eenheid) + ' ' + o.naam.toLowerCase(); }).join(', ') : 'niets'; };
      const week = b.ctx.weekbudget;
      const totaal = cijfers.volledig ? cijfers.cent + betaald : null;
      const rijtje = function (naam, a, z) { return el('tr', null, el('th', { scope: 'row' }, naam), el('td', null, a), el('td', null, z)); };
      const woord = { erbij: 'Erbij: ', weg: 'Niet meer nodig: ', anders: '' };
      const losbaar = u.conflicten.filter(function (c) { return c.los; });
      const leeg = W.lijst(r.plan).filter(function (m) { return m.wat === 'maken' && !m.recept && m.datum >= b.vandaag; });
      return { titel: 'Dit verandert er', delen: [
        u.conflicten.map(function (c) { return el('div', { class: 'kader waarschuwing', 'data-conflict': c.id }, el('p', null, el('strong', null, 'Dit botst. '), c.tekst), c.los ? el('div', { class: 'knoppen' }, knop('Maak dit gerecht los', '', function () { los.add(c.id); zoek(); }, { 'data-focus': 'los-' + c.id })) : null); }),
        u.status === 'geen' ? el('p', { class: 'kader waarschuwing' }, leeg.length ? 'We vonden geen gerecht dat past voor ' + leeg.map(function (m) { return W.naamVan(m.id); }).join(' en ') + '. Je kunt dit toepassen en daar zelf iets kiezen.' : 'We vonden geen passende week. Vaste gerechten blijven staan.') : null,
        u.status === 'te-duur' ? el('p', { class: 'kader waarschuwing' }, 'Dit komt ' + geld.alsEuro(u.tekort) + ' boven wat er over is van je weekbudget. Goedkoper vonden we niet.') : null,
        u.gevolgen.length ? el('ul', { class: 'punten' }, u.gevolgen.map(function (g) { return el('li', null, g.tekst); })) : null,
        el('section', null, el('h3', null, dagen.length ? 'Gewijzigde maaltijden' : 'Je maaltijden blijven hetzelfde'), dagen.length ? el('ul', { class: 'voorna' }, dagen.map(function (x) { return el('li', { 'data-dag': x.id }, el('strong', null, hoofd(W.naamVan(x.id))), el('span', { class: 'was' }, el('span', { class: 'alleen-lezer' }, 'was '), x.van), el('span', null, el('span', { class: 'alleen-lezer' }, 'wordt '), x.naar)); })) : null),
        el('section', null, el('h3', null, bood.length ? 'Gewijzigde boodschappen' : 'Je boodschappen blijven hetzelfde'), bood.length ? el('ul', { class: 'punten' }, bood.map(function (x) { return el('li', { 'data-boodschap': x.soort }, woord[x.soort] + x.tekst + ' bij ' + overdracht.LINKS[x.winkel].kop); })) : null,
          kwijt.length ? el('p', null, 'Deze actie vervalt: ' + kwijt.join(', ') + '.') : null),
        el('table', { class: 'eten-tabel vergelijk' }, el('thead', null, el('tr', null, el('th', { scope: 'col' }, ''), el('th', { scope: 'col' }, 'Nu'), el('th', { scope: 'col' }, 'Straks'))), el('tbody', null,
          betaald ? rijtje('Al betaald', geld.alsEuro(betaald), geld.alsEuro(betaald)) : null, rijtje('Nog te kopen', euro(b.cijfers.cent, oudVol), euro(cijfers.cent, cijfers.volledig)),
          rijtje('Weektotaal', euro(b.cijfers.cent + betaald, oudVol), euro(totaal, totaal != null)))),
        el('p', { id: 'vers-over' }, 'Vers over na deze week: ' + over(cijfers) + '.' + (over(cijfers) === over(b.cijfers) ? '' : ' Zonder deze wijziging: ' + over(b.cijfers) + '.')),
        week != null && totaal != null ? el('p', { class: 'budgetregel' + (totaal > week ? ' te-veel' : ''), id: 'veranderd-budget' }, totaal > week ? geld.alsEuro(totaal - week) + ' boven je weekbudget van ' + geld.alsEuro(week) + '.' : geld.alsEuro(week - totaal) + ' over van je weekbudget van ' + geld.alsEuro(week) + '.') : null,
        el('section', null, el('h3', null, 'Zo loopt je koelkast leeg'), FE.schermen.overzicht.dagkiezer(b, dag, function (x) { dag = x; w.teken(); }), el('p', { id: 'koelkast-straks' }, FE.schermen.overzicht.koelkastzin(nieuw.uitkomst, { week: b.week, ctx: r.ctx, vandaag: b.vandaag }, dag))),
        el('div', { class: 'knoppen plakkend' }, knop(losbaar.length || u.status === 'geen' ? 'Toch toepassen' : 'Toepassen', 'hoofd', pasToe, { 'data-focus': 'toepassen' }), knop('Pas aan', '', function () { stap = 'vraag'; w.teken(true); }, { 'data-focus': 'pas-aan' }), knop('Annuleren', '', function () { w.sluit(); }, { 'data-focus': 'annuleren' })),
        app.demoOpen ? null : el('p', { class: 'klein' }, 'Wil je eerst een kopie? ', knop('Download reservekopie', 'tekst', function () { FE.schermen.meer.reservekopie(app); }, { 'data-focus': 'kopie' }))] };
    }

    async function pasToe() {
      if (bezig) return;
      if (v.basis().sleutel !== r.b.sleutel) { toast('Je week is intussen veranderd. We kijken opnieuw.'); zoek(); return; }
      bezig = true;
      const ok = await v.bewaar(r.plan, { tekst: 'Je week is aangepast', mee: r.mee });
      bezig = false;
      if (ok) w.sluit();
    }
  }

  FE.schermen.veranderd = { open };
})(FE);
