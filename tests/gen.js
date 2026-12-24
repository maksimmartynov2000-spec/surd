// Проверка заданий: каждая тема, тысячи случайных заданий. Ответ пересчитывается независимо от генератора:
// запись условия (как её видит ученик: «√2(3 + √2)», «(4)/(3 − √5)», «∛(8 × 27)») разбирается заново своим разборщиком
// (скобки, умножение без знака, × и ÷ раньше + и −) и считается в числах с плавающей запятой — другим способом, чем в приложении.
// Проверяется:
//   ровно один верный вариант, он равен пересчитанному ответу и записан в простейшем виде
//   (корни упрощены, подобные собраны, в знаменателе нет корня, дробь сокращена);
//   остальные варианты — другие числа; исключение — один не до конца упрощённый верный ответ (типичная потеря балла);
//   все варианты положительные и не начинаются с минуса; записи не повторяются;
//   в условии нет отрицательных чисел, под корнем — до 200 (в теме 15 — до 1000), числа вне корня — до 24;
//   знаменатель ответа — до 30; формулировки как на экзамене.
// Запуск: node tests/gen.js [число заданий на тему, по умолчанию 3000]   --show — показать примеры
const { load } = require('./load');
const G = load();
const N = +(process.argv.filter((a) => /^\d+$/.test(a))[0] || 3000);
let fails = 0, total = 0;
const bad = (msg) => { fails++; if (fails <= 40) console.log('  ✗ ' + msg); };
const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; };
const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

// ---------- разбор записи ----------
function tokens(text) {
  const out = [];
  const re = /\s*(\d+|[√∛()\/²+−×÷])/y;
  let m;
  while (re.lastIndex < text.length) {
    const at = re.lastIndex;
    m = re.exec(text);
    if (!m) { if (/^\s*$/.test(text.slice(at))) break; throw new Error('непонятная запись «' + text + '» с ' + at); }
    out.push(/^\d+$/.test(m[1]) ? { n: +m[1] } : { op: m[1] });
  }
  return out;
}
// значение записи; radicands — числа под корнями (для проверки пределов), outside — числа вне корней
function calc(text) {
  const ts = tokens(text), radicands = [], outside = [];
  let i = 0, depthRoot = 0;
  const err = (m) => { throw new Error(m + ' в «' + text + '»'); };
  const starts = (t) => t && (t.n !== undefined || t.op === '√' || t.op === '∛' || t.op === '(');
  function expr() {
    let v = term();
    while (ts[i] && (ts[i].op === '+' || ts[i].op === '−')) { const op = ts[i++].op; const b = term(); v = op === '+' ? v + b : v - b; }
    return v;
  }
  function term() {
    let v = factor();
    for (;;) {
      const t = ts[i];
      if (t && (t.op === '×' || t.op === '÷' || t.op === '/')) { i++; const b = factor(); v = t.op === '×' ? v * b : v / b; }
      else if (starts(t)) v *= factor(); // умножение без знака: 3√2, √2(3 + √2), (1 + √2)(3 − √2)
      else return v;
    }
  }
  function factor() {
    let v = prim();
    while (ts[i] && ts[i].op === '²') { i++; v *= v; }
    return v;
  }
  function prim() {
    const t = ts[i++];
    if (!t) err('оборвано');
    if (t.n !== undefined) { (depthRoot ? radicands : outside).push(t.n); return t.n; }
    if (t.op === '(') { const v = expr(); if (!ts[i] || ts[i++].op !== ')') err('нет «)»'); return v; }
    if (t.op === '√' || t.op === '∛') {
      depthRoot++;
      const u = ts[i];
      let x;
      if (u && u.n !== undefined) { i++; radicands.push(u.n); x = u.n; }
      else if (u && u.op === '(') { i++; x = expr(); if (!ts[i] || ts[i++].op !== ')') err('нет «)»'); radicands.push(x); }
      else err('пусто под корнем');
      depthRoot--;
      if (!(x > 0)) err('под корнем не положительное');
      return t.op === '√' ? Math.sqrt(x) : Math.cbrt(x);
    }
    return err('непонятный знак «' + t.op + '»');
  }
  const v = expr();
  if (i !== ts.length) err('лишнее');
  return { v, radicands, outside };
}
// вариант ответа — форма: слагаемые c·ⁱ√r над знаменателем d
function optForm(text) {
  let m = text.match(/^\((.+)\)\/\((\d+)\)$/), top = text, d = 1;
  if (m) { top = m[1]; d = +m[2]; }
  const parts = top.split(/ (?=[+−] )/);
  const t = [];
  for (let k = 0; k < parts.length; k++) {
    let p = parts[k], sign = 1;
    if (k) { if (!/^[+−] /.test(p)) return null; sign = p[0] === '−' ? -1 : 1; p = p.slice(2); }
    const q = p.match(/^(\d*)(?:([√∛])(\d+))?$/);
    if (!q || (!q[1] && !q[2])) return null;
    t.push({ c: sign * (q[1] ? +q[1] : 1), r: q[3] ? +q[3] : 1, i: q[2] === '∛' ? 3 : 2 });
  }
  return { t, d };
}
const formVal = (f) => f.t.reduce((a, x) => a + x.c * (x.r === 1 ? 1 : x.i === 2 ? Math.sqrt(x.r) : Math.cbrt(x.r)), 0) / f.d;
function pureN(n, k) { for (let p = 2; p ** k <= n; p++) if (n % p ** k === 0) return false; return true; }
function simplest(f) {
  const keys = new Set();
  for (const x of f.t) {
    const k = x.r === 1 ? 'q' : x.i + ':' + x.r;
    if (keys.has(k) || !x.c) return false;
    keys.add(k);
    if (x.r > 1 && !pureN(x.r, x.i)) return false;
    if (x.r === 1 && x.c === 0) return false;
  }
  return f.d === 1 || f.t.reduce((a, x) => gcd(a, x.c), f.d) === 1;
}

