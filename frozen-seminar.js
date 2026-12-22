/* MAZUNIN / EDU — пасхалка «Замёрзший семинар» (Frozen Seminar) v2.0.
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только зимней оболочкой (winter-theme.js) на страницах seminar-N.html и seminar-N-route.html обоих курсов,
   если оформление включено (сезон 1.12–15.01, выбор посетителя), флаг WINTER_FEATURES.frozenSeminar = true и у устройства есть
   сенсорный ввод. Без сети, библиотек, звука, вибрации и телеметрии.

   Сценарий: по краям экрана растут морозные перья, лёд закрывает семинар; палец во время роста протаивает отпечаток, который снова
   затягивается. Затем студент стирает лёд: по краю следа ложится крошка, в следе остаётся вода, капли точат дорожки; если остановиться,
   край следа понемногу обрастает льдом. После ~68 % очищенной площади остаток раскалывается и осыпается — семинар снова обычный.
   Никаких надписей, кнопок пропуска и процентов на экране (решение автора после проверки на iPhone, v1.0.1).
   Слой — WebGL 2 поверх DOM; страница под ним не меняется (ни перезагрузки, ни пересоздания интерактивов, ни смены адреса).
   Нет WebGL 2 — событие не начинается.

   Где работает: ТОЛЬКО смартфоны и планшеты с сенсорным экраном (iPhone, Android-смартфоны, iPad — в том числе в режиме
   настольного сайта, Android-планшеты). Компьютеры, ноутбуки (и с сенсорным экраном), внешние сенсорные мониторы и всё, что
   определяется неоднозначно, — никогда. Решение — по совокупности признаков (classify), плюс реальное касание пальцем на странице.

   Частота: один розыгрыш (20 %) на сеанс посещения семинаров (сеанс — до 30 мин без активности; общий для вкладок и обоих курсов),
   задержка 45–120 с активного видимого пребывания, не больше ОДНОГО показа за весь сезон 1.12–15.01 в браузере (оба курса; в новом
   сезоне — снова можно). localStorage 'edu-frozen:v1' — только метка времени и год сезона; ни имён, ни жестов, ни сети. Без надёжного localStorage — автоматического запуска нет.

   Локально (file://, localhost, адреса локальной сети; на edu.mazunin.science параметры игнорируются):
     Опубликованная сборка: без демо-режима, режима проверки и параметров адреса. */
