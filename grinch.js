/* MAZUNIN / EDU — пасхалка «Пургаш украл семинар» v4.0 (сюжетная викторина для повторения семинаров).
   22.12.2026: похититель — Пургаш, объёмные кадры winter-thief/*.webp. Файлы, ключи и классы сохранили прежние имена (grinch, gr-).
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только зимней оболочкой (winter-theme.js), если оформление включено (сезон 1.12–15.01, выбор посетителя) и флаг
   WINTER_FEATURES.grinch = true. Без библиотек, звука и телеметрии.
   Где: «Молекулярная биология» — практикум и «Объяснения» любого семинара, вопросы по семинарам 1–12. «Биология» — до Нового года
   только семинар № 12 и вопросы 1–11, с 1 января (местная дата) — любой семинар и вопросы 1–12.

   Время: первое похищение — через 60 с активного пребывания на страницах семинаров курса; следующее — через 3600 с после возврата.
   Считается только видимая страница с признаками присутствия (фокус окна или действие посетителя за последние 2 мин).
   Состояние (накопленное время, незавершённая викторина, ID показанных вопросов) — localStorage, ключ
   edu-grinch:v1:<курс>:<сезон>; без localStorage — sessionStorage, без него — память страницы. На сервер ничего не уходит.
   Нормальный выход — только пять правильных ответов. Fail-open: при любой технической неисправности страница сразу
   освобождается, вопросы не засчитываются, следующее похищение — не раньше чем через час.
   Опубликованная сборка: без демо-режима и параметров адреса. */
