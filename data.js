import { pulka } from './znaceni.js';

export const r1 = (n) => Math.round(n * 10) / 10, px = (n) => r1(n) + 'px';
export const DILEK = 1200;
const mins = (s) => Date.parse(s) / 60000;
const offs = (s) => { const m = /([+-])(\d\d):(\d\d)$/.exec(s); return m ? (m[1] === '-' ? -1 : 1) * (m[2] * 60 + +m[3]) : 0; };
// index úseku, do kterého hodnota patří; pole je podle klíče seřazené (půlení, dlouhé cesty mají tisíce bodů)
const kde = (A, x, k) => { let a = 0, b = A.length - 2; while (a < b) { const m = (a + b) >> 1; if (x > A[m + 1][k]) a = m + 1; else b = m; } return Math.max(0, a); };
export const lin = (A, x, kx, ky) => { const i = kde(A, x, kx); const a = A[i], b = A[i + 1], h = b[kx] - a[kx]; return h ? a[ky] + (b[ky] - a[ky]) * Math.min(1, Math.max(0, (x - a[kx]) / h)) : a[ky]; };
const tri = (x, y, w, h) => 'M' + r1(x - w / 2) + ' ' + r1(y) + 'L' + r1(x) + ' ' + r1(y - h) + 'L' + r1(x + w / 2) + ' ' + r1(y) + 'z';
const box = (x, y, w, h) => 'M' + r1(x) + ' ' + r1(y) + 'h' + r1(w) + 'v' + r1(h) + 'h' + r1(-w) + 'z';

