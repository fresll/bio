/* MAZUNIN / EDU — пасхалка «Снежный шар» (Snow Globe) v2.0 (22.12.2026: объёмный снег — позёмка, хлопья, сугробы, искры; WebGL 2).
   v1.1 (1.12.2026) — доступ к датчику на iPhone/iPad, без «сна» до перезагрузки.
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только зимней оболочкой (winter-theme.js) на страницах курсов «Биология» и «Молекулярная биология», если оформление
   включено (сезон 1.12–15.01, выбор посетителя), флаг WINTER_FEATURES.snowGlobe = true, нет prefers-reduced-motion, а у устройства
   есть сенсорный ввод и DeviceMotionEvent. Без сети, библиотек, звука, вибрации, текстов на экране и телеметрии.

   Сценарий: студент встряхивает телефон — обычный спокойный снег взлетает со «дна» экрана, кружится по всему экрану (как в стеклянном
   шаре), затем оседает вниз и намётами ложится у нижнего края; сугробы искрятся, потом оседают; через ~17 с покоя — снова обычный снегопад. Сила
   встряхивания задаёт число поднятых снежинок и силу вихрей; наклон телефона отклоняет направление оседания (до 50° от вертикали);
   повторное встряхивание во время события снова поднимает оседающий снег (то же событие, не новое).

   Цикл кадров — темы winter-theme.js (режим EDUWinter.ctx.snowMode): на время события она отдаёт снег модулю, потом возвращает свой.
   Объёмный снег рисуется на отдельном холсте WebGL 2 поверх страницы (касания проходят насквозь); холст создаётся при первом сильном
   рывке и освобождается после события. Нет WebGL 2 — прежний вид v1.1 на холсте темы, теми же спрайтами.

   Устройства: только смартфоны и планшеты (классификатор — тот же, что у «Замёрзшего семинара»). Android и другие браузеры, которые
   отдают данные датчика без разрешения, — обработчик подключается сразу при загрузке. iPhone/iPad (браузер требует
   DeviceMotionEvent.requestPermission по действию пользователя; решение владельца 1.12.2026) — запрос один раз при первом обычном
   касании страницы (не ссылка, не поле ввода, не кнопка оформления, не во время другого события); отказ запоминается на сезон,
   повторно не спрашиваем. Нет данных 6 с — обработчик снимается до следующего естественного повода (разрешение, возвращение на
   вкладку, восстановление страницы из кэша, повторное включение оформления); опроса по таймеру нет.

   Частота: только реальное встряхивание (никаких случайных таймеров), не во время другого праздничного события и не раньше общего
   интервала тишины координатора; между завершёнными «шарами» — короткий перерыв (cooldownSec). Ограничения «раз за сезон» нет.

   Локально (file://, localhost, адреса локальной сети; на edu.mazunin.science параметры игнорируются):

     ?snowglobe-test=1   — рабочий путь (устройство, координатор, перерыв) с синтетическими событиями датчика из теста. */
