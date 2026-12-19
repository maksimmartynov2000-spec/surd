'use strict';
// ===================== Корни: точный счёт и запись =====================
// Значение — сумма «рациональное число × корень»: { q: 3/2, s2: 5, c4: 1 } = 3/2 + 5√2 + ∛4.
//   Ключ q — рациональная часть, sN — квадратный корень из N, cN — кубический корень из N;
//   N всегда «чистое»: без множителей-квадратов (у квадратного) и кубов (у кубического). Плавающей запятой нет.
// Запись ответа (форма) — как число написано: { t: [{c, r, i}], d } — слагаемые c·ⁱ√r над общим знаменателем d.
//   r = 1 — просто число; форма может быть «неупрощённой» (2√18, 3√2 + √2) — такой её написал бы ученик.
// Условие — дерево выражения: из него получаются и вид на экране (render), и значение (ev).
// Запись как в британских учебниках: «−», «×», «÷», дробь «столбиком», корень — знак с чертой над всем подкоренным выражением.

const MINUS = '−';
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const lcm = (a, b) => (a / gcd(a, b)) * b;

// ---------- рациональные числа ----------
function Q(n, d) {
  if (d === undefined) d = 1;
  if (!Number.isInteger(n) || !Number.isInteger(d) || d === 0) throw new Error('дробь ' + n + '/' + d);
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1;
  return { n: n / g, d: d / g };
}
const qAdd = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const qMul = (a, b) => Q(a.n * b.n, a.d * b.d);
const qDiv = (a, b) => Q(a.n * b.d, a.d * b.n);
const qNeg = (a) => Q(-a.n, a.d);

// n = a^k · s, s без множителей вида p^k: extract(72, 2) → [6, 2], extract(54, 3) → [3, 2]
function extract(n, k) {
  if (!Number.isInteger(n) || n < 1) throw new Error('под корнем ' + n);
  let a = 1, s = n;
  for (let p = 2; p ** k <= s; p++) while (s % p ** k === 0) { s /= p ** k; a *= p; }
  return [a, s];
}
const pure = (n, k) => extract(n, k)[0] === 1; // n без множителей-квадратов (кубов)
const isPow = (n, k) => extract(n, k)[1] === 1; // n — точный квадрат (куб)

// ---------- значения ----------
const keyOf = (i, s) => (s === 1 ? 'q' : (i === 3 ? 'c' : 's') + s);
const keyIdx = (k) => (k === 'q' ? 1 : k[0] === 'c' ? 3 : 2);
const keyRad = (k) => (k === 'q' ? 1 : +k.slice(1));
function vClean(v) { const o = {}; for (const k of Object.keys(v)) if (v[k].n) o[k] = v[k]; return o; }
// q · ⁱ√n
function vTerm(q, i, n) {
  if (!q.n) return {};
  if (i !== 2 && i !== 3 || n === 1) { if (n !== 1) throw new Error('корень степени ' + i); return { q }; }
  const [a, s] = extract(n, i);
  return { [keyOf(i, s)]: qMul(q, Q(a)) };
}
const vRat = (q) => (q.n ? { q } : {});
const vInt = (k) => vRat(Q(k));
function vAdd(a, b) {
  const o = Object.assign({}, a);
  for (const k of Object.keys(b)) o[k] = o[k] ? qAdd(o[k], b[k]) : b[k];
  return vClean(o);
}
const vScale = (v, q) => { const o = {}; for (const k of Object.keys(v)) o[k] = qMul(v[k], q); return vClean(o); };
const vNeg = (v) => vScale(v, Q(-1));
const vSub = (a, b) => vAdd(a, vNeg(b));
function vMul(a, b) {
  let o = {};
  for (const ka of Object.keys(a)) for (const kb of Object.keys(b)) {
    const c = qMul(a[ka], b[kb]);
    let t;
    if (ka === 'q') t = { [kb]: c };
    else if (kb === 'q') t = { [ka]: c };
    else if (keyIdx(ka) === keyIdx(kb)) t = vTerm(c, keyIdx(ka), keyRad(ka) * keyRad(kb));
    else throw new Error('квадратный корень на кубический');
    o = vAdd(o, t);
  }
  return o;
}
// деление: на одно слагаемое (число, c√n, c∛n) или на p + q√n (домножаем на сопряжённое)
function vDiv(a, b) {
  const ks = Object.keys(b);
  if (ks.length === 1) {
    const k = ks[0], c = b[k], i = keyIdx(k), n = keyRad(k);
    if (k === 'q') return vScale(a, Q(c.d, c.n));
    if (i === 2) return vMul(a, vTerm(qDiv(Q(1), qMul(c, Q(n))), 2, n)); // 1/(c√n) = √n/(c·n)
    return vMul(a, vTerm(qDiv(Q(1), qMul(c, Q(n))), 3, n * n)); // 1/(c∛n) = ∛n²/(c·n)
  }
  if (ks.length === 2 && b.q) {
    const k = ks.find((x) => x !== 'q');
    if (keyIdx(k) !== 2) throw new Error('деление на сумму с кубическим корнем');
    const conj = { q: b.q, [k]: qNeg(b[k]) };
    const den = vMul(b, conj); // p² − q²n — рациональное
    if (Object.keys(den).some((x) => x !== 'q') || !den.q) throw new Error('сопряжённое');
    return vScale(vMul(a, conj), Q(den.q.d, den.q.n));
  }
  throw new Error('деление на ' + JSON.stringify(b));
}
function vEq(a, b) {
  const ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
  return ka.length === kb.length && ka.every((k, j) => k === kb[j] && a[k].n === b[k].n && a[k].d === b[k].d);
}
function vNum(v) {
  let x = 0;
  for (const k of Object.keys(v)) { const n = keyRad(k); x += (v[k].n / v[k].d) * (k === 'q' ? 1 : keyIdx(k) === 2 ? Math.sqrt(n) : Math.cbrt(n)); }
  return x;
}

