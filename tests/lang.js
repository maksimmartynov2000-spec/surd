// Проверка языков без браузера: словари полны, чужих букв нет, общий файл ничего не знает про корни,
// все задания на каждом языке показаны верно (запись читается обратно в ту же самую). Запуск: node tests/lang.js
const fs = require('fs');
const path = require('path');
const { load } = require('./load');
const G = load(['taskQ', 'taskX', 'taskX2', 'topicName', 'topicSub', 'LANG', 'U', 'RU', 'SIMPLE', 'levelSub'], true);
const L = G.L10N, IDS = L.ids;
let fails = 0;
const ok = (cond, what) => { if (!cond) fails++; console.log((cond ? '  ✓ ' : '  ✗ ') + what); };
const list = (a) => (a.length ? ' — ' + a.slice(0, 8).join('; ') : '');
const SRC = path.join(__dirname, '..', 'src', 'js');
const read = (f) => fs.readFileSync(path.join(SRC, f), 'utf8');
const forms = (v) => (typeof v === 'string' ? [v] : Object.values(v));
const holes = (v) => [...new Set(forms(v).join(' ').match(/\{\w+\}|\[(?:share|plus|dotsv?)\]/g) || [])].sort().join(' ');

// ---------- словари ----------
const ru = L.dict.ru, keys = Object.keys(ru), bad = { miss: [], holes: [], forms: [], alien: [], marks: [] };
for (const id of IDS) {
  const d = L.dict[id];
  for (const k of keys) {
    if (d[k] === undefined) { bad.miss.push(id + ' ' + k); continue; }
    if (holes(d[k]) !== holes(ru[k])) bad.holes.push(`${id} ${k}: ${holes(d[k])} вместо ${holes(ru[k])}`);
    if (typeof d[k] !== 'string' && d[k].same === undefined) for (const n of [0, 1, 2, 5, 11, 21, 22, 100]) if (d[k][L.rules[id].plural(n)] === undefined) bad.forms.push(`${id} ${k} (${n})`);
    if (typeof d[k] !== typeof ru[k] || (d[k].same === undefined) !== (ru[k].same === undefined)) bad.forms.push(id + ' ' + k);
    const text = forms(d[k]).join(' ');
    if ((id !== 'ru' && /[а-яё]/i.test(text)) || (id !== 'zh' && /[\u3400-\u9fff]/.test(text)) || (id === 'zh' && !/[\u3400-\u9fff]/.test(text) && !/^[{}\w%/：\s]*$/.test(text))) bad.alien.push(id + ' ' + k);
    if (/'|"/.test(text.replace(/<[^>]*>/g, '')) || (id === 'fr' && / [:;?!»]/.test(text)) || /\s\s|^\s|\s$/.test(text)) bad.marks.push(id + ' ' + k);
  }
  for (const k of Object.keys(d)) if (ru[k] === undefined) bad.miss.push('ru ' + k);
}
ok(keys.length > 200 && !bad.miss.length, `все фразы (${keys.length}) есть на всех ${IDS.length} языках` + list(bad.miss));
ok(!bad.holes.length, 'подстановки и значки те же, что в русском' + list(bad.holes));
ok(!bad.forms.length, 'формы слова по числу есть для любого числа' + list(bad.forms));
ok(!bad.alien.length, 'кириллица только в русском, иероглифы только в китайском' + list(bad.alien));
ok(!bad.marks.length, 'кавычки и апострофы типографские, во французском пробелы перед знаками неразрывные' + list(bad.marks));

// среди вариантов бывает верный, но не до конца упрощённый ответ: условие на каждом языке обязано просить упростить до конца
const FULL = { ru: /до конца|простейшем|наименьшее/, 'en-GB': /implify fully|simplest|in the form/, 'en-US': /completely|simplest|as small as possible/, de: /so weit wie möglich|vollständig|möglichst klein/, fr: /au maximum|la plus simple|le plus petit possible/, es: /al máximo|más simple|más pequeño posible/, zh: /最简|尽可能小/ };
const half = [];
for (const id of IDS) for (const k of ['qSimplify', 'qExpand', 'xSimple', 'xForm']) if (!FULL[id].test(L.dict[id][k])) half.push(`${id} ${k}: ${L.dict[id][k]}`);
ok(!half.length, 'условие на каждом языке просит упростить до конца' + list(half));

// каждый ключ из кода есть в словаре, каждая фраза где-то нужна
const code = fs.readdirSync(SRC).filter((f) => !/^0[2-5]/.test(f)).map(read).join('\n');
const used = [...code.matchAll(/\b(?:U|TT|RU|accSay)\('(\w+)'/g)].map((m) => m[1]).filter((k) => !/^(ls|lv|t|d|acc)$/.test(k));
ok(!used.filter((k) => ru[k] === undefined).length, 'все ключи из кода есть в словаре' + list(used.filter((k) => ru[k] === undefined)));
// общий файл 04-words-shared.js не меняем: его фразы нужны и тренажёрам, где окна ещё прежние
const keysOf = (f) => { const x = { ids: IDS, dict: {}, add: (id, d) => { x.dict[id] = Object.assign(x.dict[id] || {}, d); } }; new Function('window', read(f))({ L10N: x }); return Object.keys(x.dict.ru); };
const K = { shared: keysOf('04-words-shared.js'), acc: keysOf('04-words-accounts.js'), own: keysOf('05-words.js') };
const dead = K.acc.concat(K.own).filter((k) => !/^(ls|lv|t|d|acc)\d+w?$/.test(k) && !code.includes("'" + k + "'"));
ok(!dead.length, 'лишних фраз в словаре нет' + list(dead));
const twice = K.acc.filter((k) => K.shared.includes(k) || K.own.includes(k)).concat(K.own.filter((k) => K.shared.includes(k)));
ok(!twice.length && K.acc.every((k) => /^(acc|en|me|set|whyMove)/.test(k)), 'ни один ключ не записан в двух файлах, у фраз аккаунтов и окон свои приставки' + list(twice));

// общие файлы тренажёров
const shared = read('04-words-accounts.js').split('(function (L) {')[1] + read('04-words-shared.js').split('(function (L) {')[1] + read('02-l10n.js').split('window.L10N =')[1];
ok(!/surd|radical|fraction|decimal|корен|корн|дроб|wurzel|racine|raíz|raíces|根|分数|SRD1|FRC1|averages/i.test(shared), 'в общих файлах нет ни слова про корни и нет названия приложения');

// ---------- язык устройства ----------
const det = [[['ru-RU'], 'ru'], [['en-AU'], 'en-GB'], [['en-US'], 'en-US'], [['de-CH'], 'de'], [['fr-CA'], 'fr'], [['es-419'], 'es'], [['zh-TW'], 'zh'], [['id-ID', 'en-US'], 'en-US'], [['id-ID'], 'en-GB'], [[], 'en-GB']];
ok(det.every(([a, b]) => L.detect(a) === b), 'язык устройства определяется, незнакомый — English (UK)');

// ---------- задания: запись на языке заданий читается обратно в ту же самую ----------
// показанную запись — обратно: знаки, разряды и десятичный знак страны → «×», «÷», «1000»
const back = (id, s) => {
  const r = L.rules[id], esc = (c) => c.replace(/[.\u00a0\u202f]/g, '\\$&'), gr = id === 'en-GB' ? '' : r.group;
  if (gr) s = s.replace(new RegExp('(\\d)' + esc(gr) + '(?=\\d{3}(?!\\d))', 'g'), '$1');
  return s.replace(new RegExp(' ' + esc(r.mul) + ' ', 'g'), ' × ').replace(new RegExp(' ' + esc(r.div) + ' ', 'g'), ' ÷ ');
};
const text = (h) => G.plain(h).replace(/([√∛])\((\d[\d.,\u00a0\u202f]*)\)/g, '$1$2'); // видимый текст: «√(4 × 25)», «(5√3)/(3)»
// значение варианта — своим счётом: слагаемые «2√18», «∛4», «7» через « + » и « − », всё это над общим знаменателем
const val = (h) => {
  const m = /^\((.*)\)\/\((\d+)\)$/.exec(text(h)), body = m ? m[1] : text(h);
  let sum = 0;
  for (const t of body.replace(/ − /g, ' + -').split(' + ')) {
    const x = /^(-?)(\d*)(?:([√∛])(\d+))?$/.exec(t);
    if (!x) throw new Error('запись ' + t);
    sum += (x[1] ? -1 : 1) * (x[2] ? +x[2] : 1) * (x[3] ? (x[3] === '√' ? Math.sqrt : Math.cbrt)(+x[4]) : 1);
  }
  return m ? sum / +m[2] : sum;
};
const wrong = [], N = +(process.argv[2] || 200), seen = {};
let n = 0, twins = 0;
for (const id of IDS) {
  G.LANG.task = id;
  const r = L.rules[id], enSet = new Set(IDS.filter((x) => /^en/.test(x)));
  for (const t of G.TOPICS) {
    for (let i = 0; i < N; i++) {
      G.seedRnd(1000 * t.id + i);
      const task = G.genTask(t.id, null), show = text(G.taskX(task.x));
      const shown = task.opts.map((o) => G.taskX(o.h));
      if (new Set(shown).size !== 6) wrong.push(`${id} тема ${t.id}: одинаковые варианты ${shown.map(text)}`);
      for (const h of [task.x, ...task.opts.map((o) => o.h)]) {
        const x = text(G.taskX(h));
        if (back(id, x) !== text(h).replace(/\u202f/g, '')) wrong.push(`${id} тема ${t.id}: ${x} ← ${text(h)}`);
        if (G.taskX(h).replace(/[^<>]*(<[^>]*>)?/g, '$1') !== h.replace(/[^<>]*(<[^>]*>)?/g, '$1')) wrong.push(`${id} тема ${t.id}: разметка ${x}`);
        if ((r.mul !== '×' && /[×÷]/.test(x)) || /\d{4}/.test(x) && r.groupMin === 4 && id !== 'en-GB') wrong.push(`${id}: чужая запись ${x}`);
        n++;
      }
      const q = G.taskQ(task.q, task.x2), q2 = task.x2 ? G.taskX2(task.x2) : '';
      (seen[id] = seen[id] || new Set()).add(q);
      if (!enSet.has(id) && (q === task.q || (q2 && q2 === task.x2))) wrong.push(`${id}: не переведено «${q}»`);
      if (id === 'en-GB' && (q !== task.q.replace(/^(Simplify|Expand and simplify)$/, '$1 fully') || text(q2) !== text(task.x2 || '') || G.taskX(task.x) !== task.x || task.opts.some((o) => G.taskX(o.h) !== o.h))) wrong.push(`en-GB: ${q} ${show} — не как в версии 3 (кроме «fully»)`);
      const right = val(task.opts.find((o) => o.ok).h);
      if (task.opts.some((o) => !o.ok && Math.abs(val(o.h) - right) < 1e-9)) { twins++; if (!FULL[id].test(q + ' ' + q2)) wrong.push(`${id} тема ${t.id}: есть вариант, равный верному, а в условии только «${q} ${q2}»`); }
      if (/\[/.test(q + q2 + show)) wrong.push(`${id}: ${q} ${q2} ${show}`);
    }
  }
}
ok(twins > 100, `заданий с вариантом «верно, но не до конца»: ${twins} — в каждом условие просит упростить до конца`);
ok(!wrong.length, `задания на всех языках: ${n} записей читаются обратно в ту же самую` + list(wrong));
// примеры записи по странам — глазами, а не обратным разбором
const see = (id, x) => { G.LANG.task = id; return text(G.taskX(G.render(x))); }, { R, B } = G;
const WANT = { ru: '√4 · √9 : √1\u00a0000', 'en-GB': '√4 × √9 ÷ √1000', 'en-US': '√4 × √9 ÷ √1,000', de: '√4 · √9 : √1.000', fr: '√4 × √9 ÷ √1\u202f000', es: '√4 · √9 : √1000', zh: '√4 × √9 ÷ √1000' };
const odd = IDS.map((id) => [id, see(id, B('/', B('*', R(4), R(9)), R(1000)))]).filter(([id, x]) => x !== WANT[id]);
ok(!odd.length, 'запись чисел и знаков — как в стране' + list(odd));
ok(IDS.every((id) => seen[id].size >= 4), 'формулировок на каждом языке не меньше четырёх');

// ---------- темы: 49 пар ----------
const tb = [];
for (const ui of IDS) for (const task of IDS) {
  G.LANG.ui = ui; G.LANG.task = task;
  const dot = L.rules[task].mul !== '×';
  for (const t of G.TOPICS) for (const s of [G.topicName(t.id), G.topicSub(t.id), G.levelSub(t.lv)]) if (!s || /[[\]{}]/.test(s) || (dot && /[×÷]/.test(s))) tb.push(`${ui}/${task} ${t.id}: ${s}`);
}
ok(!tb.length, 'названия тем во всех 49 парах: без дыр, знаки — как в заданиях' + list(tb));
ok(!L.missing.length, 'ни одна фраза не потерялась' + list([...L.missing]));

// ---------- таблица фраз ----------
const P = require('../tools/phrases');
ok(fs.existsSync(P.FILE) && fs.readFileSync(P.FILE, 'utf8') === P.table(), 'docs/phrases.md свежая (обновить: node tools/phrases.js)');

console.log(fails ? `\nНе прошло: ${fails}` : '\nВсё прошло');
process.exit(fails ? 1 : 0);
