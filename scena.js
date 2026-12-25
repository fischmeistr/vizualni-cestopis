// Kreslí lidi, prostředky a rekvizity podle knihovny. O konkrétních druzích nic neví, všechno bere z popisů.
import { r1 } from './data.js';

const NS = 'http://www.w3.org/2000/svg';
const g = (rodic, attrs = {}) => { const e = document.createElementNS(NS, 'g'); for (const k in attrs) e.setAttribute(k, attrs[k]); if (rodic) rodic.append(e); return e; };
const ukaz = (e, o) => { e.style.display = o > 0.01 ? '' : 'none'; e.style.opacity = o; };
const mix = (a, b, u) => a + (b - a) * u;
// hodiny [22, 7] platí přes půlnoc
const vHodinach = (h, [od, po]) => od <= po ? h >= od && h < po : h >= od || h < po;
const tmavsi = (c) => /^#[0-9a-f]{6}$/i.test(c) ? '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.8).toString(16).padStart(2, '0')).join('') : c;
let poradi = 0;

function kresba(rodic, knihovna, jmeno, barvy = {}, doplnky = []) {
  const e = g(rodic);
  e.innerHTML = knihovna.kresby[jmeno] || '';
  for (const k in barvy) for (const [n, c] of [[k, barvy[k]], [k + '-z', tmavsi(barvy[k])], [k + '-p', tmavsi(barvy[k])]]) e.style.setProperty('--' + n, c);
  e.querySelectorAll('[data-volitelne]').forEach((q) => { if (!doplnky.includes(q.dataset.volitelne)) q.remove(); });
  // stav (bláto na karoserii, fólie v oknech) se ukáže, jen když si o něj řekne událost nebo pobyt; jako doplněk platí pořád
  e.querySelectorAll('[data-stav]').forEach((q) => { if (doplnky.includes(q.dataset.stav)) q.removeAttribute('data-stav'); else q.style.display = 'none'; });
  return e;
}

// Ohne dvoudílnou končetinu tak, aby její konec došel do bodu (dx, dy) od kořene. ohyb 1 = koleno dopředu, -1 = loket dozadu.
function dosah(dx, dy, a, b, ohyb) {
  const d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, Math.hypot(dx, dy))), cos = (q) => Math.acos(Math.min(1, Math.max(-1, q)));
  const smer = Math.atan2(-dx, dy), horni = smer - ohyb * cos((a * a + d * d - b * b) / (2 * a * d)), dolni = ohyb * (Math.PI - cos((a * a + b * b - d * d) / (2 * a * b)));
  return [horni * 57.2958, dolni * 57.2958];
}

