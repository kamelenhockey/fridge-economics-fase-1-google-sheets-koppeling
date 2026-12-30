/*
  KoopWizer als prijsbron: gratis, alleen lezen en zonder sleutel. Documentatie: https://www.koopwizer.com/ontwikkelaars
  Er gaat nooit iets over jou mee: alleen een winkelcode, een paginanummer of één productnaam die je zelf opzoekt.

  De bron levert alleen op wat hij vindt. Overnemen in je eigen week doe je altijd zelf, na controle.
*/
(function (FE) {
  'use strict';

  const { datum } = FE.kern;
  const BASIS = 'https://www.koopwizer.com/api/v1';
  const PER_PAGINA = 50;
  const MAX_PAGINAS = 10;
  const WACHTTIJD = 12000;
  const NAMEN = { ah: /albert ?heijn|^ah$/i, jumbo: /jumbo/i };

  class Bronfout extends Error {
    constructor(code, tekst, wacht) { super(tekst); this.code = code; this.wacht = wacht || null; }
  }

  function cent(w) { return Number.isInteger(w) && w > 0 && w <= 1000000 ? w : null; }
  function tekst(w, max) { return typeof w === 'string' && w.trim() ? w.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 120) : null; }
  function dag(w) { const d = typeof w === 'string' ? w.slice(0, 10) : null; return datum.isDatum(d) ? d : null; }
  /** Alleen een gewone https-link naar de prijsbron of de winkel, zonder extra parameters. */
  function adres(w, host) {
    try { const u = new URL(w); return u.protocol === 'https:' && host.test(u.hostname) && !u.username ? u.origin + u.pathname : null; } catch (e) { return null; }
  }
  const HOST = { bron: /(^|\.)koopwizer\.com$/, ah: /(^|\.)ah\.nl$/, jumbo: /(^|\.)jumbo\.com$/ };

  /** Eén deal in onze eigen vorm. Wat er niet staat, blijft leeg: dat vul je zelf aan. */
  function deal(d, winkel) {
    const naam = d && tekst(d.name || d.title || d.productName);
    const actieprijs = d && cent(d.dealPriceCents);
    if (!naam || (!actieprijs && !cent(d.regularPriceCents))) return null;
    const inhoud = tekst([d.unitSize, d.quantity, d.size, d.packageSize, d.content].find(function (x) { return typeof x === 'string' && x.trim(); }), 60);
    const voorwaarde = tekst([d.dealText, d.promotion, d.label, d.dealType, d.description].find(function (x) { return typeof x === 'string' && FE.gegevens.lezen.actie(x); }), 160);
    const regel = voorwaarde ? FE.gegevens.lezen.actie(voorwaarde) : null;
    return { winkel: winkel, naam: naam, actieCent: actieprijs, normaalCent: cent(d.regularPriceCents), procent: Number.isFinite(d.discountPercent) ? d.discountPercent : null,
      van: dag(d.validFrom || d.startDate), tm: dag(d.validUntil || d.endDate), inhoud: inhoud, voorwaarde: voorwaarde, regel: regel ? regel.regel : null, link: adres(d.url || d.productUrl || d.dealsUrl, HOST[winkel]),
      nummer: tekst(d.id != null ? String(d.id) : d.sku, 60) };
  }
  /** Een los zoekresultaat met prijs per winkel, plat of met een lijstje prijzen. */
  function product(p, codes) {
    const naam = p && tekst(p.name || p.title);
    if (!naam) return [];
    const inhoud = tekst([p.unitSize, p.quantity, p.size, p.packageSize, p.content].find(function (x) { return typeof x === 'string' && x.trim(); }), 60);
    const rijen = Array.isArray(p.prices) ? p.prices : Array.isArray(p.offers) ? p.offers : [p];
    return rijen.map(function (r) {
      const code = r && (r.retailer && r.retailer.code ? r.retailer.code : r.retailer || p.retailer);
      const winkel = Object.keys(codes).find(function (w) { return codes[w] === code; });
      const c = r && cent(r.priceCents || r.currentPriceCents || r.regularPriceCents);
      return winkel && c ? { winkel: winkel, naam: naam, cent: c, inhoud: tekst(r.unitSize || r.size, 60) || inhoud, link: adres(r.url || p.url, HOST[winkel]) } : null;
    }).filter(Boolean);
  }

  /** o: { fetch, nu: () → Date, wachttijd } */
  function maak(o) {
    async function vraag(pad) {
      const stop = new AbortController();
      const klok = setTimeout(function () { stop.abort(); }, o.wachttijd || WACHTTIJD);
      let r;
      try {
        r = await o.fetch(BASIS + pad, { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal, headers: { Accept: 'application/json' } });
        if (r.status === 429) {
          const w = Number(r.headers.get('Retry-After'));
          throw new Bronfout('limiet', 'KoopWizer vraagt om even te wachten.', Number.isFinite(w) && w > 0 ? Math.min(w, 86400) : 900);
        }
        if (!r.ok) throw new Bronfout(r.status >= 500 ? 'storing' : 'geweigerd', r.status >= 500 ? 'KoopWizer heeft een storing.' : 'KoopWizer weigert deze aanvraag (' + r.status + ').');
        const j = await r.json();
        if (!j || typeof j !== 'object' || !Array.isArray(j.data)) throw new Bronfout('antwoord', 'KoopWizer gaf een antwoord dat we niet kunnen lezen.');
        return { data: j.data, meta: j.meta && typeof j.meta === 'object' ? j.meta : {} };
      } catch (e) {
        if (e instanceof Bronfout) throw e;
        if (stop.signal.aborted) throw new Bronfout('tijd', 'KoopWizer antwoordt niet op tijd.');
        if (r) throw new Bronfout('antwoord', 'KoopWizer gaf een antwoord dat we niet kunnen lezen.');
        throw new Bronfout('geblokkeerd', 'Je browser kan KoopWizer niet bereiken. Je bent offline, of de site laat deze app niet toe.');
      } finally { clearTimeout(klok); }
    }

    /** De winkelcodes zoals de bron ze nu zelf noemt. → { ah, jumbo }; een winkel die er niet bij staat, ontbreekt. */
    async function winkels() {
      const r = await vraag('/retailers');
      const uit = {};
      r.data.forEach(function (w) {
        const code = typeof w === 'string' ? w : w && (w.code || w.slug || w.id || w.retailer);
        const naam = typeof w === 'string' ? w : w && (w.name || w.title || code);
        if (!code || !/^[\w-]{1,40}$/.test(String(code))) return;
        Object.keys(NAMEN).forEach(function (n) { if (!uit[n] && (NAMEN[n].test(String(naam)) || NAMEN[n].test(String(code)))) uit[n] = String(code); });
      });
      return uit;
    }

    /**
     * Alle aanbiedingen van één winkel, pagina voor pagina. Stopt een latere pagina, dan houden we wat er al is en zeggen we dat het een deel is.
     * → { deals, totaal, deels, dubbel, verlopen, onleesbaar, gemaakt, bronvermelding: { naam, link, voorwaarden } }
     */
    async function aanbiedingen(winkel, code) {
      const vandaag = datum.vandaag(o.nu());
      const uit = { deals: [], totaal: null, deels: false, dubbel: 0, verlopen: 0, onleesbaar: 0, gemaakt: null, bronvermelding: null };
      const gezien = new Set();
      let paginas = 1;
      for (let p = 1; p <= paginas; p++) {
        let r;
        try { r = await vraag('/deals?retailer=' + encodeURIComponent(code) + '&page=' + p + '&limit=' + PER_PAGINA); }
        catch (e) { if (p === 1) throw e; uit.deels = true; uit.fout = { code: e.code, tekst: e.message, wacht: e.wacht }; break; }
        if (p === 1) {
          uit.totaal = Number.isInteger(r.meta.total) ? r.meta.total : null;
          uit.gemaakt = tekst(r.meta.generatedAt, 40);
          uit.bronvermelding = { naam: tekst(r.meta.attribution, 160) || 'KoopWizer', link: adres(r.meta.canonical, HOST.bron) || 'https://www.koopwizer.com/', voorwaarden: adres(r.meta.terms, HOST.bron) };
        }
        const meer = Number.isInteger(r.meta.totalPages) ? r.meta.totalPages : r.meta.nextUrl ? p + 1 : p;
        paginas = Math.min(MAX_PAGINAS, meer);
        if (meer > MAX_PAGINAS) uit.deels = true;
        r.data.forEach(function (d) {
          const van = d && typeof d.retailer === 'object' && d.retailer ? d.retailer.code || d.retailer.slug : d && d.retailer;
          if (van && String(van) !== code) { uit.onleesbaar++; return; } // hoort bij een andere winkel
          const x = deal(d, winkel);
          if (!x) { uit.onleesbaar++; return; }
          if (x.tm && x.tm < vandaag) { uit.verlopen++; return; }
          const s = [x.naam.toLowerCase(), x.inhoud, x.actieCent, x.tm, x.voorwaarde].join('|');
          if (gezien.has(s)) { uit.dubbel++; return; }
          gezien.add(s);
          uit.deals.push(x);
        });
        if (!r.data.length) break;
      }
      return uit;
    }

    /** Eén product gericht opzoeken. Alleen de zoekterm gaat mee. */
    async function zoek(q, codes) {
      const term = String(q || '').replace(/[^\p{L}\p{N} %&.,'’-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (term.length < 2) return [];
      const lijst = Object.keys(codes).map(function (w) { return codes[w]; }).join(',');
      const r = await vraag('/products/search?q=' + encodeURIComponent(term) + (lijst ? '&retailers=' + encodeURIComponent(lijst) : '') + '&sort=cheapest&limit=20');
      return r.data.reduce(function (uit, p) { return uit.concat(product(p, codes)); }, []);
    }

    return { winkels: winkels, aanbiedingen: aanbiedingen, zoek: zoek };
  }

  FE.prijzen.koopwizer = { maak, BASIS, Bronfout };
})(FE);
