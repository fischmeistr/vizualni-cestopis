// Okno cestopisu: osy, karty, ovládání. Lidi a prostředky kreslí scena.js, data cesty zpracuje data.js.
import { build, lin, r1, DILEK } from './data.js';
import { znacka } from './znaceni.js';
import { Scena, popisDopravy } from './scena.js';

const SKY = [[-0.08, [28, 42, 74]], [0, [246, 190, 150]], [0.06, [255, 217, 170]], [0.18, [200, 231, 238]], [0.4, [146, 210, 238]], [0.62, [178, 222, 232]], [0.74, [250, 224, 160]], [0.95, [246, 178, 130]], [1.08, [28, 42, 74]]];
const wxText = (k, cl) => k >= 95 ? 'bouřka' : k >= 85 ? 'sněhové přeháňky' : k >= 80 ? 'přeháňky' : k >= 71 ? 'sněžení' : k >= 61 ? 'déšť' : k >= 51 ? 'mrholení' : k >= 45 ? 'mlha' : cl > 80 ? 'zataženo' : cl > 45 ? 'oblačno' : cl > 20 ? 'polojasno' : 'jasno';
const SUN = 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2', CLD = 'M7 17a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1A3.500 3.500 0 0 1 17 17z';
const HVEZDY = 'M-560 -400h.1M-430 -250h.1M-660 -180h.1M-380 -120h.1M-520 -60h.1M-610 -330h.1M-250 -90h.1M-90 -110h.1M60 -70h.1M170 -120h.1M300 -85h.1M420 -300h.1M480 -180h.1M560 -380h.1M640 -230h.1M390 -140h.1M600 -90h.1M690 -420h.1M-700 -80h.1M520 -30h.1';
// vrstvy krajiny odspodu nahoru: [klíč z data.js, výplň] nebo [klíč, null, obrys, šířka, čárkování]
const POZADI = [['trees2', '#4f9a70'], ['bld2', '#e3a878'], ['bld', '#f8e8d2'], ['roofs', '#b9513a'], ['win', '#5b6f73'], ['trunks', null, '#6b4a35', 4], ['trees', '#2c7a57'], ['round', '#6fae5c'], ['rocks', '#8b9a9b'], ['rocks2', '#6d7d80'], ['ground', '#1d4a3d'],
  ['bPole', null, '#d9b64a', 16], ['bLouka', null, '#7fb457', 16], ['bLes', null, '#2c7a57', 16], ['bMesto', null, '#9b8f86', 16], ['bSkaly', null, '#8b9a9b', 16], ['water', '#3b9cc9'], ['waves', null, '#c5e8f5', 2], ['piers', '#d8cfc3'],
  ['rail', null, '#2a3338', 5], ['rail', null, '#e9e4da', 2, '3 9'], ['road', null, '#3d474b', 8], ['road', null, '#ffffff', 1.5, '14 12'], ['dirt', null, '#8a6642', 9], ['dirt', null, '#dcc49b', 3, '3 11'], ['stone', null, '#a89f91', 9], ['kameny', '#6f6a64'], ['kameny2', '#d3cbbe'], ['trail', null, '#ffffff', 7], ['trail', null, '#d3302a', 3, '12 7']];