(function () {
  'use strict';
  var W = window, D = document;
  var WT = W.EDUWinter, C = WT && WT.ctx;
  function acq(n, o) { return C.events.acquire ? C.events.acquire(n, o) : Promise.resolve(false); }   // тема прежней версии (окно кэша) — событие не начинается
  if (!C || W.__eduGrinch) return;
  W.__eduGrinch = true;

  var course = C.course;
  var PAGE_NO = (/^seminar-(\d+)/.exec(C.pageName()) || [0, '12'])[1];   // какой семинар украден — номер на бирке мешка
  var LAST_SEM = C.quizAll && C.quizAll() ? 12 : 11;                       // по какой семинар включительно задаются вопросы
  var LINES = {   // согласованные автором реплики — дословно
    steal: 'Посмотрим, чем вы занимались весь семестр!',
    wrong1: 'А кто-то, кажется, пропустил семинар…',
    wrong2: 'Я даже мешок ещё не успел завязать!',
    right: 'Хм… это было слишком легко.',
    right4: 'Ох, зря я связался с будущими врачами…',
    win: 'Ладно, забирайте свой семинар. Но коллоквиум я за вас сдавать не буду!'
  };
  var T = {
    title: 'Пургаш украл семинар!', cond: 'Пять правильных ответов — и я верну ваш семинар!',
    next: 'Следующий вопрос', back: 'Вернуть семинар', saved: 'Семинар спасён!', right: 'Правильно!', wrong: 'Неверно',
    expl: 'Объяснение', fb: 'Почему нет', tag1: 'СЕМИНАР', tag2: '№ ' + PAGE_NO, letters: ['А', 'Б', 'В', 'Г', 'Д', 'Е']
  };

  /* ---------- локальный режим проверки (на публичном сайте параметры игнорируются) ---------- */

  var LOCAL = false, DEMO = false, SEED = null, FAULT = null;   // опубликованная сборка: без демо-режима и параметров адреса
  var CFG = {
    first: DEMO ? 3 : 60, next: DEMO ? 15 : 3600,   // секунды активного пребывания
    beat: 2500,             // «живость» вкладки-владельца, мс
    idle: 120000,           // без фокуса окна: присутствие засчитывается 2 мин после последнего действия
    typing: 8000,           // ввод текста: отложить событие, пока пауза в наборе меньше 8 с
    introMax: 4000, outroMax: 7000, toast: 5500   // предохранители только для переходных анимаций, не для ответа
  };
  var TAB = Math.random().toString(36).slice(2) + Date.now().toString(36);

  var diagLog = [];
  function diag(what, e) {
    diagLog.push({ t: new Date().toISOString(), what: what, err: e ? String(e && e.message || e) : undefined });
    if (diagLog.length > 50) diagLog.shift();
    if (W.console && console.warn) console.warn('[EDU Пургаш] ' + what, e || '');
  }

  /* ---------- случайность: Fisher–Yates; в тестах — воспроизводимое зерно ---------- */
  var rand;
  if (SEED !== null) { var sa = SEED >>> 0; rand = function () { sa |= 0; sa = sa + 0x6D2B79F5 | 0; var t = Math.imul(sa ^ sa >>> 15, 1 | sa); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  else if (W.crypto && W.crypto.getRandomValues) { rand = function () { var u = new Uint32Array(1); W.crypto.getRandomValues(u); return u[0] / 4294967296; }; }
  else rand = Math.random;
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- хранилище ---------- */
  var STORE = null, STORE_KIND = 'memory';
  (function () {
    if (FAULT === 'storage') return;
    var c = [['local', function () { return W.localStorage; }], ['session', function () { return W.sessionStorage; }]];
    for (var i = 0; i < c.length; i++) {
      try { var s = c[i][1](); s.setItem('__edu_g', '1'); s.removeItem('__edu_g'); STORE = s; STORE_KIND = c[i][0]; return; } catch (e) { /* следующий */ }
    }
  })();
  var mem = {};
  function key() { return 'edu-grinch:v1:' + course + ':' + C.seasonId() + (DEMO ? ':demo' : ''); }
  function readRaw() { var k = key(); try { return STORE ? STORE.getItem(k) : (mem[k] || null); } catch (e) { return mem[k] || null; } }
  function writeRaw(v) { var k = key(); try { if (STORE) STORE.setItem(k, v); else mem[k] = v; } catch (e) { mem[k] = v; diag('storage-write', e); } }
  function fresh() { return { v: 1, acc: 0, due: 'first', owner: null, beat: 0, quiz: null, seen: {}, faults: 0 }; }
  function dueSec(st) { return st.due === 'first' ? CFG.first : CFG.next; }

  function read() {
    var st = null, raw = readRaw();
    if (raw) { try { st = JSON.parse(raw); } catch (e) { diag('состояние повреждено — сброшено', e); st = { broken: true }; } }
    if (!st) return fresh();
    var ok = st.v === 1 && typeof st.acc === 'number' && isFinite(st.acc) && st.acc >= 0 && (st.due === 'first' || st.due === 'next');
    if (!ok) {   // повреждено: без минутного похищения, без потери истории разнообразия, если она цела
      if (!st.broken) diag('состояние некорректно — сброшено');
      var f = fresh(); f.due = 'next'; if (st.seen && typeof st.seen === 'object') f.seen = st.seen; return f;
    }
    if (!st.seen || typeof st.seen !== 'object') st.seen = {};
    if (st.quiz && !quizValid(st.quiz)) { diag('незавершённая викторина несовместима с банком — снята без засчёта'); st.quiz = null; st.acc = 0; st.due = 'next'; }
    return st;
  }
  var LOCKS = STORE_KIND === 'local' && !!(W.navigator && navigator.locks && navigator.locks.request);
  var chain = Promise.resolve();
  function update(fn) {   // чтение-изменение-запись; между вкладками — под Web Lock, где он есть
    var run = function () { var st = read(), out = fn(st); if (out) writeRaw(JSON.stringify(out)); return out || st; };
    var p = chain.then(function () { return LOCKS ? navigator.locks.request('edu-grinch-' + course, run) : run(); });
    chain = p.catch(function () { /* следующая операция всё равно выполнится */ });
    return p;
  }

  /* Время считает одна вкладка курса: держатель долгого Web Lock (браузер гарантирует единственного держателя).
     Без Web Locks — запасной способ: «вкладка-владелец» с сердцебиением в хранилище. */
  var timer = { held: false, pending: false, release: null };
  function holdTimer() {
    if (!LOCKS) return null;                       // запасной способ
    if (timer.held) return true;
    if (!timer.pending) {
      timer.pending = true;
      navigator.locks.request('edu-grinch-timer-' + course, { ifAvailable: true }, function (lock) {
        timer.pending = false;
        if (!lock) return;
        timer.held = true;
        return new Promise(function (res) { timer.release = function () { timer.held = false; timer.release = null; res(); }; });
      }).catch(function () { timer.pending = false; });
    }
    return false;
  }
  function dropTimer() { if (timer.release) timer.release(); }

  /* ---------- банк ---------- */
  var BANK = null;   // { bankId, byId, bySem, sems }
  function checkBank(b) {
    if (!b || b.schemaVersion !== 1 || b.courseId !== course || !Array.isArray(b.questions)) return null;
    var byId = {}, bySem = {};
    b.questions.forEach(function (q) {
      if (!q || typeof q.id !== 'string' || byId[q.id] || !(q.seminar >= 1 && q.seminar <= LAST_SEM) || q.id.indexOf(course + '-') !== 0) return;
      if (typeof q.prompt !== 'string' || !q.prompt.trim() || typeof q.explanation !== 'string' || !q.explanation.trim()) return;
      if (!Array.isArray(q.choices) || q.choices.length < 2) return;
      var ids = {}, good = q.choices.every(function (c) { if (!c || typeof c.id !== 'string' || ids[c.id] || typeof c.text !== 'string' || !c.text.trim()) return false; ids[c.id] = 1; return true; });
      if (!good || !ids[q.correctChoiceId]) return;
      byId[q.id] = q; (bySem[q.seminar] = bySem[q.seminar] || []).push(q);
    });
    var sems = Object.keys(bySem).map(Number);
    if (sems.length < 5) { diag('в банке меньше пяти семинаров с проверенными вопросами — событие не запускается'); return null; }
    return { bankId: b.bankId || '', byId: byId, bySem: bySem, sems: sems };
  }
  function loadBank(cb) {
    var have = function () { return W.EDU_GRINCH_BANKS && W.EDU_GRINCH_BANKS[course]; };
    if (have()) return cb(have());
    var s = D.createElement('script'), done = false, t = setTimeout(fin, 10000);
    function fin() { if (done) return; done = true; clearTimeout(t); cb(have() || null); }
    s.src = C.base + 'grinch-bank-' + course + '.js?v=20261222'; s.async = true; s.onload = fin; s.onerror = fin;
    D.head.appendChild(s);
  }
  function quizValid(q) {
    if (!BANK || !q || typeof q.id !== 'string' || !Array.isArray(q.qs) || q.qs.length !== 5) return false;
    var sems = {};
    for (var i = 0; i < 5; i++) {
      var item = BANK.byId[q.qs[i]]; if (!item || sems[item.seminar]) return false; sems[item.seminar] = 1;
      var ord = q.order && q.order[item.id], ids = item.choices.map(function (c) { return c.id; });
      if (!Array.isArray(ord) || ord.length !== ids.length || ids.some(function (x) { return ord.indexOf(x) < 0; })) return false;
      var wr = (q.wrong && q.wrong[item.id]) || [];
      if (!Array.isArray(wr) || wr.some(function (x) { return ids.indexOf(x) < 0 || x === item.correctChoiceId; })) return false;
    }
    if (!(q.cur >= 0 && q.cur <= 4 && q.cur === Math.floor(q.cur))) return false;
    return q.solved === q.cur + (q.ok ? 1 : 0);
  }

  /* ---------- выбор пяти вопросов из пяти разных семинаров ----------
     Приоритет: не показанные в этом сезоне базовые → не показанные продвинутые → показанные давнее всего. */
  function pick(seen) {
    var info = BANK.sems.map(function (n) {
      var qs = BANK.bySem[n];
      var tier = function (q) { return seen[q.id] ? 2 : (q.level === 'basic' ? 0 : 1); };
      var best = Math.min.apply(null, qs.map(tier)), c = qs.filter(function (q) { return tier(q) === best; }), age = 0;
      if (best === 2) { age = Math.min.apply(null, c.map(function (q) { return +seen[q.id] || 0; })); c = c.filter(function (q) { return (+seen[q.id] || 0) === age; }); }
      return { best: best, age: age, cands: c, r: rand() };
    });
    info.sort(function (a, b) { return a.best - b.best || a.age - b.age || a.r - b.r; });
    return shuffle(info.slice(0, 5).map(function (x) { return x.cands[Math.floor(rand() * x.cands.length)]; }));
  }
  function newQuiz(seen) {
    var qs = pick(seen), order = {};
    qs.forEach(function (q) { order[q.id] = shuffle(q.choices.map(function (c) { return c.id; })); });
    return { id: TAB + '-' + Date.now().toString(36), bank: BANK.bankId, qs: qs.map(function (q) { return q.id; }), order: order,
      cur: 0, ok: false, solved: 0, wrong: {}, owner: TAB, beat: Date.now(), started: Date.now() };
  }

  /* ---------- присутствие и безопасный момент ---------- */
  var lastAct = Date.now(), lastKey = 0, pointerDown = 0;
  var S = C.scope ? C.scope() : null;   // таймеры и обработчики модуля — только пока оформление включено (IA-04)
  function listen(t, n, f, o) { if (S) S.listen(t, n, f, o); else t.addEventListener(n, f, o); }
  function isField(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
    return el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|color|file|image)$/i.test(el.type || '');
  }
  ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart', 'scroll'].forEach(function (ev) {   // input — мобильные клавиатуры и IME часто без keydown
    listen(D, ev, function (e) {
      lastAct = Date.now();
      if (ev === 'pointerdown') pointerDown = Date.now();
      if ((ev === 'keydown' || ev === 'input') && isField(e.target)) lastKey = Date.now();
    }, { capture: true, passive: true });
  });
  ['pointerup', 'pointercancel', 'dragend', 'drop'].forEach(function (ev) { listen(D, ev, function () { pointerDown = 0; }, { capture: true, passive: true }); });
  listen(W, 'blur', function () { pointerDown = 0; });
  function present() { return !D.hidden && (DEMO || (D.hasFocus && D.hasFocus()) || Date.now() - lastAct < CFG.idle); }
  function safeMoment() {
    if (C.paused() || D.fullscreenElement || D.webkitFullscreenElement) return false;              // полноэкранная демонстрация
    if (pointerDown && Date.now() - pointerDown < 15000) return false;                              // перетаскивание, выделение
    if (isField(D.activeElement) && Date.now() - lastKey < CFG.typing) return false;                // набор текста
    if (C.events.current && C.events.current !== 'grinch') return false;                            // другое новогоднее событие
    return true;
  }

  /* ---------- состояние страницы ---------- */
  var dead = false, opening = false, ui = null, quiz = null, lastTick = Date.now(), tickId = 0, winning = false, outroEnd = null;
  function inst(id) { return 'grinch:' + course + ':' + id; }   // экземпляр события для координатора: конкретная викторина своего курса

  function tick() {
    var now = Date.now(), dt = Math.min(Math.max(now - lastTick, 0), 2000) / 1000;   // не больше 2 с за такт: сон и фон не засчитываются
    lastTick = now;
    if (dead) return;
    if (!C.on()) { if (ui && !winning) close('off'); return; }
    if (D.hidden && !ui) return;
    if (ui && !winning) health();   // R-03: живость диалога проверяется каждую секунду, а не только после действий
    if (!ui && !winning && D.querySelector('.gr-root')) { fault('остался слой без диалога'); return; }
    var act = present(), want = null, wantId = null, closeWhy = null;
    update(function (st) {
      if (ui) {   // викторина открыта здесь: подтвердить владение (и в скрытой вкладке — уступить, если её продолжили в другой)
        if (winning) return null;
        if (!st.quiz || st.quiz.id !== quiz.id) { closeWhy = 'handover'; return null; }
        if (st.quiz.owner !== TAB && now - st.quiz.beat < CFG.beat) { closeWhy = 'handover'; return null; }
        if (D.hidden) return null;
        st.quiz.owner = TAB; st.quiz.beat = now; return st;
      }
      if (st.quiz) {   // незавершённая викторина: показать здесь, если её никто не показывает
        if (opening || (st.quiz.owner !== TAB && now - st.quiz.beat < CFG.beat)) return null;
        want = 'resume'; wantId = st.quiz.id; return null;
      }
      if (!act) { dropTimer(); if (st.owner === TAB) { st.owner = null; st.beat = 0; return st; } return null; }
      var h = holdTimer();
      if (h === false) return null;                                                  // время считает другая вкладка (Web Lock)
      if (h === null && st.owner && st.owner !== TAB && now - st.beat < CFG.beat) return null;   // то же без Web Locks
      st.owner = TAB; st.beat = now; st.acc = Math.min(st.acc + dt, 1e7);
      if (st.acc >= dueSec(st) - 15) artLoad('base');   // кадры — за 15 с до похищения
      if (st.acc >= dueSec(st)) want = 'start';
      return st;
    }).then(function () {
      if (closeWhy) close(closeWhy);
      else if (want && !opening && !ui && !winning && safeMoment()) begin(want, wantId);
    }, function (e) { fault('хранилище', e); });
  }
  function tickSoon() { clearTimeout(tickId); tickId = setTimeout(tick, 30); }

  /* Захват координатора (RC3, IA-02/IA-03): общая блокировка на весь origin держится всю викторину и финальную сцену.
     Продолжение незавершённой викторины передаёт её экземпляр (inst) — так другая вкладка того же курса может подхватить ту же
     викторину, а викторина другого курса или любое другое событие не начнётся, пока эта не завершена. Группа тишины — свой курс. */
  function begin(mode, qid) {
    if (opening || ui || winning) return;
    opening = true;
    var fail = function () { opening = false; C.events.release('grinch', { quiet: false }); };   // ничего не показано — без паузы для других событий
    acq('grinch', { group: 'grinch:' + course, inst: qid ? inst(qid) : null, onLost: function () { close('handover'); } }).then(function (ok) {
      if (!ok) { opening = false; return; }
      if (!C.on() || D.hidden || dead) { fail(); return; }
      loadCss(function (ok2) {
        if (!ok2) { opening = false; fault('стили не загрузились'); return; }
        artSoon('base', 3000, function () { update(function (st) {
          if (!st.quiz) { if (mode !== 'start' || st.acc < dueSec(st)) return null; st.quiz = newQuiz(st.seen); }
          else if (qid && st.quiz.id !== qid) return null;                                       // викторину за это время заменили
          else if (st.quiz.owner !== TAB && Date.now() - st.quiz.beat < CFG.beat) return null;
          st.quiz.owner = TAB; st.quiz.beat = Date.now(); return st;
        }).then(function (st) {
          if (!st || !st.quiz || st.quiz.owner !== TAB || (qid && st.quiz.id !== qid) || !C.on() || D.hidden || C.events.current !== 'grinch') { fail(); return; }
          C.events.setInst('grinch', inst(st.quiz.id));
          quiz = JSON.parse(JSON.stringify(st.quiz));
          try { show(mode === 'start' && quiz.cur === 0 && quiz.solved === 0 && !Object.keys(quiz.wrong).length); }
          catch (e) { opening = false; fault('построение диалога', e); }
        }, function (e) { opening = false; fault('хранилище', e); }); });
      });
    }, function (e) { opening = false; fault('координатор', e); });
  }

  /* ---------- стили ---------- */
  function cssOk() { try { return getComputedStyle(D.documentElement).getPropertyValue('--gr-loaded').trim() === '1'; } catch (e) { return false; } }
  var cssLink = null;
  function loadCss(cb) {
    if (FAULT === 'css') return cb(false);
    if (cssOk()) return cb(true);
    if (!cssLink) { cssLink = D.createElement('link'); cssLink.rel = 'stylesheet'; cssLink.href = C.base + 'grinch.css?v=20261222'; D.head.appendChild(cssLink); }
    var t0 = Date.now();
    (function wait() { if (cssOk()) return cb(true); if (Date.now() - t0 > 6000) return cb(false); setTimeout(wait, 60); })();
  }

  /* ---------- безопасный вывод текста: только <i>, <b>, <sub>, <sup>, без innerHTML ---------- */
  function rich(el, text) {
    el.textContent = '';
    var re = /<(\/?)(i|b|sub|sup)>/g, stack = [el], last = 0, m;
    text = String(text);
    while ((m = re.exec(text))) {
      if (m.index > last) stack[stack.length - 1].appendChild(D.createTextNode(text.slice(last, m.index)));
      if (!m[1]) { var n = D.createElement(m[2]); stack[stack.length - 1].appendChild(n); stack.push(n); }
      else if (stack.length > 1 && stack[stack.length - 1].tagName.toLowerCase() === m[2]) stack.pop();
      last = re.lastIndex;
    }
    if (last < text.length) stack[stack.length - 1].appendChild(D.createTextNode(text.slice(last)));
  }
  function h(tag, cls, attrs, text) {
    var e = D.createElement(tag); if (cls) e.className = cls;
    if (attrs) Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    return e;
  }

  /* ---------- персонаж: Пургаш (v4.0) — тот же герой, что в «Пургаш и три снежка» ----------
     Объёмные кадры winter-thief/*.webp нарисованы заранее; скачиваются только перед самим похищением. Номер семинара на бирке модуль
     пишет сам: для каждого кадра записано положение бирки. Кадров нет (сеть, экономия трафика) — запасной плоский рисунок. */
  var ART_V = '?v=20261222';
  var A3 = { cell: [416, 384], cols: 8,
    clips: {'idle':['base',0,12],'crawl':['base',12,10],'gloat':['base',22,12],'flinch':['base',34,10],'annoy':['mood',0,10],'worry':['mood',10,10],'beat':['mood',20,10],'drop':['final',0,8],'run':['final',8,10],'bag':['final',18,6]},
    tag: {'idle':[[102.2,302.9,123,-7.5,9.4,119.2],[105.6,300.4,121.8,-11.8,13.5,120.3],[107.8,299.8,121.3,-16.3,17.8,119.8],[108.1,301.9,121.6,-19.4,21.3,117.9],[107.3,304.7,122.2,-20.6,22.8,116.2],[106.3,305.2,122.4,-19.7,22,116.3],[105.5,302.5,122,-17,18.9,118.2],[104.3,298.8,121.7,-12.9,14.6,120.2],[102.2,297.3,122.1,-8.5,10.3,120.6],[99.6,299.2,123.1,-5,7.1,119.4],[98.2,302.6,124,-3.5,5.7,118],[99.1,304.2,124,-4.4,6.6,117.9]],'crawl':[[162.8,292.5,111.3,-10.9,-2.7,123.2],[172.4,289.2,106.5,-31.8,17.3,121.2],[177.2,287.6,102.1,-45.7,30.1,116.9],[170.6,290.4,106.3,-35.1,20.7,119.8],[161,296.4,111.8,-14.7,0.9,122.2],[162.8,292.5,111.3,-10.9,-2.7,123.2],[174.1,284.9,107.3,-27.2,12.1,121.8],[180,281,104.2,-38.5,21.9,118.8],[173.4,283.4,107.7,-27.8,12.4,121.1],[162.6,291.6,111.8,-9.9,-4.2,122.2]],'gloat':[[102.2,302.9,123,-7.5,9.4,119.2],[105.4,305.7,122.4,-18.8,20.9,116.7],[106.4,303.9,123.3,-27,31,110.5],[95.5,292.1,124.6,6,-3.8,117.1],[101.3,292.3,119.9,4.3,-1.9,125.3],[108.8,308.1,120.8,-29.7,32.2,113.2],[106.4,303.9,123.3,-27,31,110.5],[95.5,292.1,124.6,6,-3.8,117.1],[101.3,292.3,119.9,4.3,-1.9,125.3],[108.8,308.1,120.8,-29.7,32.2,113.2],[106.1,303.9,123.4,-25.6,29.4,111.2],[99.6,298.9,123.8,-2.4,4.5,118.6]],'flinch':[[102.2,302.9,123,-7.5,9.4,119.2],[95.2,305.4,128.1,-7,9.9,111],[89.6,286.2,123.3,13.3,-11.2,117.9],[84.3,264.5,115.6,35.5,-30.6,121.1],[82.7,262.8,114.2,40.5,-35.1,119.7],[97.5,293.2,125.2,-6,8.3,116],[113.6,315.1,120,-44.8,55,97],[106.9,308.9,123.6,-24.4,28.1,111.5],[100.2,300,121.9,0,2.1,121.8],[102.5,302.2,123.6,-12.1,14.3,117.1]],'annoy':[[101.1,302.4,124,-8.3,10.5,117.4],[103.7,301.8,123.2,-12.1,14.2,117.8],[105.7,301.3,122.5,-15.9,18,117.8],[106.6,301.2,122.2,-18.3,20.3,117.4],[105.8,301.5,122.4,-18.2,20.4,117],[103.8,302.1,123.2,-15.8,18.1,116.7],[101.3,302.7,124,-12,14.4,116.4],[99.2,303.1,124.6,-8.2,10.6,116.3],[98.3,303.2,124.8,-5.9,8.2,116.4],[99,302.9,124.5,-5.9,8.2,116.8]],'worry':[[109.9,304.9,123.6,-18.4,21,114.8],[99.2,305.4,125.7,-5.3,7.7,114.9],[109.9,304.9,123.6,-18.4,21,114.8],[99.2,305.4,125.7,-5.3,7.7,114.9],[109.9,304.9,123.6,-18.4,21,114.8],[99.2,305.4,125.7,-5.3,7.7,114.9],[109.9,304.9,123.6,-18.4,21,114.8],[99.2,305.4,125.7,-5.3,7.7,114.9],[109.9,304.9,123.6,-18.4,21,114.8],[99.2,305.4,125.7,-5.3,7.7,114.9]],'beat':[[100.6,314.1,126.4,-8.9,11.7,113],[103.1,314.9,125.4,-11.8,14.6,113.8],[105,315.4,124.7,-14.7,17.5,114],[105.6,315.3,124.4,-16.4,19.3,113.8],[104.7,314.8,124.8,-16.3,19.3,113.2],[102.7,313.9,125.8,-14.4,17.5,112.5],[100.2,313.1,126.8,-11.5,14.6,111.8],[98.2,312.6,127.5,-8.7,11.7,111.4],[97.5,312.7,127.6,-7,9.8,111.5],[98.5,313.2,127.2,-7.1,9.8,112.1]],'bag':[[100.6,314.1,126.4,-8.9,11.7,113],[94.9,302.1,123,12.3,-10.1,119.1],[112.8,299.2,117,-36,37.7,113.4],[104.9,299,121.5,-13.3,15.3,117.8],[96.5,297.6,121.6,9.7,-7.5,117.8],[104.6,298.2,121.5,-7.3,9.2,117.8]]} };
  var ART = { im: {}, wait: {} };
  function artWanted() { var nc = W.navigator && navigator.connection; return FAULT !== 'art' && !(nc && nc.saveData); }
  function artLoad(n) {   // Promise<bool>: лента кадров готова
    if (!artWanted()) return Promise.resolve(false);
    if (!ART.wait[n]) ART.wait[n] = new Promise(function (ok) {
      var i = new Image(), fin = function (v) { if (v) ART.im[n] = i; else delete ART.wait[n]; ok(v); };
      i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(function () { fin(true); }, function () { fin(true); }); };
      i.onerror = function () { fin(false); };
      i.src = C.base + 'winter-thief/' + n + '.webp' + ART_V;
    });
    return ART.wait[n];
  }
  function artSoon(n, ms, cb) {   // дождаться кадров, но не дольше ms: событие от картинок не зависит
    var done = false, fin = function () { if (done) return; done = true; cb(); };
    if (ART.im[n] || !artWanted()) return fin();
    setTimeout(fin, ms); artLoad(n).then(fin, fin);
  }
  function artFree() { ART.im = {}; ART.wait = {}; }   // после события память возвращается странице
  var LOOP = { smug: 'idle', annoyed: 'annoy', worried: 'worry', beaten: 'beat' };
  var FPS = { idle: 7, crawl: 18, gloat: 13, flinch: 15, annoy: 7, worry: 11, beat: 5, drop: 14, run: 20, bag: 14 };

  function hero3d(first) {   // проигрыватель: clip — что идёт сейчас, then — что после однократного движения
    var box = h('div', 'gr-svg gr-3d', { 'data-mood': 'smug', 'data-tag': T.tag1 + ' ' + T.tag2 }), cv = h('canvas');
    cv.width = A3.cell[0]; cv.height = A3.cell[1]; box.appendChild(cv); box.appendChild(h('i', 'gr-sack-body'));
    var g = cv.getContext('2d'); if (!g) throw new Error('canvas недоступен');
    var P = { clip: first, t0: 0, once: false, then: null, drawn: '', prev: null, id: 0 };
    function have(c) { return !!ART.im[A3.clips[c][0]]; }
    function one(c, f) {
      var K = A3.clips[c], im = ART.im[K[0]], n = K[1] + f, w = A3.cell[0], hh = A3.cell[1];
      if (!im) return;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(im, (n % A3.cols) * w, Math.floor(n / A3.cols) * hh, w, hh, 0, 0, w, hh);
      var m = A3.tag[c] && A3.tag[c][f]; if (!m) return;
      g.setTransform(m[2] / 100, m[3] / 100, m[4] / 100, m[5] / 100, m[0], m[1]);
      g.fillStyle = '#7a1010'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 18px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; g.fillText(T.tag1, 0, -9, 100);
      g.font = '900 27px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif'; g.fillText(T.tag2, 0, 12, 100);
    }
    function paint(c, f, k) {   // k < 1 — короткий наплыв из прежнего движения
      var id = c + f + (k < 1 ? k.toFixed(2) : ''); if (id === P.drawn) return; P.drawn = id;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      if (k < 1 && P.prev) { one(P.prev[0], P.prev[1]); g.globalAlpha = k; }
      one(c, f); g.globalAlpha = 1;
    }
    function set(c, once, then) {
      if (!have(c)) return false;
      if (P.last) P.prev = P.last;
      P.clip = c; P.once = !!once; P.then = then || null; P.t0 = 0; return true;
    }
    function frame(t) {
      P.id = 0;
      if (!cv.isConnected) return;   // сцену убрали — кадры больше не рисуются
      if (C.reducedMotion()) { var c0 = LOOP[box.getAttribute('data-mood')] || 'idle'; if (!have(c0)) c0 = 'idle'; if (have(c0)) paint(c0, 0, 1); P.id = setTimeout(function () { frame(0); }, 250); return; }
      if (!P.t0) P.t0 = t;
      var n = A3.clips[P.clip][2], f = Math.floor((t - P.t0) / 1000 * FPS[P.clip]);
      if (P.once && f >= n) {
        P.last = [P.clip, n - 1];
        var nx = P.then || LOOP[box.getAttribute('data-mood')]; P.then = null;
        if (nx === 'stay' || !set(nx, false)) { f = n - 1; P.then = nx === 'stay' ? nx : null; } else { P.t0 = t; n = A3.clips[P.clip][2]; f = 0; }
      }
      f = P.once ? Math.min(f, n - 1) : f % n;
      var k = P.prev ? Math.min(1, (t - P.t0) / 110) : 1; if (k >= 1) P.prev = null;
      paint(P.clip, f, k); P.last = [P.clip, f];
      P.id = W.requestAnimationFrame(frame);
    }
    box.__p = {
      play: function (c, once, then) { return set(c, once, then); },
      mood: function (m) { box.setAttribute('data-mood', m); if (!P.once && P.clip !== 'crawl') set(LOOP[m] || 'idle', false); },
      arrive: function () { if (P.clip === 'crawl') set('gloat', true); },
      go: function () { if (!P.id) frame(W.performance ? performance.now() : Date.now()); }
    };
    if (have(first)) one(first, 0);
    return box;
  }
  function hero() {
    if (ART.im.base) { try { return hero3d('idle'); } catch (e) { diag('объёмные кадры не показаны — запасной рисунок', e); } }
    var d = h('div'); d.innerHTML = grinchSvg(); return d.firstChild;   // статическая разметка модуля, без данных банка
  }
  function setMood(m) { if (ui.svg.__p) ui.svg.__p.mood(m); else ui.svg.setAttribute('data-mood', m); }

  function grinchSvg() {   // запасной плоский рисунок того же Пургаша: экономия трафика, старый браузер, кадры не загрузились
    return '<svg class="gr-svg" viewBox="0 0 232 252" aria-hidden="true" focusable="false" data-mood="smug" data-tag="' + T.tag1 + ' ' + T.tag2 + '">' +
      '<g class="gr-sackg">' +
        '<path class="gr-sack-body" d="M64 112C30 118 6 160 12 198C18 234 60 248 98 242C134 236 148 206 140 170C132 136 106 114 84 110Z"/>' +
        '<path class="gr-sack-shade" d="M22 204C32 230 66 242 100 236C78 238 42 228 22 204Z"/>' +
        '<path class="gr-sack-neck" d="M64 114C66 98 86 96 90 112Z"/><path class="gr-sack-neck" d="M70 100C62 88 70 82 76 92C80 82 92 86 84 100Z"/>' +
        '<path class="gr-rope" d="M60 114Q76 124 92 112"/>' +
        '<g class="gr-tag" transform="rotate(-7 76 176)"><line class="gr-string" x1="80" y1="118" x2="76" y2="152"/>' +
          '<rect class="gr-tag-card" x="20" y="146" width="112" height="60" rx="9"/><circle class="gr-tag-hole" cx="76" cy="154" r="3"/>' +
          '<text class="gr-tag-t1" x="76" y="176" text-anchor="middle">' + T.tag1 + '</text><text class="gr-tag-t2" x="76" y="199" text-anchor="middle">' + T.tag2 + '</text></g>' +
      '</g>' +
      '<g class="gr-body">' +
        '<ellipse class="gr-foot" cx="164" cy="240" rx="15" ry="8"/><ellipse class="gr-foot" cx="200" cy="240" rx="15" ry="8"/>' +
        '<path class="gr-fur" d="M150 128L142 150L147 152L138 176L145 178L139 202L147 203L145 224L154 219L159 235L168 226L175 236L182 227L190 236L196 226L206 234L209 219L218 223L217 202L225 200L219 177L226 174L216 150L220 146L210 126Z"/>' +
        '<path class="gr-belly" d="M181 150C164 152 160 178 164 200L171 196L176 208L182 199L189 208L193 196L200 200C203 178 198 152 181 150Z"/>' +
        '<path class="gr-limb-o" d="M208 146C220 160 222 176 214 188"/><path class="gr-limb" d="M208 146C220 160 222 176 214 188"/><circle class="gr-mitt" cx="212" cy="194" r="10"/>' +
        '<path class="gr-horn" d="M160 44L152 26M155 33L144 30M153 27L156 17M202 44L210 26M207 33L218 30M209 27L206 17"/>' +
        '<circle class="gr-berry" cx="156" cy="14" r="4"/><circle class="gr-berry" cx="219" cy="29" r="4"/>' +
        '<path class="gr-fur" d="M181 34L174 42L166 38L161 48L150 48L149 60L137 64L140 76L126 84L136 92L128 104L141 108L142 120L154 119L160 130L171 126L181 134L191 126L202 130L208 119L220 120L221 108L230 104L226 92L232 84L222 76L225 64L213 60L212 48L201 48L196 38L188 42Z"/>' +
        '<ellipse class="gr-face" cx="181" cy="92" rx="27" ry="26"/>' +
        '<circle class="gr-eye" cx="171" cy="82" r="8.5"/><circle class="gr-eye" cx="191" cy="82" r="8.5"/>' +
        '<circle class="gr-iris" cx="172" cy="83" r="5"/><circle class="gr-iris" cx="190" cy="83" r="5"/><circle class="gr-pupil" cx="172" cy="83" r="2.5"/><circle class="gr-pupil" cx="190" cy="83" r="2.5"/>' +
        '<ellipse class="gr-nose" cx="181" cy="94" rx="5.5" ry="4.5"/>' +
        '<g class="gr-m gr-m-smug"><path class="gr-brow" d="M158 66L179 76M204 66L183 76"/><path class="gr-maw" d="M163 101C172 105 190 105 199 101C196 117 167 117 163 101Z"/><path class="gr-tooth" d="M173 103h7v7h-6zM185 103h6l-1 5h-5z"/></g>' +
        '<g class="gr-m gr-m-annoyed"><path class="gr-lid" d="M162 82A8.5 8.5 0 0 1 180 82ZM182 82A8.5 8.5 0 0 1 200 82Z"/><path class="gr-brow" d="M158 67L179 77M204 67L183 77"/><path class="gr-mouth" d="M166 110Q181 103 196 110"/><path class="gr-tooth" d="M174 106h6v-6h-5z"/></g>' +
        '<g class="gr-m gr-m-worried"><path class="gr-brow" d="M159 74L177 66M203 74L185 66"/><ellipse class="gr-maw" cx="181" cy="108" rx="8" ry="6"/><path class="gr-tooth" d="M177 102h7v5h-6z"/></g>' +
        '<g class="gr-m gr-m-beaten"><path class="gr-lid" d="M162 84A8.5 8.5 0 0 1 180 84ZM182 84A8.5 8.5 0 0 1 200 84Z"/><path class="gr-brow" d="M159 75L177 68M203 75L185 68"/><path class="gr-mouth" d="M168 113Q181 102 194 113"/></g>' +
        '<path class="gr-scarf" d="M148 124Q181 142 214 122L215 135Q181 156 147 137ZM198 138L212 134L217 166L203 169Z"/>' +
        '<path class="gr-scarf-s" d="M158 129L157 142L166 146L167 133ZM182 135L182 149L191 148L191 135ZM202 147L215 144L216 152L203 155Z"/>' +
      '</g>' +
      '<g class="gr-hold"><path class="gr-limb-o" d="M152 146C138 140 114 126 96 112"/><path class="gr-limb" d="M152 146C138 140 114 126 96 112"/><circle class="gr-mitt" cx="88" cy="108" r="11"/></g>' +
      '</svg>';
  }

  /* ---------- диалог ---------- */
  var saved = null;   // что вернуть странице: inert/aria-hidden детей body, фокус, прокрутка
  var HAS_INERT = 'inert' in HTMLElement.prototype;
  var mo = null;
  function stopKeys(e) { e.stopPropagation(); }   // клавиши и клики диалога не доходят до обработчиков страницы (1–4, b, …)

  function build() {
    var root = h('div', 'gr-root', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'gr-title', 'aria-describedby': 'gr-cond', 'data-course': course });
    root.hidden = true;
    var back = h('div', 'gr-backdrop', { 'aria-hidden': 'true' });
    var scroll = h('div', 'gr-scroll'), sin = h('div', 'gr-scroll-in'), panel = h('div', 'gr-panel');
    var stage = h('div', 'gr-stage'), actor = h('div', 'gr-actor', { 'aria-hidden': 'true' }), bubble = h('div', 'gr-bubble gr-quiet', { 'aria-hidden': 'true' });
    actor.appendChild(hero()); if (actor.firstChild.__p) actor.classList.add('gr-a3');
    stage.appendChild(actor); stage.appendChild(bubble);
    var title = h('h2', 'gr-title', { id: 'gr-title' }, T.title), cond = h('p', 'gr-cond', { id: 'gr-cond' }, T.cond);
    var prog = h('div', 'gr-prog'), segs = h('ol', 'gr-segs', { 'aria-hidden': 'true' }), progT = h('p', 'gr-prog-t');
    for (var i = 0; i < 5; i++) segs.appendChild(h('li', 'gr-seg'));
    prog.appendChild(segs); prog.appendChild(progT);
    var card = h('section', 'gr-card', { 'aria-labelledby': 'gr-q' });
    var meta = h('p', 'gr-meta'), q = h('h3', 'gr-q', { id: 'gr-q', tabindex: '-1' }), opts = h('div', 'gr-opts', { role: 'group', 'aria-labelledby': 'gr-q' });
    var fb = h('p', 'gr-fb'), expl = h('div', 'gr-expl'), explH = h('span', 'gr-expl-h', null, T.expl), explT = h('span', 'gr-expl-t');
    expl.appendChild(explH); expl.appendChild(explT); expl.hidden = true;
    var actions = h('div', 'gr-actions'), next = h('button', 'gr-btn', { type: 'button' }, T.next); next.hidden = true;
    actions.appendChild(next);
    [meta, q, opts, fb, expl, actions].forEach(function (x) { card.appendChild(x); });
    [stage, title, cond, prog, card].forEach(function (x) { panel.appendChild(x); });
    sin.appendChild(panel); scroll.appendChild(sin);
    var live = h('div', 'gr-sr', { 'aria-live': 'polite', role: 'status' });
    var guardA = h('span', 'gr-sr', { tabindex: '0' }), guardB = h('span', 'gr-sr', { tabindex: '0' });   // Tab по кругу внутри диалога
    root.appendChild(guardA); root.appendChild(back); root.appendChild(scroll); root.appendChild(live); root.appendChild(guardB);
    var focusables = function () {   // вопрос, варианты, кнопка перехода и общий выключатель оформления (одолжен диалогу, IA-01)
      var list = Array.prototype.slice.call(panel.querySelectorAll('button, [tabindex="-1"]')), tg = root.querySelector('.wt-btn-lent');
      if (tg) list.push(tg);
      return list.filter(function (e) { return !e.hidden && e.getClientRects().length && !(e.tagName === 'BUTTON' && e.disabled); });
    };
    guardA.addEventListener('focus', function () { var f = focusables(); if (f.length) f[f.length - 1].focus(); });
    guardB.addEventListener('focus', function () { var f = focusables(); if (f.length) f[0].focus(); });
    if (C.isDark()) root.classList.add('gr-dark');
    ['keydown', 'keyup', 'keypress', 'click', 'pointerdown', 'input', 'change'].forEach(function (ev) { root.addEventListener(ev, stopKeys); });
    next.addEventListener('click', function () { guard(onNext); });
    return { root: root, back: back, scroll: scroll, panel: panel, actor: actor, svg: actor.firstChild, bubble: bubble, segs: segs, progT: progT,
      meta: meta, q: q, opts: opts, fb: fb, expl: expl, explT: explT, next: next, live: live, guardB: guardB, btns: [] };
  }

  function guard(fn) { try { fn(); } catch (e) { fault('ошибка диалога', e); } }

  function show(intro) {
    var u = build();
    if (FAULT === 'render') throw new Error('проверка: сбой отрисовки');
    D.body.appendChild(u.root);
    ui = u;
    renderQ(false);
    // проверка работоспособности ДО блокировки фона: стили применились, вопрос и варианты на месте
    u.root.hidden = false;
    var okRender = u.panel.offsetHeight > 0 && u.q.textContent.trim() && u.btns.length >= 2 && getComputedStyle(u.root).position === 'fixed';
    if (!okRender) throw new Error('диалог не отрисовался');
    lockPage();
    opening = false;
    if (ui.svg.__p) { ui.svg.__p.go(); artLoad('mood').then(function () { artLoad('final'); }); }
    var rm = C.reducedMotion();
    if (intro && !rm && FAULT !== 'anim-skip') {
      placeSuck(); swirl();
      if (ui.svg.__p) { ui.svg.__p.play('crawl', false); u.root.style.setProperty('--gl', '-' + Math.ceil(u.actor.getBoundingClientRect().right + 20) + 'px'); }
      u.root.classList.add('gr-in'); if (ui.svg.__p) u.root.classList.add('gr-i3');
      say(LINES.steal, 'smug');
      var done = false;
      var finish = function () { if (done || !ui) return; done = true; ui.root.classList.remove('gr-in'); ui.bubble.classList.remove('gr-pop'); if (ui.svg.__p) ui.svg.__p.arrive(); var sw = ui.root.querySelector('.gr-swirl'); if (sw) sw.remove(); };
      if (FAULT !== 'anim') setTimeout(finish, ui.svg.__p ? 1900 : 1500);
      setTimeout(function () { if (!done && ui) { diag('вступление не завершилось вовремя — показано сразу'); finish(); } health(); }, CFG.introMax);   // предохранитель
    } else {
      say(intro ? LINES.steal : '', 'smug');
    }
    focusQ();
    announce(T.title + ' ' + T.cond + ' ' + progressText());
    setTimeout(health, 80);
  }

  function lockPage() {
    saved = { focus: D.activeElement, x: W.pageXOffset, y: W.pageYOffset, kids: [], back: null };
    // IA-01: общий выключатель зимнего оформления остаётся доступным во время диалога — та же кнопка переносится в слой диалога
    // (последней в порядке Tab), фон — inert. Отдельного «пропуска» викторины нет: выключение оформления закрывает диалог,
    // прогресс викторины сохраняется.
    try { saved.back = C.lendToggle ? C.lendToggle(ui.root, ui.guardB) : null; } catch (e) { saved.back = null; diag('выключатель не перенесён', e); }
    if (saved.back) ui.root.classList.add('gr-has-toggle');
    var mark = function (el) {
      if (el === ui.root || el.nodeType !== 1 || el.__grSaved) return;
      el.__grSaved = true;
      saved.kids.push([el, HAS_INERT ? el.inert : null, el.getAttribute('aria-hidden')]);
      if (HAS_INERT) el.inert = true; else el.setAttribute('aria-hidden', 'true');
    };
    Array.prototype.forEach.call(D.body.children, mark);
    if (W.MutationObserver) {
      mo = new MutationObserver(function (list) {
        if (!ui) return;
        if (!ui.root.isConnected && !winning) { fault('диалог удалён со страницы'); return; }
        var inner = false;
        list.forEach(function (r) {
          if (r.target === D.body) Array.prototype.forEach.call(r.addedNodes, function (n) { if (n.parentNode === D.body) mark(n); });
          else inner = true;
        });
        if (inner && !winning) healthSoon();   // R-03: изменения внутри диалога — проверить, что ответить всё ещё можно
      });
      mo.observe(D.body, { childList: true });
      mo.observe(ui.root, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class', 'disabled', 'aria-disabled', 'inert'] });
    }
    if (!HAS_INERT) D.addEventListener('focusin', trapFocus, true);
  }
  function trapFocus(e) { if (ui && !ui.root.contains(e.target)) { e.stopPropagation(); focusQ(); } }
  function unlockPage() {   // идемпотентно: вернуть всё, как было
    if (!saved) return;
    if (mo) { mo.disconnect(); mo = null; }
    var toggleFocus = false;
    try { toggleFocus = saved.back ? saved.back() : false; } catch (e) { /* нет */ }   // выключатель — на прежнее место в шапке
    D.removeEventListener('focusin', trapFocus, true);
    saved.kids.forEach(function (r) {
      var el = r[0]; delete el.__grSaved;
      if (HAS_INERT) el.inert = r[1];
      if (r[2] === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', r[2]);
    });
    var s = saved; saved = null;
    try { if (W.pageXOffset !== s.x || W.pageYOffset !== s.y) W.scrollTo(s.x, s.y); } catch (e) { /* нет */ }
    // фокус: если посетитель выключил оформление выключателем — фокус остаётся на нём (уже в шапке); иначе — где был до диалога
    var tg = toggleFocus && D.querySelector('.wt-btn');
    try { if (tg && tg.isConnected) tg.focus({ preventScroll: true }); else if (s.focus && s.focus.focus && s.focus !== D.body && s.focus.isConnected) s.focus.focus({ preventScroll: true }); } catch (e) { /* нет */ }
  }

  function placeSuck() {
    if (!ui) return;
    var sack = ui.svg.querySelector('.gr-sack-body'), r = sack && sack.getBoundingClientRect();
    if (!r || !r.width) return;
    ui.sx = r.left + r.width * 0.55; ui.sy = r.top + r.height * 0.25;
    ui.root.style.setProperty('--gx', ui.sx.toFixed(0) + 'px'); ui.root.style.setProperty('--gy', ui.sy.toFixed(0) + 'px');
  }
  function swirl() {   // «страница уходит в мешок»: полосы сходятся к горловине
    if (!ui || ui.sx == null) return;
    var vw = W.innerWidth, vh = W.innerHeight, n = C.phone() ? 6 : 10, ns = 'http://www.w3.org/2000/svg';
    var svg = D.createElementNS(ns, 'svg'); svg.setAttribute('class', 'gr-swirl'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2 + rand() * 0.4, R = Math.max(vw, vh) * 0.75;
      var x0 = ui.sx + Math.cos(a) * R, y0 = ui.sy + Math.sin(a) * R, cx = ui.sx + Math.cos(a + 1.1) * R * 0.45, cy = ui.sy + Math.sin(a + 1.1) * R * 0.45;
      var p = D.createElementNS(ns, 'path');
      p.setAttribute('d', 'M' + x0.toFixed(0) + ' ' + y0.toFixed(0) + 'Q' + cx.toFixed(0) + ' ' + cy.toFixed(0) + ' ' + ui.sx.toFixed(0) + ' ' + ui.sy.toFixed(0));
      var len = R * 1.3; p.style.strokeDasharray = len.toFixed(0) + ' ' + len.toFixed(0); p.style.setProperty('--len', len.toFixed(0));
      p.style.animationDelay = (i * 0.03).toFixed(2) + 's';
      svg.appendChild(p);
    }
    ui.root.insertBefore(svg, ui.scroll);
  }

  function current() { return BANK.byId[quiz.qs[quiz.cur]]; }
  function progressText() { return 'Решено: ' + quiz.solved + ' из 5'; }
  function renderProgress() {
    Array.prototype.forEach.call(ui.segs.children, function (s, i) { s.classList.toggle('gr-done', i < quiz.solved); });
    ui.progT.textContent = progressText();
  }
  function renderQ(focus) {
    var q = current(), wr = quiz.wrong[q.id] || [];
    ui.meta.textContent = 'Вопрос ' + (quiz.cur + 1) + ' из 5 · Семинар № ' + q.seminar;
    rich(ui.q, q.prompt);
    ui.opts.textContent = ''; ui.btns = [];
    quiz.order[q.id].forEach(function (cid, i) {
      var c = q.choices.filter(function (x) { return x.id === cid; })[0];
      var b = h('button', 'gr-opt', { type: 'button', 'data-cid': cid });
      var let_ = h('span', 'gr-let', { 'aria-hidden': 'true' }, T.letters[i] || String(i + 1));
      var ot = h('span', 'gr-ot'); rich(ot, c.text);
      var mark = h('span', 'gr-mark');
      ot.appendChild(mark); b.appendChild(let_); b.appendChild(ot);
      b.addEventListener('click', function () { guard(function () { choose(cid); }); });
      ui.opts.appendChild(b); ui.btns.push(b);
      if (wr.indexOf(cid) >= 0) setWrong(b);
      if (quiz.ok) { if (cid === q.correctChoiceId) setRight(b); else if (wr.indexOf(cid) < 0) setOff(b); }
    });
    ui.fb.textContent = '';
    ui.expl.hidden = !quiz.ok; if (quiz.ok) rich(ui.explT, q.explanation);
    setNext();
    renderProgress();
    update(function (st) { st.seen[q.id] = Date.now(); return st; }).catch(function () { /* разнообразие не критично */ });
    if (focus) focusQ();
  }
  function setWrong(b) { b.classList.add('gr-no'); b.setAttribute('aria-disabled', 'true'); b.querySelector('.gr-mark').textContent = '✗ ' + T.wrong; }
  function setRight(b) { b.classList.add('gr-ok'); b.setAttribute('aria-disabled', 'true'); b.querySelector('.gr-mark').textContent = '✓ ' + T.right; }
  function setOff(b) { b.classList.add('gr-off'); b.setAttribute('aria-disabled', 'true'); }
  function setNext() {
    var last = quiz.solved >= 5;
    ui.next.hidden = !quiz.ok; ui.next.disabled = false;
    ui.next.textContent = last ? T.back : T.next;
    ui.next.classList.toggle('gr-back', last);
  }
  function focusQ() { if (ui) try { ui.q.focus({ preventScroll: false }); } catch (e) { /* нет */ } }
  function announce(msg) { if (!ui) return; var l = ui.live; l.textContent = ''; setTimeout(function () { if (l.isConnected) l.textContent = msg; }, 60); }
  function say(line, mood) {
    if (!ui) return;
    ui.bubble.textContent = line || '';
    ui.bubble.classList.toggle('gr-quiet', !line);
    ui.bubble.classList.remove('gr-pop'); void ui.bubble.offsetWidth; if (line) ui.bubble.classList.add('gr-pop');
    if (mood) setMood(mood);
  }
  function react(cls) {
    if (!ui || C.reducedMotion()) return;
    var a = ui.actor; a.classList.remove('gr-flinch', 'gr-gloat'); void a.offsetWidth; a.classList.add(cls);
    if (ui.svg.__p) ui.svg.__p.play(cls === 'gr-flinch' ? 'flinch' : 'gloat', true);
    if (cls === 'gr-flinch') for (var i = 0; i < 6; i++) {   // снег с мешка
      var f = h('i', 'gr-flake'); f.style.left = (14 + rand() * 40).toFixed(0) + '%'; f.style.top = (48 + rand() * 20).toFixed(0) + '%';
      f.style.setProperty('--dx', ((rand() - 0.5) * 30).toFixed(0) + 'px'); f.style.animationDelay = (rand() * 0.25).toFixed(2) + 's';
      a.appendChild(f); setTimeout(function (x) { return function () { x.remove(); }; }(f), 1500);
    }
  }

  function choose(cid) {
    if (!ui || quiz.ok || winning) return;
    var q = current(), wr = quiz.wrong[q.id] = quiz.wrong[q.id] || [];
    if (wr.indexOf(cid) >= 0) return;   // уже отклонённый вариант
    var b = ui.btns.filter(function (x) { return x.getAttribute('data-cid') === cid; })[0];
    if (cid === q.correctChoiceId) {
      quiz.ok = true; quiz.solved = quiz.cur + 1;
      setRight(b); ui.btns.forEach(function (x) { if (x !== b && !x.classList.contains('gr-no')) setOff(x); });
      ui.fb.textContent = '';
      rich(ui.explT, q.explanation); ui.expl.hidden = false;
      setNext(); renderProgress();
      var line = quiz.solved >= 5 ? LINES.win : quiz.solved === 4 ? LINES.right4 : LINES.right;
      say(line, quiz.solved >= 5 ? 'beaten' : quiz.solved === 4 ? 'worried' : 'annoyed');
      react('gr-flinch');
      announce(T.right + ' ' + progressText() + '. ' + T.expl + ': ' + ui.explT.textContent + ' Пургаш: «' + line + '» ' +
        (quiz.solved >= 5 ? 'Кнопка «' + T.back + '».' : 'Кнопка «' + T.next + '».'));
    } else {
      wr.push(cid); setWrong(b);
      if (!C.reducedMotion()) { b.classList.remove('gr-shake'); void b.offsetWidth; b.classList.add('gr-shake'); }
      var text = (q.choiceFeedback && q.choiceFeedback[cid]) || '';
      if (text) rich(ui.fb, text); else ui.fb.textContent = '';
      var wl = wr.length === 1 ? LINES.wrong1 : LINES.wrong2;
      say(wl, 'smug'); react('gr-gloat');
      announce(T.wrong + '. ' + (text ? ui.fb.textContent + ' ' : '') + 'Пургаш: «' + wl + '» Выберите другой вариант.');
    }
    persist();
    setTimeout(health, 30);
  }
  function onNext() {
    if (!ui || !quiz.ok || winning) return;
    if (quiz.solved >= 5) return win();
    ui.next.disabled = true;
    quiz.cur += 1; quiz.ok = false;
    persist();
    say('', null); setMood('smug');
    renderQ(true);
    announce('Вопрос ' + (quiz.cur + 1) + ' из 5. ' + progressText() + '.');
    setTimeout(health, 30);
  }
  function persist() {
    var snap = JSON.parse(JSON.stringify(quiz));
    update(function (st) {
      if (!st.quiz || st.quiz.id !== snap.id) return null;   // викторину уже завершили или заменили в другой вкладке
      snap.owner = TAB; snap.beat = Date.now(); st.quiz = snap; return st;
    }).catch(function (e) { diag('не удалось сохранить ход викторины', e); });
  }
  var hsId = 0;
  function healthSoon() { clearTimeout(hsId); hsId = setTimeout(health, 50); }
  function health() {   // «навигация диалога работает»: есть доступный вариант или кнопка перехода
    if (!ui || winning) return;
    var can = quiz.ok ? (!ui.next.hidden && ui.next.offsetParent !== null) : ui.btns.some(function (b) { return b.getAttribute('aria-disabled') !== 'true' && b.offsetParent !== null; });
    if (!ui.root.isConnected || !can) fault('диалог перестал отвечать');
  }

  /* ---------- финал ---------- */
  function win() {
    if (winning) return;
    winning = true; ui.next.disabled = true;
    var id = quiz.id;
    update(function (st) { if (st.quiz && st.quiz.id === id) { st.quiz = null; st.acc = 0; st.due = 'next'; st.owner = TAB; st.beat = Date.now(); } return st; })
      .then(outro, function (e) { diag('не удалось сохранить возврат', e); outro(); });
  }
  function outro() {
    if (!ui) return;
    var u = ui, rm = C.reducedMotion();
    var r = u.actor.getBoundingClientRect();
    placeSuck();
    // сцена побега всегда на экране: диалог мог быть прокручен к кнопке «Вернуть семинар» (на телефоне — почти всегда)
    var vh = W.innerHeight, fy = r.top < 0 || r.bottom > vh ? Math.max(8, Math.min(vh - r.height - 16, vh * 0.52)) : r.top;
    if (fy !== r.top && u.sy != null) u.root.style.setProperty('--gy', (u.sy + fy - r.top).toFixed(0) + 'px');
    u.root.removeAttribute('role'); u.root.removeAttribute('aria-modal'); u.root.setAttribute('aria-hidden', 'true');
    u.root.classList.add('gr-out');
    unlockPage();                     // страница снова доступна сразу; дальше — только украшение поверх (pointer-events: none)
    // координатор остаётся занятым до конца финальной анимации (Frozen Seminar v1.0: события не пересекаются и в завершающих сценах)
    var finalLive = h('div', 'gr-sr', { role: 'status', 'aria-live': 'polite' }); D.body.appendChild(finalLive);
    setTimeout(function () { finalLive.textContent = T.saved + ' Пургаш: «' + LINES.win + '»'; }, 80);
    if (!rm && r.width) {
      var d3 = !!u.svg.__p, mk = function (cls, clip, then) {
        var d = h('div', 'gr-fx ' + cls), a = null;
        if (d3) { a = hero3d(clip); a.__p.play(clip, true, then); d.className += ' gr-fx3'; d.appendChild(a); } else d.innerHTML = grinchSvg();
        d.style.left = r.left + 'px'; d.style.top = fy + 'px'; d.style.width = r.width + 'px'; d.firstChild.setAttribute('data-mood', 'beaten'); u.root.appendChild(d); if (a) a.__p.go(); return d;
      };
      if (!d3 || ART.im.final) try { mk('gr-dropped gr-onlysack', 'bag', 'stay'); mk('gr-runner gr-nosack', 'drop', 'run'); } catch (e) { diag('сцена побега не показана', e); }   // украшение: финал и реплика от неё не зависят
      var wh = h('div', 'gr-whirl'); wh.style.left = (r.left + r.width * 0.33) + 'px'; wh.style.top = (fy + r.height * 0.75) + 'px';
      for (var i = 0; i < 16; i++) { var f = h('i'); f.style.setProperty('--a', (i * 22.5) + 'deg'); f.style.setProperty('--r', (50 + rand() * 70).toFixed(0) + 'px'); f.style.animationDelay = (0.45 + rand() * 0.3).toFixed(2) + 's'; wh.appendChild(f); }
      u.root.appendChild(wh);
    }
    var toast = h('div', 'gr-toast'), tt = h('div', 'gr-toast-t', null, T.saved), bb = h('div', 'gr-bubble', null, LINES.win);
    toast.appendChild(tt); toast.appendChild(bb); u.root.appendChild(toast);
    setTimeout(function () { toast.classList.add('gr-leave'); }, CFG.toast);
    var ended = false;
    var end = outroEnd = function () { if (ended) return; ended = true; outroEnd = null; removeVisual(u); finalLive.remove(); winning = false; C.events.release('grinch'); tickSoon(); };   // тишина — только отсюда: после финальной сцены
    setTimeout(end, Math.min(CFG.toast + 600, CFG.outroMax));   // реплика ~5,5 с, затем всё убрано; предохранитель — 7 с
    if (!C.on()) end();   // RC4: оформление выключили между «Вернуть семинар» и началом финала — сцена не показывается
    quiz = null;
  }
  function removeVisual(u) { if (u && u.root && u.root.parentNode) u.root.remove(); if (ui === u) ui = null; artFree(); }

  /* ---------- закрытие без победы ---------- */
  function close(why) {   // off — оформление выключено / сезон закончился; handover — викторину показывает другая вкладка
    if (!ui) return;
    var u = ui; ui = null; quiz = null;
    unlockPage(); removeVisual(u); C.events.release('grinch', why === 'handover' ? { quiet: false } : undefined);   // перенос — то же событие продолжается
    diag('диалог закрыт: ' + why + ' (состояние викторины сохранено)');
    if (why === 'handover') tickSoon();   // если та вкладка уже скрыта — сразу показать здесь с её прогрессом
  }
  function fault(where, e) {   // fail-open: освободить страницу, ничего не засчитывать, не зацикливаться
    diag('сбой: ' + where + ' — семинар освобождён', e);
    var u = ui; ui = null; quiz = null; opening = false; winning = false; outroEnd = null;
    try { unlockPage(); } catch (x) { /* продолжать */ }
    try { removeVisual(u); } catch (x) { /* продолжать */ }
    try { var left = D.querySelectorAll('.gr-root'); Array.prototype.forEach.call(left, function (n) { n.remove(); }); } catch (x) { /* продолжать */ }
    C.events.release('grinch');
    dead = true;   // до следующей загрузки страницы
    if (BANK) {   // незавершённую викторину снять без засчёта: после перезагрузки — не раньше чем через час, без повторного сбоя
      try { update(function (st) { st.quiz = null; st.acc = 0; st.due = 'next'; st.owner = null; st.beat = 0; st.faults = (st.faults || 0) + 1; return st; }).catch(function () { /* нет */ }); } catch (x) { /* нет */ }
    }
  }

  /* ---------- демо-панель (только локально и только в демо-режиме) ---------- */

  function demoPanel() {}

  /* ---------- API для проверки (без обхода викторины на публичном сайте) ---------- */
  var api = {
    state: function () { var s = read(); return { course: course, key: key(), store: STORE_KIND, locks: LOCKS, demo: DEMO, local: LOCAL, dead: dead, open: !!ui, acc: s.acc, due: dueSec(s), phase: s.due, quiz: s.quiz, seenCount: Object.keys(s.seen).length, bank: BANK ? { id: BANK.bankId, questions: Object.keys(BANK.byId).length, seminars: BANK.sems.length } : null, diag: diagLog.slice() }; },
    current: function () { return ui && quiz ? { cur: quiz.cur, solved: quiz.solved, ok: quiz.ok, id: current().id, seminar: current().seminar, correct: LOCAL ? current().correctChoiceId : undefined } : null; }
  };
  WT.grinch = api;

  /* ---------- запуск ---------- */
  function onTheme() { if (ui) ui.root.classList.toggle('gr-dark', C.isDark()); }
  function start() {
    if (FAULT === 'empty') { W.EDU_GRINCH_BANKS = W.EDU_GRINCH_BANKS || {}; W.EDU_GRINCH_BANKS[course] = { schemaVersion: 1, courseId: course, questions: [] }; }
    if (FAULT === 'bank') { W.EDU_GRINCH_BANKS = W.EDU_GRINCH_BANKS || {}; W.EDU_GRINCH_BANKS[course] = { schemaVersion: 7 }; }
    loadBank(function (b) {
      try {
        BANK = checkBank(b);
        if (!BANK) { dead = true; diag('банк не прошёл проверку — событие не запускается'); return; }
        C.events.on('change', function () {
          if (!C.on()) { if (outroEnd) outroEnd(); else if (ui && !winning) close('off'); }   // RC4 (P2 повторного аудита): выключение во время финала снимает его сразу
          else tickSoon();
        });
        C.events.on('theme', onTheme);
        listen(D, 'visibilitychange', function () {
          if (D.hidden) { dropTimer(); update(function (st) { var ch = false; if (st.owner === TAB) { st.owner = null; st.beat = 0; ch = true; } if (st.quiz && st.quiz.owner === TAB) { st.quiz.beat = 0; ch = true; } return ch ? st : null; }).catch(function () {}); }
          else { lastTick = Date.now(); tickSoon(); }
        });
        listen(W, 'pagehide', function () {   // синхронно: асинхронная запись при уходе со страницы может не успеть
          dropTimer();
          if (outroEnd) outroEnd();                         // финал не переживает уход со страницы — событие завершено
          else if (ui) close('pagehide');                   // диалог снимается и отдаёт блокировку (bfcache); викторина сохранена
          try { var st = read(), ch = false; if (st.owner === TAB) { st.owner = null; st.beat = 0; ch = true; } if (st.quiz && st.quiz.owner === TAB) { st.quiz.beat = 0; ch = true; } if (ch) writeRaw(JSON.stringify(st)); } catch (e) { /* нет */ }
        });
        listen(W, 'pageshow', function (e) { if (e.persisted) { lastTick = Date.now(); tickSoon(); } });
        listen(W, 'storage', function (e) { if (e.key === key()) tickSoon(); });
        if (S) {
          S.every(tick, 1000);
          S.add(function () { lastTick = Date.now(); return function () { dropTimer(); clearTimeout(tickId); clearTimeout(hsId); }; });   // снятие: отдать «часы» курса
        } else setInterval(tick, 1000);
        lastTick = Date.now(); tickSoon();
        demoPanel();
      } catch (e) { fault('запуск', e); }
    });
  }
  start();
})();