// ---------- формы (записи ответа) ----------
const T = (c, r, i) => ({ c, r: r || 1, i: i || 2 }); // слагаемое c·ⁱ√r (r = 1 — число)
const F = (t, d) => ({ t: Array.isArray(t) ? t : [t], d: d || 1 });
const fVal = (f) => f.t.reduce((v, x) => vAdd(v, vTerm(Q(x.c, f.d), x.r === 1 ? 2 : x.i, x.r)), {});
// порядок слагаемых: сначала положительные; число — впереди, потом квадратные корни, потом кубические, по возрастанию
const tRank = (x) => (x.c < 0 ? 1e6 : 0) + (x.r === 1 ? 0 : x.i * 1e4 + x.r);
const fOrder = (f) => F(f.t.slice().sort((a, b) => tRank(a) - tRank(b)), f.d);
// несократимая запись значения: подобные собраны, корни упрощены, нет корня в знаменателе, дробь сокращена
function canon(v) {
  const ks = Object.keys(v);
  if (!ks.length) return F([T(0)]);
  const D = ks.reduce((a, k) => lcm(a, v[k].d), 1);
  const t = ks.map((k) => T(v[k].n * (D / v[k].d), keyRad(k), k === 'q' ? 2 : keyIdx(k)));
  const g = t.reduce((a, x) => gcd(a, x.c), D);
  return fOrder(F(t.map((x) => T(x.c / g, x.r, x.i)), D / g));
}
function fSimplest(f) {
  if (f.d < 1 || f.t.some((x) => !x.c)) return false;
  const seen = new Set();
  for (const x of f.t) {
    const k = x.r === 1 ? 'q' : x.i + ':' + x.r;
    if (seen.has(k)) return false;
    seen.add(k);
    if (x.r > 1 && !pure(x.r, x.i)) return false;
  }
  return f.d === 1 || f.t.reduce((a, x) => gcd(a, x.c), f.d) === 1;
}
const fKey = (f) => fOrder(f).t.map((x) => x.c + (x.r === 1 ? '' : (x.i === 3 ? '∛' : '√') + x.r)).join(',') + '/' + f.d;

