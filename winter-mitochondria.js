/* MAZUNIN / EDU — пасхалка «Митохондрия в шапочке» (Mitochondria Easter Egg) v2.0 — объёмная.
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только зимней оболочкой (winter-theme.js) на страницах курсов «Биология» и «Молекулярная биология», если оформление
   включено (сезон 1.12–15.01, выбор посетителя) и флаг WINTER_FEATURES.mitochondria = true. Без сети, библиотек, звука и телеметрии.

   Сценарий: очень редко на странице появляется маленькая митохондрия в новогодней шапочке — выглядывает из-за края карточки или
   экрана и машет, перебегает по свободной полосе или выходит к краю экрана и переводит дух. Если успеть нажать (мышь, касание,
   клавиатура), она вздрагивает, говорит одну короткую реплику в облачке и уходит. Не нажали — уходит сама. Никаких заданий,
   блокировок, модальных окон и подсказок.

   Частота (MITO_CONFIG): розыгрыш один раз на сеанс (8 %), не чаще одного появления за 24 ч в браузере (оба курса), случайный момент
   внутри сеанса; переключение внутренних вкладок семинара нового розыгрыша не даёт. Ограничения «раз за сезон» нет.
   Координатор (EDUWinter.ctx.events): не во время Гринча, «Замёрзшего семинара», «Снежного шара» и любых других событий, не раньше
   общего интервала тишины 15 мин; очереди нет — если безопасного момента или места долго нет, в этом сеансе митохондрия не появится.

   v2.0 (22.12.2026): объёмный персонаж — заранее отрендеренные кадры winter-mitochondria/*.webp (исходники рендера — в папке выпуска),
   держится варежками за край карточки, при беге поднимает снег, при нажатии подпрыгивает (шапка отрывается), межмембранное пространство
   и просветы крист вспыхивают, вылетают искры и молекулы АТФ. Правила показа, частота и безопасные места — прежние.
   Запасной вид (кадры не загрузились, экономия трафика) — прежний плоский персонаж: MASCOT (тело, мембраны, кристы, лицо, руки, ноги)
   + ACCESSORIES (winterHat). Экспорт для будущих сезонных образов: window.EDUMascot.

   Опубликованная сборка: без демо-режима, режима проверки и параметров адреса. */