class Postava {
  constructor(rodic, knihovna, osoba) {
    const druh = knihovna.postavy[osoba.postava] || knihovna.postavy.dospely;
    this.druh = druh; this.pozy = knihovna.pozy[druh.kostra]; this.m = druh.meritko;
    this.el = g(rodic);
    this.telo = kresba(this.el, knihovna, druh.kresba || osoba.postava, { ...druh.barvy, ...osoba.barvy }, osoba.doplnky);
    const uces = osoba.uces || 'kratke';
    this.telo.querySelectorAll('[data-ucel]').forEach((q) => { if (q.dataset.ucel !== uces) q.remove(); });
    this.klouby = {};
    this.telo.querySelectorAll('[data-kloub]').forEach((q) => { this.klouby[q.dataset.kloub] = [q, q.dataset.osa]; });
  }
  uhly(jmeno, draha, cas) {
    const p = this.pozy[jmeno] || this.pozy.stoji, f = p.pohon ? (p.pohon === 'draha' ? draha : cas) / (p.perioda * (p.pohon === 'draha' ? this.m : 1)) : 0, v = {};
    for (const k in p.klouby) { const [a, b = 0, c = 0] = p.klouby[k]; v[k] = a + b * Math.sin((f + c) * 6.2832); }
    return { telo: p.telo || 0, posun: p.posun || [0, 0], boky: p.kotva === 'boky', v };
  }
  // poza = základní póza, k = nakolik ji přebíjí póza `do` (0 až 1)
  nastav({ x, y, uhel = 0, poza, do: cil, k = 0, draha, cas, meritko = 1, opora, ruka, zrcadlo }) {
    const A = this.uhly(poza, draha, cas), B = cil ? this.uhly(cil, draha, cas) : A, m = this.m * meritko;
    if (opora) this.opri(A.v, opora, m);
    if (ruka) { const t = A.v.trup || 0; [A.v['ruka-p'], A.v['predlokti-p']] = dosah(ruka[0], ruka[1] + 45, 10, 9, -1); A.v['ruka-p'] -= t; }
    for (const j in this.klouby) { const [e, osa] = this.klouby[j]; e.setAttribute('transform', 'rotate(' + r1(mix(A.v[j] || 0, B.v[j] || 0, k)) + ' ' + osa + ')'); }
    const dx = mix(A.posun[0], B.posun[0], k), dy = mix(A.posun[1] + (A.boky ? 26 : 0), B.posun[1] + (B.boky ? 26 : 0), k);
    this.el.setAttribute('transform', 'translate(' + r1(x) + ' ' + r1(y) + ') rotate(' + r1(uhel) + ') scale(' + (zrcadlo ? -m + ' ' + m : m) + ') translate(' + r1(dx) + ' ' + r1(dy) + ') rotate(' + r1(mix(A.telo, B.telo, k)) + ')');
  }
  // nohy na pedály, ruce na řídítka
  opri(v, { sedlo, pedaly, riditka, klika }, m) {
    if (pedaly) for (const [s, f] of [['p', 0], ['z', Math.PI]]) {
      const [q, w] = dosah((pedaly[0] + Math.sin(klika + f) * pedaly[2] - 2 - sedlo[0]) / m, (pedaly[1] - Math.cos(klika + f) * pedaly[2] - 2 - sedlo[1]) / m, 13, 11, 1);
      v['stehno-' + s] = q; v['lytko-' + s] = w;
    }
    if (riditka) {
      const t = (v.trup || 0) / 57.2958, rx = 19 * Math.sin(t), ry = -19 * Math.cos(t), hx = (riditka[0] - sedlo[0]) / m - rx, hy = (riditka[1] - sedlo[1]) / m - ry;
      const c = Math.cos(-t), s = Math.sin(-t), [q, w] = dosah(hx * c - hy * s, hx * s + hy * c, 10, 9, -1);
      for (const k of ['p', 'z']) { v['ruka-' + k] = q; v['predlokti-' + k] = w; }
    }
  }
}

// Jeden kus prostředku (auto, vagón, kolo). Střed je v bodě 0, zem v y = 0.
class Dil {
  constructor(rodic, knihovna, jmeno, barvy, doplnky) {
    this.el = g(rodic); this.obr = kresba(this.el, knihovna, jmeno, barvy, doplnky);
    this.kola = [...this.obr.querySelectorAll('[data-kolo]')].map((e) => { const [x, y, r] = e.dataset.kolo.split(' ').map(Number); return { e, x, y, r }; });
    this.kliky = [...this.obr.querySelectorAll('[data-klika]')].map((e) => [e, e.dataset.klika]);
    const okna = this.obr.querySelector('[data-okna]');
    this.lide = g(this.el);
    if (okna) {
      const id = 'okna-' + ++poradi, c = document.createElementNS(NS, 'clipPath');
      c.id = id; const o = okna.cloneNode(false); o.removeAttribute('data-okna'); c.append(o); this.el.append(c); this.lide.setAttribute('clip-path', 'url(#' + id + ')');
    }
  }
}

