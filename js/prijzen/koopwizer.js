/*
  KoopWizer als prijsbron: gratis, alleen lezen en zonder sleutel. Documentatie: https://www.koopwizer.com/ontwikkelaars
  Gecontroleerd met de echte bron op 30 december 2026. Voorwaarden: noem de bron met een link, haal niets in bulk op en wacht bij status 429.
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
  function tekst(w, max) { return typeof w === 'string' && w.trim() ? w.replace(/&amp;/g, '&').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 120) : null; }
  /** Tijden komen in UTC. "2026-12-31T22:59:59Z" is hier 31 december, "2026-12-31T23:30:00Z" al 1 januari. */
  function dag(w) {
    if (typeof w !== 'string') return null;
    if (datum.isDatum(w)) return w;
    const t = new Date(w);
    return isNaN(t) ? null : datum.vandaag(t);
  }
  /** Alleen een gewone https-link naar de prijsbron of de winkel, zonder extra parameters. */
  function adres(w, host) {
    try { const u = new URL(w); return u.protocol === 'https:' && host.test(u.hostname) && !u.username ? u.origin + u.pathname : null; } catch (e) { return null; }
  }
  const HOST = { bron: /(^|\.)koopwizer\.com$/, ah: /(^|\.)ah\.nl$/, jumbo: /(^|\.)jumbo\.com$/ };

  // "2 verpakkingen à 100 gram": de prijs geldt voor twee pakken samen. "2 personen" en "38 stuks" zeggen daar niets over.
  const SAMEN = /^([2-9]) (?:(?:tube|beker|schal|schaal|blik|pot|doz|doos|fles|zak|set|bus|krat|pak|verpakking|net|bak|rol|bos|kuip|rep|reep)[a-zé]*|stuks(?= à))(?=[ .,]|$)/i;

  /**
   * Eén folderaanbieding in onze eigen vorm. Wat er niet staat, blijft leeg: dat vul je zelf aan.
   * samen: voor zoveel pakken geldt de prijs, ook de normale. duidelijk: de folder noemt zelf hoe de actie werkt.
   */
  function deal(d, winkel) {
    const naam = d && tekst(d.name);
    const actieprijs = d && cent(d.dealPriceCents);
    if (!naam || (!actieprijs && !cent(d.regularPriceCents))) return null;
    const label = tekst(d.dealLabel, 60);
    const uitleg = tekst(d.description, 240);
    const gelezen = label ? FE.gegevens.lezen.actie(label) : null;
    const regel = gelezen ? gelezen.regel : null;
    const nodig = Number(d.quantityRequired);
    const zin = SAMEN.exec(uitleg || '');
    const samen = regel && regel.soort === 'x-voor-y' ? regel.stuks : Number.isInteger(nodig) && nodig > 1 && nodig <= 50 ? nodig : zin ? Number(zin[1]) : 1;
    return { winkel: winkel, naam: naam, actieCent: actieprijs, normaalCent: cent(d.regularPriceCents), samen: samen, regel: regel, duidelijk: !!regel || /^per (stuk|pak|zak|fles|bak)$/i.test(label || ''),
      inhoud: tekst(d.package, 60), perKilo: /\bper (kilo|kg)\b/i.test(uitleg || ''), uitleg: uitleg && uitleg !== '-' ? uitleg : null, kaart: d.requiresVoucher === true, opIsOp: d.isOpOp === true, dagen: tekst(d.dayRestriction, 60),
      van: null, tm: dag(d.validUntil), link: null, nummer: null };
  }

  /** Jumbo zet de inhoud in het adres: …-500-g-714721ZK, …-3-x-500-g-800171STK of …-1,5l-497666PAK. Albert Heijn heel soms: …-medium-8-stuks */
  function inhoudUitAdres(link) {
    const m = /(?:-(\d{1,2})-x)?-(\d+(?:[.,]\d+)?)-?(kg|gram|g|ml|cl|liter|l|stuks)(?:-(?=[^-/]*\d)[^-/]+)?$/i.exec(link || '');
    return m ? String(Math.round(Number(m[1] || 1) * Number(m[2].replace(',', '.')) * 1000) / 1000).replace('.', ',') + ' ' + m[3].toLowerCase() : null;
  }
  /** Een los zoekresultaat, één keer per winkel die het verkoopt. cent is altijd de gewone prijs. Een actie noemen we er los bij. */
  function product(p, codes) {
    let naam = p && tekst(p.name);
    if (!naam || !Array.isArray(p.offers)) return [];
    const merk = tekst(p.brand, 40);
    if (merk && !/merkloos/i.test(merk) && naam.toLowerCase().indexOf(merk.toLowerCase()) !== 0) naam = merk + ' ' + naam;
    return p.offers.map(function (r) {
      const winkel = r && Object.keys(codes).find(function (w) { return codes[w] === r.retailer; });
      const nu = r && cent(r.priceCents);
      if (!winkel || !nu) return null;
      const normaal = cent(r.regularPriceCents);
      const link = adres(r.url, HOST[winkel]);
      const actie = r.promo && tekst(r.promo.label, 60);
      return { winkel: winkel, naam: naam, merk: merk, cent: normaal && normaal > nu ? normaal : nu, nuCent: normaal && normaal > nu ? nu : null, actie: actie, actieTm: r.promo ? dag(r.promo.validUntil) : null,
        product: tekst(p.name), inhoud: tekst(p.sizeLabel, 60) || inhoudUitAdres(link), gezien: dag(r.observedAt), link: link };
    }).filter(Boolean);
  }
  /** De pagina bij KoopWizer met dezelfde gegevens. Die noemen we als bron. */
  function zoeklink(term) { return 'https://www.koopwizer.com/search?q=' + encodeURIComponent(net(term)); }
  function net(q) { return String(q || '').replace(/[^\p{L}\p{N} %&.,'’-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); }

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
        const code = w && w.id;
        const naam = w && w.name;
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
          uit.bronvermelding = { naam: tekst(r.meta.source, 60) || 'KoopWizer', link: adres(r.meta.canonical, HOST.bron) || 'https://www.koopwizer.com/', voorwaarden: adres(r.meta.terms, HOST.bron) };
        }
        const meer = Number.isInteger(r.meta.totalPages) ? r.meta.totalPages : r.meta.nextUrl ? p + 1 : p;
        paginas = Math.min(MAX_PAGINAS, meer);
        if (meer > MAX_PAGINAS) uit.deels = true;
        r.data.forEach(function (d) {
          const van = d && d.retailer;
          if (van && String(van) !== code) { uit.onleesbaar++; return; } // hoort bij een andere winkel
          const x = deal(d, winkel);
          if (!x) { uit.onleesbaar++; return; }
          if (x.tm && x.tm < vandaag) { uit.verlopen++; return; }
          const s = [x.naam.toLowerCase(), x.inhoud, x.actieCent, x.normaalCent, x.tm, x.uitleg].join('|');
          if (gezien.has(s)) { uit.dubbel++; return; }
          gezien.add(s);
          uit.deals.push(x);
        });
        if (!r.data.length) break;
      }
      return uit;
    }

    /** Eén product gericht opzoeken. Alleen de zoekterm gaat mee. */
    async function zoek(q, codes, sorteer) {
      const term = net(q);
      if (term.length < 2) return [];
      const lijst = Object.keys(codes).map(function (w) { return codes[w]; }).join(',');
      const r = await vraag('/products/search?q=' + encodeURIComponent(term) + (lijst ? '&retailers=' + encodeURIComponent(lijst) : '') + '&sort=' + (sorteer === 'relevance' ? 'relevance' : 'cheapest') + '&limit=20');
      return r.data.reduce(function (uit, p) { return uit.concat(product(p, codes)); }, []);
    }

    return { winkels: winkels, aanbiedingen: aanbiedingen, zoek: zoek };
  }

  FE.prijzen.koopwizer = { maak, zoeklink, BASIS, Bronfout };
})(FE);