// ---------- вид на экране ----------
// Корень: знак рисуется SVG на всю высоту подкоренного выражения, черта — верхняя граница подкоренного выражения,
// у кубического — маленькая «3» над крючком. Так корень всегда «закрывает» всё, что под ним, и в дробях тоже.
const RAD_SVG = '<svg class="rs" viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0.4 11.9L2.3 10.6L5.3 19.3L9.4 0.5L10 0.5"/></svg>';
const radH = (inner, i) => '<span class="rt' + (i === 3 ? ' r3' : '') + '">' + (i === 3 ? '<span class="ix">3</span>' : '') + RAD_SVG + '<span class="rv">' + inner + '</span></span>';
const frH = (n, d) => '<span class="fr"><span class="nu">' + n + '</span><span class="de">' + d + '</span></span>';
// слагаемое без знака
function termH(x) {
  const a = Math.abs(x.c);
  if (x.r === 1) return String(a);
  return (a === 1 ? '' : a) + radH(String(x.r), x.i);
}
function formH(f) {
  const g = fOrder(f);
  const top = g.t.map((x, j) => (j ? (x.c < 0 ? ' ' + MINUS + ' ' : ' + ') : x.c < 0 ? MINUS : '') + termH(x)).join('');
  return f.d === 1 ? top : frH(top, f.d);
}
// текст записи для проверок и списка ошибок: корень → «√50», «√(4 × 25)», «∛54»; дробь → «(5√3)/(3)»; квадрат → «²»
function plain(html) {
  return String(html)
    .replace(/<span class="rt( r3)?">(?:<span class="ix">3<\/span>)?<svg[\s\S]*?<\/svg><span class="rv">([^<]*)<\/span><\/span>/g, (m, c, x) => (c ? '∛' : '√') + (/^\d+$/.test(x) ? x : '(' + x + ')'))
    .replace(/<sup>2<\/sup>/g, '²')
    .replace(/<span class="fr"><span class="nu">([^<]*)<\/span><span class="de">([^<]*)<\/span><\/span>/g, '($1)/($2)')
    .replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

// ---------- выражения условия ----------
const N = (v) => ({ k: 'n', v }); // целое число
const R = (a, i) => ({ k: 'rt', a: typeof a === 'number' ? N(a) : a, i: i || 2 }); // корень из числа или выражения
const J = (c, b) => (c === 1 ? b : { k: 'j', a: typeof c === 'number' ? N(c) : c, b }); // произведение без знака: 3√2, √2(3 + √2), (3 + √2)(1 + √2)
const B = (op, a, b) => ({ k: 'b', op, a, b }); // op: '+', '-', '*', '/'
const Par = (a) => ({ k: 'par', a });
const Sq = (a) => ({ k: 'pw', a }); // квадрат
const Fr = (a, b) => ({ k: 'fr', a, b }); // дробь «столбиком»
const OPH = { '+': '+', '-': MINUS, '*': '×', '/': '÷' };

function render(n) {
  switch (n.k) {
    case 'n': return String(n.v);
    case 'rt': return radH(render(n.a), n.i);
    case 'j': return render(n.a) + render(n.b);
    case 'b': return render(n.a) + ' ' + OPH[n.op] + ' ' + render(n.b);
    case 'par': return '(' + render(n.a) + ')';
    case 'pw': return render(n.a) + '<sup>2</sup>';
    case 'fr': return frH(render(n.a), render(n.b));
  }
  throw new Error('неизвестный узел');
}
function ev(n) {
  switch (n.k) {
    case 'n': return vInt(n.v);
    case 'rt': {
      const x = ev(n.a);
      if (Object.keys(x).some((k) => k !== 'q') || !x.q || x.q.d !== 1 || x.q.n < 1) throw new Error('под корнем не натуральное число');
      return vTerm(Q(1), n.i, x.q.n);
    }
    case 'j': return vMul(ev(n.a), ev(n.b));
    case 'par': return ev(n.a);
    case 'pw': { const x = ev(n.a); return vMul(x, x); }
    case 'fr': return vDiv(ev(n.a), ev(n.b));
    case 'b': {
      const a = ev(n.a), b = ev(n.b);
      if (n.op === '+') return vAdd(a, b);
      if (n.op === '-') return vSub(a, b);
      if (n.op === '*') return vMul(a, b);
      return vDiv(a, b);
    }
  }
  throw new Error('неизвестный узел');
}