// Převede datový soubor cesty na křivky, osy a karty. `info(doprava)` vrací vlastnosti prostředku z knihovny.
export function build(d, info, staty = {}) {
  const stays = (m) => info(m).pobyt;
  const T = d.trasa.map((p) => ({ t: mins(p.cas), km: p.km, e: p.vyska }));
  // chybějící výšky se doplní mezi sousedními známými body
  const K = T.filter((p) => p.e != null); T.forEach((p) => { if (p.e == null) p.e = K.length > 1 ? lin(K, p.t, 't', 'e') : K.length ? K[0].e : 300; });
  // dvě nezávislé osy: x = posun časové osy a obsahu, g = posun trasy a kilometrovníku; když kilometry stojí, stojí i g
  const evs = d.udalosti || [], obs = d.obsah || [], P = [], SEG = [], STOP = []; let X = 0, Gx = 0;
  // značky obcí jen u silnice, hranice všude; kam se začátek nebo konec úseku trefí doprostřed obce, tam značka není
  const ZN = [], stat = (k) => staty[k] || { nazev: k };
  const znackyUseku = (u, k0, k1, w) => {
    const v = (k) => k > k0 + 0.02 && k < k1 - 0.02, A = [];
    for (const h of d.hranice || []) if (h.km >= k0 && h.km <= k1 && k1 > k0 && !ZN.some((z) => z.zdroj === h)) A.push({ km: h.km, druh: 'hranice', zdroj: h, nazev: stat(h.do).nazev, eu: stat(h.do).eu, kontrola: h.kontrola, zavora: info(u.doprava).draha === 'silnice', dulezite: 1e9 });
    if (info(u.doprava).draha === 'silnice') for (const o of d.obce || []) for (const [druh, k] of [['obec', o.odKm], ['konec', o.doKm]]) if (v(k)) A.push({ km: k, druh, zdroj: o, nazev: o.nazev, stat: o.stat, dulezite: (o.typ === 'mesto' ? 1e6 : 0) + o.doKm - o.odKm });
    A.sort((a, b) => a.km - b.km);
    // úsek se kvůli značkám smí prodloužit nejvýš na dvojnásobek, potom ustoupí nejkratší vesnice
    for (;;) { const misto = A.reduce((a, z) => a + 2 * pulka(z) + 8, 0); if (misto <= 2 * w) break; const z = A.reduce((a, b) => b.dulezite < a.dulezite ? b : a); if (z.dulezite >= 1e9) break; for (let i = A.length - 1; i >= 0; i--) if (A[i].zdroj === z.zdroj) A.splice(i, 1); }
    ZN.push(...A); return A;
  };
  for (const u of d.useky) {
    const t0 = mins(u.od), t1 = mins(u.do), at = (t) => ({ t, km: lin(T, t, 't', 'km'), e: lin(T, t, 't', 'e') });
    const pts = [at(t0), ...T.filter((p) => p.t > t0 && p.t < t1), at(t1)], k0 = pts[0].km, dk = pts[pts.length - 1].km - k0, dt = t1 - t0, wait = stays(u.doprava);
    const n = obs.filter((o) => mins(o.cas) >= t0 && mins(o.cas) < t1).length;
    const w = info(u.doprava).spi ? Math.min(1100, Math.max(700, 430 * n, 32 * Math.sqrt(dt))) : wait ? Math.min(600, Math.max(200, 430 * (n - 1), 60 * Math.sqrt(dt))) : Math.max(500, 430 * n, 140 * Math.sqrt(dt) + 90 * Math.sqrt(dk));
    const sx = X, sg = Gx, span = (d, k) => w * (dk ? (d / dt + k / dk) / 2 : d / dt);
    if (!P.length) P.push({ x: 0, g: 0, t: t0, km: k0, e: pts[0].e });
    const Zu = wait ? [] : znackyUseku(u, k0, k0 + dk, w), roztah = [];
    for (const z of Zu) { const i = pts.findIndex((p, j) => j && pts[j].km > pts[j - 1].km && z.km <= pts[j].km), p = pts[i - 1], q = pts[i], f = i > 0 ? (z.km - p.km) / (q.km - p.km) : 0; if (i > 0 && f > 0.001 && f < 0.999) pts.splice(i, 0, { t: p.t + (q.t - p.t) * f, km: z.km, e: p.e + (q.e - p.e) * f }); }
    // mezi sousedními značkami musí být dost místa, tam se trasa roztáhne
    const krok = (p, q) => q.km - p.km < 0.001 ? 0 : span(q.t - p.t, q.km - p.km);
    for (let j = 0; j <= Zu.length; j++) {
      const a = Zu[j - 1], b = Zu[j], ka = a ? a.km : k0, kb = b ? b.km : k0 + dk, chce = (a ? pulka(a) + 4 : 0) + (b ? pulka(b) + 4 : 0); let ma = 0, od = 0, po = -1;
      for (let i = 1; i < pts.length; i++) if (pts[i - 1].km >= ka - 1e-3 && pts[i].km <= kb + 1e-3) { if (po < 0) od = i; po = i; ma += krok(pts[i - 1], pts[i]); }
      if (ma > 0 && ma < chce) for (let i = od; i <= po; i++) roztah[i] = chce / ma;
    }
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], k = q.km - p.km, still = k < 0.001, h = still ? Math.max(wait ? 0 : 180, span(q.t - p.t, 0)) : span(q.t - p.t, k) * (roztah[i] || 1);
      if (still) { const z = STOP[STOP.length - 1]; if (z && z.b === X && z.m === u.doprava) { z.b = X + h; z.t1 = q.t; } else STOP.push({ a: X, b: X + h, t0: p.t, t1: q.t, m: u.doprava, wait }); }
      X += h; if (!still) Gx += h; P.push({ x: X, g: Gx, t: q.t, km: q.km, e: q.e });
    }
    SEG.push({ m: u.doprava, lide: u.lide, wait, est: u.presnost === 'odhad', a: sx, b: X, ga: sg, gb: Gx, k0, k1: k0 + dk, t0, t1 });
  }
  const G = P.filter((p, i) => !i || p.g > P[i - 1].g + 0.01); if (G.length < 2) G.push({ ...G[0], g: G[0].g + 1 });
  const L = X, LG = Gx, D = G.map((p, i) => i < G.length - 1 ? (G[i + 1].e - p.e) / (G[i + 1].g - p.g) : 0);
  const TAN = G.map((p, i) => { const a = D[i - 1], b = D[i]; return !i || i === G.length - 1 || a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  const es = P.map((p) => p.e), lo = Math.min(...es), sc = Math.min(0.3, 137 / Math.max(150, Math.max(...es) - lo));
  const py = (x) => {
    const i = kde(G, x, 'g');
    const h = G[i + 1].g - G[i].g, u = Math.min(1, Math.max(0, (x - G[i].g) / h)), v = u * u, w = v * u;
    return 187 - ((2 * w - 3 * v + 1) * G[i].e + (w - 2 * v + u) * h * TAN[i] + (3 * v - 2 * w) * G[i + 1].e + (w - v) * h * TAN[i + 1] - lo) * sc;
  };
  const xT = (t) => lin(P, t, 't', 'x');
  const gT = (t) => lin(P, t, 't', 'g'), xK = (k) => lin(G, k, 'km', 'g');
  // čáry se dělí po dílcích, aby web mohl kreslit jen ty, které jsou vidět
  const usek = (a, b, dy) => { let s = ''; for (let x = a; x < b + 10; x += 10) { const q = Math.min(x, b); s += (s ? 'L' : 'M') + r1(q) + ' ' + r1(py(q) + (dy || 0)); } return s; };
  const dilky = (a, b, f) => { let s = ''; for (let x = a; x < b;) { const k = Math.min(b, (Math.floor(x / DILEK) + 1) * DILEK); s += f(x, k); x = k; } return s; };
  const line = (a, b, dy) => dilky(a, b, (x, k) => usek(x, k < b ? k + 0.5 : k, dy));
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const o = { L, SEG, P, py, xT, trees: '', trees2: '', trunks: '', bld: '', bld2: '', roofs: '', win: '', round: '', rocks: '', rocks2: '', water: '', waves: '', piers: '', bPole: '', bLouka: '', bLes: '', bMesto: '', bSkaly: '', rail: '', road: '', dirt: '', stone: '', kameny: '', kameny2: '', trail: '' };
  // mezi značkami obce stojí domy, i když je krajina v datech hrubší
  let okoli = d.okoli || []; for (const q of d.obce || []) if (ZN.some((z) => z.zdroj === q)) okoli = [...okoli.flatMap((z) => z.nazev || z.doKm <= q.odKm || z.odKm >= q.doKm ? [z] : [{ ...z, doKm: Math.min(z.doKm, q.odKm) }, { ...z, odKm: Math.max(z.odKm, q.doKm) }].filter((k) => k.doKm > k.odKm)), { odKm: q.odKm, doKm: q.doKm, typ: q.typ || 'vesnice' }];
  const Z = okoli.sort((a, b) => a.odKm - b.odKm).map((z) => ({ a: z.odKm <= 0 ? -1400 : xK(z.odKm), b: z.doKm >= P[P.length - 1].km ? LG + 1500 : xK(z.doKm), z: z.typ, n: z.nazev }));
  if (!Z.length) Z.push({ a: -1400, b: LG + 1500, z: 'louka' });
  o.places = (d.mista || []).map((m) => ({ x: px(xK(m.km)), t: m.nazev + (m.vyska ? ', ' + String(m.vyska).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + ' m' : '') }));
  o.znaceni = ZN.map((z) => ({ ...z, g: xK(z.km) }));
  for (const z of o.znaceni) if (z.druh === 'hranice') o.places.push({ x: px(z.g), t: stat(z.zdroj.z).nazev + ' | ' + z.nazev, hranice: true });
  for (const { a, b, z, n } of Z) {
    if (n) o.places.push({ x: px((a + b) / 2), t: n });
    const band = { mesto: 'bMesto', vesnice: 'bLouka', pole: 'bPole', louka: 'bLouka', les: 'bLes', skaly: 'bSkaly' }[z];
    if (band) o[band] += line(a, b, 7);
    if (z === 'les') {
      for (let x = a + 6; x < b - 6; x += 22 + R() * 14) o.trees2 += tri(x, py(x) + 6, 32, 52 + R() * 26);
      for (let x = a + 14; x < b - 10; x += 26 + R() * 26) { const h = 34 + R() * 20, y = py(x) + 2; o.trunks += 'M' + r1(x) + ' ' + r1(y) + 'v-9'; o.trees += tri(x, y - 7, 30, h * 0.7) + tri(x, y - 7 - h * 0.36, 23, h * 0.66); }
    }
    if (z === 'mesto') for (let x = a + 8; x < b - 50;) {
      const w = 34 + R() * 28, h = 42 + R() * 46, y = py(x + w / 2) + 6, k = R() > 0.5 ? 'bld' : 'bld2'; o[k] += box(x, y - h, w, h);
      if (R() > 0.4) o.roofs += 'M' + r1(x - 3) + ' ' + r1(y - h) + 'l' + r1(w / 2 + 3) + ' -15l' + r1(w / 2 + 3) + ' 15z';
      for (let c = x + 7; c < x + w - 9; c += 13) for (let q = y - h + 8; q < y - 18; q += 16) o.win += box(c, q, 6, 8);
      x += w + (R() > 0.7 ? 18 : 3);
    }
    if (z === 'vesnice') for (let x = a + 14; x < b - 44; x += 62 + R() * 26) { const y = py(x + 20) + 6; o.bld += box(x, y - 26, 40, 26); o.roofs += 'M' + r1(x - 5) + ' ' + r1(y - 26) + 'l25 -20l25 20z'; o.win += box(x + 8, y - 19, 7, 8) + box(x + 25, y - 19, 7, 8); }
    if (z === 'pole' || z === 'louka') for (let x = a + 24; x < b - 20; x += 74 + R() * 70) { const y = py(x), r = 13 + R() * 7; o.trunks += 'M' + r1(x) + ' ' + r1(y + 2) + 'v-16'; o.round += 'M' + r1(x - r) + ' ' + r1(y - 13 - r) + 'a' + r1(r) + ' ' + r1(r) + ' 0 1 0 ' + r1(2 * r) + ' 0a' + r1(r) + ' ' + r1(r) + ' 0 1 0 ' + r1(-2 * r) + ' 0z'; }
    if (z === 'skaly') for (let x = a + 16; x < b - 16; x += 44 + R() * 40) { const y = py(x) + 5, h = 12 + R() * 18; o.rocks += 'M' + r1(x - 20) + ' ' + r1(y) + 'l9 ' + r1(-h * 0.7) + 'l12 ' + r1(-h * 0.3) + 'l12 ' + r1(h * 0.4) + 'l8 ' + r1(h * 0.6) + 'z'; o.rocks2 += 'M' + r1(x + 1) + ' ' + r1(y - h) + 'l12 ' + r1(h * 0.4) + 'l8 ' + r1(h * 0.6) + 'h-14z'; }
    if (z === 'voda') {
      const m = (a + b) / 2, y = Math.max(py(a), py(m), py(b)) + 9, q = Math.min(40, (b - a) / 4);
      o.water += 'M' + r1(a) + ' ' + r1(y) + 'H' + r1(b) + 'Q' + r1(b - q) + ' ' + r1(y + 16) + ' ' + r1(m) + ' ' + r1(y + 16) + 'Q' + r1(a + q) + ' ' + r1(y + 16) + ' ' + r1(a) + ' ' + r1(y) + 'z';
      for (let x = a + 50; x < b - 60; x += 52) o.waves += 'M' + r1(x) + ' ' + r1(y + 5 + R() * 7) + 'h22';
      const s = SEG.find((q) => !q.wait && m <= q.gb);
      if (s && info(s.m).draha !== 'pesina') { o.piers += box(a, y - 8, b - a, 6); for (let x = a + 40; x < b - 20; x += 74) o.piers += box(x, y - 4, 9, 18); }
    }
  }
  const nezp = (d.povrch || []).map((q) => [xK(q.odKm), xK(q.doKm), q.typ]); o.povrch = (g) => (nezp.find(([a, b]) => g > a && g < b) || [])[2] || '';
  // kameny různých velikostí, trochu vyčnívají nad cestu
  const kameny = (a, b) => { for (let x = a + 3; x < b - 5; x += 5 + R() * 9) { const w = 4 + R() * 7, h = 3 + R() * 5, y = py(x) + 1 + R() * 3; o[R() > 0.45 ? 'kameny' : 'kameny2'] += 'M' + r1(x - w / 2) + ' ' + r1(y) + 'l' + r1(w * 0.2) + ' ' + r1(-h * 0.8) + 'l' + r1(w * 0.4) + ' ' + r1(-h * 0.2) + 'l' + r1(w * 0.4) + ' ' + r1(h * 0.5) + 'v' + r1(h * 0.5) + 'z'; } };
  SEG.forEach((s, i) => { if (s.wait) return; const a = i ? s.ga : -1400, b = i < SEG.length - 1 ? s.gb : LG + 1500; const D = { kolej: 'rail', pesina: 'trail', silnice: 'road' }[info(s.m).draha]; if (!D) return; if (D !== 'road') { o[D] += line(a, b, 0); return; }
    // nezpevněné kusy silnice mají vlastní vrstvu
    let x = a; for (const [g0, g1, typ] of nezp) { const p = Math.max(x, g0), q = Math.min(b, g1); if (q <= p) continue; if (p > x) o.road += line(x, p, 0); o[typ === 'kamenity' ? 'stone' : 'dirt'] += line(p, q, 0); if (typ === 'kamenity') kameny(p, q); x = q; } if (x < b) o.road += line(x, b, 0); });
  o.ground = dilky(-1400, LG + 1500, (x, k) => usek(x, k + 0.7, 4) + 'V700H' + r1(x) + 'z');
  const hill = (n, base, amp, w) => { let q = 'M-1400 400V' + base, x = -1400; while (x < n) { q += 'q' + w / 2 + ' ' + r1(-amp * (0.7 + R() * 0.9)) + ' ' + w + ' 0'; x += w; } return q + 'V400z'; };
  o.far = hill(LG * 0.3 + 1700, 150, 170, 430); o.mid = hill(LG * 0.6 + 1700, 200, 150, 330);
  o.cloud = ''; for (let x = -1300; x < L * 0.45 + 1500; x += 170 + R() * 150) { const k = 0.8 + R() * 0.9, y = -R() * 470 + 30, f = (n) => r1(n * k); o.cloud += 'M' + r1(x) + ' ' + r1(y) + 'q' + [10, -26, 38, -20, 14, -22, 38, -8, 34, -6, 34, 28].map((n, i) => i === 0 ? f(n) : ' ' + f(n)).join('').trim().replace(/^(\S+ \S+ \S+ \S+) (\S+ \S+ \S+ \S+) (.+)$/, '$1q$2q$3') + 'z'; }
  o.rain = ''; for (let i = 0; i < 80; i++) { const x = R() * 2600 - 100, y = R() * 200; for (let j = -1; j < 6; j++) o.rain += 'M' + r1(x) + ' ' + r1(y + j * 200) + 'l-5 24'; }
  o.bars = SEG.filter((s) => !s.wait).map((s) => { const c = info(s.m).barva; return { x: px(s.ga), w: px(s.gb - s.ga), c: s.est ? 'repeating-linear-gradient(90deg, ' + c + ' 0 14px, #ffffff 14px 22px)' : c }; });
  const dur = (m) => m >= 90 ? Math.round(m / 60) + ' h' : Math.round(m) + ' min';
  // zastávky do dvou minut se nepopisují, na ose by jen překážely
  o.stops = STOP.filter((z) => z.wait || z.t1 - z.t0 >= 3).map((z) => ({ a: z.a, b: z.b, x: px(z.a), w: px(z.b - z.a), t: (z.wait ? info(z.m).nazev : 'stojíme') + ' ' + dur(z.t1 - z.t0) }));
  const posuny = d.trasa.map((p) => ({ t: mins(p.cas), o: offs(p.cas) })).filter((p, i, A) => !i || p.o !== A[i - 1].o);
  o.off = (t) => { let v = posuny[0].o; for (const p of posuny) if (p.t <= t) v = p.o; return v; };
  o.hm = (t) => { const q = new Date((t + o.off(t)) * 60000); return q.getUTCHours() + ':' + String(q.getUTCMinutes()).padStart(2, '0'); };
  const day = (t) => Math.floor((t + o.off(t)) / 1440), names = ['ne', 'po', 'út', 'st', 'čt', 'pá', 'so'];
  const dm = (n) => { const q = new Date(n * 864e5); return q.getUTCDate() + '. ' + (q.getUTCMonth() + 1) + '.'; }, dw = (n) => names[new Date(n * 864e5).getUTCDay()] + ' ' + dm(n);
  const first = day(P[0].t), last = day(P[P.length - 1].t), title = {}; (d.dny || []).forEach((q) => { title[Math.round(Date.parse(q.den) / 864e5)] = q.nazev; });
  o.dayOf = (t) => day(t) - first; o.days = [];
  for (let n = first; n <= last; n++) { const g = SEG.find((q) => !q.wait && day(q.t0) === n), m = P.find((p) => day(p.t) >= n); o.days.push({ x: n === first ? 0 : g ? g.a : Math.min(L, xT(n * 1440 - o.off(m.t))), n: n - first + 1, lab: 'Den ' + (n - first + 1), date: dw(n), name: title[n] || '' }); }
  // kilometrovník: celkem | hlavni (počítá jen hlavní druhy dopravy) | druhy (každý druh má svůj součet) | usek (každý úsek od nuly)
  const km = d.cesta.kilometrovnik || {}, zpusob = km.zpusob || 'druhy', jak = (m) => info(m).jak || info(m).nazev.toLowerCase(), hl = (m) => zpusob !== 'hlavni' || (km.hlavni || []).some((q) => q === m || q === info(m).druh);
  const cislo = (n) => String(Math.round(n * 10) / 10).replace('.', ','), soucet = new Map();
  for (const s of SEG) {
    s.hl = hl(s.m); if (s.wait) continue;
    const klic = zpusob === 'celkem' ? '' : zpusob === 'hlavni' ? (s.hl ? 'h' : 'v' + s.a) : zpusob === 'druhy' ? jak(s.m) : s.a, z = soucet.get(klic) || 0;
    s.posun = zpusob === 'celkem' ? 0 : z - s.k0; soucet.set(klic, z + s.k1 - s.k0);
  }
  // při čekání a vedlejší dopravě platí poslední započítaný stav, před prvním započítaným úsekem nula
  const prvni = SEG.find((s) => !s.wait && s.hl);
  o.tacho = (s, k) => {
    if (zpusob === 'celkem') return { n: k, t: '' };
    const q = !s.wait && s.hl ? s : (SEG.slice(0, SEG.indexOf(s)).reverse().find((w) => !w.wait && w.hl)), v = q || prvni;
    if (!v) return { n: k, t: '' };
    return { n: q ? Math.min(k, q.k1) + q.posun : v.k0 + v.posun, t: zpusob === 'hlavni' && km.hlavni.length > 1 ? '' : jak(v.m), stoji: !s.hl && !s.wait };
  };
  o.times = []; o.kms = []; o.vedlejsi = []; let lt = -99, lk = -99;
  for (const s of SEG) {
    const st = [5, 10, 15, 30, 60, 120, 240].find((q) => q * (s.b - s.a) / (s.t1 - s.t0) >= 100) || 480;
    for (let t = Math.ceil(s.t0 / st) * st; t < s.t1; t += st) { const x = xT(t); if (x - lt > 58) { o.times.push({ x: px(x), t: o.hm(t) === '0:00' ? dw(day(t)) : o.hm(t) }); lt = x; } }
    if (s.wait || s.k1 <= s.k0) continue;
    if (!s.hl) { for (let x = s.ga + 14; x < s.gb - 60; x += 250) o.vedlejsi.push({ x: px(x), t: jak(s.m) + ' ' + cislo(s.k1 - s.k0) + ' km' }); lk = s.gb - 20; continue; }
    const sk = [1, 2, 5, 10, 20, 50, 100, 200].find((q) => q * (s.gb - s.ga) / (s.k1 - s.k0) >= 64) || 500;
    for (let k = Math.ceil((s.k0 + s.posun) / sk - 1e-6) * sk; k < s.k1 + s.posun; k += sk) { const x = lin([{ g: s.ga, km: s.k0 }, ...G.filter((p) => p.km > s.k0 && p.km < s.k1), { g: s.gb, km: s.k1 }], k - s.posun, 'km', 'g'); if (x - lk > 58) { o.kms.push({ x: px(x), t: k + ' km' }); lk = x; } }
  }
  o.evs = evs.map((e) => { const x = xT(mins(e.cas)), gx = gT(mins(e.cas)), i = info.ikona(e.typ); return { a: x, b: e.do ? xT(mins(e.do)) : x, typ: e.typ, kdo: e.kdo, g: gx, h: e.nadpis, t: e.text || '', x: px(gx), y: px(Math.max(118, 330 - py(gx) - 52)), i }; });
  // souhrn: nejdřív hlavní druhy dopravy, pak ostatní podle délky
  const n0 = (n) => n && n < 10 ? cislo(n) : String(Math.round(n)), podle = new Map(); SEG.forEach((s) => { if (!s.wait) { const q = podle.get(jak(s.m)) || { j: jak(s.m), k: 0, hl: s.hl && zpusob === 'hlavni' }; q.k += s.k1 - s.k0; podle.set(q.j, q); } });
  const druhy = [...podle.values()].sort((a, b) => b.hl - a.hl || b.k - a.k).map((q) => q.j + ' ' + n0(q.k) + ' km'), cele = druhy.join(', ');
  const mimo = (d.povrch || []).reduce((a, q) => a + SEG.reduce((v, s) => v + (s.wait || info(s.m).draha !== 'silnice' ? 0 : Math.max(0, Math.min(q.doKm, s.k1) - Math.max(q.odKm, s.k0))), 0), 0);
  const sum = cele[0].toUpperCase() + cele.slice(1) + '. ' + (mimo >= 0.5 ? 'Mimo asfalt ' + n0(mimo) + ' km. ' : '') + (o.days.length > 1 ? o.days.length + (o.days.length < 5 ? ' dny' : ' dní') + ', od ' + dm(first) + ' do ' + dm(last) + ' ' + new Date(last * 864e5).getUTCFullYear() + '.' : 'Od ' + o.hm(P[0].t) + ' do ' + o.hm(P[P.length - 1].t) + '.');
  o.cards = [{ x: 0, plain: true, bg: '#14302a', fg: '#ffffff', h: d.cesta.nazev, t: d.cesta.perex || '', sum, big: true }].concat(obs.map((c) => {
    const x = xT(mins(c.cas)), full = c.typ === 'foto' || c.typ === 'video';
    return { x, plain: c.typ === 'text', full, split: c.typ === 'foto-text', vid: c.typ === 'video', video: c.typ === 'video' ? c.soubor : null, src: c.nahled || c.soubor, alt: c.popis || '', h: c.nadpis, t: c.text || '', sum: '', bg: full ? '#14302a' : '#ffffff', fg: full ? '#ffffff' : '#14302a' };
  }));
  o.days.slice(1).forEach((q) => o.cards.push({ x: q.x, plain: true, bg: '#14302a', fg: '#ffffff', h: q.name || q.lab, t: q.name ? q.lab + ', ' + q.date : q.date, sum: '' }));
  o.cards.sort((p, q) => p.x - q.x);
  o.nav = SEG.filter((s) => !s.wait).map((s) => { const c = o.cards.find((q, i) => i && q.x >= s.a && q.x < s.b); return { a: s.a, d: o.dayOf(s.t0), n: info(s.m).nazev, to: c ? c.x : (s.a + s.b) / 2 }; });
  // počasí: teplota, oblačnost a vítr plynule mezi hodinami; srážky platí pro hodinu, která záznamu předchází
  const W = (d.pocasi || []).map((w) => ({ t: mins(w.cas), c: w.teplota, cl: w.oblacnost, r: w.srazky, s: w.snih || 0, v: w.vitr || 0, k: w.kod }));
  o.wx = (t) => { if (!W.length) return null; const n = W.find((w) => w.t >= t) || W[W.length - 1], f = (k) => W.length > 1 ? lin(W, t, 't', k) : W[0][k]; return { c: f('c'), cl: f('cl'), v: f('v'), r: n.r, s: n.s, k: n.k }; };
  const sun = (d.slunce || []).map((s) => [mins(s.vychod), mins(s.zapad)]);
  o.day = (t) => { if (!sun.length) return 0.5; const s = sun.reduce((a, b) => Math.abs(t - (b[0] + b[1]) / 2) < Math.abs(t - (a[0] + a[1]) / 2) ? b : a); return (t - s[0]) / (s[1] - s[0]); };
  o.note = d.cesta.poznamka ? '(' + d.cesta.poznamka + ')' : ''; o.title = d.cesta.nazev;
  return o;
}
