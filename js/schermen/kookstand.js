/*
  Koken, stap voor stap, over het hele scherm. Het rekenwerk staat in js/plan/koken.js en js/plan/kooksessie.js.
  Je stappen en timers blijven op dit apparaat en komen nooit in je Google Sheet. Er is één kooksessie tegelijk.
  Kijken, doorlopen of weggaan verandert niets aan je voorraad. Alleen "Gekookt" boekt, en maar één keer.
*/
(function (FE) {
  'use strict';

  const { datum, ids, soorten } = FE.kern;
  const { el, knop, toast, onthoudFocus } = FE.schermen.dom;
  const { stapper, keuzerij, schakel, uitklap, levend } = FE.schermen.velden;
  const { koken, kooksessie: K, recept, geschikt } = FE.plan;
  const { alsTekst } = FE.reken.eenheden;
  const MIN = K.MIN;
  const SLEUTEL = 'koken';

  const twee = function (n) { return (n < 10 ? '0' : '') + n; };
  function kloktijd(ms) { const t = new Date(Math.round(ms / MIN) * MIN); return twee(t.getHours()) + ':' + twee(t.getMinutes()); }
  /** 9:41, of 1:02:00. Alles naar boven afgerond op hele seconden, zodat 0:00 echt klaar betekent. */
  function duur(ms) { const t = Math.ceil(Math.max(0, ms) / 1000); const u = Math.floor(t / 3600); const m = Math.floor(t / 60) % 60; return (u ? u + ':' + twee(m) : String(m)) + ':' + twee(t % 60); }
  function minuten(n) { const x = Math.round(n * 2) / 2; return String(x).replace('.', ',') + (x === 1 ? ' minuut' : ' minuten'); }
  /** Van "18:30" naar het eerstvolgende moment dat het zo laat is. Net geweest is geweest: pas na twaalf uur bedoel je morgen. */
  function momentVan(tekst, nu) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(tekst || '');
    if (!m) return null;
    const t = new Date(nu);
    t.setHours(Number(m[1]), Number(m[2]), 0, 0);
    if (nu - t.getTime() > 12 * 60 * MIN) t.setDate(t.getDate() + 1);
    return t.getTime();
  }
  // Hoeveelheden staan tussen twee onzichtbare tekens, zodat ze in beeld vet kunnen.
  const VAN = '\u2063';
  function metVet(tekst) { return tekst.split(VAN).map(function (x, i) { return i % 2 ? el('strong', null, x) : x; }); }

  function maak(app) {
    let s = null;       // de kooksessie
    let wil = { open: false, geluid: false, wakker: false };
    let blad = null;    // hoort bij je eigen gegevens of bij het voorbeeld
    let d = null;       // het venster
    let klok = null;
    let gekozen = null; // de timer waar de spatiebalk bij hoort
    let melding = null; // { tekst, terug: sessie }
    let eigen = { naam: '', min: '' };
    let muis = false;
    let geluid = null;
    let slot = null;
    let minuut = 0;
    const gemeld = new Set();
    const nu = function () { return Date.now(); };

    // ---------- Bewaren, alleen op dit apparaat ----------

    function bewaar() { return blad.opslag.zetInstelling(SLEUTEL, s ? { sessie: s, open: wil.open, geluid: wil.geluid, wakker: wil.wakker } : null).catch(function () { toast('Je stappen zijn niet bewaard: de opslag van dit apparaat is vol.'); }); }
    function zet(nieuw) { s = nieuw; bewaar(); teken(); }

    /** Bij het starten, en als je wisselt tussen het voorbeeld en je eigen week. */
    async function lees() {
      sluitVenster();
      blad = app.blad();
      const van = blad;
      const x = await blad.opslag.leesInstelling(SLEUTEL).catch(function () { return null; });
      if (van !== app.blad()) return;
      s = x ? K.lees(x.sessie, nu()) : null;
      wil = { open: !!(x && x.open), geluid: !!(x && x.geluid), wakker: !!(x && x.wakker) };
      gemeld.clear();
      if (!s) { stilzetten(); return; }
      s.timers.forEach(function (t) { if (K.afgegaan(t, nu())) gemeld.add(t.id); }); // dit zie je meteen, daar hoeft geen geluid bij
      lopen();
      if (wil.open) open(); else FE.schermen.balk.toon(app);
    }

    // ---------- De klok ----------

    function lopen() { if (!klok) klok = setInterval(tik, 1000); }
    function stilzetten() { clearInterval(klok); klok = null; laatSlapen(); }
    function tik() {
      if (!s) { stilzetten(); return; }
      const t = nu();
      const af = s.timers.filter(function (x) { return K.afgegaan(x, t) && !gemeld.has(x.id); });
      af.forEach(function (x) { gemeld.add(x.id); });
      if (af.length) {
        piep();
        if (!d) toast(af[0].naam + ' is klaar', 'Verder koken', open);
      }
      const m = Math.floor(t / MIN);
      if (af.length || m !== minuut) { minuut = m; if (d) teken(); else FE.schermen.balk.toon(app); return; }
      if (d) d.querySelectorAll('[data-rest]').forEach(function (e) { const x = K.timer(s, e.dataset.rest); if (x) e.textContent = restTekst(x, t); });
    }
    function restTekst(x, t) { const r = K.rest(x, t); return r > 0 ? duur(r) : 'klaar'; }

    function maakGeluid() {
      if (!geluid) { const A = window.AudioContext || window.webkitAudioContext; if (A) geluid = new A(); }
      if (geluid && geluid.state === 'suspended') geluid.resume().catch(function () {});
      return geluid;
    }
    function piep() {
      if (!wil.geluid) return;
      const a = maakGeluid();
      if (navigator.vibrate) navigator.vibrate([250, 120, 250]);
      if (!a) return;
      [0, 0.35, 0.7, 1.4, 1.75, 2.1].forEach(function (x) {
        const o = a.createOscillator();
        const g = a.createGain();
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, a.currentTime + x);
        g.gain.exponentialRampToValueAtTime(0.35, a.currentTime + x + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + x + 0.25);
        o.connect(g); g.connect(a.destination);
        o.start(a.currentTime + x); o.stop(a.currentTime + x + 0.3);
      });
    }

    async function houdWakker() {
      if (!wil.wakker || !d || slot || !navigator.wakeLock || document.visibilityState !== 'visible') return;
      try { slot = await navigator.wakeLock.request('screen'); slot.addEventListener('release', function () { slot = null; }); } catch (e) { wil.wakker = false; toast('Je apparaat staat dit nu niet toe. Misschien is de batterij bijna leeg.'); bewaar(); teken(); }
    }
    function laatSlapen() { if (slot) { slot.release().catch(function () {}); slot = null; } }
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && s) { tik(); if (d) teken(); houdWakker(); } });

    // ---------- Beginnen ----------

    /**
     * o: { week, plek } voor een maaltijd uit je weekmenu, of { recept } voor een los recept. porties mag je nog veranderen.
     * Kook je al iets, dan kies je eerst wat daarmee gebeurt.
     */
    function begin(o) {
      if (s && (o.plek ? s.week === o.week && s.plek === o.plek : !s.plek && s.recept.id === o.recept.id)) { open(); return; }
      const f = { porties: o.porties, wanneer: 'nu', tijd: '', weg: false };
      const w = levend(function () {
        const b = app.voorstel.basis();
        const r = b.ctx.zoek(o.recept.id, o.recept.versie, o.recept.variant);
        if (!r) return { titel: 'Start met koken', delen: el('p', null, 'Dit recept bestaat niet meer.') };
        if (s && !f.weg) return { titel: 'Je bent al aan het koken', delen: [el('p', null, s.naam + ' staat nog open' + (s.timers.some(K.actief) ? ', met ' + s.timers.filter(K.actief).length + ' lopende ' + (s.timers.filter(K.actief).length === 1 ? 'timer' : 'timers') : '') + '.'),
          el('div', { class: 'knoppen' }, knop('Ga verder met ' + s.naam, 'hoofd', function () { w.sluit(); open(); }, { 'data-focus': 'verder' }), knop('Stop daarmee en begin dit', '', function () { f.weg = true; w.teken(); }, { 'data-focus': 'andere' }))] };
        const keuken = b.ctx.profiel.keuken.spullen;
        const past = geschikt.past(r, f.porties, keuken);
        const plan = koken.bereidVoor(r, f.porties, keuken, past.rondes);
        const t = nu();
        const om = momentVan(f.tijd, t);
        const k = f.wanneer === 'om' && om != null ? K.aanTafelOm(plan.duur, om, t) : { kan: plan.duur == null ? null : true, start: t, eerst: plan.duur == null ? null : t + plan.duur * MIN };
        const gerei = Array.from(new Set(r.spullen.map(function (x) { return x[0]; })));
        const ga = function () {
          s = nieuw(o, r, b, f.porties, plan, k.start, f.wanneer === 'om');
          wil = { open: true, geluid: wil.geluid, wakker: wil.wakker };
          gemeld.clear(); melding = null; gekozen = null;
          blad = app.blad();
          bewaar(); lopen(); w.sluit(); open();
        };
        return { titel: 'Start met koken', delen: [
          el('div', { class: 'gekozen-kop' }, FE.schermen.plaatjes.gerecht(r.beeld, r), el('div', null, el('h3', null, r.naam), el('p', { class: 'klein' }, plan.duur == null ? 'We weten niet hoe lang dit duurt.' : 'Klaar na ongeveer ' + minuten(plan.duur) + '.'))),
          el('div', { class: 'blok' }, el('p', null, 'Voor hoeveel porties?'), stapper('Porties', f.porties, 1, 60, function (n) { f.porties = n; w.teken(); }, 'porties')),
          past.redenen.length ? el('ul', { class: 'punten' }, past.redenen.map(function (x) { return el('li', null, x.tekst); })) : null,
          keuzerij('Wanneer?', [['nu', 'Nu beginnen'], ['om', 'Aan tafel om…']], f.wanneer, function (x) { f.wanneer = x; if (x === 'om' && !f.tijd) f.tijd = kloktijd(Math.ceil((t + (plan.duur || 30) * MIN + 10 * MIN) / (5 * MIN)) * 5 * MIN); w.teken(); }, 'wanneer'),
          f.wanneer === 'om' ? el('label', { class: 'veld' }, 'Aan tafel om', el('input', { type: 'time', value: f.tijd, 'data-focus': 'tafeltijd', onchange: function (e) { f.tijd = e.target.value; w.teken(); } })) : null,
          k.kan === false ? el('div', { class: 'kader waarschuwing', role: 'status', 'data-haalbaar': 'nee' }, el('p', null, kloktijd(om) + ' lukt niet meer. De eerste tijd die wel kan, is ' + kloktijd(k.eerst) + '.'), knop('Kies ' + kloktijd(k.eerst), '', function () { f.wanneer = 'nu'; w.teken(); }, { 'data-focus': 'eerste' }))
            : k.kan == null ? el('p', { 'data-haalbaar': 'onbekend' }, f.wanneer === 'om' ? 'Dit recept heeft geen tijden. We kunnen dus niet uitrekenen wanneer je moet beginnen.' : 'Je ziet de stappen op volgorde. Timers zet je zelf.')
              : el('p', { class: 'kernzin', 'data-haalbaar': 'ja' }, f.wanneer === 'om' ? 'Begin om ' + kloktijd(k.start) + '.' : 'Aan tafel rond ' + kloktijd(k.eerst) + '.'),
          plan.bron === 'volgorde' && plan.duur != null ? el('p', { class: 'klein' }, 'Van dit recept weten we alleen de totale tijd. Je ziet de stappen op volgorde.') : null,
          el('section', null, el('h3', null, 'Zet klaar'), el('ul', { class: 'ingredienten' }, recept.hoeveelheden(r, f.porties).map(function (h) { return el('li', null, el('span', null, naamVan(b, h.ingredientId)), el('span', { class: 'getal' }, alsTekst(h.hoeveelheid.aantal, h.hoeveelheid.eenheid))); })),
            gerei.length ? el('p', { class: 'klein' }, gereiTekst(gerei) + '.') : null),
          el('div', { class: 'knoppen plakkend' }, knop(f.wanneer === 'om' && k.kan && k.start > t + MIN ? 'Zet klaar' : 'Begin', 'hoofd', ga, { 'data-focus': 'begin', disabled: k.kan === false }), knop('Annuleren', '', function () { w.sluit(); }))] };
      });
    }
    function naamVan(b, id) { return (b.ctx.ingredienten.get(id) || { naam: 'Onbekend' }).naam; }
    function gereiTekst(l) { const t = l.map(function (x) { const g = FE.gegevens.spullen.PER_ID.get(x); return g ? g.naam.toLowerCase() : x; }).join(', '); return t.charAt(0).toUpperCase() + t.slice(1); }

    /** De sessie bewaart de uitgeschreven tekst. Verandert het recept later, dan blijft dit wat je nu aan het koken bent. */
    function nieuw(o, r, b, porties, plan, start, vast) {
      const tekst = recept.stappen(Object.assign({}, r, { stappen: plan.taken.map(function (t) { return t.tekst; }) }), porties, function (i, h) { return VAN + recept.inWoorden(b.ctx.ingredienten.get(i), h) + VAN; });
      const k = b.ctx.profiel.keuken.spullen.kookplaat;
      // Noem je in je eigen stap een ingrediënt zonder hoeveelheid, dan zetten we die eronder. Je tekst blijft zoals jij hem schreef.
      const erbij = function (t) {
        const ids_ = FE.gegevens.receptlezer.genoemd(t, r.ingredienten, r.woorden, function (id) { return naamVan(b, id); });
        return recept.hoeveelheden(r, porties).filter(function (h) { return ids_.indexOf(h.ingredientId) !== -1; }).map(function (h) { return recept.inWoorden(b.ctx.ingredienten.get(h.ingredientId), h.hoeveelheid); });
      };
      return K.begin({ id: ids.uuid().slice(0, 13), naam: r.naam, recept: { id: r.id, versie: r.versie, variant: r.variant || null }, beeld: null, porties: porties, week: o.week || null, plek: o.plek || null, pitten: k ? k.aantal : 1,
        nodig: recept.hoeveelheden(r, porties).map(function (h) { return [naamVan(b, h.ingredientId), alsTekst(h.hoeveelheid.aantal, h.hoeveelheid.eenheid)]; }).concat((r.los || []).map(function (x) { return [x, 'zelf bepalen']; })),
        vast: vast, plan: Object.assign({}, plan, { taken: plan.taken.map(function (t, i) { return Object.assign({}, t, { tekst: tekst[i], erbij: r.eigen ? erbij(t.tekst) : [] }); }) }), start: start }, nu());
    }

    // ---------- Het scherm ----------

    function open() {
      if (!s || d) return;
      wil.open = true;
      bewaar();
      d = el('dialog', { class: 'kook', 'aria-labelledby': 'kook-naam' });
      const mijn = d;
      d.addEventListener('close', function () { if (d === mijn) { d = null; laatSlapen(); } const t = document.getElementById('toast'); if (mijn.contains(t)) document.body.append(t); mijn.remove(); });
      d.addEventListener('cancel', function (e) { if (e.target === mijn) { e.preventDefault(); verlaat(); } });
      d.addEventListener('click', function (e) { muis = e.detail > 0; if (wil.geluid) maakGeluid(); }, true);
      d.addEventListener('keydown', toets);
      document.body.append(d);
      teken(true);
      d.showModal();
      d.querySelector('#kook-stap').focus({ preventScroll: true });
      houdWakker();
      FE.schermen.balk.toon(app);
    }
    function sluitVenster() { const x = d; d = null; laatSlapen(); if (x) x.close(); }
    /** Weggaan stopt niets. De timers lopen door en je vindt de weg terug in de balk bovenaan. */
    function verlaat() { wil.open = false; bewaar(); sluitVenster(); app.toon(); }
    function klaarMee() { s = null; melding = null; wil.open = false; bewaar(); stilzetten(); sluitVenster(); app.toon(); }

    function toets(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, select, textarea')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); muis = true; kijk(e.key === 'ArrowLeft' ? -1 : 1); return; }
      if (e.key !== ' ' || e.target.closest('button, summary, label')) return; // op een knop doet spatie wat de knop doet
      e.preventDefault();
      const t = keuze();
      if (t && !K.afgegaan(t, nu())) { muis = true; zet(t.staat === 'loopt' ? K.pauzeer(s, t.id, nu()) : K.hervat(s, t.id, nu())); }
    }
    function keuze() { const l = s.timers.filter(K.actief); return l.find(function (t) { return t.id === gekozen; }) || l[0] || null; }
    function kijk(n) { melding = null; zet(K.naar(s, s.stap + n)); }
    function naarBeurt(x) { const t = K.aanDeBeurt(x, nu()); return K.naar(x, t ? t.nr - 1 : x.taken.every(function (y) { return y.af; }) ? x.taken.length : x.stap); }
    function start(t, i) {
      const n = K.startTimer(s, t.id, t.timers[i || 0], t.timers.length > 1 ? naamTimer(t) + ' (' + ((i || 0) + 1) + ')' : naamTimer(t), nu());
      gekozen = n.timers[n.timers.length - 1].id;
      melding = null;
      zet(t.wacht ? naarBeurt(n) : n); // hoef je er niet bij te blijven, dan ga je door met de volgende stap
    }
    function naamTimer(t) { return t.wek || t.naam; }
    function klaar(t) { melding = null; zet(naarBeurt(K.klaar(s, t.id, nu()))); }

    function teken(eerste) {
      if (!d || !s) return;
      const t = nu();
      const terug = onthoudFocus();
      const boven = d.querySelector('.kook-midden');
      const y = boven && !eerste ? boven.scrollTop : 0;
      const wasStap = d.dataset.stap;
      const v = K.verwacht(s, t);
      const einde = s.stap >= s.taken.length;
      const n = K.aantalKlaar(s);
      const bericht = d.querySelector('#toast'); // een open melding hoort bij het bovenste venster en blijft staan
      d.dataset.stap = String(s.stap);
      d.replaceChildren(
        el('header', { class: 'kook-kop' }, el('div', null, el('h2', { id: 'kook-naam' }, s.naam), el('p', { class: 'kook-tafel' }, tafel(v, t))), knop('Verlaat', 'stil', verlaat, { 'data-focus': 'verlaat' })),
        el('div', { class: 'kook-voortgang', role: 'progressbar', 'aria-label': 'Voortgang', 'aria-valuemin': 0, 'aria-valuemax': s.taken.length, 'aria-valuenow': n, 'aria-valuetext': n + ' van ' + s.taken.length + ' stappen klaar' }, el('div', { style: 'width:' + (s.taken.length ? 100 * n / s.taken.length : 0) + '%' })),
        el('div', { class: 'kook-midden' }, einde ? slotblad(t) : stapblad(s.taken[s.stap], v, t), el('aside', { class: 'kook-zij', 'aria-label': 'Timers en opties' }, timers(t), opties(v, t))),
        einde ? slotvoet() : voet(s.taken[s.stap], t));
      if (bericht) d.append(bericht);
      const kop = d.querySelector('#kook-stap');
      if (wasStap === d.dataset.stap) d.querySelector('.kook-midden').scrollTop = y;
      if (!terug(d) || (muis && !document.activeElement.closest('input, select, summary'))) kop.focus({ preventScroll: true });
      muis = false;
    }

    function tafel(v, t) {
      if (s.geboekt) return 'Eet smakelijk';
      if (v.tafel == null) return s.porties + (s.porties === 1 ? ' portie' : ' porties');
      if (s.start > t && !s.taken.some(function (x) { return x.gestart || x.af; })) return 'Begin om ' + kloktijd(s.start) + ', aan tafel rond ' + kloktijd(v.tafel);
      return 'Aan tafel rond ' + kloktijd(v.tafel);
    }

    function stapblad(x, v, t) {
      const beurt = K.aanDeBeurt(s, t);
      const eerst = x.na.map(function (i) { return K.taak(s, i); }).filter(function (y) { return !y.af; });
      const mijn = K.timersVan(s, x.id).filter(K.actief);
      const w = v.taken.get(x.id);
      const straks = !x.af && !mijn.length && w && w.begin - t > 1.5 * MIN;
      const hierna = s.taken.slice(s.stap + 1).find(function (y) { return !y.af; });
      const wv = hierna && v.taken.get(hierna.id);
      const gerei = x.met.filter(function (g) { return FE.gegevens.spullen.PER_ID.has(g); });
      return el('section', { class: 'kook-stap' + (x.af ? ' af' : ''), 'data-taak': x.id },
        melding ? el('div', { class: 'kook-melding', role: 'status' }, el('p', null, melding.tekst), melding.terug ? knop('Toch niet', 'tekst', function () { const o = melding.terug; melding = null; zet(o); }, { 'data-focus': 'toch-niet' }) : null) : null,
        el('p', { class: 'kook-teller' }, 'Stap ' + x.nr + ' van ' + s.taken.length + (x.af ? ', klaar' : '')),
        el('h3', { id: 'kook-stap', tabindex: '-1' }, x.naam),
        el('p', { class: 'kook-tekst' }, metVet(x.tekst)),
        (x.erbij || []).length ? el('p', { class: 'kook-erbij' }, 'In totaal: ' + x.erbij.join(', ') + '.') : null,
        x.ronde > 1 ? el('p', null, 'Het past niet in één keer. Doe dit in ' + x.ronde + ' rondes; de timer telt ze samen.') : null,
        gerei.length ? el('p', { class: 'kook-gerei' }, 'Pak erbij: ' + gereiTekst(gerei).toLowerCase()) : null,
        x.af ? null : eerst.length ? el('p', { class: 'kook-wacht' }, 'Eerst nog klaar: ' + eerst.map(function (y) { return y.naam.toLowerCase(); }).join(', ') + '.')
          : straks && beurt === x ? el('p', { class: 'kook-wacht' }, 'Je hebt even niets te doen. Dit begint om ' + kloktijd(w.begin) + ', over ' + minuten(Math.round((w.begin - t) / MIN)) + '.') : null,
        hierna ? el('p', { class: 'kook-hierna' }, 'Hierna: ', el('b', null, hierna.naam), wv && wv.begin - t > MIN ? ', rond ' + kloktijd(wv.begin) : '') : el('p', { class: 'kook-hierna' }, x.af ? '' : 'Dit is de laatste stap.'));
    }

    function voet(x, t) {
      const mijn = K.timersVan(s, x.id).filter(K.actief);
      const gestart = K.timersVan(s, x.id).length;
      const volgend = x.timers[gestart];
      const beurt = K.aanDeBeurt(s, t);
      let hoofd;
      let bij = null;
      if (x.af) {
        hoofd = knop(beurt ? 'Naar de volgende stap' : 'Naar het einde', 'hoofd', function () { zet(naarBeurt(s)); }, { 'data-focus': 'hoofd' });
        bij = knop('Toch nog niet klaar', 'tekst', function () { zet(K.nietKlaar(s, x.id)); }, { 'data-focus': 'bij' });
      } else if (mijn.length && x.wacht && beurt && !mijn.some(function (y) { return K.afgegaan(y, t); })) {
        hoofd = knop('Ga verder met: ' + beurt.naam.toLowerCase(), 'hoofd', function () { zet(naarBeurt(s)); }, { 'data-focus': 'hoofd' });
        bij = knop('Deze stap is al klaar', 'tekst', function () { klaar(x); }, { 'data-focus': 'bij' });
      } else if (volgend && !mijn.length) {
        hoofd = knop('Start timer: ' + minuten(volgend), 'hoofd', function () { start(x, gestart); }, { 'data-focus': 'hoofd' });
        bij = knop('Klaar zonder timer', 'tekst', function () { klaar(x); }, { 'data-focus': 'bij' });
      } else hoofd = knop('Klaar', 'hoofd', function () { klaar(x); }, { 'data-focus': 'hoofd' });
      return voetbalk(hoofd, bij);
    }
    function voetbalk(hoofd, bij) {
      return el('footer', { class: 'kook-voet' }, bij ? el('div', { class: 'kook-bij' }, bij) : null,
        knop('Vorige', 'kook-pijl', function () { kijk(-1); }, { 'aria-label': 'Bekijk de vorige stap', disabled: s.stap === 0, 'data-focus': 'vorige' }), hoofd,
        knop('Volgende', 'kook-pijl', function () { kijk(1); }, { 'aria-label': 'Bekijk de volgende stap', disabled: s.stap >= s.taken.length, 'data-focus': 'volgende' }));
    }

    // ---------- Timers en opties ----------

    function timers(t) {
      const l = s.timers.filter(K.actief).sort(function (a, b) { return K.rest(a, t) - K.rest(b, t); });
      const nuKeuze = keuze();
      if (!l.length) return null;
      return el('ul', { class: 'kook-timers' }, l.map(function (x) {
        const af = K.afgegaan(x, t);
        const bij = x.taak ? K.taak(s, x.taak) : null;
        const doe = function (f) { return function () { gekozen = x.id; gemeld.delete(x.id); zet(f()); }; };
        return el('li', { class: af ? 'af' : x.staat, 'data-timer': x.id },
          el('button', { type: 'button', class: 'timernaam', 'aria-pressed': String(nuKeuze === x), 'data-focus': 'timer-' + x.id, onclick: function () { gekozen = x.id; if (bij) zet(K.naar(s, bij.nr - 1)); else teken(); } }, el('span', null, x.naam), el('small', null, af ? (bij ? 'Kijk of het goed is' : 'Tijd voorbij') : x.staat === 'pauze' ? 'Op pauze' : 'Klaar om ' + kloktijd(x.eind))),
          el('strong', { class: 'getal', 'data-rest': x.id, role: af ? 'alert' : null }, restTekst(x, t)),
          el('div', { class: 'timerknoppen' },
            af ? knop(bij && s.bron === 'tijden' ? 'Stap is klaar' : 'Gezien', 'hoofd', doe(function () { const n = K.gezien(s, x.id, nu()); return bij && s.bron === 'tijden' ? naarBeurt(n) : n; }), { 'data-focus': 'gezien-' + x.id })
              : knop(x.staat === 'loopt' ? 'Pauze' : 'Verder', '', doe(function () { return x.staat === 'loopt' ? K.pauzeer(s, x.id, nu()) : K.hervat(s, x.id, nu()); }), { 'data-focus': 'pauze-' + x.id, 'aria-label': (x.staat === 'loopt' ? 'Pauzeer ' : 'Hervat ') + x.naam }),
            af ? null : knop('−1', '', doe(function () { return K.verzet(s, x.id, -1, nu()); }), { 'aria-label': x.naam + ': een minuut korter', 'data-focus': 'min-' + x.id }),
            knop(af ? 'Nog 1 minuut' : '+1', '', doe(function () { return K.verzet(s, x.id, 1, nu()); }), { 'aria-label': x.naam + ': een minuut langer', 'data-focus': 'plus-' + x.id }),
            af ? null : knop('Stop', '', doe(function () { return K.stop(s, x.id); }), { 'aria-label': 'Stop ' + x.naam, 'data-focus': 'stop-' + x.id })));
      }));
    }

    function opties(v, t) {
      if (s.geboekt) return null;
      const bezig = s.taken.some(function (x) { return !x.af; });
      const voegToe = function () {
        const n = Number(String(eigen.min).replace(',', '.'));
        if (!(n > 0 && n <= 600)) { melding = { tekst: 'Vul in hoeveel minuten de timer moet lopen, hooguit 600.' }; teken(); return; }
        const x = K.startTimer(s, null, n, eigen.naam.trim().slice(0, 40) || 'Eigen timer', nu());
        gekozen = x.timers[x.timers.length - 1].id;
        eigen = { naam: '', min: '' };
        melding = null;
        zet(x);
      };
      const veld = function (naam, tekst, extra) { const i = el('input', Object.assign({ value: eigen[naam], autocomplete: 'off', 'data-focus': 'eigen-' + naam, oninput: function () { eigen[naam] = i.value; }, onkeydown: function (e) { if (e.key === 'Enter') voegToe(); } }, extra)); return el('label', { class: 'veld' }, tekst, i); };
      return el('div', { class: 'kook-opties' },
        bezig && v.tafel != null ? knop('Ik loop 5 minuten achter', '', function () {
          const a = K.achter(s, 5, nu());
          const wat = a.verschoven.map(function (x) { return x.naam.toLowerCase(); });
          melding = { terug: s, tekst: (a.naar > a.van ? 'Aan tafel rond ' + kloktijd(a.naar) + ' in plaats van ' + kloktijd(a.van) + '.' : 'Je eet nog steeds rond ' + kloktijd(a.naar) + '.') + (wat.length ? ' Later: ' + wat.join(', ') + '.' : '') + (s.timers.some(K.actief) ? ' Je timers lopen gewoon door.' : '') };
          zet(a.sessie);
        }, { 'data-focus': 'achter' }) : null,
        uitklap('kook-timer', 'Zelf een timer zetten', null, el('div', { class: 'eigen-timer' }, veld('naam', 'Waarvoor?', { placeholder: 'bijvoorbeeld thee', maxlength: 40 }), veld('min', 'Minuten', { inputmode: 'decimal' }), knop('Start', 'hoofd', voegToe, { 'data-focus': 'eigen-start' }))),
        s.taken.length ? uitklap('kook-stappen', 'Alle stappen', null, el('ol', { class: 'kook-lijst' }, s.taken.map(function (x, i) {
          const w = v.taken.get(x.id);
          const loopt = K.timersVan(s, x.id).some(K.actief);
          return el('li', null, el('button', { type: 'button', 'aria-current': i === s.stap ? 'step' : null, 'data-focus': 'ga-' + x.id, onclick: function () { melding = null; zet(K.naar(s, i)); } }, el('span', null, x.nr + '. ' + x.naam), el('small', null, x.af ? 'klaar' : loopt ? 'loopt' : w ? kloktijd(w.begin) : '')));
        }))) : null,
        uitklap('kook-nodig', 'Ingrediënten', null, el('ul', { class: 'ingredienten' }, s.nodig.map(function (x) { return el('li', null, el('span', null, x[0]), el('span', { class: 'getal' }, x[1])); }))),
        uitklap('kook-hulp', 'Geluid en scherm', null, el('div', { class: 'formulier' },
          schakel('Geluid als een timer klaar is', wil.geluid, function (aan) { wil.geluid = aan; if (aan) { maakGeluid(); piep(); } bewaar(); teken(); }, 'geluid'),
          navigator.wakeLock ? schakel('Houd het scherm aan', wil.wakker, function (aan) { wil.wakker = aan; if (aan) houdWakker(); else laatSlapen(); bewaar(); teken(); }, 'wakker') : el('p', { class: 'klein' }, 'Dit apparaat kan het scherm niet zelf aanhouden. Zet je schermtijd langer bij je instellingen.'),
          document.fullscreenEnabled ? schakel('Verberg de balken van je browser', !!document.fullscreenElement, function (aan) { (aan ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(function () {}).then(function () { teken(); }); }, 'vol') : null,
          el('p', { class: 'klein' }, 'Gaat je scherm op slot of sluit je de app, dan hoor je niets. De tijd loopt wel door: zodra je terug bent, zie je meteen wat klaar is.'),
          el('p', { class: 'klein alleen-breed' }, 'Met de pijltjes bekijk je een andere stap. De spatiebalk zet de gekozen timer op pauze.'))));
    }

    // ---------- Het einde ----------

    function boeking() { const x = soorten.bereidingId(week(), plekVan()); const r = blad.stand.records.get(x); return r && !r.verwijderd ? r : null; }
    function week() { return s.week || datum.maandagVan(app.vandaag()); }
    function plekVan() { return s.plek || 'los-' + s.id; }
    function slotblad() {
      const open_ = s.taken.filter(function (x) { return !x.af; });
      const b = boeking();
      return el('section', { class: 'kook-stap kook-slot' },
        el('h3', { id: 'kook-stap', tabindex: '-1' }, b ? 'Eet smakelijk' : open_.length ? 'Ben je klaar?' : 'Alles is klaar'),
        b ? [el('p', { class: 'kook-tekst' }, s.naam + ' staat als gekookt in je historie. Je voorraad is bijgewerkt.'), FE.schermen.beoordeling ? FE.schermen.beoordeling.blok(app, b, teken) : null]
          : [open_.length ? el('p', { class: 'kook-tekst' }, 'Nog niet afgevinkt: ' + open_.map(function (x) { return x.naam.toLowerCase(); }).join(', ') + '.') : el('p', { class: 'kook-tekst' }, 'Kijk nog even na wat je gebruikte en hoeveel porties je maakte. Daarna gaat het één keer van je voorraad af.'),
            s.taken.length ? null : el('p', null, 'Dit recept heeft geen stappen. Je kunt hiernaast wel timers zetten.')]);
    }
    function slotvoet() {
      if (boeking()) return voetbalkEinde(knop('Sluit', 'hoofd', klaarMee, { 'data-focus': 'hoofd' }));
      return voetbalkEinde(knop('Gekookt', 'hoofd', function () {
        FE.schermen.aankoop.koken(app, week(), plekVan(), function () { s = Object.assign({}, s, { geboekt: nu(), timers: s.timers.map(function (x) { return K.actief(x) ? Object.assign({}, x, { staat: 'gestopt', eind: null, rest: null }) : x; }) }); bewaar(); teken(); },
          { porties: s.porties, recept: s.plek ? null : s.recept });
      }, { 'data-focus': 'hoofd' }), knop('Stop zonder te boeken', 'tekst', function () {
        levend(function (w) { return { titel: 'Stoppen met koken?', delen: [el('p', null, 'Je stappen en timers verdwijnen. Er gaat niets van je voorraad af.'), el('div', { class: 'knoppen' }, knop('Stop', 'hoofd', function () { w.sluit(); klaarMee(); }), knop('Blijf koken', '', function () { w.sluit(); }))] }; });
      }, { 'data-focus': 'bij' }));
    }
    function voetbalkEinde(hoofd, bij) {
      const v = voetbalk(hoofd, bij);
      if (boeking()) v.querySelectorAll('.kook-pijl').forEach(function (x) { x.remove(); });
      return v;
    }

    /** Voor de balk bovenaan de app, als je even weg bent uit de kookstand. */
    function stand() {
      if (!s || d || blad !== app.blad()) return null;
      const t = nu();
      const l = s.timers.filter(K.actief).sort(function (a, b) { return K.rest(a, t) - K.rest(b, t); });
      const af = l.find(function (x) { return K.afgegaan(x, t); });
      const x = l.find(function (y) { return y.staat === 'loopt'; });
      return { let_op: !!af, tekst: af ? af.naam + ' is klaar.' : 'Je kookt ' + s.naam.charAt(0).toLowerCase() + s.naam.slice(1) + '.' + (x ? ' ' + x.naam + ' is klaar om ' + kloktijd(x.eind) + '.' : '') };
    }

    return { begin, open, lees, stand, bezigMet: function (w, p) { return !!s && s.week === w && s.plek === p; }, sessie: function () { return s; } };
  }

  /** De knop "Start met koken", of "Verder koken" als je hier al mee bezig bent. */
  function startknop(app, o, soort, focus, voor) {
    return knop(app.kook.bezigMet(o.week || null, o.plek || null) && o.plek ? 'Verder koken' : 'Start met koken', soort, function () { if (voor) voor(); app.kook.begin(o); }, { 'data-focus': focus, 'data-kook': o.plek || 'los', 'aria-label': null });
  }

  FE.schermen.kookstand = { maak, startknop, kloktijd, duur, momentVan };
})(FE);
