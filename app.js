// Okno cestopisu: osy, karty, ovládání. Lidi a prostředky kreslí scena.js, data cesty zpracuje data.js.
import { build, lin, r1 } from './data.js';
import { Scena, popisDopravy } from './scena.js';

const SKY = [[-0.08, [28, 42, 74]], [0, [246, 190, 150]], [0.06, [255, 217, 170]], [0.18, [200, 231, 238]], [0.4, [146, 210, 238]], [0.62, [178, 222, 232]], [0.74, [250, 224, 160]], [0.95, [246, 178, 130]], [1.08, [28, 42, 74]]];
const wxText = (k, cl) => k >= 95 ? 'bouřka' : k >= 85 ? 'sněhové přeháňky' : k >= 80 ? 'přeháňky' : k >= 71 ? 'sněžení' : k >= 61 ? 'déšť' : k >= 51 ? 'mrholení' : k >= 45 ? 'mlha' : cl > 80 ? 'zataženo' : cl > 45 ? 'oblačno' : cl > 20 ? 'polojasno' : 'jasno';
const SUN = 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2', CLD = 'M7 17a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1A3.500 3.500 0 0 1 17 17z';
const HVEZDY = 'M-560 -400h.1M-430 -250h.1M-660 -180h.1M-380 -120h.1M-520 -60h.1M-610 -330h.1M-250 -90h.1M-90 -110h.1M60 -70h.1M170 -120h.1M300 -85h.1M420 -300h.1M480 -180h.1M560 -380h.1M640 -230h.1M390 -140h.1M600 -90h.1M690 -420h.1M-700 -80h.1M520 -30h.1';
// vrstvy krajiny odspodu nahoru: [klíč z data.js, výplň] nebo [klíč, null, obrys, šířka, čárkování]
const POZADI = [['trees2', '#4f9a70'], ['bld2', '#e3a878'], ['bld', '#f8e8d2'], ['roofs', '#b9513a'], ['win', '#5b6f73'], ['trunks', null, '#6b4a35', 4], ['trees', '#2c7a57'], ['round', '#6fae5c'], ['rocks', '#8b9a9b'], ['rocks2', '#6d7d80'], ['ground', '#1d4a3d'],
  ['bPole', null, '#d9b64a', 16], ['bLouka', null, '#7fb457', 16], ['bLes', null, '#2c7a57', 16], ['bMesto', null, '#9b8f86', 16], ['bSkaly', null, '#8b9a9b', 16], ['water', '#3b9cc9'], ['waves', null, '#c5e8f5', 2], ['piers', '#d8cfc3'],
  ['rail', null, '#2a3338', 5], ['rail', null, '#e9e4da', 2, '3 9'], ['road', null, '#3d474b', 8], ['road', null, '#ffffff', 1.5, '14 12'], ['trail', null, '#ffffff', 7], ['trail', null, '#d3302a', 3, '12 7']];
const NS = 'http://www.w3.org/2000/svg';
const svg = (t, a = {}, ...deti) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...deti); return e; };
const html = (t, trida, ...deti) => { const e = document.createElement(t); if (trida) e.className = trida; e.append(...deti); return e; };
const styl = (e, s) => { for (const k in s) e.style[k] = s[k]; return e; };
const ikona = (d, w, a) => svg('svg', { width: w, height: w, viewBox: '0 0 ' + w + ' ' + w, 'aria-hidden': 'true' }, svg('path', { d, ...a }));
const cara = { stroke: 'currentColor', 'stroke-width': 2.5, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const tlacitko = (trida, popis, akce, ...deti) => { const e = html('button', trida, ...deti); e.type = 'button'; e.setAttribute('aria-label', popis); e.onclick = akce; return e; };
const napis = (e, t) => { if (e.textContent !== t) e.textContent = t; };
const klid = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const okno = document.getElementById('okno'), plocha = document.getElementById('plocha');
let S, scena, info, E, x = 0, W = 0, H = 0, z = 1, hraje = false, snimek = 0;

async function nacti(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ': ' + r.status); return r.json(); }