(function () {
  'use strict';
  var W = window, D = document;
  var WT = W.EDUWinter, C = WT && WT.ctx;
  function acq(n, o) { return C.events.acquire ? C.events.acquire(n, o) : Promise.resolve(false); }   // тема прежней версии (окно кэша) — событие не начинается
  if (!C || typeof C.snowMode !== 'function' || W.__eduSnowGlobe) return;
  W.__eduSnowGlobe = true;

  /* ---------- параметры (единый документированный конфиг; см. SNOWGLOBE.md) ---------- */
  var SNOWGLOBE_CONFIG = {
    enabled: true,              // главный выключатель модуля (вместе с WINTER_FEATURES.snowGlobe)
    allowPhones: true,          // смартфоны
    allowTablets: true,         // планшеты (iPad, Android)
    // распознавание встряхивания (линейное ускорение без силы тяжести, м/с²)
    shakeThreshold: 13,         // пик слабее — не встряхивание (ходьба, транспорт, жест рукой дают 2–8 м/с²)
    shakeStrong: 32,            // пик, соответствующий наибольшей силе эффекта
    shakePeaks: 3,              // столько разнонаправленных пиков…
    shakeWindowMs: 1000,        // …за это окно — встряхивание (одиночный толчок, телефон положили или уронили на кровать — нет)
    shakePeaksActive: 2,        // во время события для повторного подъёма снега достаточно двух
    minPeakGapMs: 30,           // противоположный пик раньше — дребезг того же рывка
    noDataSec: 6,               // нет данных датчика за это время — обработчик снимается до следующего повода (не навсегда)
    askPermission: true,        // iPhone/iPad: запросить доступ к датчику при первом обычном касании (только где браузер этого требует)
    askTries: 3,                // попыток за страницу, если браузер не принял касание как действие пользователя
    // событие
    cooldownSec: 20,            // после полного возвращения обычного снегопада следующий «шар» — не раньше
    calmSec: 12,                // покой после последнего встряхивания до возвращения обычного снегопада — запасной вид без WebGL 2
    stormDecaySec: 1.8,         // постоянная затухания вихрей
    plumeSec: 0.7,              // «фонтаны» снега со дна сразу после встряхивания затухают за это время
    plumeSpeed: 950,            // их наибольшая скорость, px/с (экран высотой 800 px)
    meltSec: 2.6,               // осевший слой тает за это время (последние секунды из calmSec)
    maxEventSec: 75,            // предел (при непрерывном встряхивании): дальше новые встряхивания не поднимают снег
    hiddenEndSec: 30,           // вкладка скрыта дольше — событие завершается сразу, без анимации
    // объёмный снег (WebGL 2)
    snow3d: true,               // false — прежний вид v1.1
    snow: {
      count: { phone: 3600, tablet: 5400, other: 5400 },   // хлопьев на пике; слабое устройство ×0.5
      calmSec: 17, meltSec: 3.2,  // покой до возвращения обычного снега; последние секунды сугробы оседают
      stormSec: 1.5,            // постоянная затухания бури
      powderSec: 1.5,           // постоянная оседания снежной пыли
      drift: [0.185, 0.118, 0.062],   // средняя высота дальней, средней и ближней гряды при сильном встряхивании, доля высоты экрана
      veil: 1,                  // дымка, на которой виден белый снег: 0 — нет, 1 — полная
      keepSec: 30               // холст и память освобождаются через столько секунд после события
    },
    // частицы и вид запасного варианта
    particles: { phone: 380, tablet: 500, other: 560 },   // пик; слабое устройство ×0.6; долгие кадры — автоматически меньше
    weakShare: 0.4,             // слабое встряхивание поднимает эту долю пика, сильное — весь
    swirlSpeed: 520,            // наибольшая скорость вихря на экране высотой 800 px, px/с (на других — пропорционально)
    vortices: 3,
    pileMaxShare: 0.07,         // наибольшая высота осевшего слоя: доля высоты экрана…
    pileMaxPx: 60,              // …но не больше 60 px
    alphaLight: 1, alphaDark: 0.8,      // общая непрозрачность снега (светлая тема — контрастный контур снежинок, тёмная — обычный)
    overTextLight: 0.78, overTextDark: 0.6,   // над учебной колонкой снежинки прозрачнее — текст читается
    tilt: true,                 // наклон телефона отклоняет оседание
    tiltMaxDeg: 50,
    blockWhenOtherEventsActive: true,   // не во время Гринча, «Замёрзшего семинара» и других событий координатора
    respectQuiet: false,        // 1.12.2026 (решение владельца): шар запускает сам студент — общий интервал тишины после других событий не ждёт
    quietAfter: false           // и сам его не задаёт (координатор: QUIET_FREE); во время события и перерыв cooldownSec — как прежде
  };

  /* ---------- локальный режим проверки ---------- */
  function sget(k) { try { return W.sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { if (v === null) W.sessionStorage.removeItem(k); else W.sessionStorage.setItem(k, v); } catch (e) { /* нет */ } }

  var LOCAL = false, DEMO = false, TEST = false, SEED = null;   // опубликованная сборка: без демо-режима и параметров адреса
  var CF = SNOWGLOBE_CONFIG;
  var diagLog = [];
  function diag(what, e) {
    diagLog.push({ t: new Date().toISOString(), what: what, err: e ? String(e && e.message || e) : undefined });
    if (diagLog.length > 40) diagLog.shift();
  }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = SEED !== null ? mulberry(SEED) : Math.random;
  function rnd(a, b) { return a + R() * (b - a); }
  function now() { return W.performance && performance.now ? performance.now() : Date.now(); }

  /* =====================================================================
     1. Устройство: только смартфон или планшет с сенсорным экраном (тот же консервативный классификатор, что у «Замёрзшего
        семинара»: компьютеры, ноутбуки, в том числе с сенсорным экраном, и всё неоднозначное — нет). Ложный отказ лучше ложного запуска.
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
    else if (mac) {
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
  var motionApi = typeof W.DeviceMotionEvent !== 'undefined';
  var permissionApi = motionApi && typeof W.DeviceMotionEvent.requestPermission === 'function';   // есть requestPermission (iOS 13+) — вызывается только если данных нет (раздел 2а)

  /* =====================================================================
     2. Датчик: встряхивание и наклон
     ===================================================================== */
  var listening = false, motionState = 'нет', gotData = false, noDataTimer = 0, lastSample = 0;
  var stillN = 0, grav = null, ySign = 0, ySum = 0, yN = 0, peaks = [], tiltDir = { x: 0, y: 1 }, tiltTarget = { x: 0, y: 1 };
  function onMotion(e) { sample(e.acceleration, e.accelerationIncludingGravity, now()); }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function sample(a, g, t) {   // общий путь для настоящего датчика и имитации в демо
    var dt = lastSample ? Math.min(0.2, Math.max(0.001, (t - lastSample) / 1000)) : 0.016; lastSample = t;
    var ax, ay, az, have = false;
    if (g && num(g.x) && num(g.y) && num(g.z)) {   // сила тяжести — фильтр низких частот (≈0,3 с)
      if (!grav) grav = { x: g.x, y: g.y, z: g.z };
      var k = 1 - Math.exp(-dt / 0.3);
      grav.x += (g.x - grav.x) * k; grav.y += (g.y - grav.y) * k; grav.z += (g.z - grav.z) * k;
    }
    if (a && num(a.x) && num(a.y) && num(a.z)) { ax = a.x; ay = a.y; az = a.z; have = true; }
    else if (g && grav && num(g.x)) { ax = g.x - grav.x; ay = g.y - grav.y; az = g.z - grav.z; have = true; }   // нет «чистого» ускорения
    // наклон и знак осей — только когда телефон почти неподвижен (во время рывков оценка силы тяжести искажена)
    if (grav && (!have || ax * ax + ay * ay + az * az < 4)) {
      stillN++;
      if (stillN > 6) {
        if (Math.abs(grav.y) > 4) { ySum += grav.y > 0 ? 1 : -1; yN++; if (yN > 30) { ySign = ySum >= 0 ? 1 : -1; ySum *= 0.5; yN = 15; } }
        updateTilt();
      }
    } else stillN = 0;
    if (!have) return;
    if (!gotData) { gotData = true; motionState = 'данные есть'; clearTimeout(noDataTimer); diag('датчик отдаёт данные'); }
    detect(ax, ay, az, t);
  }
  /* Встряхивание: несколько сильных пиков ускорения в чередующихся направлениях за короткое окно. Одиночный толчок, ходьба,
     транспорт, телефон, положенный на стол, — не подходят: у них нет серии разнонаправленных пиков нужной силы. */
  function detect(x, y, z, t) {
    var m = Math.sqrt(x * x + y * y + z * z);
    peaks = peaks.filter(function (p) { return t - p.t <= CF.shakeWindowMs; });
    if (m < CF.shakeThreshold) return;
    var last = peaks[peaks.length - 1], dir = { x: x / m, y: y / m, z: z / m };
    var same = last && (last.d.x * dir.x + last.d.y * dir.y + last.d.z * dir.z) > -0.2;
    if (last && (same || t - last.t < CF.minPeakGapMs)) {   // то же направление (или дребезг в пределах нескольких мс) — один пик
      // время пика продлевает только отсчёт того же направления: иначе при энергичной тряске, когда ускорение не опускается ниже
      // порога, каждый встречный отсчёт попадал в «дребезг» и встряхивание не распознавалось (исправлено 1.12.2026)
      if (same) { if (m > last.m) { last.m = m; last.d = dir; } last.t = t; }
      return;
    }
    peaks.push({ t: t, m: m, d: dir });
    if (peaks.length === 1) warm(); else if (Math.abs(dir.x) > 0.35) lastSide = dir.x > 0 ? 1 : -1;
    var need = ev ? CF.shakePeaksActive : CF.shakePeaks;
    if (peaks.length >= need) {
      var mx = 0; peaks.forEach(function (p) { mx = Math.max(mx, p.m); });
      peaks = [];
      shake(Math.max(0.15, Math.min(1, (mx - CF.shakeThreshold) / (CF.shakeStrong - CF.shakeThreshold))));
    }
  }
  function screenAngle() {
    var a = 0;
    try { if (W.screen && screen.orientation && typeof screen.orientation.angle === 'number') a = screen.orientation.angle; else if (typeof W.orientation === 'number') a = W.orientation; } catch (e) { a = 0; }
    return a * Math.PI / 180;
  }
  /* Наклон: проекция силы тяжести на плоскость экрана. Знак осей у iOS и Android различается — он определяется по тому, как телефон
     обычно держат (верхом вверх); пока знак не ясен, наклон не используется. Лежащий на столе телефон — снег оседает просто вниз. */
  function updateTilt() {
    if (!CF.tilt || !grav || !ySign) return;
    var rx = ySign * grav.x, ry = ySign * grav.y;            // «реакция опоры» в соглашении W3C: верх телефона вверх → ry ≈ +9,8
    var gx = -rx, gy = ry, th = -screenAngle(), c = Math.cos(th), s = Math.sin(th);
    var cx = gx * c - gy * s, cy = gx * s + gy * c;          // в координатах экрана (y вниз) с учётом поворота экрана
    var m = Math.hypot(cx, cy), w = Math.max(0, Math.min(1, (m - 2.5) / 3));
    var lim = CF.tiltMaxDeg * Math.PI / 180, phi = Math.atan2(cx, cy);
    phi = Math.max(-lim, Math.min(lim, phi)) * w;
    tiltTarget = { x: Math.sin(phi), y: Math.cos(phi) };
  }
  function listen(on) {
    if (DEMO) return;   // в демо данные — только из панели имитации
    if (on && !listening && motionApi && device.ok && motionState !== 'недоступен') {
      listening = true;
      try { W.addEventListener('devicemotion', onMotion, { passive: true }); } catch (e) { listening = false; motionState = 'недоступен'; return; }
      if (!gotData) {
        motionState = 'ожидание данных';
        clearTimeout(noDataTimer);
        noDataTimer = setTimeout(function () {   // браузер не отдаёт данные (нет датчика, нет разрешения, небезопасный адрес)
          if (gotData) return;
          // обработчик снимается, но не навсегда: его снова ставит sync() по естественному поводу — разрешение получено (раздел 2а),
          // вкладка снова видна, страница восстановлена из кэша, оформление включено снова; опроса по таймеру нет
          motionState = 'нет данных'; diag('данных датчика нет — ждём разрешения или возвращения на страницу' + (permissionApi ? ' (доступ — по разрешению браузера)' : ''));
          listen(false);
        }, CF.noDataSec * 1000);
      }
    } else if (!on && listening) {
      listening = false; clearTimeout(noDataTimer); peaks = []; lastSample = 0;
      W.removeEventListener('devicemotion', onMotion, { passive: true });
    }
  }

  /* =====================================================================
     2а. Разрешение на датчик (iPhone/iPad: Safari и все браузеры iOS на WebKit) — решение владельца 1.12.2026.
         Запрос — только если браузер этого требует (есть DeviceMotionEvent.requestPermission) и данных датчика нет; только из
         обработчика обычного касания (touchend без прокрутки или click) — иначе браузер отклонит вызов (transient user activation).
         Не при касании ссылки (уход со страницы), поля ввода, кнопки «Зимнее оформление», не во время другого события и диалога.
         Один запрос на страницу; согласие не сохраняется (доказательство доступа — только пришедшие данные), отказ запоминается
         до конца сезона — больше не спрашиваем. Обойти разрешение браузера нельзя и не пытаемся.
     ===================================================================== */
  var PERM_KEY = 'edu-snowglobe-motion';
  var perm = permissionApi ? 'не запрошено' : 'не требуется', permBusy = false, permTries = 0, tapStart = null;
  function seasonKey() { try { return String(C.seasonId ? C.seasonId() : ''); } catch (e) { return ''; } }
  function refused() { try { return W.localStorage.getItem(PERM_KEY) === 'denied:' + seasonKey(); } catch (e) { return false; } }
  function mayAsk() {
    return CF.askPermission && permissionApi && device.ok && !DEMO && !gotData && !permBusy && perm !== 'разрешено' && perm !== 'отказано' &&
      permTries < CF.askTries && eligible() && !refused();
  }
  function naturalTap(e) {   // обычное касание страницы, при котором системное окно разрешения никому не помешает
    var t = e.target; if (t && t.nodeType !== 1) t = t.parentElement;
    if (t && t.closest && t.closest('a[href],.wt-btn,select,[contenteditable],dialog,[role=dialog],[role=alertdialog]')) return false;
    if (isField(t) || isField(D.activeElement)) return false;
    if (C.events.current) return false;   // Гринч, «Замёрзший семинар», «Митохондрия» и др. — не мешать
    var l = C.events.lease && C.events.lease(); if (l && l.name !== 'snowGlobe') return false;
    return !(D.fullscreenElement || D.webkitFullscreenElement || D.querySelector('dialog[open]'));
  }
  function askMotion(e) {
    if (!mayAsk() || !naturalTap(e)) return;
    permBusy = true; permTries++; perm = 'запрос';
    var p, t0 = now();
    try { p = W.DeviceMotionEvent.requestPermission(); } catch (err) { p = Promise.reject(err); }   // вызов — синхронно в обработчике касания
    Promise.resolve(p).then(function (r) {
      permBusy = false;
      if (r === 'granted') { perm = 'разрешено'; diag('разрешение на датчик получено'); listen(false); sync(); C.events.emit('motion'); }   // подключить заново и ждать данные
      else {
        perm = 'отказано'; diag('в доступе к датчику отказано — до конца сезона не спрашиваем');
        try { W.localStorage.setItem(PERM_KEY, 'denied:' + seasonKey()); if (now() - t0 > 400) W.localStorage.setItem('edu-winter-drifts-motion:v2', 'denied:' + seasonKey()); } catch (err2) { /* нет хранилища — не спросим до перезагрузки */ }
      }
    }, function (err) { permBusy = false; perm = 'не запрошено'; diag('браузер не принял запрос разрешения (нужно касание)', err); });
  }
  function onTapStart(e) { var t = e.touches && e.touches.length === 1 ? e.touches[0] : null; tapStart = t ? { x: t.clientX, y: t.clientY, t: now() } : null; }
  function onTapEnd(e) {   // касание без прокрутки и долгого удержания
    var s = tapStart, c = e.changedTouches && e.changedTouches[0]; tapStart = null;
    if (s && c && Math.abs(c.clientX - s.x) < 12 && Math.abs(c.clientY - s.y) < 12 && now() - s.t < 1000) askMotion(e);
  }

  /* =====================================================================
     3. Безопасный момент и частота
     ===================================================================== */
  var pointerDown = false, lastEnd = -1e9;
  var CD_KEY = 'edu-snowglobe-last';
  function isField(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
    return el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|color|file|image)$/i.test(el.type || '');
  }
  function eligible() { return CF.enabled && C.features.snowGlobe && C.on() && !C.reducedMotion() && !C.paused() && !D.hidden; }
  function unsafe() {   // '' — можно начать; иначе причина (для диагностики)
    if (!eligible()) return 'оформление выключено, reduced motion, пауза или скрытая вкладка';
    if (D.fullscreenElement || D.webkitFullscreenElement) return 'полноэкранный режим';
    if (CF.blockWhenOtherEventsActive) {
      if (C.events.current && C.events.current !== 'snowGlobe') return 'идёт событие: ' + C.events.current;
      var l = C.events.lease && C.events.lease(); if (l && l.name !== 'snowGlobe') return 'событие в другой вкладке';
    }
    if (DEMO) return '';
    if (CF.respectQuiet && C.events.quietLeft && C.events.quietLeft('snowGlobe') > 0) return 'пауза после другого события';
    if (C.events.quietStrict && C.events.quietStrict('snowGlobe') > 0) return 'пауза после салюта';   // 18.12.2026: после салюта 15 минут ждут все
    var last = Math.max(lastEnd, +sget(CD_KEY) || 0, 0);
    if (Date.now() - last < CF.cooldownSec * 1000 && last > 0) return 'перерыв после прошлого шара';
    if (pointerDown) return 'идёт жест на экране';
    if (isField(D.activeElement)) return 'ввод текста';
    if (D.querySelector('dialog[open]')) return 'открыт диалог';
    if (!device.ok) return 'устройство: ' + device.why;
    return '';
  }

  /* =====================================================================
     4. Физика снежного шара
     ===================================================================== */
  var ev = null;   // текущее событие (одно на странице)
  var MAKE = null, SNOW_API_REF = null;   // общий снег темы (форма и размеры новых снежинок)
  var BIN = 6;
  function scaleH(H) { return Math.max(0.6, Math.min(1.4, H / 800)); }
  function peakCount() {
    var n = device.kind === 'phone' ? CF.particles.phone : device.kind === 'tablet' ? CF.particles.tablet : CF.particles.other;
    var low = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2);
    return Math.round(n * (low ? 0.6 : 1));
  }
  function particle(base) {
    var p = base || MAKE();
    p.vx = 0; p.vy = 0; p.rest = false;
    p.vt = 80 + p.s * 11 + rnd(-12, 12);       // скорость оседания: крупные быстрее (px/с на экране высотой 800)
    p.tau = 0.16 + p.s * 0.035;                 // инерция: крупные медленнее подхватываются вихрем
    p.al = p.al || 0.8;
    return p;
  }
  function newVortices(H, Wd) {
    var v = [], rc = 0.22 * Math.min(Wd, H) + 30, s0 = R() < 0.5 ? -1 : 1;
    for (var i = 0; i < CF.vortices; i++) {
      v.push({ x: rnd(0.3, 0.7) * Wd, y: (i + rnd(0.2, 0.8)) / CF.vortices * H, vx: rnd(-45, 45), vy: rnd(-45, 45), rc: rc * rnd(0.8, 1.25), sg: (i % 2 ? -1 : 1) * s0 });   // соседние вихри крутятся навстречу — снег не прижимается к стенкам
    }
    return v;
  }
  function pileReset() { ev.pile = new Float32Array(Math.ceil(ev.W / BIN) + 2); }
  function pileAdd(x, s) {
    var b = Math.max(0, Math.min(ev.pile.length - 1, Math.floor(x / BIN))), add = s * 0.55, cap = ev.pileMax;
    for (var d = -2; d <= 2; d++) { var j = b + d; if (j < 0 || j >= ev.pile.length) continue; ev.pile[j] = Math.min(cap, ev.pile[j] + add * (d === 0 ? 1 : d === 1 || d === -1 ? 0.6 : 0.25)); }
    ev.pileDirty = true;
  }
  function pileRelax() {   // угол естественного откоса: крутые места осыпаются в стороны — сугроб без «пиков»
    var h = ev.pile, n = h.length, lim = BIN * 0.55;
    for (var it = 0; it < 3; it++) for (var i = 0; i < n - 1; i++) {
      var d = h[i] - h[i + 1];
      if (d > lim) { var m = (d - lim) / 2; h[i] -= m; h[i + 1] += m; } else if (-d > lim) { var m2 = (-d - lim) / 2; h[i + 1] -= m2; h[i] += m2; }
    }
    ev.pileDirty = false;
  }
  function floorAt(x) { var b = Math.max(0, Math.min(ev.pile.length - 1, Math.floor(x / BIN))); return ev.H - ev.pile[b] * ev.pileK; }
  function boost(I) {   // встряхивание: подъём снега (и новые снежинки со «дна»), вихри сильнее, отсчёт покоя заново
    var H = ev.H, Wd = ev.W, k = scaleH(H), target = Math.round(ev.cap * (CF.weakShare + (1 - CF.weakShare) * I));
    if (ev.shakes && ev.t - ev.lastShake < 0.35) {   // продолжение того же встряхивания: только сильнее, без нового рисунка вихрей
      ev.E = Math.min(1.2, ev.E + 0.15 * I); ev.plume = Math.max(ev.plume * Math.exp(-(ev.t - ev.lastShake) / CF.plumeSec), I); ev.lastShake = ev.t; ev.maxI = Math.max(ev.maxI, I); ev.shakes++; return;
    }
    var share = 0.45 + 0.55 * I;   // какая часть осевшего снега поднимается
    ev.P.forEach(function (p) {
      if (p.rest && R() > share) return;
      p.rest = false;
      p.vy -= rnd(200, 600) * I * k * (p.y > H * 0.6 ? 1.2 : 0.5);
      p.vx += rnd(-1, 1) * 300 * I * k;
    });
    while (ev.P.length < target) {
      var p = particle(null);
      p.x = rnd(0, Wd); p.y = H - rnd(0, 0.08 * H);   // «со дна шара»
      p.vy = -rnd(380, 1050) * (0.45 + 0.55 * I) * k; p.vx = rnd(-1, 1) * 260 * I * k;
      ev.P.push(p);
    }
    ev.pile.fill(0); ev.P.forEach(function (p) { if (p.rest) pileAdd(p.x, p.s); });
    ev.E = Math.min(1.2, Math.max(ev.E, 0.4 + 0.7 * I) + (ev.shakes ? 0.2 * I : 0));
    ev.plume = I; ev.plumePh = rnd(0, 6.28); ev.plumeN = rnd(1.2, 2.2);
    ev.V = newVortices(H, Wd); ev.lastShake = ev.t; ev.melt = 0; ev.pileK = 1; ev.shakes++; ev.maxI = Math.max(ev.maxI, I);
  }
  /* =====================================================================
     4а. Объёмный снег (v2.0, WebGL 2): воздух — жидкость на сетке (несжимаемый поток, завихрения, стенки «шара»), в ней летят снежная
         пыль и тысячи хлопьев трёх планов; упавшие хлопья наращивают три гряды сугробов (угол естественного откоса, при сильном наклоне
         снег сползает); грани кристаллов вспыхивают, когда их нормаль ловит свет, — блеск меняется со временем и от наклона телефона.
         Нет WebGL 2 или контекст потерян — прежний вид на холсте темы (MODE2D).
     ===================================================================== */
  function createSnow(parent, cfg) {
    var cv = D.createElement('canvas'), gl = null;
    try { gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; }
    if (!gl) return null;
    cv.setAttribute('aria-hidden', 'true'); cv.setAttribute('data-snowglobe', '');
    cv.style.cssText = 'position:fixed;left:0;top:0;z-index:3;pointer-events:none;display:none';

    /* ---------- шейдеры ---------- */
    var HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';
    var COMMON = 'uint hu(uvec2 q){q=1103515245U*((q>>1U)^(q.yx));return 1103515245U*(q.x^(q.y>>3U));}' +
      'vec3 h3(ivec2 p){uint n=hu(uvec2(p+ivec2(32768)));uvec3 k=n*uvec3(n,n*16807U,n*48271U);return vec3(k&uvec3(0x7fffffffU))/float(0x7fffffff);}' +
      'vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.6667,.3333))*6.-3.)-1.,0.,1.);}';
    var VS_FULL = HEAD + 'void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}';
    // дымка, мягкий свет сбоку и клубы снежной пыли (плотность и скорость — из сетки воздуха; рисунок клубов течёт вместе с потоком)
    var FS_AIR = HEAD + 'uniform sampler2D uA,uN;uniform vec2 uS,uG;uniform float uPx,uT,uVeil,uDark,uFade,uK;out vec4 o;' +
      'vec4 cub(vec2 uv){vec2 q=uv*uG-.5,f=fract(q);q-=f;vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(q-.5+w1/g0+0.)/uG,b=(q+1.5+w3/g1)/uG;' +
      'return (texture(uA,vec2(a.x,a.y))*g0.x+texture(uA,vec2(b.x,a.y))*g1.x)*g0.y+(texture(uA,vec2(a.x,b.y))*g0.x+texture(uA,vec2(b.x,b.y))*g1.x)*g1.y;}' +
      'float puff(vec2 p){return texture(uN,p/310.).r*.62+texture(uN,p/118.+.37).r*.38;}' +
      'void main(){vec2 p=vec2(gl_FragCoord.x,uS.y*uPx-gl_FragCoord.y)/uPx,uv=p/uS;vec4 a=cub(uv);vec2 vel=(a.gb-.5)*3200.;float d=a.r;' +
      'float f0=fract(uT*.9),f1=fract(uT*.9+.5);vec2 q=p+vec2(0.,uT*14.);' +
      'float n=mix(puff(q-vel*f0*.2),puff(q-vel*f1*.2+91.),abs(f0*2.-1.));' +
      'float dn=max(0.,d*(.1+2.1*smoothstep(.28,.74,n))-.02);' +
      'float dl=cub(uv+vec2(-.05,-.05)).r;float sh=clamp(.62+(d-dl)*1.3+(n-.5)*.9,0.,1.);' +
      'vec3 lo=mix(vec3(.60,.70,.84),vec3(.20,.29,.46),uDark),hi=mix(vec3(.985,.992,1.),vec3(.70,.81,.97),uDark);' +
      'vec3 c=mix(lo,hi,sh);float al=(1.-exp(-dn*2.9))*mix(.93,.72,uDark);' +
      'vec3 vc=mix(vec3(.13,.28,.50),vec3(.015,.035,.085),uDark);float va=uVeil*mix(.46,.42,uDark)*(1.-.22*uv.y);' +
      'float gw=exp(-dot((uv-vec2(.08,.02))*vec2(1.2,1.),(uv-vec2(.08,.02))*vec2(1.2,1.))*3.2)*uVeil;' +
      'vec3 ad=mix(vec3(1.,.86,.66)*.20,vec3(.42,.58,.95)*.13,uDark)*gw;' +
      'o=vec4(vc*va,va);o=vec4(c*al,al)+o*(1.-al);o.rgb+=ad*(1.-al*.6);o*=uFade;' +
      'o.rgb+=(texture(uN,gl_FragCoord.xy/256.).a-.5)/255.*step(.002,o.a);}';
    var VS_FL = HEAD + 'layout(location=0)in vec4 aP;layout(location=1)in vec4 aR;layout(location=2)in vec2 aV;uniform vec2 uS;uniform float uPx,uFade;' +
      'out mat2 vM;out float vA;flat out float vS;flat out float vL;' +
      'void main(){if(aP.z<=0.||aR.z<=0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}float sp=length(aV),st=1.+clamp(sp*.016/max(aP.z,3.)*1.6-.12,0.,3.2);' +
      'if(aP.w>13.5)st=min(st,1.25);vec2 d=sp>1.?aV/sp:vec2(0.,1.);float c=cos(aR.x),s=sin(aR.x),q=aP.w>13.5?1.:mix(max(.34,abs(cos(aR.y))),1.,clamp(st-1.,0.,1.));' +
      'mat2 A=mat2(d.x,-d.y*st,d.y,d.x*st);mat2 Rm=mat2(c,s/q,-s,c/q);vM=Rm*A;' +
      'gl_Position=vec4(aP.x/uS.x*2.-1.,1.-aP.y/uS.y*2.,0.,1.);gl_PointSize=max(1.5,aP.z*st*uPx);vA=aR.z/pow(st,.55)*uFade;vS=aP.w;vL=.78+.22*cos(aR.y*1.3+aR.w*6.28);}';
    var FS_FL = HEAD + 'precision highp sampler2DArray;uniform sampler2DArray uF;uniform float uDark,uHaze;in mat2 vM;in float vA;flat in float vS;flat in float vL;out vec4 o;' +
      'void main(){vec2 q=vM*(gl_PointCoord*2.-1.);if(max(abs(q.x),abs(q.y))>1.)discard;vec4 t=texture(uF,vec3(q*.5+.5,vS));float a=t.a;if(a<.004)discard;float l=t.r/a*vL;' +
      'vec3 lo=mix(vec3(.60,.71,.86),vec3(.30,.41,.62),uDark),hi=mix(vec3(1.),vec3(.88,.94,1.),uDark);vec3 c=mix(lo,hi,clamp(l,0.,1.));c=mix(c,lo,uHaze);o=vec4(c,1.)*(a*vA);}';
    // блик: ядро и тонкие лучи; цвет — слабая дисперсия льда
    var VS_GL = HEAD + 'layout(location=0)in vec4 aP;layout(location=1)in vec2 aQ;uniform vec2 uS;uniform float uPx;out float vG;flat out float vH;flat out float vR;' +
      'void main(){gl_Position=vec4(aP.x/uS.x*2.-1.,1.-aP.y/uS.y*2.,0.,1.);gl_PointSize=min(aP.z*uPx,120.);vG=aP.w;vH=aQ.x;vR=aQ.y;}';
    var FS_GL = HEAD + 'uniform float uFade,uDark;in float vG;flat in float vH;flat in float vR;out vec4 o;' + COMMON +
      'void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float c=cos(vR),s=sin(vR);q=mat2(c,s,-s,c)*q;vec2 a=abs(q);' +
      'float core=exp(-r*60.)*1.7+exp(-r*10.)*.24;float ray=exp(-a.y*34.)*exp(-a.x*4.6)+exp(-a.x*34.)*exp(-a.y*4.6);vec2 e=abs(vec2(q.x+q.y,q.x-q.y))*.7071;ray+=.35*(exp(-e.y*44.)*exp(-e.x*8.)+exp(-e.x*44.)*exp(-e.y*8.));' +
      'float w=(1.-r);vec3 h=hue(vH+sqrt(r)*.35);vec3 col=mix(vec3(1.),h,.20+.72*smoothstep(.005,.22,r));float k=(core+ray*.95*vG)*w*w*vG*uFade;o=vec4(col*k*mix(1.05,.95,uDark),k*mix(.55,0.,uDark));}';
    // гряда сугроба: форма — из накопленного снега, поверхность повёрнута к зрителю, свет сбоку, голубые тени, застывшая рябь, искры
    var FS_DR = HEAD + 'uniform highp sampler2D uH;uniform sampler2D uN;uniform vec2 uS,uLt;uniform float uPx,uT,uDark,uFade,uK,uB,uSpark;uniform int uL,uNb;out vec4 o;' + COMMON +
      'vec2 hg(int l,float x){float f=x/uB-.5;float i=floor(f);f-=i;float s=0.,d=0.;vec4 w=vec4((1.-f)*(1.-f)*(1.-f),4.-6.*f*f+3.*f*f*f,1.+3.*f+3.*f*f-3.*f*f*f,f*f*f)/6.,g=vec4(-.5*(1.-f)*(1.-f),1.5*f*f-2.*f,-1.5*f*f+f+.5,.5*f*f);' +
      'for(int k=0;k<4;k++){float h=texelFetch(uH,ivec2(clamp(int(i)+k-1,0,uNb-1),l),0).r;s+=h*w[k];d+=h*g[k];}return vec2(s,d/uB)*uK;}' +
      'vec3 N(vec2 u){return texture(uN,u).rgb-vec3(0.,.5,.5);}' +
      'void main(){vec2 p=vec2(gl_FragCoord.x,uS.y*uPx-gl_FragCoord.y)/uPx;float fl=float(uL);vec2 hs=hg(uL,p.x);if(hs.x<.6)discard;float am=min(1.,hs.x/26.);' +
      'float e=((texture(uN,vec2(p.x/173.,fl*.31+.13)).r-.5)*9.+(texture(uN,vec2(p.x/41.,fl*.17+.4)).r-.5)*3.2+(texture(uN,p/19.).r-.5)*2.6)*am;' +
      'float top=uS.y-hs.x+e,d=p.y-top;float cov=smoothstep(-.9,1.1,d+(h3(ivec2(gl_FragCoord.xy)).y-.5)*.8)*smoothstep(.6,5.,hs.x);if(cov<=.003)discard;d=max(d,0.);' +
      'float w=9.+d*.55;float s1=(hg(uL,p.x+w).x-hg(uL,p.x-w).x)/(2.*w);float sl=mix(hs.y,s1,clamp(d/24.,0.,1.))*(.35+.65*exp(-d/(60.+hs.x*.5)));' +
      'float v=d*1.25+30.*(1.-exp(-d/11.)),x=p.x+fl*211.;' +
      'vec3 a=N(vec2(x,v*1.5)/420.),b=N(vec2(x+v*.4,v*2.1)/170.+.3),c=N(vec2(x*.8+v*.5,v*3.2)/74.+.6),g=N(vec2(x,v*1.6)/23.);' +
      'vec2 bp=(a.gb*.62+b.gb*.34+c.gb*.17+g.gb*.15)*am;float roll=1.-exp(-d/(30.+12.*fl));' +
      'vec3 n=normalize(vec3(-sl*1.25+bp.x*1.5,mix(1.,.50,roll)+bp.y*.7,mix(.16,.86,roll)-bp.y*.5));' +
      'vec3 Ld=normalize(vec3(-.66+uLt.x*.5,.52,.34+uLt.y*.25));float nl=dot(n,Ld);float lit=smoothstep(.02,1.06,nl);' +
      'vec3 sh=mix(vec3(.50,.645,.85),vec3(.085,.15,.30),uDark),md=mix(vec3(.80,.875,.965),vec3(.27,.38,.60),uDark),li=mix(vec3(1.,.996,.985),vec3(.76,.86,.99),uDark);' +
      'vec3 col=lit<.5?mix(sh,md,lit*2.):mix(md,li,lit*2.-1.);' +
      'col+=mix(vec3(.08,.07,.05),vec3(.16,.20,.26),uDark)*exp(-d/4.5)*(.4+.6*lit);' +                                   // тонкая кромка просвечивает
      'col-=(1.-lit)*.05*(a.r+b.r*.5-.7);' +
      'if(uL<2){float tn=uS.y-hg(uL+1,p.x).x;float ao=exp(-max(0.,tn-p.y)/(13.+hs.x*.07))*smoothstep(2.,14.,uS.y-tn);col*=1.-ao*mix(vec3(.34,.26,.15),vec3(.45,.40,.30),uDark);}' +   // тень у ближней гряды
      'col=mix(col,mix(vec3(.70,.79,.90),vec3(.12,.19,.34),uDark),(2.-fl)*.15);' +
      'col+=(h3(ivec2(gl_FragCoord.xy)).x-.5)*mix(.035,.03,uDark);' +                                                     // зерно снега
      'vec3 sp=vec3(0.);vec2 tg=uLt*1.7+n.xy*.45+vec2(sin(uT*.31),cos(uT*.23))*.55;' +
      'for(int k=0;k<3;k++){float s=k==0?1.9:k==1?2.9:4.6;vec2 gp=vec2(p.x,p.y+(1.-uK)*90.)/s;ivec2 id=ivec2(floor(gp));vec3 r=h3(id+ivec2(k*131,uL*977)),r2=h3(id.yx+ivec2(uL*53+7,k*389));' +
      'vec2 q=fract((r2.xy*2.-1.-tg)*.5+.5)*2.-1.;float al=exp(-dot(q,q)*(k==2?60.:34.));float ds=length(fract(gp)-.5-(r.xy-.5)*.5);' +
      'float pw=r.z*r.z*r.z;float m=al*smoothstep(k==2?.34:.44,.04,ds)*(.12+1.25*pw);sp+=mix(vec3(1.),hue(r2.z+al*.5+uT*.05),k==0?.25:.62)*m*(k==2?1.7:1.2);}' +
      'float gate=.35+.65*lit;float sl1=clamp(max(sp.r,max(sp.g,sp.b))*gate*uSpark,0.,1.);col*=1.-.55*sl1*(1.-uDark);col+=sp*gate*uSpark*mix(1.05,.95,uDark);' +
      'float al=cov*uFade;o=vec4(min(col,vec3(1.))*al,al);}';

    function prog(vs, fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (a) { var s = gl.createShader(a[0]); gl.shaderSource(s, a[1]); gl.compileShader(s); gl.attachShader(p, s); p['s' + a[0]] = s; });
      gl.linkProgram(p); return p;
    }
    var PR = { air: prog(VS_FULL, FS_AIR), fl: prog(VS_FL, FS_FL), gl: prog(VS_GL, FS_GL), dr: prog(VS_FULL, FS_DR) }, U = {}, linked = false;
    function link() {   // проверка — при первом кадре: до этого драйвер собирает шейдеры, не задерживая страницу
      linked = true;
      for (var k in PR) {
        if (!gl.getProgramParameter(PR[k], gl.LINK_STATUS)) { S.error = k + ': ' + (gl.getProgramInfoLog(PR[k]) || '') + (gl.getShaderInfoLog(PR[k]['s' + gl.FRAGMENT_SHADER]) || '') + (gl.getShaderInfoLog(PR[k]['s' + gl.VERTEX_SHADER]) || ''); return false; }
        U[k] = {}; for (var i = 0, n = gl.getProgramParameter(PR[k], gl.ACTIVE_UNIFORMS); i < n; i++) { var u = gl.getActiveUniform(PR[k], i); U[k][u.name] = gl.getUniformLocation(PR[k], u.name); }
      }
      return true;
    }

    /* ---------- текстуры ---------- */
    function tex(target, min, mag, wrap) { var t = gl.createTexture(); gl.bindTexture(target, t); gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap); return t; }
    // бесшовный шум: R — высота, G и B — уклоны по x и y, A — белый шум
    var tN = tex(gl.TEXTURE_2D, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT);
    (function () {
      var n = 256, h = new Float32Array(n * n), amp = 0.5, sm = 0;
      for (var o = 0, f = 4; o < 5; o++, f *= 2, amp *= 0.5) {
        var g = new Float32Array(f * f); for (var i = 0; i < g.length; i++) g[i] = R();
        for (var y = 0; y < n; y++) { var fy = y / n * f, y0 = fy | 0, ty = fy - y0, y1 = (y0 + 1) % f; ty = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
          for (var x = 0; x < n; x++) { var fx = x / n * f, x0 = fx | 0, tx = fx - x0, x1 = (x0 + 1) % f; tx = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
            var a = g[y0 * f + x0], b = g[y0 * f + x1], c = g[y1 * f + x0], d = g[y1 * f + x1]; h[y * n + x] += amp * (a + (b - a) * tx + (c + (d - c) * tx - a - (b - a) * tx) * ty); } }
        sm += amp;
      }
      var px = new Uint8Array(n * n * 4);
      for (var Y = 0; Y < n; Y++) for (var X = 0; X < n; X++) {
        var k = Y * n + X, hx = (h[Y * n + (X + 1) % n] - h[Y * n + (X + n - 1) % n]) / sm, hy = (h[((Y + 1) % n) * n + X] - h[((Y + n - 1) % n) * n + X]) / sm;
        px[k * 4] = Math.max(0, Math.min(255, h[k] / sm * 255)); px[k * 4 + 1] = Math.max(0, Math.min(255, 127.5 + hx * 1700)); px[k * 4 + 2] = Math.max(0, Math.min(255, 127.5 + hy * 1700)); px[k * 4 + 3] = R() * 255;
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.generateMipmap(gl.TEXTURE_2D);
    })();
    // снежинки: 0–5 — рыхлые хлопья (слипшиеся кристаллы), 6–8 — крупа, 9–13 — дендриты, 14 — хлопок не в фокусе
    var NSP = 15, SZ = 128, tF = tex(gl.TEXTURE_2D_ARRAY, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 8, gl.RGBA8, SZ, SZ, NSP);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    (function () {
      var c = D.createElement('canvas'); c.width = c.height = SZ; var g = c.getContext('2d', { willReadFrequently: true }), r = SZ / 2;
      function soft(x, y, rad, al, sh) { var q = g.createRadialGradient(x, y, 0, x, y, rad); q.addColorStop(0, 'rgba(' + sh + ',' + sh + ',' + sh + ',' + al + ')'); q.addColorStop(0.55, 'rgba(' + sh + ',' + sh + ',' + sh + ',' + al * 0.55 + ')'); q.addColorStop(1, 'rgba(' + sh + ',' + sh + ',' + sh + ',0)'); g.fillStyle = q; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      function star(L, det) {   // ветви кристалла: шесть одинаковых лучей с боковыми побегами под 60°
        var br = []; for (var i = 0; i < det; i++) br.push([0.2 + 0.72 * (i + rnd(0.1, 0.5)) / det, rnd(0.55, 1) * (0.40 - 0.30 * Math.abs(i / det - 0.42))]);
        return function () { g.beginPath(); for (var k = 0; k < 6; k++) { g.save(); g.rotate(k * Math.PI / 3); g.moveTo(0, 0); g.lineTo(0, -L); br.forEach(function (b) { for (var q = -1; q <= 1; q += 2) { var y = -L * b[0], l = L * b[1]; g.moveTo(0, y); g.lineTo(q * l * 0.866, y - l * 0.5); if (b[1] > 0.2) { g.moveTo(q * l * 0.5, y - l * 0.29); g.lineTo(q * l * 0.5, y - l * 0.29 - L * 0.09); } } }); g.restore(); } };
      }
      for (var i = 0; i < NSP; i++) {
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, SZ, SZ); g.translate(r, r); g.lineCap = 'round'; g.lineJoin = 'round';
        if (i < 6) {
          var parts = 7 + i, sx = rnd(0.75, 1), sy = rnd(0.6, 0.95);
          for (var b = 0; b < parts; b++) { var a = rnd(0, 6.28), q = Math.pow(R(), 0.7) * r * 0.52, X = Math.cos(a) * q * sx, Y = Math.sin(a) * q * sy; soft(X, Y, rnd(0.2, 0.42) * r, 0.5, Math.round(235 - (X + Y) / r * 45)); }
          for (b = 0; b < parts + 5; b++) { var a2 = rnd(0, 6.28), q2 = Math.pow(R(), 0.6) * r * 0.6; g.save(); g.translate(Math.cos(a2) * q2 * sx, Math.sin(a2) * q2 * sy); g.rotate(rnd(0, 6.28)); g.scale(1, rnd(0.35, 1)); star(rnd(0.14, 0.30) * r, 3)(); g.strokeStyle = 'rgba(255,255,255,' + rnd(0.45, 0.9).toFixed(2) + ')'; g.lineWidth = rnd(1.6, 3); g.stroke(); g.restore(); }
        } else if (i < 9) {
          for (var m = 0; m < 5; m++) { var a3 = rnd(0, 6.28), q3 = R() * r * 0.24; soft(Math.cos(a3) * q3, Math.sin(a3) * q3, rnd(0.45, 0.68) * r, 0.62, Math.round(rnd(225, 255))); }
        } else if (i < 14) {
          var st = star(r * 0.88, 5 + i % 3), hx = function (rad) { g.beginPath(); for (var k = 0; k < 6; k++) g.lineTo(Math.sin(k * Math.PI / 3) * rad, -Math.cos(k * Math.PI / 3) * rad); g.closePath(); };
          soft(0, 0, r * 0.95, 0.30, 225); st(); g.strokeStyle = 'rgba(205,205,205,.35)'; g.lineWidth = 6; g.stroke(); st(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.stroke();
          hx(r * rnd(0.16, 0.26)); g.fillStyle = 'rgba(235,235,235,.65)'; g.fill(); g.lineWidth = 2; g.stroke();
        } else { var w = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.96); w.addColorStop(0, 'rgba(255,255,255,.55)'); w.addColorStop(0.62, 'rgba(255,255,255,.60)'); w.addColorStop(0.82, 'rgba(255,255,255,.40)'); w.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = w; g.fillRect(-r, -r, SZ, SZ); }
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, SZ, SZ, 1, gl.RGBA, gl.UNSIGNED_BYTE, c);
      }
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    })();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    var tA = tex(gl.TEXTURE_2D, gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE), tH = tex(gl.TEXTURE_2D, gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);

    /* ---------- состояние ---------- */
    var S = { error: '', lost: false, flying: 0, landed: 0, scale: 1, cap: 0 }, w = 0, h = 0, px = 1, K = 1, T = 0, storm = 0, light = [0, 0], dk = 0;
    var NX, NY, cs, u, v, u0, v0, dn, dn0, pr, dv, air;                      // сетка воздуха
    var col = new Float32Array(20), cum = new Float32Array(21);               // снег по ширине экрана: доля слева от каждой колонки
    var cnt, cn2;                                                             // сколько хлопьев в ячейке: снег не сбивается в комок
    var MAXP = cfg.count, BAND = [0, 0, 0, 0, 0], P = {}, VB, vb, vaF, GB, gb, vaG, MAXG = 700, nG = 0;
    ['x', 'y', 'vx', 'vy', 's', 'rot', 'vr', 'ph', 'pr', 'vt', 'tau', 'al', 'sd', 'wt', 'yt', 'up'].forEach(function (k) { P[k] = new Float32Array(MAXP); });
    P.k = new Uint8Array(MAXP); P.on = new Uint8Array(MAXP); P.b = new Uint8Array(MAXP); P.lite = new Uint8Array(MAXP);
    var BW = 5, NB = 0, HT, gain, vol = [0, 0, 0], goal = [1, 1, 1], SPR = [0.2, 0.16, 0.12, 0.08, 0.04], snowT = 0, hTex, jets = [], stirs = [], stars = [], dust = [];
    (function () {   // планы: дальний, средний, ближний и редкие хлопья у самого стекла; у каждой частицы план постоянный
      var sh = [0.44, 0.335, 0.21, 0.015], at = 0;
      for (var b = 0; b < 4; b++) { BAND[b] = at; var n = b === 3 ? MAXP - at : Math.round(MAXP * sh[b]); for (var i = at; i < at + n; i++) { P.b[i] = b; dress(i); } at += n; }
      BAND[4] = MAXP;
      VB = new Float32Array(MAXP * 10); GB = new Float32Array(MAXG * 6);
      vaF = gl.createVertexArray(); gl.bindVertexArray(vaF); vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, VB.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 40, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 40, 16); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 40, 32);
      vaG = gl.createVertexArray(); gl.bindVertexArray(vaG); gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, GB.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
      gl.bindVertexArray(null);
    })();
    var va0 = gl.createVertexArray();
    function dress(i) {   // облик и «вес» хлопка
      var b = P.b[i], r = R(), s;
      if (b === 0) { s = rnd(2.2, 4.2); P.k[i] = 6 + (R() * 3 | 0); P.al[i] = rnd(0.6, 0.95); }
      else if (b === 1) { s = r < 0.7 ? rnd(3.2, 5.6) : rnd(5.6, 9.5); P.k[i] = s < 5.6 ? 6 + (R() * 3 | 0) : R() * 6 | 0; P.al[i] = rnd(0.72, 0.97); }
      else if (b === 2) { s = r < 0.5 ? rnd(4.5, 7.5) : r < 0.91 ? rnd(8, 15) : rnd(11, 17); P.k[i] = r < 0.5 ? 6 + (R() * 3 | 0) : r < 0.91 ? R() * 6 | 0 : 9 + (R() * 5 | 0); P.al[i] = rnd(0.85, 1); }
      else { s = rnd(30, 74); P.k[i] = 14; P.al[i] = rnd(0.16, 0.34); }
      P.s[i] = s; P.sd[i] = R(); P.rot[i] = rnd(0, 6.28); P.vr[i] = rnd(-1.1, 1.1); P.ph[i] = rnd(0, 6.28); P.pr[i] = rnd(0.8, 2.6);
      P.vt[i] = (b === 0 ? rnd(92, 140) : b === 1 ? rnd(120, 180) : b === 2 ? rnd(155, 225) : rnd(210, 290));
      P.tau[i] = 0.05 + Math.min(0.22, s * 0.013) + (b === 3 ? 0.1 : 0);
    }
    function size(W1, H1) {
      var ow = w, oh = h, oHT = HT, oNB = NB; w = W1; h = H1;
      K = scaleH(h); resize();
      NX = w < h ? 26 : Math.round(26 * Math.min(2, w / h)); cs = w / NX; NY = Math.max(8, Math.round(h / cs)); var n = (NX + 2) * (NY + 2);
      u = new Float32Array(n); v = new Float32Array(n); u0 = new Float32Array(n); v0 = new Float32Array(n); dn = new Float32Array(n); dn0 = new Float32Array(n); pr = new Float32Array(n); dv = new Float32Array(n); air = new Uint8Array(NX * NY * 4); cnt = new Float32Array(n); cn2 = new Float32Array(n);
      NB = Math.ceil(w / BW); HT = [0, 1, 2].map(function () { return new Float32Array(NB); }); hTex = new Float32Array(NB * 3);
      gain = [0, 1, 2].map(function (l) {   // где намело больше: 2–3 пологих гребня, у каждой гряды свои
        var a = new Float32Array(NB), s = 0, f = (rnd(0.75, 1.15) + l * 0.28) * Math.max(1, w / 620), p1 = rnd(0, 6.28), p2 = rnd(0, 6.28), p3 = rnd(0, 6.28);
        for (var i = 0; i < NB; i++) { var x = i / NB, q = x * 6.28 * f + p1 + 0.55 * Math.sin(x * 6.28 * f + p1); a[i] = 1 + 0.44 * Math.sin(q) + 0.13 * Math.sin(x * 6.28 * f * 2.1 + p2) + 0.03 * Math.sin(x * 6.28 * f * 5.1 + p3); s += a[i]; }
        for (i = 0; i < NB; i++) a[i] *= NB / s; return a;
      });
      if (oHT && ow && oh) for (var l = 0; l < 3; l++) for (var i = 0; i < NB; i++) HT[l][i] = oHT[l][Math.min(oNB - 1, Math.floor(i / NB * oNB))] * Math.min(1, h / oh);
      if (ow) for (i = 0; i < MAXP; i++) { P.x[i] *= w / ow; P.y[i] *= h / oh; }
      gl.bindTexture(gl.TEXTURE_2D, tH); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, NB, 3, 0, gl.RED, gl.FLOAT, null);
      gl.bindTexture(gl.TEXTURE_2D, tA); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, NX, NY, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      stars = []; for (i = 0; i < Math.min(420, w * 0.62); i++) stars.push({ x: rnd(0, w), l: i % 3, d: Math.pow(R(), 1.5), ph: rnd(0, 6.28), sp: rnd(0.6, 1.9), s: R() < 0.2 ? rnd(34, 58) : rnd(9, 24), sd: R() });
      dust = []; for (i = 0; i < Math.min(260, w * 0.34); i++) dust.push({ x: rnd(0, w), y: rnd(0.12, 1) * h, ph: rnd(0, 6.28), sp: rnd(1, 3), s: rnd(7, 15), sd: R(), vx: rnd(-9, 9) });
    }
    function resize() { px = Math.min(2, W.devicePixelRatio || 1) * S.scale; cv.width = Math.round(w * px); cv.height = Math.round(h * px); cv.style.width = w + 'px'; cv.style.height = h + 'px'; }

    /* ---------- воздух: несжимаемая жидкость на сетке (перенос назад по потоку, проекция, усиление завихрений) ---------- */
    function walls(a, m) {
      var n = NX + 2, i;
      for (i = 1; i <= NY; i++) { a[i * n] = m === 1 ? -a[i * n + 1] : a[i * n + 1]; a[i * n + NX + 1] = m === 1 ? -a[i * n + NX] : a[i * n + NX]; }
      for (i = 0; i < n; i++) { a[i] = m === 2 ? -a[n + i] : a[n + i]; a[(NY + 1) * n + i] = m === 2 ? -a[NY * n + i] : a[NY * n + i]; }
    }
    function advect(d, s, dt, m) {
      var n = NX + 2, k = dt / cs;
      for (var j = 1; j <= NY; j++) for (var i = 1; i <= NX; i++) {
        var q = j * n + i, x = i - k * u0[q], y = j - k * v0[q]; if (x < 0.5) x = 0.5; else if (x > NX + 0.5) x = NX + 0.5; if (y < 0.5) y = 0.5; else if (y > NY + 0.5) y = NY + 0.5;
        var a = x | 0, b = y | 0, fx = x - a, fy = y - b, z = b * n + a; d[q] = (s[z] * (1 - fx) + s[z + 1] * fx) * (1 - fy) + (s[z + n] * (1 - fx) + s[z + n + 1] * fx) * fy;
      }
      walls(d, m);
    }
    function project() {
      var n = NX + 2, i, j, q;
      for (j = 1; j <= NY; j++) for (i = 1; i <= NX; i++) { q = j * n + i; dv[q] = -0.5 * (u[q + 1] - u[q - 1] + v[q + n] - v[q - n]); }
      walls(dv, 0);
      for (var it = 0; it < 14; it++) { for (j = 1; j <= NY; j++) for (i = 1; i <= NX; i++) { q = j * n + i; pr[q] += 1.5 * ((dv[q] + pr[q - 1] + pr[q + 1] + pr[q - n] + pr[q + n]) * 0.25 - pr[q]); } walls(pr, 0); }
      for (j = 1; j <= NY; j++) for (i = 1; i <= NX; i++) { q = j * n + i; u[q] -= 0.5 * (pr[q + 1] - pr[q - 1]); v[q] -= 0.5 * (pr[q + n] - pr[q - n]); }
      walls(u, 1); walls(v, 2);
    }
    function wind(dt, gx, gy) {
      var n = NX + 2, i, j, q, t;
      for (var a = jets.length - 1; a >= 0; a--) {   // выбросы снега со дна сразу после встряхивания
        var J = jets[a]; J.t += dt; if (J.t < 0) continue; if (J.t > J.dur) { jets.splice(a, 1); continue; }
        var pw = Math.sin(Math.PI * Math.min(1, J.t / J.dur + 0.18)), top = h * 0.62;
        for (j = 1; j <= NY; j++) { var y = (j - 0.5) * cs; if (y < top) continue; for (i = 1; i <= NX; i++) { t = ((i - 0.5) * cs - J.x) / J.r; t = Math.exp(-t * t) * pw; if (t < 0.02) continue; q = j * n + i; var g = Math.min(1, dt * 16) * t; v[q] += (-J.v - v[q]) * g; u[q] += (J.v * J.a - u[q]) * g * 0.8; if (y > h * 0.8) dn[q] = Math.min(1.7, dn[q] + dt * 13 * t * J.p); } }
      }
      stirs.forEach(function (s) {   // затухающее общее кружение
        s.x += s.vx * dt; s.y += s.vy * dt; if (s.x < w * 0.2 || s.x > w * 0.8) s.vx = Math.abs(s.vx) * (s.x < w * 0.5 ? 1 : -1); if (s.y < h * 0.15 || s.y > h * 0.8) s.vy = Math.abs(s.vy) * (s.y < h * 0.5 ? 1 : -1);
        var f = storm * 1500 * K * dt * s.sg; if (Math.abs(f) < 0.3) return;
        for (j = 1; j <= NY; j++) for (i = 1; i <= NX; i++) { var dx = ((i - 0.5) * cs - s.x) / s.r, dy = ((j - 0.5) * cs - s.y) / s.r, e = Math.exp(-dx * dx - dy * dy); if (e < 0.03) continue; q = j * n + i; u[q] -= dy * e * f; v[q] += dx * e * f; }
      });
      // завихрения не размываются сеткой; снежная пыль тяжелее воздуха — тянет его вниз
      for (j = 1; j <= NY; j++) for (i = 1; i <= NX; i++) { q = j * n + i; dv[q] = v[q + 1] - v[q - 1] - u[q + n] + u[q - n]; }
      walls(dv, 0);
      for (j = 2; j < NY; j++) for (i = 2; i < NX; i++) { q = j * n + i; var ax = Math.abs(dv[q + 1]) - Math.abs(dv[q - 1]), ay = Math.abs(dv[q + n]) - Math.abs(dv[q - n]), l = Math.sqrt(ax * ax + ay * ay) + 1; u[q] += dt * 3.4 * ay / l * dv[q]; v[q] -= dt * 3.4 * ax / l * dv[q]; }
      var dr = Math.exp(-dt / (1.1 + 1.2 * storm)), dd = Math.exp(-dt / cfg.powderSec), bu = 150 * K * dt;
      for (q = 0; q < u.length; q++) { u[q] = u[q] * dr + gx * dn[q] * bu; v[q] = v[q] * dr + gy * dn[q] * bu; }
      project(); u0.set(u); v0.set(v); advect(u, u0, dt, 1); advect(v, v0, dt, 2); dn0.set(dn); advect(dn, dn0, dt, 0); project();
      for (q = 0; q < dn.length; q++) dn[q] *= dd;
    }
    function surf(l, x) { var f = x / BW - 0.5, i = Math.floor(f); f -= i; var a = HT[l][i < 0 ? 0 : i >= NB ? NB - 1 : i], b = HT[l][i + 1 < 0 ? 0 : i + 1 >= NB ? NB - 1 : i + 1]; return h - a - (b - a) * f; }
    function bump(H0, b, m) { for (var d = -4; d <= 4; d++) { var j = b + d; if (j < 0) j = -j - 1; if (j >= NB) j = 2 * NB - 1 - j; if (j >= 0 && j < NB) H0[j] += m * SPR[d < 0 ? -d : d]; } }
    function land(l, x, m) {   // часть снега ложится там, где упал хлопок, остальное ветер переносит туда, где по рельефу не хватает
      var H0 = HT[l], G = gain[l], b = Math.max(0, Math.min(NB - 1, x / BW | 0)), t = goal[l]; m *= vol[l] / BW;
      if (H0[b] < t * G[b] * 1.1) { bump(H0, b, m * 0.4); m *= 0.6; }
      var best = 0, bd = -1e9; for (var k = 0; k < 4; k++) { var c = R() * NB | 0, q = t * G[c] - H0[c]; if (q > bd) { bd = q; best = c; } } bump(H0, best, m);
    }
    function settle(dt, tn) {   // откос: круче ≈27° снег осыпается; при наклоне телефона «низ» смещается, и сугроб сползает
      var lim = 0.5 * BW, sh = tn * BW, m = Math.min(0.5, dt * 14), df = Math.min(0.3, dt * 5);
      for (var l = 0; l < 3; l++) { var H0 = HT[l]; for (var it = 0; it < 4; it++) for (var i = 0; i < NB - 1; i++) { var d = H0[i] - H0[i + 1] + sh, e = d > lim ? d - lim : d < -lim ? d + lim : 0, f = e * m + (d - sh) * df; if (f > 0) f = Math.min(f, H0[i]); else f = -Math.min(-f, H0[i + 1]); H0[i] -= f; H0[i + 1] += f; } }
    }

    S.start = function (W1, H1, flakes, dark) {
      if (!cv.parentNode) parent.appendChild(cv); cv.style.display = 'block'; P.lite.fill(0); P.up.fill(0); S.ending = false; w = 0; HT = null; P.on.fill(0); jets = []; T = 0; storm = 0; size(W1, H1); dk = dark ? 1 : 0; S.landed = 0;
      (flakes || []).slice(0, BAND[3] - BAND[2]).forEach(function (f, n) { var i = BAND[1] + n * 2 + (f.s > 8 ? 1 : 0); if (i >= BAND[3]) return; P.x[i] = f.x; P.y[i] = f.y; P.vx[i] = 0; P.vy[i] = 40; P.on[i] = 1; P.wt[i] = 0; });   // снежинки, которые уже шли на экране, подхватывает поток
    };
    S.boost = function (I, dir, again) {
      var k = 0.5 + 0.5 * I, n = w > 700 ? 5 : 3, side = dir || (R() < 0.5 ? -1 : 1), nb, i, l, b;
      storm = Math.min(1.15, Math.max(storm, 0.35 + 0.65 * I));
      if (again) { jets.forEach(function (J) { J.v = Math.max(J.v, 1600 * k * K); }); return; }
      for (i = 0; i < n; i++) jets.push({ x: (i + rnd(0.2, 0.8)) / n * w, r: w / n * rnd(0.32, 0.55), v: rnd(1250, 1900) * k * K, a: side * rnd(0.05, 0.42) * (i % 2 ? -0.7 : 1), t: -rnd(0, 0.12), dur: rnd(0.45, 0.7), p: rnd(0.7, 1.15) * k });
      stirs = []; for (i = 0; i < 3; i++) stirs.push({ x: rnd(0.25, 0.75) * w, y: (i + rnd(0.3, 0.7)) / 3 * h, vx: rnd(-60, 60), vy: rnd(-50, 50), r: Math.min(w, h) * rnd(0.3, 0.45), sg: (i % 2 ? -1 : 1) * side });
      var take = 0.5 + 0.5 * I, keep = 1 - take * 0.92, base = Math.min(h, w * 1.7), want = [cfg.drift[0], cfg.drift[1], cfg.drift[2]], share = cfg.weakShare + (1 - cfg.weakShare) * I;
      for (l = 0; l < 3; l++) {
        var left = 0; for (b = 0; b < NB; b++) { HT[l][b] *= keep; left += HT[l][b]; } left /= NB;
        var act = Math.round((BAND[l + 1] - BAND[l]) * share), up = 0;
        for (i = BAND[l]; i < BAND[l] + act; i++) { if (!P.on[i]) launch(i, k); up++; }
        for (i = BAND[l]; i < BAND[l + 1]; i++) if (i >= BAND[l] + act && P.on[i]) up++;
        goal[l] = want[l] * base * (0.42 + 0.58 * share); vol[l] = Math.max(0, goal[l] - left) * w / Math.max(1, up);   // весь поднятый снег ложится гребнями нужной высоты
      }
      nb = Math.round((MAXP - BAND[3]) * share); for (i = BAND[3]; i < BAND[3] + nb; i++) if (!P.on[i]) launch(i, k);
    };
    function launch(i, k) {
      var J = jets[jets.length - 1 - (R() * Math.min(jets.length, w > 700 ? 5 : 3) | 0)], l = Math.min(2, P.b[i]);
      dress(i); P.lite[i] = 0; P.on[i] = 1; P.wt[i] = Math.pow(R(), 1.4) * 0.42;
      P.x[i] = R() < 0.72 && J ? Math.max(3, Math.min(w - 3, J.x + (R() + R() + R() - 1.5) * J.r * 1.1)) : rnd(3, w - 3); P.y[i] = Math.min(h + 4, surf(l, P.x[i]) + rnd(0, 6));
      P.yt[i] = h * (1 - (0.35 + 0.65 * k) * (0.06 + 0.92 * R())); P.up[i] = rnd(0.7, 1.25);   // докуда выброс поднимет хлопок
      var sp = rnd(300, 1150) * k * K; P.vy[i] = -sp; P.vx[i] = rnd(-0.3, 0.3) * sp;
    }
    S.step = function (dt, gx, gy, lt) {
      T += dt; storm *= Math.exp(-dt / cfg.stormSec); light[0] += (lt[0] - light[0]) * Math.min(1, dt * 6); light[1] += (lt[1] - light[1]) * Math.min(1, dt * 6);
      wind(dt, gx, gy);
      var n = NX + 2, fly = 0, calm = 1 - Math.min(1, storm * 1.4), turb = 150 * storm * K, t1 = T * 1.7, i, o = 0, spread = 26 * 2600 / MAXP * (0.35 + storm); nG = 0; var tc = cnt; cnt = cn2; cn2 = tc; cn2.fill(0);
      for (var cj = 0, ct = 0, cs1 = 0; cj < 20; cj++) ct += col[cj]; for (cj = 0; cj < 20; cj++) { cum[cj] = ct ? cs1 / ct : cj / 20; cs1 += col[cj]; } cum[20] = 1; col.fill(0);
      for (i = 0; i < MAXP; i++, o += 10) {
        if (!P.on[i]) { VB[o + 2] = 0; continue; }
        if (P.wt[i] > 0) { P.wt[i] -= dt; VB[o + 2] = 0; fly++; continue; }
        fly++;
        var x = P.x[i], y = P.y[i], b = P.b[i], cx = x / cs + 0.5, cy = y / cs + 0.5; cx = cx < 0.5 ? 0.5 : cx > NX + 0.5 ? NX + 0.5 : cx; cy = cy < 0.5 ? 0.5 : cy > NY + 0.5 ? NY + 0.5 : cy;
        var a = cx | 0, c = cy | 0, fx = cx - a, fy = cy - c, z = c * n + a, e = (1 - fx) * (1 - fy), f = fx * (1 - fy), g = (1 - fx) * fy, q = fx * fy;
        var au = u[z] * e + u[z + 1] * f + u[z + n] * g + u[z + n + 1] * q, av = v[z] * e + v[z + 1] * f + v[z + n] * g + v[z + n + 1] * q, sd = P.sd[i] * 6.28;
        P.ph[i] += P.pr[i] * dt * (1 + 5 * storm); P.rot[i] += P.vr[i] * dt * (1 + 5 * storm);
        // мелкая турбулентность и планирование плоского хлопка: качается, скользит вбок, падает неровно
        var fl = Math.sin(P.ph[i] * 0.9 + sd), vt = P.vt[i] * K * (0.86 + 0.24 * fl * fl), sw = (18 + P.s[i] * 1.6) * Math.cos(P.ph[i] * 0.9 + sd) * (b === 3 ? 0.4 : 1) * (0.4 + 0.6 * calm);
        var mu = Math.sin(y * 0.031 + t1 * 2.3 + sd) * Math.cos(x * 0.027 - t1 + sd) * turb, mv = Math.cos(x * 0.033 + t1 * 1.9 + sd) * Math.sin(y * 0.024 + t1 + sd) * turb, r = Math.min(1, dt / P.tau[i]);
        // у стенки соседа нет: иначе «пустота» за стеклом притягивала бы снег; колонки ширины выравниваются плавно
        var cl = cnt[a > 1 ? z - 1 : z], cr = cnt[a < NX ? z + 1 : z], fc = x / w * 20, ci = fc >= 20 ? 19 : fc | 0, ux = (cl - cr) * spread, uw = (cum[ci] + (cum[ci + 1] - cum[ci]) * (fc - ci) - fc / 20) * w * 5 * Math.min(1, 0.25 + storm * 2), wx = Math.min(x, w - x) / (w * 0.12);
        if (wx < 1) uw += (x < w / 2 ? 1 : -1) * (1 - wx) * 190 * K * Math.min(1, storm * 3);
        col[ci]++; var uy = (cnt[z - n] - cnt[z + n]) * spread * 0.6, lift = 0;
        if (P.up[i] > 0) { P.up[i] -= dt; lift = Math.max(-1500, Math.min(0, (P.yt[i] - y) * 4.6)) * Math.min(1, P.up[i] * 3); }
        cn2[z]++; if (ux > 130) ux = 130; else if (ux < -130) ux = -130; ux += uw > 320 * K ? 320 * K : uw < -320 * K ? -320 * K : uw; if (uy > 90) uy = 90; else if (uy < -90) uy = -90;
        var hold = 1 - 0.55 * Math.min(1, storm);   // в буре поток держит снег на весу
        P.vx[i] += (au + mu + ux + gx * vt * hold + sw * gy - P.vx[i]) * r; P.vy[i] += (av + mv + uy + lift + gy * vt * hold - P.vy[i]) * r;
        x += P.vx[i] * dt; y += P.vy[i] * dt;
        if (x < 1) { x = 1; P.vx[i] = Math.abs(P.vx[i]) * 0.3; } else if (x > w - 1) { x = w - 1; P.vx[i] = -Math.abs(P.vx[i]) * 0.3; }
        if (y < 1) { y = 1; P.vy[i] = Math.abs(P.vy[i]) * 0.3; }
        if (b === 3) { if (y > h + P.s[i]) { P.on[i] = 0; VB[o + 2] = 0; continue; } }
        else { var sy = surf(b, x); if (y > sy) { if (storm > 0.3 && R() < 0.94) { y = sy - 1; P.vy[i] = -Math.abs(P.vy[i]) * 0.35 - rnd(0, 120) * storm; } else { land(b, x, P.lite[i] ? 0.12 : 1); P.lite[i] = 0; P.on[i] = 0; S.landed++; VB[o + 2] = 0; continue; } } }
        P.x[i] = x; P.y[i] = y;
        VB[o] = x; VB[o + 1] = y; VB[o + 2] = P.s[i]; VB[o + 3] = P.k[i]; VB[o + 4] = P.rot[i]; VB[o + 5] = P.ph[i]; VB[o + 6] = P.al[i]; VB[o + 7] = P.sd[i]; VB[o + 8] = P.vx[i]; VB[o + 9] = P.vy[i];
        if (b < 3 && P.sd[i] > (b === 0 ? 0.72 : 0.42)) {   // грань поймала свет
          var gl1 = Math.cos(P.ph[i] * 1.37 + sd * 5 + light[0] * 5); gl1 *= gl1; gl1 *= gl1; gl1 *= gl1; gl1 *= gl1; gl1 *= gl1;
          if (gl1 > 0.12) spark(x, y, 5 + P.s[i] * 1.5 + 9 * gl1, gl1 * (b === 0 ? 0.55 : 0.95), P.sd[i] * 7 + P.ph[i] * 0.3, sd);
        }
      }
      if (storm < 0.12 && !S.ending) {   // пока сугробы лежат, сверху тихо идёт редкий снег
        for (snowT += dt * w * 0.085; snowT > 1; snowT--) { i = R() * BAND[3] | 0; if (P.on[i]) continue; dress(i); P.on[i] = 1; P.wt[i] = 0; P.up[i] = 0; P.x[i] = rnd(0, w); P.y[i] = 2; P.vx[i] = 0; P.vy[i] = 60; P.wt[i] = 0; P.lite[i] = 1; }
      }
      S.flying = fly; settle(dt, gy > 0.2 ? gx / gy : 0);
    };
    function spark(x, y, s, g, hu, ro) { if (nG >= MAXG) return; var o = nG++ * 6; GB[o] = x; GB[o + 1] = y; GB[o + 2] = s; GB[o + 3] = g; GB[o + 4] = hu; GB[o + 5] = ro * 0.12; }
    S.spread = function () { var c = [0, 0, 0, 0, 0, 0], q; for (var i = 0; i < MAXP; i++) if (P.on[i]) { q = P.x[i] / w; c[Math.max(0, Math.min(4, Math.floor(q * 5)))]++; if (q < 0.1 || q > 0.9) c[5]++; } return c; };   // для проверки: летящий снег по пятым частям ширины; последнее — у стенок
    S.mean = function () { var m = 0; for (var i = 0; i < NB; i++) m = Math.max(m, HT[0][i]); return m; };
    S.pileArea = function () { return HT.map(function (a) { var s = 0; a.forEach(function (q) { s += q; }); return Math.round(s / NB); }); };
    S.draw = function (dark, veil, fade, melt, dt) {
      if (!linked && !link()) return false;
      if (gl.isContextLost()) { S.lost = true; return false; }
      dk += ((dark ? 1 : 0) - dk) * Math.min(1, dt * 5 + 0.02);
      var kk = Math.pow(1 - melt, 1.25), n = NX + 2, i, j, l, q, vis = Math.min(1, S.landed / 160) * (1 - melt);
      for (j = 0; j < NY; j++) for (i = 0; i < NX; i++) { q = (j + 1) * n + i + 1; l = (j * NX + i) * 4; air[l] = Math.min(255, dn[q] * 170); air[l + 1] = Math.max(0, Math.min(255, 127.5 + u[q] / 3200 * 255)); air[l + 2] = Math.max(0, Math.min(255, 127.5 + v[q] / 3200 * 255)); air[l + 3] = 255; }
      for (l = 0; l < 3; l++) hTex.set(HT[l], l * NB);
      stars.forEach(function (s) {   // самые яркие грани на сугробах — с лучами
        s.ph += s.sp * dt; var y = h - (h - surf(s.l, s.x)) * kk, hh = h - y; if (hh < 9) return; var yy = y + 3 + s.d * hh * 0.8; if (s.l < 2 && yy > h - (h - surf(s.l + 1, s.x)) * kk - 2) return;
        var c = Math.cos(s.ph + light[0] * 11 + light[1] * 8); c *= c; c *= c; c *= c; c *= c; if (c > 0.05) spark(s.x, yy, s.s * (0.55 + 0.45 * c), c * vis, s.sd * 5 + s.ph * 0.35, 0.4);
      });
      var air1 = Math.max(0, 1 - storm * 2.2) * veil;
      dust.forEach(function (s) {   // алмазная пыль: мельчайшие льдинки в воздухе, видны только в момент блеска
        s.ph += s.sp * dt; s.y += (7 + s.sp * 5) * dt; s.x += (s.vx + Math.sin(s.ph * 0.3) * 6) * dt; if (s.y > h) { s.y = h * 0.1; s.x = rnd(0, w); } if (s.x < 0) s.x += w; else if (s.x > w) s.x -= w;
        var c = Math.cos(s.ph + light[0] * 9); c *= c; c *= c; c *= c; c *= c; c *= c; if (c > 0.08 && air1 > 0.02) spark(s.x, s.y, s.s, c * 0.8 * air1, s.sd * 5 + s.ph * 0.2, s.sd);
      });
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tN);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tA); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NY, gl.RGBA, gl.UNSIGNED_BYTE, air);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tH); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NB, 3, gl.RED, gl.FLOAT, hTex);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tF);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, VB); gl.bindBuffer(gl.ARRAY_BUFFER, gb); if (nG) gl.bufferSubData(gl.ARRAY_BUFFER, 0, GB, 0, nG * 6);
      var U1 = U.air; gl.useProgram(PR.air); gl.bindVertexArray(va0); gl.uniform1i(U1.uN, 0); gl.uniform1i(U1.uA, 1); gl.uniform2f(U1.uS, w, h); gl.uniform2f(U1.uG, NX, NY); gl.uniform1f(U1.uPx, px); gl.uniform1f(U1.uT, T); gl.uniform1f(U1.uVeil, veil); gl.uniform1f(U1.uDark, dk); gl.uniform1f(U1.uFade, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (l = 0; l < 4; l++) {
        U1 = U.fl; gl.useProgram(PR.fl); gl.bindVertexArray(vaF); gl.uniform1i(U1.uF, 3); gl.uniform2f(U1.uS, w, h); gl.uniform1f(U1.uPx, px); gl.uniform1f(U1.uDark, dk); gl.uniform1f(U1.uHaze, l === 0 ? 0.3 : l === 1 ? 0.12 : 0); gl.uniform1f(U1.uFade, fade); gl.drawArrays(gl.POINTS, BAND[l], BAND[l + 1] - BAND[l]);
        if (l === 3) break;
        var mx = 0; for (i = 0; i < NB; i++) if (HT[l][i] > mx) mx = HT[l][i]; mx = mx * kk + 9; if (mx < 9.6) continue;
        U1 = U.dr; gl.useProgram(PR.dr); gl.bindVertexArray(va0); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, cv.width, Math.ceil(mx * px));
        gl.uniform1i(U1.uN, 0); gl.uniform1i(U1.uH, 2); gl.uniform2f(U1.uS, w, h); gl.uniform2f(U1.uLt, light[0], light[1]); gl.uniform1f(U1.uPx, px); gl.uniform1f(U1.uT, T); gl.uniform1f(U1.uDark, dk); gl.uniform1f(U1.uFade, Math.min(1, (1 - melt) * 2.2)); gl.uniform1f(U1.uK, kk); gl.uniform1f(U1.uB, BW); gl.uniform1f(U1.uSpark, 1 - melt); gl.uniform1i(U1.uL, l); gl.uniform1i(U1.uNb, NB);
        gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
      }
      if (nG) { U1 = U.gl; gl.useProgram(PR.gl); gl.bindVertexArray(vaG); gl.uniform2f(U1.uS, w, h); gl.uniform1f(U1.uPx, px); gl.uniform1f(U1.uFade, fade); gl.uniform1f(U1.uDark, dk); gl.drawArrays(gl.POINTS, 0, nG); }
      S.sparks = nG; gl.bindVertexArray(null); return true;
    };
    S.size = function (a, b) { size(a, b); };
    S.slower = function () { if (S.scale <= 0.6) return false; S.scale = S.scale > 0.8 ? 0.78 : 0.6; resize(); return true; };
    S.w = function () { return w; }; S.h = function () { return h; }; S.storm = function () { return storm; };
    S.hide = function () { cv.style.display = 'none'; if (cv.parentNode) cv.parentNode.removeChild(cv); };
    S.free = function () { S.hide(); var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
    S.canvas = cv; S.cap = MAXP;
    return S;
  }

  /* ---------- объёмный снег: подготовка, кадр, освобождение ---------- */
  var snow = null, snowOff = !CF.snow3d, warmTimer = 0, freeTimer = 0, lastSide = 0;
  function warm() {   // первый сильный рывок: шейдеры и текстуры готовятся заранее, до признания встряхивания
    if (snow || snowOff || warmTimer || unsafe()) return;
    warmTimer = setTimeout(function () { warmTimer = 0; if (snowReady() && !ev) freeLater(); }, 0);
  }
  function snowReady() {
    clearTimeout(freeTimer); freeTimer = 0;
    if (snowOff) { if (snow) freeSnow(); return false; }
    if (snow) return true;
    var c = CF.snow, low = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2);
    try { snow = createSnow((C.snowHost && C.snowHost()) || D.body, { count: Math.round((c.count[device.kind] || c.count.other) * (low ? 0.5 : 1)), weakShare: CF.weakShare, stormSec: c.stormSec, powderSec: c.powderSec, drift: c.drift }); }
    catch (e) { snow = null; diag('объёмный снег недоступен', e); }
    if (!snow) { snowOff = true; diag('нет WebGL 2 — запасной вид'); }
    return !!snow;
  }
  function freeSnow() { clearTimeout(freeTimer); freeTimer = 0; clearTimeout(warmTimer); warmTimer = 0; if (snow) { snow.free(); snow = null; } }
  function freeLater() { clearTimeout(freeTimer); freeTimer = setTimeout(function () { if (!ev) freeSnow(); }, CF.snow.keepSec * 1000); }
  function smooth(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  var MODE3D = {
    frame: function (dt, api) {
      if (!ev) return false;
      var c = CF.snow, w = api.w(), h = api.h(); SNOW_API_REF = api;
      if (!ev.W) {
        ev.W = w; ev.H = h; ev.veil = 0;
        snow.start(w, h, api.flakes().filter(function (f) { return f.y > 0 && f.y < h; }), C.isDark()); boost3(ev.firstI);
      } else if (w !== ev.W || h !== ev.H) { ev.W = w; ev.H = h; snow.size(w, h); }
      if (DEMO_FROZEN) dt = 0;
      ev.t += dt; ev.perfAcc += dt; ev.perfN++;
      var since = ev.t - ev.lastShake; ev.E = snow.storm();
      if (!ev.melt && since >= c.calmSec - c.meltSec) ev.melt = 1e-6;
      if (ev.melt) ev.melt = Math.min(1, ev.melt + dt / c.meltSec);
      ev.phase = ev.melt ? 'таяние' : ev.E > 0.22 ? 'буря' : snow.flying > snow.cap * 0.12 ? 'оседание' : 'сугробы';
      if (ev.melt >= 1 || ev.t > CF.maxEventSec + c.calmSec + 5) { endEvent('завершено'); return false; }
      snow.ending = since > c.calmSec - c.meltSec - 3;
      var tk = 1 - Math.exp(-dt / 0.35); tiltDir.x += (tiltTarget.x - tiltDir.x) * tk; tiltDir.y += (tiltTarget.y - tiltDir.y) * tk;
      var tl = Math.hypot(tiltDir.x, tiltDir.y) || 1;
      if (dt > 0) snow.step(dt, tiltDir.x / tl, tiltDir.y / tl, grav ? [grav.x / 9.81, grav.z / 9.81] : [0, 0]);
      ev.veil += ((ev.melt ? 0 : 1) - ev.veil) * Math.min(1, dt / (ev.melt ? 0.9 : 0.45));   // дымка — плавно, без вспышек
      var fade = 1 - smooth(ev.melt * 1.25);
      if (!snow.draw(C.isDark(), c.veil * ev.veil * (1 - smooth(ev.melt)), fade, smooth(ev.melt), dt)) {   // сборка шейдера не удалась или контекст потерян
        diag('объёмный снег остановлен: ' + (snow.error || 'контекст WebGL потерян')); snowOff = !!snow.error; freeSnow(); endEvent('WebGL недоступен'); return false;
      }
      if (ev.perfN >= 45) {
        var avg = ev.perfAcc / ev.perfN; ev.perfAcc = 0; ev.perfN = 0; ev.avgMs = Math.round(avg * 1000);
        if (avg > 0.026) { if (snow.slower()) ev.trimmed++; else if (avg > 0.045) snowOff = true; }   // долгие кадры — ниже чёткость холста; совсем медленно — следующий шар в запасном виде
      }
      if (DEMO) demoTick();
      return true;
    },
    drop: function () { if (ev) endEvent(dropWhy || 'оформление снято'); }
  };
  function boost3(I) {
    var again = ev.shakes && ev.t - ev.lastShake < 0.35;
    snow.boost(I, lastSide, again);
    if (ev.melt) ev.melt = 0;
    ev.lastShake = ev.t; ev.shakes++; ev.maxI = Math.max(ev.maxI, I);
  }

  var MODE2D = {   // запасной вид (v1.1): холст и спрайты темы
    frame: function (dt, api) {
      if (!ev) return false;
      SNOW_API_REF = api;
      if (!ev.W) startWith(api);
      var Wd = api.w(), H = api.h();
      if (Wd !== ev.W || H !== ev.H) { ev.W = Wd; ev.H = H; ev.pileMax = Math.min(CF.pileMaxPx, H * CF.pileMaxShare); pileReset(); ev.P.forEach(function (p) { if (p.rest) { p.x = Math.min(p.x, Wd - 2); pileAdd(p.x, p.s); } }); }
      if (!DEMO_FROZEN) ev.t += dt; else dt = 0;
      ev.perfAcc += dt; ev.perfN++;
      var k = scaleH(H), E = ev.E = ev.E * Math.exp(-dt / CF.stormDecaySec), since = ev.t - ev.lastShake;
      // фаза: буря → оседание → таяние → обычный снег
      var allRest = true; for (var q = 0; q < ev.P.length; q++) if (!ev.P[q].rest) { allRest = false; break; }
      var meltStart = CF.calmSec - CF.meltSec;
      if (!ev.melt && since > 2.5 && (since >= meltStart || (allRest && since >= meltStart - 3))) ev.melt = 1e-6;
      if (ev.melt) ev.melt = Math.min(1, ev.melt + (dt / CF.meltSec || 0));
      ev.phase = ev.melt ? 'таяние' : E > 0.22 ? 'буря' : 'оседание';
      if (ev.melt >= 1 || ev.t > CF.maxEventSec + CF.calmSec + 5) { endEvent('завершено'); return false; }
      // наклон (сглаженно)
      var tk = 1 - Math.exp(-dt / 0.35); tiltDir.x += (tiltTarget.x - tiltDir.x) * tk; tiltDir.y += (tiltTarget.y - tiltDir.y) * tk;
      var tl = Math.hypot(tiltDir.x, tiltDir.y) || 1, gx = tiltDir.x / tl, gy = tiltDir.y / tl;
      // вихри медленно плывут
      var V = ev.V, Gm = CF.swirlSpeed * k * Math.min(1, E);
      V.forEach(function (v) { v.x += v.vx * dt; v.y += v.vy * dt; if ((v.x < Wd * 0.25 && v.vx < 0) || (v.x > Wd * 0.75 && v.vx > 0)) v.vx = -v.vx; if ((v.y < H * 0.12 && v.vy < 0) || (v.y > H * 0.88 && v.vy > 0)) v.vy = -v.vy; });
      var dark = C.isDark(), OT = dark ? CF.overTextDark : CF.overTextLight, A = (dark ? CF.alphaDark : CF.alphaLight) * (1 - ev.melt), cont = api.content(), fadeIn = Math.min(1, ev.t / 0.25);
      var fall = 1 - 0.65 * Math.min(1, E);   // в буре вихри сильнее силы тяжести
      var PL = ev.plume * Math.exp(-since / CF.plumeSec) * CF.plumeSpeed * k, PW = 2 * Math.PI * ev.plumeN / Wd;   // фонтаны со дна
      var P = ev.P;
      // перемешивание: пока буря сильная, вихри пересоздаются каждые ~0,9 с (снег не застаивается в одних и тех же местах)
      if (E > 0.25 && ev.t - (ev.vAt || 0) > 0.9) { ev.V = newVortices(H, Wd); V = ev.V; ev.vAt = ev.t; }
      // «давление толпы»: летящий снег мягко расходится из переполненных вертикальных полос
      var NB = 10, cnt = ev.cnt || (ev.cnt = new Float32Array(NB)), nfly = 0; cnt.fill(0);
      for (var c0 = 0; c0 < P.length; c0++) if (!P[c0].rest) { cnt[Math.max(0, Math.min(NB - 1, Math.floor(P[c0].x / Wd * NB)))]++; nfly++; }
      var avgB = nfly / NB + 1;
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        if (!p.rest) {
          var u = 0, w = 0;
          if (Gm > 1) {
            for (var j = 0; j < V.length; j++) {   // вихрь Лэмба — Озеена (максимум ≈ Gm у края ядра) и его зеркала за боковыми стенками
              for (var m = -1; m <= 1; m++) {
                var v = V[j], vx0 = m === 0 ? v.x : m < 0 ? -v.x : 2 * Wd - v.x, sgn = m === 0 ? v.sg : -v.sg;
                var dx = p.x - vx0, dy = p.y - v.y, r2 = dx * dx + dy * dy + 1, rc2 = v.rc * v.rc;
                var f = sgn * Gm * 1.57 * v.rc * (1 - Math.exp(-r2 / rc2)) / r2;
                u += -dy * f; w += dx * f;
              }
            }
          }
          // стекло шара: у боковых стенок и потолка поток не входит в стекло, а идёт вдоль него (иначе снег копится у стенки)
          var mW = Wd * 0.12, dl = p.x / mW, dr = (Wd - p.x) / mW, dtp = p.y / mW;
          if (dl < 1) { if (u < 0) { w += -u * 0.6 * (w >= 0 ? 1 : -1); u *= dl * dl; } u += (1 - dl) * 140 * k; }
          if (dr < 1) { if (u > 0) { w += u * 0.6 * (w >= 0 ? 1 : -1); u *= dr * dr; } u -= (1 - dr) * 140 * k; }
          if (dtp < 1 && w < 0) { w *= dtp * dtp; }
          var bi = Math.max(0, Math.min(NB - 1, Math.floor(p.x / Wd * NB)));
          u += ((bi > 0 ? cnt[bi - 1] : cnt[bi]) - (bi < NB - 1 ? cnt[bi + 1] : cnt[bi])) / avgB * 110 * k;
          var vt = p.vt * k * fall;
          var tx = u + gx * vt, ty = w + gy * vt, a = Math.min(1, dt / (p.tau * (1 - 0.6 * Math.min(1, E))));   // в буре снег послушнее потоку
          if (PL > 5) ty -= PL * (0.55 + 0.45 * Math.sin(p.x * PW + ev.plumePh)) * Math.min(1, (p.y / H) * 1.6);
          p.vx += (tx - p.vx) * a + (R() - 0.5) * 220 * E * dt;
          p.vy += (ty - p.vy) * a + (R() - 0.5) * 220 * E * dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          var hs = p.s / 2;
          if (p.x < hs) { p.x = hs; p.vx = Math.abs(p.vx) * 0.35; } else if (p.x > Wd - hs) { p.x = Wd - hs; p.vx = -Math.abs(p.vx) * 0.35; }   // стекло шара
          if (p.y < hs) { p.y = hs; p.vy = Math.abs(p.vy) * 0.35; }
          var fl = floorAt(p.x);
          if (p.y + p.s * 0.3 >= fl) {
            if (E < 0.3 && p.vy > -30 && !ev.melt) { p.rest = true; p.vx = p.vy = 0; p.dep = Math.pow(R(), 1.6) * 0.85; pileAdd(p.x, p.s); }
            else { p.y = fl - p.s * 0.3; p.vy = -Math.abs(p.vy) * 0.3; }
          }
          p.rot += (p.vr || 0) * dt * (1 + 4 * E);
        }
        var al = p.al * A * fadeIn;
        if (p.x > cont.l && p.x < cont.r) al *= OT;
        var py = p.rest ? ev.H - ev.pile[Math.max(0, Math.min(ev.pile.length - 1, Math.floor(p.x / BIN)))] * ev.pileK * 0.8 * (1 - p.dep) : p.y;   // в толще сугроба, с ним и тает
        api.draw(p.k, p.x, py, p.s, p.rot, al);
      }
      // осевший слой: мягкий сугроб у нижнего края (тает вместе со снежинками)
      if (ev.pileDirty) pileRelax();
      if (ev.melt) ev.pileK = 1 - ev.melt * 0.6;
      drawPile(api, dark, A);
      api.reset();
      // слабое устройство: при долгих кадрах — меньше летящих частиц
      if (ev.perfN >= 60) {
        var avg = ev.perfAcc / ev.perfN; ev.perfAcc = 0; ev.perfN = 0; ev.avgMs = Math.round(avg * 1000);
        if (avg > 0.028 && ev.P.length > 60) { ev.cap = Math.max(60, Math.round(ev.cap * 0.8)); ev.P = ev.P.filter(function (p, n) { return p.rest || n % 5 !== 0; }); ev.trimmed++; }
      }
      if (DEMO) demoTick();
      return true;
    },
    drop: function () { if (ev) endEvent(dropWhy || 'оформление снято'); }   // режим снят темой (выключение, reduced motion) или нами
  };
  var DEMO_FROZEN = false;   // демо: «стоп-кадр» для скриншотов
  function drawPile(api, dark, A) {
    var pile = ev.pile, any = false; for (var i = 0; i < pile.length; i++) if (pile[i] > 0.8) { any = true; break; }
    if (!any || A < 0.02) return;
    var g = api.g(), H = ev.H, K = ev.pileK; api.reset();
    g.beginPath(); g.moveTo(0, H);
    for (var b = 0; b < pile.length; b++) {
      var h = (pile[Math.max(0, b - 1)] + pile[b] * 2 + pile[Math.min(pile.length - 1, b + 1)]) / 4;
      g.lineTo(b * BIN + BIN / 2, H - h * K * 0.8);
    }
    g.lineTo(ev.W, H); g.closePath();
    g.globalAlpha = A * (dark ? 0.38 : 0.6);
    g.fillStyle = dark ? ev.col.dark : ev.col.light; g.fill();
    g.globalAlpha = A * (dark ? 0.7 : 0.8); g.lineWidth = 1.2; g.strokeStyle = dark ? ev.col.rim : ev.col.edge; g.stroke();
  }

  /* =====================================================================
     5. Событие: начало, усиление, завершение
     ===================================================================== */
  var hiddenTimer = 0, starting = null, STATS = { events: 0, shakes: 0, ignored: 0, last: null };
  function shake(I) {
    STATS.shakes++;
    if (ev) {   // повторное встряхивание — то же событие: снег снова поднимается
      if (!ev.W) { ev.firstI = Math.max(ev.firstI, I); return 'усилено'; }
      if (ev.t > CF.maxEventSec) { STATS.ignored++; return 'предел длительности'; }
      if (ev.s3) boost3(I); else boost(I); return 'усилено';
    }
    if (starting) { starting.I = Math.max(starting.I, I); return 'начато'; }   // ответ координатора ещё не пришёл (доли миллисекунды)
    var why = unsafe();
    if (why) { STATS.ignored++; STATS.last = why; diag('встряхивание пропущено: ' + why); return why; }
    // RC3: захват общей блокировки события (одно на весь origin); пока событие другой вкладки держит её — шар не начинается
    var st = starting = { I: I };
    acq('snowGlobe', { ignoreQuiet: DEMO || !CF.respectQuiet, onLost: function () { finishNow('прервано приоритетным событием'); } }).then(function (ok) {   // 18.12.2026: «Полночный салют» прерывает шар
      starting = null;
      if (!ok) { STATS.ignored++; STATS.last = 'координатор занят'; diag('встряхивание пропущено: координатор занят'); return; }
      var why2 = unsafe();
      if (why2) { C.events.release('snowGlobe', { quiet: false }); STATS.ignored++; STATS.last = why2; return; }
      ev = { t: 0, E: 0, plume: 0, plumePh: 0, plumeN: 1.5, P: [], V: [], W: 0, H: 0, melt: 0, pileK: 1, lastShake: 0, shakes: 0, maxI: 0, firstI: st.I, phase: 'буря', perfAcc: 0, perfN: 0, avgMs: 0, trimmed: 0, cap: peakCount(), col: null, s3: snowReady(), veil: 0 };
      if (!C.snowMode(ev.s3 ? MODE3D : MODE2D)) { ev = null; C.events.release('snowGlobe', { quiet: false }); STATS.ignored++; STATS.last = 'снег сейчас не идёт'; return; }
      diag('событие начато, сила ' + st.I.toFixed(2));
    }, function () { starting = null; });
    return 'начато';
  }
  function readColors(api) {
    return { light: api.color('--wt-drift-shade', '#E6F0F7'), dark: api.color('--wt-drift', '#B9D2E8'), edge: api.color('--wt-drift-edge', '#9DBBD1'), rim: api.color('--wt-drift-rim', '#F2F9FF') };
  }
  function startWith(api) {   // первый кадр режима: снежинки темы, которые сейчас на экране, становятся частицами шара
    ev.W = api.w(); ev.H = api.h(); ev.pileMax = Math.min(CF.pileMaxPx, ev.H * CF.pileMaxShare); pileReset();
    ev.col = readColors(api); MAKE = api.make;
    ev.P = api.flakes().filter(function (f) { return f.y > -f.s && f.y < ev.H + f.s; }).map(function (f) { return particle(f); });
    boost(ev.firstI);
  }
  function endEvent(why) {
    if (!ev) return;
    var e = ev; ev = null; STATS.events++; STATS.last = why;
    if (snow) { snow.hide(); freeLater(); }
    clearTimeout(hiddenTimer); hiddenTimer = 0;
    lastEnd = Date.now(); if (!DEMO) sset(CD_KEY, String(lastEnd));
    C.events.release('snowGlobe', { quiet: !!CF.quietAfter && !DEMO });
    diag('событие завершено: ' + why + ' (встряхиваний ' + e.shakes + ', ' + e.t.toFixed(1) + ' с)');
    if (DEMO) demoTick();
  }
  var dropWhy = null;
  function finishNow(why) { if (!ev) return; dropWhy = why; C.snowMode(null); endEvent(why); dropWhy = null; }   // без анимации: тема сразу возвращает свой снег
  C.events.on('theme', function () { if (ev && ev.col && SNOW_API_REF) ev.col = readColors(SNOW_API_REF); });

  /* =====================================================================
     6. Жизненный цикл: включение и выключение оформления, скрытая вкладка, уход со страницы
     ===================================================================== */
  function sync() {
    var ok = eligible() && (device.ok || DEMO || TEST);
    if (!ok && ev && (!C.on() || C.reducedMotion())) finishNow('оформление выключено');
    listen(ok);
  }
  C.events.on('change', sync);
  var S = C.scope ? C.scope() : null;   // обработчики — только пока оформление включено (IA-04); датчик снимается в sync()
  function listenS(t, n, f, o) { if (S) S.listen(t, n, f, o); else t.addEventListener(n, f, o); }
  if (S) S.add(function () { return function () { finishNow('оформление выключено'); freeSnow(); listen(false); clearTimeout(hiddenTimer); hiddenTimer = 0; }; });
  listenS(D, 'pointerdown', function () { pointerDown = true; }, { capture: true, passive: true });
  ['pointerup', 'pointercancel'].forEach(function (n) { listenS(D, n, function () { pointerDown = false; }, { capture: true, passive: true }); });
  if (permissionApi && CF.askPermission && device.ok && !DEMO) {   // раздел 2а: только там, где браузер требует разрешения; компьютеры — никогда
    listenS(D, 'touchstart', onTapStart, { capture: true, passive: true });
    listenS(D, 'touchend', onTapEnd, { capture: true, passive: true });
    listenS(D, 'click', askMotion, { capture: true, passive: true });
  }
  listenS(D, 'visibilitychange', function () {
    if (D.hidden) {
      listen(false); peaks = [];
      if (ev) { clearTimeout(hiddenTimer); hiddenTimer = setTimeout(function () { finishNow('вкладка скрыта долго'); }, CF.hiddenEndSec * 1000); }
    } else {
      clearTimeout(hiddenTimer); hiddenTimer = 0;
      if (ev) C.events.renew('snowGlobe');
      sync();
    }
  });
  listenS(W, 'pagehide', function () { finishNow('уход со страницы'); freeSnow(); listen(false); });
  listenS(W, 'pageshow', function (e) { if (e.persisted) sync(); });

  /* =====================================================================
     7. Демонстрационный режим (только локально): имитация датчика через тот же распознаватель
     ===================================================================== */

  function demoTick() {}

  /* ---------- интерфейс для проверки (в консоли) ---------- */
  function publicApi() {
    return {
      config: CF, device: device, classify: classify, signals: signals, demo: DEMO, test: TEST, local: LOCAL,
      state: function () {
        return { active: !!ev, phase: ev ? ev.phase : null, t: ev ? ev.t : 0, E: ev ? +ev.E.toFixed(3) : 0, shakes: ev ? ev.shakes : 0, view: ev ? (ev.s3 ? '3d' : '2d') : null, particles: ev ? (ev.s3 ? snow.flying : ev.P.length) : 0, sparks: ev && ev.s3 ? snow.sparks : 0, scale: ev && ev.s3 ? snow.scale : 1,
          resting: ev && ev.s3 ? snow.landed : ev ? ev.P.filter(function (p) { return p.rest; }).length : 0,
          walls: ev && ev.W && ev.s3 ? +(snow.spread()[5] / Math.max(1, snow.flying)).toFixed(3) : ev && ev.W ? (function () { var fl = ev.P.filter(function (p) { return !p.rest; }); if (!fl.length) return 0; return +(fl.filter(function (p) { return p.x < ev.W * 0.1 || p.x > ev.W * 0.9; }).length / fl.length).toFixed(3); })() : 0,
          spread: ev && ev.W && ev.s3 ? snow.spread().slice(0, 5) : ev && ev.W ? (function () { var c = [0, 0, 0, 0, 0], fl = ev.P.filter(function (p) { return !p.rest; }); fl.forEach(function (p) { c[Math.min(4, Math.floor(p.x / ev.W * 5))]++; }); return c; })() : null, pile: ev && ev.s3 && ev.W ? Math.round(snow.mean()) : ev && !ev.s3 ? Math.round(Math.max.apply(null, Array.prototype.slice.call(ev.pile)) * ev.pileK) : 0,
          melt: ev ? ev.melt : 0, cap: ev && ev.s3 ? snow.cap : ev ? ev.cap : peakCount(), avgMs: ev ? ev.avgMs : 0, trimmed: ev ? ev.trimmed : 0,
          tilt: { x: +tiltDir.x.toFixed(3), y: +tiltDir.y.toFixed(3) }, listening: listening, motion: motionState, permissionApi: permissionApi, permission: perm, permTries: permTries,
          stats: STATS, last: STATS.last, unsafe: unsafe(), mode: C.snowModeOn(), coordinator: C.events.current };
      },
      diag: function () { return diagLog.slice(); },

      noDemo: true
    };
  }
  WT.snowGlobe = publicApi();
  sync();
})();
