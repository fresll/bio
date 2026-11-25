/* MAZUNIN / EDU — пасхалка «Замёрзший семинар» (Frozen Seminar) v1.0.
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только зимней оболочкой (winter-theme.js) на страницах seminar-N.html и seminar-N-route.html обоих курсов,
   если оформление включено (сезон 1.12–15.01, выбор посетителя), флаг WINTER_FEATURES.frozenSeminar = true и у устройства есть
   сенсорный ввод. Без сети, библиотек, звука, вибрации и телеметрии.

   Сценарий: по краям экрана растут морозные кристаллы, иней закрывает семинар; студент стирает его пальцем (прозрачные дорожки
   показывают живую страницу под слоем); после ~78 % очищенной площади остаток тает, стекают капли, звучит финальная реплика.
   Слой — Canvas 2D поверх DOM; страница под ним не меняется (ни перезагрузки, ни пересоздания интерактивов, ни смены адреса).

   Где работает: ТОЛЬКО смартфоны и планшеты с сенсорным экраном (iPhone, Android-смартфоны, iPad — в том числе в режиме
   настольного сайта, Android-планшеты). Компьютеры, ноутбуки (и с сенсорным экраном), внешние сенсорные мониторы и всё, что
   определяется неоднозначно, — никогда. Решение — по совокупности признаков (classify), плюс реальное касание пальцем на странице.

   Частота: один розыгрыш (8 %) на сеанс посещения семинаров (сеанс — до 30 мин без активности; общий для вкладок и обоих курсов),
   задержка 45–120 с активного видимого пребывания, не больше одного показа за скользящие 24 ч на браузер (localStorage
   'edu-frozen:v1' — только метки времени; ни имён, ни жестов, ни сети). Без надёжного localStorage — автоматического запуска нет.

   Локально (file://, localhost, адреса локальной сети; на edu.mazunin.science параметры игнорируются):
     ?frozen-demo=1      — демо: панель управления, мышь стирает как палец, проверка устройства не применяется, ключи 'edu-frozen-demo';
     ?frozen-autostart=1 — (с демо) начать сразу после загрузки;  ?frozen-seed=N — воспроизводимый узор;
     ?frozen-pause=3.5   — (с демо) остановить рост на 3,5-й секунде (кадр для скриншота);
     ?frozen-fault=throw|context|css|storage — (с демо) искусственный сбой: проверка аварийного снятия слоя;
     ?frozen-cfg=inactivitySec:3,… — (с демо или проверкой) короткие защитные пределы;
     ?frozen-test=1      — рабочий путь (устройство, сеанс, безопасный момент, частота) на отдельном ключе 'edu-frozen-test:v1';
                           ?frozen-p=1 и ?frozen-delay=3 — вероятность и задержка только для этой проверки. */
