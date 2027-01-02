/* De week instellen: welke maaltijden, op welke dagen, met hoeveel personen. Pas "Toepassen" verandert je weekmenu. */
(function (FE) {
  'use strict';

  const { datum, ids } = FE.kern;
  const { el, knop, toast } = FE.schermen.dom;
  const { stapper, keuzerij, schakel, lijst, levend } = FE.schermen.velden;
  const { week: W, wensen } = FE.plan;
  const { weekmenu } = FE.gegevens;
  const SNEL = [['week', 'Hele week', W.DAGEN, W.SOORTEN], ['werk', 'Werkdagen', W.DAGEN.slice(0, 5), W.SOORTEN], ['avond', 'Alleen avondeten', W.DAGEN, ['diner']]];
  const AVONDEN = { 3: ['ma', 'wo', 'vr'], 5: ['ma', 'di', 'wo', 'do', 'vr'], 7: W.DAGEN };

  function open(app) {
    const v = app.voorstel;
    const b = v.basis();
    if (v.actief) v.terug();
    let plan = b.plan || weekmenu.nieuw(b.stand, b.week);
    const oud = plan;
    const extraKoken = new Set(); // gekookte porties die je toch wilt houden
    const plek = weekmenu.lunchplek(b.ctx.profiel);
    let wegVraag = false;
    const vorige = weekmenu.lees(b.stand, datum.verschuif(b.week, -7));

    function voorbij(id) { return W.datumVan(b.week, id) < b.vandaag; }
    function eet(id) { const m = W.moment(plan, id); return m.wat === 'maken' || m.wat === 'rest'; }
    /** Uitzetten bewaart het gekozen gerecht. Zet je de maaltijd weer aan, dan staat het er nog. */
    function zet(id, aan) {
      if (voorbij(id) || eet(id) === aan) return;
      const was = W.moment(oud, id);
      if (!aan) { plan = W.zet(plan, id, { wat: 'over' }); return; }
      plan = W.zet(plan, id, was.wat === 'maken' || was.wat === 'rest' ? { wat: was.wat } : Object.assign({ wat: 'maken', van: null }, W.soortVan(id) === 'lunch' && !was.recept ? plek : null));
    }
    function alles(dagen, soorten) { W.IDS.forEach(function (id) { zet(id, dagen.indexOf(id.slice(0, 2)) !== -1 && soorten.indexOf(W.soortVan(id)) !== -1); }); }

    levend(function (w) {
      const klaar = function (f) { return function (x) { f(x); w.teken(); }; };
      const t = W.telling(plan);
      const kop = el('tr', null, el('th', { scope: 'col' }, 'Dag'), W.SOORTEN.map(function (s) {
        const plekken = W.DAGEN.map(function (d) { return d + '-' + s; }).filter(function (id) { return !voorbij(id); });
        const aan = plekken.some(eet);
        return el('th', { scope: 'col' }, el('button', { type: 'button', class: 'soortknop', 'aria-pressed': String(aan), 'data-focus': 's-' + s, disabled: !plekken.length, 'aria-label': W.SOORTNAAM[s] + (aan ? ' voor de hele week uitzetten' : ' voor de hele week aanzetten'),
          onclick: function () { plekken.forEach(function (id) { zet(id, !aan); }); w.teken(); } }, W.SOORTNAAM[s]));
      }));
      const rijen = W.DAGEN.map(function (d, i) {
        const dag = datum.verschuif(b.week, i);
        return el('tr', null, el('th', { scope: 'row' }, datum.dagnaam(dag)), W.SOORTEN.map(function (s) {
          const id = d + '-' + s;
          const m = W.moment(plan, id);
          return el('td', null, el('input', { type: 'checkbox', checked: eet(id), disabled: voorbij(id), 'aria-label': datum.dagnaam(dag) + ' ' + W.SOORTNAAM[s].toLowerCase() + ' thuis eten', 'data-focus': 'v-' + id, onchange: function (e) { zet(id, e.target.checked); w.teken(); } }),
            m.wat === 'elders' ? el('small', null, 'elders') : eet(id) && m.eters != null ? el('small', null, m.eters + ' p.') : null);
        }));
      });
      // Een restje dat je uitzet: kook je de porties nog?
      const los = W.IDS.filter(function (id) { const a = W.moment(oud, id); return a.wat === 'rest' && a.van && !eet(id) && eet(a.van) && W.moment(plan, a.van).wat === 'maken'; });
      const kwijt = W.IDS.filter(function (id) { const m = W.moment(plan, id); return m.wat === 'rest' && m.van && !eet(m.van); });
      const avonden = W.DAGEN.filter(function (d) { return eet(d + '-diner'); }).length;
      return { titel: 'Week ' + datum.weeknummer(b.week).week + ' instellen', delen: [
        el('div', { class: 'blok' }, el('h3', null, 'Snel kiezen'), el('div', { class: 'knoppen' }, SNEL.map(function (s) {
          const past = W.IDS.every(function (id) { return voorbij(id) || eet(id) === (s[2].indexOf(id.slice(0, 2)) !== -1 && s[3].indexOf(W.soortVan(id)) !== -1); });
          return el('button', { type: 'button', class: 'knop keuzeknop', 'aria-pressed': String(past), 'data-focus': 'snel-' + s[0], onclick: function () { alles(s[2], s[3]); w.teken(); } }, s[1]);
        }))),
        el('div', { class: 'blok' }, el('h3', null, 'Hoeveel avonden?'), keuzerij('Aantal avonden', [['3', '3 avonden'], ['5', '5 avonden'], ['7', '7 avonden']], AVONDEN[avonden] && AVONDEN[avonden].every(function (d) { return eet(d + '-diner'); }) ? String(avonden) : null,
          klaar(function (n) { W.DAGEN.forEach(function (d) { zet(d + '-diner', AVONDEN[n].indexOf(d) !== -1); }); }), 'avonden')),
        el('div', { class: 'blok' }, el('h3', null, 'Of tik de maaltijden zelf aan'), el('table', { class: 'weekvakken' }, el('thead', null, kop), el('tbody', null, rijen))),
        el('p', { class: 'telling', role: 'status', id: 'instel-telling' }, t.eetmomenten + (t.eetmomenten === 1 ? ' eetmoment' : ' eetmomenten') + ' en ' + t.porties + (t.porties === 1 ? ' portie' : ' porties') + '.'),
        el('div', { class: 'rijtje' }, el('h3', null, 'Hoeveel personen eten meestal mee?'), stapper('Gebruikelijk aantal personen', plan.eters, 1, 12, klaar(function (n) { plan = Object.assign({}, plan, { eters: n }); }), 'eters'),
          el('p', { class: 'klein' }, 'Maaltijden waar je zelf een ander aantal koos, blijven zoals ze zijn.')),
        lijst('Kookzin deze week', [['', 'Zoals bij mijn smaak & keuken: ' + wensen.KOOKZIN[b.ctx.profiel.kookzin].naam.toLowerCase()]].concat(Object.keys(wensen.KOOKZIN).map(function (k) { return [k, wensen.KOOKZIN[k].naam + ', ' + wensen.KOOKZIN[k].uitleg.toLowerCase()]; })), plan.kookzin || '', klaar(function (x) { plan = Object.assign({}, plan, { kookzin: x || null }); }), 'kookzin'),
        los.map(function (id) { const a = W.moment(oud, id); const n = W.eters(oud, a);
          return el('div', { class: 'kader' }, el('p', null, 'Voor ' + W.naamVan(id) + ' kookte je ' + W.naamVan(a.van) + ' ' + n + (n === 1 ? ' portie' : ' porties') + ' extra.'), schakel('Toch blijven meekoken', extraKoken.has(id), klaar(function (x) { if (x) extraKoken.add(id); else extraKoken.delete(id); }), 'houd-' + id)); }),
        kwijt.map(function (id) { return el('p', { class: 'kader waarschuwing' }, W.naamVan(id).replace(/^./, function (c) { return c.toUpperCase(); }) + ' is een restje van ' + W.naamVan(W.moment(plan, id).van) + '. Dat kook je dan niet meer.'); }),
        el('div', { class: 'knoppen' }, knop('Toepassen', 'hoofd', async function () {
          let p = plan;
          extraKoken.forEach(function (id) { if (los.indexOf(id) === -1) return; const van = W.moment(oud, id).van; p = W.zet(p, van, { extra: (W.moment(p, van).extra || 0) + W.eters(oud, W.moment(oud, id)) }); });
          w.sluit();
          if (ids.stabiel(p) === ids.stabiel(b.plan)) return;
          if (!Object.keys(p.momenten).length) return;
          if (!(await v.bewaar(p, { tekst: 'Week ingesteld' }))) return;
          if (v.basis().fouten.some(function (f) { return f.code === 'gerecht'; })) v.vulAan();
        }, { 'data-focus': 'toepassen' }), knop('Annuleren', '', function () { w.sluit(); })),
        vorige ? knop('Neem vorige week over', 'tekst', async function () {
          w.sluit();
          if (await v.bewaar(Object.assign({}, vorige, { week: b.week, momenten: Object.assign({}, leeg(plan), vorige.momenten) }), { standen: weekmenu.standen(b.stand, vorige.week), tekst: null })) toast('Vorige week overgenomen, ook je prioriteiten', 'Ongedaan maken', v.ongedaan);
        }) : null,
        b.plan ? (wegVraag ? el('div', { class: 'kader waarschuwing' }, el('p', null, 'Het weekmenu van week ' + datum.weeknummer(b.week).week + ' verdwijnt, ook op je andere gekoppelde apparaten. Je voorraad, budget en eigen boodschappen blijven.'),
          el('div', { class: 'knoppen' }, knop('Ja, verwijder', 'hoofd', function () { w.sluit(); v.verwijder(); }), knop('Nee, bewaar', '', function () { wegVraag = false; w.teken(); })))
          : knop('Verwijder dit weekmenu', 'tekst', function () { wegVraag = true; w.teken(); }, { 'data-focus': 'weg' })) : null
      ] };
    }, { klasse: 'breed' });
    function leeg(p) { return Object.keys(p.momenten).reduce(function (u, id) { u[id] = Object.assign({}, W.LEEG); return u; }, {}); }
  }

  FE.schermen.weekinstellen = { open };
})(FE);
