/* MAZUNIN / EDU — пасхалка «Снежный шар» (Snow Globe) v1.1 (1.12.2026: доступ к датчику на iPhone/iPad, без «сна» до перезагрузки).
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только зимней оболочкой (winter-theme.js) на страницах курсов «Биология» и «Молекулярная биология», если оформление
   включено (сезон 1.12–15.01, выбор посетителя), флаг WINTER_FEATURES.snowGlobe = true, нет prefers-reduced-motion, а у устройства
   есть сенсорный ввод и DeviceMotionEvent. Без сети, библиотек, звука, вибрации, текстов на экране и телеметрии.

   Сценарий: студент встряхивает телефон — обычный спокойный снег взлетает со «дна» экрана, кружится по всему экрану (как в стеклянном
   шаре), затем оседает вниз, ненадолго ложится слоем у нижнего края и тает; через ~12 с покоя — снова обычный снегопад. Сила
   встряхивания задаёт число поднятых снежинок и силу вихрей; наклон телефона отклоняет направление оседания (до 50° от вертикали);
   повторное встряхивание во время события снова поднимает оседающий снег (то же событие, не новое).

   Снег — тот же: холст, цикл кадров, спрайты и цвета темы winter-theme.js (режим EDUWinter.ctx.snowMode). Модуль только
   задаёт частицам движение; второго генератора снега нет. После события тема сама возвращает свои параметры.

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
    calmSec: 12,                // покой после последнего встряхивания до возвращения обычного снегопада (10–15 с)
    stormDecaySec: 1.8,         // постоянная затухания вихрей
    plumeSec: 0.7,              // «фонтаны» снега со дна сразу после встряхивания затухают за это время
    plumeSpeed: 950,            // их наибольшая скорость, px/с (экран высотой 800 px)
    meltSec: 2.6,               // осевший слой тает за это время (последние секунды из calmSec)
    maxEventSec: 75,            // предел (при непрерывном встряхивании): дальше новые встряхивания не поднимают снег
    hiddenEndSec: 30,           // вкладка скрыта дольше — событие завершается сразу, без анимации
    // частицы и вид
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
    var p;
    try { p = W.DeviceMotionEvent.requestPermission(); } catch (err) { p = Promise.reject(err); }   // вызов — синхронно в обработчике касания
    Promise.resolve(p).then(function (r) {
      permBusy = false;
      if (r === 'granted') { perm = 'разрешено'; diag('разрешение на датчик получено'); listen(false); sync(); }   // подключить заново и ждать данные
      else {
        perm = 'отказано'; diag('в доступе к датчику отказано — до конца сезона не спрашиваем');
        try { W.localStorage.setItem(PERM_KEY, 'denied:' + seasonKey()); } catch (err2) { /* нет хранилища — не спросим до перезагрузки */ }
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
  var MODE = {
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
      boost(I); return 'усилено';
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
      ev = { t: 0, E: 0, plume: 0, plumePh: 0, plumeN: 1.5, P: [], V: [], W: 0, H: 0, melt: 0, pileK: 1, lastShake: 0, shakes: 0, maxI: 0, firstI: st.I, phase: 'буря', perfAcc: 0, perfN: 0, avgMs: 0, trimmed: 0, cap: peakCount(), col: null };
      if (!C.snowMode(MODE)) { ev = null; C.events.release('snowGlobe', { quiet: false }); STATS.ignored++; STATS.last = 'снег сейчас не идёт'; return; }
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
  if (S) S.add(function () { return function () { finishNow('оформление выключено'); listen(false); clearTimeout(hiddenTimer); hiddenTimer = 0; }; });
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
  listenS(W, 'pagehide', function () { finishNow('уход со страницы'); listen(false); });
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
        return { active: !!ev, phase: ev ? ev.phase : null, t: ev ? ev.t : 0, E: ev ? +ev.E.toFixed(3) : 0, shakes: ev ? ev.shakes : 0, particles: ev ? ev.P.length : 0,
          resting: ev ? ev.P.filter(function (p) { return p.rest; }).length : 0,
          walls: ev && ev.W ? (function () { var fl = ev.P.filter(function (p) { return !p.rest; }); if (!fl.length) return 0; return +(fl.filter(function (p) { return p.x < ev.W * 0.1 || p.x > ev.W * 0.9; }).length / fl.length).toFixed(3); })() : 0,
          spread: ev && ev.W ? (function () { var c = [0, 0, 0, 0, 0], fl = ev.P.filter(function (p) { return !p.rest; }); fl.forEach(function (p) { c[Math.min(4, Math.floor(p.x / ev.W * 5))]++; }); return c; })() : null, pile: ev ? Math.round(Math.max.apply(null, Array.prototype.slice.call(ev.pile)) * ev.pileK) : 0,
          melt: ev ? ev.melt : 0, cap: ev ? ev.cap : peakCount(), avgMs: ev ? ev.avgMs : 0, trimmed: ev ? ev.trimmed : 0,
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