(function () {
  'use strict';
  var W = window, D = document;

  /* =====================================================================
     0. Персонаж: основа + аксессуары (общий для всех будущих сезонных образов)
        viewBox 0 0 140 180; ось тела вертикальна (кристы — поперечные складки внутренней мембраны).
        Слои: m-legs (ноги) · m-arms (руки: вниз / вверх / в боки) · m-core [m-body (наружная мембрана, межмембранное
        пространство, внутренняя мембрана, кристы, матрикс с гранулами и кольцом мтДНК) · m-face · m-acc (аксессуары)] · m-fx.
        Точка крепления головных уборов — макушка (70, 34), линия «лба» — дуга M34,43 Q70,30 106,43.
     ===================================================================== */
  var MASCOT = (function () {
    var PAL = {
      light: { rim: 'rgba(255,255,255,.95)', outer: '#8A3A14', ims: '#F2924A', inner: '#B9541C', matrix: '#FFE6C4', gran: '#DE9A5E',
        ink: '#3B1A0A', cheek: '#F08A7E', limb: '#8A3A14', shoe: '#3B1A0A', eye: '#FFFFFF', drop: '#7CC3EA', puff: '#C9DDEB',
        red: '#C8323C', redD: '#8C2129', fur: '#FFFFFF', furE: '#9DB7CA' },
      dark: { rim: 'rgba(255,214,170,.30)', outer: '#7A3210', ims: '#F59A52', inner: '#B3511B', matrix: '#FFE9CC', gran: '#DE9A5E',
        ink: '#3B1A0A', cheek: '#F08A7E', limb: '#F2C49A', shoe: '#F2C49A', eye: '#FFFFFF', drop: '#8FD0F5', puff: '#E6F0F7',
        red: '#E2464C', redD: '#A42A31', fur: '#F4F8FB', furE: '#A9C1D4' }
    };
    var BODY = 'M70,30 C96,29 116,48 117,80 C118,108 114,134 100,148 C90,157 79,158 70,158 C58,158 46,156 37,146 C25,132 22,108 23,82 C24,50 44,31 70,30 Z';
    var MATRIX = 'M70,38 C92,37 109,54 110,81 C111,106 107,130 95,142 C87,149 78,150 70,150 C60,150 50,148 42,140 C31,128 29,106 30,82 C31,55 48,39 70,38 Z';
    // кристы: начинаются за внутренней мембраной (обрезаются по матриксу) — выглядят как её впячивания
    var CRISTAE = ['M18,57 Q31,55 44,59', 'M122,57 Q109,55 96,59', 'M18,110 Q50,105 84,111', 'M122,126 Q90,121 56,127', 'M18,141 Q44,136 72,141'];
    function mir(d) { return d.replace(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g, function (m, x, y) { return (140 - +x) + ',' + y; }); }
    // руки (левая; правая — зеркально): вниз, вверх (машет / «стоп»), в боки
    var ARM = {
      down: { d: 'M27,101 Q15,111 12,125', h: [11.6, 128.6] },
      up: { d: 'M27,97 Q13,89 11,73', h: [10.7, 69.6] },
      hip: { d: 'M27,99 Q9,102 11,112 Q13,120 23,121', h: [24.6, 121.2] }
    };
    var uid = 0;
    function svg(o) {
      o = o || {};
      var P = o.palette ? (typeof o.palette === 'string' ? PAL[o.palette] : o.palette) : null;
      var c = function (k) { return P ? P[k] : 'var(--mt-' + k + ')'; };
      var id = 'mtc' + (++uid) + Math.random().toString(36).slice(2, 6);
      var st = function (d, col, w, ex) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (ex || '') + '/>'; };
      var arm = function (side, kind) {
        var a = ARM[kind], d = side === 'R' ? mir(a.d) : a.d, hx = side === 'R' ? 140 - a.h[0] : a.h[0];
        return '<g class="m-arm-' + kind + '">' + st(d, c('limb'), 4.6) + '<circle cx="' + hx + '" cy="' + a.h[1] + '" r="4.8" fill="' + c('limb') + '"/></g>';
      };
      var leg = function (side) {
        var x0 = side === 'R' ? 82 : 58, x1 = side === 'R' ? 85 : 55, xs = side === 'R' ? 89 : 51;
        return '<g class="m-leg m-leg' + side + '">' + st('M' + x0 + ',150 L' + x1 + ',167', c('limb'), 5) + '<ellipse cx="' + xs + '" cy="170" rx="7.4" ry="4" fill="' + c('shoe') + '"/></g>';
      };
      var eye = function (cx, k) {
        return '<g class="m-eye m-eye' + k + '"><ellipse cx="' + cx + '" cy="77" rx="6.4" ry="7.5" fill="' + c('eye') + '" stroke="' + c('ink') + '" stroke-width="1.4"/>' +
          '<g class="m-pupil"><circle cx="' + (cx + 1.4) + '" cy="78" r="3.7" fill="' + c('ink') + '"/><circle cx="' + (cx + 2.6) + '" cy="76.4" r="1.3" fill="#fff"/></g>' +
          '<g clip-path="url(#' + id + k + ')"><g class="m-lid"><ellipse cx="' + cx + '" cy="77" rx="6.6" ry="7.7" fill="' + c('matrix') + '" stroke="' + c('ink') + '" stroke-width="1.6"/></g></g>' +
          '<ellipse cx="' + cx + '" cy="77" rx="6.4" ry="7.5" fill="none" stroke="' + c('ink') + '" stroke-width="1.4"/></g>';
      };
      var base =
        '<g class="m-legs">' + leg('L') + leg('R') + '</g>' +
        '<g class="m-arms"><g class="m-armL">' + arm('L', 'down') + arm('L', 'up') + arm('L', 'hip') + '</g>' +
          '<g class="m-armR">' + arm('R', 'down') + arm('R', 'up') + arm('R', 'hip') + '</g></g>' +
        '<g class="m-core">' +
          '<g class="m-body">' +
            '<path d="' + BODY + '" fill="none" stroke="' + c('rim') + '" stroke-width="6"/>' +
            '<path class="m-outer" d="' + BODY + '" fill="' + c('ims') + '" stroke="' + c('outer') + '" stroke-width="3"/>' +
            '<path class="m-matrix" d="' + MATRIX + '" fill="' + c('matrix') + '"/>' +
            '<g class="m-inner" clip-path="url(#' + id + ')">' + st(MATRIX, c('inner'), 5) +
              CRISTAE.map(function (d) { return st(d, c('inner'), 10.5); }).join('') +
              CRISTAE.map(function (d) { return st(d, c('ims'), 5.4); }).join('') +
              '<g fill="' + c('gran') + '"><circle cx="37" cy="74" r="1.7"/><circle cx="101" cy="99" r="1.7"/><circle cx="90" cy="145" r="1.6"/><circle cx="96" cy="72" r="1.5"/></g>' +
              '<circle class="m-dna" cx="41" cy="126" r="3.4" fill="none" stroke="' + c('gran') + '" stroke-width="1.4"/>' +
            '</g>' +
            '<path d="M44,47 Q56,40 68,40" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".45"/>' +
          '</g>' +
          '<g class="m-face">' +
            '<ellipse cx="49" cy="90" rx="5" ry="2.8" fill="' + c('cheek') + '" opacity=".55"/><ellipse cx="91" cy="90" rx="5" ry="2.8" fill="' + c('cheek') + '" opacity=".55"/>' +
            '<g class="m-pupils">' + eye(59, 'L') + eye(81, 'R') + '</g>' +
            '<g class="m-brows">' +
              '<g class="m-br-soft">' + st('M52,65 Q58,61.5 64,64.5', c('ink'), 1.9) + st('M76,64.5 Q82,61.5 88,65', c('ink'), 1.9) + '</g>' +
              '<g class="m-br-angry">' + st('M52,62.5 L64,67', c('ink'), 2.3) + st('M76,67 L88,62.5', c('ink'), 2.3) + '</g>' +
              '<g class="m-br-tired">' + st('M52,67 Q58,65 64,66', c('ink'), 1.9) + st('M76,66 Q82,65 88,67', c('ink'), 1.9) + '</g>' +
              '<g class="m-br-proud">' + st('M52,64 Q58,62 64,64', c('ink'), 1.9) + st('M76,61 Q82,57.5 88,61', c('ink'), 1.9) + '</g>' +
            '</g>' +
            '<g class="m-mouths">' +
              '<g class="m-mo-smile">' + st('M62,93 Q70,100 78,93', c('ink'), 2.1) + '</g>' +
              '<g class="m-mo-o"><ellipse cx="70" cy="96" rx="3.3" ry="3.9" fill="' + c('ink') + '"/></g>' +
              '<g class="m-mo-wavy">' + st('M62,96 Q66,93 70,96 Q74,99 78,96', c('ink'), 2) + '</g>' +
              '<g class="m-mo-grin"><path d="M61,92 Q70,103 79,92 Z" fill="' + c('ink') + '" stroke="' + c('ink') + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M63.5,93.2 L76.5,93.2 L75.6,95.2 L64.4,95.2 Z" fill="#fff"/></g>' +
              '<g class="m-mo-pant"><path d="M64,93 Q70,91.5 76,93 Q75.5,101 70,101 Q64.5,101 64,93 Z" fill="' + c('ink') + '"/><ellipse cx="70" cy="98.6" rx="3.2" ry="1.8" fill="#E86A6A"/></g>' +
            '</g>' +
          '</g>' +
          '<g class="m-acc">' + (o.accessories || ['winterHat']).map(function (a) { return ACCESSORIES[a] ? ACCESSORIES[a](c, st) : ''; }).join('') + '</g>' +
        '</g>' +
        '<g class="m-fx">' +
          '<path class="m-sweat" d="M107,50 Q111,57 111,60 A4,4 0 0 1 103,60 Q103,57 107,50 Z" fill="' + c('drop') + '" stroke="' + c('ink') + '" stroke-width=".9" stroke-opacity=".35"/>' +
          '<g class="m-puff m-puff1"><circle cx="86" cy="100" r="3.6" fill="' + c('puff') + '"/><circle cx="90" cy="97" r="2.6" fill="' + c('puff') + '"/></g>' +
          '<g class="m-puff m-puff2"><circle cx="54" cy="100" r="3.2" fill="' + c('puff') + '"/><circle cx="50" cy="97" r="2.3" fill="' + c('puff') + '"/></g>' +
        '</g>';
      return '<svg class="' + (o.cls || 'mt-svg') + '" viewBox="0 0 140 180" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
        (o.title ? '<title>' + o.title + '</title>' : '') +
        '<defs><clipPath id="' + id + '"><path d="' + MATRIX + '"/></clipPath><clipPath id="' + id + 'L"><ellipse cx="59" cy="77" rx="6.4" ry="7.5"/></clipPath><clipPath id="' + id + 'R"><ellipse cx="81" cy="77" rx="6.4" ry="7.5"/></clipPath></defs>' + base + '</svg>';
    }
    // сезонные аксессуары: функция (цвет, штрих) → разметка слоя поверх тела. Новые образы добавляются сюда, основа не меняется.
    var ACCESSORIES = {
      winterHat: function (c, st) {
        return '<g class="m-hat">' +
          '<path d="M40,40 C42,22 56,9 74,7 C86,6 96,12 99,22 C101,28 102,34 103,40 Z" fill="' + c('red') + '"/>' +
          '<path d="M74,7 C88,5 103,10 111,23 C109,28 107,32 105,36 C102,26 96,16 86,12 Z" fill="' + c('red') + '"/>' +
          '<path d="M74,7 C88,5 103,10 111,23 C109,28 107,32 105,36 C102,26 96,16 86,12 Z" fill="' + c('redD') + '" opacity=".5"/>' +
          '<path d="M52,22 C58,14 66,10 74,9" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".28"/>' +
          '<g class="m-pom"><circle cx="111" cy="27" r="7" fill="' + c('fur') + '" stroke="' + c('furE') + '" stroke-width="1.3"/><circle cx="109" cy="25" r="2.1" fill="#fff" opacity=".85"/></g>' +
          st('M34,43 Q70,30 106,43', c('furE'), 13.6) + st('M34,43 Q70,30 106,43', c('fur'), 11) +
          st('M40,45 Q70,35 100,45', c('furE'), 1.1, ' opacity=".45"') +
          '</g>';
      }
    };
    function vars(theme) { var P = PAL[theme], s = ''; for (var k in P) s += '--mt-' + k + ':' + P[k] + ';'; return s; }
    return { svg: svg, palettes: PAL, vars: vars, accessories: ACCESSORIES, viewBox: [140, 180], version: '1.0' };
  })();
  W.EDUMascot = W.EDUMascot || MASCOT;   // основа персонажа для будущих сезонных образов (без побочных эффектов)

  var WT = W.EDUWinter, C = WT && WT.ctx;
  function acq(n, o) { return C.events.acquire ? C.events.acquire(n, o) : Promise.resolve(false); }   // тема прежней версии (окно кэша) — событие не начинается
  if (!C || !C.events || W.__eduMito) return;
  W.__eduMito = true;

  /* ---------- параметры (единый документированный конфиг; см. MITOCHONDRIA.md) ---------- */
  var MITO_CONFIG = {
    enabled: true,               // главный выключатель модуля (вместе с WINTER_FEATURES.mitochondria)
    probability: 0.08,           // вероятность появления на сеанс (розыгрыш один раз на сеанс, не на страницу и не на вкладку семинара)
    sessionGapMin: 30,           // сеанс заканчивается после 30 мин без активности на страницах курсов
    cooldownHours: 24,           // не чаще одного появления за 24 ч в одном браузере (оба курса); «раз за сезон» нет
    delayMinSec: 40, delayMaxSec: 300,   // случайный момент внутри выигравшего сеанса: активное видимое время на страницах курсов
    maxWaitSec: 240,             // если безопасного момента или места нет так долго после назначенного момента — в этом сеансе не будет
    gestureQuietSec: 2.5,        // после касания / нажатия — не раньше чем через 2,5 с
    scrollQuietSec: 1.5,         // после прокрутки — не раньше чем через 1,5 с (страница должна «встать»)
    placeEverySec: 4,            // поиск свободного места — не чаще раза в 4 с
    scenarios: { peek: 0.45, run: 0.25, pause: 0.30 },   // веса сценариев (0 — сценарий выключен)
    heightWide: 128, heightPhone: 104, // рост объёмного персонажа, CSS px (ширина = рост × 220/290)
    sizeSteps: [1, 0.84, 0.7],   // если места мало — поменьше (доли роста); крупный предпочтительнее
    flatWide: 78, flatPhone: 62, // рост запасного плоского персонажа (ширина = рост × 140/180)
    artWaitSec: 15,              // сколько ждать кадры, прежде чем показать плоский вид
    peekShow: 0.68,              // какая доля роста видна при выглядывании снизу (шапка, лицо, первая криста; варежки — на краю)
    textMax: 0.04,               // объёмный вид у нижнего края экрана: какую долю места может занимать текст под ним
    sideShow: 0.62,              // какая доля ширины видна при выглядывании сбоку
    peekMs: 3400,                // сколько выглядывает (смотрит по сторонам, затем машет)
    pauseMs: 3400,               // сколько переводит дух
    runSecWide: 4.2, runSecPhone: 2.4,   // перебег через экран
    walkMs: 650,                 // выход к краю и уход
    focusHoldMs: 9000,           // фокус с клавиатуры удерживает митохондрию не дольше
    reactionMs: 2400, reactionPerCharMs: 22,   // облачко с репликой: база + на каждый символ
    // клавиатура (приёмка 26.11.2026): персонаж — обычная кнопка в последовательности Tab; первый Tab больше не перехватывается
    phrases: [                   // вес 2 у основной реплики — она встречается чаще (≈40 %)
      { text: 'Не мешайте! Я пытаюсь обеспечить вас энергией до зачёта!', weight: 2, face: 'annoyed' },
      { text: 'АТФ сама себя не синтезирует!', weight: 1, face: 'determined' },
      { text: 'У меня и так высокая нагрузка перед сессией!', weight: 1, face: 'tired' },
      { text: 'Работаю без выходных, между прочим.', weight: 1, face: 'proud' }
    ],
    blockWhenOtherEventsActive: true,   // не во время Гринча, «Замёрзшего семинара», «Снежного шара» и других событий координатора
    respectQuiet: true,          // не раньше общего интервала тишины (eventQuietMin, 15 мин) после другого события
    quietAfter: true             // и сама задаёт этот интервал другим событиям (как все пасхалки)
  };
  var LINES = { label: 'Митохондрия в новогодней шапочке' };

  /* ---------- локальный режим проверки ---------- */

  var LOCAL = false, DEMO = false, TEST = false, SEED = null, P_OVR = null, DELAY_OVR = null, FAULT = null;   // опубликованная сборка: без демо-режима и параметров адреса
  var CF = MITO_CONFIG;
  if (!CF.enabled) return;
  var E = null, phase = 'idle', lastEnd = null, stats = { shown: 0, clicked: 0 };   // E — идущий показ
  var diagLog = [];
  function diag(what) { diagLog.push({ t: new Date().toISOString().slice(11, 19), what: what }); if (diagLog.length > 50) diagLog.shift(); }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = SEED !== null ? mulberry(SEED) : Math.random;
  function rnd(a, b) { return a + R() * (b - a); }
  function pick(list) { return list[Math.floor(R() * list.length)]; }
  var PROB = Math.max(0, Math.min(1, P_OVR !== null ? P_OVR : CF.probability));
  function mq(q) { try { return !!(W.matchMedia && W.matchMedia(q).matches); } catch (e) { return false; } }
  function reduced() { return C.reducedMotion() || mq('(prefers-reduced-motion: reduce)'); }

  /* =====================================================================
     1. Хранилище: только метки времени (рабочие, тестовые и демо-ключи раздельны). Без localStorage — автоматического показа нет.
     ===================================================================== */
  var KEY = DEMO ? 'edu-mito-demo:v1' : TEST ? 'edu-mito-test:v1' : 'edu-mito:v1';
  var STORE = null;
  try { var s0 = W.localStorage; s0.setItem('__edu_mt', '1'); s0.removeItem('__edu_mt'); STORE = s0; } catch (e) { STORE = null; }
  function read() {
    var st = null; try { st = JSON.parse(STORE.getItem(KEY) || 'null'); } catch (e) { st = null; }
    if (!st || st.v !== 1 || typeof st.last !== 'number' || !isFinite(st.last)) st = { v: 1, last: 0, n: 0, sess: null };
    if (st.last > Date.now() + 6e4) st.last = Date.now();   // часы переводили назад: не блокировать дольше суток
    var s = st.sess; if (s && !(typeof s.seen === 'number' && typeof s.acc === 'number')) st.sess = null;
    return st;
  }
  function write(st) { try { STORE.setItem(KEY, JSON.stringify(st)); } catch (e) { diag('запись не удалась'); } }
  var LOCKS = !!(STORE && W.navigator && navigator.locks && navigator.locks.request);
  var chain = Promise.resolve();
  function update(fn) {   // чтение-изменение-запись; между вкладками — под Web Lock, где он есть
    var run = function () { var st = read(), out = fn(st); if (out) write(out); return out || st; };
    var p = chain.then(function () { return LOCKS ? navigator.locks.request('edu-mito', run) : run(); });
    chain = p.catch(function () { /* следующая операция всё равно выполнится */ });
    return p;
  }
  function blocked(st, now) { return st.last && now - st.last < CF.cooldownHours * 3600000 ? 'cooldown' : ''; }

  /* =====================================================================
     2. Присутствие, жесты и безопасный момент
     ===================================================================== */
  var lastAct = Date.now(), lastGesture = 0, lastScroll = 0, pointerDown = false;
  var S = C.scope ? C.scope() : null;   // таймеры и обработчики модуля — только пока оформление включено (IA-04)
  function listen(t, n, f, o) { if (S) S.listen(t, n, f, o); else t.addEventListener(n, f, o); }
  ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { listen(D, t, function (e) { if (E && E.btn && E.btn.contains(e.target)) return; lastAct = lastGesture = Date.now(); pointerDown = true; }, { capture: true, passive: true }); });
  ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup'].forEach(function (t) { listen(D, t, function () { pointerDown = false; lastGesture = Date.now(); }, { capture: true, passive: true }); });
  listen(D, 'keydown', function () { lastAct = Date.now(); }, { capture: true, passive: true });
  listen(W, 'scroll', function () { lastAct = lastScroll = Date.now(); if (E) onScroll(); }, { capture: true, passive: true });
  listen(W, 'wheel', function () { lastAct = lastScroll = Date.now(); }, { capture: true, passive: true });
  function isField(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
    return el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit|reset|color|file|image)$/i.test(el.type || '');
  }
  function shown(el) { if (!el || !el.getClientRects().length) return false; var cs = getComputedStyle(el); return cs.visibility !== 'hidden' && +cs.opacity > 0.05; }
  var QUIZ_PAGE = C.quizPage ? C.quizPage() : /^seminar-12(?:-route)?(?:\.html)?$/.test(C.pageName());
  function grinchPending() {   // сюжет Гринча идёт или вот-вот начнётся — не вмешиваться (как у «Замёрзшего семинара»)
    if (!C.features.grinch) return false;
    var sid = C.seasonId();
    for (var c of ['bio', 'mb']) {
      try { var g = JSON.parse(W.localStorage.getItem('edu-grinch:v1:' + c + ':' + sid) || 'null'); if (g && g.quiz) return true; } catch (e) { /* нет */ }
    }
    if (!QUIZ_PAGE) return false;
    var G = WT.grinch; if (!G) return true;
    var s = G.state(); if (s.dead) return false;
    if (s.open || s.quiz) return true;
    return (s.due - s.acc) < ((WT.config && WT.config.eventQuietMin) || 15) * 60 + 3 * 60;
  }
  function unsafe() {   // '' — момент безопасен; иначе причина (для диагностики)
    var now = Date.now();
    if (!C.on()) return 'оформление выключено';
    if (D.hidden) return 'вкладка скрыта';
    if (D.readyState !== 'complete') return 'страница загружается';
    if (C.paused() || D.fullscreenElement || D.webkitFullscreenElement) return 'полноэкранный режим';
    if (CF.blockWhenOtherEventsActive) {
      if (C.events.current && C.events.current !== 'mitochondria') return 'идёт событие: ' + C.events.current;
      var l = C.events.lease(); if (l && l.name !== 'mitochondria') return 'событие в другой вкладке: ' + l.name;
      if (C.snowModeOn && C.snowModeOn()) return 'снежный шар';
      if (grinchPending()) return 'сюжет Гринча';
    }
    if (CF.respectQuiet && C.events.quietLeft('mitochondria') > 0) return 'интервал тишины';
    try { if (WT.stats && WT.stats().sleigh) return 'едут сани'; } catch (e) { /* нет */ }
    var dlg = D.querySelector('dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"]');
    if (dlg && shown(dlg)) return 'открыт диалог';
    if (isField(D.activeElement)) return 'фокус в поле ввода';
    if (pointerDown) return 'палец или кнопка мыши нажаты';
    if (now - lastGesture < CF.gestureQuietSec * 1000) return 'только что был жест';
    if (now - lastScroll < CF.scrollQuietSec * 1000) return 'идёт прокрутка';
    try { var sel = W.getSelection && W.getSelection(); if (sel && !sel.isCollapsed && String(sel).trim()) return 'выделен текст'; } catch (e) { /* нет */ }
    return '';
  }

  /* =====================================================================
     3. Безопасные зоны: снимок того, что сейчас на экране
        hard — то, что нельзя перекрывать никогда: кнопки, ссылки, поля, вкладки, варианты ответов, элементы управления,
               научные схемы и рисунки (svg, canvas, img, figure, table, формулы), фиксированные панели, декор темы;
        text — строки текста (точные прямоугольники строк);  cards — карточки и панели (фон или рамка).
     ===================================================================== */
  var HARD = 'a[href],button,input,select,textarea,label,summary,details>summary,[role=button],[role=tab],[role=tablist],[role=link],[role=slider],' +
    '[role=checkbox],[role=radio],[role=option],[role=menuitem],[role=switch],[role=spinbutton],[role=listbox],[role=combobox],[tabindex]:not([tabindex="-1"]),' +
    '[contenteditable=""],[contenteditable=true],[onclick],[draggable=true],svg,canvas,img,video,audio,picture,figure,iframe,object,embed,math,table,.katex,.MathJax,mjx-container';
  function vp() { var v = W.visualViewport; return { w: D.documentElement.clientWidth || W.innerWidth, h: v ? Math.min(W.innerHeight, v.height + v.offsetTop) : W.innerHeight }; }
  function hit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function area(a, b) { var w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); return w > 0 && h > 0 ? w * h : 0; }
  function R4(r) { return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  function scan() {
    var V = vp(), view = { x: 0, y: 0, w: V.w, h: V.h }, hard = [], text = [], cards = [], overlay = null;
    var mine = function (el) { return el.closest && (el.closest('.mt-root') || el.closest('.mt-demo') || el.closest('.mt-zones') || el.closest('.mt-demo-view')); };
    var all = D.body ? D.body.getElementsByTagName('*') : [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.classList && (el.classList.contains('mt-root') || el.classList.contains('wt-canvas'))) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < 0 || r.top > V.h || r.right < 0 || r.left > V.w) continue;
      if (mine(el)) { if (el.classList.contains('mt-demo')) hard.push(R4(r)); continue; }
      var big = r.width >= 140 && r.height >= 44, cs = null;
      if (el.matches(HARD)) { cs = getComputedStyle(el); if (cs.visibility !== 'hidden' && +cs.opacity > 0.02) hard.push(R4(r)); continue; }
      if (el.closest('svg')) continue;
      cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        if (cs.pointerEvents !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05) {
          if (r.width * r.height > V.w * V.h * 0.5 && cs.position === 'fixed') overlay = el.className || el.tagName;
          else hard.push(R4(r));
        }
        continue;
      }
      if (big && !(r.width > V.w * 0.96 && r.height > V.h * 0.96)) {
        var bg = cs.backgroundColor, hasBg = bg && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(bg);
        var bw = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none';
        if ((hasBg || bw || cs.boxShadow !== 'none') && cs.display !== 'inline') cards.push(R4(r));
      }
    }
    // строки текста
    if (D.createTreeWalker && D.createRange) {
      var tw = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT, null), n, rg = D.createRange(), cache = new Map();
      while ((n = tw.nextNode())) {
        if (!/\S/.test(n.nodeValue)) continue;
        var p = n.parentElement; if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(p.tagName)) continue;
        var ok = cache.get(p);
        if (ok === undefined) { var pr = p.getBoundingClientRect(); ok = pr.width > 0 && pr.bottom >= 0 && pr.top <= V.h && pr.right >= 0 && pr.left <= V.w && !mine(p) && !p.closest('svg'); cache.set(p, ok); }
        if (!ok) continue;
        rg.selectNodeContents(n);
        var rs = rg.getClientRects();
        for (var j = 0; j < rs.length; j++) if (rs[j].width > 1 && hit(R4(rs[j]), view)) text.push(R4(rs[j]));
      }
    }
    return { V: V, hard: hard, text: text, cards: cards, overlay: overlay };
  }
  function inflate(r, p) { return { x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p }; }
  function judge(sn, r, allowText) {   // null — нельзя; иначе штраф (меньше — лучше)
    var V = sn.V;
    if (r.x < 2 || r.y < 36 || r.x + r.w > V.w - 2 || r.y + r.h > V.h + 0.5) return null;
    var big = inflate(r, 8), i, pen = 0;
    for (i = 0; i < sn.hard.length; i++) if (hit(big, sn.hard[i])) return null;
    var tr = inflate(r, 4), ta = 0;
    for (i = 0; i < sn.text.length; i++) ta += area(tr, sn.text[i]);
    if (ta > 0 && !allowText) return null;
    judge.txt = ta / (r.w * r.h);
    if (is3() && allowText !== 'run' && judge.txt > CF.textMax) return null;   // крупный персонаж: у нижнего края — не поверх строк
    pen += ta / (r.w * r.h) * 4;
    for (i = 0; i < sn.cards.length; i++) pen += area(r, sn.cards[i]) / (r.w * r.h) * 0.6;
    var cx = (r.x + r.w / 2) / V.w; pen += (0.5 - Math.abs(cx - 0.5)) * 0.8;   // ближе к краям — лучше, центр текста — хуже
    return pen;
  }
  function freeSegs(sn, y, h, W0) {   // свободные от препятствий отрезки горизонтальной полосы [y, y + h]
    var band = { x: -1e4, y: y - 8, w: 2e4, h: h + 16 }, bl = [], out = [], cur = 0;
    sn.hard.forEach(function (r) { if (hit(band, r)) bl.push([r.x - 8, r.x + r.w + 8]); });
    bl.sort(function (p, q) { return p[0] - q[0]; });
    bl.forEach(function (iv) { if (iv[0] > cur) out.push([cur, Math.min(iv[0], W0)]); cur = Math.max(cur, iv[1]); });
    if (cur < W0) out.push([cur, W0]);
    return out.filter(function (sg) { return sg[1] - sg[0] > 0; });
  }
  function tf(x, y, r) { return 'translate(' + (+x).toFixed(1) + 'px,' + (+y).toFixed(1) + 'px) rotate(' + (r || 0) + 'deg)'; }
  function dims(V, k) {
    var ph = V.w < 640, H = is3() ? Math.round((ph ? CF.heightPhone : CF.heightWide) * (k || 1)) : ph ? CF.flatPhone : CF.flatWide;
    return { H: H, S: Math.round(is3() ? H * BOX[2] / BOX[3] : H * 140 / 180) };
  }
  // кандидаты мест по сценариям; у каждого — видимый прямоугольник, «окно» (за краем которого персонаж прячется) и траектория
  function candidates(sn, sc) {   // все размеры сразу; меньший — со штрафом
    if (!is3()) return candidatesOf(sn, sc, 1);
    return CF.sizeSteps.reduce(function (o, k) { return o.concat(candidatesOf(sn, sc, k)); }, []).sort(function (a, b) { return a.pen - b.pen; });
  }
  function candidatesOf(sn, sc, k) {
    var V = sn.V, d = dims(V, k), S = d.S, H = d.H, out = [], x, y, i, r, pen, view = { x: 0, y: 0, w: V.w, h: V.h };
    var push = function (pl, rect, allowText, bonus) { var p = judge(sn, rect, allowText); if (p !== null) { pl.txt = judge.txt; pl.pen = p + (bonus || 0) + R() * 0.25 + (1 - k) * 1.1; pl.rect = rect; pl.S = S; pl.H = H; out.push(pl); } };
    if (sc === 'peek') {
      var hp = H * (is3() ? CF.peekShow : 0.6), sw = S * CF.sideShow, tilt = is3() ? Math.round(H * 0.11) : 0;   // tilt — запас на наклон
      for (x = 8; x <= V.w - S - 8; x += 18)   // снизу экрана
        push({ kind: 'peekB', x: x, y: V.h - hp, clip: view, hid: tf(0, hp + 8), show: tf(0, 0) }, { x: x, y: V.h - hp, w: S, h: hp }, true, 0.3);
      for (y = 60; y <= V.h - H - 8; y += 22) {   // сбоку экрана (широкие поля)
        push({ kind: 'peekR', x: V.w - sw, y: y, clip: view, hid: tf(sw + 8, 0), show: tf(0, 0, -9) }, { x: V.w - sw - tilt, y: y, w: sw - 2 + tilt, h: H }, false);
        push({ kind: 'peekL', x: sw - S, y: y, clip: view, hid: tf(-sw - 8, 0), show: tf(0, 0, 9) }, { x: 2, y: y, w: sw - 2 + tilt, h: H }, false);
      }
      sn.cards.forEach(function (c) {   // из-за верхнего края карточки
        var top = c.y;
        if (top < hp + 44 || top > V.h - 20) return;
        for (x = Math.max(c.x + 10, 4); x <= Math.min(c.x + c.w - S - 10, V.w - S - 4); x += 18)
          push({ kind: 'peekCard', x: x, y: top - hp, clip: { x: 0, y: 0, w: V.w, h: top }, hid: tf(0, hp + 8), show: tf(0, 0) }, { x: x, y: top - hp, w: S, h: hp }, false, -0.2);
        if (c.x >= sw + 14) for (y = Math.max(c.y + 6, 44); y <= Math.min(c.y + c.h - H - 6, V.h - H - 6); y += 22)   // из-за левого края
          push({ kind: 'peekCardL', x: c.x - sw, y: y, clip: { x: 0, y: 0, w: c.x, h: V.h }, hid: tf(sw + 8, 0), show: tf(0, 0, -9) }, { x: c.x - sw - tilt, y: y, w: sw + tilt, h: H }, false, -0.2);
        if (V.w - (c.x + c.w) >= sw + 14) for (y = Math.max(c.y + 6, 44); y <= Math.min(c.y + c.h - H - 6, V.h - H - 6); y += 22)   // из-за правого края
          push({ kind: 'peekCardR', x: c.x + c.w - (S - sw), y: y, clip: { x: c.x + c.w, y: 0, w: V.w - c.x - c.w, h: V.h }, hid: tf(-sw - 8, 0), show: tf(0, 0, 9) }, { x: c.x + c.w, y: y, w: sw + tilt, h: H }, false, -0.2);
      });
    } else if (sc === 'run') {
      // 1) полоса без текста и препятствий во всю ширину — вбегает из-за одного края экрана, убегает за другой;
      // 2) свободный отрезок у нижнего края (между кнопками, схемами и панелями): выбегает из-за бокового края или выскакивает
      //    из-за нижнего, в конце убегает за боковой край или «ныряет» за нижний
      for (y = 56; y <= V.h - H - 6; y += 6) { r = { x: 2, y: y, w: V.w - 4, h: H }; if (judge(sn, r, false) !== null) push({ kind: 'runBand', y: y, a: 0, b: V.w }, r, false, -0.3); }
      var yb = V.h - H - 2, minLen = Math.max(S * 3.2, Math.min(V.w * 0.45, 420));
      freeSegs(sn, yb, H, V.w).forEach(function (sg) { if (sg[1] - sg[0] >= minLen) push({ kind: 'runB', y: yb, a: sg[0], b: sg[1] }, { x: Math.max(sg[0], 2), y: yb, w: Math.min(sg[1], V.w - 2) - Math.max(sg[0], 2), h: H }, 'run', 0.2 - (sg[1] - sg[0]) / V.w * 0.3); });
      out.forEach(function (pl) {
        pl.dir = R() < 0.5 ? 1 : -1; pl.x = 0; pl.clip = view;
        var edgeA = pl.a <= 2, edgeB = pl.b >= V.w - 2, inS = pl.dir > 0 ? edgeA : edgeB, outS = pl.dir > 0 ? edgeB : edgeA;
        pl.run = { inSide: inS, outSide: outS, xs: pl.dir > 0 ? (inS ? -S - 10 : pl.a + 4) : (inS ? V.w + 10 : pl.b - S - 4),
          xe: pl.dir > 0 ? (outS ? V.w + 10 : pl.b - S - 4) : (outS ? -S - 10 : pl.a + 4), dip: H + 8 };
      });
    } else if (sc === 'pause') {
      var reach = Math.min(Math.max(V.w * 0.2, S + 20), 260);
      for (x = 10; x <= reach; x += 16) {   // у нижнего края экрана: выходит сбоку, стоит, уходит
        push({ kind: 'standBL', x: x, y: V.h - H - 2, clip: view, hid: tf(-x - S - 10, 0), show: tf(0, 0), walk: true }, { x: 2, y: V.h - H - 2, w: x + S - 2, h: H }, true, 0.2);
        var xr = V.w - S - x;
        push({ kind: 'standBR', x: xr, y: V.h - H - 2, clip: view, hid: tf(V.w - xr + 10, 0), show: tf(0, 0), walk: true }, { x: xr, y: V.h - H - 2, w: V.w - xr - 2, h: H }, true, 0.2);
      }
      for (x = 8; x <= V.w - S - 8; x += 18)   // поднимается из-за нижнего края экрана во весь рост
        push({ kind: 'standB', x: x, y: V.h - H - 2, clip: view, hid: tf(0, H + 8), show: tf(0, 0) }, { x: x, y: V.h - H - 2, w: S, h: H }, true, 0.35);
      sn.cards.forEach(function (c) {   // встаёт из-за карточки на её верхний край
        var top = c.y;
        if (top < H + 44 || top > V.h - 10) return;
        for (x = Math.max(c.x + 10, 4); x <= Math.min(c.x + c.w - S - 10, V.w - S - 4); x += 18)
          push({ kind: 'standCard', x: x, y: top - H, clip: { x: 0, y: 0, w: V.w, h: top }, hid: tf(0, H + 8), show: tf(0, 0) }, { x: x, y: top - H, w: S, h: H }, false, -0.2);
      });
    }
    out.sort(function (a, b) { return a.pen - b.pen; });
    return out;
  }
  function choose(want, opt) {
    opt = opt || {};
    var sn = scan();
    if (sn.overlay && !opt.force) return { why: 'полноэкранный слой: ' + sn.overlay };
    var w = CF.scenarios, order = [];
    if (want) order.push(want);
    var pool = ['peek', 'run', 'pause'].filter(function (s) { return (w[s] || 0) > 0 && s !== want; });
    if (!want) {   // взвешенный случайный выбор, затем остальные — запасными
      var tot = pool.reduce(function (a, s) { return a + w[s]; }, 0), u = R() * tot;
      for (var i = 0; i < pool.length; i++) { u -= w[pool[i]]; if (u <= 0) { order.push(pool[i]); pool.splice(i, 1); break; } }
    }
    if (!opt.only) order = order.concat(pool);
    if (reduced()) order = order.filter(function (s) { return s !== 'run'; });   // без перебежки при prefers-reduced-motion
    for (var k = 0; k < order.length; k++) {
      var cs = candidates(sn, order[k]); if (opt.kind) cs = cs.filter(function (c) { return c.kind === opt.kind; });
      if (cs.length) { var top = cs.slice(0, Math.min(4, cs.length)), pl = pick(top); pl.sc = order[k]; pl.sn = sn; return { pl: pl }; }
    }
    return { why: 'нет свободного места' };
  }

  /* =====================================================================
     3а. Объёмный персонаж (v2.0): готовые кадры winter-mitochondria/*.webp. Скачиваются только у выигравшего сеанса, прямо перед показом:
         base — все движения, r1…r4 — по одной ленте на реплику (берётся только выбранная). Не загрузились, экономия трафика, file:// без
         файлов — прежний плоский персонаж (MASCOT), событие не срывается.
         Кадр 280×336; BOX — «тело» внутри кадра (по нему считаются место, нажатие и рост), кадр выступает за него.
     ===================================================================== */
  var ART_V = '?v=20261222', CELL = [280, 336], BOX = [30, 34, 220, 290], UNIT = 101.8;   // UNIT — пикселей кадра на единицу модели
  var COLS = { base: 9, r1: 6, r2: 6, r3: 6, r4: 6 };
  var CLIPS = { wave: ['base', 0, 12, 16], look: ['base', 12, 16, 10], run: ['base', 28, 12, 30], stop: ['base', 40, 6, 18], pant: ['base', 46, 12, 12],
    hop: ['base', 58, 10, 20], gripL: ['base', 68, 1, 1], gripR: ['base', 69, 1, 1], r1: ['r1', 0, 10, 12], r2: ['r2', 0, 12, 15], r3: ['r3', 0, 12, 10], r4: ['r4', 0, 12, 10] };   // лента, первый кадр, кадров, кадров в секунду
  var ART = { st: 'none', img: {}, at: 0, next: -1 }, KEEP = false;
  function artPath(n) { return C.base + 'winter-mitochondria/' + n + '.webp' + ART_V; }
  function loadArt(names) {
    ART.st = 'loading'; ART.at = Date.now();
    var im = {}, my = ART.at;
    return Promise.all(names.map(function (n) {
      return new Promise(function (ok, no) { var i = im[n] = new Image(); i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(ok, ok); }; i.onerror = no; i.src = artPath(n); });
    })).then(function () { if (ART.at === my && ART.st === 'loading') { ART.img = im; ART.st = 'ok'; } }, function () { if (ART.at === my) { ART.st = 'fail'; diag('кадры не загрузились — плоский вид'); } });
  }
  function artReady() {   // true — можно показывать (объёмный вид или, при отказе, плоский)
    if (ART.st === 'ok' || ART.st === 'fail') return true;
    if (ART.st === 'loading') { if (Date.now() - ART.at < CF.artWaitSec * 1000) return false; ART.st = 'fail'; diag('кадры не успели — плоский вид'); return true; }
    var nc = W.navigator && navigator.connection;
    if (FAULT === 'art' || (nc && nc.saveData)) { ART.st = 'fail'; return true; }
    ART.next = pickPhrase(); loadArt(['base', 'r' + (ART.next + 1)]);
    return false;
  }
  function dropArt() { if (!DEMO && !KEEP) { ART.img = {}; ART.st = 'none'; ART.next = -1; } }   // память — сразу после показа
  function is3() { return ART.st === 'ok'; }

  function blit(cv, name, i) {
    var c = CLIPS[name], n = c[1] + i, im = ART.img[c[0]], g = cv.getContext('2d'); if (!im) return;
    g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = 'high';
    g.drawImage(im, (n % COLS[c[0]]) * CELL[0], Math.floor(n / COLS[c[0]]) * CELL[1], CELL[0], CELL[1], 0, 0, cv.width, cv.height);
  }
  function cellCanvas(cls, H) {
    var k = H / BOX[3], q = Math.min(k * Math.min(W.devicePixelRatio || 1, 3), 1), c = el('canvas', cls);
    c.width = Math.round(CELL[0] * q); c.height = Math.round(CELL[1] * q);
    c.style.cssText = 'width:' + (CELL[0] * k).toFixed(2) + 'px;height:' + (CELL[1] * k).toFixed(2) + 'px;left:' + (-BOX[0] * k).toFixed(2) + 'px;top:' + (-BOX[1] * k).toFixed(2) + 'px';
    return c;
  }
  function play(name, o) {   // o: rev — задом наперёд, once — остановиться на последнем кадре, then — следующий ролик, fps
    if (!E || !E.v3) return;
    o = o || {}; var c = CLIPS[name];
    if (E.clipN && E.clipN.name === name && !o.rev && !o.once && !E.clipN.once) return;
    E.clipN = { name: name, n: c[2], fps: o.fps || c[3], rev: !!o.rev, once: !!(o.once || o.then), then: o.then, t0: performance.now(), last: -1 };
    if (E.rm) { E.clipN.last = 0; blit(E.cv, name, { wave: 2, pant: 3 }[name] || 0); return; }
    draw3(performance.now());
  }
  function draw3(t) {
    var a = E.clipN; if (!a) return;
    var i = Math.floor((t - a.t0) / 1000 * a.fps); if (i < 0) i = 0;
    if (a.once && i >= a.n) { if (a.then) { play(a.then); return; } i = a.n - 1; } else i %= a.n;
    if (a.rev) i = a.n - 1 - i;
    if (i !== a.last) { a.last = i; blit(E.cv, a.name, i); }
  }

  /* ---------- частицы: снежная крошка, пар, искры, молекулы АТФ, капли (один маленький холст на время показа) ---------- */
  var SPR = null;
  function sprites() {
    if (SPR) return SPR;
    var mk = function (w, h, f) { var c = D.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
    var ball = function (g, x, y, r, a, b, c) { var q = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r); q.addColorStop(0, a); q.addColorStop(0.55, b); q.addColorStop(1, c); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };
    var soft = function (stops) { return function (g, w) { var q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); stops.forEach(function (s) { q.addColorStop(s[0], s[1]); }); g.fillStyle = q; g.fillRect(0, 0, w, w); }; };
    SPR = {
      snow: mk(24, 24, function (g) { ball(g, 12, 12, 10.5, '#fff', '#f3f8fd', '#a9c3dc'); }),
      steam: mk(64, 64, soft([[0, 'rgba(240,247,253,.95)'], [0.45, 'rgba(198,216,234,.62)'], [1, 'rgba(176,200,224,0)']])),
      spark: mk(48, 48, function (g) {
        soft([[0, 'rgba(255,196,60,.95)'], [0.35, 'rgba(255,160,30,.42)'], [1, 'rgba(255,140,20,0)']])(g, 48);
        g.fillStyle = '#FFF6CF'; g.beginPath(); for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4, r = i % 2 ? 3 : 17; g.lineTo(24 + Math.cos(a) * r, 24 + Math.sin(a) * r); } g.fill();
      }),
      atp: mk(108, 48, function (g) {   // АТФ: аденин (сине-фиолетовый), рибоза (зелёная), три фосфата (золотые)
        g.lineCap = 'round'; g.strokeStyle = '#8A5A12'; g.lineWidth = 4; g.beginPath(); g.moveTo(16, 24); g.lineTo(96, 24); g.stroke();
        ball(g, 16, 24, 14, '#CFC4FF', '#7C68E6', '#4634A6'); ball(g, 39, 24, 9.5, '#C9F5D6', '#3FBF74', '#1C7F49');
        [58, 76, 94].forEach(function (x) { ball(g, x, 24, 10.5, '#FFF7CC', '#FFC02E', '#D97B06'); });
      }),
      drop: mk(24, 32, function (g) { var q = g.createLinearGradient(0, 2, 0, 30); q.addColorStop(0, '#CBEBFF'); q.addColorStop(1, '#4AA5DE'); g.fillStyle = q; g.beginPath(); g.moveTo(12, 1); g.bezierCurveTo(14, 10, 22, 14, 22, 21); g.arc(12, 21, 10, 0, Math.PI); g.bezierCurveTo(2, 14, 10, 10, 12, 1); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(8.5, 20, 2.6, 0, 6.3); g.fill(); })
    };
    return SPR;
  }
  function fxInit() {
    var V = vp(), p = E.pl, H = p.H, x0 = 0, x1 = V.w, y0 = Math.max(0, p.y - H * 0.75), y1 = Math.min(V.h, p.y + H * 1.35);
    if (p.sc !== 'run' && !p.walk) { x0 = Math.max(0, p.x - H * 1.1); x1 = Math.min(V.w, p.x + p.S + H * 1.1); }
    var q = Math.min(W.devicePixelRatio || 1, 2), c = el('canvas', 'mt-fx');
    c.width = Math.max(1, Math.round((x1 - x0) * q)); c.height = Math.max(1, Math.round((y1 - y0) * q));
    c.style.cssText = 'left:' + x0 + 'px;top:' + y0 + 'px;width:' + (x1 - x0) + 'px;height:' + (y1 - y0) + 'px';
    E.root.insertBefore(c, E.bubble); E.fx = { c: c, g: c.getContext('2d'), q: q, x: x0, y: y0, P: [], clean: true, emit: null, acc: 0 };
  }
  function at3(ux, uy) {   // точка модели → координаты экрана
    var r = E.btn.getBoundingClientRect(), d = E.flip.classList.contains('is-l') ? -1 : 1;
    return [r.left + (CELL[0] / 2 - BOX[0] + ux * UNIT * d) / BOX[2] * r.width, r.top + (CELL[1] / 2 - (uy - 0.2) * UNIT - BOX[1]) / BOX[3] * r.height, d];
  }
  function puff(k, x, y, vx, vy, o) { if (E && E.fx && !E.rm && E.fx.P.length < 90) { var p = { k: k, x: x, y: y, vx: vx, vy: vy, t: 0, life: 0.8, r: 3, g: 0, rot: 0, vr: 0, grow: 0, drag: 0 }; for (var i in o) p[i] = o[i]; E.fx.P.push(p); } }
  function rr(a, b) { return a + Math.random() * (b - a); }
  function snowBurst(x, y, n, spread) { var H = E.pl.H; for (var i = 0; i < n; i++) puff('snow', x + rr(-spread, spread), y + rr(-2, 2), rr(-0.75, 0.75) * H, rr(-1.5, -0.45) * H, { g: 3.6 * H, r: rr(0.012, 0.032) * H, life: rr(0.5, 0.85) }); }
  function steam() { var p = at3(0.20, -0.05), H = E.pl.H; puff('steam', p[0], p[1], p[2] * rr(0.55, 0.75) * H, rr(-0.06, 0.02) * H, { r: 0.045 * H, grow: 0.17 * H, life: 1.4, drag: 1.1, g: -0.10 * H }); }
  function sparks(n, m) {   // n искр и m молекул АТФ
    var c = at3(0, 0.05), H = E.pl.H, i, a, v;
    for (i = 0; i < n; i++) { a = rr(0, 6.28); v = rr(0.5, 1.25) * H; puff('spark', c[0] + Math.cos(a) * 0.26 * H, c[1] + Math.sin(a) * 0.32 * H, Math.cos(a) * v, Math.sin(a) * v - 0.35 * H, { r: rr(0.028, 0.062) * H, life: rr(0.6, 1.15), drag: 1.7, g: 0.45 * H, vr: rr(-3, 3) }); }
    for (i = 0; i < m; i++) { a = -Math.PI / 2 + (m > 1 ? (i / (m - 1) - 0.5) * 2.7 : rr(-1.1, 1.1)) + rr(-0.12, 0.12); v = rr(0.85, 1.15) * H; puff('atp', c[0] + Math.cos(a) * 0.30 * H, c[1] + Math.sin(a) * 0.34 * H, Math.cos(a) * v, Math.sin(a) * v, { r: 0.105 * H, life: rr(1.35, 1.7), drag: 1.5, g: 0.35 * H, rot: rr(-0.6, 0.6), vr: rr(-2.2, 2.2) }); }
  }
  function halo(v) { if (E && E.haloEl) E.haloEl.style.opacity = E.rm ? Math.min(v, 0.5) : v; }
  function tick3(t) {
    if (!E || !E.v3 || E.rm) return;
    var my = E, dt = Math.min(0.05, Math.max(0, (t - (E.tPrev || t)) / 1000)); E.tPrev = t;
    draw3(t);
    var F = E.fx, a = E.clipN;
    if (F) {
      F.acc += dt;
      if (a && a.name === 'pant' && F.acc > 0.34) { F.acc = 0; steam(); }
      else if (a && a.name === 'run' && F.acc > 0.075) { F.acc = 0; var f = at3(-0.10, -1.26), H = E.pl.H; puff('snow', f[0], f[1], -f[2] * rr(0.25, 0.8) * H, rr(-0.75, -0.25) * H, { g: 2.6 * H, r: rr(0.010, 0.024) * H, life: rr(0.35, 0.6) }); }
      else if (a && a.name === 'r2' && F.acc > 0.42) { F.acc = 0; sparks(3, 1); }
      else if (a && a.name === 'r4' && F.acc > 0.5) { F.acc = 0; sparks(2, 0); }
      else if (a && a.name === 'r3' && F.acc > 0.7) { F.acc = 0; var s = at3(0.52, 0.62), h = E.pl.H; puff('drop', s[0], s[1], s[2] * rr(0.25, 0.5) * h, -0.45 * h, { g: 2.0 * h, r: 0.032 * h, life: 0.75 }); }
      if (F.P.length || !F.clean) {
        var g = F.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, F.c.width, F.c.height); F.clean = !F.P.length;
        F.P = F.P.filter(function (p) { p.t += dt; return p.t < p.life; });
        var S3 = sprites();
        F.P.forEach(function (p) {
          var k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.r += p.grow * dt;
          var u = p.t / p.life, im = S3[p.k], w = p.r * 2, al = u > 0.6 ? (1 - u) / 0.4 : 1; if (p.k === 'steam') al = Math.min(1, u * 5) * (1 - u) * 0.9;
          if (p.k === 'spark') w *= 1.5 * (0.75 + 0.25 * Math.sin(p.t * 22 + p.r * 9));
          if (p.k === 'atp') w *= 1.35 * Math.min(1, p.t * 6 + 0.2);
          g.globalAlpha = Math.max(0, al); g.setTransform(F.q, 0, 0, F.q, (p.x - F.x) * F.q, (p.y - F.y) * F.q); g.rotate(p.rot);
          var hh = w * im.height / im.width; g.drawImage(im, -w / 2, -hh / 2, w, hh);
        });
        g.globalAlpha = 1;
      }
    }
    if (E === my) E.raf = W.requestAnimationFrame(tick3);
  }
  function build3() {   // разметка объёмного персонажа внутри прежней кнопки
    var p = E.pl; E.v3 = true; E.btn.classList.add('mt-3d');
    if (/^(run|stand)/.test(p.kind) && p.kind !== 'standCard') { var sh = el('div', 'mt-sh'); E.flip.parentNode.insertBefore(sh, E.flip); }
    E.haloEl = el('div', 'mt-halo'); E.flip.appendChild(E.haloEl);
    E.cv = cellCanvas('mt-cv', p.H); E.flip.appendChild(E.cv);
    if (p.kind === 'peekB' || p.kind === 'peekCard') {   // варежки на краю — поверх карточки, поэтому отдельным слоем
      E.grip = ['gripL', 'gripR'].map(function (n) { var w = el('div', 'mt-grip'), c = cellCanvas('mt-cv', p.H); w.style.cssText = 'left:' + p.x + 'px;top:' + p.y + 'px'; w.appendChild(c); E.root.insertBefore(w, E.bubble); blit(c, n, 0); return w; });
    }
    if (!E.rm) { fxInit(); E.raf = W.requestAnimationFrame(tick3); }
  }
  function grips(l, r) { if (E && E.grip) { E.grip[0].classList.toggle('is-on', !!l); E.grip[1].classList.toggle('is-on', !!r); } }
  function ledge(ux) { var p = E.pl; return [p.x + (CELL[0] / 2 - BOX[0] + ux * UNIT) / BOX[2] * p.S, p.y + p.H * (p.sc === 'peek' ? CF.peekShow : 1)]; }

  // появление объёмного персонажа (бег — общий с плоским видом, см. begin)
  function enter3() {
    var my = E, pl = E.pl, ok = function () { return E === my && !my.reacted && my.step !== 'out'; };
    if (E.rm) {
      play(pl.sc === 'peek' ? 'wave' : 'pant'); grips(true, false); E.mover.style.transform = pl.show; E.mover.style.opacity = 0;
      move([{ transform: pl.show, opacity: 0 }, { transform: pl.show, opacity: 1 }], 380).then(function () { if (E === my) { E.step = 'show'; if (E.autoReact) later(react, 500); armExit(); } });
      return;
    }
    E.mover.style.transform = pl.hid;
    if (E.grip) {   // сначала варежки, потом шапка и глаза, потом вся — и машет
      var a = ledge(-0.5), b = ledge(0.5), mid = tf(0, pl.H * 0.17);
      play('look'); later(function () { grips(true, false); snowBurst(a[0], a[1], 5, pl.H * 0.05); }, 40); later(function () { grips(true, true); snowBurst(b[0], b[1], 5, pl.H * 0.05); }, 170);
      later(function () {
        if (!ok()) return;
        move([{ transform: pl.hid }, { transform: mid }], 360, 'cubic-bezier(.2,.9,.3,1.2)').then(function () {
          if (!ok()) return;
          E.step = 'show'; setCls(['mt-look']); if (E.autoReact) later(react, 350);
          later(function () {
            if (!ok() || E.hold) return;
            grips(true, false); setCls(['mt-armR-up', 'mt-wave'], ['mt-look']); play('wave'); snowBurst(b[0], b[1], 3, pl.H * 0.05);
            move([{ transform: mid }, { transform: pl.show }], 280, 'cubic-bezier(.2,.9,.3,1.35)');
          }, 1150);
          armExit();
        });
      }, 330);
      return;
    }
    if (pl.walk) {
      face(pl.kind === 'standBL' ? 1 : -1); setCls(['mt-run']); play('run', { fps: 26 });
      move([{ transform: pl.hid }, { transform: pl.show }], CF.walkMs, 'cubic-bezier(.25,.6,.45,1)').then(function () {
        if (!ok()) return;
        E.step = 'show'; setCls(['mt-pant', 'mt-armL-hip', 'mt-armR-hip'], ['mt-run']); play('stop', { then: 'pant' });
        var f = at3(0.25, -1.26); snowBurst(f[0], f[1], 7, pl.H * 0.08);
        if (E.autoReact) later(react, 500); armExit();
      });
      return;
    }
    if (pl.sc === 'peek') { face(/^peek(R|CardL)$/.test(pl.kind) ? -1 : 1); play('look'); setCls(['mt-look']); }   // сбоку: машущая рука — на видимой стороне
    else { play('pant'); var c = [pl.x + pl.S / 2, pl.y + pl.H]; if (pl.kind === 'standCard') snowBurst(c[0], c[1], 12, pl.S * 0.4); }
    move([{ transform: pl.hid }, { transform: pl.show }], 460, 'cubic-bezier(.2,.9,.3,1.15)').then(function () {
      if (!ok()) return;
      E.step = 'show';
      if (pl.sc === 'peek') later(function () { if (ok() && !E.hold) { play('wave'); setCls(['mt-armR-up', 'mt-wave'], ['mt-look']); } }, 1000);
      else setCls(['mt-pant', 'mt-armL-hip', 'mt-armR-hip']);
      if (E.autoReact) later(react, 500); armExit();
    });
  }
  function face(dir) { E.flip.classList.toggle('is-l', E.v3 ? dir < 0 : dir > 0); }
  function react3(idx) {   // подпрыгивает (шапка отрывается), внутри вспыхивает свет, затем жест реплики
    var my = E, pl = E.pl;
    if (E.rm) { play('r' + (idx + 1)); halo(0.6); return 0; }
    grips(false, false);
    if (pl.sc !== 'run') move([{ transform: E.mover.style.transform || pl.show }, { transform: pl.show }], 200, 'ease-out');
    play('hop', { then: 'r' + (idx + 1) });
    later(function () { if (E === my) { halo(1); sparks(idx === 2 ? 5 : 14, idx === 1 ? 5 : idx === 2 ? 0 : 3); } }, 210);
    later(function () { if (E === my) halo([0.5, 0.85, 0.25, 0.6][idx]); }, 900);
    return 260;
  }

  /* =====================================================================
     4. Появление, реакция, уход
     ===================================================================== */
  var CSS = '' +
    '.mt-pal{' + MASCOT.vars('light') + '}.mt-pal.mt-dark{' + MASCOT.vars('dark') + '}' +
    '.mt-root{position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:6;overflow:hidden;contain:strict}' +
    '.mt-clip{position:absolute;overflow:hidden;pointer-events:none}' +
    '.mt-mover{position:absolute;will-change:transform,opacity;transform-origin:50% 100%}' +
    '.mt-btn{all:unset;display:block;box-sizing:border-box;width:100%;height:100%;cursor:pointer;pointer-events:auto;-webkit-tap-highlight-color:transparent;touch-action:manipulation;border-radius:16px}' +
    // стили кнопок страниц (в т. ч. тёмной темы) не должны рисовать фон, рамку и отступы вокруг персонажа
    '.mt-root .mt-btn,.mt-root .mt-btn:hover,.mt-root .mt-btn:active,.mt-root .mt-btn:focus{background:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;' +
      'min-width:0!important;min-height:0!important;width:100%!important;height:100%!important;color:inherit!important;filter:none!important;transform:none!important;opacity:1!important;outline:none}' +
    '.mt-root .mt-btn:focus-visible{outline:3px solid #2563EB!important;outline-offset:2px!important}.mt-root.mt-dark .mt-btn:focus-visible{outline-color:#93C5FD!important}' +
    '.mt-pose,.mt-flip{width:100%;height:100%;transform-origin:50% 100%}.mt-flip.is-l{transform:scaleX(-1)}' +
    '.mt-svg{display:block;width:100%;height:100%;overflow:visible}' +
    // объёмный персонаж
    '.mt-cv,.mt-fx,.mt-halo,.mt-sh,.mt-grip{position:absolute;pointer-events:none;display:block;max-width:none!important;max-height:none!important}.mt-cv{will-change:contents}' +
    '.mt-3d .mt-pose,.mt-3d .mt-flip{position:relative}.mt-3d .mt-flip{transition:transform .14s ease-in-out}' +
    '.mt-3d.mt-run .mt-pose{animation:none}.mt-3d.mt-react .mt-pose{animation:mt-hop .56s linear}' +
    '@keyframes mt-hop{0%,16%{transform:none;animation-timing-function:cubic-bezier(.15,.7,.4,1)}44%{transform:translateY(-19%);animation-timing-function:cubic-bezier(.6,0,.85,.4)}70%,100%{transform:none}}' +
    '.mt-halo{left:-55%;right:-55%;top:-22%;bottom:-18%;opacity:0;transition:opacity .28s ease;background:radial-gradient(closest-side,rgba(255,190,60,.62),rgba(255,160,40,.26) 48%,rgba(255,150,30,0))}' +
    '.mt-sh{left:9%;width:80%;height:9%;bottom:-3.6%;background:radial-gradient(closest-side,rgba(30,45,70,.34),rgba(30,45,70,0))}.mt-dark .mt-sh{background:radial-gradient(closest-side,rgba(0,0,0,.6),rgba(0,0,0,0))}' +
    '.mt-grip{width:0;height:0;opacity:0;transform:translateY(9px);transition:transform .16s cubic-bezier(.2,.9,.3,1.5),opacity .09s}.mt-grip.is-on{opacity:1;transform:none}' +
    '.mt-svg .m-leg,.mt-svg .m-arms g,.mt-svg .m-pom,.mt-svg .m-lid,.mt-svg .m-pupil,.mt-svg .m-core,.mt-svg .m-puff,.mt-svg .m-sweat{transform-box:fill-box}' +
    '.mt-svg .m-leg{transform-origin:50% 0}.mt-svg .m-armL .m-arm-down{transform-origin:100% 0}.mt-svg .m-armR .m-arm-down{transform-origin:0 0}' +
    '.mt-svg .m-armR .m-arm-up{transform-origin:0 100%}.mt-svg .m-armL .m-arm-up{transform-origin:100% 100%}' +
    '.mt-svg .m-core{transform-origin:50% 100%}.mt-svg .m-pom{transform-origin:0 40%}' +
    '.mt-svg .m-lid{transform-origin:50% 0;transform:scaleY(0)}' +
    '.mt-svg .m-arm-up,.mt-svg .m-arm-hip,.mt-svg .m-br-angry,.mt-svg .m-br-tired,.mt-svg .m-br-proud,.mt-svg .m-mo-o,.mt-svg .m-mo-wavy,.mt-svg .m-mo-grin,.mt-svg .m-mo-pant{display:none}' +
    '.mt-svg .m-sweat,.mt-svg .m-puff{opacity:0}' +
    // позы рук
    '.mt-armR-up .m-armR .m-arm-down,.mt-armR-hip .m-armR .m-arm-down,.mt-armL-up .m-armL .m-arm-down,.mt-armL-hip .m-armL .m-arm-down{display:none}' +
    '.mt-armR-up .m-armR .m-arm-up,.mt-armR-hip .m-armR .m-arm-hip,.mt-armL-up .m-armL .m-arm-up,.mt-armL-hip .m-armL .m-arm-hip{display:inline}' +
    // лица
    '.mt-f-annoyed .m-br-soft,.mt-f-determined .m-br-soft,.mt-f-tired .m-br-soft,.mt-f-proud .m-br-soft{display:none}' +
    '.mt-f-annoyed .m-br-angry,.mt-f-determined .m-br-angry,.mt-f-tired .m-br-tired,.mt-f-proud .m-br-proud{display:inline}' +
    '.mt-f-annoyed .m-mo-smile,.mt-f-determined .m-mo-smile,.mt-f-tired .m-mo-smile,.mt-pant .m-mo-smile{display:none}' +
    '.mt-f-annoyed .m-mo-o,.mt-f-determined .m-mo-grin,.mt-f-tired .m-mo-wavy,.mt-pant:not([class*="mt-f-"]) .m-mo-pant{display:inline}' +
    '.mt-f-tired .m-lid{animation:none!important;transform:scaleY(.48)}.mt-f-tired .m-sweat{animation:mt-sweat 1.5s ease-in infinite}' +
    '.mt-f-proud .m-lid{animation:none!important;transform:scaleY(.28)}' +
    // анимации частей
    '@keyframes mt-blink{0%,91%,100%{transform:scaleY(0)}95%{transform:scaleY(1)}}.mt-btn .m-lid{animation:mt-blink 3.3s infinite}' +
    '@keyframes mt-look{0%,12%{transform:translate(0,0)}28%,48%{transform:translate(-2.6px,.3px)}62%,84%{transform:translate(2.2px,.3px)}100%{transform:translate(0,0)}}' +
    '.mt-look .m-pupil{animation:mt-look 2.4s ease-in-out infinite}' +
    '.mt-lookL .m-pupil{transform:translate(-2.4px,.3px)}.mt-lookR .m-pupil{transform:translate(2.4px,.3px)}' +
    '@keyframes mt-wave{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(18deg)}}.mt-wave .m-armR .m-arm-up{animation:mt-wave .42s ease-in-out infinite}' +
    '@keyframes mt-step{0%{transform:rotate(-24deg)}100%{transform:rotate(24deg)}}' +
    '.mt-run .m-legL,.mt-run .m-armR .m-arm-down{animation:mt-step .22s ease-in-out infinite alternate}' +
    '.mt-run .m-legR,.mt-run .m-armL .m-arm-down{animation:mt-step .22s ease-in-out infinite alternate-reverse}' +
    '@keyframes mt-bob{0%{transform:translateY(0)}100%{transform:translateY(-3px)}}.mt-run .mt-pose{animation:mt-bob .11s ease-in-out infinite alternate}' +
    '@keyframes mt-pom{0%{transform:rotate(-9deg)}100%{transform:rotate(11deg)}}.mt-btn .m-pom{animation:mt-pom 1.3s ease-in-out infinite alternate}.mt-run .m-pom{animation-duration:.22s}' +
    '@keyframes mt-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.035,.962)}}.mt-pant .m-core{animation:mt-breathe .78s ease-in-out infinite}' +
    '@keyframes mt-puff{0%{opacity:0;transform:translate(0,0) scale(.4)}25%{opacity:.9}100%{opacity:0;transform:translate(5px,-13px) scale(1.5)}}' +
    '.mt-pant .m-puff1{animation:mt-puff 1.56s ease-out infinite}.mt-pant .m-puff2{animation:mt-puff 1.56s ease-out .78s infinite}' +
    '@keyframes mt-sweat{0%{opacity:0;transform:translateY(-3px)}30%{opacity:1}100%{opacity:0;transform:translateY(8px)}}.mt-pant .m-sweat{animation:mt-sweat 1.5s ease-in infinite}' +
    '@keyframes mt-jump{0%{transform:translateY(0) rotate(0)}28%{transform:translateY(-11px) rotate(-6deg)}52%{transform:translateY(0) rotate(5deg)}72%{transform:translateY(-3px) rotate(-2deg)}100%{transform:none}}' +
    '.mt-react .mt-pose{animation:mt-jump .55s ease-out}' +
    '@keyframes mt-shake{0%,100%{transform:rotate(0)}25%{transform:rotate(-14deg)}75%{transform:rotate(10deg)}}.mt-f-annoyed .m-armR .m-arm-up{animation:mt-shake .5s ease-in-out 2}' +
    '@keyframes mt-flex{0%,100%{transform:rotate(0)}50%{transform:rotate(-16deg)}}.mt-f-determined .m-armR .m-arm-up{animation:mt-flex .6s ease-in-out 2}' +
    // облачко
    '.mt-bubble{position:absolute;left:0;top:0;box-sizing:border-box;max-width:min(250px,calc(100vw - 20px));padding:8px 12px;border-radius:14px;' +
      'background:#FFFDF8;color:#2A1A10;border:1.5px solid #E2A46C;box-shadow:0 6px 18px rgba(60,30,10,.18);' +
      'font:600 14px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;letter-spacing:0;text-align:left;pointer-events:none;' +
      'opacity:0;transform:translateY(5px) scale(.96);transform-origin:var(--tail,50%) 100%;transition:opacity .18s ease,transform .18s ease}' +
    '.mt-bubble.is-on{opacity:1;transform:none}.mt-bubble:empty{display:none}' +
    '.mt-bubble::after{content:"";position:absolute;left:var(--tail,50%);bottom:-6.5px;width:10px;height:10px;background:inherit;border:1.5px solid #E2A46C;border-top:0;border-left:0;transform:translateX(-50%) rotate(45deg)}' +
    '.mt-bubble.is-below{transform-origin:var(--tail,50%) 0}.mt-bubble.is-below::after{bottom:auto;top:-6.5px;transform:translateX(-50%) rotate(225deg)}' +
    '.mt-dark .mt-bubble{background:#1F2733;color:#F5EFE8;border-color:#C27A42;box-shadow:0 6px 18px rgba(0,0,0,.45)}.mt-dark .mt-bubble::after{border-color:#C27A42}' +
    '@media (prefers-reduced-motion:reduce){.mt-root *,.mt-demo-view *{animation:none!important;transition:opacity .2s!important}}' +
    '@media print{.mt-root,.mt-demo,.mt-demo-view{display:none!important}}';
  function injectCss() { if (D.getElementById('mt-css')) return; var s = D.createElement('style'); s.id = 'mt-css'; s.textContent = CSS; (D.head || D.documentElement).appendChild(s); }
  function el(tag, cls) { var e = D.createElement(tag); if (cls) e.className = cls; return e; }

  function setCls(add, rem) { if (!E) return; (rem || []).forEach(function (c) { E.btn.classList.remove(c); }); (add || []).forEach(function (c) { E.btn.classList.add(c); }); }
  function later(fn, ms) { var t = setTimeout(function () { if (E && E.timers) E.timers = E.timers.filter(function (x) { return x !== t; }); fn(); }, ms); if (E) E.timers.push(t); return t; }
  function move(frames, ms, easing) {
    if (!E) return Promise.resolve();
    if (E.anim) { try { E.anim.cancel(); } catch (e) { /* нет */ } }
    if (!E.mover.animate) { E.mover.style.transform = frames[frames.length - 1].transform || ''; if (frames[frames.length - 1].opacity !== undefined) E.mover.style.opacity = frames[frames.length - 1].opacity; return Promise.resolve(); }
    var a = E.mover.animate(frames, { duration: ms, easing: easing || 'ease', fill: 'forwards' }), my = E;
    E.anim = a;
    return new Promise(function (res) { a.onfinish = function () { if (my === E && E && E.anim === a) res(); }; a.oncancel = function () { /* прервано — продолжение не нужно */ }; });
  }
  function runSpeed(k) { var V = vp(); return V.w / ((V.w < 640 ? CF.runSecPhone : CF.runSecWide) * 1000) * (k || 1); }   // px/мс
  function runTo(list, k) {   // бег по ломаной: «выскочить»/«нырнуть» — по 230 мс, горизонталь — с постоянной скоростью
    var pts = list.map(function (t) { var m = /translate\((-?[\d.]+)px,(-?[\d.]+)px\)/.exec(t); return m ? [+m[1], +m[2]] : [0, 0]; });
    var seg = [], tot = 0, i;
    for (i = 1; i < pts.length; i++) { var d = pts[i][1] !== pts[i - 1][1] ? 230 / (k || 1) : Math.abs(pts[i][0] - pts[i - 1][0]) / runSpeed(k); seg.push(d); tot += d; }
    if (!tot) return Promise.resolve();
    var acc = 0, frames = [{ transform: list[0], offset: 0 }];
    for (i = 1; i < list.length; i++) { acc += seg[i - 1]; frames.push({ transform: list[i], offset: Math.min(1, acc / tot) }); }
    return move(frames, tot, 'linear');
  }
  function freeze() {   // остановить движение на текущем месте
    if (!E) return;
    var t = getComputedStyle(E.mover).transform, o = getComputedStyle(E.mover).opacity;
    if (E.anim) { try { E.anim.cancel(); } catch (e) { /* нет */ } E.anim = null; }
    E.mover.style.transform = t === 'none' ? '' : t; E.mover.style.opacity = o;
  }
  function begin(pl, opt) {
    opt = opt || {};
    injectCss();
    var root = el('div', 'mt-root mt-pal' + (C.isDark() ? ' mt-dark' : ''));
    var clip = el('div', 'mt-clip'), mover = el('div', 'mt-mover'), btn = el('button', 'mt-btn'), pose = el('div', 'mt-pose'), flip = el('div', 'mt-flip');
    btn.type = 'button'; btn.setAttribute('aria-label', LINES.label);   // обычный порядок фокуса (кнопка в конце страницы), Enter/Space — реплика
    clip.style.cssText = 'left:' + pl.clip.x + 'px;top:' + pl.clip.y + 'px;width:' + pl.clip.w + 'px;height:' + pl.clip.h + 'px';
    mover.style.cssText = 'width:' + pl.S + 'px;height:' + pl.H + 'px;left:' + (pl.x - pl.clip.x) + 'px;top:' + (pl.y - pl.clip.y) + 'px';
    if (!is3()) flip.innerHTML = MASCOT.svg({ cls: 'mt-svg' });
    var bubble = el('div', 'mt-bubble'); bubble.setAttribute('role', 'status'); bubble.setAttribute('aria-live', 'polite');
    pose.appendChild(flip); btn.appendChild(pose); mover.appendChild(btn); clip.appendChild(mover); root.appendChild(clip); root.appendChild(bubble);
    D.body.appendChild(root);
    E = { root: root, clip: clip, mover: mover, btn: btn, flip: flip, bubble: bubble, pl: pl, sc: pl.sc, step: 'in', timers: [], anim: null, reacted: false,
      t0: Date.now(), sy: W.scrollY, sx: W.scrollX, prevFocus: null, hold: false, demo: !!opt.demo, phrase: opt.phrase, autoReact: opt.autoReact };
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); react(); });
    btn.addEventListener('keydown', onBtnKey);
    btn.addEventListener('focus', function (e) { if (E) { if (e.relatedTarget && e.relatedTarget !== btn) E.prevFocus = e.relatedTarget; E.hold = true; holdOn(); } });   // откуда пришёл фокус — туда он вернётся при исчезновении
    btn.addEventListener('blur', function () { if (E) { E.hold = false; holdOff(); } });
    E.rm = reduced();
    if (typeof E.phrase !== 'number' && ART.next >= 0) E.phrase = ART.next;   // реплика выбрана заранее: загружена только её лента
    if (is3()) build3();
    phase = 'show'; stats.shown++;
    diag('появление: ' + pl.sc + ' / ' + pl.kind + (opt.demo ? ' (демо)' : ''));
    var my = E, rm = E.rm;
    if (pl.sc === 'run') {
      face(pl.dir); if (E.v3) { E.runFps = Math.max(22, Math.min(38, runSpeed() / (pl.H * 0.66) * 12)); play('run', { fps: E.runFps }); }
      setCls(['mt-run', pl.dir > 0 ? 'mt-lookR' : 'mt-lookL']);
      var rn = pl.run, fr = [];
      if (rn.inSide) fr.push(tf(rn.xs, 0)); else fr.push(tf(rn.xs, rn.dip), tf(rn.xs, 0));
      if (rn.outSide) fr.push(tf(rn.xe, 0)); else fr.push(tf(rn.xe, 0), tf(rn.xe, rn.dip));
      E.mover.style.transform = fr[0]; E.step = 'show';
      runTo(fr).then(function () { if (E === my) finish('ушла сама'); });
    } else if (E.v3) { enter3(); return; } else {
      E.mover.style.transform = rm ? pl.show : pl.hid;
      if (rm) E.mover.style.opacity = 0;
      var inMs = pl.walk ? CF.walkMs : 420;
      if (pl.walk) { setCls(['mt-run', pl.kind === 'standBL' ? 'mt-lookR' : 'mt-lookL']); if (pl.kind === 'standBR') flip.classList.add('is-l'); }
      var frames = rm ? [{ transform: pl.show, opacity: 0 }, { transform: pl.show, opacity: 1 }] : [{ transform: pl.hid }, { transform: pl.show }];
      move(frames, rm ? 380 : inMs, pl.walk ? 'cubic-bezier(.2,.7,.4,1)' : 'cubic-bezier(.2,.9,.3,1.15)').then(function () {
        if (E !== my) return;
        E.step = 'show';
        if (pl.sc === 'peek') { setCls(['mt-armR-up', 'mt-wave'], ['mt-run', 'mt-lookL', 'mt-lookR']); later(function () { setCls(['mt-look'], ['mt-wave', 'mt-armR-up']); }, 1300); }
        else { setCls(['mt-pant', 'mt-armL-hip', 'mt-armR-hip'], ['mt-run', 'mt-lookL', 'mt-lookR']); }
        if (E.autoReact) later(react, 500);
        armExit();
      });
    }
    if (E.autoReact && pl.sc === 'run') later(react, 700);
  }
  function showMs() { return E.pl.sc === 'peek' ? CF.peekMs : CF.pauseMs; }
  function armExit(ms) { if (!E || E.reacted || E.hold) return; clearTimeout(E.exitT); E.exitT = later(function () { leave(); }, ms || showMs()); }
  function holdOn() {   // фокус с клавиатуры: персонаж ждёт (не дольше focusHoldMs)
    clearTimeout(E.exitT); if (E.anim && E.pl.sc === 'run' && !E.reacted) { try { E.anim.pause(); } catch (e) { /* нет */ } play('stop', { then: 'pant' }); }
    clearTimeout(E.holdT); E.holdT = later(function () { leave(); }, CF.focusHoldMs);
  }
  function holdOff() {
    clearTimeout(E.holdT);
    if (E.reacted) return;
    if (E.anim && E.pl.sc === 'run') { try { E.anim.play(); } catch (e) { /* нет */ } play('run', { fps: E.runFps }); return; }
    if (E.step === 'show') armExit(1400);
  }
  function leave(fast) {   // уход без реакции (или после неё)
    if (!E || E.step === 'out') return;
    var my = E, pl = E.pl; E.step = 'out'; clearTimeout(E.exitT);
    setCls([], ['mt-wave', 'mt-look', 'mt-armR-up']); halo(0);
    var ms = fast ? 220 : (pl.walk ? CF.walkMs : 380);
    if (pl.sc === 'run') {
      freeze();
      var mt = getComputedStyle(E.mover).transform, M = new DOMMatrixReadOnly(mt === 'none' ? undefined : mt), rn = pl.run;
      var cur = tf(M.m41, M.m42), list = [cur];
      if (rn.outSide) list.push(tf(rn.xe, 0)); else { if (M.m42 < 1) list.push(tf(rn.xe, 0)); list.push(tf(rn.xe, rn.dip)); }
      setCls(['mt-run'], ['mt-pant']); if (fast || !E.reacted) play('run', { fps: 38 }); else play('stop', { rev: true, fps: 26, then: 'run' });
      runTo(list, fast ? 2.4 : 1.4).then(function () { if (E === my) finish(E.reacted ? 'нажали' : 'ушла сама'); });
      return;
    }
    freeze();
    if (E.rm) { move([{ opacity: +E.mover.style.opacity || 1 }, { opacity: 0 }], 300).then(function () { if (E === my) finish(E.reacted ? 'нажали' : 'ушла сама'); }); return; }
    if (pl.walk) { setCls(['mt-run', pl.kind === 'standBL' ? 'mt-lookL' : 'mt-lookR'], ['mt-pant', 'mt-armL-hip', 'mt-armR-hip']); if (E.v3) { face(pl.kind === 'standBL' ? -1 : 1); if (fast) play('run', { fps: 38 }); else play('stop', { rev: true, fps: 26, then: 'run' }); } else E.flip.classList.toggle('is-l', pl.kind === 'standBL'); }
    else if (E.v3) { play('look'); if (E.grip) { grips(true, true); later(function () { grips(false, false); }, Math.max(ms - 60, 60)); } }
    move([{ transform: E.mover.style.transform || pl.show }, { transform: pl.hid }], ms, pl.walk ? 'cubic-bezier(.5,0,.8,.6)' : 'cubic-bezier(.5,-.2,.8,.4)').then(function () { if (E === my) finish(E.reacted ? 'нажали' : 'ушла сама'); });
  }
  function pickPhrase() {
    var L = CF.phrases, tot = 0, i;
    for (i = 0; i < L.length; i++) tot += Math.max(0, L[i].weight || 0);
    var u = R() * tot;
    for (i = 0; i < L.length; i++) { u -= Math.max(0, L[i].weight || 0); if (u < 0) return i; }
    return 0;
  }
  function react() {
    if (!E || E.reacted || E.step === 'out') return;
    var my = E; E.reacted = true; stats.clicked++; clearTimeout(E.exitT); clearTimeout(E.holdT);
    freeze();
    var idx = typeof E.phrase === 'number' ? E.phrase : pickPhrase(), ph = CF.phrases[idx] || CF.phrases[0], wait = 0;
    E.said = idx;
    setCls(['mt-f-' + ph.face].concat(ph.face === 'annoyed' || ph.face === 'determined' ? ['mt-armR-up'] : ph.face === 'proud' ? ['mt-armL-hip', 'mt-armR-hip'] : []),
      ['mt-run', 'mt-wave', 'mt-look', 'mt-lookL', 'mt-lookR', 'mt-pant', 'mt-armL-hip', 'mt-armR-hip', 'mt-armR-up']);
    if (!E.rm) { setCls(['mt-react']); later(function () { setCls([], ['mt-react']); }, 600); }
    E.bubble.textContent = ph.text;
    if (E.v3) wait = react3(idx);
    placeBubble();
    if (wait) later(function () { if (E === my && my.step !== 'out') { placeBubble(); E.bubble.classList.add('is-on'); } }, wait);
    else W.requestAnimationFrame(function () { if (E === my) E.bubble.classList.add('is-on'); });
    diag('нажали: реплика ' + (idx + 1));
    later(function () {
      if (E !== my) return;
      E.bubble.classList.remove('is-on');
      later(function () { if (E === my) leave(); }, 200);
    }, wait + CF.reactionMs + ph.text.length * CF.reactionPerCharMs);
  }
  function placeBubble() {
    var b = E.bubble, m = E.btn.getBoundingClientRect(), V = vp();
    var vis = { x: m.left, y: Math.max(m.top, E.pl.clip.y), w: m.width, h: Math.min(m.bottom, E.pl.clip.y + E.pl.clip.h) - Math.max(m.top, E.pl.clip.y) };
    vis.x = Math.max(m.left, E.pl.clip.x); vis.w = Math.min(m.right, E.pl.clip.x + E.pl.clip.w) - vis.x;
    b.style.left = '0px'; b.style.top = '0px';
    var bw = b.offsetWidth, bh = b.offsetHeight, cx = vis.x + vis.w / 2;
    var x = Math.max(10, Math.min(V.w - bw - 10, cx - bw / 2)), y = vis.y - bh - 12, below = false;
    if (y < 8) { y = vis.y + vis.h + 12; below = true; }
    if (below && y + bh > V.h - 8) { y = Math.max(8, vis.y + 6); x = cx < V.w / 2 ? Math.min(V.w - bw - 10, vis.x + vis.w + 12) : Math.max(10, vis.x - bw - 12); }
    b.classList.toggle('is-below', below);
    b.style.left = Math.round(x) + 'px'; b.style.top = Math.round(y) + 'px';
    b.style.setProperty('--tail', Math.max(22, Math.min(bw - 22, cx - x)) + 'px');
  }
  function onBtnKey(e) {
    if (!E) return;
    if (e.key === 'Escape') { e.preventDefault(); restoreFocus(); leave(true); }
  }
  function restoreFocus() {
    if (!E) return;
    var p = E.prevFocus; E.prevFocus = null;
    if (D.activeElement === E.btn) {
      try { if (p && p !== D.body && D.contains(p)) p.focus({ preventScroll: true }); else E.btn.blur(); } catch (er) { E.btn.blur(); }
    }
  }
  function onScroll() {   // прокрутка: содержимое под персонажем меняется — он быстро прячется
    if (!E || E.step === 'out') return;
    if (Math.abs(W.scrollY - E.sy) > 28 || Math.abs(W.scrollX - E.sx) > 28) { if (E.reacted) E.bubble.classList.remove('is-on'); leave(true); }
  }
  function finish(why, failed) {
    if (!E) return;
    var x = E;
    x.timers.forEach(clearTimeout); x.timers = [];
    if (x.anim) { try { x.anim.cancel(); } catch (e) { /* нет */ } }
    if (D.activeElement === x.btn) restoreFocus();
    if (x.raf) W.cancelAnimationFrame(x.raf);
    if (x.root.parentNode) x.root.parentNode.removeChild(x.root);
    Array.prototype.forEach.call(x.root.querySelectorAll('canvas'), function (c) { c.width = c.height = 1; });
    if (x.v3) dropArt();
    E = null; phase = 'idle';
    lastEnd = { why: why, scenario: x.sc, kind: x.pl.kind, clicked: x.reacted, phrase: x.said, ms: Date.now() - x.t0 };
    diag('конец: ' + why);
    C.events.release('mitochondria', x.demo || !CF.quietAfter || failed ? { quiet: false } : undefined);   // несостоявшееся появление — без паузы
  }
  function hardStop(why) { if (E) finish(why); }
  listen(W, 'resize', function () { if (E && Date.now() - E.t0 > 150) hardStop('изменился размер окна'); });
  listen(W, 'orientationchange', function () { hardStop('поворот экрана'); });
  listen(D, 'visibilitychange', function () { if (D.hidden) hardStop('вкладка скрыта'); });
  listen(W, 'pagehide', function () { hardStop('уход со страницы'); });
  C.events.on('change', function () { if (E && (!C.on() || C.paused())) hardStop('оформление выключено или пауза'); });
  function syncDark() { if (E) E.root.classList.toggle('mt-dark', C.isDark()); var v = D.querySelector('.mt-demo-view'); if (v) v.classList.toggle('mt-dark-page', C.isDark()); }
  (function () {   // наблюдение за темой страницы — тоже только пока оформление включено
    var on = function () {
      var mo = W.MutationObserver ? new MutationObserver(syncDark) : null, mql = null;
      if (mo) mo.observe(D.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
      try { mql = W.matchMedia('(prefers-color-scheme: dark)'); mql.addEventListener('change', syncDark); } catch (e) { mql = null; }
      return function () { if (mo) mo.disconnect(); if (mql) { try { mql.removeEventListener('change', syncDark); } catch (e) { /* нет */ } } };
    };
    if (S) S.add(on); else on();
  })();

  /* =====================================================================
     5. Планировщик: сеанс, розыгрыш, случайный момент, частота
     ===================================================================== */
  var lastTick = Date.now(), busy = false, lastPlaceTry = 0, lastSkip = '';
  function present() { return !D.hidden && ((D.hasFocus && D.hasFocus()) || Date.now() - lastAct < 120000); }
  function tick() {
    var now = Date.now(), dt = Math.min(Math.max(now - lastTick, 0), 2000) / 1000; lastTick = now;
    if (E || busy || DEMO || !STORE) return;
    if (!C.on() || !present()) return;
    var want = false;
    update(function (st) {
      var s = st.sess, ch = false;
      if (!s || now - s.seen > CF.sessionGapMin * 60000 || s.seen > now + 6e4) { s = st.sess = { id: now.toString(36), seen: now, res: null, acc: 0, target: 0, done: false }; ch = true; }
      if (now - s.seen > 10000 || ch) { s.seen = now; ch = true; }
      if (!s.res) {
        var bl = blocked(st, now);
        if (bl) s.res = bl;
        else if (R() < PROB) { s.res = 'win'; s.target = DELAY_OVR !== null ? DELAY_OVR : CF.delayMinSec + R() * (CF.delayMaxSec - CF.delayMinSec); }
        else s.res = 'lose';
        ch = true; diag('розыгрыш сеанса: ' + s.res);
      }
      if (s.res === 'win' && !s.done) {
        s.acc = Math.min(s.acc + dt, 1e6); s.seen = now; ch = true;
        if (s.acc >= s.target + CF.maxWaitSec) { s.res = 'missed'; diag('безопасного момента не было — в этом сеансе не появится'); }
        else if (s.acc >= s.target) want = true;
      }
      return ch ? st : null;
    }).then(function () { if (want) tryStart(); }, function () { diag('хранилище недоступно'); });
  }
  function tryStart() {
    if (E || busy) return;
    var why = unsafe(); if (why) { if (why !== lastSkip) diag('ждём: ' + why); lastSkip = why; return; }
    if (Date.now() - lastPlaceTry < CF.placeEverySec * 1000) return;
    if (!artReady()) { lastSkip = 'кадры загружаются'; return; }
    lastPlaceTry = Date.now();
    var ch = choose(null); if (!ch.pl) { if (ch.why !== lastSkip) diag('ждём: ' + ch.why); lastSkip = ch.why; return; }
    busy = true;
    // RC3 (R-01): сначала общая блокировка события (одно на весь origin), затем свежая проверка частоты, момента и места,
    // затем монтаж; метка показа пишется ТОЛЬКО после успешного монтажа — несостоявшееся появление лимит не расходует.
    var no = function (why) { busy = false; C.events.release('mitochondria', { quiet: false }); if (why) diag(why); };
    acq('mitochondria', { ignoreQuiet: !CF.respectQuiet, onLost: function () { hardStop('прервано приоритетным событием'); } }).then(function (ok) {   // 18.12.2026: «Полночный салют» прерывает появление
      if (!ok) { busy = false; lastSkip = 'координатор занят'; return; }
      var st = read(), s = st.sess;
      if (!s || s.res !== 'win' || s.done || blocked(st, Date.now()) || unsafe()) { no(); return; }
      var again = choose(ch.pl.sc, { only: false });   // место — по свежему снимку (между поиском и стартом могла пройти доля секунды)
      if (!again.pl) { no('место исчезло'); return; }
      try { begin(again.pl); } catch (e) {
        diag('появление не удалось: ' + (e && e.message || e));
        if (E) finish('сбой монтажа', true); else C.events.release('mitochondria', { quiet: false });
        try { Array.prototype.forEach.call(D.querySelectorAll('.mt-root'), function (n) { n.remove(); }); } catch (x) { /* нет */ }
        busy = false; return;
      }
      if (!E) { busy = false; return; }
      update(function (st2) {
        var s2 = st2.sess; if (!s2 || s2.done) return null;
        st2.last = Date.now(); st2.n = (st2.n || 0) + 1; s2.done = true; s2.res = 'shown'; return st2;   // факт показа — после появления
      }).then(function () { busy = false; }, function () { busy = false; diag('хранилище недоступно'); });
    }, function () { busy = false; });
  }
  if (S) { S.every(tick, 2000); S.add(function () { lastTick = Date.now(); }); } else setInterval(tick, 2000);

  /* =====================================================================
     6. Демонстрация (только локально, ?mito-demo=1) и программный интерфейс для проверки
     ===================================================================== */
  function state() {
    var st = STORE ? read() : null;
    return {
      version: '2.0', art: ART.st, look: E ? (E.v3 ? '3d' : 'flat') : null, clip: E && E.clipN ? E.clipN.name : null, parts: E && E.fx ? E.fx.P.length : 0, local: LOCAL, demo: DEMO, test: TEST, key: KEY, store: !!STORE, phase: phase, prob: PROB,
      visible: E ? { scenario: E.sc, kind: E.pl.kind, step: E.step, reacted: E.reacted, rect: E.btn.getBoundingClientRect().toJSON(), focused: D.activeElement === E.btn, bubble: E.bubble.textContent } : null,
      last: st ? st.last : 0, count: st ? st.n : 0, session: st ? st.sess : null, lastEnd: lastEnd, lastSkip: lastSkip, stats: stats,
      unsafe: unsafe(), diag: diagLog.slice()
    };
  }
  var api = { state: state, config: CF, svg: function (o) { return MASCOT.svg(o); }, mascot: MASCOT };
  WT.mitochondria = api;

})();
