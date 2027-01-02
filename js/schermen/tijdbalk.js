/* De tijdlijn onder de koelkast: dag, moment, afspelen en terug naar nu. Kiest alleen waar je naar kijkt. */
(function (FE) {
  'use strict';

  const { el, knop } = FE.schermen.dom;
  const { datum } = FE.kern;
  const { DAGEN, STAPPEN, KLOK } = FE.plan.tijdlijn;
  const NAAM = { boodschappen: 'Boodschappen', ontbijt: 'Ontbijt', lunch: 'Lunch', diner: 'Avondeten' };
  const VOOR = { boodschappen: 'na de boodschappen', ontbijt: 'vóór het ontbijt', lunch: 'vóór de lunch', diner: 'vóór het koken', eind: 'aan het einde van de week' };
  const TEMPO = 1500;
  const hoofd = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };

  /** o: { kies(id | null), opTeken() } */
  function maak(app, o) {
    let T = null;
    let nu = null;        // het gekozen moment
    let klok = null;      // speelt hij af?
    let voorstel = false;

    const speel = el('button', { type: 'button', class: 'knop rond speel', 'data-focus': 'speel', onclick: function () { if (klok) stop(); else start(); } });
    const label = el('p', { class: 'tijdlabel', role: 'status' });
    const terug = knop('Terug naar nu', 'tekst', function () { stop(); zet(null); speel.focus(); }, { 'data-focus': 'naar-nu' });
    const rest = knop('Optimaliseer restanten', 'klein-knop', function () { stop(); app.voorstel.restanten(); app.naarVoorstel(); }, { 'data-focus': 'restanten' });
    const dagen = el('div', { class: 'tijddagen', role: 'group', 'aria-label': 'Dag van de tijdlijn' });
    const stappen = el('div', { class: 'tijdstappen', role: 'group', 'aria-label': 'Moment van de dag' });
    const wortel = el('div', { class: 'tijdbalk', role: 'group', 'aria-label': 'Tijdlijn van je voorraad' }, el('div', { class: 'tijdkop' }, speel, label, terug), dagen, stappen, rest);

    function zet(id) { nu = id; o.kies(id); }
    function kiesMoment(id) { stop(); zet(id); }

    /** Waar sta je? "Vrijdag 18.00, verwacht vóór het koken" */
    function tekst(m, soort) {
      if (!m) return ['Nu', 'wat er echt ligt'];
      const geweest = T.geweest(m);
      return [hoofd(datum.dagnaam(m.datum)) + ' ' + KLOK[m.stap], (soort === 'geen' ? 'geen gegevens' : geweest ? 'zo was het' : 'verwacht') + (soort === 'geen' ? '' : ' ' + VOOR[m.stap])];
    }

    // ---------- Afspelen ----------

    function start() {
      const l = T.haltes().filter(function (m) { return !T.geweest(m); });
      if (!l.length) return;
      const i = nu ? l.findIndex(function (m) { return m.id === nu; }) : -1;
      const volgende = function (n) {
        if (n >= l.length) { stop(); return; }
        zet(l[n].id);
        klok = setTimeout(function () { volgende(n + 1); }, TEMPO);
      };
      klok = setTimeout(function () {}, 0);
      volgende(i === -1 || i === l.length - 1 ? 0 : i + 1);
      toonSpeel();
    }
    function stop() { clearTimeout(klok); klok = null; toonSpeel(); }
    function toonSpeel() {
      const aan = !!klok;
      speel.classList.toggle('bezig', aan);
      speel.setAttribute('aria-label', aan ? 'Pauze' : 'Speel de week af');
      speel.title = aan ? 'Pauze' : 'Speel de week af';
    }

    // ---------- Tekenen ----------

    function toon(b, lijn, moment, a) {
      T = lijn;
      nu = moment;
      voorstel = !!a;
      const m = moment ? T.zoek(moment) : null;
      const soort = moment ? T.stand(moment).soort : 'nu';
      const t = tekst(m, soort);
      if (label.textContent !== t[0] + (t[1] ? ', ' + t[1] : '')) label.replaceChildren(el('strong', null, t[0]), el('span', { class: 'alleen-lezer' }, ', '), el('span', null, t[1]));
      wortel.dataset.soort = soort;
      terug.hidden = !moment;
      rest.hidden = !!v() || !app.voorstel.tePlannen(b);
      rest.disabled = app.voorstel.bezig;
      speel.disabled = !T.haltes().some(function (x) { return !T.geweest(x); });
      toonSpeel();
      const basis = m || T.nu;
      dagen.replaceChildren.apply(dagen, DAGEN.map(function (d, i) {
        const dag = datum.verschuif(b.week, i);
        const er = T.momenten.some(function (x) { return x.dag === d && x.stap !== 'eind' && T.bij(x).length; });
        const aan = !!m && m.dag === d;
        return el('button', { type: 'button', 'aria-pressed': String(aan), 'data-focus': 'tijd-' + d, 'data-tijddag': d, class: (dag === b.vandaag ? 'vandaag ' : '') + (er ? 'gebeurt' : ''), 'aria-label': datum.lang(dag) + (dag === b.vandaag ? ', vandaag' : ''),
          onclick: function () { kiesMoment(d + '-' + (basis && basis.stap !== 'eind' ? basis.stap : 'diner')); } }, el('span', null, d), el('b', null, String(Number(dag.slice(8)))));
      }));
      stappen.replaceChildren.apply(stappen, STAPPEN.map(function (s) {
        const d = m ? m.dag : (DAGEN.find(function (x, i) { return datum.verschuif(b.week, i) === b.vandaag; }) || 'ma');
        const x = T.zoek(d + '-' + s);
        const l = T.bij(x);
        const klaar = l.length > 0 && l.every(function (e) { return e.bevestigd; });
        return el('button', { type: 'button', 'aria-pressed': String(!!m && m.id === x.id), 'data-focus': 'stap-' + s, 'data-stap': s, class: l.length ? 'gebeurt' + (klaar ? ' klaar' : '') : 'niets', 'aria-label': NAAM[s] + (l.length ? ', ' + l.map(function (e) { return e.naam; }).slice(0, 2).join(' en ') + (klaar ? ', gedaan' : ', verwacht') : ', niets gepland'),
          onclick: function () { kiesMoment(x.id); } }, NAAM[s]);
      }));
    }
    function v() { return app.voorstel.actief; }

    /** Op de telefoon kun je ook vegen: naar links is verder, naar rechts terug. */
    function veegbaar(vlak) {
      let begin = null;
      vlak.addEventListener('touchstart', function (e) { begin = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
      vlak.addEventListener('touchend', function (e) {
        if (!begin) return;
        const dx = e.changedTouches[0].clientX - begin.x;
        const dy = e.changedTouches[0].clientY - begin.y;
        begin = null;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        stap(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
    function stap(n) {
      if (!T) return;
      const l = T.momenten.filter(function (m) { return !T.geweest(m) || nu; });
      const i = nu ? T.momenten.findIndex(function (m) { return m.id === nu; }) : -1;
      const begin = T.nu ? T.momenten.indexOf(T.nu) : T.momenten.length - 1;
      const k = nu ? i + n : n > 0 ? begin : begin - 1;
      if (nu && n < 0 && T.nu && i === begin) { kiesMoment(null); return; }
      if (l.length && T.momenten[k]) kiesMoment(T.momenten[k].id);
    }

    return { el: wortel, toon: toon, stop: stop, zet: function (id) { stop(); zet(id); }, stap: stap, veegbaar: veegbaar, tekst: tekst, speelt: function () { return !!klok; } };
  }

  FE.schermen.tijdbalk = { maak, NAAM, VOOR, KLOK };
})(FE);
