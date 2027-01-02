/*
  De zeven regelaars op het tabblad "Prioriteiten". Laat je los, dan zijn ze bewaard: voor elke week, of alleen voor de week waar je in staat.
  Je weekmenu zelf verandert hier nooit. Je krijgt alleen een voorstel, en dat pas je toe op het tabblad "Weekmenu".
*/
(function (FE) {
  'use strict';

  const { geld, datum } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { wensen, uitleg } = FE.plan;
  const { weekmenu } = FE.gegevens;
  const RUST = 350; // met de pijltjestoetsen zet je snel tien stapjes: dat bewaren we in één keer

  function maak(app, opTeken) {
    const v = app.voorstel;
    const regelaars = {};
    const waarden = {};
    let klok = null;
    let los = null;    // de week die je nu apart zet, ook zolang hij nog gelijk is aan de rest
    let bezigMet = null;

    const naam = el('p', { class: 'klein', id: 'profielnaam' });
    const profielen = el('div', { class: 'profielen', role: 'group', 'aria-label': 'Snel instellen' });
    const geldig = el('div', { class: 'geldt' });
    const onder = el('div', { class: 'knoppen' });

    /** Hoort bij deze week een eigen stand? Een week die voorbij is of waar nog niets in staat, heeft die niet: dan zet je je gewone prioriteiten. */
    function eigen(b) { return !!b.plan && b.week >= datum.maandagVan(b.vandaag); }
    function apart(b) { return eigen(b) && (los === b.week || !wensen.gelijk(b.standen, b.standaard)); }
    function nu(b) { return v.concept || (eigen(b) ? b.standen : b.standaard); }

    /** Alleen de aangeraakte regelaar krijgt een andere stand. De rest blijft precies staan. */
    function schuif(s, losgelaten) {
      clearTimeout(klok);
      if (v.tePlannen(v.basis())) v.schuif(s, losgelaten); else { v.concept = s; opTeken(); }
      if (losgelaten) klok = setTimeout(bewaarNu, RUST);
    }
    function raak(id, waarde, losgelaten) {
      const s = Object.assign({}, nu(v.basis()));
      if (s[id] === waarde && !losgelaten) return;
      s[id] = waarde;
      schuif(s, losgelaten);
    }
    /** Bewaart wat je net hebt neergezet. Ook als je meteen naar een ander scherm gaat. */
    async function bewaarNu() {
      clearTimeout(klok);
      const s = v.concept;
      if (!s || s === bezigMet) return;
      bezigMet = s;
      const b = v.basis();
      const keuze = { week: b.week, vandaag: b.vandaag, apart: apart(b) };
      await v.zetStanden(function (stand) { return weekmenu.zetPrioriteiten(stand, s, keuze); });
      bezigMet = null;
      if (v.concept === s) v.concept = null; // ging het mis, dan laat de regelaar weer zien wat er echt bewaard is
      opTeken();
    }

    const rijen = wensen.DOELEN.map(function (d) {
      const r = regelaars[d.id] = el('input', { type: 'range', min: '0', max: '100', step: '5', id: 'prio-' + d.id, 'aria-describedby': 'uitleg-' + d.id,
        oninput: function () { raak(d.id, Number(r.value), false); }, onchange: function () { raak(d.id, Number(r.value), true); } });
      waarden[d.id] = el('output', { for: 'prio-' + d.id });
      return el('div', { class: 'prioriteit', 'data-doel': d.id }, el('label', { for: 'prio-' + d.id }, d.naam), waarden[d.id], r, el('p', { id: 'uitleg-' + d.id }, d.uitleg));
    });

    const vak = el('section', { class: 'prioriteiten', id: 'prioriteiten', 'aria-labelledby': 'prioriteiten-titel' },
      el('div', { class: 'prioriteiten-kop' }, el('h2', { id: 'prioriteiten-titel' }, 'Wat vind ik belangrijk?'), naam), profielen,
      el('p', { class: 'schaaluitleg', 'aria-hidden': 'true' }, el('span', null, 'Speelt geen rol'), el('span', null, 'Heel belangrijk')),
      el('div', { class: 'regelaars' }, rijen), geldig, onder);

    async function zetGewoon(stand, tekst) {
      await bewaarNu();
      const b = v.basis();
      const s = stand(b);
      los = null;
      if (!(await v.zetStanden(function (st) { return weekmenu.zetPrioriteiten(st, s.standen, { week: b.week, vandaag: b.vandaag, apart: s.apart }); }))) return;
      if (v.actief && v.actief.standen && !wensen.gelijk(v.actief.standen, v.basis().standen)) v.schuif(v.basis().standen, true); // het voorstel gaat mee
      v.concept = null;
      opTeken();
      toast(tekst);
    }

    function toonGeldig(b) {
      const week = 'week ' + datum.weeknummer(b.week).week;
      geldig.hidden = !eigen(b);
      if (geldig.hidden) return;
      geldig.classList.toggle('apart', apart(b));
      geldig.replaceChildren.apply(geldig, apart(b) ? [el('p', null, 'Dit geldt alleen voor ' + week + '. Daarna gelden je gewone prioriteiten weer.'),
        el('div', { class: 'knoppen' },
          knop('Laat dit voor elke week gelden', '', function () { zetGewoon(function (x) { return { standen: nu(x), apart: false }; }, 'Dit geldt nu voor elke week'); }, { 'data-focus': 'prio-elke' }),
          knop('Terug naar mijn gewone prioriteiten', 'tekst', function () { zetGewoon(function (x) { return { standen: x.standaard, apart: true }; }, 'Je gewone prioriteiten gelden weer'); }, { 'data-focus': 'prio-gewoon' }))]
        : [el('p', null, 'Dit geldt voor elke week. ', knop('Alleen ' + week + ' anders', 'tekst', async function () { await bewaarNu(); los = b.week; opTeken(); }, { 'data-focus': 'prio-apart' }))]);
    }

    function toon(b) {
      const s = nu(b);
      wensen.DOELEN.forEach(function (d) {
        const w = String(s[d.id]);
        if (regelaars[d.id].value !== w) regelaars[d.id].value = w;
        regelaars[d.id].style.setProperty('--deel', w + '%');
        regelaars[d.id].setAttribute('aria-valuetext', w + ' van 100' + (w === '0' ? ', speelt geen rol' : ''));
        if (waarden[d.id].textContent !== w) waarden[d.id].textContent = w;
      });
      const gekozen = wensen.profielVan(s);
      naam.textContent = wensen.soort(s) === 'geen' ? 'Geen voorkeuren, laagste kassaprijs eerst' : gekozen === 'Eigen mix' ? gekozen : ''; // anders zie je het al aan de knop
      profielen.replaceChildren.apply(profielen, wensen.PROFIELEN.map(function (x) {
        const st = x.standen || wensen.BEGIN;
        return el('button', { type: 'button', 'aria-pressed': String(gekozen === x.naam), 'data-focus': 'profiel-' + x.id, title: wensen.DOELEN.map(function (d) { return d.kort + ' ' + st[d.id]; }).join(', '), onclick: function () { schuif(Object.assign({}, st), true); } }, x.naam);
      }));
      toonGeldig(b);
      const kanTerug = isAnders(b, s);
      onder.hidden = !kanTerug;
      onder.replaceChildren.apply(onder, kanTerug ? [knop('Terug naar hoe het was', '', terug, { 'data-focus': 'prio-terug' })] : []);
    }

    /** Staat er nu iets anders dan voordat je begon te schuiven? Zette je alleen deze week apart, dan doet "Terug naar mijn gewone prioriteiten" al hetzelfde. */
    function isAnders(b, s) {
      const voor = v.standenVoor;
      if (!voor) return false;
      const week = voor.weken[b.week];
      if (apart(b) && week && wensen.gelijk(week, voor.standaard) && wensen.gelijk(voor.standaard, b.standaard)) return false;
      return !wensen.gelijk(voor.standaard, b.standaard) || !wensen.gelijk(eigen(b) && week ? week : voor.standaard, s);
    }
    /** Alles wat je net aan de regelaars veranderde, gaat in één keer terug. */
    async function terug() {
      await bewaarNu();
      const voor = v.standenVoor;
      los = null;
      if (!voor || !(await v.zetStanden(function (stand) { return weekmenu.zetPrioriteitenTerug(stand, voor); }))) return;
      v.standenVoor = null;
      v.terug();
      toast('Je prioriteiten staan weer zoals ze stonden');
    }

    /** Wat doet dit met je week? → [eerste regel, tweede regel of niets] */
    function gevolg(b) {
      const a = v.actief;
      if (!a) return ['We rekenen verschillende weekmenu’s door…'];
      if (a.status === 'geen') return ['Geen passend menu gevonden.'];
      if (!a.wissels.length) return ['Hetzelfde menu blijft het beste' + (a.cijfers.volledig ? ': ' + geld.alsEuro(a.cijfers.cent) : '') + '.', a.standen.kosten >= 60 && wensen.soort(a.standen) === 'mix' ? 'Zet Kosten laag houden lager, dan krijgt de rest meer ruimte.' : null];
      // Eerst wat beter wordt, dan wat je ervoor inlevert.
      const anders = (b.ctx.levering.live ? uitleg.lekkerder(a.cijfers, b.cijfers, b.ctx) : []).concat(uitleg.verschillen(a.cijfers, b.cijfers)).filter(function (x) { return x.code !== 'kosten'; });
      const regel = anders.filter(function (x) { return x.goed; }).slice(0, 2).concat(anders.filter(function (x) { return !x.goed; })).slice(0, 3).map(function (x) { return x.tekst; });
      const n = a.wissels.length;
      return [(a.cijfers.volledig ? geld.alsEuro(a.cijfers.cent) + (b.cijfers.volledig ? ' in plaats van ' + geld.alsEuro(b.cijfers.cent) : '') : 'Nog geen totaal') + '.',
        n + (n === 1 ? ' maaltijd' : ' maaltijden') + ' anders' + (regel.length ? ': ' + regel.join(', ') : '') + '.'];
    }

    return { el: vak, toon: toon, gevolg: gevolg, bewaarNu: bewaarNu, vergeet: function () { los = null; } };
  }

  FE.schermen.prioriteiten = { maak };
})(FE);
