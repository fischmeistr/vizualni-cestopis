// Úvodní stránka: seznam cest ze souboru cesty/seznam.json. Vyrábí ho nastroje/seznam.py.
const html = (t, trida, ...deti) => { const e = document.createElement(t); if (trida) e.className = trida; e.append(...deti.filter(Boolean)); return e; };
const MESICE = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
const cislo = (n) => (n < 10 ? String(n).replace('.', ',') : Math.round(n)) + '\u00a0km';
function kdy(od, doo) {
  const [r, m, d] = od.split('-').map(Number), [r2, m2, d2] = doo.split('-').map(Number), konec = d2 + '. ' + MESICE[m2 - 1] + ' ' + r2;
  return od === doo ? konec : r !== r2 ? d + '. ' + MESICE[m - 1] + ' ' + r + ' až ' + konec : m !== m2 ? d + '. ' + MESICE[m - 1] + ' až ' + konec : d + '. až ' + konec;
}
// zmenšený profil trasy, barvy podle dopravy
function profil(c) {
  const v = c.profil.map((p) => p[1]), lo = Math.min(...v), roz = Math.max(150, Math.max(...v) - lo), y = (n) => (62 - (n - lo) / roz * 44).toFixed(1), body = c.profil.map((p) => (p[0] * 1000).toFixed(1) + ' ' + y(p[1]));
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 1000 90'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true'); s.classList.add('profil');
  const cesta = (d, a) => { const e = document.createElementNS(s.namespaceURI, 'path'); e.setAttribute('d', d); for (const k in a) e.setAttribute(k, a[k]); s.append(e); };
  cesta('M0 90L' + body.join('L') + 'L1000 90z', { fill: '#1d4a3d' });
  for (const [a, b, barva] of c.pruhy) cesta('M' + c.profil.map((p, i) => [p[0], body[i]]).filter((q) => q[0] >= a - 1e-6 && q[0] <= b + 1e-6).map((q) => q[1]).join('L'), { fill: 'none', stroke: barva, 'stroke-width': 7, 'vector-effect': 'non-scaling-stroke', 'stroke-linejoin': 'round' });
  return s;
}
function polozka(c) {
  const a = html('a', 'cesta'); a.href = '#' + c.jmeno; let obr = null; if (c.obrazek) { obr = html('div', 'foto'); const i = html('img'); obr.append(i); i.src = 'cesty/' + c.jmeno + '/' + c.obrazek; i.alt = ''; i.loading = 'lazy'; }
  a.append(html('div', 'horni', obr, html('div', 'slova', html('h3', '', c.nazev), html('p', 'kdy', kdy(c.od, c.do)), c.perex && html('p', '', c.perex), html('p', 'delky', c.delky.map(([j, k]) => j + ' ' + cislo(k)).join(', ')))), profil(c)); return a;
}
export async function seznam(misto) {
  const r = await fetch('cesty/seznam.json'); if (!r.ok) throw new Error('seznam: ' + r.status); const cesty = await r.json(), prave = cesty.filter((c) => !c.ukazka), ukazky = cesty.filter((c) => c.ukazka);
  document.title = 'Cestopisy'; document.documentElement.classList.add('seznam');
  misto.replaceWith(html('main', 'cesty', html('h1', '', 'Cestopisy'), html('div', 'mriz', ...prave.map(polozka)), ukazky.length ? html('h2', '', 'Smyšlené ukázky') : null, html('div', 'mriz', ...ukazky.map(polozka))));
}