async function start() {
  const hledej = new URLSearchParams(location.search), jmeno = hledej.get('cesta') || location.hash.slice(1) || 'ukazka-autem';
  if (!/^[a-z0-9-]+$/.test(jmeno)) throw new Error('neplatný název cesty');
  const slozka = 'cesty/' + jmeno + '/', [knihovna, d] = await Promise.all([nacti('knihovna.json'), nacti(slozka + 'cesta.json')]);
  // ?kilometry=druhy přepne kilometrovník jen pro prohlížení
  if (hledej.get('kilometry')) d.cesta.kilometrovnik = { hlavni: ['pesky'], ...d.cesta.kilometrovnik, zpusob: hledej.get('kilometry') };
  if (d.format !== 'cestopis' || d.verze !== 2) throw new Error('neznámá verze souboru');
  info = popisDopravy(knihovna, d); S = build(d, info);
  S.cards.forEach((c) => { if (c.src) c.src = slozka + c.src; });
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
  const krajina = POZADI.map(([k, fill, stroke, w, dash]) => cesta(S[k], { fill: fill || 'none', stroke, 'stroke-width': w, 'stroke-dasharray': dash, 'stroke-linecap': k === 'waves' ? 'round' : null }));
  E.scena = { kulisy: svg('g'), hraci: svg('g'), popredi: svg('g') }; E.svet = svg('g', {}, ...krajina, E.scena.kulisy, E.scena.hraci, E.scena.popredi);
  E.udH = html('b'); E.udT = html('span'); E.udalost = html('div', 'udalost', E.udH, E.udT); E.udalost.setAttribute('role', 'status');
  const mista = (seznam, trida) => seznam.map((k) => styl(html('div', trida, k.t || ''), { left: k.x, width: k.w || '' }));
  E.casy = html('div', 'pas', ...mista(S.stops, 'stani'), ...mista(S.times, 'cas'));
  E.kmy = html('div', 'pas', ...mista(S.places, 'misto'), ...S.evs.map((e) => styl(html('div', 'znacka', ikona(e.i, 22, { fill: '#14302a', 'fill-rule': 'evenodd' })), { left: e.x, bottom: e.y })), ...S.bars.map((b) => styl(html('div', 'pruh'), { left: b.x, width: b.w, background: b.c })), ...mista(S.kms, 'km'), ...mista(S.vedlejsi, 'vedlejsi'));
  E.stojime = html('div', 'stojime'); E.hodiny = html('div'); E.tachN = html('span'); E.tachT = html('small'); E.tachometr = html('div', '', E.tachT, E.tachN);
  E.karty = html('div', 'karty', ...S.cards.map(karta)); E.ram = html('div', 'ram'); E.ram.setAttribute('aria-hidden', 'true');
  E.wxI = svg('path'); E.wx = html('span'); E.wxW = html('span');
  E.pocasi = html('div', 'pocasi', svg('svg', { width: 24, height: 24, viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none', stroke: '#14302a', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, E.wxI), E.wx, E.wxW);
  E.titul = html('h1', '', S.title + ' ', html('span', '', S.note));
  E.predchozi = tlacitko('', 'Předchozí den', () => { const n = denTed(); dojed(S.days[x > S.days[n].x + 60 ? n : Math.max(0, n - 1)].x); }, ikona('M11 3L5 9l6 6', 18, cara));
  E.dalsi = tlacitko('', 'Další den', () => { const n = denTed(); if (n < S.days.length - 1) dojed(S.days[n + 1].x); }, ikona('M7 3l6 6-6 6', 18, cara));
  E.den = html('span'); E.dny = html('div', 'dny', E.predchozi, E.den, E.dalsi); E.useky = html('div', 'useky');
  E.nav = S.nav.map((q) => { const b = tlacitko('', q.n, () => dojed(q.to), q.n); E.useky.append(b); return b; });
  E.hratI = svg('path', { fill: '#ffffff' }); E.hrat = tlacitko('hrat', '', prehraj, svg('svg', { width: 18, height: 18, viewBox: '0 0 18 18', 'aria-hidden': 'true' }, E.hratI));
  const nav = html('nav', '', ...(S.days.length > 1 ? [E.dny] : []), E.useky, E.hrat); nav.setAttribute('aria-label', 'Úseky cesty'); E.navEl = nav;
  plocha.append(obloha, html('div', 'dest', E.dest, E.mlha), svg('svg', { class: 'platno svet', role: 'img', 'aria-label': 'Výškový profil trasy s okolní krajinou' }, E.svet), E.udalost, html('div', 'osaCas'), html('div', 'osaKm'), E.casy, E.kmy, E.stojime, html('div', 'sipka'), html('div', 'budik', E.hodiny, E.tachometr), E.karty, E.ram, E.pocasi, html('header', '', E.titul, nav));
}

function karta(c) {
  const h = html('h2', '', c.h), p = html('p', '', c.t); let telo;
  const obrazek = () => { const i = html('img'); i.src = c.src; i.alt = c.alt; i.draggable = false; i.loading = 'lazy'; const o = html('div', 'obrazek', i); if (c.vid) o.append(svg('svg', { width: 84, height: 84, viewBox: '0 0 84 84', 'aria-hidden': 'true' }, svg('circle', { cx: 42, cy: 42, r: 40, fill: '#ffffff' }), svg('path', { d: 'M33 24l28 18-28 18z', fill: '#14302a' }))); return o; };
  if (c.plain) telo = html('div', 'text' + (c.big ? ' titul' : ''), h, p, ...(c.sum ? [html('p', 'souhrn', c.sum)] : []));
  else if (c.full) telo = html('div', 'plna', obrazek(), html('div', 'popis', h, p));
  else telo = html('div', 'pulena', obrazek(), html('div', 'popis', h, p));
  c.zavoj = html('div', 'zavoj'); return (c.el = html('article', 'karta' + (c.fg === '#ffffff' ? ' tmava' : ''), telo, c.zavoj));
}

function rozmer() {
  z = Math.min(1, okno.clientHeight / 760); W = Math.round(okno.clientWidth / z); H = Math.round(okno.clientHeight / z);
  styl(plocha, { width: W + 'px', height: H + 'px', transform: 'scale(' + z + ')' }); okno.classList.toggle('uzke', W < 720); kresli();
}
const denTed = () => S.dayOf(lin(S.P, x, 'x', 't'));
function posun(n) { x = Math.min(S.L, Math.max(0, n)); if (!posun.ceka) posun.ceka = requestAnimationFrame(() => { posun.ceka = 0; kresli(); }); }
function stuj() { cancelAnimationFrame(snimek); if (hraje) { hraje = false; kresli(); } }
function dojed(cil) {
  stuj(); if (klid()) return posun(cil);
  const od = x, t0 = performance.now(), f = (t) => { const u = Math.min(1, Math.max(0, (t - t0) / 1400)); posun(od + (cil - od) * u * u * (3 - 2 * u)); if (u < 1) snimek = requestAnimationFrame(f); };
  snimek = requestAnimationFrame(f);
}
function prehraj() {
  if (hraje) return stuj();
  cancelAnimationFrame(snimek); if (x >= S.L - 10) posun(0); hraje = true; let minule = performance.now();
  const f = (t) => { posun(x + Math.max(0, Math.min(50, t - minule)) * 0.17); minule = t; if (x >= S.L) return stuj(); snimek = requestAnimationFrame(f); };
  snimek = requestAnimationFrame(f); kresli();
}
function ovladani() {
  okno.addEventListener('wheel', (e) => { e.preventDefault(); stuj(); const k = e.deltaMode === 1 ? 32 : 1; posun(x + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * k); }, { passive: false });
  let tah = null;
  okno.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; stuj(); tah = { p: e.clientX, x }; okno.setPointerCapture(e.pointerId); });
  okno.addEventListener('pointermove', (e) => { if (tah) posun(tah.x - (e.clientX - tah.p) / z * 1.6); });
  for (const n of ['pointerup', 'pointercancel']) okno.addEventListener(n, () => { tah = null; });
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const krok = { ArrowRight: 80, ArrowLeft: -80, PageDown: 600, PageUp: -600 }[e.key];
    if (krok) { e.preventDefault(); stuj(); posun(x + krok); } else if (e.key === 'Home') dojed(0); else if (e.key === 'End') dojed(S.L); else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); prehraj(); }
  });
}