(function () {
  'use strict';
  var W = window, D = document;
  var WT = W.EDUWinter, C = WT && WT.ctx;
  function acq(n, o) { return C.events.acquire ? C.events.acquire(n, o) : Promise.resolve(false); }   // тема прежней версии (окно кэша) — событие не начинается
  if (!C || W.__eduFrozen) return;
  W.__eduFrozen = true;

  /* ---------- параметры (единый документированный конфиг; см. FROZEN.md) ---------- */
  var FROZEN_CONFIG = {
    enabled: true,            // главный выключатель модуля (вместе с WINTER_FEATURES.frozenSeminar)
    allowPhones: true,        // смартфоны
    allowTablets: true,       // планшеты (iPad, Android) — включены по решению автора
    probability: 0.20,        // вероятность на новый сеанс (решение владельца 22.12.2026); допустимо 0.05–0.30 (вне диапазона — прижимается к границе)
    sessionGapMin: 30,        // сеанс заканчивается после 30 мин без активности на семинарах
    oncePerSeason: true,      // главное ограничение: не больше одного фактического показа за весь сезон 1.12–15.01 в браузере, оба курса;
                              // в следующем сезоне счётчик обнуляется сам (сезон хранится вместе с меткой показа)
    cooldownHours: 24,        // дополнительно: не чаще раза в скользящие 24 ч (при oncePerSeason уже не срабатывает раньше сезонного)
    delayMinSec: 45, delayMaxSec: 120,   // активное видимое пребывание после начала выбранного сеанса
    gestureQuietSec: 3,       // после последнего жеста — не раньше чем через 3 с
    freezeDurationSec: 6,     // рост инея (к 5–6-й секунде большая часть экрана закрыта)
    clearThreshold: 0.68,     // доля очищенной поверхности, после которой остаток раскалывается
    meltDurationMs: 2200,     // тихое таяние (Escape, скрытая кнопка, никто не стирает)
    refreezeAfterMs: 1600,    // пауза в стирании, после которой край следа начинает обрастать (площадь очищенного не уменьшается)
    blurPx: 5,                // размытие страницы за льдом, CSS px (0 — выключить)
    inactivitySec: 40,        // без стирания 40 с видимого времени — лёд тает сам (и способ для тех, кому трудно тереть экран)
    maxEventSec: 150,         // предельная длительность события (видимое время)
    hiddenResumeSec: 60,      // если вкладка была скрыта дольше — лёд тает при возвращении
    brushShare: 0.2, brushMin: 66, brushMax: 112,   // диаметр «пальца», CSS px: 20 % короткой стороны экрана в пределах
    maxDpr: 2, maxCanvasPx: 1.35e6                   // предел плотности и площади холста (производительность)
  };
  var LINES = {
    // на экране текстов нет; эти строки слышны только скринридеру и видны лишь при фокусе с клавиатуры
    unfreeze: 'Разморозить экран', a11y: 'Экран покрыт инеем. Разморозить экран'
  };

  /* ---------- локальный режим проверки ---------- */

  var LOCAL = false, DEMO = false, TEST = false, SEED = null, FAULT = null, PAUSE_AT = null, AUTOSTART = false, P_OVR = null, DELAY_OVR = null;
  var CF = FROZEN_CONFIG;
  var PROB = P_OVR !== null ? P_OVR : Math.min(0.30, Math.max(0.05, +CF.probability || 0.20));

  var diagLog = [];
  function diag(what, e) {
    diagLog.push({ t: new Date().toISOString(), what: what, err: e ? String(e && e.message || e) : undefined });
    if (diagLog.length > 50) diagLog.shift();
    if (W.console && console.info) console.info('[EDU Frozen] ' + what, e || '');
  }

  /* ---------- случайность ---------- */
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function cryptoRand() { if (W.crypto && W.crypto.getRandomValues) { var u = new Uint32Array(1); W.crypto.getRandomValues(u); return u[0] / 4294967296; } return Math.random(); }
  var drawRand = SEED !== null ? mulberry(SEED * 7919 + 1) : cryptoRand;   // розыгрыш и задержка

  /* =====================================================================
     1. Устройство: только смартфон или планшет с сенсорным экраном. Ложный отказ лучше ложного запуска.
     ===================================================================== */
  function mq(q) { try { return !!(W.matchMedia && W.matchMedia(q).matches); } catch (e) { return false; } }
  function signals() {
    var n = W.navigator || {}, ud = n.userAgentData, s = W.screen || {};
    return {
      ua: String(n.userAgent || ''),
      uaMobile: ud && typeof ud.mobile === 'boolean' ? ud.mobile : null,
      uaPlatform: ud && ud.platform ? String(ud.platform) : null,
      maxTouchPoints: +n.maxTouchPoints || 0,
      touchEvents: 'ontouchstart' in W || typeof W.TouchEvent === 'function' || 'ontouchend' in D,
      coarse: mq('(pointer: coarse)'), hoverNone: mq('(hover: none)'),
      anyFine: mq('(any-pointer: fine)'), anyHover: mq('(any-hover: hover)'),
      screenW: +s.width || 0, screenH: +s.height || 0
    };
  }
  /* Чистая функция (тестируется таблицей сигналов). Возвращает { ok, kind: 'phone'|'tablet'|null, os, why }. */
  function classify(g) {
    var ua = g.ua || '', no = function (why, os) { return { ok: false, kind: null, os: os || null, why: why }; };
    if (/Windows NT|Win64|WOW64|Windows Phone|CrOS|Xbox|PlayStation|SMART-TV|SmartTV|Tizen|Web0S|CrKey/i.test(ua)) return no('настольная ОС, ТВ или Chromebook', 'desktop');
    if (g.uaPlatform && /^(Windows|macOS|Chrome ?OS|Chromium ?OS|Linux|Fuchsia)$/i.test(g.uaPlatform)) return no('платформа по Client Hints: ' + g.uaPlatform, 'desktop');
    var iphone = /iPhone|iPod/.test(ua), ipad = /iPad/.test(ua);
    var android = /Android/.test(ua) || (g.uaPlatform && /^Android$/i.test(g.uaPlatform));
    var mac = !iphone && !ipad && /Macintosh|Mac OS X/.test(ua);
    var os = null;
    if (iphone) os = 'iphone';
    else if (ipad) os = 'ipad';
    else if (android) os = 'android';
    else if (mac) {   // Safari на iPad в режиме настольного сайта представляется Mac; у настоящего Mac сенсорных точек нет
      if (g.maxTouchPoints >= 2 && g.touchEvents && g.coarse && g.hoverNone && !g.anyFine) os = 'ipad-desktop';
      else return no('Mac (компьютер или ноутбук)', 'mac');
    } else return no('ОС не определена', 'unknown');
    if (g.maxTouchPoints < 1 || !g.touchEvents) return no('нет сенсорного ввода', os);
    if (!g.coarse || !g.hoverNone) return no('основной указатель — мышь или трекпад', os);
    var sw = Math.min(g.screenW, g.screenH), lw = Math.max(g.screenW, g.screenH);
    if (!sw || !lw) return no('размер экрана неизвестен', os);
    var kind;
    if (os === 'iphone') { if (sw >= 600) return no('iPhone с экраном планшета — противоречие', os); kind = 'phone'; }
    else if (os === 'ipad' || os === 'ipad-desktop') { if (sw < 600 || sw > 1100 || lw > 1500) return no('размер экрана не похож на iPad', os); kind = 'tablet'; }
    else { if (lw > 1500 || sw > 1100) return no('экран больше планшетного', os); kind = sw < 600 ? 'phone' : 'tablet'; }
    if (kind === 'phone' && !CF.allowPhones) return no('смартфоны выключены в конфиге', os);
    if (kind === 'tablet' && !CF.allowTablets) return no('планшеты выключены в конфиге', os);
    return { ok: true, kind: kind, os: os, why: kind === 'phone' ? 'смартфон' : 'планшет' };
  }
  var device = classify(signals());

  /* ---------- страница: только семинары (практикум и «Объяснения») ---------- */
  var PAGE_OK = /^seminar-\d+(?:-route)?(?:\.html)?$/.test(C.pageName()) && !!D.querySelector('main, .wrap, body');
  var QUIZ_PAGE = C.quizPage ? C.quizPage() : /^seminar-12(?:-route)?(?:\.html)?$/.test(C.pageName());

  /* ---------- хранилище (только метки времени; рабочие, тестовые и демо-ключи раздельны) ---------- */
  var KEY = DEMO ? 'edu-frozen-demo:v1' : TEST ? 'edu-frozen-test:v1' : 'edu-frozen:v1';
  var STORE = null;
  (function () {
    if (FAULT === 'storage') return;
    try { var s = W.localStorage; s.setItem('__edu_fz', '1'); s.removeItem('__edu_fz'); STORE = s; } catch (e) { STORE = null; }
  })();
  var mem = {};
  function read() {
    var raw = null; try { raw = STORE ? STORE.getItem(KEY) : mem[KEY]; } catch (e) { raw = null; }
    var st = null; if (raw) { try { st = JSON.parse(raw); } catch (e) { st = null; } }
    if (!st || st.v !== 1 || typeof st.last !== 'number' || !isFinite(st.last)) st = { v: 1, last: 0, sess: null };
    if (st.last > Date.now() + 6e4) st.last = Date.now();   // часы переводили назад: не блокировать дольше суток
    if (st.last && typeof st.season !== 'number') { try { st.season = WT.seasonOf(new Date(st.last)) || 0; } catch (e) { st.season = 0; } }   // запись без сезона
    var s = st.sess;
    if (s && !(typeof s.seen === 'number' && typeof s.acc === 'number')) st.sess = null;
    return st;
  }
  function write(st) { var v = JSON.stringify(st); try { if (STORE) STORE.setItem(KEY, v); else mem[KEY] = v; } catch (e) { mem[KEY] = v; diag('запись в хранилище не удалась', e); } }
  var LOCKS = !!(STORE && W.navigator && navigator.locks && navigator.locks.request);
  var chain = Promise.resolve();
  function blocked(st, now) {   // '' — показ разрешён; иначе причина ограничения частоты
    if (CF.oncePerSeason && st.season && st.season === C.seasonId()) return 'season';
    if (st.last && now - st.last < CF.cooldownHours * 3600000) return 'cooldown';
    return '';
  }
  function update(fn) {   // чтение-изменение-запись; между вкладками — под Web Lock, где он есть (иначе — без атомарности)
    var run = function () { var st = read(), out = fn(st); if (out) write(out); return out || st; };
    var p = chain.then(function () { return LOCKS ? navigator.locks.request('edu-frozen', run) : run(); });
    chain = p.catch(function () { /* следующая операция всё равно выполнится */ });
    return p;
  }

  /* =====================================================================
     2. Присутствие, жесты и безопасный момент (по реальной разметке семинаров обоих курсов)
     ===================================================================== */
  var lastAct = Date.now(), lastNav = 0, pointerDown = false, touchSeen = false, lastPtrType = '';
  function isField(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
    return el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|color|file|image)$/i.test(el.type || '');
  }
  function visible(el) { return !!(el && el.getClientRects && el.getClientRects().length); }
  function inView(el) { if (!visible(el)) return false; var r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < W.innerHeight && r.right > 0 && r.left < W.innerWidth; }
  function grinchPending() {
    if (!C.features.grinch) return false;
    var sid = C.seasonId();
    for (var c of ['bio', 'mb']) {   // незавершённая викторина Гринча в любом курсе — его сюжет ещё идёт
      try { var g = JSON.parse(W.localStorage.getItem('edu-grinch:v1:' + c + ':' + sid) || 'null'); if (g && g.quiz) return true; } catch (e) { /* нет */ }
    }
    if (!QUIZ_PAGE) return false;   // на этой странице похититель семинаров не появляется
    var G = WT.grinch; if (!G) return true;   // модуль ещё не готов — подождать
    var s = G.state(); if (s.dead) return false;
    if (s.open || s.quiz) return true;
    return (s.due - s.acc) < ((WT.config && WT.config.eventQuietMin) || 15) * 60 + 3 * 60;   // не перед ожидаемым появлением Гринча (тишина + само событие)
  }
  function unsafe(self) {   // '' — момент безопасен; иначе причина (для диагностики); self — событие уже занято нами
    var now = Date.now();
    if (!C.on()) return 'оформление выключено';
    if (D.hidden) return 'вкладка скрыта';
    if (D.readyState !== 'complete') return 'страница загружается';
    if (C.paused() || D.fullscreenElement || D.webkitFullscreenElement) return 'полноэкранный режим';
    if (C.events.current && !(self && C.events.current === 'frozen')) return 'идёт событие: ' + C.events.current;
    if (C.events.lease && C.events.lease()) return 'событие в другой вкладке';
    if (!DEMO && C.events.quietLeft && C.events.quietLeft('frozen') > 0) return 'пауза после другого события';
    if (grinchPending()) return 'Гринч';
    if (pointerDown) return 'идёт жест';
    if (now - lastAct < CF.gestureQuietSec * 1000) return 'недавний жест';
    if (now - lastNav < 2500) return 'переход по странице';
    if (isField(D.activeElement)) return 'ввод текста';
    try { var sel = W.getSelection && W.getSelection(); if (sel && !sel.isCollapsed && String(sel).trim()) return 'выделение текста'; } catch (e) { /* нет */ }
    if (W.visualViewport && W.visualViewport.scale > 1.05) return 'страница увеличена жестом';
    if (D.querySelector('dialog[open]')) return 'открыт диалог';
    var am = D.querySelectorAll('[aria-modal="true"], [role="dialog"], [role="alertdialog"]');
    for (var i = 0; i < am.length; i++) if (visible(am[i])) return 'открыт диалог';
    var btns = D.querySelectorAll('button');   // идёт анимация модели («❚❚ Пауза» / «⏸ Пауза» на кнопке запуска)
    for (var j = 0; j < btns.length; j++) { var t = btns[j].textContent; if (t && /^\s*(❚❚|⏸)/.test(t) && visible(btns[j])) return 'идёт анимация модели'; }
    var media = D.querySelectorAll('video, audio');
    for (var k = 0; k < media.length; k++) if (!media[k].paused && !media[k].ended) return 'воспроизводится медиа';
    var poe = D.querySelectorAll('[id^="poe"]:not([hidden])');   // «Предскажите и проверьте»: вопрос на экране, ответ ещё не показан
    for (var m = 0; m < poe.length; m++) if (poe[m].querySelector('.opt') && !poe[m].querySelector('.opt.right') && inView(poe[m])) return 'незавершённый ответ';
    if (!DEMO) {
      if (lastPtrType !== 'touch') return 'последний ввод не пальцем';
      var dv = classify(signals()); if (!dv.ok) return 'устройство: ' + dv.why;
    }
    return '';
  }

  /* =====================================================================
     3. Стили события (загружаются только при подготовке к запуску)
     ===================================================================== */
  var cssLink = null, cssState = 'none';
  function cssOk() { return cssState === 'ok'; }
  function loadCss(cb) {
    if (FAULT === 'css') { cssState = 'fail'; return cb && cb(false); }
    if (cssState === 'ok') return cb && cb(true);
    if (!cssLink) {
      cssLink = D.createElement('link'); cssLink.rel = 'stylesheet'; cssLink.href = C.base + 'frozen-seminar.css?v=20261222';
      cssLink.onload = function () { cssState = 'ok'; }; cssLink.onerror = function () { cssState = 'fail'; };
      cssState = 'loading'; D.head.appendChild(cssLink);
    }
    var t0 = Date.now();
    (function wait() {
      var probe = getComputedStyle(D.documentElement).getPropertyValue('--fz-loaded').trim();
      if (probe === '1') cssState = 'ok';
      if (cssState === 'ok') return cb && cb(true);
      if (cssState === 'fail' || Date.now() - t0 > 6000) { cssState = 'fail'; return cb && cb(false); }
      setTimeout(wait, 60);
    })();
  }
  function dropCss() { if (cssLink) cssLink.remove(); cssLink = null; cssState = 'none'; }

  /* =====================================================================
     4. Лёд (v2.0, WebGL 2). Узор — перистые «папоротники», которые не пересекаются, и мелкая изморозь между ними; рельеф и время рождения
        каждой точки считаются один раз (bake). Живое состояние поверхности — отдельная карта (sim): R — стёрто, G — валик ледяной крошки,
        B — вода, A — тепло пальца (пока лёд растёт), затем — глубина следа. Финал — раскол: остаток льда падает осколками.
     ===================================================================== */
  function makeNoise(seed) {
    function h(ix, iy) { var n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + seed) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
    return function (x, y) {
      var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      var a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    };
  }
  function sstep(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function canvas(w, h) { var c = D.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function h(tag, cls, attrs, text) {
    var el = D.createElement(tag); if (cls) el.className = cls;
    if (attrs) for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (text != null) el.textContent = text; return el;
  }

  var ev = null;   // текущее событие (всё его состояние — здесь; cleanup обнуляет)
  var phase = 'idle', lastEnd = null;   // idle → scheduled → freezing → wiping → melting (раскол или таяние) → finished; aborted

  /* ---------- узор: где и когда растут кристаллы ---------- */
  function frostPlan(E) {
    var w = E.W, hh = E.H, half = Math.min(w, hh) / 2, R = mulberry(E.seed), N = makeNoise(E.seed | 0);
    var rnd = function (a, b) { return a + R() * (b - a); };
    var F = CF.freezeDurationSec, tablet = Math.min(w, hh) >= 600, sc = tablet ? 1.4 : 1, vF = half / (F * 0.62);
    var cd = [rnd(0, 0.75), rnd(0, 0.75), rnd(0, 0.75), rnd(0, 0.75)], o8 = R() * 1000, o9 = R() * 1000, nuclei = [], nn = tablet ? 3 : 2;
    for (var k = 0; k < nn; k++) nuclei.push({ x: w * rnd(0.24, 0.76), y: hh * (k + rnd(0.25, 0.75)) / nn, t: rnd(1.5, 2.7), v: vF * 0.7 });
    function T(x, y) {   // время прихода мороза в точку, с
      var u = x / w, q = y / hh, es = cd[0] * (1 - u) * (1 - q) + cd[1] * u * (1 - q) + cd[2] * (1 - u) * q + cd[3] * u * q;
      var t = es + Math.max(0, Math.min(x, y, w - x, hh - y)) / vF * (0.8 + 0.5 * N(x * 0.012 + o8, y * 0.012 + o9));
      for (var j = 0; j < nuclei.length; j++) { var n = nuclei[j]; t = Math.min(t, n.t + Math.hypot(x - n.x, y - n.y) / n.v); }
      return t;
    }
    var CS = 4, gw = Math.ceil(w / CS) + 2, gh = Math.ceil(hh / CS) + 2, occ = new Uint16Array(gw * gh), id = 0, S = [], MAX = 6 * (tablet ? 110000 : 80000);
    function cell(x, y) { return x < 0 || y < 0 || x >= w || y >= hh ? -1 : ((y / CS) | 0) * gw + ((x / CS) | 0); }
    function taken(x, y, me) { var c = cell(x, y); return c >= 0 && occ[c] !== 0 && occ[c] !== me; }
    function mark(x, y, me) { var c = cell(x, y); if (c >= 0 && !occ[c]) occ[c] = me; }
    function barb(x, y, a, L, wd, t0, v, me, turn, deep) {   // боковая игла: чуть загибается к вершине и несёт свои иголки
      var s = 0, st = 3.1 * sc, next = 3 * sc, px = x, py = y;
      while (s < L) {
        a += turn * st; var nx = px + Math.cos(a) * st, ny = py + Math.sin(a) * st; if (taken(nx, ny, me)) return;
        s += st; var f = s / L, tb = t0 + s / v; S.push(px, py, nx, ny, wd * (1 - 0.55 * f), tb); mark(nx, ny, me);
        if (deep && s >= next && f < 0.92) {
          var l = L * 0.3 * Math.pow(1 - f, 0.8) * rnd(0.7, 1.15);
          if (l > 1.8 * sc) for (var q = -1; q < 2; q += 2) { var b = a + q * 0.95, ex = nx + Math.cos(b) * l, ey = ny + Math.sin(b) * l; if (!taken(ex, ey, me)) S.push(nx, ny, ex, ey, wd * 0.62, tb + 0.05); }
          next += 3.3 * sc * rnd(0.8, 1.25);
        }
        px = nx; py = ny;
      }
    }
    function fern(x, y, a, L, wd, t0, v) {
      if (S.length > MAX) return;
      var me = ++id, s = 0, st = 3 * sc, px = x, py = y, curv = rnd(0.0008, 0.0075) * (R() < 0.5 ? -1 : 1) / sc, gap = rnd(3.3, 4.4) * sc, next = gap * 1.4, ang = rnd(0.8, 1.04), side = Math.min(L * rnd(0.22, 0.34), 44 * sc);
      while (s < L) {
        a += curv * st * (0.5 + 1.5 * s / L) + (R() - 0.5) * 0.035;
        var nx = px + Math.cos(a) * st, ny = py + Math.sin(a) * st; if (s > 5 && taken(nx, ny, me)) return;
        s += st; var f = s / L, tb = t0 + s / v; S.push(px, py, nx, ny, wd * (1 - 0.6 * f), tb); mark(nx, ny, me);
        if (s >= next && f < 0.97) {
          var l = side * Math.pow(1 - f, 0.62) * Math.min(1, 0.3 + f * 5);
          if (l > 2) for (var q = -1; q < 2; q += 2) barb(nx, ny, a + q * (ang + rnd(-0.06, 0.06)), l * rnd(0.78, 1.12), wd * (0.72 - 0.25 * f), tb + 0.05, v * 0.62, me, -q * 0.0065 / sc, l > 10 * sc);
          next += gap * rnd(0.86, 1.18);
        }
        px = nx; py = ny;
      }
    }
    var roots = [], per = 2 * (w + hh), p = rnd(0, 30);
    while (p < per) {
      var d = p, x, y, bx, by;
      if (d < w) { x = d; y = 0; bx = 0; by = 1; } else if ((d -= w) < hh) { x = w; y = d; bx = -1; by = 0; } else if ((d -= hh) < w) { x = w - d; y = hh; bx = 0; by = -1; } else { d -= w; x = 0; y = hh - d; bx = 1; by = 0; }
      var toC = Math.atan2(hh / 2 - y, w / 2 - x), nrm = Math.atan2(by, bx), df = Math.atan2(Math.sin(toC - nrm), Math.cos(toC - nrm));
      roots.push([x - bx * 6, y - by * 6, nrm + df * 0.45 + rnd(-0.55, 0.55), (0.22 + 0.95 * Math.pow(R(), 1.3)) * Math.min(half, 330), T(Math.max(0, Math.min(w, x)), Math.max(0, Math.min(hh, y)))]);
      p += rnd(24, 52) * sc;
    }
    nuclei.forEach(function (q) { var a0 = R() * 6.283, n = 5 + ((R() * 2) | 0); for (var r = 0; r < n; r++) roots.push([q.x, q.y, a0 + r * 6.283 / n + rnd(-0.16, 0.16), rnd(60, 125) * sc, q.t]); });
    roots.sort(function (a, b) { return b[3] - a[3]; });
    roots.forEach(function (r) { fern(r[0], r[1], r[2], r[3], rnd(1.5, 2.1) * sc, r[4], vF * rnd(0.95, 1.35)); });
    for (var z = 0; z < 420; z++) {   // свободные места — небольшие перья
      var fx = R() * w, fy = R() * hh, free = true;
      for (var i = -2; i < 3 && free; i++) for (var j = -2; j < 3; j++) if (taken(fx + i * 5 * sc, fy + j * 5 * sc, 0)) { free = false; break; }
      if (free) fern(fx, fy, R() * 6.283, rnd(22, 78) * sc, rnd(1.1, 1.6) * sc, T(fx, fy) + 0.1, vF * 0.9);
    }
    E.segN = S.length / 6; E.segs = new Float32Array(S);
    E.tw = 64; E.th = Math.max(32, Math.round(64 * hh / w)); E.tg = new Uint8Array(E.tw * E.th);   // время прихода мороза: грубая сетка для изморози и размытия
    for (var gy = 0; gy < E.th; gy++) for (var gx = 0; gx < E.tw; gx++) E.tg[gy * E.tw + gx] = Math.min(255, T((gx + 0.5) / E.tw * w, (gy + 0.5) / E.th * hh) / 8 * 255);
  }

  /* ---------- шейдеры. Координаты — CSS-пиксели, y вниз; карты в памяти хранятся без переворота, экран переворачивает uFl ---------- */
  var GL_HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
  var GL_NOISE = 'uniform vec2 uS;uniform float uSeed;' +
    'float H(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}' +
    'vec2 H2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}' +
    'float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}' +
    'float F(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*N(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}';
  var VS_FULL = GL_HEAD + 'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}';
  var VS_SEG = GL_HEAD + 'layout(location=0)in vec4 aS;layout(location=1)in vec2 aW;uniform vec2 uS;uniform float uSk;out vec2 vP;flat out vec4 vS;flat out vec2 vW;' +
    'void main(){vec2 d=aS.zw-aS.xy;d/=max(length(d),1e-4);vec2 n=vec2(-d.y,d.x);float r=aW.x*.5+uSk;vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;' +
    'vP=(c.y<0.?aS.xy-d*r:aS.zw+d*r)+n*c.x*r;vS=aS;vW=aW;gl_Position=vec4(vP/uS*2.-1.,0.,1.);}';
  var FS_SEG = GL_HEAD + 'uniform float uSk,uBirth;in vec2 vP;flat in vec4 vS;flat in vec2 vW;out vec4 o;' +
    'void main(){vec2 a=vP-vS.xy,b=vS.zw-vS.xy;float d=length(a-b*clamp(dot(a,b)/max(dot(b,b),1e-4),0.,1.)),w=vW.x*.5;' +
    'if(uBirth>.5){if(d>w+uSk*.8)discard;o=vec4((vW.y+d*.03)/8.);return;}' +
    'o=vec4((1.-smoothstep(max(w-.35,0.),w+.6,d))*clamp(.42+vW.x*.36,0.,1.),1.-smoothstep(0.,w+uSk,d),0.,1.);}';
  /* рельеф: крупная толщина, изморозь по трём осям кристалла, грани, перья; выход — уклоны, толщина, время рождения */
  var FS_BAKE = GL_HEAD + GL_NOISE + 'uniform sampler2D uF,uG,uT;uniform vec2 uR;layout(location=0)out vec4 oN;layout(location=1)out vec4 oB;' +
    'float nd(vec2 p){vec2 w=p+vec2(F(p/46.),F(p/46.+9.))*34.;vec2 a=mat2(.966,.259,-.259,.966)*w,b=mat2(.5,.866,-.866,.5)*a,c=mat2(.5,-.866,.866,.5)*a;' +
    'return max(N(a*vec2(.52,.075)+uSeed),max(N(b*vec2(.52,.075)+uSeed+17.),N(c*vec2(.52,.075)+uSeed+43.)));}' +
    'float pl(vec2 p){p/=21.;vec2 i=floor(p),f=fract(p);float d=9.;vec2 s=vec2(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),h=H2(i+g+uSeed),r=g+h-f;float q=dot(r,r);if(q<d){d=q;s=r-(H2(i+g+71.)-.5);}}return dot(s,vec2(.6,.8));}' +
    'float hg(vec2 p,out float n){vec4 f=texture(uF,p/uS);f.r*=.50+.62*smoothstep(.25,.62,F(p/70.+uSeed*3.));n=nd(p);float big=F(p/88.+uSeed),mid=F(p/17.+uSeed*2.);' +
    'return .05+.30*big+.13*mid+.16*(n-.35)*(1.-.55*f.g)+.05*pl(p)*(1.-f.g)+.42*f.r+.17*f.g;}' +
    'void main(){vec2 p=gl_FragCoord.xy/uR*uS;float n,q;float h=hg(p,n);const float e=.8;vec2 s=vec2(hg(p+vec2(e,0.),q)-hg(p-vec2(e,0.),q),hg(p+vec2(0.,e),q)-hg(p-vec2(0.,e),q))/(2.*e);' +
    'vec4 f=texture(uF,p/uS);float t=texture(uT,p/uS).r*8.+.35+1.05*smoothstep(.85,.3,n)+.35*F(p/40.+5.);' +
    'oN=vec4(clamp(s*1.15+.5,0.,1.),clamp(h,0.,1.),n);oB=vec4(min(texture(uG,p/uS).r,t/8.),f.r,f.g,H(floor(p*2.)+uSeed));}';
  /* поверхность: штрихи пальца, дорожки капель, тепло, высыхание, медленное нарастание у края следа */
  var FS_SIM = GL_HEAD + GL_NOISE + 'uniform sampler2D uM,uN;uniform vec2 uR;uniform vec4 uSeg[24];uniform vec4 uPar[24];uniform int uNs;uniform float uDt,uWarm,uRf;out vec4 o;' +
    'void main(){ivec2 ip=ivec2(gl_FragCoord.xy);vec2 p=gl_FragCoord.xy/uR*uS;vec4 m=texelFetch(uM,ip,0);float cr=texture(uN,p/uS).a;' +
    'if(uDt>0.){m.b=max(0.,m.b-uDt*.17);if(uWarm>.5)m.a=max(0.,m.a-uDt*(.26+.55*cr));' +
    'if(uRf>0.&&m.r>.004){float q=0.;for(int k=0;k<6;k++){float a=(float(k)+.25)*1.0472;q+=texture(uM,(p+vec2(cos(a),sin(a))*1.9)/uS).r;}q/=6.;' +
    'float nz=N(p/9.+uSeed),lim=smoothstep(.10+.34*nz,.02+.22*nz,m.a),i=1.-m.r;m.r=clamp(m.r-uRf*lim*(.5*max(m.r-q,0.)+uDt*(2.2+9.*cr*cr)*i*m.r),0.,1.);}}' +
    'float w1=N(p/31.+uSeed),w2=N(p/8.),w3=N(p/2.6);' +
    'for(int i=0;i<uNs;i++){vec2 a=uSeg[i].xy,b=uSeg[i].zw;vec4 k=uPar[i];vec2 pa=p-a,ba=b-a;float L=dot(ba,ba);float d=length(pa-ba*(L>0.?clamp(dot(pa,ba)/L,0.,1.):0.));' +
    'if(d>k.x*1.6)continue;' +
    'if(k.y<.5){float q=d/k.x+(w1-.5)*.17+(w2-.5)*.13+(w3-.5)*.05,nw=1.-smoothstep(.80,.93,q);' +
    'float ring=smoothstep(.76,.90,q)*(1.-smoothstep(.98,1.13+.16*w1,q)),fr=L>.01?dot(p-b,ba/sqrt(L))/k.x:0.;ring*=(.42+.5*w2+.35*w3)*(.8+.5*smoothstep(0.,.9,fr))*(1.-m.r);' +
    'm.g=max(m.g*(1.-nw),min(ring,1.));m.r=max(m.r,nw);m.b=max(m.b,nw*(.72+.28*w1));m.a=max(m.a,clamp(1.-q,0.,1.));}' +
    'else if(k.y<1.5){float q=d/k.x+(w3-.5)*.25,nw=1.-smoothstep(.55,1.45,q);m.r=max(m.r,nw);m.g*=1.-nw;m.b=max(m.b,nw);m.a=max(m.a,nw*.5);}' +
    'else{float c=cos(k.z),s=sin(k.z);vec2 u=mat2(c,-s,s,c)*(p-b);u.x*=1.32;float r=length(u)/k.x;' +                       // подушечка пальца: овал с папиллярными линиями
    'float ln=.5+.5*sin(length(u*vec2(1.,.86)+vec2(0.,k.x*.22)+vec2(sin(u.y*.13),cos(u.x*.17))*1.6)*1.2);' +
    'float v=(1.-smoothstep(.72,1.02,r+(w2-.5)*.12))*(L>9.?1.:.12+.88*smoothstep(.22,.62,ln));m.a=max(m.a,v*k.w);}}' +
    'o=clamp(m,0.,1.);}';
  /* вид: рельеф под косым светом, грани ловят блик, у льда есть толщина и тень на странице; в следе — вода и бисер капель */
  var GL_ICE = GL_NOISE + 'uniform sampler2D uN,uB,uM,uZ;uniform float uPx,uFl,uGt,uTm,uDark,uMelt,uWarm,uSnap,uQ,uWet,uThin;uniform vec2 uLt;' +
    'float cov(vec2 p,out float fresh){vec2 u=p/uS;vec4 b=texture(uB,u),n=texture(uN,u),m=texture(uM,u);float age=uGt-b.r*8.;fresh=age;' +
    'float g=smoothstep(0.,.42,age);g*=1.-smoothstep(.22,.62,uWarm*m.a+(.5-n.b)*.16*step(.01,m.a));' +
    'float e=m.r+(.52-n.b)*.5*m.r*(1.-m.r)*4.;g*=1.-smoothstep(.40,.60,e);' +
    'g*=1.-smoothstep(-.10,.05,uMelt*1.25-n.b-.12*b.g);return g;}' +
    'float thk(vec2 p){float f;float g=cov(p,f);vec2 u=p/uS;return g*(.25+texture(uN,u).b)+texture(uM,u).g*.55*(1.-uMelt);}' +
    'vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.);}';
  var FS_VIEW = GL_HEAD + GL_ICE + 'out vec4 o;' +
    'void main(){vec2 p=gl_FragCoord.xy/uPx;if(uFl>0.)p.y=uS.y-p.y;vec2 u=p/uS;vec4 n4=texture(uN,u),b4=texture(uB,u),m=texture(uM,u);' +
    'float fr,f2;float g=cov(p,fr);float gr=N(p/1.7)*.6+N(p/3.9+7.)*.6-.1;float sl=m.g*(1.-uMelt)*smoothstep(.10,.42,m.g+gr*.5-.2);' +
    'bool solid=fr>.6&&uMelt==0.&&m.r<.004&&m.g<.004&&m.a<.02;vec2 dg=vec2(0.),ds=vec2(0.);const float e=1.3;' +
    'if(!solid){dg=vec2(cov(p+vec2(e,0.),f2)-cov(p-vec2(e,0.),f2),cov(p+vec2(0.,e),f2)-cov(p-vec2(0.,e),f2))/(2.*e);' +
    'ds=vec2(texture(uM,(p+vec2(2.,0.))/uS).g-texture(uM,(p-vec2(2.,0.))/uS).g,texture(uM,(p+vec2(0.,2.))/uS).g-texture(uM,(p-vec2(0.,2.))/uS).g)/4.;}' +
    'vec2 gg=vec2(N((p+vec2(.9,0.))/2.3)-N((p-vec2(.9,0.))/2.3),N((p+vec2(0.,.9))/2.3)-N((p-vec2(0.,.9))/2.3));' +
    'vec2 s=(n4.rg-.5)/1.15*4.6*(1.-.75*sl)+dg*1.7+ds*5.5+gg*1.25*sl;' +
    'float t=n4.b*g;vec3 n=normalize(vec3(-s,1.)),L=normalize(vec3(-.52+uLt.x*.25,-.62+uLt.y*.25,.58));' +
    'float nl=dot(n,L),df=pow(clamp((nl+.30)/1.22,0.,1.),mix(1.45,1.,uDark));' +
    'float dp=smoothstep(.16,.72,t+.10*b4.g);' +
    'vec3 lo=mix(vec3(.33,.51,.72),vec3(.045,.085,.165),uDark),md=mix(vec3(.665,.795,.915),vec3(.185,.295,.465),uDark),hi=mix(vec3(.985,.995,1.),vec3(.74,.86,.985),uDark);' +
    'float lm=df*(.74+.34*dp)+.10*b4.g+.03;vec3 c=lm<.5?mix(lo,md,lm*2.):mix(md,hi,min(1.,lm*2.-1.));' +
    'c=mix(c,mix(vec3(.93,.965,1.),vec3(.56,.70,.88),uDark)*(.60+.52*df),sl*.85);' +                                         // крошка: рыхлая, белее
    'vec3 hv=normalize(L+vec3(0.,0.,1.));float sp=pow(max(dot(n,hv),0.),46.);c+=mix(vec3(.30),vec3(.34,.42,.52),uDark)*sp*(.35+.65*b4.g+.4*n4.a)*g;' +
    'c+=mix(vec3(.12,.15,.16),vec3(.20,.34,.50),uDark)*exp(-max(fr,0.)*2.6)*g;' +                                               // свежий фронт чуть светится
    'vec3 gl=vec3(0.);vec2 tg=uLt*1.5+s*.30+vec2(sin(uTm*.37),cos(uTm*.29))*.5;' +
    'for(int k=0;k<2;k++){float z=k==0?2.7:5.2;vec2 q=p/z,i=floor(q);vec2 r=H2(i+float(k)*131.),r2=H2(i.yx+57.+float(k)*89.);vec2 w=fract((r2*2.-1.-tg)*.5+.5)*2.-1.;' +
    'float al=exp(-dot(w,w)*(k==0?46.:90.)),dd=length(fract(q)-.5-(r-.5)*.5);gl+=mix(vec3(1.),hue(r.x+al*.4),k==0?.22:.5)*al*smoothstep(.40,.03,dd)*(k==0?.9:1.5)*(.15+r2.y*r2.y);}' +
    'float ic=clamp(g+sl,0.,1.);c+=gl*mix(.75,.95,uDark)*ic;' +
    'float rim=clamp(length(dg)*2.2,0.,1.)*g;c=mix(c,mix(vec3(.86,.95,1.),vec3(.52,.74,.98),uDark),rim*.42*step(.01,m.r+uMelt));' +   // скол светится изнутри
    'float a=clamp(g*mix(uThin,.985,smoothstep(.13,.50,t+.12*b4.b+.05*n4.a)),0.,1.);a=max(a,sl*.96);' +
    'c+=(H(gl_FragCoord.xy)-.5)*.022;c=clamp(c,0.,1.);' +
    'if(uSnap>.5){o=vec4(c*a,a);return;}' +
    'if(solid){o=vec4(c*a,a);return;}float sh=0.,jt=H(gl_FragCoord.xy*.71+3.);vec2 jd=vec2(-.60,-.80);if(uQ>.5){sh=smoothstep(.03,.5,thk(p+jd*(1.+4.5*jt)))*.12+smoothstep(.03,.5,thk(p+jd*(5.+6.*jt)))*.11+smoothstep(.03,.5,thk(p+jd*(11.+8.*jt)))*.08;}else sh=smoothstep(.03,.5,thk(p+jd*(2.+9.*jt)))*.24;' +
    'sh*=(1.-a)*(1.-uMelt)*smoothstep(.0,.5,uGt);' +
    /* вода: тонкая плёнка с бликами и бисер */
    'float wt=max(m.b*step(.35,m.r),uMelt*(1.-uMelt)*3.2)*(1.-a)*uWet;vec4 wa=vec4(0.);if(wt>.01){vec3 z1=texture(uZ,(p+vec2(0.,-uTm*5.))/vec2(150.,260.)).rgb,z2=texture(uZ,p/61.).rgb;' +
    'vec3 wn=normalize(vec3((z1.gb-.5)*1.5+(z2.gb-.5)*.9,1.));float ws=pow(max(dot(wn,normalize(vec3(-.36,-.46,.86))),0.),26.);' +
    'float fa=wt*(.07+.10*smoothstep(.45,.75,z1.r));wa=vec4(mix(vec3(.45,.62,.80),vec3(.30,.48,.72),uDark)*fa,fa);wa+=vec4(vec3(ws*wt*.34),ws*wt*.26);' +
    'for(int k=0;k<2;k++){float z=k==0?8.5:15.;vec2 q=p/z+float(k)*3.3,i=floor(q);vec2 r=H2(i+11.),rb=H2(i.yx+37.);float rr=(.09+.23*rb.x*rb.x)*smoothstep(r.y*.9,r.y*.9+.12,wt)*step(.24,rb.y);if(rr<.05)continue;' +
    'vec2 d=(fract(q)-.5-(vec2(r.x,fract(r.y*7.3))-.5)*(.96-2.*rr))/rr;d.y*=.9;float l=length(d);if(l<1.){float A=smoothstep(1.,.78,l);float dk=smoothstep(.25,1.,l)*(.5-.5*d.y/max(l,.01));float lt=smoothstep(.2,.95,l)*max(0.,(d.x*.4+d.y*.9)/max(l,.01));' +
    'float hl=smoothstep(.34,.12,length(d-vec2(-.34,-.40)));vec3 dc=mix(vec3(.20,.36,.54),vec3(.02,.05,.10),uDark)*dk*.55+vec3(.93,.97,1.)*(lt*.50+hl*.95);float da=clamp(dk*.42+lt*.45+hl*.95,0.,1.)*A;wa=vec4(dc*A,da)+wa*(1.-da);}}}' +
    'vec4 q=vec4(mix(vec3(.10,.24,.42),vec3(0.,.01,.03),uDark)*sh,sh);q=wa+q*(1.-wa.a);o=vec4(c*a,a)+q*(1.-a);}';
  /* осколки: каждый — плоский кусок со своей осью вращения; лёд на нём — снимок поверхности в момент раскола */
  var VS_SH = GL_HEAD + 'layout(location=0)in vec4 aP;layout(location=1)in vec4 aR;layout(location=2)in vec2 aE;uniform vec2 uS;uniform float uTc,uGr,uBack;out vec2 vU;out float vD;out float vC;flat out vec3 vN;flat out float vK;' +
    'void main(){vec2 q=aP.xy-aP.zw;float t=max(0.,uTc-aR.x),a=aR.z*t*(.35+t),c=cos(a),s=sin(a);vec3 k=vec3(cos(aR.y),sin(aR.y),0.),v=vec3(q,uBack*-7.);' +
    'vec3 r=v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);float z=aR.w*t*1.6,cz=cos(z),sz=sin(z);r.xy=mat2(cz,sz,-sz,cz)*r.xy;vN=cross(k,vec3(0.,0.,1.))*s+vec3(0.,0.,c);' +
    'float pr=1000./(1000.-r.z-t*110.*fract(aR.y*7.));vec2 w=(aP.zw-uS*.5)*mix(1.,pr,.6)+uS*.5+r.xy*pr+vec2(aR.w*52.*t,-26.*t+.5*uGr*t*t);' +
    'vU=aP.xy/uS;vD=aE.x;vC=aE.y;vK=t;gl_Position=vec4(w.x/uS.x*2.-1.,1.-w.y/uS.y*2.,0.,1.);}';
  var FS_SH = GL_HEAD + 'uniform sampler2D uI;uniform float uTc,uBack,uDark;in vec2 vU;in float vD;in float vC;flat in vec3 vN;flat in float vK;out vec4 o;' +
    'void main(){vec4 c=texture(uI,vU);if(c.a<.01)discard;if(uBack>.5){if(vK<=0.)discard;o=vec4(mix(vec3(.36,.56,.77),vec3(.08,.17,.32),uDark)*c.a,c.a)*.96;return;}' +
    'float on=smoothstep(0.,.05,uTc-vC),w=(.30+.45*clamp((uTc-vC)*2.,0.,1.))*(.6+.8*fract(sin(dot(floor(vU*90.),vec2(12.9,78.2)))*43758.5));float ln=(1.-smoothstep(w*.4,w+.35,vD))*on,gl=exp(-vD*.32)*on;' +
    'float tilt=vK>0.?1.:0.;float f=pow(max(dot(normalize(vN),normalize(vec3(-.30,-.36,.88))),0.),24.)*tilt;' +
    'c.rgb*=mix(1.,.80+.24*abs(vN.z),tilt);c.rgb+=c.a*(vec3(.55)*f+mix(vec3(.16,.18,.18),vec3(.18,.30,.44),uDark)*gl*.8);' +
    'vec3 lc=mix(vec3(.16,.36,.58),vec3(.90,.97,1.),uDark);c.rgb=mix(c.rgb,lc*c.a,ln*.62*(1.-tilt*.5));' +
    'float hi=(1.-smoothstep(0.,1.1,abs(vD-w-.6)))*on;c.rgb+=c.a*hi*.38;o=vec4(min(c.rgb,vec3(c.a)),c.a);}';
  /* частицы: 0 — ледяная крошка, 1 — капля */
  var VS_PT = GL_HEAD + 'layout(location=0)in vec4 aP;layout(location=1)in vec4 aQ;uniform vec2 uS;uniform float uPx;flat out vec4 vQ;' +
    'void main(){vQ=aQ;gl_Position=vec4(aP.x/uS.x*2.-1.,1.-aP.y/uS.y*2.,0.,1.);gl_PointSize=max(2.,aP.z*uPx);}';
  var FS_PT = GL_HEAD + 'uniform float uDark;flat in vec4 vQ;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;' +
    'if(vQ.x<.5){float c=cos(vQ.y),s=sin(vQ.y);vec2 r=mat2(c,s,-s,c)*q;float d=max(abs(r.x)*1.1+abs(r.y)*.55,abs(r.y)*1.05);float a=(1.-smoothstep(.72,.95,d))*vQ.z;if(a<.01)discard;' +
    'float l=.62+.38*step(0.,r.x*.8-r.y*.5+.1*sin(vQ.w*9.));vec3 k=mix(mix(vec3(.60,.76,.90),vec3(1.),l),mix(vec3(.24,.38,.58),vec3(.86,.95,1.),l),uDark);o=vec4(k*a,a);return;}' +
    'q*=1.12;float w=q.y<.2?mix(.16,.62,smoothstep(-1.,.2,q.y)):.62;vec2 d=vec2(q.x/w,q.y<.2?0.:(q.y-.2)/.78);float l=length(d);if(q.y<-1.||l>1.)discard;' +
    'float A=smoothstep(1.,.80,l)*vQ.z*smoothstep(-1.,-.2,q.y);float ed=smoothstep(.35,1.,l),up=smoothstep(.5,-.7,q.y),lt=smoothstep(.25,.9,l)*smoothstep(.1,.8,q.y);' +
    'float hl=smoothstep(.20,.07,length((q-vec2(-.20,.06))*vec2(1.,.8)));vec3 c=mix(vec3(.34,.56,.80),vec3(.05,.10,.18),uDark)*(ed*.55+.12)+vec3(.94,.98,1.)*(lt*.62+hl);' +
    'float a=clamp(.14+ed*.44+lt*.4+hl,0.,1.);o=vec4(min(c,vec3(1.))*a,a)*A;}';

  /* ---------- движок ---------- */
  var WARM = null;
  function warmUp() {   // холст, контекст и сборка шейдеров; результат проверяется только в makeIce — до этого драйвер работает в фоне
    if (WARM && WARM.g && !WARM.g.isContextLost()) return WARM;
    var cv = canvas(4, 4), g = FAULT === 'context' ? null : cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }), P = {};
    cv.className = 'fz-cv fz-ice'; cv.setAttribute('aria-hidden', 'true');
    if (g) { var S = { seg: [VS_SEG, FS_SEG], bake: [VS_FULL, FS_BAKE], sim: [VS_FULL, FS_SIM], view: [VS_FULL, FS_VIEW], sh: [VS_SH, FS_SH], pt: [VS_PT, FS_PT] };
      for (var k in S) { var p = P[k] = g.createProgram(); [g.VERTEX_SHADER, g.FRAGMENT_SHADER].forEach(function (t, i) { var s = g.createShader(t); g.shaderSource(s, S[k][i]); g.compileShader(s); g.attachShader(p, s); p[i ? 'sf' : 'sv'] = s; }); g.linkProgram(p); } }
    return WARM = { cv: cv, g: g, p: P };
  }
  function warmDrop() { var w = WARM; WARM = null; if (w && w.g) { var x = w.g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } }
  function makeIce(E) {
    var B = warmUp(); WARM = null; var cv = E.cG = B.cv, g = E.gl = B.g; cv.width = E.gw; cv.height = E.gh;
    if (!g || g.isContextLost()) throw new Error('WebGL 2 недоступен');
    function prog(name) {
      var p = B.p[name], u = { p: p };
      if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('шейдер ' + name + ': ' + (g.getProgramInfoLog(p) || '') + (g.getShaderInfoLog(p.sf) || '') + (g.getShaderInfoLog(p.sv) || ''));
      for (var i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { var a = g.getActiveUniform(p, i), nm = a.name.replace('[0]', ''); u[nm] = g.getUniformLocation(p, a.name); }
      return u;
    }
    function tex(w, hh, filter, wrap, fmt, data) {
      var t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
      if (fmt === 'r') { g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, w, hh, 0, g.RED, g.UNSIGNED_BYTE, data); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); }
      else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, hh, 0, g.RGBA, g.UNSIGNED_BYTE, data || null);
      [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER].forEach(function (f) { g.texParameteri(g.TEXTURE_2D, f, filter); }); [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach(function (f) { g.texParameteri(g.TEXTURE_2D, f, wrap); }); return t;
    }
    function fbo(list) {
      var f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f);
      list.forEach(function (t, i) { g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0); });
      g.drawBuffers(list.map(function (t, i) { return g.COLOR_ATTACHMENT0 + i; }));
      if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw new Error('буфер кадра'); return f;
    }
    function bind(u, name, unit, t) { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); if (u[name]) g.uniform1i(u[name], unit); }
    var LIN = g.LINEAR, CL = g.CLAMP_TO_EDGE, gw = E.gw, gh = E.gh, seed = (E.seed % 977) / 9.7;
    var vEmpty = g.createVertexArray();
    /* перья → высота (MAX) и время рождения (MIN) */
    var uSeg = prog('seg'), uBake = prog('bake'), vSeg = g.createVertexArray(), bSeg = g.createBuffer();
    g.bindVertexArray(vSeg); g.bindBuffer(g.ARRAY_BUFFER, bSeg); g.bufferData(g.ARRAY_BUFFER, E.segs, g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 24, 0); g.vertexAttribDivisor(0, 1); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 24, 16); g.vertexAttribDivisor(1, 1);
    var tF = tex(gw, gh, LIN, CL), tG = tex(gw, gh, LIN, CL), tN = tex(gw, gh, LIN, CL), tB = tex(gw, gh, LIN, CL), tT = tex(E.tw, E.th, LIN, CL, 'r', E.tg);
    var f1 = fbo([tF]); g.viewport(0, 0, gw, gh); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    g.useProgram(uSeg.p); g.uniform2f(uSeg.uS, E.W, E.H); g.uniform1f(uSeg.uSk, 2.6 * (Math.min(E.W, E.H) >= 600 ? 1.4 : 1)); g.uniform1f(uSeg.uBirth, 0); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.blendEquation(g.MAX); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, E.segN);
    var f2 = fbo([tG]); g.clearColor(1, 1, 1, 1); g.clear(g.COLOR_BUFFER_BIT); g.uniform1f(uSeg.uBirth, 1); g.blendEquation(g.MIN); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, E.segN);
    g.blendEquation(g.FUNC_ADD); g.disable(g.BLEND);
    var f3 = fbo([tN, tB]); g.bindVertexArray(vEmpty); g.useProgram(uBake.p); g.uniform2f(uBake.uS, E.W, E.H); g.uniform2f(uBake.uR, gw, gh); g.uniform1f(uBake.uSeed, seed); bind(uBake, 'uF', 0, tF); bind(uBake, 'uG', 1, tG); bind(uBake, 'uT', 2, tT); g.drawArrays(g.TRIANGLES, 0, 3);
    [f1, f2, f3].forEach(function (f) { g.deleteFramebuffer(f); }); [tF, tG, tT].forEach(function (t) { g.deleteTexture(t); }); g.deleteBuffer(bSeg); E.segs = null;
    /* состояние поверхности: две карты по очереди */
    var ss = Math.min(1, Math.sqrt(6e5 / (E.W * E.H))), mw = Math.round(E.W * ss), mh = Math.round(E.H * ss), M = [tex(mw, mh, LIN, CL), tex(mw, mh, LIN, CL)], FM = [fbo([M[0]]), fbo([M[1]])], cur = 0;
    g.clearColor(0, 0, 0, 0); FM.forEach(function (f) { g.bindFramebuffer(g.FRAMEBUFFER, f); g.clear(g.COLOR_BUFFER_BIT); });
    /* бесшовный шум воды: R — высота, G и B — уклоны */
    var tZ = (function () {
      var n = 128, a = new Float32Array(n * n), R = mulberry(E.seed + 5), amp = 0.5, sm = 0, px = new Uint8Array(n * n * 4), x, y;
      for (var o = 0, f = 4; o < 4; o++, f *= 2, amp *= 0.5) { var q = new Float32Array(f * f); for (var i = 0; i < q.length; i++) q[i] = R();
        for (y = 0; y < n; y++) { var fy = y / n * f, y0 = fy | 0, ty = sstep(fy - y0), y1 = (y0 + 1) % f; for (x = 0; x < n; x++) { var fx = x / n * f, x0 = fx | 0, tx = sstep(fx - x0), x1 = (x0 + 1) % f, A = q[y0 * f + x0], B = q[y0 * f + x1], P = q[y1 * f + x0], Q = q[y1 * f + x1]; a[y * n + x] += amp * (A + (B - A) * tx + (P + (Q - P) * tx - A - (B - A) * tx) * ty); } } sm += amp; }
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) { var k = y * n + x; px[k * 4] = a[k] / sm * 255; px[k * 4 + 1] = Math.max(0, Math.min(255, 127.5 + (a[y * n + (x + 1) % n] - a[y * n + (x + n - 1) % n]) * 900)); px[k * 4 + 2] = Math.max(0, Math.min(255, 127.5 + (a[((y + 1) % n) * n + x] - a[((y + n - 1) % n) * n + x]) * 900)); px[k * 4 + 3] = 255; }
      return tex(n, n, LIN, g.REPEAT, null, px);
    })();
    var uSim = prog('sim'), uView = prog('view'), uSh = prog('sh'), uPt = prog('pt');
    g.useProgram(uSim.p); g.uniform2f(uSim.uS, E.W, E.H); g.uniform2f(uSim.uR, mw, mh); g.uniform1f(uSim.uSeed, seed);
    g.useProgram(uView.p); g.uniform2f(uView.uS, E.W, E.H); g.uniform1f(uView.uSeed, seed);
    g.useProgram(uSh.p); g.uniform2f(uSh.uS, E.W, E.H); g.useProgram(uPt.p); g.uniform2f(uPt.uS, E.W, E.H);
    var PMAX = 260, pd = new Float32Array(PMAX * 8), vPt = g.createVertexArray(), bPt = g.createBuffer();
    g.bindVertexArray(vPt); g.bindBuffer(g.ARRAY_BUFFER, bPt); g.bufferData(g.ARRAY_BUFFER, pd.byteLength, g.DYNAMIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 32, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 32, 16);
    var segA = new Float32Array(96), parA = new Float32Array(96), tI = null, vSh = null, nSh = 0;
    var I = E.ice = {
      sim: function (list, dt, warm, rf) {   // list: [x0,y0,x1,y1, радиус, вид, угол, сила]
        g.disable(g.BLEND); g.useProgram(uSim.p); g.bindVertexArray(vEmpty); g.viewport(0, 0, mw, mh);
        do {
          var part = list.splice(0, 24); part.forEach(function (s, i) { segA.set(s.slice(0, 4), i * 4); parA.set(s.slice(4, 8), i * 4); });
          g.bindFramebuffer(g.FRAMEBUFFER, FM[1 - cur]); bind(uSim, 'uM', 0, M[cur]); bind(uSim, 'uN', 1, tN);
          g.uniform1i(uSim.uNs, part.length); if (part.length) { g.uniform4fv(uSim.uSeg, segA); g.uniform4fv(uSim.uPar, parA); }
          g.uniform1f(uSim.uDt, dt); g.uniform1f(uSim.uWarm, warm); g.uniform1f(uSim.uRf, rf); g.drawArrays(g.TRIANGLES, 0, 3); cur = 1 - cur; dt = 0;
        } while (list.length);
      },
      clearDepth: function () { FM.forEach(function (f) { g.bindFramebuffer(g.FRAMEBUFFER, f); g.colorMask(false, false, false, true); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); }); g.colorMask(true, true, true, true); },   // перед стиранием канал A меняет смысл: тепло → глубина следа
      view: function (o) {   // o.snap — в текстуру осколков
        g.useProgram(uView.p); g.bindVertexArray(vEmpty); g.bindFramebuffer(g.FRAMEBUFFER, o.fb || null); g.viewport(0, 0, o.fb ? gw : cv.width, o.fb ? gh : cv.height); if (!o.fb) { g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); }
        g.disable(g.BLEND); bind(uView, 'uN', 0, tN); bind(uView, 'uB', 1, tB); bind(uView, 'uM', 2, M[cur]); bind(uView, 'uZ', 3, tZ);
        g.uniform1f(uView.uPx, (o.fb ? gw : cv.width) / E.W); g.uniform1f(uView.uFl, o.fb ? 0 : 1); g.uniform1f(uView.uGt, o.gt); g.uniform1f(uView.uTm, E.t); g.uniform1f(uView.uDark, C.isDark() ? 1 : 0); g.uniform1f(uView.uMelt, o.melt || 0); g.uniform1f(uView.uWarm, o.warm || 0);
        g.uniform1f(uView.uSnap, o.fb ? 1 : 0); g.uniform1f(uView.uQ, E.lowQ ? 0 : 1); g.uniform1f(uView.uThin, E.blur ? 0.66 : 0.84); g.uniform1f(uView.uWet, o.wet == null ? 1 : o.wet); g.uniform2f(uView.uLt, E.lx, E.ly); g.drawArrays(g.TRIANGLES, 0, 3);
      },
      scale: function (k) { cv.width = Math.round(gw * k); cv.height = Math.round(gh * k); },
      clear: function () { g.bindFramebuffer(g.FRAMEBUFFER, null); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); },
      points: function (P) {
        var n = 0; for (var i = 0; i < P.length && n < PMAX; i++) { var p = P[i]; pd.set([p.x, p.y, p.size, 0, p.kind, p.rot, p.a, p.s], n * 8); n++; } if (!n) return;
        g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(uPt.p); g.uniform1f(uPt.uPx, cv.width / E.W); g.uniform1f(uPt.uDark, C.isDark() ? 1 : 0);
        g.bindVertexArray(vPt); g.bindBuffer(g.ARRAY_BUFFER, bPt); g.bufferSubData(g.ARRAY_BUFFER, 0, pd.subarray(0, n * 8)); g.drawArrays(g.POINTS, 0, n);
      },
      shatter: function (verts) {   // снимок льда и сетка осколков
        tI = tex(gw, gh, LIN, CL); var f = fbo([tI]); I.view({ fb: f, gt: 99 }); g.deleteFramebuffer(f);
        vSh = g.createVertexArray(); g.bindVertexArray(vSh); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, verts, g.STATIC_DRAW); nSh = verts.length / 10;
        [[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(function (q) { g.enableVertexAttribArray(q[0]); g.vertexAttribPointer(q[0], q[1], g.FLOAT, false, 40, q[2]); });
      },
      shards: function (t) {
        g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.useProgram(uSh.p); g.bindVertexArray(vSh); bind(uSh, 'uI', 0, tI);
        g.uniform1f(uSh.uTc, t); g.uniform1f(uSh.uGr, Math.max(1500, E.H * 2.1)); g.uniform1f(uSh.uDark, C.isDark() ? 1 : 0);
        g.uniform1f(uSh.uBack, 1); g.drawArrays(g.TRIANGLES, 0, nSh); g.uniform1f(uSh.uBack, 0); g.drawArrays(g.TRIANGLES, 0, nSh);
      },
      free: function () { E.dead = true; var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.width = cv.height = 1; }
    };
    if (g.getError()) throw new Error('WebGL: ошибка подготовки');
    on(cv, 'webglcontextlost', function (e) { e.preventDefault(); if (ev === E && !E.dead) abort('потерян контекст WebGL'); });
  }

  /* ---------- размытие страницы за льдом: один слой backdrop-filter с маленькой маской «где сейчас лёд»; не поддерживается — просто нет размытия ---------- */
  function blurInit(E) {
    var ok = false; try { ok = CSS.supports('backdrop-filter', 'blur(2px)') || CSS.supports('-webkit-backdrop-filter', 'blur(2px)'); } catch (e) { /* нет */ }
    if (!ok || CF.blurPx <= 0) return;
    var el = E.blur = h('div', 'fz-blur', { 'aria-hidden': 'true' }), f = 'blur(' + CF.blurPx + 'px) saturate(1.25)';
    el.style.webkitBackdropFilter = f; el.style.backdropFilter = f; el.style.visibility = 'hidden'; E.root.appendChild(el);
    E.bc = canvas(E.tw, E.th); E.bg = E.bc.getContext('2d'); E.bi = E.bg.createImageData(E.tw, E.th); E.bw = new Float32Array(E.tw * E.th); E.blurAt = 0; E.blurBusy = false; E.blurDirty = true;
  }
  function blurUpdate(E, now) {
    if (!E.blur || E.blurBusy || !E.blurDirty || now - E.blurAt < 110) return;
    E.blurAt = now; E.blurDirty = phase === 'freezing';
    var d = E.bi.data; for (var i = 0; i < E.tg.length; i++) d[i * 4 + 3] = 255 * sstep((E.gt - E.tg[i] / 255 * 8 - 0.55) / 0.7) * (1 - E.bw[i]);
    E.bg.putImageData(E.bi, 0, 0); var url = E.bc.toDataURL('image/png'), im = new Image(); E.blurBusy = true;
    var set = function () { E.blurBusy = false; if (ev !== E || !E.blur) return; var s = E.blur.style, v = 'url(' + url + ')'; s.webkitMaskImage = v; s.maskImage = v; s.visibility = ''; };
    im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(set, set); }; im.onerror = function () { E.blurBusy = false; }; im.src = url;
  }
  function blurWipe(E, x0, y0, x1, y1) {   // стёртое в маске размытия
    if (!E.blur) return; var cw = E.W / E.tw, ch = E.H / E.th, r = E.br * 0.95, vx = x1 - x0, vy = y1 - y0, vv = vx * vx + vy * vy;
    for (var j = Math.max(0, ((Math.min(y0, y1) - r) / ch) | 0); j <= Math.min(E.th - 1, ((Math.max(y0, y1) + r) / ch) | 0); j++) for (var i = Math.max(0, ((Math.min(x0, x1) - r) / cw) | 0); i <= Math.min(E.tw - 1, ((Math.max(x0, x1) + r) / cw) | 0); i++) {
      var px = (i + 0.5) * cw, py = (j + 0.5) * ch, t = vv ? Math.max(0, Math.min(1, ((px - x0) * vx + (py - y0) * vy) / vv)) : 0, q = Math.hypot(px - x0 - vx * t, py - y0 - vy * t) / r;
      var v = 1 - sstep((q - 0.8) / 0.2), k = j * E.tw + i; if (v > E.bw[k]) { E.bw[k] = v; E.blurDirty = true; }
    }
  }

  /* ---------- начало события ---------- */
  function begin(mode, opt) {
    var E = ev = { mode: mode, t0: Date.now(), seed: (opt && opt.seed) || SEED || ((cryptoRand() * 2147483647) | 0), gt: 0, t: 0, visSec: 0, lastWipe: Date.now(),
      ptrs: {}, queue: [], sq: [], prints: [], parts: [], drops: [], cleared: 0, wipeLen: 0, dropLen: 0, simT: 0, lx: 0, ly: 0, raf: 0, lastTs: 0, lastFrame: Date.now(), slow: 0, timers: [], offs: [], rm: C.reducedMotion() || !!(opt && opt.static) };
    phase = 'freezing';
    try {
      if (FAULT === 'throw') throw new Error('искусственный сбой (frozen-fault=throw)');
      E.R = mulberry(E.seed + 404);
      C.holdSnow && C.holdSnow(true);
      var root = E.root = h('div', 'fz-root' + (C.isDark() ? ' fz-dark' : '') + (E.rm ? ' fz-rm' : ''), { 'data-frozen': mode });
      D.body.appendChild(root);
      var rect = root.getBoundingClientRect();
      E.W = Math.max(1, Math.round(rect.width)); E.H = Math.max(1, Math.round(rect.height));
      if (E.W < 200 || E.H < 200) throw new Error('слишком маленькая область');
      var dpr = Math.min(W.devicePixelRatio || 1, CF.maxDpr);
      if (E.W * E.H * dpr * dpr > CF.maxCanvasPx) dpr = Math.max(0.75, Math.sqrt(CF.maxCanvasPx / (E.W * E.H)));
      E.dpr = dpr; E.gw = Math.round(E.W * dpr); E.gh = Math.round(E.H * dpr);
      var bd = Math.max(CF.brushMin, Math.min(CF.brushMax, Math.min(E.W, E.H) * CF.brushShare)); E.br = bd / 2;
      var tb = performance.now(); frostPlan(E); E.planMs = Math.round(performance.now() - tb);
      blurInit(E); makeIce(E); root.appendChild(E.cG); E.buildMs = Math.round(performance.now() - tb);
      var r = E.cG.getBoundingClientRect();   // проверка раскладки: холст точно совпадает со слоем, иначе события не будет (fail-open)
      if (Math.abs(r.left - rect.left) > 2 || Math.abs(r.top - rect.top) > 2 || Math.abs(r.width - rect.width) > 2 || Math.abs(r.height - rect.height) > 2) throw new Error('холст не совпал со слоем');
      E.cols = 48; E.rows = Math.max(24, Math.round(48 * E.H / E.W)); E.grid = new Uint8Array(E.cols * E.rows); E.total = E.cols * E.rows;

      /* интерфейс: только захват касаний. Никаких видимых надписей, кнопок и процентов.
         Доступность без видимой кнопки: скрытая кнопка для скринридера, Switch Control и клавиатуры (видна лишь при фокусе
         с клавиатуры), Escape, и лёд сам тает через inactivitySec без стирания — для тех, кому трудно тереть экран. */
      var cap = E.cap = h('div', 'fz-capture', { 'aria-hidden': 'true' });
      root.appendChild(cap);
      E.btn = h('button', 'fz-a11y', { type: 'button', 'aria-label': LINES.a11y }, LINES.unfreeze);
      root.appendChild(E.btn);
      on(E.btn, 'click', function () { melt('скрытая кнопка доступности'); });
      on(cap, 'pointerdown', onDown); on(cap, 'pointermove', onMove);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { on(cap, n, onUp); });
      on(cap, 'touchmove', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });   // iOS: страница под льдом не прокручивается
      on(cap, 'contextmenu', function (e) { e.preventDefault(); });
      on(cap, 'wheel', function (e) { e.preventDefault(); }, { passive: false });
      on(W, 'keydown', onKey, true);
      on(W, 'resize', onResize); if (W.visualViewport) on(W.visualViewport, 'resize', onResize);
      on(W, 'orientationchange', onResize);
      on(D, 'visibilitychange', onVis);
      lockPage();
      E.timers.push(setInterval(guard(watch), 1000));   // запись о событии продлевает сам координатор (RC3)
      if (E.rm) E.gt = CF.freezeDurationSec + 1;        // уменьшение движения: лёд появляется сразу, без роста и частиц
      kick();
      E.mounted = true;   // слой построен и показан — только теперь событие считается состоявшимся (R-01)
      diag('старт (' + mode + (E.rm ? ', статический' : '') + ', seed ' + E.seed + ', ' + E.W + '×' + E.H + ' @' + dpr.toFixed(2) + ', отрезков ' + E.segN + ', подготовка ' + E.buildMs + ' мс)');
    } catch (e) { abort('старт: ' + (e && e.message || e), e); }
  }

  function on(t, n, f, o) { var g2 = guard(f); t.addEventListener(n, g2, o); if (ev) ev.offs.push(function () { t.removeEventListener(n, g2, o); }); }
  function guard(f) { return function (e) { try { return f(e); } catch (x) { abort('исключение: ' + (x && x.message || x), x); } }; }

  /* ---------- блокировка страницы под льдом: минимально и обратимо ---------- */
  var HAS_INERT = 'inert' in HTMLElement.prototype;
  function lockPage() {
    var E = ev, saved = E.saved = { focus: D.activeElement, x: W.pageXOffset, y: W.pageYOffset, kids: [] };
    var mark = function (el) {
      if (el === E.root || el.nodeType !== 1 || el.__fzSaved || el.classList.contains('fz-demo')) return;
      el.__fzSaved = true;
      saved.kids.push([el, HAS_INERT ? el.inert : null, el.getAttribute('aria-hidden')]);
      if (HAS_INERT) el.inert = true; else el.setAttribute('aria-hidden', 'true');
    };
    Array.prototype.forEach.call(D.body.children, mark);
    if (W.MutationObserver) {
      E.mo = new MutationObserver(function (list) {
        if (!ev) return;
        if (!ev.root.isConnected) { abort('слой удалён со страницы'); return; }
        list.forEach(function (r) { Array.prototype.forEach.call(r.addedNodes, function (n) { if (n.parentNode === D.body) mark(n); }); });
      });
      E.mo.observe(D.body, { childList: true });
    }
    try { E.btn.focus({ preventScroll: true }); } catch (e) { /* нет */ }
  }
  function unlockPage(E) {   // идемпотентно: вернуть всё, как было
    if (!E || !E.saved) return;
    if (E.mo) { E.mo.disconnect(); E.mo = null; }
    E.saved.kids.forEach(function (r) {
      var el = r[0]; delete el.__fzSaved;
      if (HAS_INERT) el.inert = r[1];
      if (r[2] === null) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', r[2]);
    });
    var s = E.saved; E.saved = null;
    try { if (Math.abs(W.pageXOffset - s.x) > 1 || Math.abs(W.pageYOffset - s.y) > 1) W.scrollTo(s.x, s.y); } catch (e) { /* нет */ }
    try { if (s.focus && s.focus.focus && s.focus !== D.body && s.focus.isConnected) s.focus.focus({ preventScroll: true }); else if (D.activeElement && E.root.contains(D.activeElement)) D.activeElement.blur(); } catch (e) { /* нет */ }
  }
  function releaseControl(E) {   // управление — сразу после окончания стирания; касание, начатое на льду, не «кликнет» по странице
    if (!E || E.controlBack) return;
    var go = function () {
      if (E.controlBack) return; E.controlBack = true;
      if (E.cap) { E.cap.remove(); E.cap = null; }
      if (E.btn) { E.btn.remove(); E.btn = null; }
      unlockPage(E);
      var until = Date.now() + 450, eat = function (e) { if (Date.now() < until) { e.stopPropagation(); e.preventDefault(); } D.removeEventListener('click', eat, true); };
      if (E.hadPtr) { D.addEventListener('click', eat, true); setTimeout(function () { D.removeEventListener('click', eat, true); }, 500); }
    };
    if (Object.keys(E.ptrs).length) { E.waitUp = go; E.timers.push(setTimeout(go, 1500)); } else go();
  }

  /* ---------- ввод: стирание пальцем ---------- */
  function accept(e) { return e.pointerType === 'touch' || e.pointerType === 'pen' || (DEMO && e.pointerType === 'mouse' && (e.buttons & 1)); }
  function pt(e) { var r = ev.rect || (ev.rect = ev.root.getBoundingClientRect()); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
  /* Фазы строго разделены (RC3, по итогам проверки на физическом iPhone): пока лёд растёт и ещё WIPE_DELAY_MS после окончания
     роста, касания только отслеживаются (захват указателя, текущая точка) — ничего не стирают и не копятся; лёд формируется
     полностью при любых прикосновениях. Затем стирание разрешено, и уже лежащий на экране палец стирает следующим же движением —
     новым штрихом от своей текущей точки (без повторного касания). Escape, скрытая кнопка доступности, общий выключатель
     и аварийное снятие действуют в любой фазе. */
  var WIPE_DELAY_MS = 500;
  function wipeOpen(E) { return phase === 'wiping' && E.wipeAt && Date.now() >= E.wipeAt; }
  function onDown(e) {
    var E = ev; if (!E || (phase !== 'freezing' && phase !== 'wiping')) return;
    if (!accept(e)) return;
    e.preventDefault(); E.hadPtr = true;
    try { E.cap.setPointerCapture(e.pointerId); } catch (x) { /* не критично */ }
    var p = pt(e);
    if (!wipeOpen(E)) { p.hold = true; p.ang = (E.R() - 0.5) * 0.9; E.ptrs[e.pointerId] = p; return; }   // рост льда или пауза: только запомнить палец
    E.ptrs[e.pointerId] = p; E.queue.push([p.x, p.y, p.x, p.y]); E.lastWipe = Date.now(); kick();
  }
  function onMove(e) {
    var E = ev; if (!E) return; var last = E.ptrs[e.pointerId]; if (!last) return;
    e.preventDefault();
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (!list || !list.length) list = [e];
    if (!wipeOpen(E)) { var q = pt(list[list.length - 1]); q.hold = true; q.ang = last.ang; q.px = last.px; q.py = last.py; E.ptrs[e.pointerId] = q; return; }   // движение до разрешения не стирает
    if (last.hold) { last = pt(list[0]); E.queue.push([last.x, last.y, last.x, last.y]); }   // палец лежал с фазы роста: новый штрих отсюда
    for (var i = 0; i < list.length; i++) { var p = pt(list[i]); E.queue.push([last.x, last.y, p.x, p.y]); last = p; }
    E.ptrs[e.pointerId] = last; E.lastWipe = Date.now(); kick();
  }
  function onUp(e) {
    var E = ev; if (!E) return; delete E.ptrs[e.pointerId];
    if (E.waitUp && !Object.keys(E.ptrs).length) { var f = E.waitUp; E.waitUp = null; f(); }
  }
  function onKey(e) {
    if (!ev || ev.controlBack) return;
    if (e.key === 'Tab' && ev.root) ev.root.classList.add('fz-kbd');   // кнопка доступности видна только тем, кто пользуется клавиатурой
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); melt('Escape'); return; }
    if (/^(PageUp|PageDown|Home|End|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.key) || (e.key === ' ' && e.target !== ev.btn)) e.preventDefault();   // страница под льдом не прокручивается
  }
  function wipeSeg(E, ax, ay, bx, by) {   // нормализованные координаты → штрих на карте поверхности + клетки сетки
    var x0 = ax * E.W, y0 = ay * E.H, x1 = bx * E.W, y1 = by * E.H, L = Math.hypot(x1 - x0, y1 - y0), R = E.R;
    E.wipeLen += L; E.fx = x1; E.fy = y1;
    E.sq.push([x0, y0, x1, y1, E.br * 1.06, 0, 0, 0]); blurWipe(E, x0, y0, x1, y1);
    var cw = E.W / E.cols, chh = E.H / E.rows, icy = function (x, y) { var c = (x / cw) | 0, q = (y / chh) | 0; return c >= 0 && q >= 0 && c < E.cols && q < E.rows && !E.grid[q * E.cols + c]; };
    if (!E.rm && L > 0.5) {
      var dx = (x1 - x0) / L, dy = (y1 - y0) / L, fresh = icy(x1 + dx * E.br * 0.8, y1 + dy * E.br * 0.8);
      if (fresh) {
        E.crumb = (E.crumb || 0) + L; while (E.crumb > 13) { E.crumb -= 13; if (E.parts.length > 150) break;   // крошка летит из-под пальца
          var sd = (R() - 0.5) * 2, v = 40 + R() * 150; E.parts.push({ kind: 0, x: x1 + dx * E.br * 0.7 - dy * sd * E.br * 0.8, y: y1 + dy * E.br * 0.7 + dx * sd * E.br * 0.8, vx: dx * v - dy * sd * 90, vy: dy * v + dx * sd * 90 - 60 * R(), size: 2.5 + 6 * R() * R(), rot: R() * 6.28, vr: (R() - 0.5) * 14, s: R(), a: 1, life: 0.7 + R() * 0.6 }); }
        E.dropLen += L; if (E.dropLen > 85 && E.drops.length < (Math.min(E.W, E.H) >= 600 ? 18 : 11)) { E.dropLen = -R() * 60; addDrop(E, x1 + (R() - 0.5) * E.br * 0.9, y1 + E.br * (0.55 + 0.3 * R()), 2.3 + R() * 2.3); }
      }
    }
    /* сетка: клетки, центр которых ближе 0,72 радиуса кисти к отрезку (повтор по старому следу ничего не добавляет) */
    var rr = E.br * 0.72, r2 = rr * rr;
    var c0 = Math.max(0, Math.floor((Math.min(x0, x1) - rr) / cw)), c1 = Math.min(E.cols - 1, Math.floor((Math.max(x0, x1) + rr) / cw));
    var q0 = Math.max(0, Math.floor((Math.min(y0, y1) - rr) / chh)), q1 = Math.min(E.rows - 1, Math.floor((Math.max(y0, y1) + rr) / chh));
    var vx = x1 - x0, vy = y1 - y0, vv = vx * vx + vy * vy;
    for (var q = q0; q <= q1; q++) for (var c = c0; c <= c1; c++) {
      var id = q * E.cols + c; if (E.grid[id]) continue;
      var px = (c + 0.5) * cw, py = (q + 0.5) * chh, t = vv ? ((px - x0) * vx + (py - y0) * vy) / vv : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      var ex = px - (x0 + vx * t), ey = py - (y0 + vy * t);
      if (ex * ex + ey * ey <= r2) { E.grid[id] = 1; E.cleared++; }
    }
  }
  function addDrop(E, x, y, r) { E.drops.push({ x: x, y: y, r: r, wait: 0.15 + E.R() * 0.6, v: 0, ph: E.R() * 6.28, fq: 0.02 + E.R() * 0.06, sw: 0.03 + E.R() * 0.13, a: 0 }); }
  function moveDrops(E, dt) {   // капли: бегут рывками, во льду медленнее и протачивают дорожку, теряя воду
    var R = E.R, cw = E.W / E.cols, chh = E.H / E.rows;
    for (var i = E.drops.length - 1; i >= 0; i--) {
      var d = E.drops[i]; d.a = Math.min(1, d.a + dt * 5);
      if (d.wait > 0) { d.wait -= dt; d.v *= Math.exp(-dt * 9); } else { d.v += (22 + d.r * 34 - d.v) * Math.min(1, dt * 3.2); if (R() < dt * 0.75) d.wait = 0.2 + R() * 0.8; }
      var c = (d.x / cw) | 0, q = (d.y / chh) | 0, inIce = c >= 0 && c < E.cols && q < E.rows && !E.grid[q * E.cols + c], ox = d.x, oy = d.y;
      d.y += d.v * dt * (inIce ? 0.6 : 1); d.x += Math.sin(d.y * d.fq + d.ph) * d.v * dt * d.sw; d.r -= dt * (inIce ? 0.34 : 0.2) * Math.min(1, d.v / 40);
      if (phase !== 'melting' && d.y - oy > 0.05) E.sq.push([ox, oy, d.x, d.y, Math.max(1.6, d.r * 0.95), 1, 0, 0]);
      if (d.r < 1.25 || d.y > E.H + 12) E.drops.splice(i, 1);
    }
  }
  function moveParts(E, dt) {
    for (var i = E.parts.length - 1; i >= 0; i--) { var p = E.parts[i]; p.vy += 1150 * dt; p.vx *= Math.exp(-dt * 1.4); p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt; p.a = Math.min(1, p.life * 4); if (p.life <= 0 || p.y > E.H + 20) E.parts.splice(i, 1); }
  }

  /* ---------- кадр ---------- */
  function kick() { if (ev && !ev.raf && !D.hidden && !ev.paused) ev.raf = W.requestAnimationFrame(guard(frame)); }
  function frame(ts) {
    var E = ev; if (!E) return; E.raf = 0;
    var raw = E.lastTs ? ts - E.lastTs : 16, dt = E.lastTs ? Math.min(raw, E.timerStep ? 1000 : 50) / 1000 : 1 / 60; E.lastTs = ts; E.lastFrame = Date.now(); E.timerStep = false;
    if ((E.lowQ || 0) < 2 && raw < 400 && E.t > 0.5) { E.slow = Math.max(0, E.slow + (raw > 24 ? 1 : -0.5)); if (E.slow > 24) { E.slow = 0; E.lowQ = (E.lowQ || 0) + 1; E.ice.scale(E.lowQ > 1 ? 0.55 : 0.75); diag('медленные кадры: разрешение льда снижено, ступень ' + E.lowQ); } }   // слабое устройство
    E.t += dt; var F = CF.freezeDurationSec;
    if (phase === 'freezing') {
      E.gt = Math.min(E.gt + dt, PAUSE_AT !== null ? PAUSE_AT : 1e9);
      if (E.gt >= F + 0.9) { phase = 'wiping'; E.queue = []; E.wipeAt = Date.now() + WIPE_DELAY_MS; E.lastWipe = E.wipeAt; E.blurDirty = true; }   // стирание — после паузы; самотаяние считается от неё
      for (var id in E.ptrs) { var h0 = E.ptrs[id]; if (!E.rm) { var px = h0.x * E.W, py = h0.y * E.H, was = h0.px == null; E.sq.push([was ? px : h0.px, was ? py : h0.py, px, py, 31, 2, h0.ang || 0, 1]); h0.px = px; h0.py = py; } }   // палец греет: под ним протаивает отпечаток
    }
    var open = wipeOpen(E); if (open && !E.opened) { E.opened = true; E.ice.clearDepth(); }
    if (E.queue.length && phase === 'wiping') {
      var q = E.queue; E.queue = [];
      for (var i = 0; i < q.length; i++) wipeSeg(E, q[i][0], q[i][1], q[i][2], q[i][3]);
    }
    if (phase === 'wiping' && E.cleared / E.total >= CF.clearThreshold) crack('очищено');
    /* свет: медленно плывёт и слегка тянется за пальцем — грани вспыхивают */
    var tx = Math.sin(E.t * 0.5) * 0.35 + (E.fx != null ? (E.fx / E.W - 0.5) * 0.9 : 0), ty = Math.cos(E.t * 0.41) * 0.3 + (E.fy != null ? (E.fy / E.H - 0.5) * 0.7 : 0), k = Math.min(1, dt * 3);
    if (!E.rm) { E.lx += (tx - E.lx) * k; E.ly += (ty - E.ly) * k; moveDrops(E, dt); moveParts(E, dt); }
    E.simT += dt; var step = E.simT >= 1 / 30 ? Math.min(E.simT, 0.1) : 0; if (step) E.simT = 0;
    var warm = E.opened ? 0 : 1, idle = Date.now() - E.lastWipe;
    if (E.sq.length || step) E.ice.sim(E.sq, step, warm, E.opened && phase === 'wiping' && idle > CF.refreezeAfterMs ? 1 : 0);
    if (phase === 'melting') drawEnd(E, dt); else { E.ice.view({ gt: E.gt, warm: warm }); E.ice.points(dotsOf(E)); }
    blurUpdate(E, ts);
    if (ev === E && !E.meltDone) kick();
  }
  function dotsOf(E) { return E.drops.map(function (d) { return { x: d.x, y: d.y - d.r * 1.5, size: d.r * (3.6 + Math.min(2.4, d.v / 45)), kind: 1, rot: 0, a: d.a * Math.min(1, (d.r - 1.1) * 2), s: 0 }; }).concat(E.parts); }

  /* ---------- финал: раскол (студент очистил экран) или тихое таяние (Escape, скрытая кнопка, 40 с без стирания, поворот) ---------- */
  function crack(why) {
    var E = ev; if (!E || phase !== 'wiping') return; if (E.rm) { melt(why); return; }
    phase = 'melting'; E.end = 'crack'; E.meltWhy = why; E.mt = 0; E.meltDone = false; E.queue = [];
    diag('раскол: ' + why + ' (очищено ' + Math.round(E.cleared / E.total * 100) + ' %)');
    var ox = E.fx == null ? E.W / 2 : E.fx, oy = E.fy == null ? E.H / 2 : E.fy; E.ice.sim(E.sq, 0, 0, 0); E.ice.shatter(shardMesh(E, ox, oy));
    releaseControl(E);
    E.timers.push(setTimeout(function () { if (ev === E) finish(); }, 3100)); kick();
  }
  function shardMesh(E, ox, oy) {   // лист льда: лучи от места касания, затем каждый клин дробится хордами — угловатые куски, как у настоящего льда
    var R = E.R, w = E.W, hh = E.H, big = Math.min(w, hh) >= 600, out = [], polys = [], n = 7 + ((R() * 3) | 0), a0 = R() * 6.283, A = [], i;
    var area = function (p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
    var cut = function (p, x, y, nx, ny) { var o = []; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length], da = (a[0] - x) * nx + (a[1] - y) * ny, db = (b[0] - x) * nx + (b[1] - y) * ny; if (da >= 0) o.push(a); if ((da >= 0) !== (db >= 0)) { var t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
    var box = [[-2, -2], [w + 2, -2], [w + 2, hh + 2], [-2, hh + 2]]; ox = Math.max(8, Math.min(w - 8, ox)); oy = Math.max(8, Math.min(hh - 8, oy));
    for (i = 0; i < n; i++) A.push(a0 + (i + (R() - 0.5) * 0.55) * 6.283 / n);
    for (i = 0; i < n; i++) { var b = A[i], c = i + 1 < n ? A[i + 1] : A[0] + 6.283, p = cut(cut(box, ox, oy, -Math.sin(b), Math.cos(b)), ox, oy, Math.sin(c), -Math.cos(c)); if (p.length > 2) polys.push(p); }
    var goal = w * hh / (big ? 120 : 78), done = [];
    while (polys.length) {
      var P = polys.pop(), S = area(P), cx = 0, cy = 0; if (S < 6) continue; P.forEach(function (v) { cx += v[0] / P.length; cy += v[1] / P.length; });
      var near = Math.min(1, Math.hypot(cx - ox, cy - oy) / (0.45 * Math.hypot(w, hh)));   // у места касания куски мельче
      if (S < goal * (0.35 + 1.1 * near) * (0.55 + R() * 0.9) || done.length > 220) { done.push([P, cx, cy]); continue; }
      var far = 0, dx = 1, dy = 0; P.forEach(function (v, i) { P.forEach(function (u, j) { if (j > i) { var d = Math.hypot(u[0] - v[0], u[1] - v[1]); if (d > far) { far = d; dx = (u[0] - v[0]) / d; dy = (u[1] - v[1]) / d; } } }); });
      var tw = (R() - 0.5) * 1.1, nx = dx * Math.cos(tw) - dy * Math.sin(tw), ny = dx * Math.sin(tw) + dy * Math.cos(tw), sx = cx + dx * far * (R() - 0.5) * 0.3, sy = cy + dy * far * (R() - 0.5) * 0.3;
      polys.push(cut(P, sx, sy, nx, ny), cut(P, sx, sy, -nx, -ny));
    }
    var dm = Math.hypot(w, hh);
    done.forEach(function (q) {
      var P = q[0], cx = q[1], cy = q[2], D0 = Math.hypot(cx - ox, cy - oy), del = 0.5 + 0.32 * D0 / dm + R() * 0.34 - 0.10 * cy / hh, ax = R() * 6.283, sp = (R() < 0.5 ? -1 : 1) * (1.5 + R() * 3.4), vz = (R() - 0.5) * 1.5;
      for (var i = 0; i < P.length; i++) {
        var a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d = Math.abs((b[0] - a[0]) * (cy - a[1]) - (b[1] - a[1]) * (cx - a[0])) / L;
        var tc = function (v) { return Math.hypot(v[0] - ox, v[1] - oy) / (dm * 2.4); };
        [[cx, cy, d], [a[0], a[1], 0], [b[0], b[1], 0]].forEach(function (v) { out.push(v[0], v[1], cx, cy, del, ax, sp, vz, v[2], tc(v)); });
      }
      if (R() < 0.75 && E.parts.length < 200) { var e = P[(R() * P.length) | 0], g = Math.min(E.total - 1, Math.max(0, Math.min(E.rows - 1, (e[1] / hh * E.rows) | 0) * E.cols + Math.max(0, Math.min(E.cols - 1, (e[0] / w * E.cols) | 0)))); if (!E.grid[g]) (E.late = E.late || []).push([del, e[0], e[1]]); }
    });
    return new Float32Array(out);
  }
  function melt(why) {
    var E = ev; if (!E || (phase !== 'freezing' && phase !== 'wiping')) return;
    phase = 'melting'; E.end = 'melt'; E.meltWhy = why; E.mt = 0; E.meltDone = false; E.queue = [];
    diag('таяние: ' + why + ' (очищено ' + Math.round(E.cleared / E.total * 100) + ' %)');
    releaseControl(E);
    if (!E.rm) for (var i = 0; i < (Math.min(E.W, E.H) >= 600 ? 16 : 10); i++) addDrop(E, E.R() * E.W, E.R() * E.H * 0.75, 2.6 + E.R() * 2.6);
    E.timers.push(setTimeout(function () { if (ev === E) finish(); }, E.rm ? 700 : CF.meltDurationMs + 900)); kick();
  }
  function drawEnd(E, dt) {
    var R = E.R; E.mt += dt; if (E.meltDone) return;
    if (E.end === 'crack') {
      while (E.late && E.late.length && E.late.some(function (q) { return q[0] <= E.mt; })) { E.late = E.late.filter(function (q) { if (q[0] > E.mt) return true; for (var i = 0; i < 2; i++) E.parts.push({ kind: 0, x: q[1], y: q[2], vx: (R() - 0.5) * 190, vy: -30 - R() * 130, size: 3 + 7 * R() * R(), rot: R() * 6.28, vr: (R() - 0.5) * 16, s: R(), a: 1, life: 1.1 }); return false; }); }
      E.ice.clear();
      E.ice.shards(E.mt); E.ice.points(dotsOf(E)); if (E.blur) E.blur.style.opacity = String(1 - sstep((E.mt - 0.42) / 0.4));
      if (E.mt > 2.9) E.meltDone = true;
    } else {
      var t = Math.min(1, E.mt / (E.rm ? 0.5 : CF.meltDurationMs / 1000));
      if (E.rm) { E.cG.style.opacity = String(1 - t); E.ice.view({ gt: E.gt }); } else { E.ice.view({ gt: E.gt, warm: E.opened ? 0 : 1, melt: Math.max(0.001, sstep(t) * 0.999), wet: 1 }); E.ice.points(dotsOf(E)); }
      if (E.blur) E.blur.style.opacity = String(1 - sstep(t / 0.6));
      if (t >= 1 && (E.rm || !E.drops.length || E.mt > CF.meltDurationMs / 1000 + 0.8)) E.meltDone = true;
    }
  }
  function finish() {
    var E = ev; if (!E) return;
    cleanup(E); phase = 'finished'; lastEnd = { how: 'finished', end: E.end, why: E.meltWhy, at: Date.now() };
    diag('событие завершено');
  }
  function abort(why, e) {   // аварийное снятие: семинар сразу доступен
    var E = ev;
    diag('аварийное снятие: ' + why, e);
    if (E) { try { cleanup(E); } catch (x) { /* продолжать */ } }
    try { Array.prototype.forEach.call(D.querySelectorAll('.fz-root'), function (n) { n.remove(); }); } catch (x) { /* нет */ }
    phase = 'aborted'; lastEnd = { how: 'aborted', why: why, at: Date.now() };
  }
  function cleanup(E) {   // идемпотентно: слой, холсты, таймеры, обработчики, блокировка, стили, координатор
    if (!E || E.cleaned) return; E.cleaned = true;
    if (E.raf) W.cancelAnimationFrame(E.raf); E.raf = 0;
    E.timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); E.timers = [];
    E.offs.forEach(function (f) { try { f(); } catch (x) { /* нет */ } }); E.offs = [];
    try { unlockPage(E); } catch (x) { /* продолжать */ }
    try { if (E.ice) E.ice.free(); } catch (x) { /* нет */ }
    if (E.root) E.root.remove();
    if (ev === E) ev = null;
    try { C.holdSnow && C.holdSnow(false); } catch (x) { /* нет */ }
    dropCss();
    C.events.release('frozen', DEMO || !E.mounted ? { quiet: false } : undefined);   // несостоявшийся старт — без паузы для других событий
  }

  /* ---------- окружение во время события ---------- */
  function watch() {   // раз в секунду: защитные пределы
    var E = ev; if (!E || D.hidden) return;
    if (!C.on()) { abort('оформление выключено'); return; }
    E.visSec++;
    if (phase === 'freezing' || phase === 'wiping') {
      if (Object.keys(E.ptrs).length) E.lastWipe = Date.now();
      if (Date.now() - E.lastWipe > CF.inactivitySec * 1000 && E.gt > CF.freezeDurationSec) melt('нет стирания ' + CF.inactivitySec + ' с');
      else if (E.visSec > CF.maxEventSec) melt('предельная длительность');
    }
    if ((phase === 'freezing' || (phase === 'melting' && !E.meltDone)) && !E.paused && Date.now() - E.lastFrame > 2000) {
      // браузер не присылает кадры (энергосбережение, панель в фоне), хотя вкладка «видима»: шаг по таймеру, а не аварийное снятие
      if (!E.timerDiag) { E.timerDiag = true; diag('кадры отрисовки не приходят — анимация идёт по таймеру'); }
      if (E.raf) { W.cancelAnimationFrame(E.raf); E.raf = 0; }
      E.timerStep = true; guard(frame)(performance.now());
    }
    if (phase === 'melting' && E.meltDone && Date.now() - (E.meltAt || 0) > 8000) finish();   // запасной выход, если таймер финала потерян
  }
  function onVis() {
    var E = ev; if (!E) return;
    if (D.hidden) {
      E.paused = true; E.hiddenAt = Date.now(); if (E.raf) { W.cancelAnimationFrame(E.raf); E.raf = 0; }
      E.ptrs = {}; C.events.renew && C.events.renew('frozen');
      return;
    }
    E.paused = false; E.lastTs = 0; E.lastFrame = Date.now();
    var away = Date.now() - (E.hiddenAt || Date.now());
    E.lastWipe += away;   // время в фоне не считается бездействием
    if ((phase === 'freezing' || phase === 'wiping') && (away > CF.hiddenResumeSec * 1000 || (C.events.lease && C.events.lease()))) melt('вкладка была скрыта');
    C.events.renew && C.events.renew('frozen');
    kick();
  }
  function onResize() {   // небольшие изменения (панель адреса Safari) — слой растягивается; поворот/крупные — безопасное завершение
    var E = ev; if (!E || !E.root) return;
    E.rect = null;
    var r = E.root.getBoundingClientRect();
    if (phase !== 'freezing' && phase !== 'wiping') return;
    var flip = (r.width > r.height) !== (E.W > E.H) && Math.abs(r.width - r.height) > 40;
    if (flip || Math.abs(r.width - E.W) > E.W * 0.2 || Math.abs(r.height - E.H) > E.H * 0.2) melt('поворот или изменение размера');
  }
  function onTheme() { if (ev && ev.root) ev.root.classList.toggle('fz-dark', C.isDark()); }   // цвет льда берётся из темы в каждом кадре; класс — для кнопки доступности

  /* =====================================================================
     5. Планировщик: сеанс, розыгрыш, задержка, частота
     ===================================================================== */
  var lastTick = Date.now(), busyStart = false, tickN = 0;
  function present() { return !D.hidden && ((D.hasFocus && D.hasFocus()) || Date.now() - lastAct < 120000); }
  function offNow() {   // оформление выключено: ожидающий запуск отменяется (один раз — таймеров вне оформления нет)
    update(function (st) { if (st.sess && st.sess.res === 'win' && !st.sess.done) { st.sess.res = 'off'; return st; } return null; });
    if (phase === 'scheduled') phase = 'idle';
  }
  function tick() {
    var now = Date.now(), dt = Math.min(Math.max(now - lastTick, 0), 2000) / 1000; lastTick = now; tickN++;
    if (ev || busyStart || DEMO) return;
    if (!C.on()) { offNow(); return; }
    if (!present()) return;
    var want = false, preload = false;
    update(function (st) {
      var s = st.sess, ch = false;
      if (!s || now - s.seen > CF.sessionGapMin * 60000 || s.seen > now + 6e4) { s = st.sess = { id: now.toString(36), seen: now, res: null, acc: 0, target: 0, done: false }; ch = true; }
      if (now - s.seen > 10000 || ch) { s.seen = now; ch = true; }
      if (!s.res && touchSeen && !C.reducedMotion()) {
        var bl = blocked(st, now);
        if (bl) s.res = bl;
        else if (drawRand() < PROB) { s.res = 'win'; s.target = DELAY_OVR !== null ? DELAY_OVR : CF.delayMinSec + drawRand() * (CF.delayMaxSec - CF.delayMinSec); }
        else s.res = 'lose';
        ch = true; diag('розыгрыш сеанса: ' + s.res);
      }
      if (s.res === 'win' && !s.done) {
        s.acc = Math.min(s.acc + dt, 1e6); s.seen = now; ch = true;
        if (s.acc >= s.target - 5) preload = true;
        if (s.acc >= s.target) want = true;
      }
      return ch ? st : null;
    }).then(function (st) {
      if (!ev) phase = st && st.sess && st.sess.res === 'win' && !st.sess.done ? 'scheduled' : 'idle';
      if (preload && cssState === 'none') loadCss();
      if (preload && !WARM && !ev) warmUp();
      if (want) tryStart();
    }, function (e) { diag('хранилище', e); });
  }
  function tryStart() {
    if (ev || busyStart) return;
    var why = unsafe(); if (why) { if (tickN % 10 === 0) diag('ждём безопасного момента: ' + why); return; }
    if (!cssOk()) { loadCss(); return; }
    busyStart = true;
    // RC3 (R-01): сначала общая блокировка события (одно на весь origin), затем свежая проверка частоты и безопасного момента,
    // затем монтаж; метка показа (раз за сезон) пишется ТОЛЬКО после успешного монтажа. Несостоявшийся старт лимит не расходует.
    acq('frozen', { onLost: function () { if (ev) melt('событие перехвачено'); } }).then(function (ok) {
      if (!ok) { busyStart = false; return; }
      var st = read(), s = st.sess;
      if (!s || s.res !== 'win' || s.done || blocked(st, Date.now()) || unsafe(true)) { busyStart = false; C.events.release('frozen', { quiet: false }); return; }
      begin('auto');
      if (!ev || !ev.mounted) { busyStart = false; return; }   // монтаж не удался: abort уже освободил координатор, метки показа нет
      update(function (st2) {
        var s2 = st2.sess; if (!s2 || s2.done) return null;
        st2.last = Date.now(); st2.season = C.seasonId(); s2.done = true; s2.res = 'shown'; return st2;   // факт показа — после старта
      }).then(function () { busyStart = false; }, function (e) { busyStart = false; diag('хранилище', e); });
    }, function (e) { busyStart = false; diag('координатор', e); });
  }
  function demoStart(opt) {   // только локально: без ожидания, розыгрыша и проверки устройства
    if (ev) return false;
    if (C.events.current && C.events.current !== 'frozen') return false;
    acq('frozen', { ignoreQuiet: true }).then(function (ok) {
      if (!ok) { diag('демо: координатор занят'); return; }
      loadCss(function (ok2) {
        if (!ok2) { C.events.release('frozen', { quiet: false }); abort('стили не загрузились'); return; }
        begin('demo', opt);
      });
    });
    return true;
  }

  /* ---------- демо-панель (только локально и только в демо-режиме) ---------- */

  function demoPanel() {}

  /* ---------- API для проверки (на публичном сайте — только чтение состояния) ---------- */
  var api = {
    state: function () {
      var s = read();
      return { phase: phase, device: device, page: PAGE_OK, demo: DEMO, test: TEST, local: LOCAL, store: !!STORE, key: KEY, locks: LOCKS, probability: PROB,
        session: s.sess ? { res: s.sess.res, acc: Math.round(s.sess.acc), target: Math.round(s.sess.target || 0), done: !!s.sess.done } : null,
        last: s.last || 0, shownSeason: s.season || 0, seasonId: C.seasonId(), touchSeen: touchSeen, unsafe: unsafe(), lastEnd: lastEnd,
        event: ev ? { mode: ev.mode, gt: +ev.gt.toFixed(2), cleared: +(ev.cleared / ev.total).toFixed(4), cells: ev.cleared, total: ev.total, W: ev.W, H: ev.H, dpr: +ev.dpr.toFixed(2), brush: Math.round(ev.br * 2), segs: ev.segN || 0, planMs: ev.planMs, buildMs: ev.buildMs, lowQ: !!ev.lowQ, end: ev.end || null, drops: ev.drops.length, rm: ev.rm, control: !ev.controlBack } : null,
        config: CF, diag: diagLog.slice() };
    },
    classify: classify, signals: signals
  };
  WT.frozen = api;

  /* ---------- запуск ---------- */
  function startModule() {
    if (!CF.enabled || !C.features.frozenSeminar || !PAGE_OK) { diag('модуль выключен или страница не подходит'); return; }
    if (!DEMO) {
      if (!device.ok) { diag('устройство не подходит: ' + device.why); return; }   // компьютер/ноутбук/неясно — ни обработчиков, ни записей
      if (!STORE) { diag('localStorage недоступен — автоматический запуск выключен'); return; }
      if (!W.PointerEvent || !W.requestAnimationFrame || !W.WebGL2RenderingContext) { diag('нет Pointer Events / WebGL 2 — не запускается'); return; }
    }
    var S = C.scope ? C.scope() : null;   // таймеры и обработчики — только пока оформление включено (IA-04)
    var listen = function (t, n, f, o) { if (S) S.listen(t, n, f, o); else t.addEventListener(n, f, o); };
    ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart', 'scroll'].forEach(function (n) {
      listen(D, n, function (e) {
        if (ev && ev.root && ev.root.contains(e.target)) return;
        lastAct = Date.now();
        if (n === 'pointerdown') { pointerDown = true; lastPtrType = e.pointerType || ''; if (e.pointerType === 'touch' && e.isTrusted) touchSeen = true; }
        if (n === 'touchstart' && e.isTrusted && !lastPtrType) lastPtrType = 'touch';
      }, { capture: true, passive: true });
    });
    ['pointerup', 'pointercancel', 'dragend', 'drop'].forEach(function (n) { listen(D, n, function () { pointerDown = false; lastAct = Date.now(); }, { capture: true, passive: true }); });
    listen(W, 'blur', function () { pointerDown = false; });
    listen(W, 'hashchange', function () { lastNav = Date.now(); });
    listen(W, 'popstate', function () { lastNav = Date.now(); });
    listen(W, 'pagehide', function () { if (ev) abort('уход со страницы'); warmDrop(); });          // bfcache: слой не переживает уход
    listen(W, 'pageshow', function (e) { if (e.persisted) { lastTick = Date.now(); if (ev) abort('возврат из bfcache'); } });   // начатое не запускается повторно
    C.events.on('theme', function () { try { onTheme(); } catch (e) { abort('смена темы', e); } });
    C.events.on('change', function () { if (!C.on()) { if (ev) abort('оформление выключено'); warmDrop(); if (!DEMO) offNow(); } });
    if (S) { S.every(tick, 1000); S.add(function () { lastTick = Date.now(); }); } else setInterval(tick, 1000);
    if (DEMO) { demoPanel(); if (AUTOSTART) setTimeout(function () { demoStart(); }, 1200); }
    if (DEMO) setTimeout(warmUp, 200);
    diag('готов: ' + (DEMO ? 'демо' : TEST ? 'проверка (тестовый ключ)' : 'рабочий режим') + ', устройство — ' + (device.ok ? device.kind + ' (' + device.os + ')' : 'нет'));
  }
  try { startModule(); } catch (e) { diag('модуль не запущен', e); }
})();
