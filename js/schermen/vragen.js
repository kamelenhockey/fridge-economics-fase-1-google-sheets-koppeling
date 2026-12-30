/* De invulvensters voor je eigen voorraad, eetmomenten en prijzen. Eén vraag per venster. */
(function (FE) {
  'use strict';

  const { geld, datum, hoeveelheid, soorten } = FE.kern;
  const { el, knop, venster, toast } = FE.schermen.dom;
  const { passend, naarBasis } = FE.reken.eenheden;
  const { WINKELS, KAARTEN } = FE.reken.structuur;
  const { SOORTEN } = FE.reken.acties;
  const keuken = FE.gegevens.keuken;
  const invullen = FE.gegevens.invullen;
  const EENHEDEN = ['g', 'kg', 'ml', 'l', 'stuks'];
  let teller = 0;

  // ---------- Bouwstenen ----------

  function veld(label, invoer, uitleg) { return el('label', { class: 'veld' }, label, invoer, uitleg ? el('small', null, uitleg) : null); }
  function vink(label, aan, wissel) {
    return el('label', { class: 'schakelaar' }, el('input', { type: 'checkbox', checked: !!aan, onchange: wissel }), label);
  }
  function kies(opties, gekozen) {
    const s = el('select', null, opties.map(function (o) { return el('option', { value: o[0] }, o[1]); }));
    if (gekozen != null) s.value = gekozen;
    return s;
  }
  function getalveld(waarde, extra) { return el('input', Object.assign({ value: waarde == null ? '' : waarde, inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done' }, extra)); }

  /** Naam met suggesties, en een eenheid die past bij het gekozen ingrediënt. */
  function ingredientkeuze(app, eenheid) {
    const bekend = keuken.ingredienten(app.eigen.stand);
    const lijst = 'ingredienten-' + (++teller);
    const kiesEenheid = kies(EENHEDEN.map(function (e) { return [e, e]; }), eenheid || 'g');
    const naam = el('input', { maxlength: '120', autocomplete: 'off', list: lijst, autofocus: true, oninput: function () {
      const i = bekend.find(function (x) { return x.id === soorten.ingredientId(naam.value.trim()); });
      const mag = i ? passend(i.eenheid) : EENHEDEN;
      const nu = kiesEenheid.value;
      kiesEenheid.replaceChildren.apply(kiesEenheid, mag.map(function (e) { return el('option', { value: e }, e); }));
      kiesEenheid.value = mag.indexOf(nu) === -1 ? mag[0] : nu;
    } });
    return { naam: naam, eenheid: kiesEenheid, lijst: el('datalist', { id: lijst }, bekend.map(function (i) { return el('option', { value: i.naam }); })) };
  }

  /**
   * Een venster met velden. lees() geeft { fout } of { wijzigingen }.
   * o: { titel, velden, lees, klaar, wis: { tekst, wijzigingen, klaar }, verder }
   */
  function formulier(app, o) {
    const fout = el('p', { class: 'fout', role: 'alert' });
    let bezig = false;
    venster(o.titel, function (v) {
      const bewaar = async function (verder) {
        if (bezig) return; // twee keer tikken bewaart niet dubbel
        const r = o.lees();
        fout.textContent = r.fout || '';
        if (r.fout) return;
        bezig = true;
        const gelukt = !r.wijzigingen.length || await app.wijzig(function (blad) { return blad.voerUit(r.wijzigingen); });
        bezig = false;
        if (!gelukt) return;
        v.sluit();
        if (r.wijzigingen.length) toast(o.klaar || 'Bewaard');
        if (verder) o.verder();
      };
      return el('form', { class: 'venster-inhoud', novalidate: true, onsubmit: function (e) { e.preventDefault(); bewaar(false); } },
        o.velden, fout, el('div', { class: 'knoppen' }, el('button', { class: 'knop hoofd' }, 'Bewaar'),
          o.verder ? knop('Bewaar en volgende', '', function () { bewaar(true); }) : null,
          o.wis ? knop(o.wis.tekst, 'gevaar', async function () {
            if (await app.wijzig(function (blad) { return blad.voerUit(o.wis.wijzigingen()); })) { v.sluit(); toast(o.wis.klaar); }
          }) : null));
    });
  }

  // ---------- Voorraad ----------

  function voorraad(app, record, naamNu) {
    const v = record ? record.velden : null;
    const i = v ? keuken.ingredienten(app.eigen.stand).find(function (x) { return x.id === v.ingredientId; }) : null;
    const k = record ? null : ingredientkeuze(app);
    const eenheid = record ? kies(passend(i ? i.eenheid : v.begin.eenheid).map(function (e) { return [e, e]; }), v.begin.eenheid) : k.eenheid;
    const aantal = getalveld(v ? hoeveelheid.getal(v.begin.aantal) : '');
    const plaats = kies(Object.keys(soorten.PLAATSEN).map(function (p) { return [p, soorten.PLAATSEN[p]]; }), v ? v.plaats : 'voorraadkast');
    const dag = el('input', { type: 'date', value: v && v.gebruikVoor ? v.gebruikVoor : '' });
    formulier(app, {
      titel: record ? naamNu + ' in huis' : 'Zet in voorraad',
      velden: [k ? [veld('Wat heb je in huis?', k.naam), k.lijst] : null,
        el('div', { class: 'velden' }, veld('Hoeveel is er nu?', aantal), veld('Eenheid', eenheid)),
        el('div', { class: 'velden' }, veld('Waar ligt het?', plaats), veld('Gebruiken t/m', dag, 'Mag leeg blijven')),
        record ? null : el('p', { class: 'klein' }, 'Wegen is het zekerst. Een geopend pak vul je in met wat er nog in zit.')],
      lees: function () {
        const naam = k ? k.naam.value.trim() : naamNu;
        if (!naam) return { fout: 'Vul in wat je in huis hebt.' };
        const h = hoeveelheid.leesVoorraad(aantal.value);
        if (!h.ok) return { fout: h.fout };
        if (dag.validity.badInput) return { fout: 'Deze datum klopt niet.' };
        return { wijzigingen: invullen.voorraad(app.eigen.stand, { naam: naam, hoeveelheid: { aantal: h.aantal, eenheid: eenheid.value }, plaats: plaats.value, gebruikVoor: dag.value || null }, record, datum.vandaag()) };
      },
      klaar: 'Voorraad bewaard', verder: record ? null : function () { voorraad(app); },
      wis: record ? { tekst: 'Verwijder', klaar: naamNu + ' is uit je voorraad', wijzigingen: function () { return [invullen.weg(record)]; } } : null
    });
  }

  // ---------- Eetmomenten ----------

  function eetmoment(app, m) {
    const maandag = app.maandag;
    const vandaag = datum.vandaag();
    const dagen = [0, 1, 2, 3, 4, 5, 6].map(function (n) { return datum.verschuif(maandag, n); });
    const naam = el('input', { value: m ? m.naam : '', maxlength: '120', autocomplete: 'off', enterkeyhint: 'done', autofocus: true, placeholder: 'Bijvoorbeeld penne met tomatensaus' });
    const dag = kies(dagen.map(function (d) { return [d, datum.lang(d)]; }), m ? m.datum : dagen.find(function (d) { return d >= vandaag; }) || dagen[6]);
    const eters = getalveld(m ? m.eters : 2, { inputmode: 'numeric' });
    formulier(app, {
      titel: m ? 'Eetmoment wijzigen' : 'Nieuw eetmoment',
      velden: [veld('Wat eet je?', naam), el('div', { class: 'velden' }, veld('Dag', dag), veld('Aantal eters', eters)),
        m && m.ingredienten.length ? el('p', { class: 'klein' }, 'Eten er meer of minder mee, dan groeien de hoeveelheden mee.') : null],
      lees: function () {
        const n = Number(eters.value.trim());
        if (!naam.value.trim()) return { fout: 'Vul in wat je eet.' };
        if (!eters.value.trim() || !Number.isInteger(n) || n < 1 || n > 50) return { fout: 'Vul in hoeveel mensen er eten, van 1 tot 50.' };
        return { wijzigingen: invullen.eetmoment({ naam: naam.value.trim(), datum: dag.value, eters: n }, m ? m.record : null) };
      },
      klaar: 'Eetmoment bewaard',
      wis: m ? { tekst: 'Verwijder', klaar: m.naam + ' verwijderd', wijzigingen: function () { return invullen.wisEetmoment(m); } } : null
    });
  }

  function behoefte(app, m, regel) {
    const i = regel ? keuken.ingredienten(app.eigen.stand).find(function (x) { return x.id === regel.ingredientId; }) : null;
    const k = regel ? null : ingredientkeuze(app);
    const factor = m.eters && m.porties ? m.eters / m.porties : 1;
    const h = regel ? regel.hoeveelheid : null;
    const aantal = getalveld(h ? hoeveelheid.getal(h.aantal * factor) : '');
    const eenheid = regel ? kies(passend(i ? i.eenheid : h.eenheid).map(function (e) { return [e, e]; }), h.eenheid) : k.eenheid;
    formulier(app, {
      titel: regel ? (i ? i.naam : 'Ingrediënt') + ' voor ' + m.naam : 'Ingrediënt voor ' + m.naam,
      velden: [k ? [veld('Wat heb je nodig?', k.naam), k.lijst] : null,
        el('div', { class: 'velden' }, veld('Hoeveel' + (m.eters ? ' voor ' + m.eters : ''), aantal), veld('Eenheid', eenheid))],
      lees: function () {
        const naam = k ? k.naam.value.trim() : 'x';
        if (!naam) return { fout: 'Vul in wat je nodig hebt.' };
        const r = hoeveelheid.lees(aantal.value, eenheid.value);
        if (!r.ok) return { fout: r.fout };
        if (!r.waarde) return { fout: 'Vul in hoeveel je nodig hebt.' };
        return { wijzigingen: invullen.behoefte(app.eigen.stand, m, { naam: naam, hoeveelheid: r.waarde }, regel ? regel.record : null) };
      },
      klaar: 'Hoeveelheid bewaard', verder: regel ? null : function () { behoefte(app, m); },
      wis: regel ? { tekst: 'Verwijder', klaar: 'Ingrediënt verwijderd', wijzigingen: function () { return [invullen.weg(regel.record)]; } } : null
    });
  }

  // ---------- Prijzen en aanbiedingen ----------

  const ACTIEKEUZE = [
    ['geen', 'Geen aanbieding'], ['1+1', '1+1 gratis'], ['2+1', '2+1 gratis'], ['tweede-halve-prijs', 'Tweede halve prijs'],
    ['x-voor-y', 'Meer stuks voor één bedrag'], ['vaste-prijs', 'Tijdelijk een lagere prijs'], ['percentage', 'Korting in procenten'],
    ['verkoop', 'Bovenstaande prijs is al de actieprijs']
  ];

  function keuzeVan(actie, prijs) {
    if (prijs && prijs.soort === 'verkoop') return 'verkoop';
    if (!actie) return 'geen';
    const r = actie.velden.regel;
    if (r.soort !== 'gratis') return r.soort;
    return r.betaal === 1 && r.gratis === 1 ? '1+1' : r.betaal === 2 && r.gratis === 1 ? '2+1' : 'geen';
  }

  function prijs(app, i, winkel, record) {
    const stand = app.eigen.stand;
    const v = record ? record.velden : null;
    const oud = record ? stand.records.get(soorten.aanbiedingId(record.recordId)) : null;
    const actie = oud && !oud.verwijderd ? oud : null;
    const a = actie ? actie.velden : null;
    const inkoopdag = keuken.boodschappendag(stand, app.maandag, datum.vandaag());
    const kaart = Object.keys(KAARTEN).find(function (k) { return KAARTEN[k].winkel === winkel; });

    const naam = el('input', { value: v ? v.naam : i.naam, maxlength: '120', autocomplete: 'off' });
    const bedrag = getalveld(v && v.prijs ? geld.alsInvoer(v.prijs.cent) : '', { autofocus: true, placeholder: '0,00' });
    const per = kies([['verpakking', 'per pak'], ['kg', 'per kilo'], ['l', 'per liter'], ['stuk', 'per stuk']]
      .filter(function (p) { return p[0] === 'verpakking' || { kg: 'g', l: 'ml', stuk: 'stuks' }[p[0]] === i.eenheid; }), v && v.prijs ? v.prijs.per : 'verpakking');
    const inhoud = getalveld(v ? hoeveelheid.getal(v.inhoud.aantal) : '');
    const eenheid = kies(passend(i.eenheid).map(function (e) { return [e, e]; }), v ? v.inhoud.eenheid : i.eenheid);
    const soort = kies(ACTIEKEUZE, keuzeVan(a && actie, v && v.prijs));
    const r = a ? a.regel : {};
    const stuks = getalveld(r.stuks, { inputmode: 'numeric' });
    const actiebedrag = getalveld(r.cent ? geld.alsInvoer(r.cent) : '', { placeholder: '0,00' });
    const procent = getalveld(r.procent ? hoeveelheid.getal(r.procent) : '');
    const van = el('input', { type: 'date', value: a ? a.periode.van : inkoopdag });
    const tm = el('input', { type: 'date', value: a ? a.periode.tm : '' });
    const max = getalveld(a && a.maxKeer, { inputmode: 'numeric' });
    const metKaart = vink('Alleen met ' + KAARTEN[kaart].naam, a ? a.kaart === kaart : false);
    const geactiveerd = vink('Ik heb hem geactiveerd', a && a.geactiveerd);
    const persoonlijk = vink('Persoonlijke aanbieding', a && a.persoonlijk, toonActie);
    const actievelden = el('div', { class: 'venster-inhoud' });
    const aan = function (label) { return label.querySelector('input').checked; };

    function toonActie() {
      const s = soort.value;
      const delen = s === 'geen' ? [] : s === 'verkoop' ? [el('p', { class: 'klein' }, 'De app rekent met deze prijs en verzint er geen besparing bij.')] : [
        s === 'x-voor-y' ? el('div', { class: 'velden' }, veld('Aantal stuks', stuks), veld('Samen voor', actiebedrag)) : null,
        s === 'vaste-prijs' ? veld('Actieprijs per pak', actiebedrag) : null,
        s === 'percentage' ? veld('Korting in %', procent) : null,
        el('div', { class: 'velden' }, veld('Geldig van', van), veld('Geldig t/m', tm)),
        metKaart, persoonlijk, aan(persoonlijk) ? geactiveerd : null,
        veld(s === 'vaste-prijs' || s === 'percentage' ? 'Hooguit hoeveel pakken?' : 'Hooguit hoe vaak op één bon?', max, 'Leeg als er geen maximum bij staat')];
      actievelden.replaceChildren.apply(actievelden, delen.filter(Boolean));
    }
    soort.addEventListener('change', toonActie);
    toonActie();

    function leesActie() {
      const s = soort.value;
      if (s === 'geen' || s === 'verkoop') return { actie: null };
      let regel = { '1+1': { soort: 'gratis', betaal: 1, gratis: 1 }, '2+1': { soort: 'gratis', betaal: 2, gratis: 1 }, 'tweede-halve-prijs': { soort: s } }[s];
      if (s === 'x-voor-y' || s === 'vaste-prijs') {
        const b = geld.leesPrijs(actiebedrag.value);
        if (!b.ok) return { fout: 'Actieprijs: ' + b.fout };
        regel = s === 'vaste-prijs' ? { soort: s, cent: b.cent } : { soort: s, stuks: Number(stuks.value), cent: b.cent };
      }
      if (s === 'percentage') regel = { soort: s, procent: Number(procent.value.trim().replace(',', '.')) };
      if (!SOORTEN[regel.soort].klopt(regel)) return { fout: s === 'percentage' ? 'Vul een korting in tussen 0 en 100 procent.' : 'Vul in om hoeveel stuks het gaat, van 2 tot 50.' };
      if (!datum.isDatum(van.value) || !datum.isDatum(tm.value)) return { fout: 'Vul in van wanneer tot en met wanneer de aanbieding geldt.' };
      if (van.value > tm.value) return { fout: 'De aanbieding eindigt voordat ze begint.' };
      const m = max.value.trim() === '' ? null : Number(max.value);
      if (m !== null && !(Number.isInteger(m) && m >= 1 && m <= 999)) return { fout: 'Vul bij het maximum een heel getal in, of laat het leeg.' };
      return { actie: { regel: regel, periode: { van: van.value, tm: tm.value }, kaart: aan(metKaart) ? kaart : null, maxKeer: m,
        persoonlijk: aan(persoonlijk), geactiveerd: aan(persoonlijk) && aan(geactiveerd) } };
    }

    formulier(app, {
      titel: i.naam + ' bij ' + WINKELS[winkel].naam,
      velden: [veld('Naam op de verpakking', naam),
        el('div', { class: 'velden' }, veld('Prijs', bedrag), veld('Geldt', per)),
        el('div', { class: 'velden' }, veld('Inhoud van een pak', inhoud), veld('Eenheid', eenheid)),
        veld('Aanbieding', soort), actievelden,
        el('p', { class: 'klein' }, 'Vul alleen in wat je zelf in de winkel of folder hebt gezien.')],
      lees: function () {
        if (!naam.value.trim()) return { fout: 'Vul de naam in die op de verpakking staat.' };
        const p = geld.leesPrijs(bedrag.value);
        if (!p.ok) return { fout: p.fout };
        const h = hoeveelheid.lees(inhoud.value, eenheid.value);
        if (!h.ok) return { fout: h.fout };
        if (!h.waarde || !naarBasis(h.waarde, i)) return { fout: 'Vul in hoeveel er in een pak zit.' };
        const act = leesActie();
        if (act.fout) return act;
        return { wijzigingen: invullen.prijs(app.eigen.stand, { ingredientId: i.id, winkel: winkel, naam: naam.value.trim(), inhoud: h.waarde,
          prijs: { cent: p.cent, per: per.value, soort: soort.value === 'verkoop' ? 'verkoop' : 'normaal' }, actie: act.actie }, record, datum.vandaag()) };
      },
      klaar: 'Prijs bewaard',
      wis: record ? { tekst: 'Verwijder', klaar: 'Prijs verwijderd', wijzigingen: function () { return invullen.wisPrijs(app.eigen.stand, record); } } : null
    });
  }

  FE.schermen.vragen = { voorraad, eetmoment, behoefte, prijs };
})(FE);
