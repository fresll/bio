/* MAZUNIN / EDU — пасхалка «Пургаш и три снежка» v1.0.
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только зимней оболочкой (winter-theme.js) на страницах seminar-N.html и seminar-N-route.html обоих курсов, если оформление
   включено, флаг WINTER_FEATURES.snowball = true и у устройства есть сенсорный ввод. Без библиотек, звука, вибрации и телеметрии.

   Сценарий: вдалеке из-за сугроба выглядывает Пургаш — собственный персонаж EDU, лохматый снежный проказник с рожками-веточками. Два снежка
   пролетают мимо (вверх и в сторону), третий попадает в экран: весь экран закрыт комком снега. Снег стирают пальцем — как в «Замёрзшем семинаре»:
   ~78 % очищено → остаток сползает, стекают капли. Пока экран в снегу, Пургаш хохочет за стеклом; потом прячется. Текстов и кнопок на экране нет.
   До попадания страница остаётся рабочей (слой пропускает касания); страница под слоем не меняется.

   Где работает и когда запускается — правила «Замёрзшего семинара» (classify, безопасный момент, координатор, 15 мин тишины, reduced motion).
   Частота — втрое выше, чем у него: 24 % на сеанс (там 8 %), до 3 показов за сезон (там 1), пауза 8 ч (там 24 ч).
   localStorage 'edu-snowball:v1' — только время, сезон и число показов.

   Опубликованная сборка: без демо-режима, режима проверки и параметров адреса. */
