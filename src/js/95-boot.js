// ===================== Запуск, тема, самообновление, офлайн =====================
function applyTheme(t) {
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
}

// ---------- самообновление ----------
// В начале index.html лежит метка сборки <meta name="app-build">, её ставит tools/stamp.py.
// При открытии, при возврате в приложение и раз в 10 минут скачиваем начало свежего index.html и сравниваем метки.
// Новая сборка: ученик ничем не занят — перезагружаемся сразу; занят (см. isBusy) — плашка «Обновить».
const BUILD = (document.querySelector('meta[name="app-build"]') || {}).content || '';
const UPD_ON = !!BUILD && BUILD !== 'dev' && /^https?:$/.test(location.protocol);
const UPD_KEY = APP.key + 'upd';
let updNew = null, updAt = 0, updBusy = false, updGoing = false;

// «Занят»: курсор в поле ввода, открыто окно или ученик решает задание (ещё не ответил)
window.appBusy = () => !!UI.sheet || ((UI.view === 'topic' || UI.view === 'mixrun') && !!UI.task && !UI.answered && Date.now() - UI.shownAt < 15 * 60000);
function isBusy() {
  const a = document.activeElement;
  if (a && (a.matches('input, textarea, select') || a.isContentEditable)) return true;
  try { return !!window.appBusy(); } catch (e) { return false; }
}
const updGet = () => { try { return JSON.parse(sessionStorage.getItem(UPD_KEY) || 'null'); } catch (e) { return null; } };
const updPut = (v) => { try { if (v) sessionStorage.setItem(UPD_KEY, JSON.stringify(v)); else sessionStorage.removeItem(UPD_KEY); } catch (e) { /* нет хранилища */ } };

async function updCheck(force) {
  if (!UPD_ON || updBusy || updGoing || (!force && Date.now() - updAt < 60000) || navigator.onLine === false) return null;
  updBusy = true; updAt = Date.now();
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const tm = setTimeout(() => ctl && ctl.abort(), 9000);
  let found = null;
  try {
    const r = await fetch(location.pathname + '?upd=' + Date.now(), { cache: 'no-store', headers: { Range: 'bytes=0-4095' }, signal: ctl ? ctl.signal : undefined });
    let txt = '';
    if (r.body && r.body.getReader && typeof TextDecoder === 'function') {
      const rd = r.body.getReader(), dec = new TextDecoder();
      while (txt.length < 16384) {
        const x = await rd.read();
        if (x.done) break;
        txt += dec.decode(x.value, { stream: true });
        if (/name="app-build" content="[^"]*"/.test(txt)) break;
      }
      try { rd.cancel(); } catch (e) { /* уже закрыт */ }
    } else txt = (await r.text()).slice(0, 16384);
    const m = (r.ok || r.status === 206) && txt.match(/name="app-build" content="([^"]+)"/);
    if (m && m[1] !== BUILD && m[1] !== 'dev') { found = updNew = m[1]; updTick(); }
  } catch (e) { /* нет связи — проверим в следующий раз */ }
  clearTimeout(tm); updBusy = false;
  return found;
}
function updTick() {
  if (!updNew || updGoing) return;
  const tried = updGet();
  const looping = tried && tried.to === updNew && tried.n >= 2 && Date.now() - tried.at < 600000;
  if (isBusy() || looping) updBar(true); else updGo();
}
function updGo() {
  if (!updNew || updGoing) return;
  updGoing = true;
  const tried = updGet();
  updPut({ to: updNew, at: Date.now(), n: tried && tried.to === updNew ? (tried.n || 0) + 1 : 1 });
  toast('Обновляю приложение…', 2000);
  setTimeout(() => location.replace(location.pathname + '?v=' + encodeURIComponent(updNew) + location.hash), 600);
}
function updBar(on) {
  let el = document.getElementById('updbar');
  if (!on) { if (el) el.remove(); return; }
  if (el) return;
  el = document.createElement('div');
  el.id = 'updbar';
  el.setAttribute('role', 'status');
  el.innerHTML = '<span><b>Вышла новая версия</b><small>Прогресс сохранится</small></span>'
    + '<button type="button" class="btn primary" data-upd="go">Обновить</button>'
    + '<button type="button" class="x" data-upd="x" aria-label="Позже">✕</button>';
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-upd]');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.upd === 'go') updGo(); else { el.remove(); updNew = null; }
  });
  document.body.appendChild(el);
}

