// ===================== Языки на этом устройстве =====================
// Язык интерфейса и язык заданий выбираются отдельно, выбор общий для устройства (не для профиля):
//   srd:langUi, srd:langTask — выбранные языки; srd:setup — 'new' → 'done' (экраны первого запуска пройдены).
// Тренажёр без языков (APP.langs = false в 29-app.js): всё по-русски, задания — English (UK), ключей не заводим, выбора нет.
// U(ключ) — фраза на языке интерфейса, TT(ключ) — на языке заданий, RU(ключ) — всегда по-русски (отчёт для репетитора).
//
// Задание внутри приложения всегда записано одинаково, как в версии 3: «Simplify», «×», «÷», «1000». В таком виде оно
// лежит в хранилище и в appScreen, его же проверяет tests/gen.js. На язык заданий переводится только показ: taskQ, taskX, taskX2.
const LANG = (() => {
  if (!APP.langs) return { device: 'ru', first: false, ui: 'ru', task: 'en-GB', choose() {}, save() {}, done() {} };
  const L = window.L10N, nav = typeof navigator === 'undefined' ? {} : navigator;
  const dev = L.detect(nav.languages && nav.languages.length ? nav.languages : [nav.language || '']);
  let setup = store.get('setup', null);
  if (setup === null) {
    // До версии 4 этих ключей не было. Есть любой другой ключ приложения или страница открылась после обновления в фоне —
    // человек уже занимался: интерфейс русский, задания English (UK), экранов первого запуска нет.
    // Проверяется до заставки: она сама пишет ключи.
    let old = false;
    try { for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i).startsWith(APP.key)) old = true; } catch (e) { /* нет хранилища */ }
    if (old || window.appUpdated) { setup = 'done'; store.set('langUi', 'ru'); store.set('langTask', 'en-GB'); } else setup = 'new';
    store.set('setup', setup);
  }
  const saved = (k) => { const id = store.get(k, null); return L.has(id) ? id : dev; };
  const S = {
    device: dev, first: setup !== 'done', ui: saved('langUi'), task: saved('langTask'),
    choose(which, id) { S[which] = id; if (!S.first) S.save(); },
    save() { store.set('langUi', S.ui); store.set('langTask', S.task); },
    done() { S.first = false; S.save(); store.set('setup', 'done'); },
  };
  return S;
})();

const sayIn = (ui, task, key, p) => window.L10N.say(ui, task, key, Object.assign({ app: APP.name, code: CODE_PREFIX, m: MASTER_N }, p));
const U = (key, p) => sayIn(LANG.ui, LANG.task, key, p);
const TT = (key, p) => sayIn(LANG.task, LANG.task, key, p);
const RU = (key, p) => sayIn('ru', 'en-GB', key, p);
const taskLang = () => window.L10N.html(LANG.task);

// ---------- уровни и темы ----------
const topicName = (id) => U('t' + id);
const topicSub = (id) => U('d' + id);
const topicRu = (id) => RU('t' + id);
// пояснение уровня; у 4-го рядом — та же фраза на языке заданий: «Избавиться от корня в знаменателе (Rationalise the denominator)»
const levelSub = (lv) => U('ls' + lv, { q: TT('qRat') });
const levelTitle = (lv) => U('levelLine', { n: lv, t: U('lv' + lv) });

// ---------- задание на языке заданий ----------
const TASK_Q = { 'Work out': 'qWork', 'Simplify': 'qSimplify', 'Expand and simplify': 'qExpand', 'Rationalise the denominator': 'qRat' };
// «Simplify … in the form a√b» — вынести множитель из-под корня: в других странах у этого своя формулировка
function taskQ(q, x2) {
  if (q === 'Simplify' && x2 === FORM_AB) return TT('qOut');
  if (q === 'Simplify' && x2 === FORM_A3B) return TT('qOut3');
  return TASK_Q[q] ? TT(TASK_Q[q]) : q; // незнакомое (задание сохранила другая версия) — как есть
}
// «в форме a√b»: запись и знак препинания за ней — одним куском, чтобы строка не рвалась между a и √b
const formAB = (i) => TT('xForm', { r: '\u0001' }).replace(/\u0001[.,]?/, (m) => '<span class="nb"><i>a</i>' + radH('<i>b</i>', i) + m.slice(1) + '</span>');
const taskX2 = (x2) => (x2 === SIMPLE ? TT('xSimple') : x2 === FORM_AB ? formAB(2) : x2 === FORM_A3B ? formAB(3) : x2);
// Условие или вариант ответа (html из 00-surd.js): знаки × ÷ и разряды — как в стране. Меняется только видимый текст:
// в разметке тоже есть числа (рисунок корня). English (UK) — как в версии 3, без разрядов: «1000».
function taskX(x) {
  if (LANG.task === 'en-GB') return String(x);
  const r = window.L10N.rules[LANG.task];
  return String(x).replace(/<[^>]*>|[^<]+/g, (s) => (s[0] === '<' ? s : s.replace(/×/g, r.mul).replace(/÷/g, r.div)
    .replace(/\d+/g, (n) => (n.length >= r.groupMin ? n.replace(/\B(?=(\d{3})+$)/g, r.group) : n))));
}

// ---------- даты и проценты ----------
const dateText = (d, opt) => new Date(d).toLocaleString(LANG.ui === 'ru' ? 'ru-RU' : window.L10N.html(LANG.ui), opt);
const whenText = (ms) => dateText(ms, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const pctText = (a, b) => U('pct', { n: pct(a, b) });
const sentences = (...a) => a.filter(Boolean).join(LANG.ui === 'zh' ? '' : ' ');