const QTEXT = (id) => ([1, 15].includes(id) ? 'Work out' : [8, 9, 10, 11].includes(id) ? 'Expand and simplify' : [12, 13, 14].includes(id) ? 'Rationalise the denominator' : 'Simplify');
function checkText(t, where) {
  if (/undefined|NaN|null|object|Infinity/.test(t)) return where + ': мусор в записи «' + t + '»';
  if (/[+−×÷]\s*[+−×÷]/.test(t)) return where + ': два знака подряд «' + t + '»';
  if (/-/.test(t)) return where + ': дефис вместо минуса «' + t + '»';
  if (/^\s*−|\(\s*−/.test(t)) return where + ': отрицательное число «' + t + '»';
  if (/\(\s*\)/.test(t)) return where + ': пустые скобки';
  if (/\d\.\d/.test(t)) return where + ': десятичная дробь «' + t + '»';
  if (/(^|[^\d])0\d*($|[^\d])/.test(t)) return where + ': ноль в записи «' + t + '»';
  if (/(^|[^\d])1[√∛]/.test(t)) return where + ': коэффициент 1 перед корнем «' + t + '»';
  return null;
}

function verify(task, label, id) {
  const o = task.opts;
  if (!o || o.length !== 6) return bad(label + ': вариантов ' + (o && o.length));
  if (o.filter((x) => x.ok).length !== 1) return bad(label + ': верных вариантов ' + o.filter((x) => x.ok).length);
  const texts = o.map((x) => G.plain(x.h));
  if (new Set(texts).size !== 6) return bad(label + ': одинаковая запись вариантов');
  const xt = G.plain(task.x || '');
  const show = () => task.q + ' ' + xt + ' → ' + o.map((x, k) => (x.ok ? '[' : '') + texts[k] + (x.ok ? ']' : '')).join(' ; ');
  for (const h of [xt].concat(texts)) { const e = checkText(h, label); if (e) return bad(e + ' | ' + show()); }
  if (task.q !== QTEXT(id)) return bad(label + ': формулировка «' + task.q + '»');
  if ([4, 16].includes(id) ? !/^Give your answer in the form/.test(task.x2) : [12, 13, 14].includes(id) ? task.x2 !== 'Give your answer in its simplest form.' : task.x2) return bad(label + ': строка под условием «' + task.x2 + '»');
  try {
    const c = calc(xt);
    const maxR = id === 15 ? 1000 : 200;
    if (c.radicands.some((r) => r > maxR)) return bad(label + ': под корнем больше ' + maxR + ': ' + show());
    if (c.outside.some((r) => r > 24)) return bad(label + ': число больше 24: ' + show());
    if (c.radicands.some((r) => !Number.isInteger(r) || r < 2)) return bad(label + ': под корнем не натуральное больше 1: ' + show());
    if ([12, 13, 14].includes(id) && !/\)\/\(.*[√]/.test(xt)) return bad(label + ': в знаменателе нет корня: ' + show());
    if (id >= 15 && !/∛/.test(xt)) return bad(label + ': нет кубического корня: ' + show());
    if (id < 15 && /∛/.test(xt + texts.join(''))) return bad(label + ': кубический корень не в своей теме: ' + show());
    if (!(c.v > 0)) return bad(label + ': ответ не положительный: ' + show());
    const fs = texts.map(optForm);
    if (fs.some((f) => !f)) return bad(label + ': вариант не разобрать: ' + show());
    let uns = 0;
    const wrongVals = [];
    for (let k = 0; k < 6; k++) {
      const f = fs[k], v = formVal(f), eq = near(v, c.v);
      if (!(v > 1e-9)) return bad(label + ': вариант не положительный: ' + show());
      if (f.t[0].c < 0) return bad(label + ': вариант начинается с минуса: ' + show());
      if (o[k].ok) {
        if (!eq) return bad(label + ': верный вариант не равен ответу (' + c.v + '): ' + show());
        if (!simplest(f)) return bad(label + ': верный вариант не в простейшем виде: ' + show());
        if (f.d > 30) return bad(label + ': знаменатель ответа ' + f.d + ': ' + show());
      } else if (eq) { if (simplest(f)) return bad(label + ': верный ответ дважды: ' + show()); uns++; }
      else { if (wrongVals.some((w) => near(w, v))) return bad(label + ': два неверных варианта равны: ' + show()); wrongVals.push(v); }
    }
    if (uns > 1) return bad(label + ': не до конца упрощённых верных ответов ' + uns + ': ' + show());
  } catch (e) { return bad(label + ': ' + e.message + ' | ' + show()); }
  total++;
}

let seed = 1;
const examples = [];
for (const t of G.TOPICS) {
  const n0 = total;
  for (let i = 0; i < N; i++) {
    G.seedRnd(seed++);
    let task;
    try { task = G.genTask(t.id, null); } catch (e) { bad(`тема ${t.id}: ${e.message}`); continue; }
    verify(task, `тема ${t.id}`, t.id);
    if (i < 5) examples.push(`${t.id}. ${task.q}: ${G.plain(task.x || '')} → ${task.opts.map((x) => (x.ok ? '[' : '') + G.plain(x.h) + (x.ok ? ']' : '')).join(' ; ')}`);
  }
  console.log(`  тема ${String(t.id).padStart(2)} ${G.L10N.dict.ru['t' + t.id]}: ${total - n0} заданий`);
}
// разнообразие: в каждой теме мало повторов
for (const t of G.TOPICS) {
  const keys = new Set();
  G.seedRnd(777 + t.id);
  for (let i = 0; i < 200; i++) keys.add(G.genTask(t.id, null).key);
  const need = { 1: 25, 15: 12, 16: 18 }[t.id] || 40; // в этих темах самих чисел немного
  if (keys.size < need) bad(`тема ${t.id}: мало разных заданий (${keys.size} из 200)`);
}
// сам разборщик
const selfTest = [['√2(3 + √2)', 3 * Math.SQRT2 + 2], ['(4)/(3 − √5)', 3 + Math.sqrt(5)], ['∛(8 × 27)', 6], ['(2√3)²', 12], ['(1 + √2)(3 − √2)', 1 + 2 * Math.SQRT2], ['√(9 + 16)', 5], ['(10)/(3√5)', 2 * Math.sqrt(5) / 3]];
for (const [e, v] of selfTest) if (!near(calc(e).v, v)) bad(`разборщик: ${e} = ${calc(e).v}, а не ${v}`);
if (simplest(optForm('2√18')) || !simplest(optForm('(5√3)/(3)')) || simplest(optForm('(6√3)/(3)')) || simplest(optForm('2√3 + 3√3')) || !simplest(optForm('3∛2'))) bad('разборщик: простейший вид');
// темы: номера не повторяются, у каждой — уровень
const ids = G.TOPICS.map((t) => t.id);
if (new Set(ids).size !== ids.length) bad('номера тем повторяются');
for (const t of G.TOPICS) if (!G.LV_IDS.includes(t.lv)) bad(`тема ${t.id}: уровень`);
if (process.argv.includes('--show')) console.log(examples.join('\n'));
console.log(fails ? `\nНе прошло: ${fails} (проверено ${total})` : `\nВсё прошло: проверено ${total} заданий`);
process.exit(fails ? 1 : 0);