// ---------- заставка ----------
// Показывается при каждом запуске (она есть в разметке, ещё до скрипта). Держится не меньше 10 секунд от начала загрузки
// страницы и до тех пор, пока не загрузилось всё: шрифты, значки, первый экран. Потом плавно исчезает.
const SPLASH_MS = 10000;
// Сцены расписаны в секундах для 6-секундной заставки; при 10 секундах всё идёт медленнее в том же порядке (TS = 10/6).
const SPLASH_TS = SPLASH_MS / 6000;
const SPLASH_TAP_MS = 5000; // с какого момента заставку можно пропустить касанием

// Сцены заставки: при каждом запуске — одна из шести, случайная, но не та же, что в прошлый раз (номер — в srd:splash).
// Сцена — короткое решение, как в тетради (три-четыре строки, «=» в одну колонку), и стрелки, которые «рисует рука».
// Строка — знаки через пробел: действие (+ − × ÷ =), дробь «числитель/знаменатель» или запись из частей через «~».
// Часть, которая начинается с «√» (или «∛»), — корень: знак с чертой над подкоренным выражением; подкоренное выражение —
// куски через «|» («√36|_×_|2»), «_» — пробел. У части (куска) может быть цвет через «@»: c1 — янтарный, c2 — синий.
// Цвет показывает происхождение: стрелка и то, что из неё получилось, — одного цвета.
// Стрелка: [откуда, куда, высота изгиба, цвет, начало (с), длительность (с)]; точка — [строка, номер знака, 't' сверху | 'b' снизу].
// steps — когда появляются знаки: [строка, с какого знака, по какой, время (с)]. Название и подпись — всегда в 4,9 и 5,2 с.
const SCENES = [
  { name: 'simplify', // √72 = √(36 × 2) = 6√2: выносим множитель-квадрат
    rows: ['√72', '= √36@c1|_×_|2@c2', '= 6@c1 √2@c2'],
    arrows: [[[1, 1, 'b', 0.42], [2, 1, 't'], 22, 'c1', 2.1, 0.9], [[1, 1, 'b', 0.9], [2, 2, 't'], 22, 'c2', 3.1, 0.9]],
    steps: [[0, 0, 0, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.2], [2, 0, 0, 2.6], [2, 1, 1, 3.0], [2, 2, 2, 4.0]] },
  { name: 'add', // √12 + √27 = 2√3 + 3√3 = 5√3: сначала упрощаем, потом складываем подобные
    rows: ['√12@c1 + √27@c2', '= 2@c1~√3@c1 + 3@c2~√3@c2', '= 5~√3'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[0, 2, 'b'], [1, 3, 't'], 22, 'c2', 2.0, 0.9]],
    steps: [[0, 0, 2, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [1, 2, 3, 2.9], [2, 0, 1, 4.0]] },
  { name: 'multiply', // √6 × √10 = √60 = √(4 × 15) = 2√15: под одним корнем, потом выносим квадрат
    rows: ['√6 ×@c1 √10', '= √60@c1', '= √4@c2|_×_15', '= 2@c2 √15'],
    arrows: [[[0, 1, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[2, 1, 'b'], [3, 1, 't'], 22, 'c2', 3.2, 0.8]],
    steps: [[0, 0, 2, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [2, 0, 1, 2.7], [3, 0, 0, 3.6], [3, 1, 1, 4.0], [3, 2, 2, 4.3]] },
  { name: 'square', // (1 + √2)² = 1 + 2√2 + 2 = 3 + 2√2: удвоенное произведение и квадрат корня
    rows: ['(1 + √2~)²', '= 1 + 2@c1~√2@c1 + 2@c2', '= 3 + 2~√2'],
    arrows: [[[0, 1, 'b'], [1, 3, 't'], 22, 'c1', 0.9, 1.0], [[0, 2, 'b'], [1, 5, 't'], 22, 'c2', 2.1, 0.9]],
    steps: [[0, 0, 2, 0], [1, 0, 2, 0.6], [1, 3, 3, 1.9], [1, 4, 5, 3.0], [2, 0, 3, 4.0]] },
  { name: 'conj', // (3 + √2)(3 − √2) = 3² − (√2)² = 9 − 2 = 7: разность квадратов
    rows: ['(~3@c1 + √2@c2~)(3 − √2~)', '= 3@c1~² − (~√2@c2~)²', '= 9 − 2', '= 7'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[0, 2, 'b', 0.3], [1, 3, 't'], 22, 'c2', 2.0, 0.9]],
    steps: [[0, 0, 4, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [1, 2, 3, 2.9], [2, 0, 3, 3.6], [3, 0, 1, 4.2]] },
  { name: 'rationalise', // 6/√3 = 6√3/3 = 2√3: домножаем на √3, потом сокращаем
    rows: ['6/√3', '= 6~√3@c1/3@c1', '= 2@c2 √3'],
    arrows: [[[0, 0, 'b'], [1, 1, 't'], 22, 'c1', 0.9, 1.0], [[1, 1, 'b'], [2, 1, 't'], 22, 'c2', 2.9, 0.9]],
    steps: [[0, 0, 0, 0], [1, 0, 0, 0.6], [1, 1, 1, 1.9], [2, 0, 0, 2.6], [2, 1, 1, 3.8], [2, 2, 2, 4.2]] },
];
function splashPick() {
  const forced = +(new URLSearchParams(location.search).get('scene') || 0); // для проверок: ?scene=1…6
  if (forced >= 1 && forced <= SCENES.length) return forced - 1;
  const last = store.get('splash', -1);
  let i = Math.floor(Math.random() * (SCENES.length - 1));
  if (i >= last && last >= 0) i++;
  store.set('splash', i);
  return i;
}

// Раскладка по настоящим ширинам знаков и анимация по шагам (Web Animations). При «уменьшении движения» — сразу последний кадр.
// У строки есть «средняя линия» m: на ней черта дроби и середина знаков действий; числа стоят так, чтобы их середина была на ней же.
// Каждый знак строится в своей группе от x = 0 (pos — сдвиг на место, g — то, что появляется).
function splashRun() {
  const svg = document.getElementById('spEx');
  if (!svg || svg.childNodes.length) return;
  const sc = SCENES[splashPick()];
  svg.dataset.scene = sc.name;
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const root = document.createElementNS(NS, 'g'); svg.appendChild(root);
  const mk = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || root).appendChild(e); return e; };
  const colorOf = (s) => { const [t, c] = s.split('@'); return { t: t.replace(/_/g, ' '), c: c || '' }; };
  // текст из кусков с цветами («²» в Lora — уже маленький поднятый знак)
  const textEl = (segs, cls, x, y, parent) => {
    const el = mk('text', { class: cls, x: x.toFixed(1), y: y.toFixed(1) }, parent);
    for (const seg of segs) { const { t, c } = colorOf(seg); const ts = mk('tspan', c ? { class: c } : {}, el); ts.textContent = t; }
    return el;
  };
  // запись из частей «6~√2» кеглем fs на базовой линии y, от x = 0; возвращает ширину
  const buildRun = (g, run, cls, fs, y) => {
    let x = 0, rad = false;
    run.split('~').forEach((piece) => {
      if (/^[√∛]/.test(piece)) {
        rad = true;
        const cube = piece[0] === '∛', segs = piece.slice(1).split('|');
        const col = segs.length === 1 ? colorOf(segs[0]).c : '';
        if (x) x += 0.05 * fs;
        const x0 = x + (cube ? 0.22 * fs : 0), tx = x0 + 0.56 * fs, top = y - 0.86 * fs;
        if (cube) { const ix = textEl(['3'], 'ix ' + col, x + 0.02 * fs, y - 0.5 * fs, g); ix.style.fontSize = (0.42 * fs).toFixed(1) + 'px'; }
        const t = textEl(segs, cls, tx, y, g);
        const w = t.getComputedTextLength();
        mk('path', { class: 'rad ' + col, d: `M${x0.toFixed(1)} ${(y - 0.3 * fs).toFixed(1)}L${(x0 + 0.12 * fs).toFixed(1)} ${(y - 0.37 * fs).toFixed(1)}L${(x0 + 0.27 * fs).toFixed(1)} ${(y + 0.1 * fs).toFixed(1)}L${(x0 + 0.5 * fs).toFixed(1)} ${top.toFixed(1)}H${(tx + w + 0.06 * fs).toFixed(1)}` }, g);
        x = tx + w + 0.06 * fs;
      } else {
        const t = textEl([piece], cls, x, y, g);
        x += t.getComputedTextLength();
      }
    });
    return { w: x, rad };
  };
  const isOp = (t) => /^[+−×÷=]$/.test(colorOf(t).t);
  const linked = (ri) => sc.arrows.some(([a, b]) => a[0] === ri && b[0] === ri + 1);
  const rows = sc.rows.map((src) => {
    const m = 0, rg = mk('g', {}); // строка строится на своей средней линии, потом сдвигается на место
    const toks = src.split(' ').map((s) => {
      const pos = mk('g', {}, rg), g = mk('g', {}, pos);
      const o = { pos, g, m };
      if (isOp(s)) {
        const { t, c } = colorOf(s);
        o.k = 'op';
        const el = textEl([s], 'op ' + c, 0, m + (t === '×' ? 12 : 15), g);
        o.w = el.getComputedTextLength();
      } else if (s.includes('/')) {
        const [nu, de] = s.split('/');
        o.k = 'fr';
        const gn = mk('g', {}, g), gd = mk('g', {}, g);
        const a = buildRun(gn, nu, 'f', 38, m - 9), b = buildRun(gd, de, 'f', 38, m + (/[√∛]/.test(de) ? 44 : 37));
        o.w = Math.max(a.w, b.w) + 12;
        gn.setAttribute('transform', `translate(${((o.w - a.w) / 2).toFixed(1)} 0)`);
        gd.setAttribute('transform', `translate(${((o.w - b.w) / 2).toFixed(1)} 0)`);
        const cn = colorOf(nu).c, cd = colorOf(de).c;
        mk('line', { class: 'bar ' + (cn && cn === cd ? cn : ''), x1: 2, x2: (o.w - 2).toFixed(1), y1: m, y2: m }, g);
      } else {
        o.k = /^[√∛]/.test(s) ? 'rad' : 'n';
        o.w = buildRun(g, s, 'd', 50, m + 18).w;
      }
      return o;
    });
    // коэффициент перед корнем — вплотную, остальное — с пробелом
    const gap = (a, b) => (a.k === 'op' || b.k === 'op' ? 14 : a.k === 'n' && b.k === 'rad' ? 3 : 10);
    let w = 0; toks.forEach((o, i) => { w += (i ? gap(toks[i - 1], o) : 0) + o.w; });
    return { toks, w, m, gap, rg };
  });
  // строки — одна под другой: между нарисованным — 88 (если между строками стрелки) или 56
  let Y = 100;
  rows.forEach((r, i) => {
    const b = r.rg.getBBox();
    if (i) { const p = rows[i - 1], pb = p.rg.getBBox(); Y = p.Y + pb.y + pb.height + (linked(i - 1) ? 88 : 56) - b.y; }
    r.Y = Y; r.rg.setAttribute('transform', `translate(0 ${Y.toFixed(1)})`);
  });
  const place = (r, x0) => {
    let x = x0;
    r.toks.forEach((o, i) => {
      if (i) x += r.gap(r.toks[i - 1], o);
      o.x = x;
      o.pos.setAttribute('transform', `translate(${x.toFixed(1)} 0)`);
      x += o.w;
    });
  };
  // первая строка — после колонки «=», как в тетради; все «=» — в одну колонку
  const eqw = rows[1].toks[0].w + 14;
  const wmax = Math.max(rows[0].w + eqw, ...rows.slice(1).map((r) => r.w));
  const x0 = 170 - wmax / 2;
  rows.forEach((r, i) => place(r, i ? x0 : x0 + eqw));
  // стрелки: плавная кривая и наконечник по касательной в конце; концы — по нарисованному знаку
  // точка: [строка, знак, сторона, где по ширине знака (0…1, по умолчанию середина)]
  const pt = ([ri, ti, side, at]) => {
    const r = rows[ri], o = r.toks[ti], bb = o.g.getBBox();
    return { x: o.x + bb.x + bb.width * (at === undefined ? 0.5 : at), y: r.Y + (side === 't' ? bb.y - 7 : bb.y + bb.height + 7), side };
  };
  const arrows = sc.arrows.map(([a, b, h, cls, at, dur]) => {
    const p = pt(a), q = pt(b);
    const dy1 = p.side === 't' ? -h : h, dy2 = q.side === 't' ? -h : h;
    const c1 = { x: p.x + (q.x - p.x) * 0.12, y: p.y + dy1 }, c2 = { x: q.x - (q.x - p.x) * 0.12, y: q.y + dy2 };
    const line = mk('path', { class: 'ar ' + cls, d: `M${p.x.toFixed(1)} ${p.y.toFixed(1)} C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}` });
    const ang = Math.atan2(q.y - c2.y, q.x - c2.x), L = 11, sp = 0.5;
    const e = (k) => `${(q.x - L * Math.cos(ang + k)).toFixed(1)} ${(q.y - L * Math.sin(ang + k)).toFixed(1)}`;
    const head = mk('path', { class: 'ar ' + cls, d: `M${e(-sp)} L${q.x.toFixed(1)} ${q.y.toFixed(1)} L${e(sp)}` });
    return { line, head, at, dur };
  });
  // поле — по нарисованному: без пустых полос сверху и снизу; ширина не меньше 290 — короткие сцены не раздуваются, длинные чуть мельче
  const bb = root.getBBox(), pad = 8;
  const vw = Math.max(290, bb.width + 2 * pad), vh = bb.height + 2 * pad;
  svg.setAttribute('viewBox', `${(bb.x + bb.width / 2 - vw / 2).toFixed(1)} ${(bb.y - pad).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  const title = document.getElementById('spTitle'), sub = document.getElementById('spSub');
  if (reduce || typeof svg.animate !== 'function') return;
  const T = (sec) => sec * SPLASH_TS * 1000;
  const fade = (els, at, dy) => els.forEach((el, k) => el.animate([{ opacity: 0, transform: `translateY(${dy === undefined ? 8 : dy}px)` }, { opacity: 1, transform: 'none' }],
    { duration: 600, delay: T(at + k * 0.07), easing: 'ease-out', fill: 'both' }));
  for (const a of arrows) {
    const L = a.line.getTotalLength(), H = a.head.getTotalLength();
    // промежуток длиннее линии: иначе следующий штрих нулевой длины с круглым концом виден точкой в конце стрелки (Safari)
    a.line.style.strokeDasharray = L + ' ' + (L + 20); a.head.style.strokeDasharray = H + ' ' + (H + 20);
    // и до своего начала стрелка совсем скрыта
    a.line.style.opacity = a.head.style.opacity = '0';
    a.line.animate([{ strokeDashoffset: L, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: T(a.dur), delay: T(a.at), easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
    a.head.animate([{ strokeDashoffset: H, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 300, delay: T(a.at + a.dur), easing: 'ease-out', fill: 'forwards' });
  }
  for (const [ri, i, j, at] of sc.steps) fade(rows[ri].toks.slice(i, j + 1).map((o) => o.g), at, ri ? 8 : 6);
  fade([title], 4.9); fade([sub], 5.2);
}
function splashStart() {
  const go = () => { try { splashRun(); } catch (e) { /* без примера заставка всё равно работает */ } };
  // ширины знаков меряются после загрузки шрифта (он встроен — это доли секунды); не дольше 800 мс
  if (document.fonts && document.fonts.load) {
    Promise.race([document.fonts.load('600 50px "Lora B"'), new Promise((r) => setTimeout(r, 800))]).then(go, go);
  } else go();
}
let splashGone = false;
const splashWaiters = [];
const afterSplash = (fn) => { if (splashGone) fn(); else splashWaiters.push(fn); };
function splashHide() {
  const el = document.getElementById('splash');
  const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })));
  const fonts = document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  const icon = new Promise((r) => { const im = new Image(); im.onload = im.onerror = r; im.src = 'icon-192.png'; }); // значок — в кэш браузера
  const minTime = new Promise((r) => setTimeout(r, Math.max(0, SPLASH_MS - performance.now())));
  const finish = () => {
    if (splashGone) return;
    splashGone = true;
    if (el) {
      el.classList.add('loaded');
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(() => { el.classList.add('done'); setTimeout(() => el.remove(), reduce ? 0 : 500); }, reduce ? 0 : 200);
    }
    splashWaiters.splice(0).forEach((fn) => fn());
  };
  Promise.all([loaded, fonts, icon, minTime]).then(finish, finish);
  // пропуск: после загрузки и не раньше 5-й секунды внизу появляется «Коснитесь, чтобы начать», касание сразу открывает приложение
  const tapTime = new Promise((r) => setTimeout(r, Math.max(0, SPLASH_TAP_MS - performance.now())));
  Promise.all([loaded, fonts, icon, tapTime]).then(() => {
    if (splashGone || !el) return;
    el.classList.add('tap');
    el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(); });
  }, () => {});
  setTimeout(finish, 15000); // что бы ни случилось, заставка не останется навсегда
}

// ---------- запуск ----------
function boot() {
  splashStart();
  splashHide();
  applyTheme(store.get('theme', 'auto'));
  loadDb();
  dailyBackup();
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey);
  $('#veil').addEventListener('click', closeSheet);
  window.addEventListener('scroll', () => $('#appbar').classList.toggle('sc', window.scrollY > 4), { passive: true });
  // незаконченный микс: открываем раздел «Микс», там кнопка «Продолжить»
  const p = me();
  if (p && p.run) UI.tab = 'mix';
  show();
  if (UPD_ON) {
    const was = updGet();
    if (was && was.to === BUILD) { updPut(null); afterSplash(() => setTimeout(() => toast('Приложение обновлено'), 300)); }
    if (/[?&]v=/.test(location.search) && history.replaceState) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* не страшно */ } }
    setTimeout(() => updCheck(true), 1500);
    setInterval(() => { if (document.visibilityState === 'visible') updCheck(); }, 600000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') updCheck(true); });
    window.addEventListener('pageshow', (e) => { if (e.persisted) updCheck(true); });
    window.addEventListener('online', () => updCheck(true));
  }
  if ('serviceWorker' in navigator && /^https:$/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* без офлайна */ }); });
  }
  if (saveFail) afterSplash(() => toast('Не получается сохранять прогресс: возможно, включён частный режим браузера', 6000));
}
// для проверок (tools/check.js)
window.__app = { get build() { return BUILD; }, get on() { return UPD_ON; }, get found() { return updNew; }, check: () => updCheck(true), busy: isBusy, splashGone: () => splashGone, ui: UI, me, db: () => DB, seed: (n) => seedRnd(n) };
window.__upd = window.__app;
boot();