(function () {
  'use strict';
  var W = window, D = document;
  var WT = W.EDUWinter, C = WT && WT.ctx;
  if (!C || W.__eduFrozen) return;
  W.__eduFrozen = true;

  /* ---------- параметры (единый документированный конфиг; см. FROZEN.md) ---------- */
  var FROZEN_CONFIG = {
    enabled: true,            // главный выключатель модуля (вместе с WINTER_FEATURES.frozenSeminar)
    allowPhones: true,        // смартфоны
    allowTablets: true,       // планшеты (iPad, Android) — включены по решению автора
    probability: 0.08,        // вероятность на новый сеанс; допустимо 0.05–0.10 (вне диапазона — прижимается к границе)
    sessionGapMin: 30,        // сеанс заканчивается после 30 мин без активности на семинарах
    cooldownHours: 24,        // не больше одного фактического показа за скользящие 24 ч (обе дисциплины)
    delayMinSec: 45, delayMaxSec: 120,   // активное видимое пребывание после начала выбранного сеанса
    gestureQuietSec: 3,       // после последнего жеста — не раньше чем через 3 с
    freezeDurationSec: 6,     // рост инея (к 5–6-й секунде большая часть экрана закрыта)
    clearThreshold: 0.78,     // доля очищенной поверхности, после которой остаток тает
    meltDurationMs: 1400,     // таяние
    finalLineMs: 4500,        // финальная реплика (не блокирует занятие)
    inactivitySec: 40,        // без стирания 40 с видимого времени — лёд тает сам (защитный предел)
    maxEventSec: 150,         // предельная длительность события (видимое время)
    hiddenResumeSec: 60,      // если вкладка была скрыта дольше — лёд тает при возвращении
    brushShare: 0.2, brushMin: 66, brushMax: 112,   // диаметр «пальца», CSS px: 20 % короткой стороны экрана в пределах
    maxDpr: 2, maxCanvasPx: 2.6e6                    // предел плотности и площади холста (производительность)
  };
  var LINES = {
    hint: 'Бр-р-р! Семинар замёрз. Протрите экран пальцем!',
    fin: 'Ну вот, теперь можно продолжать. Не забывайте, что скорость ферментативных реакций зависит от температуры!',
    unfreeze: 'Разморозить экран', meter: 'Очищено'
  };

  /* ---------- локальный режим проверки ---------- */
  function param(n) { try { return new URLSearchParams(location.search).get(n); } catch (e) { return null; } }
  function sget(k) { try { return W.sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { if (v === null) W.sessionStorage.removeItem(k); else W.sessionStorage.setItem(k, v); } catch (e) { /* нет */ } }
  var LOCAL = location.protocol === 'file:' ||
    /^(localhost|127\.0\.0\.1|\[::1\]|[^.]+\.localhost|.+\.test|10(\.\d+){3}|192\.168(\.\d+){2}|172\.(1[6-9]|2\d|3[01])(\.\d+){2})$/.test(location.hostname);
  var DEMO = false, TEST = false, SEED = null, FAULT = null, PAUSE_AT = null, AUTOSTART = false, P_OVR = null, DELAY_OVR = null;
  if (LOCAL) {
    var pd = param('frozen-demo'); if (pd === '1' || pd === '0') sset('edu-frozen-demo', pd === '1' ? '1' : null);
    DEMO = sget('edu-frozen-demo') === '1';
    TEST = !DEMO && param('frozen-test') === '1';
    var ps = param('frozen-seed'); if (ps && /^\d{1,9}$/.test(ps)) SEED = +ps;
    if (DEMO) {
      FAULT = param('frozen-fault');
      var pp = parseFloat(param('frozen-pause')); if (pp >= 0 && pp < 30) PAUSE_AT = pp;
      AUTOSTART = param('frozen-autostart') === '1';
    }
    if (TEST) {
      FAULT = param('frozen-fault');
      var pr = parseFloat(param('frozen-p')); if (pr >= 0 && pr <= 1) P_OVR = pr;
      var dl = parseFloat(param('frozen-delay')); if (dl >= 0 && dl <= 600) DELAY_OVR = dl;
    }
  }
  var CF = FROZEN_CONFIG;
  if (LOCAL && (DEMO || TEST) && param('frozen-cfg')) {   // только локальная проверка: короткие пределы, например frozen-cfg=inactivitySec:3,hiddenResumeSec:2
    param('frozen-cfg').split(',').forEach(function (kv) { var m = /^(\w+):([\d.]+)$/.exec(kv); if (m && typeof CF[m[1]] === 'number') CF[m[1]] = +m[2]; });
  }
  var PROB = P_OVR !== null ? P_OVR : Math.min(0.10, Math.max(0.05, +CF.probability || 0.08));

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
  var SEM12 = /^seminar-12(?:-route)?(?:\.html)?$/.test(C.pageName());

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
    var s = st.sess;
    if (s && !(typeof s.seen === 'number' && typeof s.acc === 'number')) st.sess = null;
    return st;
  }
  function write(st) { var v = JSON.stringify(st); try { if (STORE) STORE.setItem(KEY, v); else mem[KEY] = v; } catch (e) { mem[KEY] = v; diag('запись в хранилище не удалась', e); } }
  var LOCKS = !!(STORE && W.navigator && navigator.locks && navigator.locks.request);
  var chain = Promise.resolve();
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
    if (!SEM12) return false;   // Гринч появляется только на семинаре № 12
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
      cssLink = D.createElement('link'); cssLink.rel = 'stylesheet'; cssLink.href = C.base + 'frozen-seminar.css';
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
     4. Иней: процедурная генерация (seed), рост, стирание, таяние
     ===================================================================== */
  function makeNoise(seed) {
    function h(ix, iy) { var n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + seed) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
    function v(x, y) {
      var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      var a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    }
    return { h: h, v: v };
  }
  function sstep(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function canvas(w, h) { var c = D.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function free(c) { if (c) { c.width = 1; c.height = 1; } }

  var PAL = {   // halo — мягкий ореол (иней «светится» вокруг ветви), under — тонкая тень для объёма, line — сама ветвь
    light: { c1: [250, 252, 254], c2: [170, 192, 211], a: 1, spark: [255, 255, 255], speck: [128, 156, 182],
      halo: 'rgba(255,255,255,0.26)', haloW: 3.4, under: 'rgba(36,74,108,0.2)', underW: 0.5, dx: 0.5, dy: 0.7, line: 'rgba(255,255,255,0.92)', dot: 'rgba(255,255,255,1)' },
    dark: { c1: [168, 194, 220], c2: [40, 60, 92], a: 0.95, spark: [236, 246, 255], speck: [24, 38, 62],
      halo: 'rgba(140,196,255,0.12)', haloW: 3.8, under: 'rgba(4,12,26,0.35)', underW: 0.5, dx: 0.5, dy: 0.7, line: 'rgba(212,232,255,0.86)', dot: 'rgba(236,246,255,0.95)' }
  };

  var ev = null;   // текущее событие (всё его состояние — здесь; cleanup обнуляет)
  var phase = 'idle', lastEnd = null;   // idle → scheduled → freezing → wiping → melting → finished; aborted

  function buildFrost(E) {
    var Wc = E.W, Hc = E.H, half = Math.min(Wc, Hc) / 2, R = mulberry(E.seed), N = makeNoise(E.seed | 0);
    var rnd = function (a, b) { return a + R() * (b - a); };
    var F = CF.freezeDurationSec, tablet = Math.min(Wc, Hc) >= 600, sc = tablet ? 1.25 : 1;
    var o = []; for (var i = 0; i < 12; i++) o.push(R() * 1000);
    var cd = [rnd(0, 0.75), rnd(0, 0.75), rnd(0, 0.75), rnd(0, 0.75)];   // углы: небольшие различия в начале роста
    var vF = half / (F * 0.62);
    var nuclei = [], nn = tablet ? 3 : 2;
    for (var k = 0; k < nn; k++) nuclei.push({ x: Wc * rnd(0.22, 0.78), y: Hc * rnd(0.22, 0.78), t: rnd(1.4, 2.6), v: vF * 0.7 });
    function T(x, y) {   // время прихода фронта инея в точку, с
      var u = x / Wc, w = y / Hc;
      var es = cd[0] * (1 - u) * (1 - w) + cd[1] * u * (1 - w) + cd[2] * (1 - u) * w + cd[3] * u * w;
      var e = Math.max(0, Math.min(x, y, Wc - x, Hc - y));
      var t = es + e / vF * (0.8 + 0.5 * N.v(x * 0.012 + o[8], y * 0.012 + o[9]));
      for (var j = 0; j < nuclei.length; j++) { var q = nuclei[j]; t = Math.min(t, q.t + Math.hypot(x - q.x, y - q.y) / q.v); }
      return t;
    }
    E.T = T;

    /* дендриты: перистые «папоротники» от краёв, ветвление под ~60°, редкие шестилучевые центры */
    var X0 = [], Y0 = [], X1 = [], Y1 = [], WD = [], BT = [], DOTS = [];
    function seg(x0, y0, x1, y1, w, b) { X0.push(x0); Y0.push(y0); X1.push(x1); Y1.push(y1); WD.push(w); BT.push(b); }
    /* перистая ветвь: ствол с частыми короткими иглами по обе стороны (~60°), иглы длинных боковых — со своими иголками */
    function fern(x, y, a, L, w, t0, v, depth) {
      var s = 0, px = x, py = y, curv = rnd(-0.01, 0.01), gap = depth === 0 ? rnd(2.6, 3.8) : rnd(2.4, 3.2), next = gap * rnd(0.5, 1.5);
      var flip = R() < 0.5 ? 1 : -1, both = R() < (depth ? 0.5 : 0.85), ang = rnd(0.82, 1.06), forked = depth > 0 || R() > 0.4;
      var sideK = depth === 0 ? rnd(0.12, 0.22) : rnd(0.28, 0.4);
      while (s < L) {
        var st = 3; a += curv + (R() - 0.5) * 0.07;
        var nx = px + Math.cos(a) * st, ny = py + Math.sin(a) * st; s += st;
        var f = s / L, ww = w * (1 - 0.55 * f), tb = t0 + s / v;
        seg(px, py, nx, ny, ww, tb);
        if (depth < 2 && s >= next && f < 0.95) {
          var sl = Math.min(L * sideK, depth === 0 ? 32 : 1e9) * Math.pow(1 - f, 0.6) * rnd(0.5, 1.1);
          if (depth === 1 && sl < 2.2) sl = 0;
          if (sl > 1.8) {
            var aj = ang + rnd(-0.1, 0.1);
            fern(nx, ny, a + flip * aj, sl, ww * 0.62, tb + 0.04, v * 0.8, sl > 12 ? depth + 1 : 2);
            if (both) fern(nx, ny, a - flip * aj, sl * rnd(0.75, 1.05), ww * 0.62, tb + 0.05, v * 0.8, sl > 12 ? depth + 1 : 2);
          }
          if (!both) flip = -flip;
          next += gap * rnd(0.7, 1.35);
        }
        if (!forked && f > 0.25 && f < 0.7 && R() < 0.05) { forked = true; fern(nx, ny, a + (R() < 0.5 ? 1 : -1) * rnd(0.35, 0.55), (L - s) * rnd(0.55, 0.85), ww, tb + 0.04, v, 0); }
        px = nx; py = ny;
      }
      if (depth === 0) DOTS.push([px, py, t0 + L / v]);
    }
    var sides = [[0, 0, Wc, 0, 0, 1], [Wc, 0, Wc, Hc, -1, 0], [Wc, Hc, 0, Hc, 0, -1], [0, Hc, 0, 0, 1, 0]];
    sides.forEach(function (sd) {
      var len = Math.hypot(sd[2] - sd[0], sd[3] - sd[1]), p = rnd(2, 14);
      while (p < len) {
        var u = p / len, x = sd[0] + (sd[2] - sd[0]) * u, y = sd[1] + (sd[3] - sd[1]) * u, nx = sd[4], ny = sd[5];
        var corner = Math.min(p, len - p) < 70, base = Math.atan2(ny, nx);
        if (corner) base += (p < len / 2 ? 1 : -1) * (sd[4] ? -1 : 1) * 0.0 + (p < len / 2 ? -1 : 1) * 0.55 * Math.sign(sd[4] || sd[5]) * (sd[4] ? 1 : -1);
        var Lmax = Math.min(half * 0.9, 300), a = base + rnd(-0.6, 0.6), L = 30 + (Lmax - 30) * Math.pow(R(), 1.5);
        var inset = rnd(-10, 1);
        fern(x + nx * inset, y + ny * inset, a, L, rnd(0.95, 1.3) * sc, T(x, y), vF * rnd(0.9, 1.3), 0);
        p += (corner ? 0.75 : 1) * rnd(26, 60) * (tablet ? 1.6 : 1);   // на планшете ветви крупнее и реже: столько же работы на кадр
      }
    });
    nuclei.forEach(function (q) {   // локальные центры: 3–5 неравных перистых лучей (не «снежинка»)
      var a0 = R() * Math.PI * 2, k = 3 + ((R() * 3) | 0);
      for (var r = 0; r < k; r++) fern(q.x, q.y, a0 + r * (Math.PI * 2 / k) + rnd(-0.35, 0.35), rnd(30, 90) * sc, rnd(0.9, 1.2) * sc, q.t, q.v * rnd(0.8, 1.25), 0);
    });
    var n = X0.length, idx = new Uint32Array(n); for (var q2 = 0; q2 < n; q2++) idx[q2] = q2;
    idx.sort(function (a, b) { return BT[a] - BT[b]; });
    E.segs = { x0: X0, y0: Y0, x1: X1, y1: Y1, w: WD, b: BT, order: idx, n: n, pos: 0 };
    DOTS.sort(function (a, b) { return a[2] - b[2]; }); E.dots = DOTS; E.dotPos = 0;

    /* иней: пятна маски роста (идут за фронтом с отставанием) */
    var ST = [], step = 20 * sc;
    for (var y = -step / 2; y < Hc + step; y += step) for (var x = -step / 2; x < Wc + step; x += step) {
      var sx = x + rnd(-step / 2, step / 2), sy = y + rnd(-step / 2, step / 2), e2 = Math.max(0, Math.min(sx, sy, Wc - sx, Hc - sy)) / half;
      var rr = rnd(16, 30) * sc * (1 + 0.5 * (1 - Math.min(1, e2))), b2 = T(Math.max(0, Math.min(Wc, sx)), Math.max(0, Math.min(Hc, sy))) + 0.8 + rnd(0, 0.5);
      ST.push([sx, sy, rr, b2, 0.28], [sx, sy, rr, b2 + 0.25, 0.28]);
    }
    for (var s2 = 0; s2 < n; s2 += 23) ST.push([X1[s2], Y1[s2], rnd(9, 17) * sc, BT[s2] + 0.4, 0.4]);   // иней собирается вдоль ветвей
    ST.sort(function (a, b) { return a[3] - b[3]; }); E.stamps = ST; E.stampPos = 0;
  }

  /* текстура итогового инея (по пикселю CSS, кусками по ~6 мс за кадр) */
  function rimeJob(E, dark) {
    var Wc = E.W, Hc = E.H, half = Math.min(Wc, Hc) / 2, N = makeNoise((E.seed * 31 + 7) | 0), pal = dark ? PAL.dark : PAL.light;
    var c = canvas(Wc, Hc), g = c.getContext('2d'), img = g.createImageData(Wc, Hc), d = img.data, y = 0;
    var o = []; var R = mulberry(E.seed + 99); for (var i = 0; i < 12; i++) o.push(R() * 1000);
    return {
      canvas: c, ms: 0,
      run: function (budget) {   // true — готово
        var t0 = performance.now();
        while (y < Hc) {
          for (var x = 0; x < Wc; x++) {
            var e = Math.min(x, y, Wc - 1 - x, Hc - 1 - y), sd = sstep(e / half);
            var n1 = N.v(x * 0.0068 + o[0], y * 0.0068 + o[1]);
            var n2 = 0.55 * N.v(x * 0.035 + o[2], y * 0.035 + o[3]) + 0.45 * N.v(x * 0.09 + o[4], y * 0.09 + o[5]);
            /* изморось: короткие иглы по трём осям кристаллической решётки (0°, 60°, 120°) */
            var u1 = 0.5 * x + 0.866 * y, w1 = 0.5 * y - 0.866 * x, u2 = 0.5 * x - 0.866 * y, w2 = 0.5 * y + 0.866 * x;
            var nd = Math.max(N.v(x * 0.45 + o[6], y * 0.065 + o[7]), N.v(u1 * 0.45 + o[8], w1 * 0.065), N.v(u2 * 0.45 + o[10], w2 * 0.065 + o[11]));
            var na = 0.4 + 0.6 * N.v(x * 0.012 + o[9], y * 0.012 + o[1]);
            var gr = N.h(x, y + 7919);
            var a = 0.97 - 0.13 * sd + 0.22 * (n1 - 0.5) + 0.1 * (n2 - 0.5) + 0.12 * (nd - 0.62) * na + 0.05 * (gr - 0.5);
            a = (a < 0.62 ? 0.62 : a > 0.985 ? 0.985 : a) * pal.a;
            var t = 0.45 + 0.9 * (n2 - 0.5) + 1.1 * (nd - 0.6) * na + 0.25 * (n1 - 0.5) + 0.3 * (gr - 0.5); t = t < 0 ? 0 : t > 1 ? 1 : t;
            var k = (gr - 0.5) * 18, p = (y * Wc + x) * 4;
            if (gr > 0.9986 && a > 0.6) { d[p] = pal.spark[0]; d[p + 1] = pal.spark[1]; d[p + 2] = pal.spark[2]; d[p + 3] = 255; continue; }
            if (gr < 0.0016) { d[p] = pal.speck[0]; d[p + 1] = pal.speck[1]; d[p + 2] = pal.speck[2]; d[p + 3] = a * 235; continue; }
            d[p] = pal.c2[0] + (pal.c1[0] - pal.c2[0]) * t + k; d[p + 1] = pal.c2[1] + (pal.c1[1] - pal.c2[1]) * t + k; d[p + 2] = pal.c2[2] + (pal.c1[2] - pal.c2[2]) * t + k * 0.6;
            d[p + 3] = a * 255;
          }
          y++;
          if (budget && performance.now() - t0 > budget) { this.ms += performance.now() - t0; return false; }
        }
        g.putImageData(img, 0, 0); img = null; this.ms += performance.now() - t0; return true;
      }
    };
  }

  function blob(r, seed) {   // мягкое пятно для маски роста (альфа)
    var s = Math.ceil(r * 2) + 2, c = canvas(s, s), g = c.getContext('2d'), R = mulberry(seed), cx = s / 2;
    var gr = g.createRadialGradient(cx, cx, 0, cx, cx, r);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath();
    for (var k = 0; k <= 24; k++) { var a = k / 24 * Math.PI * 2, rr = r * (0.82 + R() * 0.18); g.lineTo(cx + Math.cos(a) * rr, cx + Math.sin(a) * rr); }
    g.fill(); return c;
  }
  function brush(r, seed) {   // «палец»: чистая середина, мягкий неровный край
    var s = Math.ceil(r * 2) + 2, c = canvas(s, s), g = c.getContext('2d'), img = g.createImageData(s, s), d = img.data, R = mulberry(seed), cx = s / 2;
    var p1 = R() * 6.28, p2 = R() * 6.28, p3 = R() * 6.28;
    for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) {
      var dx = x + 0.5 - cx, dy = y + 0.5 - cx, th = Math.atan2(dy, dx);
      var rm = 1 - 0.06 * (1 + Math.sin(2 * th + p1)) - 0.035 * (1 + Math.sin(5 * th + p2)) - 0.02 * (1 + Math.sin(11 * th + p3));
      var q = Math.sqrt(dx * dx + dy * dy) / (r * rm), a = q < 0.42 ? 1 : q < 1 ? Math.pow(1 - sstep((q - 0.42) / 0.58), 1.5) : 0;
      d[(y * s + x) * 4 + 3] = a * 255;
    }
    g.putImageData(img, 0, 0); return c;
  }

  /* ---------- построение слоя ---------- */
  function h(tag, cls, attrs, text) {
    var el = D.createElement(tag); if (cls) el.className = cls;
    if (attrs) for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (text != null) el.textContent = text; return el;
  }
  var CRYSTAL = '<svg viewBox="-12 -12 24 24" width="18" height="18" aria-hidden="true" focusable="false"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round">' +
    [0, 60, 120].map(function (a) { return '<g transform="rotate(' + a + ')"><path d="M0-10V10M0-6l-3-3M0-6l3-3M0 6l-3 3M0 6l3 3"/></g>'; }).join('') + '</g></svg>';

  function begin(mode, opt) {
    var E = ev = { mode: mode, t0: Date.now(), seed: (opt && opt.seed) || SEED || ((cryptoRand() * 2147483647) | 0), gt: 0, visSec: 0, lastWipe: Date.now(),
      ptrs: {}, queue: [], cleared: 0, wipeLen: 0, wiped: false, dirty: true, raf: 0, lastTs: 0, lastFrame: Date.now(), timers: [], offs: [], rm: C.reducedMotion() || !!(opt && opt.static) };
    phase = 'freezing';
    try {
      if (FAULT === 'throw') throw new Error('искусственный сбой (frozen-fault=throw)');
      C.holdSnow && C.holdSnow(true);
      var root = E.root = h('div', 'fz-root' + (C.isDark() ? ' fz-dark' : '') + (E.rm ? ' fz-rm' : ''), { 'data-frozen': mode });
      D.body.appendChild(root);
      var rect = root.getBoundingClientRect();
      E.W = Math.max(1, Math.round(rect.width)); E.H = Math.max(1, Math.round(rect.height));
      if (E.W < 200 || E.H < 200) throw new Error('слишком маленькая область');
      var dpr = Math.min(W.devicePixelRatio || 1, CF.maxDpr);
      if (E.W * E.H * dpr * dpr > CF.maxCanvasPx) dpr = Math.max(0.75, Math.sqrt(CF.maxCanvasPx / (E.W * E.H)));
      E.dpr = dpr; E.cw = Math.round(E.W * dpr); E.ch = Math.round(E.H * dpr);
      E.cR = canvas(E.W, E.H); E.cD = canvas(E.cw, E.ch);   // иней — в CSS-пикселях (текстура и так рассчитана в них), ветви — в пикселях устройства E.cR.className = 'fz-cv fz-rime'; E.cD.className = 'fz-cv fz-dend';
      [E.cR, E.cD].forEach(function (c) { c.setAttribute('aria-hidden', 'true'); root.appendChild(c); });
      E.gR = E.cR.getContext('2d'); E.gD = E.cD.getContext('2d');
      if (!E.gR || !E.gD || FAULT === 'context') throw new Error('Canvas 2D недоступен');
      E.Dfull = canvas(E.cw, E.ch); E.gF = E.Dfull.getContext('2d');
      E.Mg = canvas(E.W / 2, E.H / 2); E.gM = E.Mg.getContext('2d');
      E.Wm = canvas(E.W, E.H); E.gW = E.Wm.getContext('2d');
      [E.cR, E.cD].forEach(function (c) { c.addEventListener('contextlost', function () { abort('потерян контекст Canvas'); }); });
      var tb0 = performance.now(); buildFrost(E); E.buildMs = Math.round(performance.now() - tb0);
      E.rime = rimeJob(E, C.isDark()); E.rimeReady = false;
      var bd = Math.max(CF.brushMin, Math.min(CF.brushMax, Math.min(E.W, E.H) * CF.brushShare));
      E.br = bd / 2;
      E.brushes = [0, 1, 2, 3].map(function (i) { return brush(E.br * dpr, E.seed + 11 + i); });
      E.brushesW = [0, 1, 2, 3].map(function (i) { return brush(E.br, E.seed + 11 + i); });
      E.blobs = [0, 1, 2].map(function (i) { return blob(32, E.seed + 51 + i); });
      E.cols = 48; E.rows = Math.max(24, Math.round(48 * E.H / E.W)); E.grid = new Uint8Array(E.cols * E.rows); E.total = E.cols * E.rows;

      /* интерфейс: захват касаний, подсказка, индикатор, кнопка, реплика */
      var cap = E.cap = h('div', 'fz-capture', { 'aria-hidden': 'true' });
      root.appendChild(cap);
      E.hint = h('div', 'fz-hint', { role: 'status', 'aria-live': 'polite' });
      E.hint.innerHTML = CRYSTAL; E.hint.appendChild(h('span', null, null, ''));
      root.appendChild(E.hint);
      E.meter = h('div', 'fz-meter', { role: 'progressbar', 'aria-label': LINES.meter, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0' });
      E.meter.appendChild(h('span', 'fz-meter-l', { 'aria-hidden': 'true' }, LINES.meter));
      var bar = h('span', 'fz-meter-bar', { 'aria-hidden': 'true' }); E.fill = h('i'); bar.appendChild(E.fill); E.meter.appendChild(bar);
      E.pct = h('span', 'fz-meter-p', { 'aria-hidden': 'true' }, '0 %'); E.meter.appendChild(E.pct);
      root.appendChild(E.meter);
      E.btn = h('button', 'fz-btn', { type: 'button' }, LINES.unfreeze);
      root.appendChild(E.btn);
      on(E.btn, 'click', function () { melt('кнопка'); });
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
      E.timers.push(setInterval(guard(watch), 1000));
      E.timers.push(setInterval(function () { C.events.renew && C.events.renew('frozen'); }, 10000));
      if (E.rm) {   // статический вариант: без роста кристаллов и частиц
        while (!E.rime.run(0)) { /* целиком */ }
        E.rimeReady = true; E.gt = CF.freezeDurationSec + 1;
      }
      kick();
      diag('старт (' + mode + (E.rm ? ', статический' : '') + ', seed ' + E.seed + ', ' + E.W + '×' + E.H + ' @' + dpr.toFixed(2) + ', ветвей ' + E.segs.n + ')');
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
  function onDown(e) {
    var E = ev; if (!E || (phase !== 'freezing' && phase !== 'wiping')) return;
    if (!accept(e)) return;
    e.preventDefault(); E.hadPtr = true;
    try { E.cap.setPointerCapture(e.pointerId); } catch (x) { /* не критично */ }
    var p = pt(e); E.ptrs[e.pointerId] = p; E.queue.push([p.x, p.y, p.x, p.y]); E.lastWipe = Date.now(); kick();
  }
  function onMove(e) {
    var E = ev; if (!E) return; var last = E.ptrs[e.pointerId]; if (!last) return;
    e.preventDefault();
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (!list || !list.length) list = [e];
    for (var i = 0; i < list.length; i++) { var p = pt(list[i]); E.queue.push([last.x, last.y, p.x, p.y]); last = p; }
    E.ptrs[e.pointerId] = last; E.lastWipe = Date.now(); kick();
  }
  function onUp(e) {
    var E = ev; if (!E) return; delete E.ptrs[e.pointerId];
    if (E.waitUp && !Object.keys(E.ptrs).length) { var f = E.waitUp; E.waitUp = null; f(); }
  }
  function onKey(e) {
    if (!ev || ev.controlBack) return;
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); melt('Escape'); return; }
    if (/^(PageUp|PageDown|Home|End|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.key) || (e.key === ' ' && e.target !== ev.btn)) e.preventDefault();   // страница под льдом не прокручивается
  }
  function wipeSeg(E, ax, ay, bx, by) {   // нормализованные координаты → штампы кисти + клетки сетки
    var x0 = ax * E.W, y0 = ay * E.H, x1 = bx * E.W, y1 = by * E.H, L = Math.hypot(x1 - x0, y1 - y0), step = E.br * 0.22, n = Math.max(1, Math.ceil(L / step));
    E.wipeLen += L;
    var dp = E.dpr, sR = E.brushes[0].width, sW = E.brushesW[0].width;
    E.gR.globalCompositeOperation = E.gD.globalCompositeOperation = 'destination-out';
    for (var i = (L ? 1 : 0); i <= n; i++) {
      var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, k = (i + (x | 0)) & 3;
      E.gR.drawImage(E.brushesW[k], x - sW / 2, y - sW / 2);
      E.gD.drawImage(E.brushes[k], x * dp - sR / 2, y * dp - sR / 2);
      E.gW.drawImage(E.brushesW[k], x - sW / 2, y - sW / 2);
    }
    E.gR.globalCompositeOperation = E.gD.globalCompositeOperation = 'source-over';
    E.wiped = true;
    /* сетка: клетки, центр которых ближе 0,72 радиуса кисти к отрезку (повтор по старому следу ничего не добавляет) */
    var cw = E.W / E.cols, chh = E.H / E.rows, rr = E.br * 0.72, r2 = rr * rr;
    var c0 = Math.max(0, Math.floor((Math.min(x0, x1) - rr) / cw)), c1 = Math.min(E.cols - 1, Math.floor((Math.max(x0, x1) + rr) / cw));
    var q0 = Math.max(0, Math.floor((Math.min(y0, y1) - rr) / chh)), q1 = Math.min(E.rows - 1, Math.floor((Math.max(y0, y1) + rr) / chh));
    var vx = x1 - x0, vy = y1 - y0, vv = vx * vx + vy * vy;
    for (var q = q0; q <= q1; q++) for (var c = c0; c <= c1; c++) {
      var id = q * E.cols + c; if (E.grid[id]) continue;
      var px = (c + 0.5) * cw, py = (q + 0.5) * chh, t = vv ? ((px - x0) * vx + (py - y0) * vy) / vv : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      var dx = px - (x0 + vx * t), dy = py - (y0 + vy * t);
      if (dx * dx + dy * dy <= r2) { E.grid[id] = 1; E.cleared++; }
    }
  }

  /* ---------- кадр ---------- */
  function kick() { if (ev && !ev.raf && !D.hidden && !ev.paused) ev.raf = W.requestAnimationFrame(guard(frame)); }
  function frame(ts) {
    var E = ev; if (!E) return; E.raf = 0;
    var dt = E.lastTs ? Math.min(ts - E.lastTs, E.timerStep ? 1000 : 50) / 1000 : 1 / 60; E.lastTs = ts; E.lastFrame = Date.now(); var byTimer = E.timerStep; E.timerStep = false;
    var F = CF.freezeDurationSec, growing = phase === 'freezing';
    if (growing) {
      if (!E.rimeReady) E.rimeReady = E.rime.run(byTimer ? 60 : 6);
      var cap = PAUSE_AT !== null ? PAUSE_AT : 1e9;
      if (!E.rimeReady) cap = Math.min(cap, 0.7);          // текстура ещё считается: кристаллы у краёв подождут
      E.gt = Math.min(E.gt + dt, cap);
      grow(E);
      if (E.gt >= F + 0.9) { finishGrowth(E); growing = false; }
    }
    if (E.queue.length && (phase === 'freezing' || phase === 'wiping')) {
      var q = E.queue; E.queue = [];
      for (var i = 0; i < q.length; i++) wipeSeg(E, q[i][0], q[i][1], q[i][2], q[i][3]);
      E.dirty = true; E.queueHad = true;
    } else E.queueHad = false;
    E.fc = (E.fc || 0) + 1;
    if (growing && E.dirty && (E.wiped && E.queueHad || E.fc % 2 === 0 || E.dendDirty)) composite(E);   // рост инея — ~30 Гц, стирание — каждый кадр
    ui(E);
    if ((phase === 'freezing' || phase === 'wiping') && E.cleared / E.total >= CF.clearThreshold) melt('очищено');
    if (phase === 'melting' && !E.meltDone) meltStep(E, dt);
    if (ev === E && (phase === 'freezing' || E.queue.length || (phase === 'melting' && !E.meltDone))) kick();
  }
  function grow(E) {
    var S = E.segs, t = E.gt, from = S.pos, pal = C.isDark() ? PAL.dark : PAL.light;
    while (S.pos < S.n && S.b[S.order[S.pos]] <= t) S.pos++;
    if (S.pos > from) { strokeSegs(E, from, S.pos, pal, [E.gF].concat(E.wiped ? [] : [E.gD])); if (E.wiped) E.dendDirty = true; E.dirty = true; }
    var dots = E.dots, g;
    while (E.dotPos < dots.length && dots[E.dotPos][2] <= t) {
      var dd = dots[E.dotPos++];
      [E.gF].concat(E.wiped ? [] : [E.gD]).forEach(function (gg) { gg.setTransform(E.dpr, 0, 0, E.dpr, 0, 0); gg.fillStyle = pal.dot; gg.beginPath(); gg.arc(dd[0], dd[1], 1.1, 0, 7); gg.fill(); gg.setTransform(1, 0, 0, 1, 0, 0); });
      E.dirty = true;
    }
    var ST = E.stamps, gm = E.gM; gm.setTransform(0.5, 0, 0, 0.5, 0, 0);
    while (E.stampPos < ST.length && ST[E.stampPos][3] <= t) {
      var s = ST[E.stampPos++], b = E.blobs[E.stampPos % 3], k = s[2] / 32;
      gm.globalAlpha = s[4]; gm.drawImage(b, s[0] - b.width * k / 2, s[1] - b.height * k / 2, b.width * k, b.height * k); E.dirty = true;
    }
    if (t > CF.freezeDurationSec) { gm.globalAlpha = 0.08; gm.fillStyle = '#000'; gm.fillRect(0, 0, E.W, E.H); E.dirty = true; }   // дозаполнение
    gm.globalAlpha = 1; gm.setTransform(1, 0, 0, 1, 0, 0);
  }
  function strokeSegs(E, a, b, pal, ctxs) {
    var S = E.segs, paths = [new Path2D(), new Path2D(), new Path2D()], widths = [1.15, 0.75, 0.5];
    for (var i = a; i < b; i++) {
      var j = S.order[i], w = S.w[j], k = w > 0.85 ? 0 : w > 0.55 ? 1 : 2;
      paths[k].moveTo(S.x0[j], S.y0[j]); paths[k].lineTo(S.x1[j], S.y1[j]);
    }
    ctxs.forEach(function (g) {
      g.save(); g.setTransform(E.dpr, 0, 0, E.dpr, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = pal.halo;
      for (var k0 = 0; k0 < 3; k0++) { g.lineWidth = widths[k0] + pal.haloW * (k0 ? 0.7 : 1); g.stroke(paths[k0]); }
      g.strokeStyle = pal.under;
      for (var k = 0; k < 3; k++) { g.lineWidth = widths[k] + pal.underW; g.translate(pal.dx, pal.dy); g.stroke(paths[k]); g.translate(-pal.dx, -pal.dy); }
      g.strokeStyle = pal.line;
      for (var k2 = 0; k2 < 3; k2++) { g.lineWidth = widths[k2]; g.stroke(paths[k2]); }
      g.restore();
    });
  }
  function composite(E) {   // иней = текстура ∩ маска роста − стёртое; ветви = все ветви − стёртое
    E.dirty = false;
    var g = E.gR;
    g.globalCompositeOperation = 'copy';
    if (E.rimeReady) g.drawImage(E.rime.canvas, 0, 0); else g.clearRect(0, 0, E.W, E.H);
    if (E.rimeReady) {
      g.globalCompositeOperation = 'destination-in'; g.drawImage(E.Mg, 0, 0, E.W, E.H);
      if (E.wiped) { g.globalCompositeOperation = 'destination-out'; g.drawImage(E.Wm, 0, 0); }
    }
    g.globalCompositeOperation = 'source-over';
    if (E.wiped && E.dendDirty) {   // новые ветви появились после начала стирания: пересобрать слой ветвей
      var d = E.gD; d.globalCompositeOperation = 'copy'; d.drawImage(E.Dfull, 0, 0);
      d.globalCompositeOperation = 'destination-out'; d.drawImage(E.Wm, 0, 0, E.cw, E.ch); d.globalCompositeOperation = 'source-over';
      E.dendDirty = false;
    }
  }
  function finishGrowth(E) {
    E.gM.setTransform(1, 0, 0, 1, 0, 0); E.gM.globalAlpha = 1; E.gM.fillStyle = '#000'; E.gM.fillRect(0, 0, E.Mg.width, E.Mg.height);
    E.dirty = true; composite(E);
    if (phase === 'freezing') phase = 'wiping';
  }
  function ui(E) {
    var g = E.gt, frac = E.cleared / E.total;
    if (!E.btnOn && (g > 1.2 || E.rm)) { E.btnOn = true; E.root.classList.add('fz-btn-on'); }
    if (!E.hintOn && (g > 2.4 || E.rm)) { E.hintOn = true; E.hint.lastChild.textContent = LINES.hint; E.root.classList.add('fz-hint-on'); }
    if (E.hintOn && !E.hintGone && (frac >= 0.06 || E.wipeLen > 600)) { E.hintGone = true; E.root.classList.add('fz-hint-gone', 'fz-meter-on'); }
    var p = Math.min(100, Math.round(frac / CF.clearThreshold * 100));
    if (p !== E.shownPct) { E.shownPct = p; E.fill.style.transform = 'scaleX(' + (p / 100).toFixed(3) + ')'; E.pct.textContent = p + ' %'; E.meter.setAttribute('aria-valuenow', String(p)); }
  }

  /* ---------- таяние и финал ---------- */
  function melt(why) {
    var E = ev; if (!E || (phase !== 'freezing' && phase !== 'wiping')) return;
    phase = 'melting'; E.meltWhy = why; E.mt = 0; E.meltDone = false;
    diag('таяние: ' + why + ' (очищено ' + Math.round(E.cleared / E.total * 100) + ' %)');
    E.queue = []; E.root.classList.add('fz-melting');
    releaseControl(E);
    var R = mulberry(E.seed + 404), seeds = [], free = [];
    for (var i = 0; i < E.total; i++) if (!E.grid[i]) free.push(i);
    var cw = E.W / E.cols, chh = E.H / E.rows, ns = Math.min(70, Math.max(24, Math.round(free.length / 30)));
    for (var k = 0; k < ns && free.length; k++) { var id = free[(R() * free.length) | 0]; seeds.push({ x: (id % E.cols + 0.5) * cw, y: (((id / E.cols) | 0) + 0.5) * chh, s: 0.08 + R() * 0.45, r: 40 + R() * 60 }); }
    E.meltSeeds = seeds;
    if (!E.rm) drops(E, R, free, cw, chh);
    E.timers.push(setTimeout(function () { finalLine(E); }, E.rm ? 150 : 350));
    kick();
  }
  function meltStep(E, dt) {
    var dur = E.rm ? 0.4 : CF.meltDurationMs / 1000;
    E.mt += dt; var t = Math.min(1, E.mt / dur);
    E.cD.style.opacity = String(1 - sstep(t / 0.4));                 // сначала исчезают тонкие ветви
    if (!E.rm) {
      var g = E.gR, b = E.brushesW[0]; g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.3;
      E.meltSeeds.forEach(function (s) { var u = sstep((t - s.s) / 0.45); if (u <= 0) return; var sz = b.width * s.r * u / E.br; g.drawImage(b, s.x - sz / 2, s.y - sz / 2, sz, sz); });
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    E.cR.style.opacity = String(1 - sstep((t - (E.rm ? 0 : 0.5)) / (E.rm ? 1 : 0.5)));   // затем остаточный иней
    if (t >= 1 && !E.meltDone) {
      E.meltDone = true;
      [E.cR, E.cD].forEach(function (c) { c.remove(); free(c); });
      [E.Dfull, E.Mg, E.Wm, E.rime && E.rime.canvas].forEach(free);
      E.brushes = E.brushesW = E.blobs = null; E.segs = E.stamps = E.dots = null;
    }
  }
  function drops(E, R, free, cw, chh) {   // несколько капель: появляются на месте инея, немного стекают и исчезают
    var n = Math.min(E.W, E.H) >= 600 ? 12 : 8;
    for (var i = 0; i < n; i++) {
      var id = free.length ? free[(R() * free.length) | 0] : (R() * E.total) | 0;
      var x = (id % E.cols + R()) * cw, y = Math.min(E.H * 0.8, (((id / E.cols) | 0) + R()) * chh), s = 5 + R() * 8, dy = 30 + R() * 80, dx = (R() - 0.5) * 8;
      var d = h('i', 'fz-drop'); d.style.left = x.toFixed(1) + 'px'; d.style.top = y.toFixed(1) + 'px'; d.style.width = s.toFixed(1) + 'px'; d.style.height = (s * 1.08).toFixed(1) + 'px';
      var tr = h('i', 'fz-trail'); tr.style.left = (x + s / 2 - 1).toFixed(1) + 'px'; tr.style.top = (y + s / 2).toFixed(1) + 'px'; tr.style.height = dy.toFixed(0) + 'px';
      E.root.appendChild(tr); E.root.appendChild(d);
      var dur = 1500 + R() * 900, delay = 150 + R() * 700;
      if (d.animate) {
        d.animate([{ opacity: 0, transform: 'translate(0,0) scale(.6)' }, { opacity: 0.95, transform: 'translate(0,0) scale(1)', offset: 0.15 },
          { opacity: 0.9, transform: 'translate(' + (dx * 0.3).toFixed(1) + 'px,' + (dy * 0.25).toFixed(1) + 'px) scale(1,1.08)', offset: 0.45 },
          { opacity: 0, transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(.8,1.25)' }], { duration: dur, delay: delay, easing: 'cubic-bezier(.45,0,.8,.6)', fill: 'both' });
        tr.animate([{ opacity: 0, transform: 'scaleY(0)' }, { opacity: 0.5, transform: 'scaleY(.2)', offset: 0.3 }, { opacity: 0.35, transform: 'scaleY(1)', offset: 0.85 }, { opacity: 0, transform: 'scaleY(1)' }],
          { duration: dur, delay: delay + dur * 0.12, easing: 'ease-in', fill: 'both' });
      } else { d.remove(); tr.remove(); }
    }
  }
  function finalLine(E) {
    if (ev !== E) return;
    var f = h('div', 'fz-final', { role: 'status', 'aria-live': 'polite' });
    E.root.appendChild(f);
    E.timers.push(setTimeout(function () { f.textContent = LINES.fin; f.classList.add('fz-show'); }, 60));
    E.timers.push(setTimeout(function () { f.classList.remove('fz-show'); f.classList.add('fz-leave'); }, CF.finalLineMs));
    E.timers.push(setTimeout(function () { finish(); }, CF.finalLineMs + 500));
  }
  function finish() {
    var E = ev; if (!E) return;
    cleanup(E); phase = 'finished'; lastEnd = { how: 'finished', why: E.meltWhy, at: Date.now() };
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
    [E.cR, E.cD, E.Dfull, E.Mg, E.Wm, E.rime && E.rime.canvas].forEach(function (c) { try { free(c); } catch (x) { /* нет */ } });
    if (E.root) E.root.remove();
    if (ev === E) ev = null;
    try { C.holdSnow && C.holdSnow(false); } catch (x) { /* нет */ }
    dropCss();
    C.events.release('frozen', DEMO ? { quiet: false } : undefined);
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
    if (phase === 'melting' && E.meltDone && !E.root.querySelector('.fz-final')) finish();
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
  function onTheme() {
    var E = ev; if (!E) return;
    var dark = C.isDark(); E.root.classList.toggle('fz-dark', dark);
    if (phase !== 'freezing' && phase !== 'wiping') return;
    E.rime = rimeJob(E, dark); while (!E.rime.run(0)) { /* целиком */ } E.rimeReady = true;
    var gF = E.gF; gF.clearRect(0, 0, E.cw, E.ch);
    if (E.segs.pos) strokeSegs(E, 0, E.segs.pos, dark ? PAL.dark : PAL.light, [gF]);
    E.dendDirty = true; E.dirty = true; E.wiped = true; composite(E);   // wiped: ветви дальше рисуются через Dfull − стёртое
  }

  /* =====================================================================
     5. Планировщик: сеанс, розыгрыш, задержка, частота
     ===================================================================== */
  var lastTick = Date.now(), busyStart = false, tickN = 0;
  function present() { return !D.hidden && ((D.hasFocus && D.hasFocus()) || Date.now() - lastAct < 120000); }
  function tick() {
    var now = Date.now(), dt = Math.min(Math.max(now - lastTick, 0), 2000) / 1000; lastTick = now; tickN++;
    if (ev || busyStart || DEMO) return;
    if (!C.on()) {   // оформление выключено: ожидающий запуск отменяется
      update(function (st) { if (st.sess && st.sess.res === 'win' && !st.sess.done) { st.sess.res = 'off'; return st; } return null; });
      if (phase === 'scheduled') phase = 'idle';
      return;
    }
    if (!present()) return;
    var want = false, preload = false;
    update(function (st) {
      var s = st.sess, ch = false;
      if (!s || now - s.seen > CF.sessionGapMin * 60000 || s.seen > now + 6e4) { s = st.sess = { id: now.toString(36), seen: now, res: null, acc: 0, target: 0, done: false }; ch = true; }
      if (now - s.seen > 10000 || ch) { s.seen = now; ch = true; }
      if (!s.res && touchSeen && !C.reducedMotion()) {
        if (st.last && now - st.last < CF.cooldownHours * 3600000) s.res = 'cooldown';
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
      if (want) tryStart();
    }, function (e) { diag('хранилище', e); });
  }
  function tryStart() {
    if (ev || busyStart) return;
    var why = unsafe(); if (why) { if (tickN % 10 === 0) diag('ждём безопасного момента: ' + why); return; }
    if (!cssOk()) { loadCss(); return; }
    if (!C.events.claim('frozen')) return;
    busyStart = true;
    update(function (st) {
      var s = st.sess, now = Date.now();
      if (!s || s.res !== 'win' || s.done || (st.last && now - st.last < CF.cooldownHours * 3600000)) return null;
      st.last = now; s.done = true; s.res = 'shown'; return st;   // факт показа — в момент фактического старта
    }).then(function (st) {
      busyStart = false;
      var s = st && st.sess;
      if (!s || s.res !== 'shown' || st.last < Date.now() - 5000 || unsafe(true)) { C.events.release('frozen', { quiet: false }); return; }
      begin('auto');
    }, function (e) { busyStart = false; C.events.release('frozen', { quiet: false }); diag('хранилище', e); });
  }
  function demoStart(opt) {   // только локально: без ожидания, розыгрыша и проверки устройства
    if (ev) return false;
    if (C.events.current && C.events.current !== 'frozen') return false;
    if (!C.events.claim('frozen', { ignoreQuiet: true })) return false;
    loadCss(function (ok) {
      if (!ok) { C.events.release('frozen', { quiet: false }); abort('стили не загрузились'); return; }
      begin('demo', opt);
    });
    return true;
  }

  /* ---------- демо-панель (только локально и только в демо-режиме) ---------- */
  function demoPanel() {
    if (!DEMO || D.querySelector('.fz-demo')) return;
    var p = h('div', 'fz-demo', { 'aria-label': 'Демо «Замёрзший семинар»' });
    p.setAttribute('style', 'position:fixed;top:8px;right:8px;z-index:2147483450;display:flex;flex-wrap:wrap;gap:4px;max-width:300px;padding:6px;border-radius:8px;background:rgba(20,30,45,.88);color:#fff;font:12px/1.3 system-ui,sans-serif');
    var st = h('span', null, { style: 'flex-basis:100%' }, ''); p.appendChild(h('b', null, { style: 'flex-basis:100%' }, 'Демо «Замёрзший семинар»')); p.appendChild(st);
    var btn = function (t, f) { var b = h('button', null, { type: 'button', style: 'font:12px system-ui;padding:3px 6px' }, t); b.addEventListener('click', f); p.appendChild(b); };
    btn('Заморозить', function () { demoStart(); });
    btn('Растаять', function () { melt('демо'); });
    btn('Сбой', function () { abort('демо: искусственный сбой'); });
    btn('Тема', function () { var r = D.documentElement; r.setAttribute('data-theme', C.isDark() ? 'light' : 'dark'); });
    btn('Скрыть', function () { p.remove(); });
    D.body.appendChild(p);
    setInterval(function () { st.textContent = 'фаза: ' + phase + (ev ? ' · ' + Math.round(ev.cleared / ev.total * 100) + ' % · t=' + ev.gt.toFixed(1) + ' с' : '') + ' · устройство: ' + (device.ok ? device.kind : 'нет (' + device.why + ')'); }, 300);
  }

  /* ---------- API для проверки (на публичном сайте — только чтение состояния) ---------- */
  var api = {
    state: function () {
      var s = read();
      return { phase: phase, device: device, page: PAGE_OK, demo: DEMO, test: TEST, local: LOCAL, store: !!STORE, key: KEY, locks: LOCKS, probability: PROB,
        session: s.sess ? { res: s.sess.res, acc: Math.round(s.sess.acc), target: Math.round(s.sess.target || 0), done: !!s.sess.done } : null,
        last: s.last || 0, touchSeen: touchSeen, unsafe: unsafe(), lastEnd: lastEnd,
        event: ev ? { mode: ev.mode, gt: +ev.gt.toFixed(2), cleared: +(ev.cleared / ev.total).toFixed(4), cells: ev.cleared, total: ev.total, W: ev.W, H: ev.H, dpr: +ev.dpr.toFixed(2), brush: Math.round(ev.br * 2), segs: ev.segs ? ev.segs.n : 0, buildMs: ev.buildMs, rimeMs: ev.rime ? Math.round(ev.rime.ms) : null, rm: ev.rm, control: !ev.controlBack } : null,
        config: CF, diag: diagLog.slice() };
    },
    classify: classify, signals: signals
  };
  if (LOCAL) {
    api.start = function (opt) { return demoStart(opt); };
    api.melt = function () { melt('API'); };
    api.abort = function (why) { abort(why || 'API'); };
    api.reset = function () { try { if (STORE) STORE.removeItem(KEY); } catch (e) { /* нет */ } mem = {}; };
    api.tick = function () { tick(); };
  }
  WT.frozen = api;

  /* ---------- запуск ---------- */
  function startModule() {
    if (!CF.enabled || !C.features.frozenSeminar || !PAGE_OK) { diag('модуль выключен или страница не подходит'); return; }
    if (!DEMO) {
      if (!device.ok) { diag('устройство не подходит: ' + device.why); return; }   // компьютер/ноутбук/неясно — ни обработчиков, ни записей
      if (!STORE) { diag('localStorage недоступен — автоматический запуск выключен'); return; }
      if (!W.PointerEvent || !W.requestAnimationFrame || !W.Path2D) { diag('нет Pointer Events / Path2D — не запускается'); return; }
    }
    ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart', 'scroll'].forEach(function (n) {
      D.addEventListener(n, function (e) {
        if (ev && ev.root && ev.root.contains(e.target)) return;
        lastAct = Date.now();
        if (n === 'pointerdown') { pointerDown = true; lastPtrType = e.pointerType || ''; if (e.pointerType === 'touch' && e.isTrusted) touchSeen = true; }
        if (n === 'touchstart' && e.isTrusted && !lastPtrType) lastPtrType = 'touch';
      }, { capture: true, passive: true });
    });
    ['pointerup', 'pointercancel', 'dragend', 'drop'].forEach(function (n) { D.addEventListener(n, function () { pointerDown = false; lastAct = Date.now(); }, { capture: true, passive: true }); });
    W.addEventListener('blur', function () { pointerDown = false; });
    W.addEventListener('hashchange', function () { lastNav = Date.now(); });
    W.addEventListener('popstate', function () { lastNav = Date.now(); });
    W.addEventListener('pagehide', function () { if (ev) abort('уход со страницы'); });          // bfcache: слой не переживает уход
    W.addEventListener('pageshow', function (e) { if (e.persisted) { lastTick = Date.now(); if (ev) abort('возврат из bfcache'); } });   // начатое не запускается повторно
    C.events.on('theme', function () { try { onTheme(); } catch (e) { abort('смена темы', e); } });
    C.events.on('change', function () { if (ev && !C.on()) abort('оформление выключено'); });
    setInterval(tick, 1000);
    if (DEMO) { demoPanel(); if (AUTOSTART) setTimeout(function () { demoStart(); }, 1200); }
    diag('готов: ' + (DEMO ? 'демо' : TEST ? 'проверка (тестовый ключ)' : 'рабочий режим') + ', устройство — ' + (device.ok ? device.kind + ' (' + device.os + ')' : 'нет'));
  }
  try { startModule(); } catch (e) { diag('модуль не запущен', e); }
})();