const NS = 'http://www.w3.org/2000/svg';
const svg = (t, a = {}, ...deti) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...deti); return e; };
const html = (t, trida, ...deti) => { const e = document.createElement(t); if (trida) e.className = trida; e.append(...deti); return e; };
const styl = (e, s) => { for (const k in s) e.style[k] = s[k]; return e; };
const ikona = (d, w, a) => svg('svg', { width: w, height: w, viewBox: '0 0 ' + w + ' ' + w, 'aria-hidden': 'true' }, svg('path', { d, ...a }));
const cara = { stroke: 'currentColor', 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const tlacitko = (trida, popis, akce, ...deti) => { const e = html('button', trida, ...deti); e.type = 'button'; e.setAttribute('aria-label', popis); e.onclick = akce; return e; };
const napis = (e, t) => { if (e.textContent !== t) e.textContent = t; };
// Drží vidět jen to, co je poblíž: dlouhá cesta má tisíce popisků a dílků krajiny.
class Vyrez {
  constructor() { this.dily = new Map(); this.od = this.po = NaN; }
  pridej(e, a, b = a) { e.style.display = 'none'; for (let k = Math.floor(a / DILEK); k <= Math.floor(b / DILEK); k++) { if (!this.dily.has(k)) this.dily.set(k, []); this.dily.get(k).push(e); } return e; }
  ukaz(a, b) {
    const od = Math.floor(a / DILEK), po = Math.floor(b / DILEK); if (od === this.od && po === this.po) return;
    for (let k = this.od; k <= this.po; k++) for (const e of this.dily.get(k) || []) e.style.display = 'none';
    for (let k = od; k <= po; k++) for (const e of this.dily.get(k) || []) e.style.display = '';
    this.od = od; this.po = po;
  }
}
const klid = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const okno = document.getElementById('okno'), plocha = document.getElementById('plocha');
let S, scena, info, E, x = 0, W = 0, H = 0, z = 1, hraje = false, snimek = 0;

async function nacti(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); return r.json(); }

async function start() {
  const hledej = new URLSearchParams(location.search), jmeno = hledej.get('cesta') || location.hash.slice(1);
  if (!jmeno) return (await import('./seznam.js')).seznam(okno);
  if (!/^[a-z0-9-]+$/.test(jmeno)) throw new Error('neplatný název cesty');
  const slozka = 'cesty/' + jmeno + '/', [knihovna, d] = await Promise.all([nacti('knihovna.json'), nacti(slozka + 'cesta.json')]);
  // ?kilometry=druhy přepne kilometrovník jen pro prohlížení
  if (hledej.get('kilometry')) d.cesta.kilometrovnik = { hlavni: ['pesky'], ...d.cesta.kilometrovnik, zpusob: hledej.get('kilometry') };
  if (d.format !== 'cestopis' || d.verze !== 2) throw new Error('neznámá verze souboru');
  info = popisDopravy(knihovna, d); S = build(d, info, knihovna.staty); S.knihovna = knihovna;
  S.cards.forEach((c) => { if (c.src) c.src = slozka + c.src; if (c.video) c.video = slozka + c.video; });
  document.title = S.title; postav(); scena = new Scena(E.scena, knihovna, d, S);
  new ResizeObserver(rozmer).observe(okno); rozmer();
  const cas = /^(\d+)-(\d+):(\d\d)$/.exec(hledej.get('cas') || '');
  if (cas) { const t0 = S.P[0].t, o = S.off(t0); posun(S.xT((Math.floor((t0 + o) / 1440) + +cas[1] - 1) * 1440 - o + cas[2] * 60 + +cas[3])); }
  ovladani();
}

