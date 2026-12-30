/* Het weekscherm: week, budget en boodschappenlijst. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, samenvoegen } = FE.kern;
  const { el, knop, venster, toast } = FE.schermen.dom;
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

      const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.focus : null;
      $('lijst').replaceChildren.apply($('lijst'), w.regels.map(regel));
      if (focus) {
        const terug = document.querySelector('[data-focus="' + CSS.escape(focus) + '"]');
        if (terug) terug.focus({ preventScroll: true });
      }
      const menu = menuLijst(blad.stand, maandag);
      $('menu-lijst').replaceChildren.apply($('menu-lijst'), menu);
      $('lijst-titel').textContent = menu.length ? 'Zelf toegevoegd' : 'Boodschappen';
      $('lijst-leeg').textContent = menu.length ? 'Heb je nog iets anders nodig? Typ het hieronder.' : 'Nog niets op je lijst voor deze week. Typ hieronder wat je nodig hebt.';
      $('lijst-leeg').hidden = w.regels.length > 0;
      $('lijst-telling').textContent = w.regels.length ? w.afgevinkt + ' van ' + w.regels.length + ' afgevinkt' : '';
    }

    /** De twee winkellijsten van je weekmenu, uit de bon die bij het menu is bewaard. Op elk apparaat dezelfde regels. */
    function menuLijst(stand, week) {
      const l = FE.gegevens.weekmenu.winkellijsten(stand, week);
      if (!l.bon || (!l.bon.regels.length && !l.over.length)) return [];
      const h = FE.gegevens.weekmenu.huidigeBon(stand, week, app.vandaag(), app.levering());
      const uit = [];
      if (h && !h.actueel) uit.push(el('div', { class: 'menu-let' }, el('p', null, 'Je menu of voorraad is veranderd. Deze lijst hoort nog bij het vorige menu.'), knop('Werk bij', '', app.werkBonBij)));
      Object.keys(FE.kern.soorten.WINKELNAAM).forEach(function (w) {
        const regels = l[w];
        if (!regels.length) return;
        const klaar = regels.filter(function (r) { return r.gepakt >= r.aantal; }).length;
        uit.push(el('div', { class: 'briefje-kop' }, el('h2', null, FE.kern.soorten.WINKELNAAM[w]), el('p', null, klaar + ' van ' + regels.length + ' gepakt')),
          el('ul', { class: 'menuregels', 'data-winkel': w }, regels.map(function (r) { return menuRegel(week, r); })));
      });
      if (l.bon.ontbreekt.length) uit.push(el('p', { class: 'menu-let' }, 'Van ' + l.bon.ontbreekt.length + (l.bon.ontbreekt.length === 1 ? ' ingrediënt' : ' ingrediënten') + ' weten we nog geen prijs. Kijk bij Voorraad en bon.'));
      if (l.over.length) uit.push(el('div', { class: 'menu-let' }, el('p', null, 'Je vinkte ook af: ' + l.over.map(function (v) { return v.naam; }).join(', ') + '. Dat hoort niet meer bij je menu.')));
      return uit;
    }
    function menuRegel(week, r) {
      const id = 'mv-' + r.productId;
      const klaar = r.gepakt >= r.aantal;
      const vink = el('input', { type: 'checkbox', checked: klaar, 'data-focus': id, 'aria-label': r.naam + ' afvinken', onchange: function (e) {
        const aan = e.target.checked;
        app.wijzig(function (blad) { const l = FE.gegevens.weekmenu.zetVinkje(blad.stand, week, r, aan ? r.aantal : 0); return l.length ? blad.voerUit(l) : null; });
      } });
      const pakken = r.aantal === 1 ? hoeveelheid.alsTekst(r.inhoud) : r.aantal + ' keer ' + hoeveelheid.alsTekst(r.inhoud);
      return el('li', { class: 'regel' + (klaar ? ' klaar' : '') }, el('label', { class: 'vink' }, vink),
        el('p', { class: 'regel-tekst', onclick: function () { vink.click(); } }, el('strong', null, r.naam), el('span', null, pakken + (r.gepakt && !klaar ? ', nog ' + (r.aantal - r.gepakt) + ' pakken' : ''))),
        el('p', { class: 'regel-prijs getal' }, r.cent ? geld.alsEuro(r.cent) : 'gratis'));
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
            if (!Object.keys(velden).length || await app.wijzig(function (blad) { return blad.pasAan(r, velden); })) v.sluit();
          }
        },
        el('label', { class: 'veld' }, 'Product', naam),
        el('div', { class: 'velden' }, el('label', { class: 'veld' }, 'Hoeveelheid', aantal), el('label', { class: 'veld' }, 'Eenheid', eenheid)),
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
