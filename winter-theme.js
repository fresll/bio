/* MAZUNIN / EDU — зимнее оформление v3.0 (объёмное, 22.12.2026) + координатор новогодних модулей (сезонная оболочка курсов «Биология» и «Молекулярная биология»).
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Без сети, библиотек и звука. Декор — aria-hidden, pointer-events:none; интерактивна только кнопка «Зимнее оформление».

   Приоритеты (сверху вниз):

     1) в опубликованной сборке режима просмотра нет: только календарь устройства и выбор посетителя;
     2) ручное выключение посетителем (кнопка) — localStorage 'edu-winter-off' = год начала сезона (в следующем сезоне снова включено);
     3) календарь: CONFIG.start … CONFIG.end включительно, по локальному времени устройства.
   Вне сезона без режима просмотра — ни кнопки, ни стилей, ни слоёв, ни анимации; только таймер до ближайшей границы сезона
   и перепроверка даты при возврате на вкладку (уже открытая страница включится 1 декабря в 00:00 и выключится 16 января в 00:00). */
(function () {
  'use strict';
  var W = window, D = document;
  try { if (W.self !== W.top) return; } catch (e) { return; }   // в iframe — не дублировать слои
  if (W.__eduWinter) return; W.__eduWinter = true;

  /* Новогодние модули: включаются и выключаются здесь независимо друг от друга (false — модуль не загружается вовсе).
     winterTheme — сама зимняя оболочка; если false, не работает ничего (все модули наследуют её сезон и выбор посетителя). */
  var WINTER_FEATURES = {
    winterTheme: true,
    scene3d: true,          // объёмное оформление (22.12.2026): сцена на главной курса (winter-scene.js), новый снегопад, объёмные шапка и ёлка;
                            // false — прежнее плоское оформление целиком, модуль и картинки не загружаются
    grinch: true,           // «Пургаш украл семинар» (v4.0): МБ — любой семинар; «Биология» — № 12, с 1 января — любой
    frozenSeminar: true,    // «Замёрзший семинар» (v2.0) — практикумы и «Объяснения» всех семинаров; только сенсорные телефоны и планшеты
    snowGlobe: true,        // «Снежный шар» (v1.1) — все страницы курсов; только смартфоны и планшеты с датчиком движения (iPhone/iPad — после разрешения по касанию)
    mitochondria: true,     // «Митохондрия в шапочке» (v2.0, объёмная) — все страницы курсов, все устройства; редкое короткое появление
    snowball: true,         // «Пургаш и три снежка» (v1.0) — практикумы и «Объяснения» всех семинаров; только сенсорные телефоны и планшеты
    iceCrack: true,         // «Царапины на стекле» (v1.0) — практикумы и «Объяснения» всех семинаров; только сенсорные телефоны и планшеты
    snowDrifts: true,       // «Сугробы» (26.12.2026): только телефоны и планшеты: копятся, у каждой карточки своя форма, при наклоне съезжают
                            // (winter-drifts.js) и копятся заново; на компьютере и при false — прежние снежные кромки
    snowman: true,          // «Снеговик машет» (23.12.2026) — главные и разделы курсов: страница открыта 2 минуты, затем раз в час; ночью — красные глаза
    trainSound: true,       // звук поезда на входной странице edu.mazunin.science (winter-train-sound.js, 23.12.2026); false — поезд едет молча
    midnightSalute: true    // «Полночный салют» (v1.0) — страницы курсов и входная страница EDU; 1 января 00:00–00:02 по местному времени устройства
  };
  var CONFIG = {
    features: WINTER_FEATURES,
    start: { m: 12, d: 1 },          // 1 декабря
    end: { m: 1, d: 15 },            // 15 января включительно (выключение с 00:00 16 января)
    offKey: 'edu-winter-off',
    previewKey: 'edu-winter-preview',
    sleighKey: 'edu-winter-sleigh',
    flakes: { full: [48, 20], section: [26, 12], light: [12, 7] },  // [широкий экран, телефон]
    snowLevel: 'full',               // 1.12.2026 (решение владельца): обычный снег на всех страницах — как на главной курса (плотность, крупные снежинки, вся ширина экрана); уровни full/section/light прочего декора не меняются
    flakes3d: [9000, 60, 190],       // снегопад объёмного оформления на всех страницах: одна снежинка на N px² экрана, но не меньше и не больше
    bigShare: 0.1,                   // крупные переднеплановые снежинки на главных (≈10 %)
    rareEvery: [25, 40],             // особая «молекулярная» снежинка — 1 из 25–40 новых
    sleighFirst: [20, 40],           // первый проезд через 20–40 с на главной
    sleighGap: [240, 420],           // затем не чаще раза в 4–7 мин (и не при каждом переходе)
    eventQuietMin: 15,               // между концом одного сюжетного события и началом другого — не меньше 15 мин активного занятия
    eventLeaseSec: 60                // запись о событии без продления устаревает через 60 с; продлевает координатор держателя каждые 5 с
                                     // (с Web Locks взаимное исключение держит блокировка — всё событие, независимо от длительности)
  };

  /* ---------- утилиты ---------- */
  function $(s, r) { return (r || D).querySelector(s); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ls(k, v) { try { if (v === undefined) return W.localStorage.getItem(k); if (v === null) W.localStorage.removeItem(k); else W.localStorage.setItem(k, v); } catch (e) { return null; } }
  function ss(k, v) { try { if (v === undefined) return W.sessionStorage.getItem(k); if (v === null) W.sessionStorage.removeItem(k); else W.sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function seeded(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(vb, cls, html) { var s = D.createElementNS(NS, 'svg'); s.setAttribute('viewBox', vb); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false'); if (cls) s.setAttribute('class', cls); s.innerHTML = html; return s; }
  function mq(q) { return W.matchMedia ? W.matchMedia(q) : { matches: false }; }
  function onMq(m, f) { if (m.addEventListener) m.addEventListener('change', f); else if (m.addListener) m.addListener(f); }
  function f1(x) { return (+x).toFixed(1); }

  /* ---------- сезон и часы ---------- */
  function seasonOf(dt) {      // год начала сезона или 0
    var m = dt.getMonth() + 1, d = dt.getDate(), y = dt.getFullYear(), s = CONFIG.start, e = CONFIG.end;
    if (m > s.m || (m === s.m && d >= s.d)) return y;
    if (m < e.m || (m === e.m && d <= e.d)) return y - 1;
    return 0;
  }
var fixedDate = null;
  function today() { return fixedDate ? new Date(fixedDate.getTime()) : new Date(); }
  function nextBoundary(now) {   // ближайшая локальная полночь, в которую меняется сезон
    var y = now.getFullYear(), c = [new Date(y, CONFIG.start.m - 1, CONFIG.start.d), new Date(y, CONFIG.end.m - 1, CONFIG.end.d + 1),
      new Date(y + 1, CONFIG.start.m - 1, CONFIG.start.d), new Date(y + 1, CONFIG.end.m - 1, CONFIG.end.d + 1)];
    var best = null;
    for (var i = 0; i < c.length; i++) if (c[i] > now && (!best || c[i] < best)) best = c[i];   // самая ранняя будущая граница
    return best;
  }

  var preview = null;   // опубликованная сборка: досрочного включения нет
  var season = seasonOf(today()), lastSeason = season;
  var memToggle = null;          // выбор кнопкой на этой странице (в просмотре — единственное место, где он живёт)
  function active() { return WINTER_FEATURES.winterTheme && (!!season || preview !== null); }
  function wanted() {
    if (!active()) return false;
    if (memToggle !== null) return memToggle;
    if (preview === '1') return true;
    if (preview === '0') return false;
    return ls(CONFIG.offKey) !== String(season);
  }

  /* ---------- курс и уровень страницы ---------- */
  var me = D.currentScript || $('script[src*="winter-theme.js"]');
  var base = me ? me.src.replace(/[^\/]*$/, '') : '';
  var course = (me && me.getAttribute('data-course')) || (/\/bio\//.test(location.pathname) ? 'bio' : 'mb');
  /* Входная страница edu.mazunin.science (карта дисциплин; data-page="edu"): своя разметка и свои стили. Здесь её частям даются имена,
     по которым тему узнают все модули (сами страницы курсов не затронуты), а выбранная на ней тема (data-color-theme) передаётся как data-theme. */
  var EDU = !!me && me.getAttribute('data-page') === 'edu';
  var marked = false;
  function eduMarks() {   // только в сезон: вне сезона страница не меняется
    if (marked) return; marked = true;
    var H = D.documentElement, sync = function () { var t = H.getAttribute('data-color-theme'); if (t && H.getAttribute('data-theme') !== t) H.setAttribute('data-theme', t); };
    [['body', 'cat edu-home'], ['.eyebrow', 'cat-head'], ['.eyebrow > a', 'cat-brand'], ['.eyebrow-tools', 'cat-courses'], ['.title', 'cat-main'], ['.timeline', 'catalog'], ['.card, .clinic-stage', 'tile'], ['main > footer', 'cat-foot']]
      .forEach(function (p) { Array.prototype.forEach.call(D.querySelectorAll(p[0]), function (e) { p[1].split(' ').forEach(function (c) { e.classList.add(c); }); }); });
    sync(); if (W.MutationObserver) new MutationObserver(sync).observe(H, { attributes: true, attributeFilter: ['data-color-theme'] });
  }
  function level() { if ($('body.cat .catalog')) return 'full'; if ($('body.cat')) return 'section'; return 'light'; }
  var LV = 'light';
  var RM = mq('(prefers-reduced-motion: reduce)');
  var DARK = mq('(prefers-color-scheme: dark)');
  function isDark() { var t = D.documentElement.getAttribute('data-theme'); return t === 'dark' || (t !== 'light' && DARK.matches); }
  function phone() { return D.documentElement.clientWidth < 640; }

  /* ---------- CSS: подключается, только когда тема нужна; при сбое — без оформления ---------- */
  var css = { link: null, state: 'none', q: [] };   // none | loading | ok | fail
  function cssVar(n, dflt) { var v = getComputedStyle(D.documentElement).getPropertyValue(n).trim(); return v || dflt; }
  function ensureCss(cb) {
    if (css.state === 'ok' || css.state === 'fail') { cb(css.state === 'ok'); return; }
    css.q.push(cb);
    if (css.state === 'loading') return;
    css.state = 'loading';
    var l = css.link = D.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'winter-theme.css';
    var tm = setTimeout(function () { done(false, true); }, 4000);
    function done(ok, slow) {
      if (css.link !== l) return;
      if (css.state !== 'loading') {                               // стили пришли после таймаута — включить оформление
        if (ok && css.state === 'fail' && cssVar('--wt-loaded', '') === '1') { css.state = 'ok'; apply(); }
        return;
      }
      clearTimeout(tm);
      ok = ok && cssVar('--wt-loaded', '') === '1';                // файл действительно применился
      css.state = ok ? 'ok' : 'fail';
      if (!ok && !slow) { l.remove(); css.link = null; }           // ошибка загрузки — убрать; медленная сеть — ждать
      var q = css.q; css.q = []; q.forEach(function (f) { f(ok); });
    }
    /* 18.12.2026: WebKit (Safari) на части страниц сообщает о загрузке файла раньше, чем стили применились (они применяются, когда
       догрузится страница). Поэтому после onload признак --wt-loaded опрашивается каждые 50 мс до 10 с: пока идёт загрузка — обычный
       путь, после 4-секундного таймаута — штатное позднее включение (ветка «стили пришли после таймаута»). */
    var polls = 0;
    function poll() {
      if (css.link !== l) return;
      if (cssVar('--wt-loaded', '') === '1') { done(true); return; }
      if (++polls < 200) setTimeout(poll, 50); else if (css.state === 'loading') done(false);
    }
    l.onload = poll; l.onerror = function () {   // ошибка загрузки: снять оформление и кнопку (раньше очередь не выполнялась — оставалась кнопка без стилей; приёмка 26.11.2026, D-07)
      if (css.link !== l) return;
      if (css.state === 'loading') done(false);                    // done(false): ссылка убирается, apply() снимает кнопку
      else { l.remove(); css.link = null; }                        // таймаут уже сработал (медленная сеть) — просто убрать ссылку
    };
    D.head.appendChild(l);
  }
  function dropCss() { if (css.link) css.link.remove(); css.link = null; css.state = 'none'; css.q = []; }

  /* =====================================================================
     Рисунки (собственные SVG; цвета — CSS-переменные, тема меняется без перезагрузки)
     ===================================================================== */
  var FLAKE_ICON = '<g class="wt-flake" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">' +
    '<path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10"/><path d="M9.5 3.8 12 6l2.5-2.2M9.5 20.2 12 18l2.5 2.2M3.6 10.4l3.1-1 .6-3.2M20.4 13.6l-3.1 1-.6 3.2M3.6 13.6l3.1 1 .6 3.2M20.4 10.4l-3.1-1-.6-3.2"/></g>';

  /* --- объёмные картинки (winter-scene/*.webp): шапка на всех страницах, ёлка на страницах разделов; не загрузились — прежний рисунок --- */
  var ART_V = '?v=20261222b';
  function artImg(name, cls, svg) {
    var im = D.createElement('img'); im.alt = ''; im.decoding = 'async'; im.className = 'wt-el ' + cls; im.setAttribute('aria-hidden', 'true');
    im.__art = name; im.src = artSrc(name);
    im.onerror = function () { if (!mounted || (els.hat !== im && els.tree !== im)) return; var k = els.hat === im ? 'hat' : 'tree', el = svg(); artOff[k] = true; im.replaceWith(el); els[k] = el; schedPlace(); };
    return im;
  }
  var artOff = {};
  function artSrc(name) { return base + 'winter-scene/' + name.replace('*', isDark() ? 'night' : 'day') + '.webp' + ART_V; }
  function artTheme() { [els.hat, els.tree].forEach(function (e) { if (e && e.__art) { var u = artSrc(e.__art); if (e.src !== u) e.src = u; } }); if (els.garland && els.garland.__key) els.garland.style.setProperty('--atlas', 'url("' + atlasUrl() + '")'); schedPlace(); }
  function makeHat() { return WINTER_FEATURES.scene3d && !artOff.hat ? artImg('hat-*', 'wt-hat wt-hat-3d', hatSvg) : hatSvg(); }
  function makeTree() { return WINTER_FEATURES.scene3d && !artOff.tree ? artImg('tree-' + course + '-*-s', 'wt-tree wt-tree-3d', treeSvg) : treeSvg(); }
  /* --- объёмная гирлянда и снежная кромка на всех страницах без сцены (22.12.2026, слово владельца «Везде нужна одинаковая новая тема»):
     лампочки — тот же рисунок, что на главной (winter-scene/bulbs-*.webp, сцена_3D_исходники/do_bulbs.py); яркость меняют пять слоёв по цветам --- */
  function art3() { return WINTER_FEATURES.scene3d && !artOff.bulbs && cssVar('--wt-garland', '') === '1'; }
  function g3Class() { D.documentElement.classList.toggle('wt-g3', mounted && !three && art3()); }
  function atlasUrl() { var a = D.createElement('a'); a.href = artSrc('bulbs-*'); return a.href; }
  function garland3(vw) {
    var ph = phone(), n = Math.max(2, Math.round(vw / (ph ? 190 : 285))), w = vw / n, h = ph ? 20 : 22, m = Math.max(3, Math.round(w / (ph ? 25 : 29))), k = 0, d = '', all = '', by = ['', '', '', '', ''], i, j;
    for (i = 0; i < n; i++) {
      var sag = (ph ? 12 : 15) * (0.85 + 0.3 * ((i * 0.618) % 1));
      d += (i ? '' : 'M0 -3') + 'Q' + f1((i + 0.5) * w) + ' ' + f1(-3 + 2 * sag) + ' ' + f1((i + 1) * w) + ' -3';
      for (j = 0; j < m; j++) {
        var t = (j + 0.5) / m, c = k++ % 5, x = (i + t) * w, y = -4 + 4 * sag * t * (1 - t), an = ((k * 0.754) % 1 - 0.5) * 14;
        var e = '<i style="left:' + f1(x - h * 0.33) + 'px;top:' + f1(y - h * 0.06) + 'px;transform:rotate(' + f1(an) + 'deg);--c:' + c * 25 + '%"></i>';
        all += e; by[c] += e;
      }
    }
    var g = D.createElement('div'); g.className = 'wt-el wt-garland wt-garland-3d'; g.__key = vw + '|' + ph; g.style.setProperty('--h', h + 'px'); g.style.setProperty('--atlas', 'url("' + atlasUrl() + '")');
    g.innerHTML = '<svg width="' + f1(vw) + '" height="40" aria-hidden="true" focusable="false"><path d="' + d + '" fill="none" stroke="#16301f" stroke-width="2.6"/><path d="' + d + '" fill="none" stroke="#4d7a5c" stroke-width=".8" transform="translate(0 -.6)"/></svg><div class="wt-off">' + all + '</div>' +
      by.map(function (q, c) { return '<div class="wt-bulb wt-lamps wt-c' + c + '" style="animation-delay:-' + (c * 1.48).toFixed(2) + 's">' + q + '</div>'; }).join('');
    var im = new Image(); im.onerror = function () { if (artOff.bulbs || els.garland !== g) return; artOff.bulbs = true; g3Class(); schedPlace(); }; im.src = atlasUrl();
    return g;
  }
  /* --- сугробы (26.12.2026, слово владельца «они копятся… наклонил телефон — снег съехал и начал копиться заново», «помедленнее раза в три»,
     «на разных уровнях разная форма»). Высота: 1 − exp(−t/tau); в приложении-образце tau = 9,2 с, здесь втрое больше. Начало отсчёта и номер
     снегопада (после схода он растёт, и формы меняются) живут в sessionStorage: при переходе между страницами снег не пропадает. --- */
  var DRIFT = { key: 'edu-winter-drifts', tau: 27600, start: 0.4, thin: 0.07 }, drift = null;
  // силуэты: [ровный слой, [вершина, спад влево, спад вправо, высота], …] — доли ширины и высоты; соседние в списке не похожи друг на друга
  var FORMS = [
    [0.24, [0.17, 0.15, 0.40, 0.76]],                                               // намёт слева
    [0.24, [0.25, 0.12, 0.13, 0.50], [0.72, 0.14, 0.16, 0.76]],                     // две вершины
    [0.70, [0.50, 0.50, 0.50, 0.12]],                                               // ровная подушка
    [0.22, [0.82, 0.46, 0.12, 0.78]],                                               // намёт справа
    [0.24, [0.05, 0.10, 0.17, 0.62], [0.95, 0.20, 0.10, 0.74]],                     // седло
    [0.24, [0.47, 0.21, 0.19, 0.76]],                                               // холм посередине
    [0.22, [0.17, 0.15, 0.055, 0.50], [0.50, 0.17, 0.06, 0.64], [0.84, 0.17, 0.07, 0.76]],   // волны
    [0.20, [0.60, 0.07, 0.55, 0.78]]                                                // уступ
  ];
  /* только телефоны и планшеты (слово владельца 26.12.2026: «для монитора так не должно быть, там сугробы пусть будут как раньше»):
     основной указатель — палец и есть датчик движения; на компьютере, в том числе с сенсорным экраном, — прежние кромки */
  var DRIFTS = WINTER_FEATURES.snowDrifts && WINTER_FEATURES.scene3d && (navigator.maxTouchPoints || 0) > 0 && typeof W.DeviceMotionEvent !== 'undefined' && mq('(pointer: coarse)').matches;
  function driftsOn() { return DRIFTS; }
  function driftSave() { ss(DRIFT.key, Math.round(drift.t0) + '|' + drift.gen); }
  function driftLoad() {
    var m = /^(\d+)\|(\d+)$/.exec(ss(DRIFT.key) || ''), n = Date.now();
    if (m && +m[1] <= n && n - m[1] < 864e5) drift = { t0: +m[1], gen: +m[2] };
    else { drift = { t0: n + DRIFT.tau * Math.log(1 - DRIFT.start), gen: Math.floor(Math.random() * 8) }; driftSave(); }   // первый заход: немного снега уже лежит
    return drift;
  }
  function driftAmount() { return 1 - Math.exp(-Math.max(0, Date.now() - (drift || driftLoad()).t0) / DRIFT.tau); }
  function driftScale(el, a) { var c = el.__cap, x0 = c && c.o.over ? 1 - 2 * (c.o.over + 9) / (c.w + 2 * c.o.over) : 1; return [x0 + (1 - x0) * Math.min(1, a / 0.3), DRIFT.thin + (1 - DRIFT.thin) * a]; }
  function growCap(el) {   // рост — анимация самого браузера (Web Animations): без перерисовки и работы на каждом кадре
    el.style.animation = 'none';
    if (el.__grow) { var g0 = el.__grow; el.__grow = null; g0.onfinish = null; g0.cancel(); }
    if (RM.matches || !el.animate) return;
    var T = DRIFT.tau * 5, at = Math.max(0, Date.now() - (drift || driftLoad()).t0), full = 1 - Math.exp(-5), fr = [], i;
    if (at >= T) return;
    for (i = 0; i <= 16; i++) { var f = Math.pow(i / 16, 1.7), s = driftScale(el, (1 - Math.exp(-f * 5)) / full); fr.push({ offset: f, transform: 'scale(' + s[0].toFixed(4) + ',' + s[1].toFixed(4) + ')' }); }
    var an = el.__grow = el.animate(fr, { duration: T, fill: 'both' }); an.currentTime = at;
    an.onfinish = function () { if (el.__grow === an) { el.__grow = null; an.cancel(); } };
  }
  function driftCaps() { return Array.prototype.filter.call(D.querySelectorAll('.wt-cap,.wt-cap-h'), function (e) { return !!e.__cap; }); }
  function driftSync() { if (!driftsOn() || !mounted) return; driftLoad(); driftCaps().forEach(function (e) { snowCap(e, e.__cap.w, e.__cap.o, e.__cap.n); growCap(e); }); }
  function driftShed(after) {   // снег сошёл: слой тонкий, копится заново; новые формы дорисовываются после схода, по одной — без рывка
    drift = { t0: Date.now(), gen: (drift || driftLoad()).gen + 1 }; driftSave();
    var list = driftCaps(), gen = drift.gen; list.forEach(growCap);
    (function next() { timers.push(setTimeout(function () { var e = list.shift(); if (!mounted || !e || drift.gen !== gen) return; if (e.isConnected) snowCap(e, e.__cap.w, e.__cap.o, e.__cap.n); next(); }, after)); after = 40; })();
  }
  function driftForm(k, u) { var F = FORMS[k], q = 1 - F[0], i; for (i = 1; i < F.length; i++) { var h = F[i], z = (u - h[0]) / (u < h[0] ? h[1] : h[2]); q *= 1 - h[3] * Math.exp(-z * z); } return 1 - q; }
  // высота силуэта (0…1) в точке x: длинная полоса — несколько разных форм подряд с плавным переходом
  function driftProfile(o, w) {
    var gen = (drift || driftLoad()).gen, n = Math.max(1, Math.round(w / 560)), sd = o.seed + gen * 11.7, k0 = (o.form || 0) + gen * 3;
    function part(k, u) { if (k < 0 || k >= n) return null; var j = hash1(sd + k * 5.1) - 0.5, m = 0.86 + 0.14 * hash1(sd * 1.7 + k); return m * driftForm((k0 + k * 3) % FORMS.length, u + j * 0.10); }
    return function (x) {
      var p = lim(x / w, 0, 0.99999) * n, k = Math.floor(p), u = p - k, h = part(k, u), e = u < 0.5 ? u : 1 - u, o2 = u < 0.5 ? part(k - 1, u + 1) : part(k + 1, u - 1);
      if (o2 !== null && e < 0.18) { var s = 0.5 + 0.5 * e / 0.18; s = s * s * (3 - 2 * s); h = h * s + o2 * (1 - s); }
      return lim(h + 0.11 * (noise1(x / 47, sd + 3) - 0.5) + 0.07 * (noise1(x / 17, sd + 5) - 0.5), 0.12, 1.04);
    };
  }
  // снежная кромка: рисунок по пикселям, один и тот же для сцены (winter-scene.js, C.snowCap) и страниц без неё
  function hash1(n) { n = Math.sin(n) * 43758.5453; return n - Math.floor(n); }
  function noise1(x, s) { var i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash1((i + s * 57.31) * 127.1) * (1 - u) + hash1((i + 1 + s * 57.31) * 127.1) * u; }
  function noise2(x, y) {
    var i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j; function h(a, b) { return hash1(a * 127.1 + b * 311.7); }
    var a = h(i, j) + (h(i + 1, j) - h(i, j)) * f, b = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * f; return a + (b - a) * g;
  }
  function lim(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function snowCap(el, w, o, n) {   // el — canvas; o: up/down — высота над линией и под ней, over — свес, seed — форма
    var d = Math.min(W.devicePixelRatio || 1, 2), wT = w + o.over * 2, Y0 = o.up + 3, h = Y0 + o.down + 9, cw = Math.round(wT * d), ch = Math.round(h * d), dr = driftsOn(), key = cw + '|' + ch + '|' + n;
    if (dr) { el.__cap = { w: w, o: o, n: n, Y0: Y0 }; el.style.transformOrigin = '50% ' + Y0 + 'px'; key += '|' + (drift || driftLoad()).gen; if (el.__gw !== wT) { el.__gw = wT; growCap(el); } }
    el.style.left = (o.x || 0) - o.over + 'px'; el.style.top = o.at - Y0 + 'px'; if (el.__key === key) return; el.__key = key;
    el.width = cw; el.height = ch; el.style.width = wT + 'px'; el.style.height = h + 'px';
    var g = el.getContext('2d'); if (!g) return;
    var im = g.createImageData(cw, ch), px = im.data, lt = n ? [200, 219, 246] : [255, 255, 255], md = n ? [128, 158, 208] : [226, 237, 248], dk = n ? [58, 82, 134] : [150, 181, 214], sh = n ? [2, 6, 18] : [52, 82, 116], top = new Float32Array(cw + 2), bot = new Float32Array(cw + 2), pf = dr ? driftProfile(o, wT) : null, sb = o.seed + (dr ? drift.gen * 11.7 : 0), i, j, c;
    for (i = 0; i < cw + 2; i++) {
      var x = i / d, e = Math.min(x, wT - x), en = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 1 - e / 17), 2))), a = pf ? pf(x) : 0.30 + 0.50 * noise1(x / 120, o.seed) + 0.30 * noise1(x / 47, o.seed + 3) + 0.10 * noise1(x / 17, o.seed + 5);
      top[i] = Y0 - o.up * a * en + (1 - en) * 3;
      var b = 0.14 + 0.62 * Math.pow(noise1(x / 41, sb + 9), 1.4) + 0.30 * noise1(x / 15, sb + 11) * noise1(x / 90, sb + 13);
      if (pf) b *= 0.55 + 0.6 * a;   // под высоким снегом и свес больше
      bot[i] = Math.max(top[i], Y0 + o.down * b * (0.35 + 0.65 * en) + (e < 26 ? (1 - e / 26) * o.down * 0.35 * en : 0)); if (en <= 0.02) bot[i] = top[i];
    }
    for (i = 0; i < cw; i++) {
      var sl = (top[Math.min(cw, i + 3)] - top[Math.max(0, i - 3)]) * d / 6;
      for (j = 0; j < ch; j++) {
        var y = j / d, k = (j * cw + i) * 4, cov = lim((y - top[i]) * d + 0.5, 0, 1) * lim((bot[i] - y) * d + 0.5, 0, 1);
        if (cov > 0) {
          var th = bot[i] - top[i], v = lim((y - top[i]) / Math.max(1, th), 0, 1), l = 1 - Math.pow(v, 1.7) * 0.92 + lim(sl, -0.6, 0.6) * 0.30 * (1 - v);
          l = lim(l + 0.10 * (noise2(i / d / 9, y / 5) - 0.5) - (th < 5 ? 0.12 : 0), 0, 1);
          var gr = (((i * 73856093) ^ (j * 19349663)) >>> 0) % 997 / 997, sp = gr > 0.9968 && v < 0.7 ? 60 : 0, A = l > 0.5 ? md : dk, B = l > 0.5 ? lt : md, u = l > 0.5 ? (l - 0.5) * 2 : l * 2;
          for (c = 0; c < 3; c++) px[k + c] = lim(A[c] + (B[c] - A[c]) * u + (gr - 0.5) * 7 + sp, 0, 255);
          px[k + 3] = 255 * cov; if (cov < 1 && y > bot[i] - 1) px[k + 3] = Math.max(px[k + 3], 60);
        } else if (y >= bot[i] && bot[i] > top[i] + 0.5 && y > Y0 && i / d > o.over && i / d < wT - o.over) { px[k] = sh[0]; px[k + 1] = sh[1]; px[k + 2] = sh[2]; px[k + 3] = 255 * (n ? 0.50 : 0.27) * Math.exp(-(y - bot[i]) / 3.4); }
      }
    }
    g.putImageData(im, 0, 0);
  }
  function pageForm() { for (var p = pageName(), h = 0, i = 0; i < p.length; i++) h = (h * 31 + p.charCodeAt(i)) % 997; return h; }   // у шапки каждой страницы — своя форма снега
  function headLine() {   // нижняя линия шапки страницы: [левый край, ширина, y]
    var q = ['body.cat .cat-head', 'header.top', '.topnav', '.affil'];
    for (var i = 0; i < q.length; i++) { var e = $(q[i]), b = e ? parseFloat(getComputedStyle(e).borderBottomWidth) || 0 : 0; if (b >= 1 && e.offsetWidth) { var r = rectDoc(e); return [r.l, r.w, r.b - b]; } }
    return null;
  }
  function treeAr() { return els.tree && els.tree.__art ? 332 / 500 : TREE_AR; }

  function hatSvg() {
    return svgEl('0 0 44 36', 'wt-el wt-hat',
      '<path d="M6 27 C8 15 15 6 27 4 C33 3 38 6 39 12 C37 10 34 10 32 12 C30 16 33 22 36 27 Z" fill="var(--wt-red)"/>' +
      '<path d="M27 4 C33 3 38 6 39 12 C37 10 34 10 32 12 C30 16 33 22 36 27 L28 27 C27 19 26 11 27 4 Z" fill="var(--wt-red-d)" opacity=".45"/>' +
      '<circle cx="38.5" cy="13" r="4.6" fill="var(--wt-fur)" stroke="var(--wt-fur-edge)" stroke-width=".9"/>' +
      '<rect x="2.5" y="24.5" width="36" height="9" rx="4.5" fill="var(--wt-fur)" stroke="var(--wt-fur-edge)" stroke-width=".9"/>' +
      '<path d="M7 29h2M13 28.6h2M19 29.4h2M25 28.6h2M31 29.2h2" stroke="var(--wt-fur-edge)" stroke-width=".8" stroke-linecap="round" opacity=".7"/>');
  }

  // гирлянда: провод с провисанием, огоньки — тёплые золотистые, редкие красные и зелёные
  function garlandSvg(w, sag, r) {
    var step = phone() ? 46 : 58, n = Math.max(2, Math.round(w / step)), dx = w / n, p = 'M0 2', bulbs = '';
    var cols = ['--wt-gold', '--wt-gold-l', '--wt-red', '--wt-gold', '--wt-green-l', '--wt-gold-l', '--wt-gold', '--wt-red', '--wt-gold-l', '--wt-gold'];
    for (var i = 0; i < n; i++) {
      var x0 = i * dx, x1 = x0 + dx; p += ' Q' + f1(x0 + dx / 2) + ' ' + f1(2 + sag * 2) + ' ' + f1(x1) + ' 2';
      for (var j = 0; j < 2; j++) {
        var t = j ? 0.7 : 0.3, x = x0 + dx * t, y = 2 + sag * 4 * t * (1 - t), c = cols[(i * 2 + j) % cols.length], dl = ((i * 2 + j) * 0.73 % 4.2).toFixed(2);
        bulbs += '<g class="wt-bulb" style="animation-delay:-' + dl + 's">' +
          '<circle class="wt-glow" cx="' + f1(x) + '" cy="' + f1(y + r + 2) + '" r="' + f1(r * 2.1) + '" fill="var(' + c + ')"/>' +
          '<rect x="' + f1(x - r * 0.45) + '" y="' + f1(y - 0.6) + '" width="' + f1(r * 0.9) + '" height="' + f1(r * 0.7) + '" rx=".6" fill="var(--wt-wire)"/>' +
          '<ellipse class="wt-shine" cx="' + f1(x) + '" cy="' + f1(y + r * 0.7 + 1.4) + '" rx="' + f1(r * 0.72) + '" ry="' + f1(r) + '" fill="var(' + c + ')"/></g>';
      }
    }
    var h = 2 + sag + r * 2.6 + 3;
    return svgEl('0 0 ' + f1(w) + ' ' + f1(h), 'wt-el wt-garland', '<path d="' + p + '" fill="none" stroke="var(--wt-wire)" stroke-width="1" opacity=".8"/>' + bulbs);
  }

  /* --- сугробы: 3 слоя (дальняя холодная тень, основной снег, светлая кромка), формы детерминированы ---
     w, h — размер полосы; caps(x) — допустимая высота в точке x; seed — постоянное зерно места. */
  function driftSvg(w, h, caps, seed, density) {
    var R = seeded(seed), bumps = [], n = Math.max(3, Math.round(w / (density || 70)));
    for (var i = 0; i < n; i++) bumps.push({ c: (i + 0.1 + R() * 0.8) / n, wd: 70 + R() * 100, hf: 0.35 + R() * 0.65, sk: -0.3 + R() * 0.6, on: R() > 0.12 });
    function prof(x, layer) {   // высота слоя в точке x
      var y = 0;
      for (var k = 0; k < bumps.length; k++) {
        var b = bumps[k]; if (!b.on) continue;
        var cx = b.c * w + (layer === 0 ? b.wd * 0.1 : 0), hw = b.wd * (layer === 0 ? 0.58 : 0.5), u = (x - cx) / hw;
        u = u < 0 ? u * (1 + b.sk) : u * (1 - b.sk);
        if (u > -1 && u < 1) { var v = Math.cos(u * Math.PI / 2); v = Math.pow(v, 0.8); y = Math.max(y, b.hf * v * (layer === 0 ? 1.08 : 1)); }
      }
      return Math.min(y * h, caps(x) * (layer === 0 ? 1 : 0.9));
    }
    function path(layer, lift) {
      var d = 'M0 ' + h, x;
      for (x = 0; x <= w; x += 3) d += ' L' + f1(x) + ' ' + f1(h - Math.max(0, prof(x, layer) - (lift || 0)));
      return d + ' L' + f1(w) + ' ' + h + ' Z';
    }
    function rim() {   // светлая кромка по верху основного слоя (только где снег есть)
      var d = '', pen = false, x;
      for (x = 0; x <= w; x += 3) { var y = prof(x, 1); if (y > 2.2) { d += (pen ? ' L' : ' M') + f1(x) + ' ' + f1(h - y + 0.9); pen = true; } else pen = false; }
      return d;
    }
    return svgEl('0 0 ' + f1(w) + ' ' + f1(h), 'wt-el wt-drift',
      '<path d="' + path(0) + '" fill="var(--wt-drift-back)"/>' +
      '<path d="' + path(1) + '" fill="var(--wt-drift)" stroke="var(--wt-drift-edge)" stroke-width=".6" stroke-opacity=".45"/>' +
      '<path d="' + rim() + '" fill="none" stroke="var(--wt-drift-rim)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>');
  }

  /* --- научные ёлочные игрушки (декоративные стилизации; вне учебных схем) --- */
  function cap(x, y, top) { return '<line x1="' + x + '" y1="' + top + '" x2="' + x + '" y2="' + (y - 2) + '" stroke="var(--wt-gold-d)" stroke-width=".6"/><rect x="' + (x - 1.8) + '" y="' + (y - 3) + '" width="3.6" height="2.6" rx=".6" fill="var(--wt-gold-d)"/>'; }
  function ball(x, y, c, r) {
    r = r || 6.5;
    return cap(x, y - r, y - r - 4) + '<circle class="wt-shine" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="var(' + c + ')" stroke="var(--wt-ball-edge)" stroke-width=".5"/>' +
      '<ellipse cx="' + f1(x - r * 0.35) + '" cy="' + f1(y - r * 0.38) + '" rx="' + f1(r * 0.32) + '" ry="' + f1(r * 0.2) + '" fill="#fff" opacity=".6" transform="rotate(-30 ' + f1(x - r * 0.35) + ' ' + f1(y - r * 0.38) + ')"/>';
  }
  function orn(x, y, sc, top, inner) { return cap(x, y - top * sc, y - top * sc - 4) + '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">' + inner + '</g>'; }
  // клетка: мембрана, ядро с ядрышком, несколько органелл
  function ornCell(x, y, sc) {
    return orn(x, y, sc, 10, '<circle r="10" fill="var(--wt-cell)" stroke="var(--wt-green-l)" stroke-width="1.5"/>' +
      '<circle cx="1.5" cy="-.5" r="4.4" fill="var(--wt-nuc)" opacity=".9"/><circle cx="2.4" cy="-1.2" r="1.4" fill="var(--wt-ink)" opacity=".6"/>' +
      '<ellipse cx="-5.2" cy="4" rx="2.3" ry="1.2" fill="var(--wt-mito)" stroke="var(--wt-mito-in)" stroke-width=".4" transform="rotate(-25 -5.2 4)"/>' +
      '<circle cx="-5" cy="-4.4" r="1.1" fill="var(--wt-gold)"/><circle cx="5.6" cy="5.4" r=".9" fill="var(--wt-gold)"/><circle cx="-1.5" cy="6.8" r=".8" fill="var(--wt-green-l)"/>');
  }
  // митохондрия: гладкая наружная мембрана, внутренняя (вторая) мембрана образует складки — кристы
  function ornMito(x, y, sc) {
    var d = 'M-10 0', i, xs = [-10, -7.5, -5, -2.5, 0, 2.5, 5, 7.5, 10];
    for (i = 1; i < xs.length; i++) { var ym = i % 2 ? -4.2 : 4.2; d += ' Q' + ((xs[i - 1] + xs[i]) / 2) + ' ' + (ym * 1.9) + ' ' + xs[i] + ' ' + (i === xs.length - 1 ? 0 : ym * 0.15); }
    return orn(x, y, sc, 7, '<g transform="rotate(-18)"><ellipse rx="13" ry="7" fill="var(--wt-mito)" stroke="var(--wt-mito-in)" stroke-width="1.2"/>' +
      '<ellipse rx="11.2" ry="5.3" fill="none" stroke="var(--wt-mito-in)" stroke-width=".7" opacity=".6"/>' +
      '<path d="' + d + '" fill="none" stroke="var(--wt-mito-in)" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"/></g>');
  }
  // метафазная хромосома: две сестринские хроматиды, соединённые в центромере
  function ornChrom(x, y, sc) {
    var arm = function (x1, y1, x2, y2) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--wt-red)" stroke-width="4.6" stroke-linecap="round"/>'; };
    return orn(x, y, sc, 11, arm(-1.3, -1.2, -5.2, -10) + arm(-1.3, 1.2, -4.6, 10.5) + arm(1.3, -1.2, 5.2, -10) + arm(1.3, 1.2, 4.6, 10.5) +
      '<path d="M-3.6 -6.4l2 -.8M-2.9 5.6l2 .8M3.6 -6.4l-2 -.8M2.9 5.6l-2 .8M-4.4 -8.6l1.6 -.6M4.4 -8.6l-1.6 -.6M-3.9 8.4l1.6 .6M3.9 8.4l-1.6 .6" stroke="var(--wt-fur)" stroke-width=".9" opacity=".8"/>' +
      '<circle r="1.5" fill="var(--wt-red-d)"/>');
  }
  // двойная спираль ДНК (правая): видимые спереди участки нитей идут «\», пары оснований между нитями
  function ornDna(x, y, sc) {
    var r = 6, H = 30, turns = 1.5, N = 48, back = '', front = '', rungs = '', i;
    function pt(t, ph) { return [r * Math.cos(t + ph), -H / 2 + H * t / (turns * 2 * Math.PI)]; }
    function seg(ph, col) {
      for (i = 0; i < N; i++) {
        var t0 = turns * 2 * Math.PI * i / N, t1 = turns * 2 * Math.PI * (i + 1) / N, a = pt(t0, ph), c = pt(t1, ph), depth = Math.sin((t0 + t1) / 2 + ph);
        var l = '<line x1="' + a[0].toFixed(2) + '" y1="' + a[1].toFixed(2) + '" x2="' + c[0].toFixed(2) + '" y2="' + c[1].toFixed(2) + '" stroke="var(' + col + ')" stroke-width="2.4" stroke-linecap="round"' + (depth > 0 ? '' : ' opacity=".45"') + '/>';
        if (depth > 0) front += l; else back += l;
      }
    }
    for (i = 1; i < 12; i++) {
      var t = turns * 2 * Math.PI * i / 12, a = pt(t, 0), c = pt(t, Math.PI);
      rungs += '<line x1="' + a[0].toFixed(2) + '" y1="' + a[1].toFixed(2) + '" x2="' + c[0].toFixed(2) + '" y2="' + c[1].toFixed(2) + '" stroke="var(' + (i % 2 ? '--wt-gold' : '--wt-green-l') + ')" stroke-width="1.1"/>';
    }
    seg(0, '--wt-dna-a'); seg(Math.PI, '--wt-dna-b');
    return orn(x, y, sc, 15, back + rungs + front);
  }
  // рибосома: большая (сверху) и малая (снизу) субъединицы, между ними — мРНК, из большой выходит растущий пептид
  function ornRibo(x, y, sc) {
    return orn(x, y, sc, 11, '<path d="M-12 1 C-13 -7 -6 -11.5 0 -11 C7 -11.5 13 -7 12 1 C7 -.4 -7 -.4 -12 1 Z" fill="var(--wt-rib-l)" stroke="var(--wt-gold-d)" stroke-width=".9"/>' +
      '<path d="M-9 5 C-9.5 10 -4 11.5 0 11 C5 11.5 9.5 10 9 5 C5 3.8 -5 3.8 -9 5 Z" fill="var(--wt-rib-s)" stroke="var(--wt-gold-d)" stroke-width=".9"/>' +
      '<path d="M-18 3.4 Q-15 1.6 -12 3.2 T-6 3.2 T0 3.2 T6 3.2 T12 3.2 T18 2.6" fill="none" stroke="var(--wt-mrna)" stroke-width="1.7" stroke-linecap="round"/>' +
      '<g fill="var(--wt-red)" stroke="var(--wt-red-d)" stroke-width=".4"><circle cx="8.6" cy="-10.4" r="1.5"/><circle cx="11" cy="-12.6" r="1.5"/><circle cx="14" cy="-13.2" r="1.5"/><circle cx="16.6" cy="-11.8" r="1.5"/></g>');
  }
  // молекулярный мотив: скелет пурина — сопряжённые шести- и пятичленное кольца (9 атомов, без подписей)
  function ornPurine(x, y, sc) {
    var hex = [[0, -6], [5.2, -3], [5.2, 3], [0, 6], [-5.2, 3], [-5.2, -3]], pent = [[5.2, -3], [10.4, -4.6], [13.4, 0], [10.4, 4.6], [5.2, 3]];
    function poly(p) { return p.map(function (q) { return q[0] + ' ' + q[1]; }).join(' '); }
    var atoms = hex.concat(pent.slice(1, 4)).map(function (q, i) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="1.35" fill="var(' + ([0, 2, 6, 8].indexOf(i) >= 0 ? '--wt-dna-b' : '--wt-gold') + ')"/>'; }).join('');
    return orn(x, y, sc, 8, '<g transform="translate(-4 1)"><polygon points="' + poly(hex) + '" fill="var(--wt-cell)" stroke="var(--wt-gold-d)" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<polygon points="' + poly(pent) + '" fill="var(--wt-cell)" stroke="var(--wt-gold-d)" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M1 -4.6 L4.1 -2.8 M4.1 2.8 L1 4.6 M10.4 -3 L12.2 -.2" stroke="var(--wt-gold-d)" stroke-width=".9"/>' + atoms + '</g>');
  }

  /* --- ёлка: 5 перекрывающихся ярусов с неровными ветвями, 3 тона хвои, снег на лапах --- */
  function treeSvg() {
    var R = seeded(20261201), body = '', snow = '', needles = '';
    var T = [[80, 12, 22, 58], [80, 32, 34, 92], [80, 58, 47, 128], [80, 88, 59, 162], [80, 120, 71, 194]];   // apexX, apexY, halfW, baseY
    function tierPath(t, grow) {
      var ax = t[0], ay = t[1] - grow, hw = t[2] + grow, by = t[3] + grow * 0.6, sides = 4, pts = [[ax, ay]], i, k;
      for (i = 1; i <= sides; i++) {   // левый край: ступеньки-лапы наружу и чуть вниз
        k = i / sides; var x = ax - hw * k, y = ay + (by - ay) * k;
        pts.push([x + hw * 0.07, y - (by - ay) * 0.08]); pts.push([x - 2.5 - R() * 3, y + 1.5 + R() * 2]);
      }
      var tips = 6 + (R() * 2 | 0), bl = ax - hw, br = ax + hw;
      for (i = 1; i < tips; i++) { var bx = bl + (br - bl) * i / tips + (R() - 0.5) * 4; pts.push([bx - 3, by - 3 - R() * 2]); pts.push([bx, by + 2 + R() * 4]); }
      pts.push([br + 2.5 + R() * 3, by + 1.5 + R() * 2]);
      for (i = sides - 1; i >= 1; i--) {   // правый край
        k = i / sides; var xr = ax + hw * k, yr = ay + (by - ay) * k;
        pts.push([xr + 2.5 + R() * 3, yr + 1.5 + R() * 2]); pts.push([xr - hw * 0.07, yr - (by - ay) * 0.08]);
      }
      var d = 'M' + f1(pts[0][0]) + ' ' + f1(pts[0][1]);
      for (i = 1; i < pts.length; i++) { var p0 = pts[i - 1], p1 = pts[i]; d += ' Q' + f1(p0[0]) + ' ' + f1(p0[1]) + ' ' + f1((p0[0] + p1[0]) / 2) + ' ' + f1((p0[1] + p1[1]) / 2); }
      return { d: d + ' Z', pts: pts };
    }
    T.forEach(function (t, n) {
      var back = tierPath(t, 2.2), main = tierPath(t, 0);
      body += '<path d="' + back.d + '" fill="var(--wt-green-d)"/>' + '<path d="' + main.d + '" fill="var(--wt-green)"/>';
      // тень правой половины яруса
      body += '<path d="M' + t[0] + ' ' + (t[1] + 3) + ' L' + f1(t[0] + t[2] * 0.98) + ' ' + f1(t[3] - 1) + ' Q' + f1(t[0] + t[2] * 0.5) + ' ' + f1(t[3] + 3) + ' ' + f1(t[0] + t[2] * 0.12) + ' ' + f1(t[3] - 1) + ' Z" fill="var(--wt-green-d)" opacity=".42"/>';
      // светлые иглы на левой стороне
      for (var i = 0; i < 4 + n; i++) {
        var k = 0.25 + R() * 0.7, yy = t[1] + (t[3] - t[1]) * k, xx = t[0] - t[2] * k * (0.35 + R() * 0.5);
        needles += '<path d="M' + f1(xx) + ' ' + f1(yy) + ' l' + f1(-3 - R() * 3) + ' ' + f1(2 + R() * 2) + '" stroke="var(--wt-green-l)" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>';
      }
      // снег на лапах: неровные шапочки на части нижних кончиков и на левом плече
      main.pts.forEach(function (p, j) {
        if (j % 2 === 0 && p[1] > t[3] - 2 && R() < 0.55) snow += '<path d="M' + f1(p[0] - 5) + ' ' + f1(p[1] - 3.2) + ' q' + f1(2 + R() * 2) + ' -' + f1(2.6 + R() * 1.6) + ' 5 -.6 q' + f1(2 + R() * 2) + ' -' + f1(1.8 + R()) + ' ' + f1(4 + R() * 2) + ' .9 q-4 1.6 -9 -.3 Z" fill="var(--wt-drift)" stroke="var(--wt-drift-edge)" stroke-width=".4" stroke-opacity=".5"/>';
      });
      for (var q = 0; q < 2; q++) { var kk = 0.45 + q * 0.3 + R() * 0.08, sx = t[0] - t[2] * kk * 0.86, sy = t[1] + (t[3] - t[1]) * kk; snow += '<path d="M' + f1(sx - 3.5) + ' ' + f1(sy) + ' q1.6 -2.6 3.8 -1.4 q2.2 -1.2 3.6 .9 q-3.4 1.4 -7.4 .5 Z" fill="var(--wt-drift)" stroke="var(--wt-drift-edge)" stroke-width=".4" stroke-opacity=".5"/>'; }
    });
    var sci = course === 'bio' ? [ornChrom(80, 54, 1.08), ornCell(55, 112, 1.22), ornMito(108, 146, 1.2)] : [ornPurine(82, 54, 1.12), ornDna(55, 116, 1.15), ornRibo(108, 150, 1.2)];
    var TIN = [[67, 44, 80, 52, 95, 40], [49, 90, 80, 104, 113, 84], [37, 126, 82, 144, 125, 120], [31, 164, 84, 182, 133, 158]], lights = '', tinsel = '', k = 0;
    TIN.forEach(function (q, row) {
      tinsel += 'M' + q[0] + ' ' + q[1] + ' Q' + q[2] + ' ' + q[3] + ' ' + q[4] + ' ' + q[5] + ' ';
      [0.1, 0.27, 0.44, 0.61, 0.78, 0.95].forEach(function (t, j) {
        if (row === 0 && (j === 0 || j === 5)) return;
        var u = 1 - t, px = u * u * q[0] + 2 * u * t * q[2] + t * t * q[4], py = u * u * q[1] + 2 * u * t * q[3] + t * t * q[5];
        var c = ['--wt-gold-l', '--wt-gold', '--wt-red', '--wt-gold-l', '--wt-green-l', '--wt-gold'][k % 6];
        lights += '<g class="wt-bulb" style="animation-delay:-' + (k * 0.61 % 4.2).toFixed(2) + 's"><circle class="wt-glow" cx="' + f1(px) + '" cy="' + f1(py) + '" r="4.4" fill="var(' + c + ')"/><circle class="wt-shine" cx="' + f1(px) + '" cy="' + f1(py) + '" r="1.9" fill="var(' + c + ')" stroke="var(--wt-ball-edge)" stroke-width=".35"/></g>';
        k++;
      });
    });
    var star = '<g class="wt-bulb" style="animation-duration:5.6s"><circle class="wt-glow" cx="80" cy="11" r="15" fill="var(--wt-gold)"/></g>' +
      '<path class="wt-shine" d="M80 -1 L83.1 7.6 L92.2 7.9 L85 13.5 L87.6 22.2 L80 17.1 L72.4 22.2 L75 13.5 L67.8 7.9 L76.9 7.6 Z" fill="var(--wt-gold)" stroke="var(--wt-gold-d)" stroke-width=".9" stroke-linejoin="round"/>' +
      '<path d="M80 2.5 L81.6 8.6 L80 15.4 L78.4 8.6 Z" fill="var(--wt-gold-l)" opacity=".8"/>';
    var balls = ball(96, 72, '--wt-red', 5) + ball(64, 76, '--wt-gold', 4.6) + ball(98, 108, '--wt-gold', 5.4) + ball(120, 118, '--wt-red', 5.6) +
      ball(78, 128, '--wt-red', 5.4) + ball(36, 150, '--wt-gold', 5.6) + ball(76, 160, '--wt-gold-l', 5.2) + ball(132, 160, '--wt-gold', 5.6) +
      ball(56, 182, '--wt-red', 6) + ball(100, 186, '--wt-red', 5.8) + ball(28, 186, '--wt-gold', 5.2) + ball(134, 190, '--wt-gold-l', 5);
    return svgEl('-4 -6 168 222', 'wt-el wt-tree',
      '<ellipse cx="80" cy="208" rx="70" ry="6.5" fill="var(--wt-drift-back)"/><ellipse cx="78" cy="207" rx="58" ry="4.6" fill="var(--wt-drift)"/>' +
      '<rect x="72" y="188" width="16" height="19" rx="2" fill="var(--wt-trunk)"/><rect x="80" y="188" width="8" height="19" rx="1.5" fill="#000" opacity=".15"/>' +
      body + needles + snow + '<path d="' + tinsel + '" fill="none" stroke="var(--wt-gold-l)" stroke-width="1" stroke-dasharray="1.6 2.4" opacity=".9"/>' +
      lights + balls + sci.join('') + star);
  }
  var TREE_AR = 168 / 222;   // ширина / высота рисунка ёлки

  // Дед Мороз в санях, запряжённых конём с расписной дугой и колокольчиком; едет справа налево; снежный след
  function sleighSvg() {
    var trail = '', R = seeded(7);
    for (var i = 0; i < 14; i++) { var x = 162 + i * 4.2 + R() * 3, y = 54 + R() * 9, r = Math.max(0.6, 3 - i * 0.18 + R() * 0.8); trail += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + f1(r) + '" opacity="' + f1(Math.max(0.12, 0.95 - i * 0.065)) + '"/>'; }
    return svgEl('0 0 222 72', 'wt-el wt-sleigh',
      '<g class="wt-sleigh-in">' +
      // след
      '<g fill="var(--wt-snow-2)" stroke="var(--wt-snow-1)" stroke-width=".45">' + trail + '</g>' +
      '<path d="M158 63 Q188 66 218 61" fill="none" stroke="var(--wt-snow-1)" stroke-width="1" stroke-dasharray="2.5 3" opacity=".6"/>' +
      // оглобли и вожжи
      '<path d="M44 35 L94 47" stroke="var(--wt-trunk)" stroke-width="1.8"/><path d="M9 20 Q60 22 103 31" fill="none" stroke="var(--wt-ink)" stroke-width=".8" opacity=".85"/>' +
      // конь (вскачь, смотрит влево)
      '<g fill="var(--wt-horse)" stroke="var(--wt-horse-edge)" stroke-width="1" stroke-linejoin="round">' +
      '<path d="M65 28 C72 26 77 32 75 41 C73 36 70 33 65 31 Z"/>' +
      '<path d="M33 38 L28 50 L26 51 L27 53 L31 52 L37 39 Z"/><path d="M60 38 L62 52 L60 54 L63 55 L65 53 L64.5 37 Z"/>' +
      '<path d="M29 36 L20 44 L15 43 L14 45.5 L21 47.5 L33 39 Z"/><path d="M55 39 L64 47 L69 46 L70 48.5 L63 50.5 L51 40 Z"/>' +
      '<path d="M6 20 C5 16 8 13 12 12 L20 7 L23 2.5 L25 8 C30 12 33 20 36 25 C44 24 54 23 60 25 C66 26 68 31 66 36 C63 40 58 41 54 40 L46 40 C40 41 34 40 31 37 C28 34 26 30 24 26 C21 23 17 21 14 22 C11 23 8 23 6 20 Z"/>' +
      '</g>' +
      '<path d="M22.5 7 C27 10 31 16 34.5 23.5 L31.5 24.5 C29.5 18 26.5 13 21.5 9.5 Z" fill="var(--wt-horse-edge)" opacity=".65"/>' +
      '<path d="M40 30 C46 28 54 28 58 31" fill="none" stroke="var(--wt-horse-edge)" stroke-width=".8" opacity=".5"/>' +
      '<circle cx="13.2" cy="15.6" r="1.05" fill="var(--wt-ink)"/>' +
      // дуга с колокольчиком
      '<path d="M24 34 Q34 -6 45 32" fill="none" stroke="var(--wt-red)" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M27 22 Q34 4 42 22" fill="none" stroke="var(--wt-gold)" stroke-width="1.1" stroke-dasharray="2 2"/>' +
      '<path d="M32.4 13.4 h3.4 l1.2 4.4 h-5.8 Z" fill="var(--wt-gold)" stroke="var(--wt-gold-d)" stroke-width=".6"/><circle cx="34.1" cy="18.4" r=".9" fill="var(--wt-gold-d)"/>' +
      // сани: полозья с завитком, кузов с росписью и высокой спинкой
      '<path d="M86 57 L158 57 Q167 57 166 49" fill="none" stroke="var(--wt-gold-d)" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M86 57 Q77 57 78 50 Q79 45 84 47 Q86 49 84 51" fill="none" stroke="var(--wt-gold-d)" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M100 52 V57 M124 52 V57 M148 52 V57" stroke="var(--wt-gold-d)" stroke-width="1.7"/>' +
      '<path d="M92 52 Q85 40 96 35 Q101 36 104 40 L146 40 L150 21 Q152 15 159 17 Q157 30 157 44 Q156 52 146 52 Z" fill="var(--wt-red)" stroke="var(--wt-red-d)" stroke-width="1.1"/>' +
      '<path d="M146 40 L150 21 Q152 15 159 17 Q157 30 157 44 Q156 52 146 52 Z" fill="var(--wt-red-d)" opacity=".35"/>' +
      '<path d="M104 46.5 q6 -5 12 0 t12 0 t12 0" fill="none" stroke="var(--wt-gold)" stroke-width="1.3"/><circle cx="98" cy="44" r="1.6" fill="var(--wt-gold)"/>' +
      '<path d="M151.5 24 q3.2 4 1.2 9.5 M153 36 q-2 3 0 6" fill="none" stroke="var(--wt-gold)" stroke-width="1.1"/>' +
      // мешок с подарками: объёмный, с завязкой и заплаткой
      '<path d="M132 41 Q127 27 136 21 Q140 18 144 21 Q152 26 148 41 Z" fill="var(--wt-bag)" stroke="var(--wt-bag-d)" stroke-width=".9"/>' +
      '<path d="M141 21 Q145 25 147 34" fill="none" stroke="var(--wt-bag-d)" stroke-width=".8" opacity=".6"/>' +
      '<path d="M135.5 23.5 q5 2 9 -.5" fill="none" stroke="var(--wt-red)" stroke-width="1.6" stroke-linecap="round"/><circle cx="140" cy="16.6" r="2.2" fill="var(--wt-red)"/><rect x="134" y="31" width="5" height="4.5" rx=".8" fill="var(--wt-green)" opacity=".85"/>' +
      // Дед Мороз: длинная красная шуба с белой опушкой и поясом, большая борода, шапка с меховым околышем
      '<path d="M109.5 41.5 L113 21.5 Q120 16 127 21.5 L131.5 41.5 Z" fill="var(--wt-red)" stroke="var(--wt-red-d)" stroke-width=".9"/>' +
      '<path d="M120.5 23 L127 21.5 L131.5 41.5 L121.5 41.5 Z" fill="var(--wt-red-d)" opacity=".3"/>' +
      '<path d="M119.6 20 L120.8 41.5" stroke="var(--wt-fur)" stroke-width="3.2"/><path d="M109.5 40.4 H131.5" stroke="var(--wt-fur)" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M112.6 32 H128.6" stroke="var(--wt-gold)" stroke-width="1.6"/>' +
      '<path d="M114.6 24.6 Q107.6 28.6 104.6 30.8" fill="none" stroke="var(--wt-red)" stroke-width="4.2" stroke-linecap="round"/><circle cx="103.8" cy="31.2" r="2.1" fill="var(--wt-fur)" stroke="var(--wt-fur-edge)" stroke-width=".4"/>' +
      '<circle cx="120" cy="13.6" r="4.9" fill="var(--wt-skin)"/>' +
      '<path d="M114.6 13.6 Q114.4 21 116.2 25 Q118 29.6 120.6 30.6 Q123.6 29 125 24.6 Q126.2 20.6 125.6 13.6 Q123.4 17.6 120.2 17 Q116.8 17.6 114.6 13.6 Z" fill="var(--wt-fur)" stroke="var(--wt-fur-edge)" stroke-width=".6"/>' +
      '<path d="M117 19.5 q1.2 2 0 4 M120.4 21 q1.2 2.2 0 4.6 M123.4 19.5 q1 2 0 4" fill="none" stroke="var(--wt-fur-edge)" stroke-width=".5" opacity=".8"/>' +
      '<path d="M116.4 15.6 q3.6 -2 7.4 0" fill="none" stroke="var(--wt-fur)" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M114.8 9.8 Q114.4 2.4 120 2.2 Q125.8 2.4 125.4 9.8 Z" fill="var(--wt-red)" stroke="var(--wt-red-d)" stroke-width=".5"/>' +
      '<rect x="113.6" y="8.2" width="12.8" height="4" rx="2" fill="var(--wt-fur)" stroke="var(--wt-fur-edge)" stroke-width=".55"/>' +
      '<circle cx="118" cy="13.4" r=".6" fill="var(--wt-ink)"/><circle cx="117.2" cy="15.6" r=".9" fill="var(--wt-red)" opacity=".35"/>' +
      '</g>');
  }
  var SLEIGH_AR = 222 / 72;

  /* =====================================================================
     Снегопад: один canvas, спрайты рисуются заранее, движение — только перерисовка
     ===================================================================== */
  var cv = null, ctx = null, raf = 0, flakes = [], sprites = {}, lastTs = 0, dpr = 1, VW = 0, VH = 0, spawnCount = 0, nextRare = 30, slowAcc = 0, slowN = 0, budget = 0;
  var STATS = { all: 0, rare: 0, big: 0, frames: 0 };
  var SP = 64;                                                     // размер спрайта, px
  var BOX = { dot: 64 / 26, star: 64 / 48, dend: 64 / 50, big: 64 / 54, bigG: 64 / 54, mol: 64 / 58 };   // видимый диаметр → размер спрайта
  var zone = { cl: 0, cr: 0, hb: 0, strips: null, fade: 1, maxS: 0 };
  function darken(hex, k) {   // #RRGGBB → темнее на долю k (для контрастного контура)
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim()); if (!m) return hex;
    var n = parseInt(m[1], 16), r = Math.round((n >> 16 & 255) * (1 - k)), g = Math.round((n >> 8 & 255) * (1 - k)), b = Math.round((n & 255) * (1 - k));
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  var spritesStrong = {};   // контрастный набор для временного режима снега на светлой теме (снег поверх текста и белых карточек)
  function makeSprites() {
    var dark = isDark(), c1 = cssVar('--wt-snow-1', '#8FB6D0'), c2 = cssVar('--wt-snow-2', '#DDECF5'), c3 = cssVar('--wt-snow-3', '#FFFFFF'), cg = cssVar('--wt-gold', '#C99B45');
    sprites = buildSprites(dark, c1, c2, c3, cg, false);
    if (WINTER_FEATURES.scene3d) makeSprites3();
    spritesStrong = dark ? sprites : buildSprites(dark, darken(c1, 0.2), c2, c3, cg, true);
  }
  function buildSprites(dark, c1, c2, c3, cg, strong) {
    var out = {}, ea = strong ? 1 : 0.75, ew = strong ? 3.4 : 2.6;
    function mk(draw, glow) {
      var c = D.createElement('canvas'); c.width = c.height = SP; var g = c.getContext('2d'); if (!g) return c;
      g.translate(SP / 2, SP / 2); g.lineCap = 'round'; g.lineJoin = 'round';
      if (dark && glow) { g.shadowColor = c3; g.shadowBlur = glow; }
      draw(g); return c;
    }
    function arms(g, len, br) {
      g.beginPath();
      for (var k = 0; k < 6; k++) {
        var a = k * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a);
        function L(x0, y0, x1, y1) { g.moveTo(x0 * ca - y0 * sa, x0 * sa + y0 * ca); g.lineTo(x1 * ca - y1 * sa, x1 * sa + y1 * ca); }
        L(0, 0, 0, -len);
        if (br) { L(0, -len * 0.55, -len * 0.27, -len * 0.78); L(0, -len * 0.55, len * 0.27, -len * 0.78); L(0, -len * 0.3, -len * 0.19, -len * 0.44); L(0, -len * 0.3, len * 0.19, -len * 0.44); if (br > 1) { L(0, -len * 0.78, -len * 0.14, -len * 0.92); L(0, -len * 0.78, len * 0.14, -len * 0.92); } }
      }
    }
    // светлая тема: мягкий голубовато-серый контур и светлая сердцевина; тёмная — бело-голубые линии
    function crystal(g, len, br, w) {
      arms(g, len, br);
      if (dark) { g.strokeStyle = c1; g.lineWidth = w; g.stroke(); }
      else { g.strokeStyle = c1; g.globalAlpha = ea; g.lineWidth = w + ew; g.stroke(); g.globalAlpha = 1; g.strokeStyle = c3; g.lineWidth = w; g.stroke(); }
    }
    out.dot = mk(function (g) {
      g.beginPath(); g.arc(0, 0, 11, 0, 7);
      if (dark) { g.fillStyle = c1; g.fill(); }
      else if (strong) { g.fillStyle = c1; g.fill(); g.beginPath(); g.arc(-3, -3, 5, 0, 7); g.fillStyle = c3; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; }   // снежная крупинка, а не кольцо
      else { g.fillStyle = c3; g.fill(); g.lineWidth = 3.4; g.strokeStyle = c1; g.globalAlpha = 0.8; g.stroke(); g.globalAlpha = 1; g.beginPath(); g.arc(-3, -3, 4.5, 0, 7); g.fillStyle = c2; g.fill(); }
    }, 5);
    out.star = mk(function (g) { crystal(g, 23, 0, dark ? 4.2 : 3.6); g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fillStyle = dark ? c1 : c3; g.fill(); }, 0);
    out.dend = mk(function (g) { crystal(g, 24, 1, dark ? 3.4 : 3); }, 0);
    out.big = mk(function (g) { crystal(g, 26, 2, dark ? 3 : 2.6); g.beginPath(); for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3 + Math.PI / 6; g.lineTo(5 * Math.cos(a), 5 * Math.sin(a)); } g.closePath(); g.fillStyle = dark ? c1 : c3; g.fill(); }, 0);
    out.bigG = dark ? mk(function (g) { crystal(g, 26, 2, 3); }, 7) : out.big;   // свечение — только у части крупных и только ночью
    // особая снежинка: шестиугольное кольцо и шесть лучей с «атомами» на концах — стилизация, не конкретная молекула
    out.mol = mk(function (g) {
      var Rr = 8.5, k, pts = [];
      for (k = 0; k < 6; k++) { var a = k * Math.PI / 3 - Math.PI / 2; pts.push([Rr * Math.cos(a), Rr * Math.sin(a)]); }
      g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath();
      for (k = 0; k < 6; k++) { var b = k * Math.PI / 3 - Math.PI / 2; g.moveTo(pts[k][0], pts[k][1]); g.lineTo(24 * Math.cos(b), 24 * Math.sin(b)); }
      if (dark) { g.strokeStyle = c1; g.lineWidth = 3.4; g.stroke(); } else { g.strokeStyle = c1; g.lineWidth = 6; g.stroke(); g.strokeStyle = c3; g.lineWidth = 3; g.stroke(); }
      g.beginPath(); g.arc(0, 0, 4.2, 0, 7); g.lineWidth = 2; g.strokeStyle = dark ? c1 : c1; g.stroke();
      for (k = 0; k < 6; k++) { var bb = k * Math.PI / 3 - Math.PI / 2; g.beginPath(); g.arc(24 * Math.cos(bb), 24 * Math.sin(bb), 3.6, 0, 7); g.fillStyle = k % 2 ? (dark ? c1 : c3) : cg; g.fill(); if (!dark) { g.lineWidth = 1.4; g.strokeStyle = c1; g.stroke(); } }
    }, 4);
    return out;
  }
  /* --- снегопад объёмного оформления: дальняя мягкая крупа, гранёные кристаллы и редкие расфокусированные хлопья у самого «стекла»;
     спрайты sprites/spritesStrong прежние — ими рисует «Снежный шар», из них же «молекулярная» снежинка --- */
  var S3 = null;
  function makeSprites3() {
    var n = isDark();
    function mk(sz, f) { var c = D.createElement('canvas'); c.width = c.height = sz; var g = c.getContext('2d'); if (g) { g.translate(sz / 2, sz / 2); f(g, sz / 2); } return c; }
    function soft(a0, a1) {
      return mk(96, function (g, r) {
        var q;
        if (!n) { q = g.createRadialGradient(0, 0, r * 0.25, 0, 0, r); q.addColorStop(0, 'rgba(96,136,176,.55)'); q.addColorStop(0.55, 'rgba(96,136,176,.30)'); q.addColorStop(1, 'rgba(96,136,176,0)'); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }
        q = g.createRadialGradient(-r * 0.08, -r * 0.1, 0, 0, 0, r * 0.72); q.addColorStop(0, 'rgba(255,255,255,' + a0 + ')'); q.addColorStop(0.45, 'rgba(255,255,255,' + a1 + ')'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r);
      });
    }
    function mips(c) {   // уменьшение в несколько раз за один шаг даёт зерно (Safari) — берётся ближайшая заранее уменьшенная копия
      var a = [c], q; while (a[0].width > 16) { q = D.createElement('canvas'); q.width = q.height = a[0].width / 2; var g = q.getContext('2d'); if (!g) break; g.imageSmoothingEnabled = true; g.drawImage(a[0], 0, 0, q.width, q.width); a.unshift(q); }
      return a;
    }
    function crystal(seed) {
      return mk(128, function (g, r) {
        var sd = seed, L = r * 0.86, br = [], i, h;
        function R() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
        for (i = 0; i < 6; i++) br.push([0.18 + i * 0.135 + R() * 0.05, (0.40 - Math.abs(i - 1.6) * 0.075) * (0.55 + 0.7 * R())]);
        h = L * (0.14 + 0.08 * R());
        function path() {
          var k, a; g.beginPath();
          for (k = 0; k < 6; k++) {
            g.save(); g.rotate(k * Math.PI / 3); g.moveTo(0, 0); g.lineTo(0, -L);
            br.forEach(function (b) { [-1, 1].forEach(function (q) { var y = -L * b[0], l = b[1], ex = q * L * l * 0.866, ey = y - L * l * 0.5; g.moveTo(0, y); g.lineTo(ex, ey); if (l > 0.24) { g.moveTo(ex * 0.55, y + (ey - y) * 0.55); g.lineTo(ex * 0.55, y + (ey - y) * 0.55 - L * 0.11); } }); });
            g.restore();
          }
          for (k = 0; k <= 6; k++) { a = k * Math.PI / 3; g[k ? 'lineTo' : 'moveTo'](Math.sin(a) * h, -Math.cos(a) * h); }
        }
        g.lineCap = 'round'; g.lineJoin = 'round';
        if (!n) { path(); g.strokeStyle = 'rgba(88,130,172,.55)'; g.lineWidth = 8; g.stroke(); } else { g.shadowColor = 'rgba(170,210,255,.9)'; g.shadowBlur = 9; }
        path(); var q2 = g.createLinearGradient(-r, -r, r, r); q2.addColorStop(0, '#fff'); q2.addColorStop(1, n ? '#cfe4fb' : '#eaf3fb'); g.strokeStyle = q2; g.lineWidth = 3.6; g.stroke();
      });
    }
    S3 = { far: soft(0.95, 0.6), near: soft(0.55, 0.38), cr: [7, 101, 5003, 777, 90210].map(function (q) { return mips(crystal(q)); }) };
  }
  function newFlake3(f, top, rare) {
    var r = Math.random(), z, ph = phone();
    if (rare) { f.k = 'mol'; f.s = rnd(12.5, 14); z = 0.8; f.al = 1; }
    else if (r < 0.60) { f.k = 'far'; f.s = rnd(2.2, 5.2); z = rnd(0.25, 0.5); f.al = rnd(0.55, 0.95); }
    else if (r < 0.945) { f.k = 'cr'; f.c = Math.random() * 5 | 0; f.s = rnd(8, 17) * (ph ? 0.85 : 1); z = rnd(0.6, 0.95); f.al = rnd(0.75, 1); }
    else { f.k = 'near'; f.s = rnd(22, 46) * (ph ? 0.7 : 1); z = rnd(1.4, 2.0); f.al = rnd(0.22, 0.42); STATS.big++; }
    f.z = z; f.big = f.k === 'near'; f.vy = (26 + 30 * z) * rnd(0.85, 1.15); f.a = rnd(6, 20) * z; f.w = rnd(0.5, 1.3); f.vr = f.k === 'cr' || rare ? rnd(-0.5, 0.5) : 0; f.t = rnd(0.5, 1.4);
    f.ph = rnd(0, 6.28); f.rot = rnd(0, 6.28); f.x = rnd(-40, VW + 40); f.y = top ? -f.s - rnd(0, 60) : rnd(-20, VH);
    return f;
  }
  var snowT = 0;
  function frame3(dt) {
    snowT += dt;
    var t = snowT * 0.6, wd = (0.55 * Math.sin(t * 0.31) + 0.30 * Math.sin(t * 0.83 + 1.3) + 0.15 * Math.sin(t * 1.9 + 0.4)) * 22 - 9, y0 = W.pageYOffset, hb = zone.hb - y0, cards = zone.cards;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt; f.ph += f.w * dt; f.rot += f.vr * dt; f.x += wd * f.z * dt;
      if (f.y > VH + f.s) { newFlake(f, true); continue; }
      if (f.x < -50) f.x += VW + 90; else if (f.x > VW + 50) f.x -= VW + 90;
      var x = f.x + Math.sin(f.ph) * f.a, al = f.al;
      if (cards) {   // главная со сценой: над карточкой снежинка плавно гаснет
        for (var j = 0; j < cards.length; j++) { var c = cards[j], d = f.y + y0 - c[1]; if (x > c[0] - 4 && x < c[2] + 4 && d > 0 && f.y + y0 < c[3]) { d = Math.min(1, d / 34); al *= 1 - (1 - zone.fade) * d * d * (3 - 2 * d); break; } }
      } else if (x > zone.cl && x < zone.cr && f.y > hb) al *= zone.fade;
      if (al < 0.03) continue;
      ctx.globalAlpha = al;
      if (f.k === 'cr') { var co = Math.cos(f.rot), si = Math.sin(f.rot), fy = 0.45 + 0.55 * Math.abs(Math.cos(snowT * f.t + f.ph)); ctx.setTransform(co * dpr, si * dpr, -si * dpr * fy, co * dpr * fy, x * dpr, f.y * dpr); for (var mp = S3.cr[f.c], mi = 0; mi < mp.length - 1 && mp[mi].width < f.s * dpr * 0.95;) mi++; ctx.drawImage(mp[mi], -f.s / 2, -f.s / 2, f.s, f.s); }
      else {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (f.k === 'mol') { var m = f.s * BOX.mol; ctx.translate(x, f.y); ctx.rotate(f.rot); ctx.drawImage(sprites.mol, -m / 2, -m / 2, m, m); }
        else ctx.drawImage(f.k === 'near' ? S3.near : S3.far, x - f.s / 2, f.y - f.s / 2, f.s, f.s);
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
  }
  // для «Снежного шара»: те же снежинки в прежних обозначениях
  function flakeOld(f) { return f.k === 'far' ? ['dot', Math.max(2.6, f.s)] : f.k === 'cr' ? ['dend', Math.min(12, f.s)] : f.k === 'near' ? ['big', phone() ? 12 : 15] : [f.k, f.s]; }
  function counts() { var c = CONFIG.flakes[CONFIG.snowLevel || LV] || CONFIG.flakes.light, n = phone() ? c[1] : c[0], a3 = CONFIG.flakes3d; if (WINTER_FEATURES.scene3d) n = Math.max(a3[1], Math.min(a3[2], VW * VH / a3[0])); var low = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || (navigator.deviceMemory && navigator.deviceMemory <= 2); return Math.round(n * (low ? 0.6 : 1)); }
  function newFlake(f, top) {
    f = f || {};
    var z = Math.pow(Math.random(), 0.8);       // глубина: дальние мельче и медленнее
    spawnCount++;
    var rare = spawnCount >= nextRare && !flakes.some(function (o) { return o.k === 'mol'; });
    var big = !WINTER_FEATURES.scene3d && !rare && (CONFIG.snowLevel || LV) === 'full' && Math.random() < CONFIG.bigShare;
    STATS.all++; if (rare) STATS.rare++; if (big) STATS.big++;
    if (rare) { spawnCount = 0; nextRare = Math.round(rnd(CONFIG.rareEvery[0], CONFIG.rareEvery[1])); }
    if (WINTER_FEATURES.scene3d) return newFlake3(f, top, rare);
    if (big) {   // крупная переднеплановая: 13–18 px (телефон 10–14), быстрее, плавно вращается
      f.k = Math.random() < 0.4 ? 'bigG' : 'big'; f.s = phone() ? rnd(10, 14) : rnd(13, 18); f.vy = rnd(46, 62); f.a = rnd(10, 22); f.w = rnd(0.35, 0.7); f.vr = rnd(-0.35, 0.35); f.al = 0.9;
    } else {
      f.k = rare ? 'mol' : (z < 0.35 ? 'dot' : (Math.random() < 0.5 ? 'star' : 'dend'));
      f.s = rare ? rnd(12.5, 14) : (f.k === 'dot' ? 3 + z * 4.5 : 6 + z * 6);
      f.vy = 14 + z * 30 + (rare ? 4 : 0);
      f.a = rnd(5, 16) * (0.5 + z * 0.5); f.w = rnd(0.5, 1.1); f.vr = f.k === 'dot' ? 0 : rnd(-0.4, 0.4);
      f.al = rare ? 1 : 0.62 + z * 0.38;
    }
    f.ph = rnd(0, 6.28); f.rot = rnd(0, 6.28); f.big = big;
    if (zone.strips) fitToStrip(f); else f.x = rnd(0, VW);
    f.y = top ? -f.s - rnd(0, 40) : rnd(-20, VH);
    return f;
  }
  // внутренние страницы: снежинка целиком (радиус + амплитуда) помещается в свободное поле, иначе уменьшается
  function fitToStrip(f) {
    var ss2 = zone.strips; if (!ss2.length) { f.x = -100; f.s = 0; return; }
    var s = ss2[Math.random() < 0.5 ? 0 : ss2.length - 1], w = s[1] - s[0];
    f.s = Math.min(f.s, zone.maxS, w - 2); f.a = Math.max(0, Math.min(f.a, (w - f.s) / 2 - 1));
    var lo = s[0] + f.s / 2 + f.a, hi = s[1] - f.s / 2 - f.a; f.x = lo <= hi ? rnd(lo, hi) : (s[0] + s[1]) / 2;
  }
  function sizeCanvas() {
    if (!cv || !ctx) return;
    dpr = Math.min(2, W.devicePixelRatio || 1); VW = D.documentElement.clientWidth || 0; VH = W.innerHeight || 0;
    if (!VW || !VH) return;
    cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr); cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function fitFlakes() {
    var n = budget || counts();
    while (flakes.length < n) flakes.push(newFlake(null, false));
    if (flakes.length > n) flakes.length = n;
    flakes.forEach(function (f) {
      if (zone.strips) { var ok = zone.strips.some(function (s) { return f.x - f.s / 2 - f.a >= s[0] && f.x + f.s / 2 + f.a <= s[1]; }); if (!ok || f.s > zone.maxS) fitToStrip(f); }
      else if (f.x > VW) f.x = rnd(0, VW);
    });
  }
  function frame(ts) {
    raf = W.requestAnimationFrame(frame);
    if (!VW || !VH) return;
    var dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016; lastTs = ts; STATS.frames++;
    // слабое устройство: если кадры долгие, уменьшить число снежинок
    if (snowMode) slowAcc = slowN = 0;   // кадры «Снежного шара» тяжелее: по ним обычный снег не прореживаем (22.12.2026)
    else { slowAcc += dt; slowN++; }
    if (slowAcc > 3) { if (slowAcc / slowN > 0.03 && flakes.length > 6) { budget = Math.max(6, Math.round(flakes.length * 0.75)); fitFlakes(); } slowAcc = 0; slowN = 0; }
    ctx.clearRect(0, 0, VW, VH);
    if (snowMode) {   // снегом временно управляет модуль (снежный шар): тот же холст, спрайты и цикл кадров
      var keep = true;
      try { keep = snowMode.frame(dt, SNOW_API) !== false; } catch (e) { keep = false; if (W.console) console.warn('[EDU winter] режим снега:', e); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
      if (!keep) setSnowMode(null);
      return;
    }
    if (S3) { frame3(dt); return; }
    var clip = zone.strips;
    if (clip) { ctx.save(); ctx.beginPath(); clip.forEach(function (s) { ctx.rect(s[0], 0, s[1] - s[0], VH); }); ctx.clip(); }   // геометрическое отсечение по полям
    var hb = zone.hb - W.pageYOffset;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt; f.ph += f.w * dt; f.rot += f.vr * dt;
      if (f.y > VH + f.s) { newFlake(f, true); continue; }
      if (!(f.s > 0)) continue;
      var x = f.x + Math.sin(f.ph) * f.a, al = f.al;
      if (!clip && x > zone.cl && x < zone.cr && f.y > hb) al *= zone.fade;   // над карточками каталога — приглушено
      if (al < 0.03) continue;
      ctx.globalAlpha = al;
      var sp = sprites[f.k], s = f.s * BOX[f.k];
      if (f.vr) { ctx.save(); ctx.translate(x, f.y); ctx.rotate(f.rot); ctx.drawImage(sp, -s / 2, -s / 2, s, s); ctx.restore(); }
      else ctx.drawImage(sp, x - s / 2, f.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    if (clip) ctx.restore();
  }
  var snowHeld = false;   // модуль попросил приостановить снег (например, на время «замёрзшего» экрана)
  function snowStart() {
    if (RM.matches || raf || !cv || !ctx || D.hidden || paused || !mounted || snowHeld) return;
    lastTs = 0; raf = W.requestAnimationFrame(frame);
  }
  function snowStop() { if (raf) W.cancelAnimationFrame(raf); raf = 0; if (ctx) ctx.clearRect(0, 0, VW, VH); }

  /* Временный режим снегопада для модуля («Снежный шар»). Пока режим задан, частицами этого же холста управляет модуль: их число,
     движение и прозрачность, снег — по всему экрану, без полос по краям учебной колонки. Общими остаются холст, цикл кадров, спрайты,
     цвета темы, пауза (полный экран, скрытая вкладка, reduced motion). Собственные снежинки темы на это время не двигаются и не рисуются;
     снятие режима (модулем, при выключении оформления или по ошибке) возвращает исходные параметры: прежнее число снежинок, полосы,
     траектории — новым набором, который входит сверху, как при обычном начале снегопада. */
  var snowMode = null;
  function setSnowMode(m) {
    if (m && (!mounted || !ctx || RM.matches || snowHeld || paused)) return false;
    if (snowMode && snowMode !== m) { var old = snowMode; snowMode = null; if (old.drop) { try { old.drop(); } catch (e) { /* модуль сам виноват */ } } }
    snowMode = m || null;
    if (!m && mounted && ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, VW, VH);
      budget = 0; flakes = []; fitFlakes();
      flakes.forEach(function (f) { f.y = -f.s - rnd(0, VH * 0.15); });   // обычный снегопад возвращается сверху, вразнобой (несколько секунд)
    }
    return true;
  }
  function looseFlake() {   // снежинка без привязки к полям: те же формы и разброс размеров, что у снегопада главной
    var z = Math.pow(Math.random(), 0.8);
    if (Math.random() < 0.07) return { k: Math.random() < 0.4 ? 'bigG' : 'big', s: phone() ? rnd(10, 14) : rnd(13, 18), al: 0.9, vr: rnd(-0.35, 0.35), rot: rnd(0, 6.28), z: 1 };
    var k = z < 0.4 ? 'dot' : (Math.random() < 0.5 ? 'star' : 'dend');
    return { k: k, s: k === 'dot' ? 2.6 + z * 4.5 : 5.5 + z * 6.5, al: 0.6 + z * 0.4, vr: k === 'dot' ? 0 : rnd(-0.4, 0.4), rot: rnd(0, 6.28), z: z };
  }
  var SNOW_API = {
    w: function () { return VW; }, h: function () { return VH; },
    content: function () { return { l: zone.cl, r: zone.cr }; },          // учебная колонка (над ней снег прозрачнее)
    flakes: function () {   // текущие снежинки темы в экранных координатах — с них начинается режим
      return flakes.filter(function (f) { return f.s > 0; }).map(function (f) { var o = S3 ? flakeOld(f) : [f.k, f.s]; return { k: o[0], s: o[1], al: f.al, vr: f.vr, rot: f.rot, x: f.x + Math.sin(f.ph) * f.a, y: f.y, z: f.big ? 1 : 0.5 }; });
    },
    make: looseFlake,
    color: function (n, d) { return cssVar(n, d); },
    g: function () { return ctx; },
    draw: function (k, x, y, s, rot, al) {
      var sp = spritesStrong[k] || sprites[k]; if (!sp || al < 0.03) return;
      var d = s * BOX[k]; ctx.globalAlpha = al > 1 ? 1 : al;
      if (rot) { var c = Math.cos(rot) * dpr, n = Math.sin(rot) * dpr; ctx.setTransform(c, n, -n, c, x * dpr, y * dpr); ctx.drawImage(sp, -d / 2, -d / 2, d, d); }
      else { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.drawImage(sp, x - d / 2, y - d / 2, d, d); }
    },
    reset: function () { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1; }
  };

  /* =====================================================================
     Монтаж декора
     ===================================================================== */
  var root = null, els = {}, mounted = false, paused = false, ro = null, tPlace = 0, timers = [], lastW = 0, sleighAnim = null, bobAnim = null;
  function rectDoc(el) { var r = el.getBoundingClientRect(); return { l: r.left + W.pageXOffset, t: r.top + W.pageYOffset, r: r.right + W.pageXOffset, b: r.bottom + W.pageYOffset, w: r.width, h: r.height }; }
  function firstLetter(el) {
    var tw = D.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), n;
    while ((n = tw.nextNode())) { var i = n.data.search(/\S/); if (i >= 0) { var rg = D.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1); var r = rg.getBoundingClientRect(); if (r.width) return { l: r.left + W.pageXOffset, t: r.top + W.pageYOffset, w: r.width, h: r.height, fs: parseFloat(getComputedStyle(n.parentNode).fontSize) || 14 }; } }
    return null;
  }
  function textRight(el, top, bottom) {   // правый край строк текста внутри el в полосе [top, bottom)
    var mx = 0, tw = D.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false), n, rg = D.createRange();
    while ((n = tw.nextNode())) { if (!/\S/.test(n.data)) continue; rg.selectNodeContents(n); var rs = rg.getClientRects(); for (var i = 0; i < rs.length; i++) { var t = rs[i].top + W.pageYOffset; if (t < bottom && t + rs[i].height > top) mx = Math.max(mx, rs[i].right + W.pageXOffset); } }
    return mx;
  }
  function add(el) { root.appendChild(el); return el; }
  function pos(el, l, t, w, h) { el.style.left = f1(l) + 'px'; el.style.top = f1(t) + 'px'; if (w != null) el.style.width = f1(w) + 'px'; if (h != null) el.style.height = f1(h) + 'px'; }
  function hatTarget() { return $('.cat-brand') || $('header.top .brand strong') || $('.topnav .affil') || $('.affil') || $('h1'); }
  // допустимая высота сугроба над линией y0 в точке x: под элементами шапки — до их нижнего края, в свободных местах — maxH
  function capsUnder(container, lineY, left, maxH) {
    var obs = [];
    Array.prototype.forEach.call(container.querySelectorAll('a, button, h1, h2, p, span, nav, small, div'), function (e) {
      if (e.closest('.wt-root')) return; var r = e.getBoundingClientRect(); if (!r.width || !r.height) return;
      var b = r.bottom + W.pageYOffset; if (b <= lineY && b > lineY - 60) obs.push([r.left + W.pageXOffset - 6, r.right + W.pageXOffset + 6, lineY - b - 3]);
    });
    return function (x) { var c = maxH, ax = x + left; for (var i = 0; i < obs.length; i++) c = Math.min(c, obs[i][2] + Math.max(0, obs[i][0] - ax, ax - obs[i][1]) * 0.45); /* плавный спуск у краёв */ return Math.max(0, c); };
  }

  function place() {
    if (!mounted || !root) return;
    var vw = D.documentElement.clientWidth, ph = phone(), hatBox = null, hdr = $('body.cat .cat-head');
    if (!vw) return;
    // шапка у бренда
    var tg = hatTarget(), fl = tg && firstLetter(tg);
    if (fl) {
      var hw = Math.max(18, Math.min(34, fl.fs * 1.55)), hh = hw * 36 / 44;
      var capTop = fl.t + fl.h / 2 - fl.fs * 0.36, l = Math.max(2, fl.l + fl.w * 0.42 - hw * 0.42), t = Math.max(1, capTop + fl.fs * 0.22 - hh);
      if (els.hat.__art) { hw = Math.max(21, Math.min(40, fl.fs * 2.35)); hh = hw * 200 / 240; l = Math.max(2, fl.l + fl.w * 0.42 - hw * 0.40); t = Math.max(1, capTop - hh * 0.80); }
      els.hat.style.display = ''; els.hat.style.transform = 'rotate(-14deg)'; els.hat.style.transformOrigin = '30% 80%';
      pos(els.hat, l, t, hw, hh); hatBox = { l: l, t: t, r: l + hw, b: t + hh };
    } else els.hat.style.display = 'none';
    // гирлянда вдоль верхнего края (полная на главной, короче на разделе, тонкая на внутренних)
    var gx0 = 8, gx1 = vw - 8, sag = LV === 'full' ? (ph ? 5 : 7) : (LV === 'section' ? 5 : 3), br = LV === 'full' ? (ph ? 3 : 3.6) : (LV === 'section' ? 3 : 2.3);
    if (hdr) { var hr = rectDoc(hdr); gx0 = hr.l; gx1 = hr.r; }
    if (hatBox && hatBox.t < 30) gx0 = Math.max(gx0, hatBox.r + 10);
    if (LV === 'section' && !ph) gx1 = gx0 + (gx1 - gx0) * 0.62;
    var gw = Math.max(0, gx1 - gx0);
    var g3 = !three && art3(), gk = vw + '|' + ph; g3Class();
    if (els.garland && !(g3 && els.garland.__key === gk)) { els.garland.remove(); els.garland = null; }
    if (g3) { if (!els.garland) { els.garland = add(garland3(vw)); pos(els.garland, 0, 0, vw, 90); } }
    else if (gw > 60 && !three) { els.garland = add(garlandSvg(gw, sag, br)); pos(els.garland, gx0, 0, gw, els.garland.viewBox.baseVal.height); } else els.garland = null;
    // сугробы на нижней линии шапки и над подвалом (форма постоянная, высота — по свободному месту)
    ['driftH', 'driftF'].forEach(function (k) { if (els[k]) { els[k].remove(); els[k] = null; } });
    var hl = g3 && headLine();
    if (hl) { if (!els.capH) { els.capH = add(D.createElement('canvas')); els.capH.className = 'wt-el wt-cap-h'; } snowCap(els.capH, hl[1], { up: LV === 'light' ? 7 : 10, down: 5, over: hl[0] < 4 ? 0 : 4, seed: 41, form: pageForm(), x: hl[0], at: hl[2] }, isDark()); }
    else if (els.capH) { els.capH.remove(); els.capH = null; }
    if (hdr && !three && !g3) {
      var r2 = rectDoc(hdr), bw = parseFloat(getComputedStyle(hdr).borderBottomWidth) || 0, line = r2.b - bw;
      var dmax = LV === 'full' ? (ph ? 12 : 20) : (ph ? 9 : 12);
      var capsH = capsUnder(hdr, line, r2.l, dmax);
      els.driftH = add(driftSvg(r2.w, dmax, capsH, LV === 'full' ? 101 : 202, ph ? 46 : 70)); pos(els.driftH, r2.l, line - dmax, r2.w, dmax);
      var ft = $('.cat-foot');
      if (ft && LV === 'full') {
        var rf = rectDoc(ft), prev = ft.previousElementSibling || $('body.cat .cat-main'), gap = prev ? rf.t - rectDoc(prev).b : 16;
        var cm0 = $('body.cat .cat-main'); if (cm0) { var last = cm0.lastElementChild; if (last) gap = Math.min(gap, rf.t - rectDoc(last).b); }
        var fh = Math.max(0, Math.min(ph ? 12 : 16, gap - 3));
        if (fh >= 6) { els.driftF = add(driftSvg(rf.w, fh, function () { return fh; }, 303, ph ? 40 : 60)); pos(els.driftF, rf.l, rf.t - fh, rf.w, fh); }
      }
    }
    // ёлка (главные и разделы): рядом с заголовком, если там свободно; иначе — фоном за текстом шапки курса справа
    if (els.tree) {
      var cm = $('body.cat .cat-main'), ar = treeAr(), stop = cm && ($('body.cat .catalog') || $('body.cat .goal') || $('body.cat .cards')), best = null;
      var full = LV === 'full', maxH = full ? (ph ? 124 : 206) : (ph ? 96 : 150), minH = full ? (ph ? 64 : 84) : (ph ? 56 : 70);
      if (cm && stop) {
        var rm = rectDoc(cm), rc = rectDoc(stop), zb = rc.t - 8;
        Array.prototype.forEach.call(cm.children, function (ch) {
          if (ch === stop || ch.compareDocumentPosition(stop) & Node.DOCUMENT_POSITION_PRECEDING) return;
          var zt = rectDoc(ch).t - (ph ? 0 : 4), zh = zb - zt; if (zh < minH) return;
          var tr = textRight(cm, zt, zb) || rm.l, free = rm.r - tr - (ph ? 12 : 28), th = Math.min(zh, maxH, free / ar);
          if (th >= minH && (!best || th > best.h)) best = { h: th };
        });
        if (best) {   // свободно — обычная ёлка поверх, справа
          var tw = best.h * ar; if (els.tree.parentNode !== root) root.appendChild(els.tree);
          els.tree.classList.remove('wt-tree-bg'); D.documentElement.classList.remove('wt-bgt');
          pos(els.tree, rm.r - tw - (ph ? 0 : 12), zb - best.h, tw, best.h);
        } else {      // места нет — фоном за текстом (внутри .cat-main, z-index:-1), полупрозрачно
          var bh = Math.min(rc.t - rm.t - 6, full ? (ph ? 250 : 230) : (ph ? 190 : 170));
          if (bh >= 60) {
            var bw = bh * ar; D.documentElement.classList.add('wt-bgt'); els.tree.classList.add('wt-tree-bg');
            if (els.tree.parentNode !== cm) cm.insertBefore(els.tree, cm.firstChild);
            pos(els.tree, rm.w - bw - (ph ? 0 : 8), rc.t - 6 - bh - rm.t, bw, bh); els.tree.style.display = '';
          } else els.tree.style.display = 'none';
        }
      } else els.tree.style.display = 'none';
    }
    // зона снега
    var main = $('body.cat .cat-main') || $('.shell main') || $('main') || $('.wrap');
    zone.strips = null; zone.fade = LV === 'full' ? 0.32 : 0.24;
    if (main) { var rm2 = main.getBoundingClientRect(); zone.cl = rm2.left; zone.cr = rm2.right; }
    var study = $('body.cat .catalog') || $('body.cat .cards') || $('body.cat .goal');
    zone.hb = study ? rectDoc(study).t : (hdr ? rectDoc(hdr).b : 0);
    if (WINTER_FEATURES.scene3d && LV === 'section') { var gl0 = $('body.cat .goal'); if (gl0) zone.hb = Math.min(zone.hb, rectDoc(gl0).t); }   // снег приглушён и над вводным абзацем раздела
    zone.maxS = 0;
    if (LV === 'light' && !CONFIG.snowLevel) {   // (до 1.12.2026) внутренние страницы: снег только в свободных полях за учебной колонкой; теперь — по всей ширине, над колонкой приглушён (zone.fade)
      var cont = $('.shell main') || $('main') || $('.wrap'), mgL = 0, mgR = 0;
      if (cont) { var rr = cont.getBoundingClientRect(), cs = getComputedStyle(cont); mgL = rr.left + (parseFloat(cs.paddingLeft) || 0); mgR = vw - rr.right + (parseFloat(cs.paddingRight) || 0); }
      var sl = Math.min(72, mgL - 2), sr = Math.min(72, mgR - 2), strips = [];
      if (sl >= 6) strips.push([0, sl]); if (sr >= 6) strips.push([vw - sr, vw]);
      zone.strips = strips; zone.maxS = Math.max(3, Math.min(12, Math.max(sl, sr) * 0.6));
    }
    // сани: коридор в шапке без надписей
    zone.cards = three ? Array.prototype.map.call(D.querySelectorAll('body.cat .tile, body.cat .lesson, body.cat .goal'), function (e) { var c = rectDoc(e); return [c.l, c.t, c.r, c.b]; }) : null;
    if (els.sbox || els.sStatic) placeSleighZone();
    sizeCanvas(); fitFlakes();
    if (three && scene) scene.place();
    lastW = vw;
  }
  // свободный коридор для саней: на широком экране — между брендом и переключателем курсов; на телефоне — справа от бренда над кнопками
  function sleighCorridor() {
    var hdr = $('body.cat .cat-head'), br = $('.cat-brand'), nav = $('.cat-courses'); if (!hdr || !br) return null;
    var rh = rectDoc(hdr), rb = rectDoc(br), rn = nav ? rectDoc(nav) : null, line = rh.b - (parseFloat(getComputedStyle(hdr).borderBottomWidth) || 0);
    var c = rn && Math.abs(rn.t - rb.t) < 24 ? { l: rb.r + 14, r: rn.l - 14, t: rh.t + 2, b: line - 2 } : { l: rb.r + 12, r: rh.r, t: rh.t + 2, b: (rn ? rn.t : line) - 2 };
    var cw = c.r - c.l, maxW = phone() ? 120 : 190, w = Math.min(maxW, (c.b - c.t) * SLEIGH_AR, cw - (phone() ? 40 : 200));
    c.w = w; c.h = w / SLEIGH_AR;
    return w >= (phone() ? 80 : 120) ? c : null;   // нет коридора — проезд откладывается
  }
  function placeSleighZone() {
    var c = sleighCorridor();
    if (els.sbox) { if (c) { els.sbox.style.display = sleighAnim ? '' : 'none'; pos(els.sbox, c.l, c.t, c.r - c.l, c.b - c.t); } else els.sbox.style.display = 'none'; els.sbox.__c = c; }
    if (els.sStatic) { if (c) { els.sStatic.style.display = ''; var w = Math.min(c.w, phone() ? 100 : 140), h = w / SLEIGH_AR; pos(els.sStatic, c.l + (c.r - c.l - w) / 2, c.t + (c.b - c.t - h) / 2, w, h); } else els.sStatic.style.display = 'none'; }
  }
  /* --- сцена главной (winter-scene.js): оболочка включает её, передаёт ей место, тему, паузы и проезд саней ---
     Класс wt-3d (отступы под сцену) ставится сразу, до загрузки картинок, — страница не прыгает. Отказ (нет WebGL 2, картинки не
     загрузились, программная отрисовка) — прежний плоский вид на этой странице до её закрытия. */
  var scene = null, sceneBad = false, three = false;
  function sceneWanted() {
    var nc = navigator.connection;
    return WINTER_FEATURES.scene3d && LV !== 'light' && !sceneBad && typeof W.WebGL2RenderingContext !== 'undefined' && location.protocol !== 'file:' && !(nc && nc.saveData) && cssVar('--wt-scene', '') === '1';
  }
  function sceneClass() { var c = D.documentElement.classList; c.toggle('wt-3d', three); c.toggle('wt-night', three && isDark()); }
  function sceneFail(why) {
    if (sceneBad) return; sceneBad = true;
    if (W.console) console.warn('[EDU winter] объёмная сцена не запущена, показан плоский вид:', why);
    if (mounted && three) remakeFlat();
  }
  function remakeFlat() {   // без unmount: идущее событие модуля (например, салют) не прерывается
    if (scene) scene.unmount(); three = false; sceneClass(); zone.cards = null;
    if (LV === 'full') makeFull(); else els.tree = add(makeTree()); place();                       // расписание саней продолжается прежнее
  }
  function makeFull() {     // плоская главная: ёлка и коридор саней в шапке
    els.tree = add(makeTree());
    if (RM.matches) els.sStatic = add(sleighSvg());
    else { els.sbox = add(D.createElement('div')); els.sbox.className = 'wt-el wt-sleigh-box'; els.sbox.style.display = 'none'; }
  }
  function sleighStart() { if (three ? !RM.matches : (els.sbox && W.Element && Element.prototype.animate)) sleighSchedule(sleighFirstDelay()); }
  function schedPlace() { clearTimeout(tPlace); tPlace = setTimeout(place, 120); }

  /* --- проезд саней --- */
  function sleighRun() {
    if (!mounted || RM.matches || D.hidden || paused || sleighAnim || bus.current) return false;
    if (three) { if (!scene || !scene.ride()) return false; ss(CONFIG.sleighKey, String(Date.now())); return true; }
    if (!els.sbox) return false;
    placeSleighZone(); var c = els.sbox.__c; if (!c) return false;
    var hdr = $('body.cat .cat-head'), rh = hdr.getBoundingClientRect(); if (rh.bottom < 0 || rh.top > W.innerHeight) return false;   // шапка не видна — не сейчас
    var s = sleighSvg(); if (!s.animate) return false;
    var cw = c.r - c.l, ch = c.b - c.t, w = c.w, h = c.h, y0 = Math.max(0, (ch - h) / 2), dur = Math.max(5200, Math.min(9000, (cw - w) * 14));
    s.style.width = w + 'px'; s.style.height = h + 'px';
    els.sbox.appendChild(s); els.sbox.style.display = '';
    var a = s.animate([
      { transform: 'translate(' + f1(cw - w) + 'px,' + f1(y0 + 3) + 'px)', opacity: 0 },
      { opacity: 1, offset: 0.16 },
      { transform: 'translate(' + f1((cw - w) / 2) + 'px,' + f1(y0 - 2) + 'px)', offset: 0.5 },
      { opacity: 1, offset: 0.84 },
      { transform: 'translate(0px,' + f1(y0 + 2) + 'px)', opacity: 0 }
    ], { duration: dur, easing: 'linear' });
    var inner = s.querySelector('.wt-sleigh-in'), b = inner && inner.animate ? inner.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-1.4px)' }], { duration: 420, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }) : null;
    sleighAnim = a; bobAnim = b;
    a.onfinish = a.oncancel = function () { if (b) b.cancel(); s.remove(); if (sleighAnim === a) { sleighAnim = null; bobAnim = null; if (els.sbox) els.sbox.style.display = 'none'; } };   // старый проезд не трогает новый
    ss(CONFIG.sleighKey, String(Date.now()));
    return true;
  }
  function sleighStop() { if (sleighAnim) sleighAnim.cancel(); if (scene) scene.stopRide(); }
  function sleighSchedule(ms) {
    if (!els.sbox && !three) return;
    var id = setTimeout(function () {
      timers = timers.filter(function (x) { return x !== id; });
      if (!mounted) return;
      var ok = sleighRun();
      sleighSchedule(ok ? rnd(CONFIG.sleighGap[0], CONFIG.sleighGap[1]) * 1000 : 15000);
    }, ms);
    timers.push(id);
  }
  function sleighFirstDelay() {
    var last = +ss(CONFIG.sleighKey) || 0, gap = CONFIG.sleighGap[0] * 1000, first = rnd(CONFIG.sleighFirst[0], CONFIG.sleighFirst[1]) * 1000;
    return last ? Math.max(first, last + gap - Date.now()) : first;
  }

  // отступы под сцену и гирлянду сдвигают страницу: если она уже прокручена (переход к карточке #s4, к вопросу, «назад»), то же место остаётся на экране.
  // Chrome и Firefox делают это сами, Safari — нет; поправка — только на остаток
  function keepPlace() {
    if (W.pageYOffset < 2) return;
    var t = null, h = decodeURIComponent(location.hash.slice(1)), e = h && D.getElementById(h), q = e && e.getBoundingClientRect();
    if (q && q.top > -40 && q.top < W.innerHeight) t = e; else for (var y = 120; y < W.innerHeight && !t; y += 80) { var c = D.elementFromPoint(W.innerWidth / 2, y); if (c && c !== D.body && c !== D.documentElement && c.getBoundingClientRect().height < W.innerHeight) t = c; }
    if (!t || !W.requestAnimationFrame) return;
    var top = t.getBoundingClientRect().top, sy = W.pageYOffset;
    requestAnimationFrame(function () { requestAnimationFrame(function () { var d = t.getBoundingClientRect().top - top; if (Math.abs(d) > 2 && Math.abs(W.pageYOffset - sy) < 2) W.scrollTo({ top: W.pageYOffset + d, behavior: 'instant' }); }); });
  }
  function mount() {
    if (mounted) return;
    keepPlace();
    mounted = true; LV = level();
    D.documentElement.classList.add('wt-on'); D.documentElement.classList.toggle('wt-drifts', driftsOn());
    root = D.createElement('div'); root.className = 'wt-root'; root.setAttribute('aria-hidden', 'true'); root.setAttribute('data-winter', course + '-' + LV);
    D.body.appendChild(root);
    three = sceneWanted(); sceneClass();
    els.hat = add(makeHat());
    if (LV === 'section' && !three) els.tree = add(makeTree());
    if (LV === 'full' && !three) makeFull();
    cv = D.createElement('canvas'); cv.className = 'wt-canvas'; cv.setAttribute('aria-hidden', 'true');
    try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
    if (ctx) { D.body.appendChild(cv); makeSprites(); } else cv = null;   // без canvas — без снега, остальное работает
    budget = 0; flakes = [];
    place();
    snowStart();
    if (three && scene) scene.mount();
    if (three || els.sbox) sleighStart();
    if (W.ResizeObserver) { ro = new ResizeObserver(function () { schedPlace(); }); ro.observe(D.body); }
    [250, 1200].forEach(function (ms) { timers.push(setTimeout(place, ms)); });
    if (D.fonts && D.fonts.ready) D.fonts.ready.then(function () { if (mounted) place(); });
    syncIdle();
    lastAct = Date.now();
    scopes.forEach(function (s) { s._arm(); });   // таймеры и обработчики координатора и модулей — только пока оформление включено (IA-04)
    quietWatch();
    bus.emit('change'); loadModules();
  }
  function unmount() {
    if (!mounted) return;
    if (snowMode) { var sm = snowMode; snowMode = null; if (sm.drop) { try { sm.drop(); } catch (e) { /* нет */ } } }
    mounted = false; snowStop(); sleighStop(); g3Class();
    if (scene) scene.unmount();
    three = false; sceneClass(); zone.cards = null;
    timers.forEach(clearTimeout); timers = []; clearTimeout(tPlace); clearTimeout(qTimer); qTimer = 0;
    if (ro) { ro.disconnect(); ro = null; }
    if (els.tree) els.tree.remove(); if (root) root.remove(); if (cv) cv.remove();
    root = cv = ctx = null; els = {}; flakes = [];
    D.documentElement.classList.remove('wt-on', 'wt-drifts', 'wt-paused', 'wt-idle', 'wt-bgt');
    bus.emit('change');                               // модули сначала завершают свои события (освобождают координатор)…
    scopes.forEach(function (s) { s._disarm(); });   // …затем снимаются все их таймеры и обработчики (IA-04)
  }

  /* ---------- кнопка ---------- */
  var btn = null;
  function makeButton() {
    if (btn) return;
    btn = D.createElement('button'); btn.type = 'button';
    btn.setAttribute('aria-label', 'Зимнее оформление'); btn.title = 'Зимнее оформление'; btn.setAttribute('aria-pressed', wanted() ? 'true' : 'false');
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">' + FLAKE_ICON + '</svg><span class="wt-btn-t">Зимнее оформление</span>';
    var a;
    if ((a = $('body.cat .cat-courses'))) { btn.className = 'wt-btn wt-btn-cat'; a.appendChild(btn); }
    else if ((a = $('.wrap > header .tools'))) { btn.className = 'btn ghost wt-btn'; a.appendChild(btn); }
    else if ((a = $('.toolbar'))) { btn.className = 'wt-btn wt-btn-tb'; a.insertBefore(btn, $('#search', a)); }
    else if ((a = $('.crumb'))) { btn.className = 'wt-btn wt-btn-crumb'; a.appendChild(btn); }
    else { btn.className = 'wt-btn wt-btn-fix'; D.body.appendChild(btn); }
    btn.addEventListener('click', function () {
      var on = !wanted();
      memToggle = on;                                             // действует на этой странице всегда (и без localStorage)
      if (preview === null) { if (on) ls(CONFIG.offKey, null); else ls(CONFIG.offKey, String(season)); }   // просмотр: без сохранения
      apply();
    });
  }
  function removeButton() { if (btn) btn.remove(); btn = null; }
  /* Модальное событие (Гринч) делает фон страницы inert, а вместе с ним и кнопку в шапке. Чтобы общий выключатель оставался
     доступен мышью, касанием и клавиатурой (IA-01), модуль на время диалога «одалживает» ЭТУ ЖЕ кнопку в свой слой: тот же элемент,
     тот же обработчик и сохранение выбора, вид — штатный плавающий вариант кнопки (wt-btn-fix). back() возвращает её на место
     и сообщает, был ли на ней фокус. Если кнопку за это время сняли (конец сезона, сбой стилей) — она не остаётся в слое. */
  function lendToggle(host, before) {
    var b = btn; if (!b || !host) return null;
    var home = b.parentNode, next = b.nextSibling, cls = b.className;
    b.className = 'wt-btn wt-btn-fix wt-btn-lent';
    host.insertBefore(b, before && before.parentNode === host ? before : null);
    var done = false;
    return function back() {
      if (done) return false; done = true;
      var had = D.activeElement === b;
      if (btn === b && home && home.isConnected) { b.className = cls; home.insertBefore(b, next && next.parentNode === home ? next : null); }
      else if (b.parentNode === host) b.remove();
      return had;
    };
  }
  var applyGen = 0;
  function apply() {
    var gen = ++applyGen;
    if (btn && !btn.isConnected) btn = null;                       // кнопку удалили со страницы — создать заново
    if (!active()) { unmount(); removeButton(); dropCss(); return; }
    if (EDU) eduMarks();
    makeButton();
    var on = wanted();
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (!on) { unmount(); return; }
    ensureCss(function (ok) {
      if (gen !== applyGen) return;                                 // за время загрузки состояние сменилось — решит следующий apply
      if (!ok) { unmount(); removeButton(); return; }              // стили недоступны: без оформления и без неоформленной кнопки
      if (wanted() && active()) mount();
    });
  }

  /* ---------- календарь в уже открытой вкладке ---------- */
  var bTimer = 0;
  function evaluate() {
    var s = seasonOf(today());
    if (s !== lastSeason) { lastSeason = s; memToggle = null; }    // новый сезон — прежний выбор на странице не переносится
    season = s;
    apply(); scheduleBoundary();
    if (mounted) loadModules();                                     // вкладка открыта с прошлых дней: модуль дня (салют) — при первой перепроверке
  }
  function scheduleBoundary() {
    clearTimeout(bTimer); bTimer = 0;
    if (fixedDate) return;                                          // тестовая дата: границы не ждём
    var now = new Date(), nb = nextBoundary(now); if (!nb) return;
    bTimer = setTimeout(evaluate, Math.max(1000, Math.min(nb - now + 500, 6 * 3600 * 1000)));   // не дольше 6 ч: учесть сон, смену часов и пояса
  }

  /* ---------- события страницы (подписка один раз) ---------- */
  function onTheme() { if (mounted) { if (ctx) makeSprites(); sceneClass(); artTheme(); if (three && scene) scene.theme(); } bus.emit('theme'); }
  function syncIdle() { D.documentElement.classList.toggle('wt-idle', !!(mounted && D.hidden)); }   // скрытая вкладка: CSS-анимации на паузе
  function setPaused(p) {
    paused = p; D.documentElement.classList.toggle('wt-paused', p && mounted);
    if (p) { snowStop(); sleighStop(); } else if (mounted) { snowStart(); schedPlace(); if (three && scene) scene.sync(); }
    bus.emit('change');
  }
  function fsCheck() { setPaused(!!(D.fullscreenElement || D.webkitFullscreenElement)); }

  /* ---------- координатор новогодних модулей ----------
     Один лёгкий общий узел: сезон, выбор посетителя, тема, reduced motion и пауза берутся отсюда; одновременно идёт не больше
     одного сюжетного события на весь origin — во всех вкладках обеих дисциплин. Модули загружаются только при включённом
     оформлении и своём флаге.

     RC3 (ответ на независимый аудит 26.11.2026, IA-02 / IA-03 / IA-07):
     • Захват события — асинхронный acquire(name, opt) → Promise<boolean>. Взаимное исключение между вкладками — Web Lock
       LOCK: вкладка держит его ВСЁ событие (сколько бы ни длилась викторина, вместе с финальной сценой) и отдаёт в release();
       при закрытии, перезагрузке или аварии вкладки браузер снимает его сам. Захват — только ifAvailable (без очереди).
     • Запись LEASE {name, inst, group, course, tab, beat, until} — кто держит событие: её пишет и продлевает (каждые 5 с) сам
       координатор держателя, не модуль. По ней же разрешается перенос ОДНОГО И ТОГО ЖЕ экземпляра события между вкладками
       (inst — напр. конкретная викторина Гринча своего курса): такая вкладка становится «соучастником» и встаёт в очередь
       блокировки; другой экземпляр (другая викторина, другой курс, другое событие) не начнётся, пока блокировка занята.
     • Без Web Locks (старые браузеры) — запасной способ: LEASE как аренда (срок LEASE_TTL, продление каждые 5 с, захват «записал —
       подождал — перечитал»); если аренду всё же перехватили, держатель получает onLost и уступает. Без localStorage и Web Locks —
       только эта вкладка (как и прежде).
     • Тишина после события — QUIET {by: группа, end, acc, t}: acc — секунды активного видимого занятия; зачёт идёт по одной общей
       временной оси (t — момент последнего зачёта любой вкладкой; за такт прибавляется не больше прошедшего времени), поэтому
       15 минут остаются 15 минутами при любом числе открытых окон. Группа — модуль (у Гринча — модуль + курс): своя же
       группа тишиной не задерживается (продолжение той же викторины, повторный шар), любая другая ждёт eventQuietMin.
       Вкладка, закрывшаяся или упавшая во время события, оставляет запись — тишина отсчитывается от её последнего продления.
     • Приоритет (решение владельца 18.12.2026): событие с opt.preempt («Полночный салют») прерывает идущее событие — в этой вкладке
       сразу (onLost держателя, затем снятие без паузы), в других вкладках — по записи LEASE с меткой pre (событие storage и
       проверка при продлении); блокировку Web Lock такое событие забирает (steal). Тот же экземпляр (inst) не прерывается — вторая
       вкладка становится соучастником. После прерывающего события действует пауза eventQuietMin для всех остальных — в записи
       тишины метка all: её ждут и модули с ignoreQuiet («Снежный шар», который после других событий паузу не ждёт). */
  var TAB = Math.random().toString(36).slice(2) + Date.now().toString(36), LEASE = 'edu-winter-event:v1', QUIET = 'edu-winter-quiet:v1';
  var LOCK = 'edu-winter-event:v1', QLOCK = 'edu-winter-quiet:v1', LEASE_TTL = CONFIG.eventLeaseSec * 1000, HB_MS = 5000, Q_STEP = 2000;
  var LOCKS = !!(W.navigator && navigator.locks && typeof navigator.locks.request === 'function');
  function jget(k) { var v = ls(k); if (!v) return null; try { return JSON.parse(v); } catch (e) { return null; } }
  function lsOk() { try { W.localStorage.setItem('__edu_w', '1'); W.localStorage.removeItem('__edu_w'); return true; } catch (e) { return false; } }
  function present() { return (D.hasFocus && D.hasFocus()) || Date.now() - lastAct < 120000; }
  var quietMem = null, lastAct = Date.now(), qTimer = 0;
  /* 1.12.2026 (решение владельца): «Снежный шар» запускается встряхиванием телефона — он не начинает и не продлевает общую паузу;
     пауза — только после самостоятельно активируемых событий (Гринч, «Замёрзший семинар», митохондрия). Запись паузы от шара,
     оставшаяся в браузере от прежней версии, не учитывается. Ограничения частоты самих событий и запрет одновременных — без изменений. */
  var QUIET_FREE = { snowGlobe: true };
  function quietRead() { var q = jget(QUIET) || quietMem; return q && typeof q.end === 'number' && typeof q.acc === 'number' && !QUIET_FREE[q.by] ? q : null; }
  function quietLeft(group) {   // секунды тишины, которые ещё нужны событию группы group (0 — можно)
    var q = quietRead(); if (!q || q.by === group || Date.now() - q.end > 864e5) return 0;
    return Math.max(0, CONFIG.eventQuietMin * 60 - q.acc);
  }
  function quietStrict(group) {   // тишина после приоритетного события (салют): её ждут все, в том числе модули с ignoreQuiet (шар)
    var q = quietRead(); if (!q || !q.all || q.by === group || Date.now() - q.end > 864e5) return 0;
    return Math.max(0, CONFIG.eventQuietMin * 60 - q.acc);
  }
  function quietNeed(group, ignore) { return ignore ? quietStrict(group) : quietLeft(group); }
  function quietStart(group, end, all) { if (QUIET_FREE[group]) return; quietMem = { by: group, end: end, acc: 0, t: end }; if (all) quietMem.all = 1; ls(QUIET, JSON.stringify(quietMem)); quietWatch(); }
  function accrue() {   // один такт зачёта тишины: по общей оси времени, атомарно между вкладками (Web Lock), где он есть
    var run = function () {
      var q = quietRead(), now = Date.now(); if (!q || q.acc >= CONFIG.eventQuietMin * 60 || now - q.end > 864e5) return;
      var gap = now - (typeof q.t === 'number' ? q.t : now);   // запись прежнего формата — отсчёт с этого такта
      if (gap > 0 && gap <= 2 * Q_STEP) q.acc = Math.min(q.acc + Math.min(gap, Q_STEP) / 1000, CONFIG.eventQuietMin * 60);   // после перерыва — без зачёта
      q.t = now; quietMem = q; ls(QUIET, JSON.stringify(q));
    };
    if (LOCKS) { try { navigator.locks.request(QLOCK, run).catch(function () { run(); }); return; } catch (e) { /* запасной путь */ } }
    run();
  }
  function quietTick() {   // раз в 2 с, только пока тишина не набрана; засчитывается видимая вкладка с признаками присутствия
    qTimer = 0;
    if (!mounted) return;                                          // вне сезона и при выключенном оформлении — без таймеров
    var q = quietRead(); if (!q || q.acc >= CONFIG.eventQuietMin * 60 || Date.now() - q.end > 864e5) return;
    if (!D.hidden && !bus.current && present()) accrue();
    qTimer = setTimeout(quietTick, Q_STEP);
  }
  function quietWatch() { if (!qTimer && mounted && quietRead()) qTimer = setTimeout(quietTick, Q_STEP); }

  /* --- жизненный цикл таймеров и обработчиков (IA-04): всё, что зарегистрировано через scope(), работает только пока
     оформление смонтировано; при выключении, в конце сезона и при сбое стилей — снимается, при повторном включении — ставится снова */
  var scopes = [];
  function makeScope() {
    var items = [], armed = false;
    function run(it) { if (it.on) return; it.on = true; try { it.stop = it.start() || null; } catch (e) { it.stop = null; if (W.console) console.warn('[EDU winter] модуль:', e); } }
    var S = {
      add: function (start) { var it = { start: start, stop: null, on: false }; items.push(it); if (armed) run(it); return S; },
      every: function (fn, ms) { return S.add(function () { var id = setInterval(fn, ms); return function () { clearInterval(id); }; }); },
      listen: function (t, type, fn, o) { return S.add(function () { t.addEventListener(type, fn, o); return function () { t.removeEventListener(type, fn, o); }; }); },
      armed: function () { return armed; },
      _arm: function () { if (armed) return; armed = true; items.forEach(run); },
      _disarm: function () {
        if (!armed) return; armed = false;
        items.forEach(function (it) { if (!it.on) return; it.on = false; var s = it.stop; it.stop = null; if (s) { try { s(); } catch (e) { /* нет */ } } });
      }
    };
    scopes.push(S); if (mounted) S._arm();
    return S;
  }
  var core = makeScope();   // собственные обработчики координатора: признаки присутствия, чужая запись тишины
  ['pointerdown', 'keydown', 'touchstart', 'scroll', 'wheel'].forEach(function (ev) { core.listen(D, ev, function () { lastAct = Date.now(); }, { capture: true, passive: true }); });
  core.listen(W, 'storage', function (e) { if (e.key === QUIET) quietWatch(); });   // тишину начала другая вкладка — копить и здесь
  core.listen(W, 'storage', function (e) { if (e.key === LEASE && preemptedBy(leaseRec())) lost('прервано событием другой вкладки'); });

  /* --- событие --- */
  var held = null, pend = null, hbTimer = 0;
  function leaseRec() { var l = jget(LEASE); return l && typeof l.name === 'string' ? l : null; }
  function foreign() { var l = leaseRec(); return l && l.tab !== TAB && l.until > Date.now() ? l : null; }   // действующая запись другой вкладки
  function writeLease() {
    if (!held || held.mode === 'co') return;
    var now = Date.now();
    ls(LEASE, JSON.stringify({ name: held.name, inst: held.inst, group: held.group, course: course, tab: TAB, nonce: held.nonce, beat: now, until: now + LEASE_TTL, pre: held.pre ? 1 : 0 }));
  }
  function preemptedBy(r) {   // запись другой вкладки, прерывающая наше событие (не тот же экземпляр)
    return !!(held && r && r.pre && r.tab !== TAB && r.until > Date.now() && !(r.name === held.name && (!r.inst || !held.inst || r.inst === held.inst)));
  }
  function staleQuiet(r) {   // запись вкладки, которая закрылась или упала во время события: тишина — от её последнего продления
    if (!r || r.tab === TAB) return;
    var end = Math.min(Date.now(), typeof r.beat === 'number' ? r.beat : (r.until || 0) - LEASE_TTL), q = quietRead();
    if (end > 0 && (!q || q.end < end)) quietStart(r.group || r.name, end, r.pre);
  }
  function hb() {   // продление записи держателем; в запасном режиме — проверка, не перехвачено ли событие
    if (!held) { clearInterval(hbTimer); hbTimer = 0; return; }
    if (preemptedBy(leaseRec())) { lost('прервано событием другой вкладки'); return; }
    if (held.mode === 'ls') {
      var r = leaseRec();
      if (r && r.tab !== TAB && r.until > Date.now()) { lost('событие перехвачено другой вкладкой'); return; }
    }
    writeLease();
  }
  function lost(why) {
    var h = held; if (!h) return;
    if (h.onLost) { try { h.onLost(why); } catch (e) { if (W.console) console.warn('[EDU winter] модуль:', e); } }
    if (held === h) bus.release(h.name, { quiet: false });
  }
  function take(h) {
    held = h; h.since = Date.now(); bus.current = h.name; D.documentElement.setAttribute('data-wt-event', h.name);
    writeLease(); clearInterval(hbTimer); hbTimer = setInterval(hb, HB_MS);
  }
  function acquire(name, opt) {
    opt = opt || {};
    var group = opt.group || name, inst = opt.inst || null;
    return new Promise(function (resolve) {
      if (held && held.name === name && (!inst || !held.inst || held.inst === inst)) { resolve(true); return; }   // уже наше (повторный вызов)
      if (held && opt.preempt) lost('прервано событием «' + name + '»');   // приоритетное событие: идущее здесь — уступает сразу
      if (held) { resolve(false); return; }
      if (pend) {
        if (!opt.preempt) { resolve(false); return; }
        var p0 = pend; pend = null; if (p0.cancel) p0.cancel();          // незавершённый захват другого модуля — отказ ему
      }
      var f = foreign(), same = !!(inst && f && f.inst === inst), pre = !!opt.preempt && !same;
      if (f && !same && !pre) { resolve(false); return; }
      if (!same && quietNeed(group, opt.ignoreQuiet) > 0) { resolve(false); return; }
      var tok = pend = { cancel: function () { resolve(false); } };
      var h = { name: name, inst: inst, group: group, onLost: opt.onLost || null, nonce: Math.random().toString(36).slice(2), pre: pre };
      var done = function (ok) { if (pend !== tok) return false; pend = null; if (ok) take(h); resolve(ok); return true; };
      var viaLs = function () {   // запасной способ: аренда в localStorage
        var r0 = leaseRec();
        if (r0 && r0.tab !== TAB && r0.until > Date.now() && !(inst && r0.inst === inst) && !pre) { done(false); return; }
        if (!lsOk()) { h.mode = 'local'; done(true); return; }   // нет ни Web Locks, ни localStorage — только эта вкладка
        if (r0 && r0.tab !== TAB && !(inst && r0.inst === inst) && !pre) staleQuiet(r0);
        h.mode = 'ls'; ls(LEASE, JSON.stringify({ name: name, inst: inst, group: group, course: course, tab: TAB, nonce: h.nonce, beat: Date.now(), until: Date.now() + LEASE_TTL, pre: pre ? 1 : 0 }));
        setTimeout(function () {
          var r = leaseRec();
          if (!r || r.nonce !== h.nonce) { done(false); return; }
          if (!(inst && r0 && r0.inst === inst) && quietNeed(group, opt.ignoreQuiet) > 0) { ls(LEASE, null); done(false); return; }
          done(true);
        }, 60);
      };
      if (!LOCKS) { viaLs(); return; }
      var p;
      try {
        p = navigator.locks.request(LOCK, pre ? { steal: true } : { ifAvailable: true }, function (lock) {   // приоритетное — забирает блокировку
          if (pend !== tok) return;                                  // запрос устарел
          var r = leaseRec();
          if (!lock) {
            // занято другой вкладкой: продолжить можно только тот же экземпляр (перенос викторины) — соучастником в очереди
            if (inst && r && r.inst === inst && r.tab !== TAB) {
              h.mode = 'co'; h.ac = W.AbortController ? new AbortController() : null;
              if (!done(true)) return;
              navigator.locks.request(LOCK, h.ac ? { signal: h.ac.signal } : {}, function () {
                if (held !== h) return;                              // событие здесь уже закончено — сразу отдать
                h.mode = 'lock'; writeLease();
                return new Promise(function (rel) { h.rel = rel; });
              }).catch(function () { /* отменено: событие закончилось раньше */ });
              return;
            }
            done(false); return;
          }
          // блокировка наша; чужая запись здесь может остаться только от закрытой или упавшей вкладки
          if (r && r.tab !== TAB && !(inst && r.inst === inst) && !pre) staleQuiet(r);
          if (!(inst && r && r.inst === inst) && quietNeed(group, opt.ignoreQuiet) > 0) { done(false); return; }
          h.mode = 'lock';
          return new Promise(function (rel) { h.rel = rel; if (!done(true)) rel(); });
        });
      } catch (e) { p = Promise.reject(e); }
      p.catch(function () { if (pend === tok) { LOCKS = false; viaLs(); } });   // Web Locks отказали (запрет хранилища) — запасной способ
    });
  }
  var bus = {
    current: null, fns: {}, tab: TAB,
    on: function (ev, f) { (bus.fns[ev] = bus.fns[ev] || []).push(f); },
    off: function (ev, f) { bus.fns[ev] = (bus.fns[ev] || []).filter(function (x) { return x !== f; }); },
    emit: function (ev) { (bus.fns[ev] || []).slice().forEach(function (f) { try { f(); } catch (e) { if (W.console) console.warn('[EDU winter] модуль:', e); } }); },
    lease: foreign,                                               // событие другой вкладки (быстрая предварительная проверка)
    acquire: acquire,
    claim: function () { return false; },                        // модуль прежней версии (смешение файлов в окне кэша CDN) событие не начинает
    setInst: function (name, inst) { if (held && held.name === name) { held.inst = inst; writeLease(); } },
    renew: function (name) { if (held && held.name === name) hb(); },   // совместимость: продлевает сам координатор
    release: function (name, opt) {
      if (!held || held.name !== name) return;
      var h = held; held = null; bus.current = null; D.documentElement.removeAttribute('data-wt-event');
      clearInterval(hbTimer); hbTimer = 0;
      if (!(opt && opt.quiet === false)) quietStart(h.group, Date.now(), h.pre);   // тишина пишется ДО снятия блокировки: следующий держатель её увидит; после приоритетного — для всех
      var r = leaseRec(); if (r && r.tab === TAB) ls(LEASE, null);
      if (h.rel) { try { h.rel(); } catch (e) { /* нет */ } }
      if (h.ac) { try { h.ac.abort(); } catch (e) { /* нет */ } }
    },
    held: function () { return held ? { name: held.name, inst: held.inst, group: held.group, mode: held.mode, since: held.since } : null; },
    quietLeft: quietLeft,
    quietStrict: quietStrict,                                     // пауза после салюта: её ждёт и «Снежный шар»
    locks: function () { return LOCKS; }
  };
  function seasonId() {   // единый идентификатор сезона; в режиме просмотра вне сезона — ближайший по календарю
    if (season) return season;
    var t = today(); return t.getMonth() + 1 >= 7 ? t.getFullYear() : t.getFullYear() - 1;
  }
  function pageName() { var p = location.pathname.replace(/\/+$/, ''); return decodeURIComponent(p.slice(p.lastIndexOf('/') + 1)); }
  /* Где может появиться похититель семинаров (решение владельца 22.12.2026). МБ: любой семинар, вопросы по всем двенадцати.
     «Биология»: до Нового года — только семинар № 12 и вопросы 1–11, с 1 января (местная дата) — как в МБ. */
  function quizAll() { return course === 'mb' || today().getMonth() === 0; }
  function quizPage() { var m = /^seminar-(\d+)(?:-route)?(?:\.html)?$/.exec(pageName()); return !!m && (m[1] === '12' || quizAll()); }
  var MODULES = [   // явный список: модуль → страницы, где он может работать
    { flag: 'scene3d', src: 'winter-scene.js?v=20261226', pages: /^/, when: function () { return three; },
      after: function () { if (!scene) sceneFail('модуль не запустился'); } },
    // звук поезда: только входная страница; без нажатия на страницу браузер звук не пускает — тогда вместе с поездом видна кнопка «Звук»
    { flag: 'trainSound', src: 'winter-train-sound.js?v=20261223', pages: /^/, when: function () { return EDU && three && !RM.matches; } },
    { flag: 'grinch', src: 'grinch.js?v=20261224', pages: /^seminar-\d+(?:-route)?(?:\.html)?$/, when: quizPage },
    // «Замёрзший семинар»: практикумы и «Объяснения» всех семинаров; на устройствах без сенсорного ввода файл даже не загружается
    // (окончательное решение об устройстве — в самом модуле); демо-параметр работает только на локальных адресах (проверка в модуле)
    { flag: 'frozenSeminar', src: 'frozen-seminar.js?v=20261222b', pages: /^seminar-\d+(?:-route)?(?:\.html)?$/,
      when: function () { return (navigator.maxTouchPoints || 0) > 0; } },
    // «Пургаш и три снежка»: те же страницы и устройства, что у «Замёрзшего семинара»; кадры скачиваются только перед показом
    { flag: 'snowball', src: 'winter-snowball.js?v=20261222b', pages: /^seminar-\d+(?:-route)?(?:\.html)?$/,
      when: function () { return (navigator.maxTouchPoints || 0) > 0; } },
    // «Царапины на стекле»: те же страницы и устройства; событие начинает сам студент — листанием
    { flag: 'iceCrack', src: 'winter-crack.js?v=20261222b', pages: /^seminar-\d+(?:-route)?(?:\.html)?$/,
      when: function () { return !RM.matches && ((navigator.maxTouchPoints || 0) > 0); } },
    // «Снежный шар»: все страницы курсов, где есть оформление; файл загружается только там, где есть сенсорный ввод и датчик движения
    // (окончательное решение об устройстве и о данных датчика — в самом модуле); демо-параметр работает только на локальных адресах
    { flag: 'snowGlobe', src: 'winter-snowglobe.js?v=20261226', pages: /^/,   // ?v= — версия файла: после правки модуля браузер не берёт старый из кэша
      when: function () { return !RM.matches && (((navigator.maxTouchPoints || 0) > 0 && typeof W.DeviceMotionEvent !== 'undefined')); } },
    // «Сугробы»: сход снега при наклоне; рост и формы — здесь, в оболочке. Доступ к датчику на iPhone спрашивает «Снежный шар»
    { flag: 'snowDrifts', src: 'winter-drifts.js?v=20261226', pages: /^/,
      when: function () { return !RM.matches && driftsOn(); } },
    // «Митохондрия в шапочке»: все страницы курсов, где есть оформление; частота, безопасный момент и место — в самом модуле
    { flag: 'mitochondria', src: 'winter-mitochondria.js?v=20261224', pages: /^/ },
    // «Полночный салют»: все страницы курсов, где есть оформление; файл загружается только 31 декабря и 1 января (местная дата),
    // само окно показа (1 января 00:00–00:02) и уменьшение движения — в самом модуле
    { flag: 'midnightSalute', src: 'winter-salute.js?v=20261223', pages: /^/,
      when: function () { var d = today(), m = d.getMonth(), n = d.getDate(); return (m === 11 && n === 31) || (m === 0 && n === 1); } }
  ];
  var loaded = {};
  function loadModules() {
    MODULES.forEach(function (m) {
      if (EDU && ['scene3d', 'trainSound', 'midnightSalute', 'snowDrifts'].indexOf(m.flag) < 0) return;     // входная страница: оформление и полночный салют, без пасхалок
      if (!WINTER_FEATURES[m.flag] || loaded[m.flag] || !m.pages.test(pageName())) return;
      try { if (m.when && !m.when()) return; } catch (e) { return; }
      loaded[m.flag] = true;
      var sc = D.createElement('script'); sc.src = base + m.src; sc.async = true;
      if (m.after) sc.onload = m.after;
      sc.onerror = function () { if (m.after) m.after(); if (W.console) console.warn('[EDU winter] модуль не загрузился:', m.src); };   // без модуля страница работает как прежде
      D.head.appendChild(sc);
    });
  }

  function init() {
    W.EDUWinter = {   // для проверки и демонстрации владельцу (в консоли)
      state: function () { return { season: season, preview: preview, on: wanted(), level: mounted ? LV : null, course: course, flakes: flakes.length, reducedMotion: !!RM.matches, dark: isDark(), css: css.state, scene: three ? (scene && scene.ready() ? '3d' : 'loading') : (LV === 'full' ? 'flat' : null) }; },
      stats: function () { return { spawned: STATS.all, rare: STATS.rare, big: STATS.big, frames: STATS.frames, running: !!raf, sleigh: !!sleighAnim || !!(scene && scene.riding()) }; },
      seasonOf: seasonOf, config: CONFIG, features: WINTER_FEATURES,
      ctx: {   // общий контекст для новогодних модулей
        course: course, edu: EDU, themeAttr: EDU ? 'data-color-theme' : 'data-theme', base: base, features: WINTER_FEATURES, events: bus,
        on: function () { return mounted; }, paused: function () { return paused; },
        seasonId: seasonId, today: today, isDark: isDark, reducedMotion: function () { return !!RM.matches; }, phone: phone, pageName: pageName,
        holdSnow: function (on) { snowHeld = !!on; if (snowHeld) { setSnowMode(null); snowStop(); } else if (mounted) snowStart(); },   // пауза снега на время события
        snowMode: setSnowMode,                                   // временный режим снегопада (снежный шар); null — вернуть обычный
        snowModeOn: function () { return !!snowMode; },
        snowCap: snowCap, pageForm: pageForm,
        drifts: driftsOn() ? { list: driftCaps, amount: driftAmount, scale: driftScale, shed: driftShed, state: function () { return { t0: (drift || driftLoad()).t0, gen: drift.gen, amount: driftAmount() }; } } : null,
        scene: { attach: function (s) { scene = s; if (mounted && three) { s.mount(); } }, fail: sceneFail, state: function () { return { wanted: three, bad: sceneBad, scene: scene ? scene.state() : null }; } },
        quizAll: quizAll, quizPage: quizPage,                    // где и по каким семинарам спрашивает похититель
        scope: makeScope,                                        // таймеры и обработчики модуля — только пока оформление включено (IA-04)
        lendToggle: lendToggle                                   // общий выключатель — в слой модального события (IA-01)
      }
    };
    onMq(DARK, onTheme);
    if (W.MutationObserver) new MutationObserver(onTheme).observe(D.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    onMq(RM, function () { if (mounted) { unmount(); apply(); } });
    W.addEventListener('resize', function () { if (mounted) schedPlace(); });
    if (W.visualViewport && W.visualViewport.addEventListener) W.visualViewport.addEventListener('resize', function () { if (mounted) schedPlace(); });
    W.addEventListener('orientationchange', function () { if (mounted) schedPlace(); });
    D.addEventListener('visibilitychange', function () {
      syncIdle();
      if (D.hidden) { snowStop(); sleighStop(); return; }
      if (held) hb();                                              // вернулись на вкладку: продлить запись события сразу
      evaluate(); if (mounted) { snowStart(); if (three && scene) scene.sync(); }
    });
    W.addEventListener('focus', function () { if (!D.hidden) evaluate(); });
    D.addEventListener('fullscreenchange', fsCheck); D.addEventListener('webkitfullscreenchange', fsCheck);
    W.addEventListener('pagehide', function () { snowStop(); sleighStop(); clearTimeout(bTimer); });
    W.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      evaluate(); if (mounted) { driftSync(); schedPlace(); snowStart(); }   // снег мог сойти на другой странице
    });
    W.addEventListener('storage', function (e) { if (e.key === CONFIG.offKey && preview === null) { memToggle = null; apply(); } });
    evaluate();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', init); else init();
})();
