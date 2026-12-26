/* MAZUNIN / EDU — «Сугробы»: сход снега при наклоне телефона, v1.2 (26.12.2026).
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Только телефоны и планшеты; на компьютере сугробы прежние. Рост и формы — в оболочке winter-theme.js (DRIFTS).
   Модуль загружается при включённом оформлении, флаге WINTER_FEATURES.snowDrifts и без prefers-reduced-motion.

   Сценарий: телефон чуть наклонили влево или вправо (≈2° от того, как держали) — снег на видимых карточках съезжает к нижнему краю,
   осыпается комьями, остаётся тонкий слой, и снег копится заново, уже другой формы. Телефон держат неподвижно, пусть и под углом, —
   снег спокойно копится. Снега меньше 28 % — ждёт, пока накопится.
   iPhone и iPad отдают данные датчика только после системного разрешения, а окно с вопросом Safari показывает только во время касания.
   Модуль спрашивает сам (раздел «разрешение»): раньше это делал один «Снежный шар», на карте дисциплин его нет, и снег там не сходил.
   Без сети, библиотек, звука и текста; касания проходят насквозь. */
(function () {
  'use strict';
  var W = window, D = document, WT = W.EDUWinter, C = WT && WT.ctx, DR = C && C.drifts;
  if (!DR || W.__eduDrifts) return; W.__eduDrifts = true;
  var CF = {
    tilt: 1.5,                 // нижний по склону край должен быть и правда ниже, градусы
    more: 2, restSec: 8,       // на столько градусов от привычного положения (среднего за последние секунды) — снег сходит (слово владельца 26.12.2026: «буквально небольшой наклон вбок, на 2–3»)
    backSec: 0.8,              // телефон вернули ближе к ровному — привычное положение догоняет быстро: следующий наклон снова считается от него
    settleMs: 4000,            // после схода привычное положение — то, в котором телефон остановился: пока его так держат, сам второй раз не сходит
    holdMs: 100,               // наклон держится столько — это наклон, а не толчок
    min: 0.28,                 // меньше этой доли полной высоты — сходить нечему
    dur: 1.1,                  // секунд на сход с карточки шириной 350 px (шире — дольше, как корень из ширины)
    clumps: 0.2                // комьев на каждый px пути
  };
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---------- датчик: доля силы тяжести вдоль экрана ---------- */
  var g = null, last = 0, ySum = 0, yN = 0, UA = navigator.userAgent || '';
  // iPhone и iPad отдают оси с обратным знаком (по requestPermission судить нельзя: он есть и в Chrome); через секунду знак уточняется по самому датчику
  var sign = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) ? -1 : 1;
  var got = false;             // данные датчика приходят: разрешение есть или не нужно
  var settle = 0, side = 0, since = 0, deg = 0, rest = null, lastT = 0;
  function angle() {   // поворот экрана: window.orientation есть на iPhone и Android и одинаково понимается; остальные — screen.orientation
    try { if (num(W.orientation)) return W.orientation; if (W.screen && screen.orientation && num(screen.orientation.angle)) return screen.orientation.angle; } catch (e) { /* нет */ }
    return 0;
  }
  function onMotion(e) {
    var r = e.accelerationIncludingGravity, t = performance.now(); if (!r || !num(r.x) || !num(r.y) || !num(r.z)) return;
    got = true;
    if (!g || t - last > 1000) { g = { x: r.x, y: r.y, z: r.z }; since = 0; }
    var k = 1 - Math.exp(-cl((t - last) / 1000, 0.001, 0.2) / 0.15); last = t;
    g.x += (r.x - g.x) * k; g.y += (r.y - g.y) * k; g.z += (r.z - g.z) * k;
    var m = Math.sqrt(g.x * g.x + g.y * g.y + g.z * g.z); if (m < 6.5 || m > 13.5) { since = 0; return; }   // рывок — наклон не судим
    var an = angle();
    if (!an && Math.abs(g.y) > 4 && Math.abs(g.x) < Math.abs(g.y)) { ySum += g.y > 0 ? 1 : -1; if (++yN > 60) { sign = ySum >= 0 ? 1 : -1; ySum *= 0.5; yN = 30; } }   // телефон обычно держат верхом вверх
    var th = -an * Math.PI / 180, x = (-sign * g.x * Math.cos(th) - sign * g.y * Math.sin(th)) / m;
    tilt(Math.asin(cl(x, -1, 1)) * 180 / Math.PI, t);
  }
  function tilt(a, t) {   // a > 0 — правый край экрана ниже левого
    if (rest === null || t - lastT > 1000) rest = a;       // страница открыта или вкладка снова видна: как держат сейчас — то и привычно
    if (t < settle) rest = a; else rest += (a - rest) * (1 - Math.exp(-Math.max(0, t - lastT) / 1000 / (Math.abs(a) < Math.abs(rest) ? CF.backSec : CF.restSec)));
    lastT = t; deg = a;
    var s = a >= CF.tilt && a - rest >= CF.more ? 1 : a <= -CF.tilt && rest - a >= CF.more ? -1 : 0;
    if (!s || s !== side) { side = s; since = t; return; }
    if (t - since >= CF.holdMs && shed(s)) { rest = a; settle = t + CF.settleMs; }   // снег сошёл: дальше отсчёт от того положения, где телефон остановится
  }

  /* ---------- сход ---------- */
  var run = [], raf = 0, lt = 0, slow = 0;
  function calm() { return C.on() && !C.paused() && !C.reducedMotion() && !D.hidden && !C.events.current; }   // не во время пасхалок и салюта
  function shed(dir) {
    if (run.length || !calm() || DR.amount() < CF.min) return false;
    var vh = W.innerHeight, vw = D.documentElement.clientWidth, a = DR.amount(), see = DR.list().filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 40 && r.bottom > 0 && r.top < vh; });
    if (!see.length) return false;                       // на экране нет ни одного сугроба — подождёт
    var most = 0, art = clumpArt(C.isDark());
    see.forEach(function (e, i) { var s = make(e, dir, a, vw, art, see.length > 1 ? rnd(0, 0.16) + i * 0.02 : 0); if (s) { run.push(s); most = Math.max(most, s.wait + s.T); } });
    if (!run.length) return false;
    DR.shed(most * 1000 + 350);
    run.forEach(draw); lt = 0; if (!raf) raf = requestAnimationFrame(tick);
    return true;
  }
  function make(el, dir, a, vw, art, wait) {
    var cap = el.__cap, r = el.parentNode.getBoundingClientRect(), wT = parseFloat(el.style.width), h = parseFloat(el.style.height), left = parseFloat(el.style.left), top = parseFloat(el.style.top);
    if (!cap || !wT || !el.width) return null;
    var d = el.width / wT, x0 = r.left + left, pl = cl(x0, 0, 44), pr = cl(vw - x0 - wT, 0, 44), up = 8, dn = 170;   // за край экрана холст не выходит: прокрутки вбок нет
    var src = D.createElement('canvas'); src.width = el.width; src.height = el.height;
    var c = D.createElement('canvas'), W2 = Math.round((wT + pl + pr) * d), H2 = Math.round((h + up + dn) * d); c.width = W2; c.height = H2;
    var q = src.getContext('2d'), x = c.getContext('2d'); if (!q || !x) return null; q.drawImage(el, 0, 0);
    c.className = 'wt-slide'; c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:absolute;pointer-events:none;left:' + (left - pl) + 'px;top:' + (top - up) + 'px;width:' + W2 / d + 'px;height:' + H2 / d + 'px';
    el.after(c);
    return { c: c, x: x, src: src, d: d, w: wT, h: h, Y0: cap.Y0, ox: pl, oy: up, dir: dir, sy: DR.scale(el, a)[1], up: cap.o.up, t: 0, wait: wait, T: CF.dur * Math.sqrt(cl(wT / 350, 0.6, 2.6)), s: 0, acc: 0, parts: [], art: art,
      st: Math.max(2, Math.round(el.width / 300)) };
  }
  function round(e) { return Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 1 - e / 17), 2))); }   // скругление края — как у самого сугроба (snowCap)
  function thick(s, p) {   // доля высоты снега на расстоянии p от нижнего по склону края карточки
    var q = p + s.s, rem = s.w - q; if (rem <= 0) return 0;
    var k = Math.min(1, s.s / 30), f = 1 - k + k * Math.min(1, round(p) / Math.max(0.12, round(q)));
    var L = 17 + Math.min(130, s.w * 0.32) * Math.min(1, s.s / (s.w * 0.5));
    return f * (1 - k + k * Math.pow(Math.min(1, rem / L), 0.55)) * Math.min(1, Math.sqrt((s.w - s.s) / 80));
  }
  function draw(s) {
    var x = s.x, d = s.d, st = s.st, cw = s.src.width, ch = s.src.height, off = Math.round(s.s * d), i;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, s.c.width, s.c.height);
    x.setTransform(1, 0, 0, 1, Math.round(s.ox * d), Math.round(s.oy * d));
    for (i = 0; i < cw - off; i += st) {                 // столбцами: снег едет к краю, хвост сходит на нет
      var f = thick(s, (i + st / 2) / d) * s.sy; if (f <= 0.004) continue;
      var n = Math.min(st, cw - off - i), a = s.dir < 0 ? i : cw - i - n, b = s.dir < 0 ? i + off : cw - i - off - n;
      x.drawImage(s.src, b, 0, n, ch, a, (s.Y0 - s.Y0 * f) * d, n, ch * f);
    }
    s.parts.forEach(function (p) {
      var al = Math.min(1, (p.life - p.age) / (p.life * 0.55)), z = p.r * 2.5 * d; if (al <= 0) return;
      x.globalAlpha = al; x.drawImage(p.im, p.x * d - z / 2, p.y * d - z / 2, z, z);
    });
    x.globalAlpha = 1;
  }
  function step(s, dt) {
    s.t += dt; var k = Math.max(0, s.t - s.wait) / s.T, was = s.s; s.s = Math.min(s.w, s.w * Math.pow(k, 1.9));
    var ds = s.s - was, v = ds / Math.max(dt, 0.001), e = s.dir < 0 ? 0 : s.w, hh = s.up * s.sy * Math.max(0.35, thick(s, 14));
    s.acc += ds * CF.clumps * (slow > 3 ? 0.5 : 1);
    while (s.acc > 1) {
      s.acc--; var fine = Math.random() < 0.38;
      s.parts.push({ x: e - s.dir * rnd(-2, 5), y: s.Y0 + rnd(-0.85 * hh, 5), vx: s.dir * (rnd(4, 26) + v * rnd(0.01, 0.07)), vy: rnd(-26, 30), r: fine ? rnd(0.9, 1.6) : rnd(1.9, 4.6) * (0.75 + 0.35 * s.sy), age: 0, life: rnd(0.55, 0.95), im: s.art[Math.floor(rnd(0, s.art.length))] });
    }
    for (var i = s.parts.length - 1; i >= 0; i--) { var p = s.parts[i]; p.age += dt; if (p.age >= p.life) { s.parts.splice(i, 1); continue; } p.vy += 560 * dt; p.vx *= 1 - 1.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    return s.s < s.w || s.parts.length > 0;
  }
  function tick(ts) {
    raf = 0; if (!C.on() || C.paused() || D.hidden) { clear(); return; }
    var raw = lt ? ts - lt : 16; lt = ts; if (raw > 40) slow++;
    if (slow === 4) run.forEach(function (s) { s.st *= 2; });   // слабый телефон: столбцы шире, комьев меньше
    run = run.filter(function (s) { var on = s.c.isConnected && step(s, Math.min(0.05, raw / 1000)); if (on) draw(s); else s.c.remove(); return on; });
    if (run.length) raf = requestAnimationFrame(tick); else slow = 0;
  }
  function clear() { if (raf) cancelAnimationFrame(raf); raf = 0; run.forEach(function (s) { s.c.remove(); }); run = []; slow = 0; }

  /* ---------- ком снега: неровный, матовый, с тенью снизу — виден и на белой карточке ---------- */
  var arts = {};
  function clumpArt(night) {
    if (arts[night]) return arts[night];
    var lt0 = night ? '#d3e2f8' : '#fbfdff', md = night ? '#9db6de' : '#d9e6f3', dk = night ? '#4d6aa3' : '#8fb0d0', out = [];
    for (var k = 0; k < 5; k++) {
      var c = D.createElement('canvas'), z = c.width = c.height = 40, x = c.getContext('2d'); if (!x) break;
      var f = x.createLinearGradient(0, 6, 6, 36); f.addColorStop(0, lt0); f.addColorStop(0.55, md); f.addColorStop(1, dk); x.fillStyle = f; x.beginPath();
      for (var i = 0; i < 4; i++) { var a = k * 1.3 + i * 1.7, q = i ? 6.5 : 0, r = i ? 8 + 2.5 * Math.sin(k * 2.3 + i * 4) : 10.5; x.moveTo(20 + Math.cos(a) * q + r, 20 + Math.sin(a) * q * 0.8); x.arc(20 + Math.cos(a) * q, 20 + Math.sin(a) * q * 0.8, r, 0, 7); }
      x.fill(); out.push(c);
    }
    return (arts[night] = out);
  }

  /* ---------- разрешение на датчик: iPhone и iPad ----------
     Окно Safari — только из касания, поэтому первое касание страницы и спрашивает. На карте дисциплин, главных и страницах разделов почти всё —
     ссылки: касание ссылки сначала показывает окно, после ответа (любого) переход продолжается сам. В семинарах ссылки не трогаем.
     Ответ Safari помнит, пока открыт, и передаёт следующим страницам сайта сам (WebKit: WebPageProxy, WebsitePolicies); странице, возвращённой кнопкой
     «Назад», нужно беззвучное обращение (quiet) — без касания окна не бывает. Отказ — общий со «Снежным шаром», до конца сезона не спрашиваем
     (отказ шару, записанный до 26.12.2026, не в счёт: сугробы спросят один раз).
     Ответ «нет» быстрее 0,4 с — не человек: Safari помнит прежний отказ и окна не показал. Его не записываем: Safari закроют — спросим снова
     (в v1.1 записывался, и телефон молчал до конца сезона; поэтому у записи новое имя — v2).
     Данные уже идут (Android, разрешение дано) — ничего не спрашивается. */
  var DM = W.DeviceMotionEvent, API = !!DM && typeof DM.requestPermission === 'function', KEY = 'edu-winter-drifts-motion:v2', busy = false, tries = 0, pass = false;
  function season() { try { return String(C.seasonId ? C.seasonId() : ''); } catch (e) { return ''; } }
  function no() { try { return W.localStorage.getItem(KEY) === 'denied:' + season(); } catch (e) { return false; } }
  function request() { try { return Promise.resolve(DM.requestPermission()); } catch (e) { return Promise.reject(e); } }   // вызов — синхронно в обработчике касания
  function quiet() { if (API && !got) request().then(function (r) { if (r === 'granted' && !got) C.events.emit('motion'); }, function () { /* ещё не спрашивали — спросит касание */ }); }
  function ask(then) {
    busy = true; tries++; var t0 = performance.now();
    request().then(function (r) {
      if (r === 'granted') C.events.emit('motion'); else if (performance.now() - t0 > 400) try { W.localStorage.setItem(KEY, 'denied:' + season()); W.localStorage.setItem('edu-snowglobe-motion', 'denied:' + season()); } catch (e) { /* нет хранилища */ }
    }, function () { /* Safari не принял касание — следующее */ }).then(function () { busy = false; if (then) then(); });
  }
  function onClick(e) {
    if (pass || !API || got || busy || tries > 2 || !C.on() || e.defaultPrevented || no()) return;
    var t = e.target; if (t && t.nodeType !== 1) t = t.parentElement;
    if (!t || !t.closest || t.closest('.wt-btn,input,select,textarea,label,[contenteditable],dialog,[role=dialog],[role=alertdialog]') || C.events.current || D.querySelector('dialog[open]')) return;
    var a = t.closest('a[href]');
    if (!a) { if (!W.__eduSnowGlobe) ask(); return; }   // касание мимо ссылок там, где есть «Снежный шар», спрашивает он
    if (!(C.edu || D.body.classList.contains('cat')) || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (a.target && a.target !== '_self') || a.hasAttribute('download') ||
      a.origin !== location.origin || (a.hash && a.pathname === location.pathname)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    ask(function () { pass = true; try { a.click(); } finally { pass = false; } });
  }

  /* ---------- жизнь: только пока оформление включено ---------- */
  var S = C.scope();
  S.add(function () {
    var on = function () { W.addEventListener('devicemotion', onMotion, { passive: true }); }, off = function () { W.removeEventListener('devicemotion', onMotion, { passive: true }); };
    var again = function () { off(); on(); };            // разрешение на iPhone только что получено — подключиться заново
    var shown = function (e) { if (e.persisted) { got = false; quiet(); } };   // страница вернулась из памяти браузера
    g = null; rest = null; side = 0; settle = 0; on(); C.events.on('motion', again);
    D.addEventListener('click', onClick, true); W.addEventListener('pageshow', shown);
    return function () { off(); C.events.off('motion', again); D.removeEventListener('click', onClick, true); W.removeEventListener('pageshow', shown); clear(); };
  });
})();