// ukaz a skryj jsou jména stavů a doplňků, k = nakolik platí (0 až 1)
function nastavStav(e, { ukaz: co = [], skryj = [] }, k) {
  for (const n of co) e.querySelectorAll('[data-stav="' + n + '"]').forEach((q) => ukaz(q, k));
  for (const n of skryj) e.querySelectorAll('[data-volitelne="' + n + '"]').forEach((q) => ukaz(q, 1 - k));
}

// gesto pobytu (přípitek) v čase f (0 až 1): kde je ruka, jak je nakloněné to, co drží, a nakolik se má potkat s rukou souseda
function kdeJeRuka(gesto, f, lidi) {
  const K = gesto.kroky.filter((q) => !q.odLidi || lidi >= q.odLidi), i = Math.max(1, K.findIndex((q) => q.cas >= f)), a = K[i - 1], b = K[i], t = Math.min(1, Math.max(0, (f - a.cas) / (b.cas - a.cas || 1))), u = t * t * (3 - 2 * t);
  return { ruka: [mix(a.ruka[0], b.ruka[0], u), mix(a.ruka[1], b.ruka[1], u)], naklon: mix(a.naklon || 0, b.naklon || 0, u), spolu: mix(a.spolu || 0, b.spolu || 0, u) };
}

export class Scena {
  constructor(vrstvy, knihovna, cesta, profil) {
    this.v = vrstvy; this.k = knihovna; this.py = profil.py;
    this.lide = cesta.lide && cesta.lide.length ? cesta.lide : [{ id: 'cestovatel', postava: 'dospely', doplnky: ['batoh'] }];
    this.info = popisDopravy(knihovna, cesta);
    this.sestavy = new Map(); this.odstavene = []; this.prach = null;
    profil.SEG.forEach((s, i) => { const p = this.info(s.m); if (p.odstavene) this.odstav(profil.SEG, i, p.odstavene); });
    // kulisy stojí na místě a jsou vidět už zdálky
    profil.SEG.forEach((s) => { const p = this.info(s.m); if (p.pobyt) (p.kulisy || []).forEach((q) => this.kulisa(q, s.ga)); });
    profil.evs.forEach((e) => { const s = profil.SEG.find((q) => e.a >= q.a && e.a <= q.b); e.recept = s ? recept(knihovna, e.typ, this.info(s.m)) : null; if (e.recept) (e.recept.kulisy || []).forEach((q) => this.kulisa(q, e.g)); });
  }
  kulisa(q, u) {
    const e = kresba(q.pred ? this.v.popredi : this.v.kulisy, this.k, q.kresba, q.barvy), x = u + q.x;
    e.setAttribute('transform', 'translate(' + r1(x) + ' ' + r1(this.py(x)) + ') rotate(' + r1(q.pred ? this.sklon(x, 40) : 0) + ')');
  }
  // prostředek, kterým se přijelo, zůstane stát u pobytu, dokud s ním někdo zase neodjede nebo nestojí jinde
  odstav(useky, i, q) {
    const m = [...useky.slice(0, i).reverse(), ...useky.slice(i + 1)].map((s) => s.m).find((k) => this.info(k).skupina === q.skupina), u = useky[i].ga;
    if (!m) return;
    const p = this.info(m), dal = useky.slice(i + 1).find((s) => s.m === m || (this.info(s.m).odstavene || {}).skupina === q.skupina), el = g(this.v.kulisy);
    let x = u + p.dily.reduce((a, d) => a + d.delka, 0) / 2;
    for (const d of p.dily) { x -= d.delka / 2; kresba(g(el, { transform: 'translate(' + r1(x) + ' ' + r1(this.py(x) - 1) + ') rotate(' + r1(this.sklon(x, d.delka * 0.32)) + ')' }), this.k, d.kresba, p.barvy, p.doplnky); x -= d.delka / 2; }
    this.odstavene.push({ el, q, doplnky: p.doplnky || [], od: useky[i].a, po: useky[i].b, do: dal ? dal.a : Infinity });
  }
  sklon(x, pul) { return Math.atan2(this.py(x + pul) - this.py(x - pul), 2 * pul) * 57.2958; }

