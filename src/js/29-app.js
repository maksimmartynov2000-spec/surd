// ===================== Своё у этого тренажёра =====================
// Файлы 34–36 и 41–46 (языки, аккаунты, облако, вход, окна «Ученик» и «Настройки») берут отсюда всё, чем тренажёры отличаются.
// Как перенести их в другой тренажёр — раздел «Как перенести в тренажёр с языками» в CLAUDE.md репозитория fraction.
const APP = {
  key: 'srd:',               // начало ключей в localStorage; менять нельзя — прогресс у людей пропадёт
  id: 'srd',                 // имя приложения на сервере прогресса; менять нельзя
  code: 'SRD1.',             // начало кода прогресса (32-code.js)
  name: 'Surds',
  langs: true,               // false — тренажёр без языков: всё по-русски, экранов языка и установки нет (34-lang.js, 42-setup.js)
  lead: () => U('lead'),
  master: 7,                 // верных подряд до «освоено»
  dbv: 1,
  topics: () => TOPICS.length,
  demo: () => '<div class="exs">' + [ // примеры на экране входа
    ['Simplify', render(B('+', R(12), R(27)))],
    ['Expand and simplify', render(Sq(Par(B('+', N(1), R(2)))))],
    ['Rationalise the denominator', render(Fr(N(6), R(3)))],
  ].map(([q, x]) => '<div><span class="label" lang="' + taskLang() + '">' + taskQ(q) + '</span><span class="mx">' + taskX(x) + '</span></div>').join('') + '</div>',
};
