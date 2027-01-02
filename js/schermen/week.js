/* Het weekscherm: week, budget en boodschappenlijst. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, samenvoegen, soorten } = FE.kern;
  const { el, knop, venster, toast } = FE.schermen.dom;
  const { administratie } = FE.gegevens;
  const WINKELKOP = { ah: FE.gegevens.overdracht.LINKS.ah.kop, jumbo: FE.gegevens.overdracht.LINKS.jumbo.kop };
  const $ = function (id) { return document.getElementById(id); };

  function eenheidKeuze(select, gekozen) {
    hoeveelheid.EENHEDEN.forEach(function (e) { select.append(el('option', { value: e }, e)); });
    select.value = gekozen || 'stuks';
    return select;
  }

  function maak(app) {
    let budgetBasis = [];     // wat de gebruiker zag toen het invulveld werd gevuld
    let budgetGetoond = '';

    function verschilVan(record, veld) {
      return record && record.verschillen.find(function (v) { return !veld || v.veld === veld; });
    }

    // ---------- Tonen ----------

    function toon() {
      const blad = app.blad();
      const maandag = app.maandag;
      const w = samenvoegen.week(blad.stand, maandag);
      const nu = datum.maandagVan(app.vandaag());

      $('week-titel').textContent = 'Week ' + datum.weeknummer(maandag).week;
      $('week-periode').textContent = datum.periode(maandag);
      $('week-nu').textContent = maandag === nu ? 'Deze week' : 'Naar deze week';
      $('week-nu').disabled = maandag === nu;
      if (maandag === nu) $('week-nu').setAttribute('aria-current', 'date'); else $('week-nu').removeAttribute('aria-current');

      const verschil = verschilVan(w.budget, 'budgetCent');
      const invoer = $('budget-invoer');
      invoer.parentElement.hidden = !!verschil;
      $('budget-verschil').hidden = !verschil;
      if (verschil) {
        $('budget-verschil').textContent = 'Kies: ' + verschil.opties.map(function (o) {
          return o.waarde == null ? 'leeg' : geld.alsEuro(o.waarde);
        }).join(' of ');
        $('budget-verschil').onclick = function () { FE.schermen.verschil.open(app); };
      }
      // Typt iemand net een bedrag, dan blijft dat staan. De basis blijft dan ook die van eerder.
      if (document.activeElement !== invoer || invoer.value === budgetGetoond) {
        budgetGetoond = geld.alsInvoer(w.budgetCent);
        invoer.value = budgetGetoond;
        budgetBasis = samenvoegen.basisVoor(w.budget, ['week', 'budgetCent']);
      }

      const terug = FE.schermen.dom.onthoudFocus();
      const zet = function (id, delen) { $(id).replaceChildren.apply($(id), [delen].flat(3).filter(Boolean)); };
      const { lijst, controle, overdracht, aankoop } = FE.schermen;
      // Wat je al kocht, staat bij "Al gekocht" en niet meer op je lijst.
      const al = administratie.gekochteLosse(blad.stand, maandag);
      const open = Object.assign({}, w, { regels: w.regels.filter(function (r) { return !al.has(r.recordId); }) });
      const los = open.regels.filter(function (r) { return !soorten.WINKELNAAM[r.velden.winkel]; });
      const menu = lijst.winkels(app, open, regel);
      const bedragen = lijst.bedragen(app);
      const gekocht = lijst.gekocht(app);
      const teKoop = open.regels.length || menu.some(function (x) { return x.dataset.winkeldeel; });
      zet('controle', controle.blok(app));
      zet('winkelkeuze', keuze(menu));
      zet('lijst-bon', [bedragen]);
      zet('menu-lijst', menu);
      $('lijst').replaceChildren.apply($('lijst'), los.map(regel));
      $('lijst-titel').textContent = menu.length ? 'Zelf toegevoegd' : 'Boodschappen';
      $('lijst-leeg').textContent = menu.length ? 'Heb je nog iets anders nodig? Typ het hieronder.' : gekocht ? 'Je lijst is leeg. Heb je nog iets nodig? Typ het hieronder.' : 'Nog niets op je lijst voor deze week. Typ hieronder wat je nodig hebt.';
      $('lijst-leeg').hidden = los.length > 0;
      $('lijst-telling').textContent = los.length ? los.filter(function (r) { return r.velden.afgevinkt; }).length + ' van ' + los.length + ' afgevinkt' : '';
      zet('lijst-onder', [teKoop ? el('section', { class: 'kassa', 'aria-label': 'Betaald?' }, el('p', null, 'Afvinken betekent: het ligt in je mandje. Heb je betaald? Bevestig dan je aankoop. Pas dan komt het in je voorraad.'), knop('Aankoop bevestigen', 'hoofd', function () { aankoop.kopen(app); }, { 'data-focus': 'kopen' })) : null,
        gekocht, el('div', { class: 'knoppen lijstknoppen' },
        teKoop ? knop('Afdrukken', '', function () { FE.schermen.afdruk.druk(app); }, { 'data-focus': 'afdrukken' }) : null,
        knop('Mijn weken', '', function () { FE.schermen.weken.open(app); }, { 'data-focus': 'mijn-weken' }))]);
      zet('meenemen', overdracht.blok(app));
      terug(document);
    }

    /** In de winkel wil je alleen die winkel zien. De keuze blijft bewaard als je even weggaat. */
    function keuze(menu) {
      const er = menu.filter(function (x) { return x.dataset.winkeldeel; });
      const nu = er.length > 1 ? app.winkelkeuze || '' : '';
      er.forEach(function (x) { x.hidden = !!nu && x.dataset.winkeldeel !== nu; });
      if (er.length < 2) return null;
      const open = function (x) { return er.filter(function (y) { return !x || y.dataset.winkeldeel === x; }).reduce(function (n, y) { return n + y.querySelectorAll('.regel:not(.klaar)').length; }, 0); };
      const rij = FE.schermen.velden.keuzerij('Welke winkel wil je zien?', ['ah', 'jumbo', ''].map(function (x) { return [x, [el('strong', null, x ? WINKELKOP[x] : 'Alles'), el('small', null, open(x) ? 'nog ' + open(x) : 'alles gepakt')]]; }), nu, app.zetWinkelkeuze, 'winkelkeuze');
      rij.classList.add('winkeltabs');
      return rij;
    }

    function regel(r) {
      const v = r.velden;
      const verschil = verschilVan(r);
      const id = 'v-' + r.recordId;
      const vink = el('input', {
        type: 'checkbox', id: id, checked: v.afgevinkt, 'data-focus': id, 'aria-label': v.naam + ' afvinken',
        onchange: function (e) {
          if (verschilVan(r, 'afgevinkt')) { e.target.checked = v.afgevinkt; FE.schermen.verschil.open(app); return; }
          app.wijzig(function (blad) { return blad.pasAan(r, { afgevinkt: e.target.checked }); });
        }
      });
      return el('li', { class: 'regel' + (v.afgevinkt ? ' klaar' : '') },
        el('label', { class: 'vink' }, vink),
        el('p', { class: 'regel-tekst', onclick: function () { vink.click(); } },
          el('strong', null, v.naam), el('span', null, hoeveelheid.alsTekst(v.hoeveelheid))),
        verschil
          ? knop('Kies', 'let-op', function () { FE.schermen.verschil.open(app); })
          : knop('Wijzig', 'stil', function () { pasRegelAan(r); }, { 'data-focus': 'w-' + r.recordId, 'aria-label': v.naam + ' wijzigen' }));
    }

    // ---------- Regel wijzigen ----------

    function pasRegelAan(r) {
      const h = r.velden.hoeveelheid;
      const naam = el('input', { value: r.velden.naam, maxlength: '120', autocomplete: 'off' });
      const aantal = el('input', { value: h ? hoeveelheid.getal(h.aantal) : '', inputmode: 'decimal', autocomplete: 'off' });
      const eenheid = eenheidKeuze(el('select'), h && h.eenheid);
      const winkel = el('select', null, [['', 'Nog geen winkel']].concat(Object.keys(soorten.WINKELNAAM).map(function (w) { return [w, soorten.WINKELNAAM[w]]; })).map(function (o) { return el('option', { value: o[0] }, o[1]); }));
      winkel.value = soorten.WINKELNAAM[r.velden.winkel] ? r.velden.winkel : '';
      const fout = el('p', { class: 'fout', role: 'alert' });
      venster('Boodschap wijzigen', function (v) {
        return el('form', {
          class: 'venster-inhoud', novalidate: true,
          onsubmit: async function (e) {
            e.preventDefault();
            const nieuw = naam.value.trim();
            const hoeveel = hoeveelheid.lees(aantal.value, eenheid.value);
            fout.textContent = !nieuw ? 'Vul een productnaam in.' : hoeveel.ok ? '' : hoeveel.fout;
            if (fout.textContent) return;
            const velden = {};
            if (nieuw !== r.velden.naam) velden.naam = nieuw;
            if (FE.kern.ids.stabiel(hoeveel.waarde) !== FE.kern.ids.stabiel(h)) velden.hoeveelheid = hoeveel.waarde;
            if ((winkel.value || null) !== (r.velden.winkel || null)) velden.winkel = winkel.value || null;
            if (!Object.keys(velden).length || await app.wijzig(function (blad) { return blad.pasAan(r, velden); })) v.sluit();
          }
        },
        el('label', { class: 'veld' }, 'Product', naam),
        el('div', { class: 'velden' }, el('label', { class: 'veld' }, 'Hoeveelheid', aantal), el('label', { class: 'veld' }, 'Eenheid', eenheid)),
        el('label', { class: 'veld' }, 'Winkel', winkel),
        fout,
        el('div', { class: 'knoppen' }, el('button', { class: 'knop hoofd' }, 'Bewaar'),
          knop('Verwijder', 'gevaar', async function () {
            if (!(await app.wijzig(function (blad) { return blad.verwijder(r); }))) return;
            v.sluit();
            toast(r.velden.naam + ' verwijderd', 'Zet terug', function () {
              app.wijzig(function (blad) { return blad.zetTerug(r.recordId); });
            });
          })));
      });
    }

    // ---------- Invoer ----------

    async function bewaarBudget() {
      const invoer = $('budget-invoer');
      if (invoer.value === budgetGetoond) { $('budget-fout').textContent = ''; return; }
      const r = geld.leesEuro(invoer.value);
      $('budget-fout').textContent = r.ok ? '' : r.fout;
      if (!r.ok) return;
      const oud = samenvoegen.week(app.blad().stand, app.maandag).budgetCent;
      budgetGetoond = invoer.value = geld.alsInvoer(r.cent);
      if (r.cent === oud) return;
      const basis = budgetBasis;
      if (await app.wijzig(function (blad) { return blad.zetBudget(app.maandag, r.cent, basis); })) {
        toast(r.cent == null ? 'Weekbudget leeggemaakt' : 'Weekbudget bewaard: ' + geld.alsEuro(r.cent));
      }
    }

    async function voegToe(e) {
      e.preventDefault();
      const naam = $('nieuw-naam').value.trim();
      const h = hoeveelheid.lees($('nieuw-aantal').value, $('nieuw-eenheid').value);
      $('nieuw-fout').textContent = !naam ? 'Typ eerst wat je nodig hebt.' : h.ok ? '' : h.fout;
      if ($('nieuw-fout').textContent) return;
      if (await app.wijzig(function (blad) { return blad.voegBoodschapToe(app.maandag, naam, h.waarde); })) {
        $('nieuw-naam').value = '';
        $('nieuw-aantal').value = '';
        $('nieuw-eenheid').value = 'stuks';
        $('nieuw-naam').focus();
        $('lijst').lastElementChild.scrollIntoView({ block: 'nearest' });
      }
    }

    eenheidKeuze($('nieuw-eenheid'));
    $('budget-invoer').addEventListener('change', bewaarBudget);
    $('budget').addEventListener('submit', function (e) { e.preventDefault(); $('budget-invoer').blur(); });
    $('toevoegen').addEventListener('submit', voegToe);
    $('week-terug').addEventListener('click', function () { app.kiesWeek(datum.verschuif(app.maandag, -7)); });
    $('week-verder').addEventListener('click', function () { app.kiesWeek(datum.verschuif(app.maandag, 7)); });
    $('week-nu').addEventListener('click', function () { app.kiesWeek(datum.maandagVan(app.vandaag())); });

    return { toon: toon, vergeetInvoer: function () { budgetGetoond = $('budget-invoer').value; $('budget-fout').textContent = ''; } };
  }

  FE.schermen.week = { maak };
})(FE);