function postav() {
  E = {}; plocha.textContent = '';
  const cesta = (d, a) => svg('path', { d, ...a });
  E.hvezdy = cesta(HVEZDY, { stroke: '#ffffff', 'stroke-width': 4, 'stroke-linecap': 'round' }); E.mraky = svg('g', {}, cesta(S.cloud)); E.daleko = svg('g', {}, cesta(S.far, { fill: '#14302a', 'fill-opacity': 0.1 })); E.stred = svg('g', {}, cesta(S.mid, { fill: '#14302a', 'fill-opacity': 0.14 }));
  const obloha = svg('svg', { class: 'platno obloha', 'aria-hidden': 'true' }, E.hvezdy, E.mraky, E.daleko, E.stred);
  E.dest = svg('svg', { width: 2600, height: 1000 }, cesta(S.rain, { stroke: '#ffffff', 'stroke-width': 2, 'stroke-linecap': 'round', fill: 'none' })); E.mlha = html('div', 'mlha');
  E.trasa = new Vyrez(); E.cas = new Vyrez();
  const krajina = POZADI.map(([k, fill, stroke, w, dash]) => {
    const e = svg('g', { fill: fill || 'none', stroke, 'stroke-width': w, 'stroke-dasharray': dash, 'stroke-linecap': k === 'waves' ? 'round' : null });
    if (k === 'water' || k === 'waves' || k === 'piers') { e.append(cesta(S[k])); return e; } // je jich málo a bývají široké
    const dily = new Map(); for (const kus of S[k].split('M')) if (kus) { const n = Math.floor(parseFloat(kus) / DILEK); dily.set(n, (dily.get(n) || '') + 'M' + kus); }
    for (const [n, d] of dily) e.append(E.trasa.pridej(cesta(d), n * DILEK)); return e;
  });
  E.scena = { kulisy: svg('g'), hraci: svg('g'), popredi: svg('g') }; E.svet = svg('g', {}, ...krajina, svg('g', {}, ...S.znaceni.map((z) => { const e = znacka(z, S.knihovna); e.setAttribute('transform', 'translate(' + r1(z.g) + ' ' + r1(S.py(z.g)) + ')'); return E.trasa.pridej(e, z.g); })), E.scena.kulisy, E.scena.hraci, E.scena.popredi);
  E.udH = html('b'); E.udT = html('span'); E.udalost = html('div', 'udalost', E.udH, E.udT); E.udalost.setAttribute('role', 'status');
  const mista = (seznam, trida, kam) => seznam.map((k) => kam.pridej(styl(html('div', trida, k.t || ''), { left: k.x, width: k.w || '' }), parseFloat(k.x), parseFloat(k.x) + (parseFloat(k.w) || 0)));
  E.casy = html('div', 'pas', ...mista(S.stops, 'stani', E.cas), ...mista(S.times, 'cas', E.cas));
  E.znacky = html('div', 'pas', ...S.evs.map((e) => E.trasa.pridej(styl(html('div', 'znacka', ikona(e.i, 22, { fill: '#14302a', 'fill-rule': 'evenodd' })), { left: e.x, bottom: e.y }), e.g)));
  E.kmy = html('div', 'pas', ...mista(S.places, 'misto', E.trasa).map((e, i) => { if (S.places[i].hranice) e.classList.add('hranice'); return e; }), ...mista(S.bars, 'pruh', E.trasa).map((e, i) => styl(e, { background: S.bars[i].c })), ...mista(S.kms, 'km', E.trasa), ...mista(S.vedlejsi, 'vedlejsi', E.trasa));
  E.stojime = html('div', 'stojime'); E.hodiny = html('div'); E.tachN = html('span'); E.tachT = html('small'); E.tachometr = html('div', '', E.tachT, E.tachN);
  E.karty = html('div', 'karty', ...S.cards.map(karta)); E.ram = html('div', 'ram'); E.ram.setAttribute('aria-hidden', 'true');
  E.wxI = svg('path'); E.wx = html('span'); E.wxW = html('span');
  E.pocasi = html('div', 'pocasi', svg('svg', { width: 24, height: 24, viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: '#14302a', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, E.wxI), E.wx, E.wxW);
  E.titul = html('h1', '', S.title + ' ', html('span', '', S.note));
  E.predchozi = tlacitko('', 'Předchozí den', () => { const n = denTed(); dojed(S.days[x > S.days[n].x + 60 ? n : Math.max(0, n - 1)].x); }, ikona('M11 3L5 9l6 6', 18, cara));
  E.dalsi = tlacitko('', 'Další den', () => { const n = denTed(); if (n < S.days.length - 1) dojed(S.days[n + 1].x); }, ikona('M7 3l6 6-6 6', 18, cara));
  E.denT = html('b'); E.denW = html('small'); E.den = tlacitko('den', '', () => prepniObsah(!obsahOtevren), html('span', '', E.denT, E.denW), ikona('M4 7l5 5 5-5', 18, cara)); E.den.setAttribute('aria-label', 'Obsah cesty'); E.den.setAttribute('aria-controls', 'obsah'); E.dny = html('div', 'dny', E.predchozi, E.den, E.dalsi); E.obsah = obsah(); obsahOtevren = false;
  E.hratI = svg('path', { fill: '#ffffff' }); E.hrat = tlacitko('hrat', '', prehraj, svg('svg', { width: 18, height: 18, viewBox: '0 0 18 18', 'aria-hidden': 'true' }, E.hratI));
  const nav = html('nav', '', E.dny, E.hrat); nav.setAttribute('aria-label', 'Pohyb po cestě');
  plocha.append(obloha, html('div', 'dest', E.dest, E.mlha), svg('svg', { class: 'platno svet', role: 'img', 'aria-label': 'Výškový profil trasy s okolní krajinou' }, E.svet), E.udalost, html('div', 'osaCas'), html('div', 'osaKm'), E.casy, E.kmy, E.znacky, E.stojime, html('div', 'sipka'), html('div', 'budik', E.hodiny, E.tachometr), E.karty, E.ram, E.pocasi, html('header', '', ...(vNahledu ? [] : [zpet()]), E.titul, nav, E.obsah));
}

const vNahledu = window.parent !== window;
function zpet() { const a = html('a', 'zpet', ikona('M3 4h12M3 9h12M3 14h12', 18, cara)); a.href = './'; a.setAttribute('aria-label', 'Všechny cesty'); a.title = 'Všechny cesty'; return a; }

// obsah cesty pod přepínačem dnů: dny a v nich karty s časem, kliknutí tam dojede
let obsahOtevren = false;
function obsah() {
  const jdi = (cil) => () => { prepniObsah(false); dojed(cil); }, o = html('div', 'obsah'), T = (x) => lin(S.P, x, 'x', 't'); o.id = 'obsah'; o.hidden = true; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Obsah cesty');
  S.days.forEach((d, n) => {
    o.append(tlacitko('obsahDen', '', jdi(d.x), html('b', '', d.name || (S.days.length > 1 ? d.lab : d.date)), html('small', '', d.name ? (S.days.length > 1 ? d.lab + ', ' : '') + d.date : S.days.length > 1 ? d.date : '')));
    S.cards.forEach((c) => { if (c.big || c.den || S.dayOf(T(c.x)) !== n) return; c.radek = tlacitko('obsahKarta', '', jdi(c.x), html('span', '', S.hm(T(c.x))), html('span', '', c.h || c.t || c.alt)); o.append(c.radek); });
  });
  for (const e of ['wheel', 'pointerdown']) o.addEventListener(e, (u) => u.stopPropagation()); return o;
}
function prepniObsah(otevrit) {
  if (otevrit === obsahOtevren) return; obsahOtevren = otevrit; if (otevrit) stuj(); else if (E.obsah.contains(document.activeElement)) E.den.focus({ preventScroll: true });
  E.obsah.hidden = !otevrit; kresli(); if (otevrit) { const t = E.obsah.querySelector('.ted'); E.obsah.scrollTop = t ? t.offsetTop - E.obsah.clientHeight / 2 : 0; }
}

function karta(c) {
  const h = html('h2', '', c.h), p = html('p', '', c.t); let telo;
  const obrazek = () => { const i = html('img'); i.src = c.src; i.alt = c.alt; i.draggable = false; i.loading = 'lazy'; const o = html('div', 'obrazek', i); if (c.video) o.append(tlacitko('pustit', 'Přehrát video: ' + c.h, () => pustVideo(c, o), ikona('M7 3l17 11L7 25z', 28, { fill: '#14302a' }))); return o; };
  if (c.plain) telo = html('div', 'text' + (c.big ? ' titul' : ''), h, p, ...(c.sum ? [html('p', 'souhrn', c.sum)] : []));
  else if (c.full) telo = html('div', 'plna', obrazek(), html('div', 'popis', h, p));
  else telo = html('div', 'pulena', obrazek(), html('div', 'popis', h, p));
  c.telo = telo; c.zavoj = html('div', 'zavoj'); return (c.el = html('article', 'karta' + (c.fg === '#ffffff' ? ' tmava' : ''), telo, c.zavoj));
}

function pustVideo(c, o) {
  stuj(); const v = html('video'); v.src = c.video; v.poster = c.src; v.controls = true; v.playsInline = true; v.setAttribute('aria-label', c.alt);
  v.onerror = () => { v.remove(); o.append(html('p', 'chyba', 'Video se nepodařilo přehrát.')); }; o.append(v); c.prehravac = v; v.play().catch(() => {});
}
// Dlouhý text se do karty na malé obrazovce nemusí vejít: nejdřív se zmenší písmo, pak jde text posouvat.
function vejdiSe(c, vyska) {
  const klic = W + '×' + H; if (c.velikost === klic) return; c.velikost = klic; const t = c.telo.querySelector('.popis') || c.telo; let m = W < 720 || nizke ? 1 : Math.min(1.45, Math.max(1, vyska / 350));
  const pretika = () => t.scrollHeight > t.clientHeight + 1 || c.telo.scrollHeight > c.telo.clientHeight + 1;
  c.telo.classList.remove('posuvna'); c.telo.style.height = vyska + 'px'; do { c.telo.style.setProperty('--m', m); m = Math.round((m - 0.06) * 100) / 100; } while (pretika() && m > 0.75);
  c.telo.classList.toggle('posuvna', pretika()); c.telo.style.height = '';
}
let nizke = false; // telefon naležato

function rozmer() {
  nizke = okno.clientHeight < 520 && okno.clientWidth > okno.clientHeight; z = Math.min(1, okno.clientHeight / (nizke ? 560 : 760)); W = Math.round(okno.clientWidth / z); H = Math.round(okno.clientHeight / z);
  styl(plocha, { width: W + 'px', height: H + 'px', transform: 'scale(' + z + ')' }); okno.classList.toggle('uzke', W < 720); okno.classList.toggle('nizke', nizke); kresli();
}
const denTed = () => S.dayOf(lin(S.P, x, 'x', 't'));
function posun(n) { x = Math.min(S.L, Math.max(0, n)); if (!posun.ceka) posun.ceka = requestAnimationFrame(() => { posun.ceka = 0; kresli(); }); }
function stuj() { cancelAnimationFrame(snimek); if (hraje) { hraje = false; kresli(); } }
function dojed(cil) {
  stuj(); if (klid()) return posun(cil);
  const od = x, t0 = performance.now(), f = (t) => { const u = Math.min(1, Math.max(0, (t - t0) / 1400)); posun(od + (cil - od) * u * u * (3 - 2 * u)); if (u < 1) snimek = requestAnimationFrame(f); };
  snimek = requestAnimationFrame(f);
}
// u každé nové karty se přehrávání zastaví a dál jede až po dalším kliknutí
function prehraj() {
  if (hraje) return stuj();
  cancelAnimationFrame(snimek); if (x >= S.L - 10) posun(0); hraje = true; let minule = performance.now();
  const zastavky = S.cards.slice(1).map((c, i) => S.cards[i].x + (c.x - S.cards[i].x) * 0.76); // tady je nová karta celá na místě
  const f = (t) => {
    const d = Math.max(0, Math.min(50, t - minule)); minule = t;
    const cil = x + d * 0.17, k = zastavky.find((q) => q > x + 0.01 && q <= cil); posun(k ?? cil); if (k) return stuj();
    if (x >= S.L) return stuj(); snimek = requestAnimationFrame(f);
  };
  snimek = requestAnimationFrame(f); kresli();
}
function ovladani() {
  okno.addEventListener('wheel', (e) => { e.preventDefault(); stuj(); const k = e.deltaMode === 1 ? 32 : 1; posun(x + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * k); }, { passive: false });
  // tažení se setrvačností, na telefonu hlavní způsob pohybu
  let tah = null; const RYCHLOST = 1.6;
  okno.addEventListener('pointerdown', (e) => { if (e.target.closest('button, a, video') || (tah && e.pointerId !== tah.id)) return; stuj(); tah = { id: e.pointerId, p: e.clientX, x, stopa: [[e.timeStamp, e.clientX]] }; okno.setPointerCapture(e.pointerId); });
  okno.addEventListener('pointermove', (e) => { if (!tah || e.pointerId !== tah.id) return; tah.stopa.push([e.timeStamp, e.clientX]); if (tah.stopa.length > 6) tah.stopa.shift(); posun(tah.x - (e.clientX - tah.p) / z * RYCHLOST); });
  okno.addEventListener('pointerup', (e) => {
    if (!tah || e.pointerId !== tah.id) return; const S0 = tah.stopa.filter((q) => e.timeStamp - q[0] < 90), dt = S0.length > 1 ? S0[S0.length - 1][0] - S0[0][0] : 0; tah = null;
    let v = dt > 8 ? -(S0[S0.length - 1][1] - S0[0][1]) / dt / z * RYCHLOST : 0; if (Math.abs(v) < 0.15 || klid()) return; v = Math.max(-6, Math.min(6, v));
    let minule = performance.now(); const f = (t) => { const d = Math.max(0, Math.min(50, t - minule)); minule = t; posun(x + v * d); v *= Math.exp(-d / 320); if (Math.abs(v) > 0.03 && x > 0 && x < S.L) snimek = requestAnimationFrame(f); }; snimek = requestAnimationFrame(f);
  });
  okno.addEventListener('pointercancel', () => { tah = null; });
  okno.addEventListener('pointerdown', (e) => { if (obsahOtevren && !e.target.closest('.obsah, .den')) prepniObsah(false); }, true);
  addEventListener('keydown', (e) => {
    if (obsahOtevren && e.key === 'Escape') return prepniObsah(false);
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('video, .obsah')) return;
    const krok = { ArrowRight: 80, ArrowLeft: -80, PageDown: 600, PageUp: -600 }[e.key];
    if (krok) { e.preventDefault(); stuj(); posun(x + krok); } else if (e.key === 'Home') dojed(0); else if (e.key === 'End') dojed(S.L); else if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); prehraj(); }
  });
}