  sestava(s) {
    const klic = s.m + '|' + (s.lide || []).join();
    if (this.sestavy.has(klic)) return this.sestavy.get(klic);
    const p = this.info(s.m), el = g(this.v.hraci), S = { el, p, dily: [], lide: [], sirka: 0 };
    const lide = s.lide ? s.lide.map((id) => this.lide.find((q) => q.id === id)).filter(Boolean) : this.lide;
    const vedle = (o) => p.naOsobu && (this.k.postavy[o.postava] || {}).vedleJednostopych;
    S.lide = lide.map((o, i) => ({ o, i, sirka: (this.k.postavy[o.postava] || this.k.postavy.dospely).sirka }));
    if (p.dily && p.dily.length) {
      const jezdci = S.lide.filter((q) => !vedle(q.o)), kusy = [];
      const pocet = (d) => Math.max(0, Math.min(12, d.pocet ? p[d.pocet] ?? (p.vychozi || {})[d.pocet] ?? 1 : 1));
      for (let j = 0; j < (p.naOsobu ? Math.max(1, jezdci.length) : 1); j++) p.dily.forEach((d, n) => { for (let i = 0; i < pocet(d); i++) kusy.push({ d, n: n + i, jezdec: p.naOsobu ? jezdci[j] : null }); });
      const celek = kusy.reduce((q, w) => q + w.d.delka, 0); let x = celek / 2;
      for (const q of kusy) {
        const barvy = { ...p.barvy, ...(q.jezdec && q.jezdec.o.prostredky && q.jezdec.o.prostredky[s.m]) };
        const dil = new Dil(el, this.k, q.d.kresba, barvy, p.doplnky); dil.x = x - q.d.delka / 2; dil.delka = q.d.delka; dil.n = q.n; x -= q.d.delka; S.dily.push(dil);
        if (q.jezdec) { q.jezdec.dil = dil; q.jezdec.misto = p.mista[0]; }
      }
      S.sirka = celek;
      if (!p.naOsobu) S.lide.forEach((q, i) => { const m = p.mista.filter((w) => (w.dil || 0) < S.dily.length)[i]; if (m) { q.misto = m; q.dil = S.dily[m.dil || 0]; } });
      // kdo sedí vzadu, kreslí se dřív
      [...S.lide].sort((a, b) => (b.misto && b.misto.za ? 1 : 0) - (a.misto && a.misto.za ? 1 : 0)).forEach((q) => { if (q.dil) q.uvnitr = new Postava(q.dil.lide, this.k, q.o); });
    }
    const chodci = S.lide.filter((q) => !q.dil), sum = chodci.reduce((a, q) => a + q.sirka, 0); let x = (S.dily.length ? -S.sirka / 2 : sum / 2) + (p.posunLidi || 0);
    chodci.forEach((q) => { q.x = x - q.sirka / 2; x -= q.sirka; });
    // kdo by se do prostředku nevešel, není vidět; u kol běží vedle
    S.lide.forEach((q) => { if (!S.dily.length || vedle(q.o)) q.venku = new Postava(el, this.k, q.o); });
    // co má každý svoje (židle), stojí za ním
    if (p.kOsobe) { S.kusy = g(null); el.prepend(S.kusy); S.lide.forEach((q) => p.kOsobe.forEach((w) => { const e = kresba(S.kusy, this.k, w.kresba, w.barvy); e.dataset.x = q.x + w.x; })); }
    S.rekvizity = new Map(); this.sestavy.set(klic, S); return S;
  }

