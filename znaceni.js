// Značky podél trati: začátek a konec obce, hranice států. Barvy a názvy států jsou v knihovně.
const NS = 'http://www.w3.org/2000/svg', r = (n) => Math.round(n * 10) / 10;
const svg = (t, a = {}, ...deti) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...deti); return e; };
const PISMENO = 8.6, RADEK = 17, TMAVA = '#14302a';
// dlouhý název se zlomí na dva řádky v mezeře nejblíž středu
export function radky(n) { if (n.length < 13 || !n.includes(' ')) return [n]; const m = [...n.matchAll(/ /g)].map((q) => q.index).sort((a, b) => Math.abs(a - n.length / 2) - Math.abs(b - n.length / 2))[0]; return [n.slice(0, m), n.slice(m + 1)]; }
const sirka = (n) => Math.max(48, Math.max(...radky(n).map((q) => q.length)) * PISMENO + 18);
export const NAPIS = 'HRANIČNÍ KONTROLA';
// polovina místa, které značka na trase potřebuje
export const pulka = (z) => z.druh === 'hranice' ? (z.kontrola ? 118 : Math.max(66, sirka(z.nazev)) / 2 + 6) : sirka(z.nazev) / 2 + 4;

const text = (n, x, y, a) => svg('text', { x, y, 'text-anchor': 'middle', 'font-family': 'Barlow, sans-serif', 'font-weight': 700, 'font-size': 15, ...a }, n);
const sloupek = (x, y, h) => svg('path', { d: 'M' + r(x) + ' 4V' + r(y - h), stroke: '#6d7d80', 'stroke-width': 4, fill: 'none' });
function tabule(n, b, dole, konec) {
  const R = radky(n), w = sirka(n), h = R.length * RADEK + 9, x = -w / 2, y = -dole - h, e = svg('g', {}, sloupek(-w / 2 + 10, 0, dole), sloupek(w / 2 - 10, 0, dole), svg('rect', { x, y, width: w, height: h, rx: 4, fill: b.pozadi, stroke: b.pozadi, 'stroke-width': 5 }), svg('rect', { x, y, width: w, height: h, rx: 4, fill: b.pozadi, stroke: b.okraj, 'stroke-width': 2 }));
  R.forEach((q, i) => e.append(text(q, 0, y + 17.5 + i * RADEK, { fill: b.pismo })));
  if (konec) e.append(svg('path', { d: 'M' + r(x + 3) + ' ' + r(-dole - 3) + 'L' + r(x + w - 3) + ' ' + r(y + 3), stroke: '#c92b25', 'stroke-width': 4 }));
  return e;
}
const hvezda = (x, y, p) => { let d = ''; for (let i = 0; i < 10; i++) { const u = i * Math.PI / 5, q = i % 2 ? p * 0.42 : p; d += (i ? 'L' : 'M') + r(x + Math.sin(u) * q) + ' ' + r(y - Math.cos(u) * q); } return d + 'z'; };
const kruhHvezd = (x, y, R, p) => { let d = ''; for (let i = 0; i < 12; i++) d += hvezda(x + Math.sin(i * Math.PI / 6) * R, y - Math.cos(i * Math.PI / 6) * R, p); return svg('path', { d, fill: '#ffd23f' }); };
const patnik = (x) => svg('path', { d: 'M' + (x - 5) + ' 4v-22h10v22z', fill: '#ffffff', stroke: TMAVA, 'stroke-width': 1.5 });
function statni(z, dole) { // do státu EU modrá tabule s hvězdami, jinam bílá
  const R = radky(z.nazev), w = Math.max(66, sirka(z.nazev)), h = (z.eu ? 38 : 8) + R.length * RADEK, y = -dole - h, e = svg('g', {}, sloupek(0, 0, dole), svg('rect', { x: -w / 2, y, width: w, height: h, rx: 5, fill: z.eu ? '#1f4fa3' : '#ffffff', stroke: z.eu ? '#ffffff' : TMAVA, 'stroke-width': 2 }));
  if (z.eu) e.append(kruhHvezd(0, y + 20, 12, 3.6)); R.forEach((q, i) => e.append(text(q, 0, y + (z.eu ? 48 : 17) + i * RADEK, { fill: z.eu ? '#ffffff' : TMAVA }))); return e;
}
function prechod(z) { // střecha přes silnici, budka a zvednutá závora
  const e = svg('g', {}, svg('path', { d: 'M-66 4V-82M66 4V-82', stroke: '#8b9a9b', 'stroke-width': 6 }), svg('path', { d: 'M22 4v-46h38v46z', fill: '#e9e4da' }), svg('path', { d: 'M27 -36h28v16h-28z', fill: '#d9f0f7' }), svg('path', { d: 'M18 -42h46v-6h-46z', fill: '#6d7d80' }));
  if (z.zavora) e.append(svg('path', { d: 'M-44 4v-24h10v24z', fill: '#6d7d80' }), svg('path', { d: 'M-39 -18L-16 -78', stroke: '#ffffff', 'stroke-width': 6 }), svg('path', { d: 'M-39 -18L-16 -78', stroke: '#c92b25', 'stroke-width': 6, 'stroke-dasharray': '9 9' }));
  e.append(svg('rect', { x: -88, y: -106, width: 176, height: 25, rx: 3, fill: '#c92b25' }), text(NAPIS, 0, -88, { fill: '#ffffff', 'letter-spacing': 0.4 })); return e;
}
export function znacka(z, knihovna) {
  if (z.druh !== 'hranice') return tabule(z.nazev, knihovna.znacky[(knihovna.staty[z.stat] || {}).znacka] || knihovna.znacky.bila, 40, z.druh === 'konec');
  const e = svg('g'); if (!z.kontrola) { e.append(patnik(-Math.max(66, sirka(z.nazev)) / 2 + 6), statni(z, 52)); return e; }
  e.append(prechod(z)); return e;
}
