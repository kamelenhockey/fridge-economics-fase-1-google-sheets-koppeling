/* Het paneel "Mijn prioriteiten": zeven onafhankelijke regelaars. Schuiven verandert alleen het voorstel, nooit je week. */
(function (FE) {
  'use strict';

  const { geld } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { wensen, uitleg, week: W } = FE.plan;
  const { weekmenu } = FE.gegevens;

  function maak(app, v) {
    const regelaars = {};
    const waarden = {};
    const p = { open: false };

    const profielen = el('div', { class: 'profielen', role: 'group', 'aria-label': 'Weekprofiel kiezen' });
    const stand = el('p', { class: 'live', role: 'status' });
    const naam = el('p', { class: 'klein', id: 'profielnaam' });

    function nu() { return v.concept || v.basis().standen; }
    /** Alleen de aangeraakte regelaar krijgt een andere stand. De rest blijft precies staan. */
    function schuif(id, waarde, losgelaten) {
      const s = Object.assign({}, nu());
      if (s[id] === waarde && !losgelaten) return;
      s[id] = waarde;
      v.schuif(s, losgelaten);
    }

    const rijen = wensen.DOELEN.map(function (d) {
      const r = regelaars[d.id] = el('input', { type: 'range', min: '0', max: '100', step: '5', id: 'prio-' + d.id, 'aria-describedby': 'uitleg-' + d.id,
        oninput: function () { schuif(d.id, Number(r.value), false); }, onchange: function () { schuif(d.id, Number(r.value), true); } });
      waarden[d.id] = el('output', { for: 'prio-' + d.id });
      return el('div', { class: 'prioriteit', 'data-doel': d.id }, el('label', { for: 'prio-' + d.id }, d.naam), waarden[d.id], r, el('p', { id: 'uitleg-' + d.id }, d.uitleg));
    });

    p.el = el('section', { class: 'prioriteiten', id: 'prioriteiten', 'aria-labelledby': 'prioriteiten-titel', hidden: true },
      el('div', { class: 'prioriteiten-kop' }, el('h2', { id: 'prioriteiten-titel' }, 'Wat telt deze week?'), naam), stand, profielen,
      el('p', { class: 'schaaluitleg', 'aria-hidden': 'true' }, el('span', null, 'Speelt geen rol'), el('span', null, 'Heel belangrijk')),
      el('div', { class: 'regelaars' }, rijen),
      el('div', { class: 'knoppen' },
        knop('Bewaar als standaard', '', async function () {
          const s = nu();
          if (await app.wijzig(function (blad) { return bewaarAls(blad, s); })) toast('Bewaard als jouw standaard voor nieuwe weken');
        }, { 'data-focus': 'prio-standaard' }),
        knop('Herstel', '', function () { v.concept = null; v.schuif(v.basis().standen, true); }, { 'data-focus': 'prio-herstel' }),
        knop('Annuleren', '', function () { p.sluit(); }, { 'data-focus': 'prio-annuleren' })));

    async function bewaarAls(blad, s) { const l = weekmenu.zetProfiel(blad.stand, { prioriteiten: s }); if (l.length) await blad.voerUit(l); }

    p.wissel = function () { if (p.open) p.sluit(); else p.start(); };
    p.start = function () { p.open = true; p.el.hidden = false; if (!v.actief) v.bereid(); app.toon(); regelaars.kosten.focus({ preventScroll: true }); if (p.el.getBoundingClientRect().top > innerHeight / 3) p.el.scrollIntoView({ block: 'start' }); };
    /** Annuleren: niets van het schuiven blijft over. */
    p.sluit = function () { p.klap(); v.sluitPaneel(); };
    p.klap = function () { p.open = false; p.el.hidden = true; };

    p.toon = function (b) {
      p.el.hidden = !p.open;
      if (!p.open) return;
      const s = nu();
      wensen.DOELEN.forEach(function (d) {
        const w = String(s[d.id]);
        if (regelaars[d.id].value !== w) regelaars[d.id].value = w;
        regelaars[d.id].style.setProperty('--deel', w + '%');
        regelaars[d.id].setAttribute('aria-valuetext', w + ' van 100' + (w === '0' ? ', speelt geen rol' : ''));
        if (waarden[d.id].textContent !== w) waarden[d.id].textContent = w;
      });
      const gekozen = wensen.profielVan(s, b.standaard);
      naam.textContent = wensen.soort(s) === 'geen' ? 'Geen voorkeuren, laagste kassaprijs eerst' : gekozen;
      profielen.replaceChildren.apply(profielen, wensen.PROFIELEN.map(function (x) {
        const st = x.standen || b.standaard;
        return el('button', { type: 'button', 'aria-pressed': String(gekozen === x.naam), 'data-focus': 'profiel-' + x.id, title: wensen.DOELEN.map(function (d) { return d.kort + ' ' + st[d.id]; }).join(', '), onclick: function () { v.schuif(Object.assign({}, st), true); } }, x.naam);
      }));
      const regels = live(b);
      stand.replaceChildren(el('strong', null, regels[0]), regels[1] ? el('span', null, regels[1]) : '');
    };

    /** Twee regels die tijdens slepen in beeld blijven: het bedrag en de belangrijkste wissels. */
    function live(b) {
      if (!b.plan) return ['Plan eerst je week. Je standen gelden dan meteen.'];
      const a = v.actief;
      if (!a) return [v.bezig ? 'We rekenen verschillende weekmenu’s door…' : 'Schuif en zie meteen wat er verandert.'];
      if (a.status === 'geen') return ['Geen passend menu gevonden.'];
      if (!a.wissels.length) return ['Hetzelfde menu blijft het beste' + (a.cijfers.volledig ? ': ' + geld.alsEuro(a.cijfers.cent) : '') + '.'];
      const anders = uitleg.verschillen(a.cijfers, b.cijfers).filter(function (x) { return x.code !== 'kosten'; }).slice(0, 2).map(function (x) { return x.tekst; });
      const n = a.wissels.length;
      return [(a.cijfers.volledig ? geld.alsEuro(a.cijfers.cent) + (b.cijfers.volledig ? ' in plaats van ' + geld.alsEuro(b.cijfers.cent) : '') : 'Nog geen totaal') + (anders.length ? ', ' + anders.join(', ') : '') + '.',
        a.wissels.slice(0, 2).map(function (w) { return W.naamVan(w.id) + ' wordt ' + w.naar.toLowerCase(); }).join(', ').replace(/^./, function (c) { return c.toUpperCase(); }) + (n > 2 ? ', en nog ' + (n - 2) + (n === 3 ? ' wissel' : ' wissels') : '') + '.'];
    }
    return p;
  }

  FE.schermen.prioriteiten = { maak };
})(FE);