  // Kdo u pobytu něco drží a co s tím právě dělá. poDvou: lidé se posadí proti sobě po dvojicích, kdo zbude, kouká dopředu.
  gesto(S, s, x, u) {
    const p = S.p, G = p.gesto; if (!G) return null;
    const lide = S.lide.filter((q) => q.venku && q.venku.klouby['predlokti-p']), kolikrat = Math.max(1, Math.round((s.b - s.a) / G.delka)), f = Math.min(0.9999, Math.max(0, (x - s.a) / (s.b - s.a || 1))) * kolikrat % 1, o = kdeJeRuka(G, f, lide.length), ven = new Map();
    const svet = (q, z, [a, b]) => { const w = u + q.x, m = q.venku.m, [px, py] = (q.venku.pozy[p.poza] || {}).posun || [0, 0]; return [w + z * m * (a + px), this.py(w) + 1 + m * (b + py)]; };
    // nejniz: menší postava drží věc výš, aby nezajela pod stůl
    const zved = (q) => G.nejniz == null ? o.ruka : [o.ruka[0], Math.min(o.ruka[1], (G.nejniz - 1) / q.venku.m - ((q.venku.pozy[p.poza] || {}).posun || [0, 0])[1])];
    lide.forEach((q, i) => ven.set(q, { ruka: zved(q), naklon: o.naklon, zrcadlo: !!p.poDvou && i % 2 === 0 && i + 1 < lide.length }));
    S.cinkne = [];
    if (p.poDvou) for (let i = 0; i + 1 < lide.length; i += 2) {
      const [a, b] = [lide[i], lide[i + 1]], A = svet(a, -1, ven.get(a).ruka), B = svet(b, 1, ven.get(b).ruka), stred = [(u + a.x + u + b.x) / 2, (A[1] + B[1]) / 2]; S.cinkne.push([...stred, o.spolu]);
      // obě ruce míří na místo setkání, o půl sklenice vedle
      for (const [q, z, M] of [[a, -1, A], [b, 1, B]]) { const m = q.venku.m, cil = [stred[0] - z * 4.5, stred[1]], r = ven.get(q); r.ruka = [r.ruka[0] + z * (cil[0] - M[0]) / m * o.spolu, r.ruka[1] + (cil[1] - M[1]) / m * o.spolu]; }
    }
    return ven;
  }
  // věc v ruce se kreslí nad stolem, proto není součástí postavy
  drzi(S, q, r, w, y, o) {
    const p = S.p, V = p.vRuce; if (!r || !V) return;
    if (!S.vRuce) S.vRuce = g(S.el);
    if (!q.vec) { const jina = (V.podlePostavy || {})[q.o.postava]; q.vec = kresba(S.vRuce, this.k, jina || V.kresba); }
    // dál, než ruka dosáhne, sklenice neodletí
    const dx = r.ruka[0], dy = r.ruka[1] + 45, d = Math.min(1, 18.99 / Math.hypot(dx, dy)), [px, py] = (q.venku.pozy[p.poza] || {}).posun || [0, 0], m = q.venku.m, z = r.zrcadlo ? -1 : 1;
    ukaz(q.vec, o); q.vec.setAttribute('transform', 'translate(' + r1(w + z * m * (dx * d + px)) + ' ' + r1(y + m * (dy * d - 45 + py)) + ') scale(' + z + ' 1) rotate(' + r1(r.naklon) + ')');
    if (p.gesto.spolu) S.cinkne.forEach(([cx, cy, k], i) => { S.jiskry = S.jiskry || []; const e = S.jiskry[i] || (S.jiskry[i] = kresba(S.vRuce, this.k, p.gesto.spolu)); ukaz(e, k > 0.85 ? o : 0); e.setAttribute('transform', 'translate(' + r1(cx) + ' ' + r1(cy) + ')'); });
  }

