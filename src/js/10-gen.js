// ===================== Генераторы заданий =====================
// Тема — тип задания одного уровня. Генератор возвращает задание:
//   { q: формулировка (по-английски), x: выражение (html), x2: строка под выражением, opts: [6 вариантов {h, ok}] }
// Решения владельца (19.12.2026): ученики международных школ (Cambridge IGCSE) со слабой подготовкой — задания несложные;
// упор на квадратные корни, немного кубических. Под корнем в условии — до 200 (в «кубическом корне из числа» — до 1000),
// коэффициенты — до 10. Отрицательных чисел нет: ответ (и каждый вариант) положительный и не начинается с минуса.
// Ответ — в простейшем виде: корень упрощён, подобные собраны, в знаменателе нет корня, дробь сокращена.
// Среди неверных вариантов бывает один «не до конца упрощённый» верный ответ (2√18 вместо 6√2) — так теряют балл на экзамене.
// Неверные варианты — типичные ошибки, если их не хватает — правдоподобные соседние.

// ---------- случайные числа ----------
let RND = Math.random;
function seedRnd(seed) { // mulberry32 — для тестов и для примеров в списке тем
  let a = seed >>> 0;
  RND = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ri = (a, b) => a + Math.floor(RND() * (b - a + 1));
const pick = (arr) => arr[Math.floor(RND() * arr.length)];
const chance = (p) => RND() < p;
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(RND() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const fail = (why) => { throw new Error(why); };

const MAXR = 200; // под корнем в условии
const MAXAD = 30; // знаменатель ответа
const SIMPLE = 'Give your answer in its simplest form.';
const FORM_AB = 'Give your answer in the form <i>a</i>' + radH('<i>b</i>', 2) + '.';
const FORM_A3B = 'Give your answer in the form <i>a</i>' + radH('<i>b</i>', 3) + '.';
const S2 = [2, 3, 5, 6, 7, 10, 11]; // «чистые» числа под квадратным корнем
const SB = [2, 3, 5, 6, 7]; // в скобках — самые простые
const PURE2 = []; for (let n = 2; n <= 60; n++) if (pure(n, 2)) PURE2.push(n);
const PURE3 = []; for (let n = 2; n <= 30; n++) if (pure(n, 3)) PURE3.push(n);
const sg = (op) => (op === '+' ? 1 : -1);
const vR = (c, r, i) => vTerm(Q(c), i || 2, r); // значение c·ⁱ√r

// ---------- шесть вариантов ----------
// cands — типичные ошибки: значения ({q: …, s2: …}) или формы F([T(…)], d) — как ученик записал бы ответ (может быть неупрощённой).
function okForm(f) {
  if (!f.t.length || f.t.length > 4 || !Number.isInteger(f.d) || f.d < 1 || f.d > MAXAD) return false;
  for (const x of f.t) if (!Number.isInteger(x.c) || !x.c || Math.abs(x.c) > 999 || !Number.isInteger(x.r) || x.r < 1 || x.r > 2000 || (x.i !== 2 && x.i !== 3)) return false;
  return fOrder(f).t[0].c > 0;
}
// правдоподобный сосед верного ответа: другой коэффициент, другое число под корнем, другой знаменатель
function neighbor(f) {
  const g = F(f.t.map((x) => T(x.c, x.r, x.i)), f.d);
  if (g.t.length === 1 && g.t[0].r === 1 && g.d === 1) { g.t[0].c += pick([-1, 1]) * ri(1, 3); return g; }
  const x = pick(g.t), r = ri(0, 4);
  if (r <= 1) x.c += pick([-1, 1]) * ri(1, 2) * (x.c < 0 ? -1 : 1);
  else if (r === 2 && x.r > 1) {
    const list = x.i === 3 ? PURE3 : PURE2, j = list.indexOf(x.r);
    x.r = j < 0 ? pick(list.slice(0, 8)) : list[Math.max(0, Math.min(list.length - 1, j + pick([-2, -1, 1, 2])))];
  } else if (r === 3 && g.d > 1) g.d += pick([-1, 1]) * ri(1, 2);
  else if (r === 4 && g.t.length === 1 && x.r > 1 && x.c > 1 && pure(x.c, x.i) && x.c !== x.r) [x.c, x.r] = [x.r, x.c];
  else return null;
  if (g.d < 1 || !fSimplest(g)) return null;
  return g;
}
function sixForms(correct, cands) {
  const right = canon(correct);
  if (!okForm(right) || !(vNum(correct) > 0)) fail('ответ не подходит');
  const opts = [right], keys = new Set([fKey(right)]), vals = [correct];
  let uns = 0;
  const add = (c) => {
    if (opts.length >= 6 || !c) return;
    let f;
    try { f = c.t ? fOrder(c) : canon(c); } catch (e) { return; }
    if (!okForm(f)) return;
    const k = fKey(f);
    if (keys.has(k)) return;
    const v = fVal(f);
    if (!(vNum(v) > 1e-9)) return;
    if (vEq(v, correct)) { if (fSimplest(f) || uns) return; uns++; } // не до конца упрощённый верный ответ — не больше одного
    else if (vals.some((y) => vEq(y, v))) return;
    else vals.push(v);
    keys.add(k); opts.push(f);
  };
  shuffle(cands).forEach(add);
  for (let i = 0; opts.length < 6 && i < 800; i++) add(neighbor(right));
  if (opts.length < 6) fail('не набралось шести вариантов');
  return shuffle(opts).map((f) => ({ h: formH(f), ok: f === right }));
}
function task(q, node, cands, x2) {
  return { q, x: render(node), x2: x2 || '', opts: sixForms(ev(node), cands.filter(Boolean)) };
}

// =============== Уровень 1 · Основы ===============

// ---------- 1. Значение корня: √49, √(4 × 25), √(9 + 16), √(25 − 9) ----------
const TRIPLES = [[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13]];
function genValue() {
  const form = pick(['sq', 'sq', 'prod', 'sum', 'sub']);
  if (form === 'sq') {
    const k = ri(2, 14);
    return task('Work out', R(k * k), [(k * k) % 2 ? null : vInt(k * k / 2), vInt(2 * k), vInt(k + 1), vInt(k - 1)]);
  }
  if (form === 'prod') {
    for (;;) {
      const a = ri(2, 7), b = ri(2, 7);
      if (a === b || a * a * b * b > MAXR) continue;
      return task('Work out', R(B('*', N(a * a), N(b * b))), [vInt(a + b), vInt(a * a * b), vInt(a * b * b), vInt(2 * a * b)]);
    }
  }
  const [a, b, c] = pick(TRIPLES);
  if (form === 'sum') return task('Work out', R(B('+', N(a * a), N(b * b))), [vInt(a + b), vInt(a * b), vInt(c + 1)]); // √(9 + 16) ≠ 3 + 4
  return task('Work out', R(B('-', N(c * c), N(a * a))), [vInt(c - a), vInt(b + 1), vInt(c + a)]); // √(25 − 9) ≠ 5 − 3
}

// ---------- 2. Произведение корней: √3 × √12, √2 × √5, √6 × √3 ----------
function genMulRoots() {
  for (let t = 0; t < 300; t++) {
    const kind = pick(['int', 'int', 'rad', 'simp', 'simp']);
    let a, b;
    if (kind === 'int') { const s = pick(S2), m = ri(1, 5), n = ri(1, 5); a = s * m * m; b = s * n * n; if (m === n && chance(0.6)) continue; }
    else if (kind === 'rad') { a = pick(PURE2.slice(0, 12)); b = pick(PURE2.slice(0, 12)); if (a === b || !pure(a * b, 2) || a * b > 70) continue; } // ответ — небольшой корень: √2 × √5 = √10, не √247
    else { a = pick(PURE2.slice(0, 16)); b = pick(PURE2.slice(0, 16)); if (a === b || pure(a * b, 2) || isPow(a * b, 2)) continue; }
    if (a > 100 || b > 100) continue;
    const [k, s] = extract(a * b, 2);
    return task('Simplify', B('*', R(a), R(b)), [
      vR(1, a + b), // √a × √b = √(a + b)
      vInt(a * b), // забыли корень
      F(T(1, a * b)), // √(ab) — не упростили
      s > 1 && k > 1 ? F(T(k * k, s)) : null, // вынесли квадрат, а не корень из него
      s > 1 && k > 1 && pure(k, 2) && k !== s ? F(T(s, k)) : null,
      s === 1 ? vInt(k * 2) : null,
    ]);
  }
  fail('не подобралось');
}

// ---------- 3. Частное корней: √50 ÷ √2, √30 ÷ √5, √48/√3 ----------
function genDivRoots() {
  for (let t = 0; t < 300; t++) {
    const kind = pick(['int', 'int', 'rad', 'simp']);
    const b = pick([2, 3, 5, 6, 7, 10]);
    let qt;
    if (kind === 'int') qt = ri(2, 7) ** 2;
    else if (kind === 'rad') qt = pick(PURE2.slice(0, 10));
    else { const k = ri(2, 4), s = pick([2, 3, 5, 6]); qt = k * k * s; }
    const a = b * qt;
    if (a > MAXR || qt === b) continue;
    const [k, s] = extract(qt, 2);
    const node = chance(0.5) ? Fr(R(a), R(b)) : B('/', R(a), R(b));
    return task('Simplify', node, [
      vR(1, a - b), // √a ÷ √b = √(a − b)
      vInt(qt), // забыли корень
      F(T(1, qt)), // √(a/b) — не упростили
      s > 1 ? F(T(k * k, s)) : null,
      vR(1, a + b),
    ]);
  }
  fail('не подобралось');
}

// ---------- 4. Упростить корень: √50 = 5√2 ----------
function genSimplify() {
  for (let t = 0; t < 300; t++) {
    const s = pick([2, 3, 5, 6, 7, 10, 11, 13, 14, 15]), a = ri(2, 10), n = a * a * s;
    if (n > MAXR) continue;
    const cands = [
      F(T(a * a, s)), // 25√2: вынесли сам квадрат
      pure(a, 2) && a !== s ? F(T(s, a)) : null, // 2√5: перепутали
      n % a === 0 && n / a !== s ? F(T(a, n / a)) : null, // √50 = 5√10: разделили на 5, а не на 25
      F(T(a + 1, s)), F(T(a - 1, s)),
    ];
    for (let p = 2; p < a; p++) if (a % p === 0) cands.push(F(T(p, n / (p * p)))); // 2√18 — вынесли не всё
    return task('Simplify', R(n), cands, FORM_AB);
  }
  fail('не подобралось');
}

// =============== Уровень 2 · Сложение и умножение ===============

// ---------- 5. Подобные корни: 3√2 + 5√2, 7√3 − 2√3, 4√5 + √5 − 2√5 ----------
function genLike() {
  for (let t = 0; t < 300; t++) {
    const s = pick(S2), form = pick(['add', 'add', 'sub', 'sub', 'three']);
    const a = ri(1, 9), b = ri(1, 9), c = ri(1, 6);
    const term = (k) => J(k, R(s));
    if (form === 'add') {
      if (a === 1 && b === 1) continue;
      return task('Simplify', B('+', term(a), term(b)), [F(T(a + b, 2 * s)), vInt(a + b), F(T(a * b, s)), F(T(a + b, s * s)), F(T(a + b + 1, s))]);
    }
    if (form === 'sub') {
      if (a <= b) continue;
      return task('Simplify', B('-', term(a), term(b)), [vInt(a - b), F(T(a + b, s)), vR(a - b, 2 * s), F(T(a - b + 1, s))]);
    }
    if (a + b - c <= 0 || a + b === c) continue;
    return task('Simplify', B('-', B('+', term(a), term(b)), term(c)), [F(T(a + b + c, s)), F(T(a - b + c, s)), vInt(a + b - c), F(T(a + b - c, 3 * s))]);
  }
  fail('не подобралось');
}

// ---------- 6. Упростить и сложить: √12 + √27, √50 − √8, √12 + 5√3 ----------
function genSimpAdd() {
  for (let t = 0; t < 400; t++) {
    const s = pick([2, 3, 5, 6, 7]), m = ri(1, 5), n = ri(1, 5);
    if (m === n || m * m * s > MAXR || n * n * s > MAXR) continue;
    const a = m === 1 ? ri(1, 6) : 1, b = n === 1 ? ri(1, 6) : 1; // коэффициент — только у уже простого корня
    const op = pick(['+', '+', '-']), e = sg(op);
    const k = a * m + e * b * n;
    if (k <= 0) continue;
    const node = B(op, J(a, R(m * m * s)), J(b, R(n * n * s)));
    return task('Simplify', node, [
      a === 1 && b === 1 ? vR(1, m * m * s + e * n * n * s) : null, // √12 + √27 = √39
      F([T(a * m, s), T(e * b * n, s)]), // 2√3 + 3√3 — не собрали подобные
      a * m * m + e * b * n * n > 0 ? F(T(a * m * m + e * b * n * n, s)) : null, // вынесли квадраты, а не корни
      e < 0 ? F(T(a * m + b * n, s)) : F(T(k, 2 * s)),
      vInt(k),
    ]);
  }
  fail('не подобралось');
}

// ---------- 7. Умножение и квадрат: 3√2 × 4√2, 2√3 × 5√2, (2√3)² ----------
function genMulCoef() {
  for (let t = 0; t < 300; t++) {
    const kind = pick(['same', 'diff', 'diff', 'pow', 'pow']);
    const a = ri(1, 6), c = ri(2, 6);
    if (kind === 'same') {
      const s = pick(S2);
      if (a * c * s > MAXR) continue;
      return task('Simplify', B('*', J(a, R(s)), J(c, R(s))), [F(T(a * c, s)), F(T(a * c, s * s)), vInt(a * c * s * s), vInt(a + c + s), F(T(a + c, s))]);
    }
    if (kind === 'diff') {
      const p = pick([2, 3, 5, 6, 7, 10]), q = pick([2, 3, 5, 6, 7, 10]);
      if (p === q || p * q > 70) continue;
      return task('Simplify', B('*', J(a, R(p)), J(c, R(q))), [F(T(a * c, p + q)), F(T(a + c, p * q)), vInt(a * c * p * q), F(T(a * c, p * q)), vR(a * c, p * q * 2)]);
    }
    const s = pick(S2), b = ri(2, 6);
    if (b * b * s > MAXR) continue;
    return task('Simplify', Sq(Par(J(b, R(s)))), [vInt(b * s), F(T(b * b, s)), F(T(b * b, s * s)), vInt(b * b * s * s), vInt(2 * b * s)]); // (2√3)² ≠ 2 × 3
  }
  fail('не подобралось');
}

// =============== Уровень 3 · Скобки ===============
// множитель-скобка x + y√s (или y√s + x): впереди всегда положительное, минус — только внутри
function brk(x, y, s, rootFirst) {
  const num = N(Math.abs(x)), rt = J(Math.abs(y), R(s));
  if (rootFirst) return Par(B(x < 0 ? '-' : '+', rt, num));
  return Par(B(y < 0 ? '-' : '+', num, rt));
}

// ---------- 8. Корень на скобку: √2(3 + √2), 2√5(√5 − 1), √2(√3 + 1) ----------
function genBracket1() {
  for (let t = 0; t < 300; t++) {
    const c = pick([1, 1, 1, 2, 3]), p = pick(SB), a = ri(1, 9), e = pick([1, 1, -1]);
    if (chance(0.25)) { // разные корни: √2(√3 + 1) = √6 + √2
      const q = pick(SB);
      if (q === p || !pure(p * q, 2) || c > 1) continue;
      const node = J(R(p), brk(a, 1, q, true));
      return task('Expand and simplify', node, [F([T(1, p * q), T(a)]), F([T(1, p + q), T(a, p)]), F([T(1, p * q), T(a * p)]), F([T(1, p * q, 2), T(1, a * p)])]);
    }
    const rootFirst = chance(0.4);
    const node = J(J(c, R(p)), rootFirst ? brk(e * a, 1, p, true) : brk(a, e, p, false));
    // rootFirst: c√p(√p ± a) = cp ± ca√p; иначе c√p(a ± √p) = ca√p ± cp
    const rat = rootFirst ? c * p : e * c * p, rad = rootFirst ? e * c * a : c * a;
    if (vNum(ev(node)) <= 0) continue;
    return task('Expand and simplify', node, [
      F([T(rad, p), T(rat * p)]), // √p × √p = p²
      F([T(rad, p), T(Math.sign(rat) * c, p * p)]), // √p × √p = √(p²) — не упростили (верно, но не до конца)
      vInt(rad + rat), // потеряли корень
      F([T(rad, p), T(-rat)]), // ошиблись в знаке
      F([T(rad, p), T(rootFirst ? c * p : e * c)]), // умножили только на коэффициент
    ]);
  }
  fail('не подобралось');
}

// ---------- 9. Две скобки: (3 + √2)(1 + √2), (4 − √3)(2 + √3) ----------
function genBrackets2() {
  for (let t = 0; t < 300; t++) {
    const s = pick(SB);
    const x1 = ri(1, 6), y1 = 1, x2 = ri(1, 6) * pick([1, 1, -1]), y2 = pick([1, 1, 2]) * (x2 < 0 ? 1 : pick([1, 1, -1]));
    const r1 = chance(0.25), r2 = x2 < 0 ? true : chance(0.25);
    const f1 = brk(x1, y1, s, r1), f2 = brk(x2, y2, s, r2);
    if (x1 === x2 && y1 === y2) continue; // одинаковые скобки — это квадрат (тема 11)
    if (vNum(ev(f1)) <= 0 || vNum(ev(f2)) <= 0) continue; // скобки — положительные числа
    const node = J(f1, f2);
    const P = x1 * x2, Qv = y1 * y2 * s, M = x1 * y2 + x2 * y1;
    if (!M || P + Qv === 0 || vNum(ev(node)) <= 0) continue;
    return task('Expand and simplify', node, [
      vInt(P + Qv), // забыли средние слагаемые
      F([T(P + y1 * y2 * s * s), T(M, s)]), // √s × √s = s²
      F([T(P - Qv), T(M, s)]), // ошиблись в знаке
      F([T(P), T(M, s)]), // потеряли √s × √s
      F([T(P), T(x1 * y2, s), T(x2 * y1, s), T(Qv)]), // раскрыли, но не привели подобные
    ]);
  }
  fail('не подобралось');
}

// ---------- 10. Разность квадратов: (3 + √2)(3 − √2), (√7 + 2)(√7 − 2), (√5 + √3)(√5 − √3) ----------
function genDiffSq() {
  for (let t = 0; t < 300; t++) {
    const form = pick(['a', 'a', 'ra', 'ab', 'pq']);
    if (form === 'pq') {
      const p = pick(PURE2.slice(0, 14)), q = pick(PURE2.slice(0, 14));
      if (p <= q) continue;
      const node = J(Par(B('+', R(p), R(q))), Par(B('-', R(p), R(q))));
      return task('Expand and simplify', node, [vInt(p + q), vInt(p * p - q * q), F([T(p), T(-q)]), vR(1, p - q), F([T(p - q), T(2, p * q)])]);
    }
    const s = pick([2, 3, 5, 6, 7, 10, 11]), a = ri(1, form === 'ab' ? 6 : 9), b = form === 'ab' ? ri(2, 3) : 1;
    const D = form === 'ra' ? s - a * a : a * a - b * b * s;
    if (D <= 0) continue;
    const node = form === 'ra' ? J(brk(a, 1, s, true), brk(-a, 1, s, true)) : J(brk(a, b, s, false), brk(a, -b, s, false));
    const sq = form === 'ra' ? s : a * a, sub = form === 'ra' ? a * a : b * b * s;
    return task('Expand and simplify', node, [
      vInt(sq + sub), // минус на минус
      form === 'a' && sq - sub * sub > 0 ? vInt(sq - sub * sub) : null, form === 'ra' && sq * sq - sub > 0 ? vInt(sq * sq - sub) : null, // (√s)² = s²
      F([T(sq), T(-sub)]), // не досчитали
      F([T(D), T(2 * a * b, s)]), // средние слагаемые не сократились
      vInt(D + 2),
    ]);
  }
  fail('не подобралось');
}

// ---------- 11. Квадрат суммы: (3 + √2)², (√5 − 1)², (√2 + √3)² ----------
function genSquare() {
  for (let t = 0; t < 300; t++) {
    if (chance(0.2)) {
      const p = pick([2, 3, 5, 6, 7]), q = pick([2, 3, 5, 6, 7]);
      if (p >= q || !pure(p * q, 2)) continue;
      const node = Sq(Par(B('+', R(p), R(q))));
      return task('Expand and simplify', node, [vInt(p + q), F([T(p + q), T(1, p * q)]), F([T(p), T(2, p * q), T(q)]), F([T(p + q), T(2, p + q)])]);
    }
    const s = pick(SB), a = ri(1, 6), e = pick([1, -1]), rootFirst = chance(0.35);
    const inner = rootFirst ? brk(e * a, 1, s, true) : brk(a, e, s, false);
    if (vNum(ev(inner)) <= 0) continue; // в скобке — положительное число
    const node = Sq(inner);
    const rat = a * a + s, mid = 2 * e * a;
    return task('Expand and simplify', node, [
      vInt(rat), // (a + b)² = a² + b²
      F([T(rat), T(mid / 2, s)]), // средний член не удвоили
      F([T(a * a + s * s), T(mid, s)]), // (√s)² = s²
      F([T(a * a), T(mid, s), T(s)]), // не собрали числа
      a * a > s ? F([T(a * a - s), T(mid, s)]) : null, // (√s)² = −s
    ]);
  }
  fail('не подобралось');
}

// =============== Уровень 4 · Знаменатель ===============

// ---------- 12. Корень в знаменателе: 6/√3, 5/√2, √2/√3 ----------
function genRatSimple() {
  for (let t = 0; t < 300; t++) {
    const s = pick([2, 3, 5, 6, 7, 10]);
    if (chance(0.2)) {
      const p = pick([2, 3, 5, 6, 7]);
      if (p === s || !pure(p * s, 2)) continue;
      return task('Rationalise the denominator', Fr(R(p), R(s)), [F(T(1, p * s)), F(T(1, p * s), s * s), F(T(1, p), s), F(T(s, p), p)], SIMPLE);
    }
    const a = ri(1, 12);
    if (a % s === 0 && chance(0.5)) continue;
    const g = gcd(a, s);
    return task('Rationalise the denominator', Fr(N(a), R(s)), [
      F(T(a, s)), // умножили на √s только числитель
      vRat(Q(a, s)), // потеряли корень
      F(T(a, s), s), // не сократили
      F(T(a / g, s), (s * s) / g), // √s × √s = s²
      a > 1 ? F(T(1, s), a) : null,
    ], SIMPLE);
  }
  fail('не подобралось');
}

// ---------- 13. Знаменатель c√b: 10/(3√5), 4/(2√3) ----------
function genRatCoef() {
  for (let t = 0; t < 300; t++) {
    const s = pick([2, 3, 5, 6, 7]), c = ri(2, 5), a = ri(2, 20);
    const v = vDiv(vInt(a), vR(c, s));
    if (canon(v).d > MAXAD) continue;
    return task('Rationalise the denominator', Fr(N(a), J(c, R(s))), [
      F(T(a, s), c), // забыли, что √s × √s = s
      F(T(a, s), c * c * s), // умножили и на c
      F(T(a, s), c * s), // не сократили
      vRat(Q(a, c * s)), // потеряли корень
      F(T(a, s), s),
    ], SIMPLE);
  }
  fail('не подобралось');
}

// ---------- 14. Сопряжённое: 4/(3 − √5), 2/(√3 + 1) ----------
function genConj() {
  for (let t = 0; t < 400; t++) {
    const s = pick([2, 3, 5, 6, 7, 10, 11]), b = ri(1, 6), e = pick([1, -1]), rootFirst = chance(0.35);
    const den = rootFirst ? brk(e * b, 1, s, true) : brk(b, e, s, false);
    const dv = ev(den);
    if (vNum(dv) <= 0) continue;
    const D = b * b - s; // (b ± √s)(b ∓ √s)
    if (!D || Math.abs(D) > 12) continue;
    const a = chance(0.65) ? Math.abs(D) * ri(1, 3) : ri(1, 12);
    if (a > 24) continue;
    const node = Fr(N(a), den.a);
    const right = ev(node);
    const cf = canon(right);
    if (cf.d > 12 || cf.t.some((x) => Math.abs(x.c) > 30)) continue;
    const x = rootFirst ? e * b : b, y = rootFirst ? 1 : e; // знаменатель: x + y√s
    const cj = vAdd(vInt(x), vR(-y, s)); // сопряжённое
    const unsNum = vMul(vInt(a), cj); // числитель до сокращения
    const nq = unsNum.q ? unsNum.q.n : 0, ns = unsNum['s' + s] ? unsNum['s' + s].n : 0;
    const Dd = x * x - s;
    return task('Rationalise the denominator', node, [
      vScale(dv, Q(a, Dd)), // домножили на тот же знаменатель — знак не тот
      vScale(cj, Q(a, x * x + s)), // в знаменателе b² + s
      a > 1 ? vScale(cj, Q(1, Dd)) : null, // числитель не умножили на a
      Dd > 0 ? F([T(nq), T(ns, s)], Dd) : F([T(-nq), T(-ns, s)], -Dd), // не сократили
      x - s ? vScale(cj, Q(a, x - s)) : null, // в знаменателе b − s
    ], SIMPLE);
  }
  fail('не подобралось');
}

// =============== Уровень 5 · Кубические корни ===============

// ---------- 15. Кубический корень из числа: ∛64, ∛(8 × 27) ----------
function genCubeVal() {
  if (chance(0.25)) {
    const [a, b] = pick([[2, 3], [3, 2], [2, 4], [4, 2], [2, 5], [5, 2]]);
    return task('Work out', R(B('*', N(a ** 3), N(b ** 3)), 3), [vInt(a + b), vInt(a * a * b), vInt(a * b * b), vInt(a * b + 1)]);
  }
  const k = ri(2, 10), n = k ** 3;
  return task('Work out', R(n, 3), [
    n % 3 === 0 ? vInt(n / 3) : null, // ∛27 = 9: разделили на 3
    isPow(n, 2) ? vInt(extract(n, 2)[0]) : null, // ∛64 = 8: взяли квадратный корень
    vInt(k * k), vInt(k + 1), vInt(k - 1),
  ]);
}

// ---------- 16. Упростить кубический корень: ∛54 = 3∛2 ----------
function genCubeSimp() {
  for (let t = 0; t < 300; t++) {
    const a = pick([2, 2, 2, 3, 3, 4]), s = pick(PURE3.slice(0, 14)), n = a ** 3 * s;
    if (n > MAXR) continue;
    return task('Simplify', R(n, 3), [
      F(T(a ** 3, s, 3)), // 27∛2: вынесли сам куб
      F(T(a, s, 2)), // 3√2: потеряли «3» у корня
      pure(a, 3) && a !== s ? F(T(s, a, 3)) : null, // перепутали
      F(T(a * a, s, 3)), // вынесли квадрат
      a === 4 ? F(T(2, n / 8, 3)) : null, // 2∛16 — вынесли не всё
      F(T(a, n / a, 3)),
    ], FORM_A3B);
  }
  fail('не подобралось');
}

// ---------- 17. Действия с кубическими корнями: ∛2 × ∛4, 2∛5 + 4∛5, ∛16 + ∛54 ----------
function genCubeOps() {
  for (let t = 0; t < 400; t++) {
    const kind = pick(['mul', 'mul', 'like', 'add', 'add']);
    if (kind === 'mul') {
      const a = ri(2, 32), b = ri(2, 32);
      if (a === b || !pure(a, 3) || !pure(b, 3) || pure(a * b, 3)) continue;
      const [k, s] = extract(a * b, 3);
      return task('Simplify', B('*', R(a, 3), R(b, 3)), [
        F(T(1, a * b, 3)), // ∛8 — не досчитали
        a * b <= 200 ? vInt(a * b) : null, // потеряли корень
        vR(1, a + b, 3),
        s > 1 ? F(T(k ** 3, s, 3)) : vInt(k * k),
        s > 1 ? F(T(k, s, 2)) : vInt(k + 1),
      ]);
    }
    const s = pick([2, 3, 4, 5, 6, 7]);
    if (kind === 'like') {
      const a = ri(1, 9), b = ri(1, 9), op = pick(['+', '-']), k = a + sg(op) * b;
      if (k <= 0 || (a === 1 && b === 1)) continue;
      return task('Simplify', B(op, J(a, R(s, 3)), J(b, R(s, 3))), [F(T(a + b, 2 * s, 3)), vInt(k), F(T(op === '+' ? a * b : a + b, s, 3)), F(T(k, s, 2))]);
    }
    const m = ri(1, 3), n = ri(1, 3), op = pick(['+', '+', '-']), e = sg(op);
    if (m === n || m ** 3 * s > MAXR || n ** 3 * s > MAXR || m + e * n <= 0) continue;
    return task('Simplify', B(op, R(m ** 3 * s, 3), R(n ** 3 * s, 3)), [
      vR(1, m ** 3 * s + e * n ** 3 * s, 3), // ∛16 + ∛54 = ∛70
      F([T(m, s, 3), T(e * n, s, 3)]), // 2∛2 + 3∛2 — не собрали подобные
      F(T(m + e * n, 2 * s, 3)),
      F(T(m + e * n, s, 2)),
    ]);
  }
  fail('не подобралось');
}

// ---------- темы ----------
// id — постоянный номер (по нему в коде прогресса узнаётся тема): только дописывать, не менять.
const LEVELS = [
  { lv: 1, name: 'Уровень 1 · Основы', sub: 'Значение корня, умножение и деление корней, вынести множитель' },
  { lv: 2, name: 'Уровень 2 · Сложение и умножение', sub: 'Подобные корни, упростить и сложить, умножение и квадрат' },
  { lv: 3, name: 'Уровень 3 · Скобки', sub: 'Корень на скобку, две скобки, разность квадратов, квадрат суммы' },
  { lv: 4, name: 'Уровень 4 · Корень в знаменателе', sub: 'Избавиться от корня в знаменателе (Rationalise the denominator)' },
  { lv: 5, name: 'Уровень 5 · Кубические корни', sub: 'Значение, упрощение, действия' },
];
const LV_IDS = LEVELS.map((L) => L.lv);
const TOPICS = [
  { id: 1, lv: 1, t: 'Значение корня', d: 'Корень из числа и из выражения', g: genValue },
  { id: 2, lv: 1, t: 'Произведение корней', d: 'Под одним корнем', g: genMulRoots },
  { id: 3, lv: 1, t: 'Частное корней', d: 'Деление корней', g: genDivRoots },
  { id: 4, lv: 1, t: 'Вынести множитель', d: 'Упростить корень', g: genSimplify },
  { id: 5, lv: 2, t: 'Подобные корни', d: 'Сложение и вычитание', g: genLike },
  { id: 6, lv: 2, t: 'Упростить и сложить', d: 'Сначала вынести множитель, потом сложить', g: genSimpAdd },
  { id: 7, lv: 2, t: 'Умножение и квадрат', d: 'Числа на числа, корни на корни', g: genMulCoef },
  { id: 8, lv: 3, t: 'Корень на скобку', d: 'Умножить каждое слагаемое', g: genBracket1 },
  { id: 9, lv: 3, t: 'Две скобки', d: 'Каждое на каждое и привести подобные', g: genBrackets2 },
  { id: 10, lv: 3, t: 'Разность квадратов', d: '(a + b)(a − b) = a² − b²', g: genDiffSq },
  { id: 11, lv: 3, t: 'Квадрат суммы и разности', d: '(a + b)² = a² + 2ab + b²', g: genSquare },
  { id: 12, lv: 4, t: 'Корень в знаменателе', d: 'Домножить на этот корень', g: genRatSimple },
  { id: 13, lv: 4, t: 'Число на корень в знаменателе', d: 'Домножить на корень и сократить', g: genRatCoef },
  { id: 14, lv: 4, t: 'Сопряжённое выражение', d: 'Знаменатель с суммой или разностью', g: genConj },
  { id: 15, lv: 5, t: 'Кубический корень из числа', d: 'Какое число в кубе даёт это', g: genCubeVal },
  { id: 16, lv: 5, t: 'Упростить кубический корень', d: 'Вынести множитель-куб', g: genCubeSimp },
  { id: 17, lv: 5, t: 'Действия с кубическими корнями', d: 'Умножение, подобные, упростить и сложить', g: genCubeOps },
];
const TOPIC = {}; TOPICS.forEach((t) => { TOPIC[t.id] = t; });

// одно задание по теме; recent — ключи последних заданий, чтобы не повторяться
function genTask(topicId, recent) {
  const topic = TOPIC[topicId];
  let tk = null;
  for (let i = 0; i < 40; i++) {
    try { tk = topic.g(); } catch (e) { if (i === 39) throw e; continue; }
    tk.key = tk.q + '|' + plain(tk.x);
    if (!recent || !recent.includes(tk.key)) break;
  }
  tk.topic = topicId;
  tk.wide = tk.opts.some((x) => plain(x.h).length > 14);
  return tk;
}