function kresli() {
  if (!S || !scena || !W) return;
  const uzke = W < 720, px = (n) => r1(n) + 'px', t = lin(S.P, x, 'x', 't'), km = lin(S.P, x, 'x', 'km'), g = lin(S.P, x, 'x', 'g'), s = S.SEG.find((q) => x <= q.b) || S.SEG[S.SEG.length - 1];
  const jede = !s.wait && lin(S.P, x + 3, 'x', 'g') - lin(S.P, x - 3, 'x', 'g') > 0.5, hodina = +S.hm(t).split(':')[0];
  // karty
  const C = S.cards; let i = 0; while (i < C.length - 2 && x > C[i + 1].x) i++;
  const u = C.length > 1 ? Math.min(1, Math.max(0, ((x - C[i].x) / (C[i + 1].x - C[i].x || 1) - 0.25) / 0.5)) : 0, f = i + u * u * (3 - 2 * u);
  // vysoké kopce se snižují (na telefonu víc), aby zbylo místo na kartu: postavy zůstávají v pásu nad osou
  const maly = uzke || nizke, vyska = 331 - S.py(g), dolu = Math.max(0, vyska - (maly ? 172 : 185)) * 0.85, pas = uzke ? 292 : nizke ? 278 : 322;
  const top = nizke ? 26 : uzke ? 84 : 86, plna = Math.min(uzke ? 520 : 720, H - top - pas), cw = uzke ? W - 48 : nizke ? Math.min(560, W - 620) : Math.min(1200, W - 160, Math.max(680, plna * 2)), mezi = cw + (uzke ? 40 : 84), BUBLINA = 84; let ch = plna;
  // obloha a počasí
  const w = S.wx(t), p = S.day(t); let q = 0; while (q < SKY.length - 2 && p > SKY[q + 1][0]) q++;
  const v = Math.min(1, Math.max(0, (p - SKY[q][0]) / (SKY[q + 1][0] - SKY[q][0]))), seda = w ? Math.max(0, w.cl - 40) / 60 * 0.8 : 0, tma = p < -0.04 || p > 1.04;
  const nebe = 'rgb(' + SKY[q][1].map((c, j) => c + (SKY[q + 1][1][j] - c) * v).map((c, j) => Math.round(c + ((tma ? [44, 54, 72] : [158, 176, 186])[j] - c) * seda)).join(',') + ')';
  const mokro = w && (w.r > 0 || (w.k >= 51 && w.k < 71) || (w.k >= 80 && w.k < 85) || w.k >= 95);
  okno.style.background = nebe;
  const posunX = (e, n, y = 0) => e.setAttribute('transform', 'translate(' + r1(W / 2 - n) + ' ' + r1(y) + ')');
  posunX(E.hvezdy, 0); posunX(E.mraky, x * 0.45); posunX(E.daleko, g * 0.3); posunX(E.stred, g * 0.6); posunX(E.svet, g, dolu); E.trasa.ukaz(g - W / 2 - 700, g + W / 2 + 300); E.cas.ukaz(x - W / 2 - 300, x + W / 2 + 100);
  E.hvezdy.style.opacity = tma ? (w ? Math.max(0, 1 - w.cl / 80) : 1) : 0;
  E.mraky.setAttribute('fill', tma ? '#4a566e' : w && w.cl > 80 ? '#dfe6ea' : '#ffffff'); E.mraky.style.opacity = w ? Math.min(1, w.cl / 70) : 0;
  E.dest.style.display = mokro ? '' : 'none'; if (mokro) E.dest.style.opacity = Math.min(0.85, 0.3 + w.r * 0.22); E.mlha.style.opacity = w && w.k >= 45 && w.k < 50 ? 0.55 : 0;
  E.casy.style.transform = 'translateX(' + r1(-x) + 'px)'; E.kmy.style.transform = 'translateX(' + r1(-g) + 'px)'; E.znacky.style.transform = 'translate(' + r1(-g) + 'px,' + r1(dolu) + 'px)';
  // událost: bublina se ukáže o něco dřív, scéna se do ní plynule přelije
  const trva = (e) => e.b > e.a, ev = S.evs.find((e) => x > e.a - (trva(e) ? 20 : 110) && x < e.b + (trva(e) ? 60 : 110));
  const rampa = ev ? (trva(ev) ? Math.min((x - ev.a + 6) / 45, (ev.b - x) / 45) : (70 - Math.abs(x - ev.a)) / 35) : 0, sila = Math.min(1, Math.max(0, rampa));
  scena.nakresli({ s, x, u: g, jede, udalost: ev, sila, hodina, vecer: p > 0.97 || p < -0.04, povrch: jede ? S.povrch(g) : '', mokro });
  // na telefonu karta uhne nahoru, aby se pod ni bublina vešla
  const okraj = ev ? Math.min(1, Math.max(0, Math.min((x - ev.a + (trva(ev) ? 20 : 110)) / 40, (ev.b + (trva(ev) ? 60 : 110) - x) / 40))) : 0; if (uzke) ch = plna - BUBLINA * okraj;
  const vb = vyska - dolu;
  E.udalost.style.display = ev ? '' : 'none'; E.udalost.style.opacity = uzke ? r1(okraj * 10) / 10 : 1;
  if (ev) { napis(E.udH, ev.h); napis(E.udT, ev.t); styl(E.udalost, { left: uzke ? '24px' : 'calc(50% + 130px)', bottom: px(uzke ? H - top - plna - 12 : Math.min(vb + 42, H - top - ch - 34 - E.udalost.offsetHeight)), width: uzke ? 'calc(100% - 48px)' : '290px' }); }
  const drzi = S.stops.find((k) => x > k.a + 1 && x < k.b - 1); E.stojime.style.display = drzi ? '' : 'none'; if (drzi) napis(E.stojime, drzi.t);
  const asi = s.est ? '≈ ' : ''; napis(E.hodiny, asi + S.hm(t)); const tach = S.tacho(s, km); napis(E.tachN, asi + tach.n.toFixed(1).replace('.', ',') + ' km'); napis(E.tachT, tach.t); E.tachometr.className = (tach.t ? 'druh' : '') + (tach.stoji ? ' stoji' : '');
  styl(E.karty, { top: top + 'px', height: ch + 'px', transform: 'translateX(' + r1(-f * mezi) + 'px)' });
  C.forEach((c, j) => { const videt = Math.abs(j - f) < 2.2; if (videt !== c.videt) { c.videt = videt; c.el.style.display = videt ? '' : 'none'; } if (c.prehravac && Math.abs(j - f) > 0.6 && !c.prehravac.paused) c.prehravac.pause(); if (videt) { styl(c.el, { left: px(j * mezi - cw / 2), width: cw + 'px' }); vejdiSe(c, uzke && S.evs.length ? plna - BUBLINA : plna); styl(c.zavoj, { background: nebe, opacity: r1(Math.min(0.5, Math.abs(j - f) * 0.9) * 100) / 100 }); } });
  styl(E.ram, { top: top + 'px', width: cw + 24 + 'px', height: ch + 24 + 'px', borderColor: info(s.m).barva });
  E.pocasi.style.display = w && !uzke ? '' : 'none'; napis(E.denW, w && uzke ? Math.round(w.c) + ' °C, ' + wxText(w.k, w.cl) : '');
  if (w) {
    napis(E.wx, Math.round(w.c) + ' °C, ' + wxText(w.k, w.cl)); napis(E.wxW, 'vítr ' + Math.round(w.v) + ' km/h');
    E.wxI.setAttribute('d', w.cl <= 45 ? (tma ? 'M20 14.5A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500z' : SUN) : mokro ? CLD + 'M8 19l-1 3M13 19l-1 3M17 19l-1 3' : CLD);
    styl(E.pocasi, { top: nizke ? '66px' : '16px', left: nizke ? '24px' : W >= 1180 ? '450px' : vNahledu ? '24px' : '80px' });
  }
  styl(E.titul, { display: W >= 1180 || nizke ? '' : 'none', color: tma || p > 0.99 ? '#ffffff' : '#14302a' });
  const n = S.dayOf(t), D = S.days[n]; napis(E.denT, S.days.length > 1 ? D.lab + ' · ' + D.date : D.date); E.predchozi.style.opacity = n > 0 ? 1 : 0.35; E.dalsi.style.opacity = n < S.days.length - 1 ? 1 : 0.35;
  E.predchozi.style.display = E.dalsi.style.display = S.days.length > 1 ? '' : 'none'; E.dny.classList.toggle('jeden', S.days.length < 2);
  E.den.setAttribute('aria-expanded', obsahOtevren); if (obsahOtevren) { E.obsah.style.maxHeight = px(H - 64 - (uzke || nizke ? 100 : 110)); C.forEach((c, j) => c.radek && c.radek.classList.toggle('ted', j === Math.round(f))); }
  E.hrat.setAttribute('aria-label', hraje ? 'Pozastavit' : 'Přehrát cestu'); E.hratI.setAttribute('d', hraje ? 'M3 2h4v14H3zM11 2h4v14h-4z' : 'M4 1l13 8-13 8z');
}

addEventListener('hashchange', () => location.reload());
start().catch((e) => { console.error(e); plocha.textContent = ''; plocha.style.width = '100%'; plocha.style.height = '100%'; const p = html('p', '', 'Cestu se nepodařilo načíst (' + e.message + ').'); p.id = 'zprava'; plocha.append(p); });