  // x = posun časové osy, u = posun trasy, sila = nakolik právě běží událost (0 až 1)
  // prach za vozidlem na nezpevněné cestě
  zvirPrach(u, S, sila, barva) {
    if (!this.prach) { this.prach = g(this.v.hraci); for (let i = 0; i < 7; i++) { const c = document.createElementNS(NS, 'circle'); this.prach.append(c); } }
    this.prach.style.display = sila ? '' : 'none'; if (!sila) return; const zad = u - S.sirka / 2 + 8;
    [...this.prach.children].forEach((c, i, A) => { const f = (u / 90 + i / A.length) % 1, w = zad - f * 70 * sila; c.setAttribute('fill', barva); c.setAttribute('cx', r1(w)); c.setAttribute('cy', r1(this.py(w) - 4 - (f * 20 + (i % 3) * 3) * sila)); c.setAttribute('r', r1((4 + f * 13) * sila)); c.style.opacity = r1((1 - f) * 9) / 10; });
  }
  nakresli({ s, x, u, jede, udalost, sila, hodina, vecer, povrch, mokro }) {
    const S = this.sestava(s), p = S.p, R = sila > 0 && udalost.recept || null, py = this.py;
    for (const q of this.sestavy.values()) q.el.style.display = q === S ? '' : 'none';
    for (const o of this.odstavene) {
      ukaz(o.el, x >= o.od && x < o.do ? 1 : 0); const tady = x < o.po ? 1 : 0;
      nastavStav(o.el, { skryj: o.q.skryj }, tady && Math.min(1, (x - o.od) / 60, (o.po - x) / 60));
      for (const w of o.q.ukaz || []) nastavStav(o.el, { ukaz: [w.co] }, tady && (!w.hodiny || vHodinach(hodina, w.hodiny)) ? 1 : 0);
    }
    if (S.kusy) for (const e of S.kusy.children) { const w = u + +e.dataset.x; e.setAttribute('transform', 'translate(' + r1(w) + ' ' + r1(py(w)) + ')'); }
    this.zvirPrach(u, S, povrch && !mokro && !R && p.draha === 'silnice' && S.dily.length ? (p.skupina === 'jednostope' ? 0.5 : 1) * (povrch === 'kamenity' ? 0.6 : 1) : 0, povrch === 'kamenity' ? '#b5aea2' : '#c2a26e');
    const hlavni = R && (S.lide.find((q) => q.o.id === udalost.kdo) || S.lide[0]), V = R && R.prostredek, spi = p.spi && vHodinach(hodina, p.spi);
    // [vlevo, vpravo]: věci u jednoho kola se rozloží na tu stranu, kde nestojí ostatní
    const vlevo = hlavni && hlavni.dil && S.dily.length > 1 && hlavni.dil.x < 0, strana = (v) => Array.isArray(v) ? v[vlevo ? 0 : 1] : v;
    const role = (q) => {
      if (!R) return null; const kdo = udalost.kdo && S.lide.some((w) => w.o.id === udalost.kdo) ? udalost.kdo : (S.lide[0] || { o: {} }).o.id;
      const hl = q.o.id === kdo, z = (R.postavy || []).find((w) => w.kdo === 'vsichni' || (w.kdo === 0 ? hl : w.kdo === 'posadka' ? !hl && q.dil && hlavni && q.dil === hlavni.dil : w.kdo === 'ostatni' && !hl)); return z || null;
    };
    for (const d of S.dily) {
      const w = u + d.x, moje = V && (V.kdo == null || (hlavni && hlavni.dil === d)), k = moje ? sila : 0, po = V && V.posun || [0, 0];
      d.y = py(w) - 1 + (povrch && p.draha === 'silnice' ? povrch === 'kamenity' ? (Math.sin((u + d.x) / 4) + Math.sin((u + d.x) / 2.3)) * 1.1 : Math.sin((u + d.x) / 6) * 0.9 : 0); d.uhel = this.sklon(w, d.delka * 0.32) + (moje ? (V.naklon || 0) * k : 0); d.w = w + po[0] * k;
      d.el.setAttribute('transform', 'translate(' + r1(d.w) + ' ' + r1(d.y + po[1] * k) + ') rotate(' + r1(d.uhel) + ')' + (moje && V.vyska ? ' scale(1 ' + r1((1 + (V.vyska - 1) * k) * 100) / 100 + ')' : ''));
      if (moje || d.stav) { if (d.stav && d.stav !== V) nastavStav(d.obr, d.stav, 0); if (moje) nastavStav(d.obr, V, k); d.stav = moje ? V : null; }
      const proklouz = moje && V.kolaSeProtaceji ? x * 4 * k : 0;
      d.kola.forEach((c) => c.e.setAttribute('transform', 'rotate(' + r1(((u + proklouz) / c.r * 57.2958) % 360) + ' ' + c.x + ' ' + c.y + ')'));
      d.kliky.forEach(([e, osa]) => e.setAttribute('transform', 'rotate(' + r1(u / 26 * 57.2958 % 360) + ' ' + osa + ')'));
    }
    const podleHodin = (p.pozyPodleHodin || []).find((q) => vHodinach(hodina, q.hodiny)), naMiste = podleHodin ? podleHodin.poza : p.poza || 'stoji';
    const ven = {}, gesto = this.gesto(S, s, x, u);
    for (const q of S.lide) {
      const z = role(q), mimo = z && z.mimo != null, k = z ? sila : 0;
      if (q.uvnitr) {
        const m = q.misto; ukaz(q.uvnitr.el, mimo ? Math.max(0, 1 - 2 * k) : 1);
        q.uvnitr.nastav({ x: m.x, y: m.y, poza: m.poza || 'sedi', meritko: p.meritkoLidi || 1, draha: u, cas: x, opora: m.pedaly && { sedlo: [m.x, m.y], pedaly: m.pedaly, riditka: m.riditka, klika: u / 26 }, do: z && !mimo ? z.poza : null, k: mimo ? 0 : k });
      }
      if (mimo && !q.venku) q.venku = new Postava(S.el, this.k, q.o);
      if (q.venku) {
        const c = z ? z.kdo : '', i = ven[c] = (ven[c] ?? -1) + 1, bx = q.x ?? 0, tx = mimo ? (V && V.kdo != null || p.naOsobu ? (q.dil ? q.dil.x : 0) : 0) + strana(z.mimo) + (z.odKraje ? Math.sign(strana(z.mimo)) * S.sirka / 2 : 0) + i * (z.rozestup || 0) : bx, w = u + (q.dil ? tx : mix(bx, tx, k));
        ukaz(q.venku.el, spi ? 0 : q.dil ? Math.max(0, 2 * k - 1) : 1);
        q.venku.nastav({ x: w, y: py(w) + 1, uhel: z && z.poza === 'lezi' ? this.sklon(w, 25) * k : 0, poza: p.pobyt ? naMiste : p.naOsobu ? 'chuze' : p.poza || 'stoji', do: z ? z.poza : jede || p.pobyt ? null : p.pozaStani || 'stoji', k: q.dil ? 1 : z ? k : jede || p.pobyt ? 0 : 1, draha: u, cas: x, ...(gesto && gesto.get(q)) });
        if (gesto) this.drzi(S, q, gesto.get(q), w, py(w) + 1, spi ? 0 : 1 - k);
      }
    }
    // rekvizity: jen když mají důvod; sDoplnkem se řídí výbavou odstaveného prostředku
    const stoji = this.odstavene.find((o) => o.od === s.a), vybava = stoji ? stoji.doplnky : p.doplnky || [], sedi = (q) => !q.sDoplnkem || vybava.includes(q.sDoplnkem);
    const chci = [...(p.rekvizity || []).map((q) => [q, sedi(q) && (!q.hodiny || vHodinach(hodina, q.hodiny)) && (!q.vecer || vecer) ? q.nabeh ? Math.max(0.02, Math.min(1, (x - s.a) / 60, (s.b - x) / 60)) : 1 : 0]), ...((R && R.rekvizity) || []).map((q) => [q, sila])];
    for (const e of S.rekvizity.values()) ukaz(e, 0);
    for (const [q, o] of chci) {
      if (!o) continue; let e = S.rekvizity.get(q); if (!e) { S.rekvizity.set(q, e = kresba(S.el, this.k, q.kresba, q.barvy)); if (S.vRuce) S.el.insertBefore(e, S.vRuce); }
      const d = S.dily[0], kotva = q.kotva && p[q.kotva], zaklad = q.u != null && hlavni ? hlavni.dil ? hlavni.dil.x : hlavni.x || 0 : 0;
      const w = kotva && d ? d.w + kotva[0] : u + zaklad + strana(q.x), y = (kotva && d ? d.y + kotva[1] : py(w) + (q.y || 0)), f = x / 9;
      const pohyb = q.pohyb === 'stoupat' ? ' translate(' + r1(Math.sin(f / 3) * 5) + ' ' + r1(Math.sin(f / 4) * 4) + ')' : q.pohyb === 'chvet' ? ' scale(' + r1((1 + 0.1 * Math.sin(f)) * 100) / 100 + ')' : '';
      ukaz(e, o); e.setAttribute('transform', 'translate(' + r1(w) + ' ' + r1(y) + ')' + pohyb);
    }
  }
}