(function () {
  'use strict';
  var W = window, D = document;
  var WT = W.EDUWinter, C = WT && WT.ctx;
  function acq(n, o) { return C.events.acquire ? C.events.acquire(n, o) : Promise.resolve(false); }
  if (!C || W.__eduSnowball) return;
  W.__eduSnowball = true;

  var SNOWBALL_CONFIG = {
    enabled: true, allowPhones: true, allowTablets: true,
    probability: 0.24,        // на новый сеанс — втрое чаще «Замёрзшего семинара» (0.08)
    sessionGapMin: 30,        // сеанс заканчивается после 30 мин без активности на семинарах
    maxPerSeason: 3,          // показов за сезон в браузере, оба курса (у «Замёрзшего семинара» — 1)
    cooldownHours: 8,         // между показами (у «Замёрзшего семинара» — 24)
    delayMinSec: 45, delayMaxSec: 120, gestureQuietSec: 3,
    clearThreshold: 0.78, meltDurationMs: 1400,
    inactivitySec: 40,        // никто не стирает 40 с — снег сползает сам
    maxEventSec: 150, hiddenResumeSec: 60,
    brushShare: 0.2, brushMin: 66, brushMax: 112,
    maxDpr: 2, maxCanvasPx: 2.6e6, maxSnowPx: 1.1e6   // пределы площади холстов (производительность)
  };
  var LINES = { clear: 'Убрать снег', a11y: 'Экран залеплен снегом. Убрать снег' };   // слышны скринридеру; видны лишь при фокусе с клавиатуры

  /* ---------- локальный режим проверки ---------- */

  var LOCAL = false, DEMO = false, TEST = false, SEED = null, FAULT = null, AUTOSTART = false, P_OVR = null, DELAY_OVR = null;
  var CF = SNOWBALL_CONFIG;
  var PROB = P_OVR !== null ? P_OVR : Math.min(0.30, Math.max(0, +CF.probability || 0));

  var diagLog = [];
  function diag(what, e) {
    diagLog.push({ t: new Date().toISOString(), what: what, err: e ? String(e && e.message || e) : undefined });
    if (diagLog.length > 50) diagLog.shift();
    if (W.console && console.info) console.info('[EDU Snowball] ' + what, e || '');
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
  var KEY = DEMO ? 'edu-snowball-demo:v1' : TEST ? 'edu-snowball-test:v1' : 'edu-snowball:v1';
  var STORE = null;
  (function () {
    if (FAULT === 'storage') return;
    try { var s = W.localStorage; s.setItem('__edu_sb', '1'); s.removeItem('__edu_sb'); STORE = s; } catch (e) { STORE = null; }
  })();
  var mem = {};
  function read() {
    var raw = null; try { raw = STORE ? STORE.getItem(KEY) : mem[KEY]; } catch (e) { raw = null; }
    var st = null; if (raw) { try { st = JSON.parse(raw); } catch (e) { st = null; } }
    if (!st || st.v !== 1 || typeof st.last !== 'number' || !isFinite(st.last)) st = { v: 1, last: 0, n: 0, sess: null };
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
    if (st.season && st.season === C.seasonId() && (st.n || 1) >= CF.maxPerSeason) return 'season';
    if (st.last && now - st.last < CF.cooldownHours * 3600000) return 'cooldown';
    return '';
  }
  function update(fn) {   // чтение-изменение-запись; между вкладками — под Web Lock, где он есть (иначе — без атомарности)
    var run = function () { var st = read(), out = fn(st); if (out) write(out); return out || st; };
    var p = chain.then(function () { return LOCKS ? navigator.locks.request('edu-snowball', run) : run(); });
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
    if (C.events.current && !(self && C.events.current === 'snowball')) return 'идёт событие: ' + C.events.current;
    if (C.events.lease && C.events.lease()) return 'событие в другой вкладке';
    if (!DEMO && C.events.quietLeft && C.events.quietLeft('snowball') > 0) return 'пауза после другого события';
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
     3. Ресурсы: кадры персонажа, снежок, сугроб (скачиваются только перед показом у выигравшего сеанса)
     ===================================================================== */
  var ASSET = { hero: 'winter-snowball/hero.webp', ball: 'winter-snowball/ball.webp', hill: 'winter-snowball/hill.webp' };
  var IMG = null, assetState = 'none';
  function assetsOk() { return assetState === 'ok'; }
  function loadAssets(cb) {
    if (FAULT === 'assets') { assetState = 'fail'; return cb && cb(false); }
    if (assetState === 'ok') return cb && cb(true);
    if (assetState === 'fail' && Date.now() - loadAssets.at < 60000) return cb && cb(false);
    if (assetState === 'loading') { loadAssets.q.push(cb); return; }
    assetState = 'loading'; loadAssets.at = Date.now(); loadAssets.q = [cb];
    var im = {};
    Promise.all(Object.keys(ASSET).map(function (k) {
      return new Promise(function (ok, no) { var i = im[k] = new Image(); i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(ok, ok); }; i.onerror = no; i.src = C.base + ASSET[k]; });
    })).then(function () { IMG = im; assetState = 'ok'; }, function () { assetState = 'fail'; diag('кадры не загрузились'); })
      .then(function () { var q = loadAssets.q; loadAssets.q = []; q.forEach(function (f) { if (f) f(assetState === 'ok'); }); });
  }
  function dropAssets() { IMG = null; assetState = 'none'; }

  /* =====================================================================
     4. Сцена: сугроб, Пургаш, полёт снежков (Canvas 2D) и снег на стекле (WebGL: карта высот со светом)
     ===================================================================== */
  function sstep(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  function canvas(w, h) { var c = D.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function free(c) { if (c) { c.width = 1; c.height = 1; } }
  function h(tag, cls, attrs, text) {
    var el = D.createElement(tag); if (cls) el.className = cls;
    if (attrs) for (var k in attrs) el.setAttribute(k, attrs[k]);
    if (text != null) el.textContent = text; return el;
  }
  function brush(r, seed) {   // «палец»: чистая середина, мягкий неровный край
    var s = Math.ceil(r * 2) + 2, c = canvas(s, s), g = c.getContext('2d'), img = g.createImageData(s, s), d = img.data, R = mulberry(seed), cx = s / 2;
    var p1 = R() * 6.28, p2 = R() * 6.28, p3 = R() * 6.28;
    for (var y = 0; y < s; y++) for (var x = 0; x < s; x++) {
      var dx = x + 0.5 - cx, dy = y + 0.5 - cx, th = Math.atan2(dy, dx);
      var rm = 1 - 0.06 * (1 + Math.sin(2 * th + p1)) - 0.035 * (1 + Math.sin(5 * th + p2)) - 0.02 * (1 + Math.sin(11 * th + p3));
      var q = Math.sqrt(dx * dx + dy * dy) / (r * rm), a = q < 0.42 ? 1 : q < 1 ? Math.pow(1 - sstep((q - 0.42) / 0.58), 1.5) : 0, p = (y * s + x) * 4;
      d[p] = d[p + 1] = d[p + 2] = 255; d[p + 3] = a * 255;
    }
    g.putImageData(img, 0, 0); return c;
  }

  /* кадры атласа: клип → [первый кадр, число]; release — точка вылета снежка внутри кадра */
  var AT = {cell:[320,360],cols:8,clips:{idle:[0,8],scoop:[8,10],throw:[18,12],miss:[30,8],laugh:[38,8]},release:[230.3,76.7]};
  var CSS = '.sb-root{position:fixed;inset:0;z-index:2147483400;pointer-events:none;overflow:hidden;contain:strict;-webkit-text-size-adjust:100%}' +
    '.sb-cv{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:block}' +
    '.sb-capture{position:absolute;inset:0;pointer-events:auto;touch-action:none;background:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;cursor:grab}' +
    '.sb-a11y{position:absolute;right:calc(env(safe-area-inset-right,0px) + 10px);bottom:calc(env(safe-area-inset-bottom,0px) + 10px);width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0;pointer-events:auto}' +
    '.sb-kbd .sb-a11y:focus{width:auto;height:auto;min-height:44px;padding:0 14px;margin:0;overflow:visible;clip-path:none;cursor:pointer;border-radius:999px;font:600 13px/44px system-ui,sans-serif;color:#0f3554;background:#f1f8fd;border:1px solid #608cb0;outline:2px solid #2f79b3;outline-offset:2px}' +
    '.sb-drop{position:absolute;border-radius:50% 50% 48% 48%;pointer-events:none;opacity:0;background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.95) 0 16%,rgba(255,255,255,0) 30%),radial-gradient(circle at 50% 62%,rgba(150,190,220,0) 52%,rgba(70,112,146,.42) 76%,rgba(70,112,146,0) 100%);box-shadow:0 1px 1.5px rgba(30,60,90,.25)}' +
    '.sb-trail{position:absolute;width:2px;border-radius:1px;pointer-events:none;opacity:0;transform-origin:50% 0;background:linear-gradient(rgba(120,160,195,0),rgba(120,160,195,.35))}';

  /* ---------- снег на стекле ---------- */
  var VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FS_NOISE = 'precision highp float;varying vec2 v;uniform vec2 S;uniform float seed;' +
    'float H(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}' +
    'float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}' +
    'float F(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*N(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}' +
    'float G(vec2 p){vec2 i=floor(p),f=fract(p);float d=1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y));vec2 r=o+vec2(H(i+o),H(i+o+19.7))-f;d=min(d,dot(r,r));}return sqrt(d);}';
  /* карта высот считается один раз: толщина слипшегося комка, лучи разлёта, вмятина от удара, комки и крупинки */
  var FS_BAKE = FS_NOISE + 'void main(){float m=min(S.x,S.y);vec2 c=(v-vec2(.5,.53))*S,p=c/m,o=vec2(seed,seed*1.7);' +
    'float r=length(p),a=atan(p.y,p.x),R=length(c)/(.5*length(S));vec2 dir=vec2(cos(a),sin(a));' +
    'vec2 w=p+.10*vec2(F(p*3.+o),F(p*3.+o+8.))-.05;' +
    'vec2 sq=dir*(r-.45*max(r-.22,0.));w=mix(w,sq+.05*vec2(F(p*4.+o),F(p*4.+o+8.)),smoothstep(.15,.6,r));' +   // дальше от удара комья вытянуты по лучам
    'float d1=G(w*5.2+o),d2=G(w*12.+o*2.),d3=G((p+.012*F(p*30.))*30.+o),d4=G(p*74.+o*3.);' +
    'float c1=sqrt(max(1.-d1*d1*1.25,0.)),c2=sqrt(max(1.-d2*d2*1.25,0.)),c3=sqrt(max(1.-d3*d3*1.2,0.)),c4=1.-d4;' +
    'float l1=N(dir*3.4+o+r*.9),l2=N(dir*9.+o*2.+r*1.2);' +
    'float lobe=smoothstep(.30,.62,l1*.68+l2*.32),far=smoothstep(.30,.95,r);' +
    'float core=smoothstep(.46,.06,r+.10*(F(p*4.+o)-.5)),ring=exp(-pow((r-.36-.16*(l1-.5))/.075,2.));' +
    'float t=.34+.30*core+.17*ring*(.5+l2)+.24*(c1-.55)+.17*(c2-.6)*(1.-.45*core)+.085*(c3-.6)+.045*(c4-.5)+.34*(F(w*2.2+o)-.5);' +
    't+=far*(.20*lobe-.15)+far*.12*(l2-.5);t-=.10*smoothstep(.72,1.05,R)*(1.-lobe);t=clamp(t,.075,1.);t+=.016*(H(floor(v*S*1.5))-.5);' +
    'float q=clamp(t,0.,1.)*255.;gl_FragColor=vec4(floor(q)/255.,fract(q),c4,1.);}';
  /* кадр: толщина = высота × (1 − стёртое); нормаль — из соседних точек, поэтому край протёртой дорожки получает объём и тень */
  var FS_VIEW = FS_NOISE + 'uniform sampler2D HT,MK;uniform vec2 px;uniform float grow,melt,dark,sag;' +
    'float T(vec2 u){vec2 hu=u+vec2(0.,sag+melt*melt*.22);hu.y=hu.y>1.?2.-hu.y:hu.y;vec4 k=texture2D(HT,clamp(hu,0.,1.));float t=k.r+k.g/255.;' +
    'float m=texture2D(MK,vec2(u.x,1.-u.y)).a;float e=m+(t-.5)*.75*step(.02,m);t+=.13*smoothstep(.05,.30,e)*(1.-smoothstep(.30,.55,e))*step(.02,m);t*=1.-smoothstep(.30,.66,e);' +
    'float d=length((u-vec2(.5,.53))*S)/(.5*length(S));t*=smoothstep(0.,.10,grow*1.35-d-(k.r-.5)*.5);' +
    't-=melt*(1.25+.5*(k.r-.5));t*=1.-smoothstep(.0,.06,u.y+melt*melt*.22-1.)*step(.001,melt);return max(t,0.);}' +
    'void main(){float t=T(v);vec2 a=px*1.2,b=px*5.;' +
    'vec2 g1=vec2(T(v+vec2(a.x,0.))-T(v-vec2(a.x,0.)),T(v+vec2(0.,a.y))-T(v-vec2(0.,a.y)));' +
    'vec2 g2=vec2(T(v+vec2(b.x,0.))-T(v-vec2(b.x,0.)),T(v+vec2(0.,b.y))-T(v-vec2(0.,b.y)));' +
    'vec3 n=normalize(vec3(-(g1*5.0+g2*2.3),1.)),L=normalize(vec3(-.48,.66,.78));' +
    'float s4=T(v+vec2(-4.,5.)*px),s8=T(v+vec2(-8.,10.)*px),s14=T(v+vec2(-14.,18.)*px),s22=T(v+vec2(-21.,27.)*px);' +
    'float sh=1.-.30*smoothstep(.02,.26,s4-t)-.26*smoothstep(.04,.34,s8-t)-.16*smoothstep(.06,.42,s22-t);' +
    'float av=(s8+T(v+vec2(8.,-10.)*px)+T(v+vec2(10.,8.)*px)+T(v+vec2(-10.,-8.)*px))*.25;float occ=clamp(1.-(av-t)*1.7,.55,1.12);' +
    'float df=max((dot(n,L)+.45)/1.45,0.);vec3 c=vec3(1.05,1.02,.975)*df*mix(.55,1.,sh)*.78+vec3(.44,.51,.61)*occ*(.80+.20*n.y);' +
    'c=mix(c,c*vec3(.90,.97,1.06),1.-smoothstep(.10,.46,t));' +                              // тонкий снег просвечивает холодным
    'float gl=H(floor(v*S*1.2)+seed);c+=step(.9972,gl)*.30*df;c+=.045*(H(floor(v*S*1.8)+3.)-.5);' +
    'c=pow(clamp(c/(1.+.17*c),0.,1.),vec3(.86));c=mix(c,mix(vec3(dot(c,vec3(.3,.6,.1))),c,.55)*vec3(.60,.67,.78),dark);' +
    'float al=smoothstep(.02,.13,t)*(.86+.14*smoothstep(.10,.24,t));float cs=(smoothstep(.03,.5,s4)*.10+smoothstep(.03,.5,s8)*.08+smoothstep(.03,.5,s14)*.06+smoothstep(.03,.5,s22)*.05)*(1.-al)*(1.-melt);' +   // мягкая тень снега на странице
    'float wet=texture2D(MK,vec2(v.x,1.-v.y)).a*(1.-al)*.05*(1.-melt);' +
    'vec3 o=c*al+vec3(.85,.92,1.)*wet+vec3(.10,.18,.30)*cs;gl_FragColor=vec4(o,min(1.,al+cs+wet));}';
  function makeSnow(E) {
    var cv = E.cG = canvas(E.gw, E.gh); cv.className = 'sb-cv'; cv.setAttribute('aria-hidden', 'true');
    var g = E.gl = FAULT === 'context' ? null : cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!g) throw new Error('WebGL недоступен');
    var hp = g.getShaderPrecisionFormat(g.FRAGMENT_SHADER, g.HIGH_FLOAT); if (!hp || !hp.precision) throw new Error('нет highp в шейдере');
    function prog(fs) {
      var p = g.createProgram(); [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, fs]].forEach(function (q) { var s = g.createShader(q[0]); g.shaderSource(s, q[1]); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error('шейдер: ' + g.getShaderInfoLog(s)); g.attachShader(p, s); });
      g.bindAttribLocation(p, 0, 'p'); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('шейдер: ' + g.getProgramInfoLog(p)); return p;
    }
    function tex(w, hh, filter) { var t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); if (w) g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, hh, 0, g.RGBA, g.UNSIGNED_BYTE, null);
      [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER].forEach(function (f) { g.texParameteri(g.TEXTURE_2D, f, filter); }); [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach(function (f) { g.texParameteri(g.TEXTURE_2D, f, g.CLAMP_TO_EDGE); }); return t; }
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    var bake = prog(FS_BAKE), view = prog(FS_VIEW), ht = tex(E.gw, E.gh, g.NEAREST), fb = g.createFramebuffer(), sd = (E.seed % 977) / 9.7;
    g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, ht, 0);
    if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw new Error('буфер карты высот');
    g.viewport(0, 0, E.gw, E.gh); g.useProgram(bake); g.uniform2f(g.getUniformLocation(bake, 'S'), E.W, E.H); g.uniform1f(g.getUniformLocation(bake, 'seed'), sd); g.drawArrays(g.TRIANGLES, 0, 3);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    var mk = tex(0, 0, g.LINEAR), u = {}; g.useProgram(view); ['S', 'seed', 'HT', 'MK', 'px', 'grow', 'melt', 'dark', 'sag'].forEach(function (n) { u[n] = g.getUniformLocation(view, n); });
    g.uniform2f(u.S, E.W, E.H); g.uniform1f(u.seed, sd); g.uniform1i(u.HT, 0); g.uniform1i(u.MK, 1); g.uniform2f(u.px, 1 / E.W, 1 / E.H);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, ht); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, mk);
    if (g.getError()) throw new Error('WebGL: ошибка подготовки');
    E.drawSnow = function () {
      if (E.maskDirty) { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, E.Wm); E.maskDirty = false; }
      g.uniform1f(u.grow, E.grow); g.uniform1f(u.melt, E.meltK || 0); g.uniform1f(u.dark, C.isDark() ? 1 : 0); g.uniform1f(u.sag, E.sag || 0);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3); E.snowDirty = false;
    };
    E.maskDirty = true; E.grow = 0; E.drawSnow();   // шейдер собран и прогрет до первого броска
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (ev === E && !E.cleaned) abort('потерян контекст WebGL'); });
  }

  var ev = null;   // текущее событие (всё его состояние — здесь; cleanup обнуляет)
  var phase = 'idle', lastEnd = null;   // idle → scheduled → show → wiping → melting → finished; leaving; aborted

  /* сценарий: [клип, длительность с, бросок] */
  function script() {
    var s = [['rise', 0.85], ['idle', 1.5]];
    [0, 1, 2].forEach(function (i) { s.push(['scoop', 0.85]); if (i === 2) s.push(['aim', 0.45]); s.push(['throw', 0.62, i]); s.push(i < 2 ? ['miss', 1.25] : ['wait', 9]); });
    var t = 0; return s.map(function (q) { var o = { clip: q[0], t0: t, d: q[1], shot: q[2] }; t += q[1]; return o; });
  }
  function begin(mode, opt) {
    var E = ev = { mode: mode, t0: Date.now(), seed: (opt && opt.seed) || SEED || ((cryptoRand() * 2147483647) | 0), t: 0, visSec: 0, lastWipe: Date.now(),
      ptrs: {}, queue: [], cleared: 0, wipeLen: 0, raf: 0, lastTs: 0, lastFrame: Date.now(), timers: [], offs: [], parts: [], bits: [], ball: null, steps: script(), step: 0, sink: 0 };
    phase = 'show';
    try {
      if (FAULT === 'throw') throw new Error('искусственный сбой (snowball-fault=throw)');
      E.R = mulberry(E.seed);
      C.holdSnow && C.holdSnow(true);
      var root = E.root = h('div', 'sb-root', { 'data-snowball': mode });
      E.style = h('style', null, null, CSS); D.head.appendChild(E.style);
      D.body.appendChild(root);
      var rect = root.getBoundingClientRect();
      E.W = Math.max(1, Math.round(rect.width)); E.H = Math.max(1, Math.round(rect.height));
      if (E.W < 200 || E.H < 200) throw new Error('слишком маленькая область');
      var dpr = Math.min(W.devicePixelRatio || 1, CF.maxDpr); if (E.W * E.H * dpr * dpr > CF.maxCanvasPx) dpr = Math.max(0.75, Math.sqrt(CF.maxCanvasPx / (E.W * E.H)));
      var gd = Math.min(W.devicePixelRatio || 1, 1.6); if (E.W * E.H * gd * gd > CF.maxSnowPx) gd = Math.max(0.6, Math.sqrt(CF.maxSnowPx / (E.W * E.H)));
      E.dpr = dpr; E.gw = Math.round(E.W * gd); E.gh = Math.round(E.H * gd);
      E.cS = canvas(E.W * dpr, E.H * dpr); E.cS.className = 'sb-cv'; E.cB = canvas(E.W * dpr, E.H * dpr); E.cB.className = 'sb-cv';
      E.gS = E.cS.getContext('2d'); E.gB = E.cB.getContext('2d'); if (!E.gS || !E.gB) throw new Error('Canvas 2D недоступен');
      E.Wm = canvas(E.W / 2, E.H / 2); E.gW = E.Wm.getContext('2d');
      makeSnow(E);
      [E.cS, E.cG, E.cB].forEach(function (c) {
        c.setAttribute('aria-hidden', 'true'); root.appendChild(c); var r = c.getBoundingClientRect();
        if (Math.abs(r.left - rect.left) > 2 || Math.abs(r.top - rect.top) > 2 || Math.abs(r.width - rect.width) > 2 || Math.abs(r.height - rect.height) > 2) throw new Error('холст не совпал со слоем');
      });
      E.cG.style.visibility = 'hidden';
      var sm = Math.min(E.W, E.H), big = sm >= 600;
      E.ch = Math.min(big ? 250 : 184, E.H * 0.30); E.cs = E.ch / AT.cell[1]; E.cw = AT.cell[0] * E.cs;          // рост персонажа на экране
      E.hw = Math.max(E.W * 1.25, E.ch * 3.6); E.hh = E.hw / 4;                                                    // сугроб
      E.cx = E.W * (0.5 + (E.R() - 0.5) * 0.16);
      var bd = Math.max(CF.brushMin, Math.min(CF.brushMax, sm * CF.brushShare)); E.br = bd / 2;
      E.brushes = [0, 1, 2, 3].map(function (i) { return brush(E.br / 2, E.seed + 11 + i); });
      E.cols = 48; E.rows = Math.max(24, Math.round(48 * E.H / E.W)); E.grid = new Uint8Array(E.cols * E.rows); E.total = E.cols * E.rows;
      E.side = E.R() < 0.5 ? -1 : 1;                                                                               // первый промах — влево или вправо
      on(W, 'keydown', onKey, true);
      on(W, 'resize', onResize); if (W.visualViewport) on(W.visualViewport, 'resize', onResize);
      on(W, 'orientationchange', onResize); on(D, 'visibilitychange', onVis);
      E.timers.push(setInterval(guard(watch), 1000));
      E.mounted = true; kick();
      diag('старт (' + mode + ', seed ' + E.seed + ', ' + E.W + '×' + E.H + ', снег ' + E.gw + '×' + E.gh + ')');
    } catch (e) { abort('старт: ' + (e && e.message || e), e); }
  }

  /* ---------- кадр сцены ---------- */
  function kick() { if (ev && !ev.raf && !D.hidden && !ev.paused) ev.raf = W.requestAnimationFrame(guard(frame)); }
  function frame(ts) {
    var E = ev; if (!E) return; E.raf = 0;
    var dt = E.lastTs ? Math.min(ts - E.lastTs, E.timerStep ? 1000 : 50) / 1000 : 1 / 60; E.lastTs = ts; E.lastFrame = Date.now(); E.timerStep = false;
    E.t += dt;
    if (phase === 'show') advance(E);
    if (ev !== E) return;
    if (E.ball && !E.ball.stuck) flyBall(E, dt);
    if (E.hitT != null) {
      E.hitT += dt;
      if (E.grow < 1) { E.grow = Math.min(1, E.hitT / 0.15); E.snowDirty = true; }
      else if (E.ball) E.ball = null;
      var k = Math.exp(-E.hitT * 9), a = E.hitT < 0.6 ? 13 * k : 0;                                                // удар о стекло: короткая дрожь слоя
      E.cG.style.transform = a ? 'translate(' + (a * Math.sin(E.hitT * 71)).toFixed(1) + 'px,' + (a * Math.cos(E.hitT * 57)).toFixed(1) + 'px) scale(' + (1 + 0.03 * k + a * 0.003).toFixed(4) + ')' : '';
      if (E.hitT < 3.2) { E.sag = 0.012 * sstep(E.hitT / 3.2); E.snowDirty = true; }                               // мокрый снег чуть оседает
      if (phase === 'show' && E.hitT > 0.35) { phase = 'wiping'; E.wipeAt = Date.now() + WIPE_DELAY_MS; E.lastWipe = E.wipeAt; }
    }
    if (E.queue.length && phase === 'wiping') { var q = E.queue; E.queue = []; q.forEach(function (s) { wipeSeg(E, s[0], s[1], s[2], s[3]); }); }
    if (phase === 'wiping' && E.cleared / E.total >= CF.clearThreshold) melt('очищено');
    if (phase === 'melting') { E.mt += dt; E.meltK = Math.min(1, E.mt / (CF.meltDurationMs / 1000)); E.snowDirty = true; if (E.mt > 1.5) E.sink += dt / 0.7; }
    if (phase === 'leaving') { E.sink += dt / 0.7; if (E.sink > 1.15) { finish(); return; } }
    if ((E.snowDirty || E.maskDirty) && E.hitT != null) E.drawSnow();
    drawStage(E); drawBits(E, dt);
    if (ev === E) kick();
  }
  function advance(E) {
    var s = E.steps[E.step];
    while (E.step < E.steps.length - 1 && E.t >= s.t0 + s.d) {
      s = E.steps[++E.step];
      if (s.clip === 'aim') { var why = lastMoment(); if (why) { leave('перед третьим броском: ' + why); return; } }
    }
    if (s.clip === 'throw' && !s.done && E.t - s.t0 >= s.d * 7.6 / 12) { s.done = true; launch(E, s.shot); }
  }
  function lastMoment() {   // третий снежок закрывает экран: не во время ввода, диалога или полноэкранного режима
    if (isField(D.activeElement)) return 'ввод текста';
    if (C.paused() || D.fullscreenElement || D.webkitFullscreenElement) return 'полноэкранный режим';
    if (D.querySelector('dialog[open]')) return 'открыт диалог';
    var am = D.querySelectorAll('[aria-modal="true"]'); for (var i = 0; i < am.length; i++) if (visible(am[i])) return 'открыт диалог';
    if (W.visualViewport && W.visualViewport.scale > 1.05) return 'страница увеличена жестом';
    return '';
  }
  function leave(why) { var E = ev; if (!E || phase !== 'show') return; if (E.hitT != null) { phase = 'wiping'; melt(why); return; } phase = 'leaving'; E.ball = null; E.meltWhy = why; diag('уходит: ' + why); kick(); }

  /* полёт: точка летит из глубины к зрителю с постоянной скоростью; размер и смещение растут как 1/расстояние */
  function heroBox(E) {
    var up = 1; if (E.steps[E.step].clip === 'rise') { var q = Math.min(1, (E.t - 0.25) / 0.6); up = q <= 0 ? 0 : 1 + 2.3 * Math.pow(q - 1, 3) + 1.3 * Math.pow(q - 1, 2); }
    if (E.sink) up *= Math.max(0, 1 - sstep(E.sink / 0.6));
    var y0 = E.H - E.hh * 0.33 - E.ch * 0.80 * up;
    return { x: E.cx - E.cw / 2, y: y0, up: up };
  }
  function launch(E, shot) {
    var b = heroBox(E), x = b.x + AT.release[0] * E.cs, y = b.y + AT.release[1] * E.cs, r0 = 20 * E.cs, cx = E.W / 2, cy = E.H * 0.47, sd = shot === 0 ? E.side : -E.side;
    var B = E.ball = { shot: shot, t: 0, T: shot === 2 ? 0.80 : 0.95, r0: r0, x0: x - cx, y0: y - cy, cx: cx, cy: cy, spin: E.R() * 12, em: 0 };
    if (shot === 2) { B.x1 = 0; B.y1 = 0; B.k1 = 0.60 * Math.max(E.W, E.H) / r0; }
    else { B.x1 = sd * E.W * (shot === 0 ? 0.085 : 0.10); B.y1 = -E.H * (shot === 0 ? 0.078 : 0.066); B.k1 = 42; }
  }
  function flyBall(E, dt) {
    var B = E.ball; B.t += dt; var u = Math.min(1, B.t / B.T), z = 1 - (1 - 1 / B.k1) * u, k = 1 / z, lift = B.shot === 2 ? -E.H * 0.035 * Math.sin(Math.PI * u) : 0;
    B.k = k; B.px = B.x; B.py = B.y; B.wx = B.x0 + (B.x1 - B.x0) * u; B.wy = B.y0 + (B.y1 - B.y0) * u + lift; B.x = B.cx + B.wx * k; B.y = B.cy + B.wy * k; B.r = B.r0 * k; B.spin += dt * 13;
    B.em += dt * 90; while (B.em > 1 && E.parts.length < 140) { B.em--; var a = E.R() * 6.28, q = B.r0 * (0.5 + E.R() * 0.7); E.parts.push({ x: B.wx + Math.cos(a) * q, y: B.wy + Math.sin(a) * q, z: z + 0.02, vx: (E.R() - 0.5) * 16, vy: (E.R() - 0.3) * 16, vz: -0.25 - E.R() * 0.3, r: B.r0 * (0.05 + E.R() * 0.13), l: 0, L: 0.45 + E.R() * 0.4 }); }
    if (B.shot === 2) { if (u >= 1) impact(E); }
    else if (u >= 1 || B.x + B.r < -20 || B.x - B.r > E.W + 20 || B.y + B.r < -20) E.ball = null;
  }
  function impact(E) {
    E.ball.stuck = true; E.parts = []; E.hitT = 0; E.grow = 0.02;   // снежок остаётся на стекле, пока снег его не накроет: иначе на кадр мелькает страница
    E.snowDirty = true; E.cG.style.visibility = '';
    var cap = E.cap = h('div', 'sb-capture', { 'aria-hidden': 'true' }); E.root.appendChild(cap);
    E.btn = h('button', 'sb-a11y', { type: 'button', 'aria-label': LINES.a11y }, LINES.clear); E.root.appendChild(E.btn);
    on(E.btn, 'click', function () { melt('скрытая кнопка доступности'); });
    on(cap, 'pointerdown', onDown); on(cap, 'pointermove', onMove);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { on(cap, n, onUp); });
    on(cap, 'touchmove', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });
    on(cap, 'contextmenu', function (e) { e.preventDefault(); }); on(cap, 'wheel', function (e) { e.preventDefault(); }, { passive: false });
    lockPage(); E.lastWipe = Date.now();
    for (var i = 0; i < 26; i++) { var a = E.R() * 6.28, v = 260 + E.R() * 620; bit(E, E.W / 2 + Math.cos(a) * 40, E.H * 0.47 + Math.sin(a) * 40, Math.cos(a) * v, Math.sin(a) * v - 120, 5 + E.R() * 15); }
    E.shown = true; diag('попадание в экран');
  }
  function bit(E, x, y, vx, vy, r) { if (E.bits.length < 70) E.bits.push({ x: x, y: y, vx: vx, vy: vy, r: r, f: (E.R() * 12) | 0, s: E.R() * 12 }); }

  function clipFrame(E) {
    if (E.hitT != null) { var L = AT.clips.laugh; return L[0] + ((E.t * 11 | 0) % L[1]); }
    var s = E.steps[E.step], u = (E.t - s.t0) / s.d, c = AT.clips[s.clip];
    if (phase === 'leaving') return AT.clips.miss[0] + 7;
    if (s.clip === 'rise' || s.clip === 'idle') return AT.clips.idle[0] + ((E.t * 9 | 0) % AT.clips.idle[1]);
    if (s.clip === 'aim') return AT.clips.throw[0] + Math.min(5, (u * 9) | 0);
    if (s.clip === 'wait') return AT.clips.throw[0] + 11;
    if (s.clip === 'throw' && s.shot === 2) return c[0] + 5 + Math.min(6, (Math.max(0, u - 0.38) / 0.62 * 7) | 0);
    return c[0] + Math.min(c[1] - 1, (u * c[1]) | 0);
  }
  function drawBall(g, x, y, r, spin, a) {
    var n = ((Math.floor(spin) % 12) + 12) % 12; g.globalAlpha = a;
    g.drawImage(IMG.ball, (n % 6) * 288, ((n / 6) | 0) * 288, 288, 288, x - r * 1.24, y - r * 1.24, r * 2.48, r * 2.48); g.globalAlpha = 1;
  }
  function drawStage(E) {
    var g = E.gS, dark = C.isDark(), fr = clipFrame(E), still = E.hitT != null && E.hitT > 0.3 && !E.sink;
    if (still && fr === E.lastFr) return; E.lastFr = fr;
    g.setTransform(E.dpr, 0, 0, E.dpr, 0, 0); g.clearRect(0, 0, E.W, E.H); g.imageSmoothingQuality = 'high';
    var inn = sstep(E.t / 0.8) * Math.max(0, 1 - sstep((E.sink - 0.35) / 0.7)), top = E.H - E.hh * 0.6 - E.ch * 1.15;
    var gr = g.createLinearGradient(0, top, 0, E.H), m = dark ? '14,27,48' : '222,234,246';                         // морозная дымка: даль и спокойный фон
    gr.addColorStop(0, 'rgba(' + m + ',0)'); gr.addColorStop(0.42, 'rgba(' + m + ',.80)'); gr.addColorStop(1, 'rgba(' + m + ',.97)');
    g.globalAlpha = inn; g.fillStyle = gr; g.fillRect(0, top, E.W, E.H - top); g.globalAlpha = 1;
    var b = heroBox(E), hy = E.H - E.hh * 0.80 + (1 - inn) * E.hh;
    if (b.up > 0.01) {
      g.save(); g.beginPath(); g.rect(0, 0, E.W, hy + E.hh * 0.62); g.clip();
      g.drawImage(IMG.hero, (fr % AT.cols) * AT.cell[0], ((fr / AT.cols) | 0) * AT.cell[1], AT.cell[0], AT.cell[1], b.x, b.y, E.cw, E.ch); g.restore();
    }
    g.drawImage(IMG.hill, E.cx - E.hw / 2, hy, E.hw, E.hh);
    if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,30,62,.42)'; g.fillRect(0, top, E.W, E.H - top); g.globalCompositeOperation = 'source-over'; }
    var B = E.ball; if (!B) return;
    if (B.px != null) for (var i = 3; i > 0; i--) drawBall(g, B.x + (B.px - B.x) * i * 0.3, B.y + (B.py - B.y) * i * 0.3, B.r * (1 - i * 0.05), B.spin, 0.22);   // смаз движения
    drawBall(g, B.x, B.y, B.r, B.spin, 1);
    if (dark && B.shot === 2) {   // ночью подлетающий снежок темнеет до тона снега на стекле — без вспышки в момент удара
      g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.52 * sstep(B.t / B.T / 0.8); g.fillStyle = '#58709c'; g.beginPath(); g.arc(B.x, B.y, B.r * 0.97, 0, 7); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
  }
  function drawBits(E, dt) {   // снежная пыль за снежком и комочки, которые падают со стекла
    if (!E.parts.length && !E.bits.length) { if (E.bitsOn) { E.gB.setTransform(1, 0, 0, 1, 0, 0); E.gB.clearRect(0, 0, E.cB.width, E.cB.height); E.bitsOn = false; } return; }
    var g = E.gB; E.bitsOn = true; g.setTransform(E.dpr, 0, 0, E.dpr, 0, 0); g.clearRect(0, 0, E.W, E.H); g.fillStyle = C.isDark() ? '#b9cde6' : '#fbfdff'; g.strokeStyle = 'rgba(110,140,175,.35)'; g.lineWidth = 0.6;
    E.parts = E.parts.filter(function (p) {
      p.l += dt; p.x += p.vx * dt; p.y += (p.vy + 30 * p.l) * dt; p.z += p.vz * dt; if (p.l > p.L || p.z < 0.03) return false;
      var k = 1 / p.z, x = E.W / 2 + p.x * k, y = E.H * 0.47 + p.y * k, r = Math.min(p.r * k, 16); g.globalAlpha = 0.85 * (1 - p.l / p.L); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (r > 1.6) g.stroke(); return true;
    });
    g.globalAlpha = 1;
    E.bits = E.bits.filter(function (p) { p.vy += 1500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.s += dt * 9; if (p.y > E.H + 40) return false; drawBall(g, p.x, p.y, p.r, p.s, 1); return true; });
    if (E.bits.length) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = C.isDark() ? 'rgba(92,110,140,.45)' : 'rgba(255,255,255,.34)'; g.fillRect(0, 0, E.W, E.H); g.globalCompositeOperation = 'source-over'; }
  }

  function on(t, n, f, o) { var g2 = guard(f); t.addEventListener(n, g2, o); if (ev) ev.offs.push(function () { t.removeEventListener(n, g2, o); }); }
  function guard(f) { return function (e) { try { return f(e); } catch (x) { abort('исключение: ' + (x && x.message || x), x); } }; }

  /* ---------- блокировка страницы под льдом: минимально и обратимо ---------- */
  var HAS_INERT = 'inert' in HTMLElement.prototype;
  function lockPage() {
    var E = ev, saved = E.saved = { focus: D.activeElement, x: W.pageXOffset, y: W.pageYOffset, kids: [] };
    var mark = function (el) {
      if (el === E.root || el.nodeType !== 1 || el.__sbSaved || el.classList.contains('sb-demo')) return;
      el.__sbSaved = true;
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
      var el = r[0]; delete el.__sbSaved;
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

  /* ---------- ввод: стирание пальцем (те же правила, что у «Замёрзшего семинара») ---------- */
  function accept(e) { return e.pointerType === 'touch' || e.pointerType === 'pen' || (DEMO && e.pointerType === 'mouse' && (e.buttons & 1)); }
  function pt(e) { var r = ev.rect || (ev.rect = ev.root.getBoundingClientRect()); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
  /* Фазы строго разделены (RC3, по итогам проверки на физическом iPhone): сразу после удара и ещё WIPE_DELAY_MS после
     удара, касания только отслеживаются (захват указателя, текущая точка) — ничего не стирают и не копятся; снег ложится
     полностью при любых прикосновениях. Затем стирание разрешено, и уже лежащий на экране палец стирает следующим же движением —
     новым штрихом от своей текущей точки (без повторного касания). Escape, скрытая кнопка доступности, общий выключатель
     и аварийное снятие действуют в любой фазе. */
  var WIPE_DELAY_MS = 500;
  function wipeOpen(E) { return phase === 'wiping' && E.wipeAt && Date.now() >= E.wipeAt; }
  function onDown(e) {
    var E = ev; if (!E || (phase !== 'show' && phase !== 'wiping')) return;
    if (!accept(e)) return;
    e.preventDefault(); E.hadPtr = true;
    try { E.cap.setPointerCapture(e.pointerId); } catch (x) { /* не критично */ }
    var p = pt(e);
    if (!wipeOpen(E)) { p.hold = true; E.ptrs[e.pointerId] = p; return; }   // удар или пауза: только запомнить палец
    E.ptrs[e.pointerId] = p; E.queue.push([p.x, p.y, p.x, p.y]); E.lastWipe = Date.now(); kick();
  }
  function onMove(e) {
    var E = ev; if (!E) return; var last = E.ptrs[e.pointerId]; if (!last) return;
    e.preventDefault();
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (!list || !list.length) list = [e];
    if (!wipeOpen(E)) { var q = pt(list[list.length - 1]); q.hold = true; E.ptrs[e.pointerId] = q; return; }   // движение до разрешения не стирает
    if (last.hold) { last = pt(list[0]); E.queue.push([last.x, last.y, last.x, last.y]); }   // палец лежал с фазы удара: новый штрих отсюда
    for (var i = 0; i < list.length; i++) { var p = pt(list[i]); E.queue.push([last.x, last.y, p.x, p.y]); last = p; }
    E.ptrs[e.pointerId] = last; E.lastWipe = Date.now(); kick();
  }
  function onUp(e) {
    var E = ev; if (!E) return; delete E.ptrs[e.pointerId];
    if (E.waitUp && !Object.keys(E.ptrs).length) { var f = E.waitUp; E.waitUp = null; f(); }
  }
  function onKey(e) {
    if (!ev || ev.controlBack) return;
    if (!ev.btn) { if (e.key === 'Escape' || e.key === 'Esc') leave('Escape'); return; }   // до попадания клавиатура работает как обычно
    if (e.key === 'Tab' && ev.root) ev.root.classList.add('sb-kbd');   // кнопка доступности видна только тем, кто пользуется клавиатурой
    if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); melt('Escape'); return; }
    if (/^(PageUp|PageDown|Home|End|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.key) || (e.key === ' ' && e.target !== ev.btn)) e.preventDefault();   // страница под льдом не прокручивается
  }
  function wipeSeg(E, ax, ay, bx, by) {   // нормализованные координаты → штампы кисти в маске + клетки сетки
    var x0 = ax * E.W, y0 = ay * E.H, x1 = bx * E.W, y1 = by * E.H, L = Math.hypot(x1 - x0, y1 - y0), step = E.br * 0.22, n = Math.max(1, Math.ceil(L / step)), sW = E.brushes[0].width;
    E.wipeLen += L; E.maskDirty = true;
    for (var i = (L ? 1 : 0); i <= n; i++) { var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; E.gW.drawImage(E.brushes[(i + (x | 0)) & 3], x / 2 - sW / 2, y / 2 - sW / 2); }
    var cw = E.W / E.cols, chh = E.H / E.rows, rr = E.br * 0.72, r2 = rr * rr, fresh = 0;
    var c0 = Math.max(0, Math.floor((Math.min(x0, x1) - rr) / cw)), c1 = Math.min(E.cols - 1, Math.floor((Math.max(x0, x1) + rr) / cw));
    var q0 = Math.max(0, Math.floor((Math.min(y0, y1) - rr) / chh)), q1 = Math.min(E.rows - 1, Math.floor((Math.max(y0, y1) + rr) / chh));
    var vx = x1 - x0, vy = y1 - y0, vv = vx * vx + vy * vy;
    for (var q = q0; q <= q1; q++) for (var c = c0; c <= c1; c++) {
      var id = q * E.cols + c; if (E.grid[id]) continue;
      var px = (c + 0.5) * cw, py = (q + 0.5) * chh, t = vv ? ((px - x0) * vx + (py - y0) * vy) / vv : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      var dx = px - (x0 + vx * t), dy = py - (y0 + vy * t);
      if (dx * dx + dy * dy <= r2) { E.grid[id] = 1; E.cleared++; fresh++; }
    }
    E.crumb = (E.crumb || 0) + fresh; while (E.crumb > 14) { E.crumb -= 14; bit(E, x1 + (E.R() - 0.5) * E.br * 1.5, y1 + E.br * 0.4, vx * 2 + (E.R() - 0.5) * 90, -40 + E.R() * 60, 2 + E.R() * E.R() * 12); }   // счищенный снег осыпается
  }

  /* ---------- таяние и финал ---------- */
  function melt(why) {
    var E = ev; if (!E) return; if (phase === 'show') { leave(why); return; } if (phase !== 'wiping') return;
    phase = 'melting'; E.meltWhy = why; E.mt = 0; E.queue = []; E.meltAt = Date.now();
    diag('снег сползает: ' + why + ' (очищено ' + Math.round(E.cleared / E.total * 100) + ' %)');
    releaseControl(E);
    var R = mulberry(E.seed + 404), left = []; for (var i = 0; i < E.total; i++) if (!E.grid[i]) left.push(i);
    drops(E, R, left, E.W / E.cols, E.H / E.rows);
    E.timers.push(setTimeout(function () { if (ev === E) finish(); }, Math.max(CF.meltDurationMs, 3300) + 200));
    kick();
  }
  function drops(E, R, free, cw, chh) {   // несколько капель: появляются на месте инея, немного стекают и исчезают
    var n = Math.min(E.W, E.H) >= 600 ? 12 : 8;
    for (var i = 0; i < n; i++) {
      var id = free.length ? free[(R() * free.length) | 0] : (R() * E.total) | 0;
      var x = (id % E.cols + R()) * cw, y = Math.min(E.H * 0.8, (((id / E.cols) | 0) + R()) * chh), s = 5 + R() * 8, dy = 30 + R() * 80, dx = (R() - 0.5) * 8;
      var d = h('i', 'sb-drop'); d.style.left = x.toFixed(1) + 'px'; d.style.top = y.toFixed(1) + 'px'; d.style.width = s.toFixed(1) + 'px'; d.style.height = (s * 1.08).toFixed(1) + 'px';
      var tr = h('i', 'sb-trail'); tr.style.left = (x + s / 2 - 1).toFixed(1) + 'px'; tr.style.top = (y + s / 2).toFixed(1) + 'px'; tr.style.height = dy.toFixed(0) + 'px';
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
  function finish() {
    var E = ev; if (!E) return;
    cleanup(E); phase = 'finished'; lastEnd = { how: 'finished', why: E.meltWhy, hit: !!E.shown, at: Date.now() }; diag('событие завершено');
  }
  function abort(why, e) {   // аварийное снятие: семинар сразу доступен
    var E = ev; diag('аварийное снятие: ' + why, e);
    if (E) { try { cleanup(E); } catch (x) { /* продолжать */ } }
    try { Array.prototype.forEach.call(D.querySelectorAll('.sb-root'), function (n) { n.remove(); }); } catch (x) { /* нет */ }
    phase = 'aborted'; lastEnd = { how: 'aborted', why: why, at: Date.now() };
  }
  function cleanup(E) {   // идемпотентно: слой, холсты, таймеры, обработчики, блокировка, стили, координатор
    if (!E || E.cleaned) return; E.cleaned = true;
    if (E.raf) W.cancelAnimationFrame(E.raf); E.raf = 0;
    E.timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); E.timers = [];
    E.offs.forEach(function (f) { try { f(); } catch (x) { /* нет */ } }); E.offs = [];
    try { unlockPage(E); } catch (x) { /* продолжать */ }
    try { var lc = E.gl && E.gl.getExtension('WEBGL_lose_context'); if (lc) lc.loseContext(); } catch (x) { /* нет */ }
    [E.cS, E.cB, E.Wm].forEach(function (c) { try { free(c); } catch (x) { /* нет */ } });
    if (E.root) E.root.remove(); if (E.style) E.style.remove();
    if (ev === E) ev = null;
    try { C.holdSnow && C.holdSnow(false); } catch (x) { /* нет */ }
    dropAssets();
    C.events.release('snowball', DEMO || !E.mounted ? { quiet: false } : undefined);   // несостоявшийся старт — без паузы для других событий
  }

  /* ---------- окружение во время события ---------- */
  function watch() {   // раз в секунду: защитные пределы
    var E = ev; if (!E || D.hidden) return;
    if (!C.on()) { abort('оформление выключено'); return; }
    if (!E.root.isConnected) { abort('слой удалён со страницы'); return; }
    E.visSec++;
    if (phase === 'wiping') {
      if (Object.keys(E.ptrs).length) E.lastWipe = Date.now();
      if (Date.now() - E.lastWipe > CF.inactivitySec * 1000) melt('нет стирания ' + CF.inactivitySec + ' с');
      else if (E.visSec > CF.maxEventSec) melt('предельная длительность');
    }
    if (!E.paused && Date.now() - E.lastFrame > 2000) {   // браузер не присылает кадры: шаг по таймеру, а не аварийное снятие
      if (E.raf) { W.cancelAnimationFrame(E.raf); E.raf = 0; } E.timerStep = true; guard(frame)(performance.now());
    }
    if (ev === E && phase === 'melting' && Date.now() - E.meltAt > 8000) finish();
  }
  function onVis() {
    var E = ev; if (!E) return;
    if (D.hidden) { E.paused = true; E.hiddenAt = Date.now(); if (E.raf) { W.cancelAnimationFrame(E.raf); E.raf = 0; } E.ptrs = {}; C.events.renew && C.events.renew('snowball'); return; }
    E.paused = false; E.lastTs = 0; E.lastFrame = Date.now();
    var away = Date.now() - (E.hiddenAt || Date.now()); E.lastWipe += away;
    if (away > CF.hiddenResumeSec * 1000 || (C.events.lease && C.events.lease())) melt('вкладка была скрыта');
    C.events.renew && C.events.renew('snowball'); kick();
  }
  function onResize() {   // панель адреса Safari — слой растягивается; поворот и крупные изменения — безопасное завершение
    var E = ev; if (!E || !E.root) return; E.rect = null; if (phase !== 'show' && phase !== 'wiping') return;
    var r = E.root.getBoundingClientRect(), flip = (r.width > r.height) !== (E.W > E.H) && Math.abs(r.width - r.height) > 40;
    if (flip || Math.abs(r.width - E.W) > E.W * 0.2 || Math.abs(r.height - E.H) > E.H * 0.2) melt('поворот или изменение размера');
  }
  function onTheme() { var E = ev; if (E) { E.snowDirty = true; E.lastFr = -1; kick(); } }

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
      if (preload && assetState === 'none') loadAssets();
      if (want) tryStart();
    }, function (e) { diag('хранилище', e); });
  }
  function tryStart() {
    if (ev || busyStart) return;
    var why = unsafe(); if (why) { if (tickN % 10 === 0) diag('ждём безопасного момента: ' + why); return; }
    if (!assetsOk()) { loadAssets(); return; }
    busyStart = true;
    // RC3 (R-01): сначала общая блокировка события (одно на весь origin), затем свежая проверка частоты и безопасного момента,
    // затем монтаж; метка показа (раз за сезон) пишется ТОЛЬКО после успешного монтажа. Несостоявшийся старт лимит не расходует.
    acq('snowball', { onLost: function () { if (ev) melt('событие перехвачено'); } }).then(function (ok) {
      if (!ok) { busyStart = false; return; }
      var st = read(), s = st.sess;
      if (!s || s.res !== 'win' || s.done || blocked(st, Date.now()) || unsafe(true)) { busyStart = false; C.events.release('snowball', { quiet: false }); return; }
      begin('auto');
      if (!ev || !ev.mounted) { busyStart = false; return; }   // монтаж не удался: abort уже освободил координатор, метки показа нет
      update(function (st2) {
        var s2 = st2.sess; if (!s2 || s2.done) return null;
        var sid = C.seasonId(); st2.n = st2.season === sid ? (st2.n || 1) + 1 : 1; st2.last = Date.now(); st2.season = sid; s2.done = true; s2.res = 'shown'; return st2;   // факт показа — после старта
      }).then(function () { busyStart = false; }, function (e) { busyStart = false; diag('хранилище', e); });
    }, function (e) { busyStart = false; diag('координатор', e); });
  }
  function demoStart(opt) {   // только локально: без ожидания, розыгрыша и проверки устройства
    if (ev) return false;
    if (C.events.current && C.events.current !== 'snowball') return false;
    acq('snowball', { ignoreQuiet: true }).then(function (ok) {
      if (!ok) { diag('демо: координатор занят'); return; }
      loadAssets(function (ok2) {
        if (!ok2) { C.events.release('snowball', { quiet: false }); diag('кадры не загрузились'); return; }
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
        last: s.last || 0, shownSeason: s.season || 0, shownCount: s.n || 0, seasonId: C.seasonId(), touchSeen: touchSeen, unsafe: unsafe(), lastEnd: lastEnd,
        event: ev ? { mode: ev.mode, t: +ev.t.toFixed(2), clip: ev.steps[ev.step].clip, ball: ev.ball ? ev.ball.shot + 1 : 0, hit: ev.hitT != null, cleared: +(ev.cleared / ev.total).toFixed(4), W: ev.W, H: ev.H, control: !!ev.btn && !ev.controlBack } : null,
        config: CF, diag: diagLog.slice() };
    },
    classify: classify, signals: signals
  };
  WT.snowball = api;

  /* ---------- запуск ---------- */
  function startModule() {
    if (!CF.enabled || !C.features.snowball || !PAGE_OK) { diag('модуль выключен или страница не подходит'); return; }
    if (!DEMO) {
      if (!device.ok) { diag('устройство не подходит: ' + device.why); return; }   // компьютер/ноутбук/неясно — ни обработчиков, ни записей
      if (!STORE) { diag('localStorage недоступен — автоматический запуск выключен'); return; }
      if (!W.PointerEvent || !W.requestAnimationFrame || !W.WebGLRenderingContext) { diag('нет Pointer Events / WebGL — не запускается'); return; }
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
    listen(W, 'pagehide', function () { if (ev) abort('уход со страницы'); });          // bfcache: слой не переживает уход
    listen(W, 'pageshow', function (e) { if (e.persisted) { lastTick = Date.now(); if (ev) abort('возврат из bfcache'); } });   // начатое не запускается повторно
    C.events.on('theme', function () { try { onTheme(); } catch (e) { abort('смена темы', e); } });
    C.events.on('change', function () { if (!C.on()) { if (ev) abort('оформление выключено'); if (!DEMO) offNow(); } });
    if (S) { S.every(tick, 1000); S.add(function () { lastTick = Date.now(); }); } else setInterval(tick, 1000);
    if (DEMO) { demoPanel(); if (AUTOSTART) setTimeout(function () { demoStart(); }, 1200); }
    diag('готов: ' + (DEMO ? 'демо' : TEST ? 'проверка (тестовый ключ)' : 'рабочий режим') + ', устройство — ' + (device.ok ? device.kind + ' (' + device.os + ')' : 'нет'));
  }
  try { startModule(); } catch (e) { diag('модуль не запущен', e); }
})();