function kresli() {
  if (!S || !scena || !W) return;
  const uzke = W < 720, px = (n) => r1(n) + 'px', t = lin(S.P, x, 'x', 't'), km = lin(S.P, x, 'x', 'km'), g = lin(S.P, x, 'x', 'g'), s = S.SEG.find((q) => x <= q.b) || S.SEG[S.SEG.length - 1];
  const jede = !s.wait && lin(S.P, x + 3, 'x', 'g') - lin(S.P, x - 3, 'x', 'g') > 0.5, hodina = +S.hm(t).split(':')[0];
  // karty
  const C = S.cards; let i = 0; while (i < C.length - 2 && x > C[i + 1].x) i++;
  const u = C.length > 1 ? Math.min(1, Math.max(0, ((x - C[i].x) / (C[i + 1].x - C[i].x || 1) - 0.25) / 0.5)) : 0, f = i + u * u * (3 - 2 * u);
  const cw = uzke ? W - 48 : Math.min(680, W - 160), mezi = cw + (uzke ? 40 : 84), top = uzke ? 84 : 86, ch = Math.min(uzke ? 420 : 460, H - top - 384);
  // obloha a počasí
  const w = S.wx(t), p = S.day(t); let q = 0; while (q < SKY.length - 2 && p > SKY[q + 1][0]) q++;
  const v = Math.min(1, Math.max(0, (p - SKY[q][0]) / (SKY[q + 1][0] - SKY[q][0]))), seda = w ? Math.max(0, w.cl - 40) / 60 * 0.8 : 0, tma = p < -0.04 || p > 1.04;
  const nebe = 'rgb(' + SKY[q][1].map((c, j) => c + (SKY[q + 1][1][j] - c) * v).map((c, j) => Math.round(c + ((tma ? [44, 54, 72] : [158, 176, 186])[j] - c) * seda)).join(',') + ')';
  const mokro = w && (w.r > 0 || (w.k >= 51 && w.k < 71) || (w.k >= 80 && w.k < 85) || w.k >= 95);
  okno.style.background = nebe;
  const posunX = (e, n) => e.setAttribute('transform', 'translate(' + r1(W / 2 - n) + ' 0)');
  posunX(E.hvezdy, 0); posunX(E.mraky, x * 0.45); posunX(E.daleko, g * 0.3); posunX(E.stred, g * 0.6); posunX(E.svet, g);
  E.hvezdy.style.opacity = tma ? (w ? Math.max(0, 1 - w.cl / 80) : 1) : 0;
  E.mraky.setAttribute('fill', tma ? '#4a566e' : w && w.cl > 80 ? '#dfe6ea' : '#ffffff'); E.mraky.style.opacity = w ? Math.min(1, w.cl / 70) : 0;
  E.dest.style.display = mokro ? '' : 'none'; if (mokro) E.dest.style.opacity = Math.min(0.85, 0.3 + w.r * 0.22); E.mlha.style.opacity = w && w.k >= 45 && w.k < 50 ? 0.55 : 0;
  E.casy.style.transform = 'translateX(' + r1(-x) + 'px)'; E.kmy.style.transform = 'translateX(' + r1(-g) + 'px)';
  // událost: bublina se ukáže o něco dřív, scéna se do ní plynule přelije
  const trva = (e) => e.b > e.a, ev = S.evs.find((e) => x > e.a - (trva(e) ? 20 : 110) && x < e.b + (trva(e) ? 60 : 110));
  const rampa = ev ? (trva(ev) ? Math.min((x - ev.a + 6) / 45, (ev.b - x) / 45) : (70 - Math.abs(x - ev.a)) / 35) : 0, sila = Math.min(1, Math.max(0, rampa));
  scena.nakresli({ s, x, u: g, jede, udalost: ev, sila, hodina, vecer: p > 0.97 || p < -0.04 });
  const vb = 330 - S.py(g) + 1;
  E.udalost.style.display = ev ? '' : 'none';
  if (ev) { napis(E.udH, ev.h); napis(E.udT, ev.t); styl(E.udalost, { left: uzke ? '24px' : 'calc(50% + 130px)', bottom: px(uzke ? (vb > 225 ? 100 : vb + 84) : Math.min(vb + 42, H - top - ch - 34 - E.udalost.offsetHeight)), width: uzke ? 'calc(100% - 48px)' : '290px' }); }
  const drzi = S.stops.find((k) => x > k.a + 1 && x < k.b - 1); E.stojime.style.display = drzi ? '' : 'none'; if (drzi) napis(E.stojime, drzi.t);
  const asi = s.est ? '≈ ' : ''; napis(E.hodiny, asi + S.hm(t)); const tach = S.tacho(s, km); napis(E.tachN, asi + tach.n.toFixed(1).replace('.', ',') + ' km'); napis(E.tachT, tach.t); E.tachometr.className = (tach.t ? 'druh' : '') + (tach.stoji ? ' stoji' : '');
  styl(E.karty, { top: top + 'px', height: ch + 'px', transform: 'translateX(' + r1(-f * mezi) + 'px)' });
  C.forEach((c, j) => { const videt = Math.abs(j - f) < 2.2; c.el.style.display = videt ? '' : 'none'; if (videt) { styl(c.el, { left: px(j * mezi - cw / 2), width: cw + 'px' }); styl(c.zavoj, { background: nebe, opacity: r1(Math.min(0.5, Math.abs(j - f) * 0.9) * 100) / 100 }); } });
  styl(E.ram, { top: top + 'px', width: cw + 24 + 'px', height: ch + 24 + 'px', borderColor: info(s.m).barva });
  E.pocasi.style.display = w && !(uzke && ev) ? '' : 'none';
  if (w) {
    napis(E.wx, Math.round(w.c) + ' °C, ' + wxText(w.k, w.cl)); napis(E.wxW, 'vítr ' + Math.round(w.v) + ' km/h');
    E.wxI.setAttribute('d', w.cl <= 45 ? (tma ? 'M20 14.5A8.500 8.500 0 1 1 9.500 4 7 7 0 0 0 20 14.500z' : SUN) : mokro ? CLD + 'M8 19l-1 3M13 19l-1 3M17 19l-1 3' : CLD);
    styl(E.pocasi, { top: uzke ? px(top + ch + 22) : '16px', left: uzke ? '50%' : W >= 1180 ? '408px' : '24px', transform: uzke ? 'translateX(-50%)' : 'none' });
  }
  styl(E.titul, { display: W >= 1180 ? '' : 'none', color: tma || p > 0.99 ? '#ffffff' : '#14302a' });
  const n = S.dayOf(t), D = S.days[n]; napis(E.den, D.lab + ' · ' + D.date); E.predchozi.style.opacity = n > 0 ? 1 : 0.35; E.dalsi.style.opacity = n < S.days.length - 1 ? 1 : 0.35;
  E.navEl.style.maxWidth = uzke ? '100%' : W >= 1180 ? 'calc(100% - 640px)' : 'calc(100% - 270px)'; E.useky.style.display = uzke && S.days.length > 1 ? 'none' : '';
  let ted = 0; S.nav.forEach((k, j) => { if (x >= k.a) ted = j; }); E.nav.forEach((b, j) => { b.style.display = S.nav[j].d === n ? '' : 'none'; b.classList.toggle('ted', j === ted); });
  E.hrat.setAttribute('aria-label', hraje ? 'Pozastavit' : 'Přehrát cestu'); E.hratI.setAttribute('d', hraje ? 'M3 2h4v14H3zM11 2h4v14h-4z' : 'M4 1l13 8-13 8z');
}

addEventListener('hashchange', () => location.reload());
start().catch((e) => { console.error(e); plocha.textContent = ''; plocha.style.width = '100%'; plocha.style.height = '100%'; const p = html('p', '', 'Cestu se nepodařilo načíst (' + e.message + ').'); p.id = 'zprava'; plocha.append(p); });