// Samostatný obrázek prostředku pro výběr v přípravně. cely = celá souprava, jinak jen první díl. Pěší ukáže člověka.
export function obrazekProstredku(knihovna, p, cely) {
  const svg = document.createElementNS(NS, 'svg'), kolik = (d) => cely ? d.pocet ? Math.max(0, Math.min(12, p[d.pocet] ?? (p.vychozi || {})[d.pocet] ?? 1)) : 1 : d === p.dily[0] ? 1 : 0;
  const dily = (p.dily || []).flatMap((d) => Array(kolik(d)).fill(d)), sirka = dily.reduce((a, d) => a + d.delka, 0) || 44; let x = sirka;
  svg.setAttribute('viewBox', '-4 -84 ' + (sirka + 8) + ' 86'); svg.setAttribute('aria-hidden', 'true');
  for (const d of dily) { kresba(g(svg, { transform: 'translate(' + (x - d.delka / 2) + ' 0)' }), knihovna, d.kresba, p.barvy, p.doplnky); x -= d.delka; }
  if (!dily.length) new Postava(svg, knihovna, { postava: 'dospely' }).nastav({ x: sirka / 2, y: 0, poza: p.poza || 'stoji', draha: 8, cas: 0 });
  return svg;
}

const OBECNA = 'M10 4h3v10h-3zM10 16h3v3h-3z';
function recept(knihovna, typ, p) { const u = knihovna.udalosti[typ]; return u ? u.varianty.find((v) => v.pro.includes(p.pobyt ? 'pobyt' : p.skupina)) || null : null; }

// Spojí zadání z cesty s knihovnou: id prostředku z cesty, jinak přímo druh z knihovny.
export function popisDopravy(knihovna, cesta) {
  const pamet = {};
  const info = (m) => pamet[m] || (pamet[m] = (() => {
    if (knihovna.pobyty[m]) return { ...knihovna.pobyty[m], pobyt: true, skupina: 'pobyt', barva: '#14302a' };
    const z = (cesta.prostredky || []).find((q) => q.id === m) || { druh: m }, p = knihovna.prostredky[z.druh];
    if (!p) return { nazev: z.nazev || m, skupina: '?', draha: 'silnice', barva: '#5a4a8a', dily: [], mista: [], neznamy: true };
    const barvy = { ...p.barvy, ...z.barvy }; return { ...p, ...z, nazev: z.nazev || p.nazev, barvy, doplnky: z.doplnky || [], barva: barvy.hlavni };
  })());
  info.ikona = (typ) => (knihovna.udalosti[typ] || {}).ikona || OBECNA;
  return info;
}
