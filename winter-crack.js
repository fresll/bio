/* MAZUNIN / EDU — пасхалка «Царапины на стекле» v1.0.
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только зимней оболочкой (winter-theme.js) на страницах seminar-N.html и seminar-N-route.html обоих курсов, если оформление
   включено, флаг WINTER_FEATURES.iceCrack = true и у устройства есть сенсорный ввод. Без библиотек, звука, вибрации и телеметрии.

   Сценарий: студент листает страницу пальцем или пером — и за ним на «стекле» остаётся царапина, как от острой льдинки: борозда, сколы, ледяная
   пудра. Царапины держатся на экране (и на соседних страницах семинаров в этой вкладке), страница под ними листается и нажимается как обычно.
   После третьей от борозд идут волосяные трещинки. Четвёртая — экран трескается, лопается осколками с изображением страницы и осыпается;
   под ним — та же живая страница. Надписей и кнопок нет. Escape снимает всё сразу.

   Частота — решение владельца 22.12.2026: 20 % на сеанс, один раз за зимний сезон в браузере (общий счёт на оба курса).
   Где и когда — правила «Замёрзшего семинара»: classify, безопасный момент, координатор, 15 мин тишины, уменьшение движения. Перо разрешено.
   Снимок страницы для осколков строится в памяти этой вкладки, никуда не отправляется и сразу удаляется.
   localStorage 'edu-crack:v1' — время и сезон; sessionStorage 'edu-crack-live:v1' — незаконченные царапины этой вкладки.

   Опубликованная сборка: без демо-режима, режима проверки и параметров адреса. */
(function () {
  'use strict';
  var W = window, D = document;
  var WT = W.EDUWinter, C = WT && WT.ctx;
  function acq(n, o) { return C.events.acquire ? C.events.acquire(n, o) : Promise.resolve(false); }
  if (!C || W.__eduCrack) return;
  W.__eduCrack = true;

  var CRACK_CONFIG = {
    enabled: true, allowPhones: true, allowTablets: true,
    probability: 0.20,        // на новый сеанс (решение владельца)
    sessionGapMin: 30,        // сеанс заканчивается после 30 мин без активности на семинарах
    oncePerSeason: true, cooldownHours: 24,   // один раз за сезон 1.12–15.01 в браузере, оба курса
    delayMinSec: 45, delayMaxSec: 120,        // активное пребывание, после которого следующее листание оставит первую царапину
    scratches: 4,             // на четвёртой экран лопается
    minSwipePx: 44,           // короче — касание или дрожание, не листание
    crackDelayMs: 140,        // тишина между четвёртой царапиной и треском
    snapWaitSec: 1.5,         // дольше снимок страницы не ждать — стекло лопнет прозрачным
    maxDpr: 2, maxCanvasPx: 2.5e6
  };

  /* ---------- локальный режим проверки ---------- */

  var LOCAL = false, DEMO = false, TEST = false, SEED = null, FAULT = null, AUTOSTART = false, P_OVR = null, DELAY_OVR = null;
  var CF = CRACK_CONFIG;
  var PROB = P_OVR !== null ? P_OVR : Math.min(0.30, Math.max(0, +CF.probability || 0));

  var HOLD = null;   // только проверка: остановить кадр разлёта
  var LIVE = TEST ? 'edu-crack-live-test:v1' : 'edu-crack-live:v1';
  var diagLog = [];
  function diag(what, e) {
    diagLog.push({ t: new Date().toISOString(), what: what, err: e ? String(e && e.message || e) : undefined });
    if (diagLog.length > 50) diagLog.shift();
    if (W.console && console.info) console.info('[EDU Crack] ' + what, e || '');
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
      if (g.maxTouchPoints >= 2 && g.touchEvents && g.coarse && g.hoverNone) os = 'ipad-desktop';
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
  var KEY = DEMO ? 'edu-crack-demo:v1' : TEST ? 'edu-crack-test:v1' : 'edu-crack:v1';
  var STORE = null;
  (function () {
    if (FAULT === 'storage') return;
    try { var s = W.localStorage; s.setItem('__edu_ck', '1'); s.removeItem('__edu_ck'); STORE = s; } catch (e) { STORE = null; }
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
    var p = chain.then(function () { return LOCKS ? navigator.locks.request('edu-crack', run) : run(); });
    chain = p.catch(function () { /* следующая операция всё равно выполнится */ });
    return p;
  }

  /* =====================================================================
     2. Присутствие, жесты и безопасный момент (по реальной разметке семинаров обоих курсов)
     ===================================================================== */
  var lastAct = Date.now(), lastNav = 0, touchSeen = false, lastPtrType = '';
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
    if (!QUIZ_PAGE) return false;   // похититель появляется только на своих страницах (ctx.quizPage)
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
    if (C.events.current && !(self && C.events.current === 'crack')) return 'идёт событие: ' + C.events.current;
    if (C.events.lease && C.events.lease()) return 'событие в другой вкладке';
    if (!DEMO && C.events.quietLeft && C.events.quietLeft('crack') > 0) return 'пауза после другого события';
    if (grinchPending()) return 'Гринч';
    if (now - lastNav < 1200) return 'переход по странице';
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
      if (lastPtrType && lastPtrType !== 'touch' && lastPtrType !== 'pen') return 'последний ввод не пальцем и не пером';
      var dv = classify(signals()); if (!dv.ok) return 'устройство: ' + dv.why;
    }
    return '';
  }

  /* =====================================================================
     3. Стекло (WebGL 2). Царапины один раз пишутся в карту поверхности и дальше ничего не считают: пока палец не ведёт новую,
        кадров нет. Четвёртая — трещины от места удара; страница превращается в снимок, снимок — в осколки; под ними та же живая страница.
     ===================================================================== */
  function canvas(w, h) { var c = D.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function sstep(x) { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  var ev = null;                         // текущее событие (всё его состояние — здесь; cleanup обнуляет)
  var phase = 'idle', lastEnd = null;    // idle → scheduled → armed → scratching → cracking → burst → finished; aborted
  /* ---------- шейдеры ---------- */
  var GN = '#version 300 es\nprecision highp float;precision highp int;\n' +
    'float h1(float n){return fract(sin(n*127.1+3.7)*43758.5453);}float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7);}' +
    'float v1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}' +
    'float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n';
  /* борозда: пишется один раз в карту поверхности (R — глубина, G — ледяная пудра, B — сколы) */
  var VS_CUT = GN + 'layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec2 uR;out vec4 v;out float w;void main(){v=vec4(a.z,a.w,b.x,b.z);w=b.y;gl_Position=vec4(a.x/uR.x*2.-1.,1.-a.y/uR.y*2.,0,1);}';
  var FS_CUT = GN + 'in vec4 v;in float w;out vec4 o;void main(){float s=v.x,u=v.y,sd=v.z;' +
    'if(v.w>.5){float r=length(vec2(s,u)),a=atan(u,s),R=16.+9.*vn(vec2(a*2.2,sd));vec2 q=vec2(s,u);float c=vn(q*.55+sd),f=vn(q*1.7);float in1=smoothstep(R,R*.35,r);' +   // выбоина удара: крошево
    'o=vec4(in1*step(.55,f)*.7,in1*(.35+.65*c)*smoothstep(R,R*.55,r),smoothstep(R*1.5,R*.7,r)*(.3+.7*vn(vec2(a*5.,r*.16))),1);return;}' +
    'float W=w*(.55+.5*v1(s*.06+sd)),c=(v1(s*.021+sd*3.)-.5)*2.6,d=abs(u-c),e=smoothstep(0.,22.,s);' +
    'float g=smoothstep(W+.3,W*.45,d)*e*(.55+.45*smoothstep(.1,.4,v1(s*.05+sd*9.)))*(.8+.2*v1(s*.9));' +
    'for(int i=0;i<5;i++){float k=float(i)+sd*7.,O=(h1(k)-.5)*15.*w/1.5,on=smoothstep(.46,.6,v1(s*(.008+.01*h1(k+3.))+k*5.))*e;float ww=.22+.5*h1(k+1.);g=max(g,on*(.25+.45*h1(k+2.))*smoothstep(ww+.45,ww*.3,abs(u-c*.6-O)));}' +
    'float ch=0.;for(int i=0;i<4;i++){float k=float(i),S=k<2.?1.:-1.,L=mod(k,2.)<1.?31.:13.;float x=s/L+k*.37+sd,id=floor(x),f=x-id,r=h1(id*1.7+k*31.+sd);r=pow(r,4.)*(mod(k,2.)<1.?10.5:5.)*w/1.5;if(r<.9)continue;' +
    'vec2 q=vec2((f-.28-.44*h1(id*5.1+k))*L/(r*(.8+.9*h1(id*2.3+k))+1.),((u-c)*S-W*.4)/r);float l=length(q);l+=.16*(vn(vec2(atan(q.y,q.x)*3.,id))-.5);if(q.y>0.)ch=max(ch,smoothstep(1.,.93,l)*(.25+.75*(1.-l)+.10*sin(l*15.)));}' +
    'float den=exp(-abs(u-c)/(1.5+2.4*v1(s*.03+sd*2.)))*(.12+.62*smoothstep(.35,.85,v1(s*.035+sd*4.)))*e;float gr=.55*vn(vec2(s,u)*1.35+sd)+.45*vn(vec2(s,u)*3.1);float pw=smoothstep(1.-den*.95,1.12-den*.95,gr+.16);' +
    'o=vec4(g,pw*.95,ch*e,1);}';
  /* поверхность стекла: свет на бороздах и крошке; берётся и полным экраном, и на осколках */
  var GLASS = 'uniform sampler2D uS;uniform vec2 uR,uL;uniform float uK,uD;uniform vec3 uTip;' +
    'vec4 glass(vec2 p,vec2 L){vec2 q=vec2(p.x/uR.x,1.-p.y/uR.y),e=.75/uR;vec3 a=texture(uS,q).rgb,x0=texture(uS,q-vec2(e.x,0)).rgb,x1=texture(uS,q+vec2(e.x,0)).rgb,y0=texture(uS,q+vec2(0,e.y)).rgb,y1=texture(uS,q-vec2(0,e.y)).rgb;' +
    'if(a.r+a.g+a.b+x0.r+x1.r+y0.r+y1.r+x0.b+x1.b+y0.b+y1.b+x0.g+y1.g<.01)return vec4(0);' +
    'vec3 k=vec3(1.5,-.75,1.25);vec2 n=vec2(dot(x0-x1,k),dot(y0-y1,k));float t=uTip.z*exp(-distance(p,uTip.xy)/46.),l=dot(n,L)*(1.+1.4*t);' +
    'vec3 ink=mix(vec3(.16,.31,.43),vec3(.80,.90,1.),uD);float A=a.r*mix(.72,.5,uD)+a.b*mix(.17,.13,uD);vec3 C=ink*A;' +
    'float sh=clamp(-l,0.,1.)*mix(.78,.5,uD);C=mix(C,mix(vec3(.13,.23,.34),vec3(.02,.05,.1),uD),sh);A=A+sh*(1.-A);' +
    'float pa=a.g*mix(.93,.8,uD);vec3 pc=mix(vec3(.86,.925,.975),vec3(.88,.95,1.),uD)*clamp(.93+.42*l,.5,1.16);C=C*(1.-pa)+pc*pa;A=A+pa*(1.-A);' +
    'vec3 ds=vec3(x0.r-a.r,0.,x1.r-a.r)*.2;C+=max(ds,0.)*vec3(.9,.3,1.);A=max(A,max(ds.r,ds.b)*.8);' +   // радужная кайма: стекло над пикселями
    'float hi=clamp(l,0.,1.3)*.85+pow(vn(p*.9+uL*7.),26.)*a.g*3.+smoothstep(.82,1.,a.r)*(.35+.5*vn(p*.22))*(1.-uD*.5);hi=clamp(hi,0.,1.);C=C*(1.-hi)+hi;A=A+hi*(1.-A);return vec4(min(C,vec3(A)),A);}\n';
  var VS_FULL = GN + 'out vec2 q;void main(){q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(q,0,1);}';
  var FS_GLASS = GN + GLASS + 'in vec2 q;out vec4 o;void main(){o=glass(vec2(q.x*.5+.5,.5-q.y*.5)*uR,uL);}';
  /* трещина: светлая плоскость разлома, уходящая вглубь стекла, и тёмная тонкая линия на поверхности */
  var VS_CR = GN + 'layout(location=0)in vec4 a;layout(location=1)in vec4 b;uniform vec2 uR,uSh;out vec4 v;out float w;void main(){v=vec4(a.z,a.w,b.x,b.y);w=b.z;vec2 p=a.xy+uSh;gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0,1);}';
  var FS_CR = GN + 'in vec4 v;in float w;out vec4 o;uniform float uT,uD,uA;void main(){float s=v.x,u=v.y,t=uT-v.z,sd=fract(v.w),br=floor(v.w)/8.;if(t<0.)discard;' +
    'float B=(1.2+6.5*pow(v1(s*.017+sd*40.),2.))*w,fr=exp(-t*7.);float ln=smoothstep(.95,.25,abs(u))*(.6+.4*v1(s*.08+sd*9.));' +
    'float st=.35+.65*vn(vec2(s*.22+sd*50.,u*.5)),bn=step(0.,u)*smoothstep(B,B*.35,u)*st*(.25+.75*br);' +
    'vec3 dk=mix(vec3(.17,.27,.38),vec3(.66,.80,.93),uD),lt=vec3(.95,.985,1.);' +
    'float b2=smoothstep(1.5,.6,abs(u+1.15))*.75*(.4+.6*br);' +
    'ln*=1.-.38*uD;b2*=1.-.45*uD;vec4 c=vec4(0);float a=bn*mix(.62,.34,uD);c=vec4(mix(dk*1.5,lt,br)*a,a);c=c*(1.-ln*.9)+vec4(dk,1.)*ln*.9;c=c*(1.-b2)+vec4(lt,1.)*b2;c+=vec4(1.)*fr*(ln+bn)*.8;c=min(c,vec4(1.));o=vec4(min(c.rgb,vec3(c.a)),c.a)*uA;}';
  /* осколок: передняя грань несёт изображение страницы, есть толщина, фаска и блик */
  var VS_SH = GN + 'layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;layout(location=3)in vec4 d;uniform vec2 uR,uP,uSh;uniform float uTb,uTilt,uG;out vec2 p;out vec3 n;flat out vec3 en;out float e;flat out float ty;out float al;' +
    'mat3 rot(vec3 k,float g){float s=sin(g),c=cos(g),o=1.-c;return mat3(c+k.x*k.x*o,k.x*k.y*o+k.z*s,k.x*k.z*o-k.y*s,k.x*k.y*o-k.z*s,c+k.y*k.y*o,k.y*k.z*o+k.x*s,k.x*k.z*o+k.y*s,k.y*k.z*o-k.x*s,c+k.z*k.z*o);}' +
    'void main(){p=a.xy;ty=b.x;e=b.y;vec2 cn=c.xy;float r1=c.z,r2=c.w,ds=distance(cn,uP),D=length(uR);vec2 dir=(cn-uP)/max(ds,8.);' +
    'float t=max(0.,uTb-d.x);vec3 ax=normalize(vec3(h1(r1*91.)-.5+dir.y*.9,h1(r2*57.)-.5-dir.x*.9,(h1(r1*13.+r2)-.5)*.7));' +
    'float tl=uTilt*(.35+.65*r2)*(.016+.03*exp(-ds/190.)),sp=(1.6+6.5*r1*r1+4.*exp(-ds/160.));mat3 M=rot(ax,tl*(r1>.5?1.:-1.)+sp*t*(r1>.5?1.:-1.));' +
    'vec3 q=M*vec3(a.xy-cn,a.z);float k=exp(-ds/(D*.27));vec3 V=vec3(dir*(110.+ (620.+520.*r2)*k)+vec2((r2-.5)*160.,-190.*r2*(1.-k)-120.*k),(1500.*r1*r1+520.)*k+260.*r1*r2-60.);' +
    'vec3 P=vec3(cn,0.)+q+V*t+vec3(0.,.5*uG*t*t,0.);P.z+=uTilt*4.*(r1-.5);n=M*vec3(0,0,1);en=M*vec3(d.yz,0.);' +
    'float F=1000.,wq=(F-P.z)/F;vec2 X=(P.xy-uR*.5+uSh)/uR*2.;al=smoothstep(.1,.34,wq);gl_Position=vec4(X.x,-X.y,-P.z/4200.*wq,wq);if(wq<.1)gl_Position=vec4(3.,3.,3.,1.);}';
  var FS_SH = GN + GLASS + 'uniform sampler2D uPg;uniform float uHas,uTb,uTilt;in vec2 p;in vec3 n;flat in vec3 en;in float e;flat in float ty;in float al;out vec4 o;' +
    'float env(vec3 r){float a=r.x*.72+r.y*.69;return smoothstep(.10,.16,a)*smoothstep(.42,.34,a)*.9+smoothstep(.50,.53,a)*smoothstep(.62,.58,a)*.5+smoothstep(-.55,-.7,a)*.22;}' +
    'void main(){vec3 N=normalize(n);bool bk=!gl_FrontFacing;float fl=smoothstep(0.,.05,uTb);vec3 L3=normalize(vec3(uL,.75));vec3 c;float A=1.;' +
    'if(ty>.5){vec3 E=normalize(en);float f=.35+.65*max(dot(E,L3),0.),d=e;c=mix(vec3(.30,.52,.63),vec3(.90,.98,1.),f*f)*(.7+.5*d)+pow(max(dot(E,normalize(L3+vec3(0,0,1))),0.),18.)*.8;c*=.92+.12*v1(dot(p,vec2(.13,.17)));A=mix(.92,1.,uHas);}' +
    'else{float back=(ty<-.5)?1.:0.;vec3 M=back>.5?-N:N;float rim=exp(-e/1.25),wd=exp(-e/4.5);vec3 Bn=normalize(M+normalize(en+vec3(1e-4))*rim*1.1);vec3 R=reflect(vec3(0,0,-1),Bn),R0=reflect(vec3(0,0,-1),M);' +
    'vec2 of=M.xy*(26.+34.*wd);vec4 g=glass(p,uL);float s=env(R0)*smoothstep(.015,.14,length(M.xy)),dl=dot(Bn,L3);' +
    'if(back>.5){vec3 b=mix(vec3(.30,.44,.55),vec3(.74,.87,.95),.5+.5*dot(M,L3))*(.62+.38*abs(M.z));c=b+s*.55+pow(max(dl,0.),20.)*.5+rim*.35;A=mix(.55,1.,uHas);}else{' +
    'if(uHas>.5){vec2 q=(p+of)/uR;vec2 z=M.xy*(.8+3.*wd)/uR;vec3 pg=vec3(texture(uPg,q-z).r,texture(uPg,q).g,texture(uPg,q+z).b);float lm=mix(1.,.50+.62*max(dot(M,L3)/.6,0.)*.82,smoothstep(0.,.5,length(M.xy))*.85);lm*=1.+dot(M.xy,uL)*1.5*uTilt;' +
    'c=pg*mix(vec3(.30,.40,.50),vec3(1.),clamp(lm*1.15-.15,0.,1.08));c=c*(1.-g.a)+g.rgb;float rs=dot(normalize(en.xy+1e-4),uL);c=mix(c,rs>0.?vec3(1.):vec3(.10,.19,.28),rim*(.25+.55*abs(rs))*uTilt*(1.-.5*uD*(1.-fl)));c+=s*(.16+.5*fl);}' +
    'else{float f=.10+.5*wd+.55*s;vec3 ic=mix(vec3(.62,.77,.87),vec3(1.),clamp(.45+dl*.5,0.,1.));A=clamp((f*.7+.1*uTilt)*mix(.55,1.,fl),0.,.95);c=ic;c=mix(c,vec3(.22,.36,.48),rim*.5*step(0.,-dot(en.xy,uL)));A=max(A,rim*.8*uTilt);c=c*(1.-g.a)+g.rgb/max(g.a,.01)*g.a;A=max(A,g.a);}}}' +
    'if(uHas<.5&&(ty>.5||ty<-.5))A*=fl;A*=al;o=vec4(clamp(c,0.,1.)*A,A);}';
  /* за экраном: тёмная морозная глубина; страница проступает от места удара сквозь тающую изморозь */
  var FS_VD = GN + 'in vec2 q;out vec4 o;uniform vec2 uR,uP;uniform float uTb,uD,uB0,uB1;void main(){vec2 p=vec2(q.x*.5+.5,.5-q.y*.5)*uR;float d=distance(p,uP),D=length(uR);' +
    'float n=.6*vn(p*.021)+.3*vn(p*.06+7.)+.1*vn(p*.21);float f=(uTb-uB0)/(uB1-uB0)*1.32-.2,x=f-(d/D*.78+ (n-.5)*.34);float a=1.-smoothstep(-.02,.1,x),fz=smoothstep(-.20,0.,x)*(1.-smoothstep(.03,.17,x));' +
    'vec3 c=mix(vec3(.050,.105,.165),vec3(.012,.028,.052),smoothstep(0.,D*.62,d));c+=vec3(.10,.20,.28)*exp(-d/170.)*exp(-uTb*1.6);c+=vec3(.05,.09,.12)*(n-.45);' +
    'float ic=.55+.45*vn(p*.35)*vn(p*.9+3.);vec3 fc=mix(vec3(.74,.86,.94),vec3(.55,.72,.86),uD)*ic;float fa=fz*(.45+.55*vn(p*.12))*mix(.95,.7,uD);c=mix(c,fc,fa);float A=max(a,fa*.85*(1.-smoothstep(.03,.17,x)));o=vec4(c*A,A);}';
  /* осколочки и пудра */
  var VS_SP = GN + 'layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;uniform vec2 uR;uniform float uT,uG;out vec3 n;out float al;out vec2 q;flat out float kd;flat out float sd;out vec2 wp;' +
    'void main(){float t=uT-c.x;kd=c.z;sd=c.w;int v=gl_VertexID;q=vec2((v==1||v==2||v==4)?1.:-1.,(v==2||v==4||v==5)?1.:-1.);' +
    'if(t<=0.||t>c.y){gl_Position=vec4(3.,3.,3.,1.);al=0.;n=vec3(0,0,1);wp=vec2(0);return;}float dr=kd>.5?2.6:.35,m=(1.-exp(-dr*t))/dr;vec3 P=vec3(a.xy,0.)+b.xyz*m;P.y+=.5*uG*(kd>.5?.10:1.)*t*t;' +
    'vec3 ax=normalize(vec3(h1(sd*17.)-.5,h1(sd*29.)-.5,h1(sd*41.)-.5));float g=(3.+16.*h1(sd*7.))*t,s=sin(g),k=cos(g),o=1.-k;mat3 M=mat3(k+ax.x*ax.x*o,ax.x*ax.y*o+ax.z*s,ax.x*ax.z*o-ax.y*s,ax.x*ax.y*o-ax.z*s,k+ax.y*ax.y*o,ax.y*ax.z*o+ax.x*s,ax.x*ax.z*o+ax.y*s,ax.y*ax.z*o-ax.x*s,k+ax.z*ax.z*o);' +
    'vec2 z=q*vec2(1.,.35+.5*h1(sd*3.));vec3 r=kd>.5?vec3(q*b.w*(1.+t*1.8),0.):M*vec3(z*b.w,0.);n=kd>.5?vec3(0,0,1):M*vec3(0,0,1);P+=r;float w=(1000.-P.z)/1000.;wp=P.xy;al=smoothstep(0.,.03,t)*smoothstep(c.y,c.y*.6,t)*smoothstep(.12,.3,w);vec2 X=(P.xy-uR*.5)/uR*2.;gl_Position=vec4(X.x,-X.y,0.,w);if(w<.12)gl_Position=vec4(3.,3.,3.,1.);}';
  var FS_SP = GN + 'in vec3 n;in float al;in vec2 q;flat in float kd,sd;in vec2 wp;uniform vec2 uL;uniform float uD,uV;out vec4 o;void main(){if(kd>.5){float r=length(q),a=smoothstep(1.,.0,r);a*=a*.32*(.6+.4*vn(q*3.+sd*9.))*al;vec3 c=mix(vec3(.80,.88,.94),vec3(.80,.90,1.),max(uD,uV));o=vec4(c*a,a);return;}' +
    'vec2 k=q;float e=1.;float s1=h1(sd*5.)*.9,s2=h1(sd*11.)*.9;e=min(e,(1.-k.x)*1.+ (k.y+1.)*s1*.5-.25);e=min(e,(k.x+1.)-(k.y+1.)*s2*.8);e=min(e,1.-abs(k.y));if(e<0.)discard;vec3 N=normalize(n);if(N.z<0.)N=-N;vec3 L3=normalize(vec3(uL,.7));float l=max(dot(N,L3),0.),sp=pow(max(dot(reflect(vec3(0,0,-1),N),L3),0.),14.);' +
    'float rm=smoothstep(.22,.0,e),dk=max(uD,uV);vec3 c=mix(mix(vec3(.36,.52,.64),vec3(.34,.52,.66),dk),vec3(.93,.98,1.),l)+sp;c=mix(c,mix(vec3(.24,.38,.5),vec3(1.),dk*.8+.2*l),rm*.6);float a=(.5+.4*rm+sp*.5)*al;a=min(a,1.);o=vec4(min(c,vec3(1.))*a,a);}';
  /* ---------- снимок видимой части страницы (для осколков): копия разметки → SVG → холст. Ничего не отправляется и не сохраняется ---------- */
  function snapMedia(css) {   // условия устройства внутри картинки вычисляются иначе — подставить действующие сейчас
    return css.replace(/\(\s*(?:prefers-[\w-]+|(?:any-)?(?:hover|pointer))\s*:\s*[\w-]+\s*\)/g, function (m) { return mq(m) ? '(min-width:0px)' : '(max-width:0px)'; });
  }
  function dataUrl(url) {
    return fetch(url, { credentials: 'omit' }).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
      if (!b || b.size > 1.6e6) return null;
      return new Promise(function (ok) { var f = new FileReader(); f.onload = function () { ok(String(f.result)); }; f.onerror = function () { ok(null); }; f.readAsDataURL(b); });
    }).catch(function () { return null; });
  }
  function faceKey(fam, wt, ur) { return fam.replace(/["']/g, '') + '|' + wt + '|' + ur.toUpperCase().replace(/\s/g, '').replace(/(U\+|-)0+(?=[0-9A-F])/g, '$1'); }   // браузер и файл стилей пишут диапазоны по-разному
  var snapKit = null;
  function snapPrepare() {   // заранее, пока ничего не происходит: стили и уже загруженные страницей шрифты
    if (snapKit) return snapKit.job;
    var kit = snapKit = { css: '', job: null }, parts = [], jobs = [];
    Array.prototype.forEach.call(D.styleSheets, function (s) {
      if (s.disabled) return; var n = parts.length, own = s.ownerNode; parts.push('');
      if (own && own.tagName === 'STYLE') { parts[n] = own.textContent; return; }
      var rules = null; try { rules = s.cssRules; } catch (e) { rules = null; }
      if (rules) { parts[n] = Array.prototype.map.call(rules, function (r) { return r.cssText; }).join('\n'); return; }
      if (!s.href) return;
      jobs.push(fetch(s.href).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {   // шрифты: берутся из кэша браузера
        var used = {}; if (D.fonts) D.fonts.forEach(function (f) { if (f.status === 'loaded') used[faceKey(f.family, f.weight, f.unicodeRange)] = 1; });
        var need = {}, faces = (t.match(/@font-face\s*{[^}]*}/g) || []).filter(function (b) {
          var g = function (k) { var m = new RegExp(k + '\\s*:\\s*([^;}]+)').exec(b); return m ? m[1].trim() : ''; };
          var u = /url\(["']?([^"')]+)/.exec(b); if (!u) return false;
          if (!used[faceKey(g('font-family'), g('font-weight'), g('unicode-range'))]) return false;
          need[u[1]] = 1; return true;
        });
        return Promise.all(Object.keys(need).map(function (u) { return dataUrl(u).then(function (d) { need[u] = d; }); })).then(function () {
          var done = {};   // переменный шрифт: один файл на все насыщенности — одна запись с диапазоном
          parts[n] = faces.map(function (b) { var u = /url\(["']?([^"')]+)/.exec(b)[1]; if (!need[u] || done[u]) return ''; done[u] = 1; return b.replace(/url\([^)]*\)/, 'url(' + need[u] + ')').replace(/font-weight\s*:[^;]+/, 'font-weight:100 900').replace(/font-display\s*:[^;]+;?/, ''); }).join('\n');
        });
      }).catch(function () { /* без шрифта — запасной системный */ }));
    });
    kit.job = Promise.all(jobs).then(function () { kit.css = snapMedia(parts.join('\n')); return kit; });
    return kit.job;
  }
  function snapMarkup(w, hh, pics) {
    var H = D.documentElement, B = D.body, sx = W.pageXOffset, sy = W.pageYOffset, SVGN = 'http://www.w3.org/2000/svg', XN = 'http://www.w3.org/1999/xhtml';
    var DROP = /^(SCRIPT|NOSCRIPT|TEMPLATE|STYLE|LINK|IFRAME|VIDEO|AUDIO|OBJECT|DIALOG)$/;
    function css(el, t) { el.setAttribute('style', (el.getAttribute('style') || '') + ';' + t); }
    function copy(src) {
      if (src.nodeType === 3) return D.createTextNode(src.nodeValue.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ''));
      if (src.nodeType !== 1) return null;
      var tag = src.tagName.toUpperCase(); if (DROP.test(tag)) return null;
      if (/(^|\s)(wt-root|wt-canvas|ck-)/.test(src.getAttribute('class') || '')) return null;
      if (src.namespaceURI === SVGN) return src.cloneNode(true);
      if (!src.getClientRects().length && getComputedStyle(src).display !== 'contents') { var e0 = src.cloneNode(false); css(e0, 'display:none!important'); return e0; }
      var r = src.getBoundingClientRect(), out = r.bottom < -60 || r.top > hh + 60, cs = getComputedStyle(src), n;
      if (tag === 'CANVAS' || tag === 'IMG') {   // на их месте — пустой прямоугольник, само изображение дорисует snapPage
        n = D.createElement('span'); n.setAttribute('class', src.getAttribute('class') || ''); n.setAttribute('style', src.getAttribute('style') || '');
        css(n, 'width:' + src.offsetWidth + 'px;height:' + src.offsetHeight + 'px;box-sizing:border-box;display:' + (cs.display === 'inline' ? 'inline-block' : cs.display)+ ';vertical-align:' + cs.verticalAlign);
        if (!out && cs.visibility !== 'hidden') pics.push([src, r, cs]); return n;
      }
      n = src.cloneNode(false);
      if (tag === 'INPUT') { n.setAttribute('value', src.value); if (src.checked) n.setAttribute('checked', ''); else n.removeAttribute('checked'); return n; }
      if (tag === 'A' && !out && src.hasAttribute('href')) css(n, 'color:' + cs.color + ';text-decoration:' + cs.textDecorationLine + ' ' + cs.textDecorationStyle + ' ' + cs.textDecorationColor);   // внутри картинки ссылка перестаёт быть ссылкой
      if (tag === 'TEXTAREA') { n.textContent = src.value; return n; }
      var fix = cs.position === 'fixed' || cs.position === 'sticky';
      if (!out && cs.animationName !== 'none') css(n, 'animation:none!important;opacity:' + cs.opacity + ';transform:' + cs.transform);
      for (var c = src.firstChild; c; c = c.nextSibling) {
        if (out && c.nodeType === 1 && c.namespaceURI === SVGN) { var s0 = c.cloneNode(false); if (!s0.style.height) css(s0, 'width:' + c.getBoundingClientRect().width + 'px;height:' + c.getBoundingClientRect().height + 'px'); n.appendChild(s0); continue; }
        var k = copy(c); if (k) { n.appendChild(k); if (tag === 'SELECT' && c.selected) k.setAttribute('selected', ''); }
      }
      if ((src.scrollLeft || src.scrollTop) && src !== B && src !== H) Array.prototype.forEach.call(n.children, function (q) { css(q, 'translate:' + -src.scrollLeft + 'px ' + -src.scrollTop + 'px'); });
      if (fix && !out) {   // закреплённое — туда, где его видно сейчас; на прежнем месте остаётся пустота того же размера
        var f = n.cloneNode(true); css(f, 'position:fixed;margin:0;inset:auto;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;box-sizing:border-box;transform:none');
        var ph = n; css(ph, 'visibility:hidden;position:' + (cs.position === 'fixed' ? 'fixed' : 'relative') + ';inset:auto'); var fr = D.createDocumentFragment(); fr.appendChild(ph); fr.appendChild(f); return fr;
      }
      return n;
    }
    var svg = D.createElementNS(SVGN, 'svg'), fo = D.createElementNS(SVGN, 'foreignObject'), h2 = H.cloneNode(false), st = D.createElementNS(XN, 'style'), hc = getComputedStyle(H);
    Array.prototype.forEach.call(H.attributes, function (a) { if (a.name !== 'style' && a.name !== 'xmlns') svg.setAttribute(a.name, a.value); });
    svg.setAttribute('width', w); svg.setAttribute('height', hh); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + hh);
    svg.setAttribute('style', 'font-size:' + hc.fontSize + ';color-scheme:' + (C.isDark() ? 'dark' : 'light') + ';overflow:hidden;' + (H.getAttribute('style') || ''));
    fo.setAttribute('x', 0); fo.setAttribute('y', 0); fo.setAttribute('width', w); fo.setAttribute('height', hh);
    st.textContent = snapKit.css + '\n*,*::before,*::after{transition:none!important;caret-color:transparent!important;scrollbar-width:none!important}*::-webkit-scrollbar{display:none!important}svg:root,foreignObject{padding:0!important;margin:0!important;border:0!important;background:none!important}';
    css(h2, 'display:block;position:absolute;left:' + -sx + 'px;top:' + -sy + 'px;width:' + H.clientWidth + 'px;height:' + H.scrollHeight + 'px;overflow:visible;margin:0');
    h2.appendChild(st); var b2 = copy(B); css(b2, 'overflow:visible'); h2.appendChild(b2); fo.appendChild(h2); svg.appendChild(fo);
    return new XMLSerializer().serializeToString(svg);
  }
  function snapPage(w, hh, dpr) {   // → Promise<холст | null>
    var t0 = performance.now(), info = {};
    return snapPrepare().then(function () {
      var t1 = performance.now(), pics = [], xml = snapMarkup(w, hh, pics); info.markup = Math.round(performance.now() - t1); info.kb = Math.round(xml.length / 1024);
      var im = new Image(); im.width = w; im.height = hh;
      return new Promise(function (ok, no) { im.onload = ok; im.onerror = function () { no(new Error('картинка не прочитана')); }; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml); }).then(function () { return im.decode ? im.decode().catch(function () {}) : null; }).then(function () {
        var c = canvas(w * dpr, hh * dpr), x = c.getContext('2d'), t2 = performance.now();
        x.fillStyle = pageBg(); x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        pics.forEach(function (q) { snapPic(x, q[0], q[1], q[2], dpr); });
        x.getImageData(0, 0, 1, 1);   // чужая картинка без разрешения «запирает» холст — тогда исключение и запасной вид
        info.draw = Math.round(performance.now() - t2); info.all = Math.round(performance.now() - t0); c.info = info; return c;
      });
    });
  }
  function snapPic(x, el, r, cs, k) {   // картинка или холст модели: место, обрезка окном прокрутки, скругление, вписывание
    var l = r.left, t = r.top, R = r.right, B = r.bottom, nw = el.naturalWidth || el.width, nh = el.naturalHeight || el.height; if (!nw || !nh || r.width < 1 || (el.tagName === 'IMG' && !el.complete)) return;
    for (var p = el.parentElement; p && p !== D.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') { var q = p.getBoundingClientRect(); l = Math.max(l, q.left); t = Math.max(t, q.top); R = Math.min(R, q.right); B = Math.min(B, q.bottom); }
    if (R <= l || B <= t) return;
    var pl = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) || 0, pt = parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth) || 0, bx = r.left + pl, by = r.top + pt, bw = r.width - 2 * pl, bh = r.height - 2 * pt;
    if (/contain|scale-down/.test(cs.objectFit)) { var s = Math.min(bw / nw, bh / nh); bx += (bw - nw * s) / 2; by += (bh - nh * s) / 2; bw = nw * s; bh = nh * s; }
    x.save(); x.scale(k, k); x.beginPath(); var rd = parseFloat(cs.borderTopLeftRadius) || 0; if (/%/.test(cs.borderTopLeftRadius)) rd = rd / 100 * r.width; if (rd && x.roundRect) x.roundRect(l, t, R - l, B - t, Math.min(rd, (R - l) / 2)); else x.rect(l, t, R - l, B - t); x.clip();
    x.globalAlpha = +cs.opacity; x.drawImage(el, bx, by, bw, bh); x.restore();
  }
  function pageBg() {
    var els = [D.body, D.documentElement]; for (var i = 0; i < 2; i++) { var c = getComputedStyle(els[i]).backgroundColor; if (c && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(c)) return c; }
    return C.isDark() ? '#0d1826' : '#ffffff';
  }
  function makeGlass(E) {
    var cv = E.cv, g = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: false, powerPreference: 'high-performance' });
    if (!g || FAULT === 'context') throw new Error('нет WebGL 2');
    var bufs = [], texs = [], vaos = [], shs = [], gone = false;
    function sh(t, s) { var x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }
    var src = { cut: [VS_CUT, FS_CUT], glass: [VS_FULL, FS_GLASS], crack: [VS_CR, FS_CR], shard: [VS_SH, FS_SH], dark: [VS_FULL, FS_VD], bits: [VS_SP, FS_SP] }, P = {};
    Object.keys(src).forEach(function (k) { var p = g.createProgram(), a = sh(g.VERTEX_SHADER, src[k][0]), b = sh(g.FRAGMENT_SHADER, src[k][1]); g.attachShader(p, a); g.attachShader(p, b); g.linkProgram(p); P[k] = { p: p, a: a, b: b, u: null }; });
    function use(k) {
      var q = P[k];
      if (!q.u) {
        if (!g.getProgramParameter(q.p, g.LINK_STATUS)) throw new Error('шейдер ' + k + ': ' + (g.getShaderInfoLog(q.a) || '') + (g.getShaderInfoLog(q.b) || '') + (g.getProgramInfoLog(q.p) || ''));
        q.u = {}; for (var i = 0, n = g.getProgramParameter(q.p, g.ACTIVE_UNIFORMS); i < n; i++) { var nm = g.getActiveUniform(q.p, i).name; q.u[nm] = g.getUniformLocation(q.p, nm); }
      }
      g.useProgram(q.p); var u = q.u;
      if (u.uR) g.uniform2f(u.uR, E.W, E.H); if (u.uL) g.uniform2f(u.uL, E.L[0], E.L[1]); if (u.uD) g.uniform1f(u.uD, C.isDark() ? 1 : 0);
      if (u.uS) g.uniform1i(u.uS, 0); if (u.uPg) g.uniform1i(u.uPg, 1); if (u.uTip) g.uniform3f(u.uTip, E.tip[0], E.tip[1], E.tip[2]); return u;
    }
    function tex(unit, filter) { var t = g.createTexture(); texs.push(t); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t); [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER].forEach(function (f) { g.texParameteri(g.TEXTURE_2D, f, filter); }); [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T].forEach(function (f) { g.texParameteri(g.TEXTURE_2D, f, g.CLAMP_TO_EDGE); }); return t; }
    function mesh(sizes, usage) {   // один буфер, вершины подряд; sizes — число чисел в каждом атрибуте
      var m = { vao: g.createVertexArray(), buf: g.createBuffer(), n: 0, st: sizes.reduce(function (a, b) { return a + b; }, 0) }, o = 0; vaos.push(m.vao); bufs.push(m.buf);
      g.bindVertexArray(m.vao); g.bindBuffer(g.ARRAY_BUFFER, m.buf);
      sizes.forEach(function (s, i) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, s, g.FLOAT, false, m.st * 4, o * 4); o += s; }); g.bindVertexArray(null);
      m.set = function (arr) { g.bindBuffer(g.ARRAY_BUFFER, m.buf); g.bufferData(g.ARRAY_BUFFER, arr instanceof Float32Array ? arr : new Float32Array(arr), usage || g.STATIC_DRAW); m.n = arr.length / m.st; };
      return m;
    }
    var full = g.createVertexArray(); vaos.push(full);
    var tS = tex(0, g.LINEAR), tP = tex(1, g.LINEAR), fb = g.createFramebuffer(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tS);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, cv.width, cv.height, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tS, 0);
    if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw new Error('карта поверхности недоступна');
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, tP); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    var mCut = mesh([4, 4], g.DYNAMIC_DRAW), mCr = mesh([4, 4]), mSh = mesh([4, 4, 4, 4]), mSp = mesh([4, 4, 4], g.DYNAMIC_DRAW), has = 0;
    g.bindVertexArray(mSp.vao); [0, 1, 2].forEach(function (i) { g.vertexAttribDivisor(i, 1); }); g.bindVertexArray(null);
    var over = function () { g.enable(g.BLEND); g.blendEquation(g.FUNC_ADD); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); };
    return {
      wipe: function () { g.bindFramebuffer(g.FRAMEBUFFER, fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); },
      cut: function (arr) {   // дописать в карту поверхности; наложение — по наибольшему, поэтому стыки отрезков не видны
        if (!arr.length) return; mCut.set(arr); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, cv.width, cv.height); g.disable(g.DEPTH_TEST); g.enable(g.BLEND); g.blendEquation(g.MAX); g.blendFunc(g.ONE, g.ONE);
        use('cut'); g.bindVertexArray(mCut.vao); g.drawArrays(g.TRIANGLES, 0, mCut.n);
      },
      begin: function () { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cv.width, cv.height); g.disable(g.DEPTH_TEST); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); over(); },
      glass: function () { use('glass'); g.bindVertexArray(full); g.drawArrays(g.TRIANGLES, 0, 3); },
      dark: function (tb, b0, b1) { var u = use('dark'); g.uniform2f(u.uP, E.P[0], E.P[1]); g.uniform1f(u.uTb, tb); g.uniform1f(u.uB0, b0); g.uniform1f(u.uB1, b1); g.bindVertexArray(full); g.drawArrays(g.TRIANGLES, 0, 3); },
      page: function (c) { g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, tP); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); var an = g.getExtension('EXT_texture_filter_anisotropic'); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); has = 1; },
      setCracks: function (a) { mCr.set(a); }, setShards: function (a) { mSh.set(a); }, setBits: function (a) { mSp.set(a); },
      cracks: function (t, a) { if (!mCr.n || a <= 0) return; var u = use('crack'); g.uniform1f(u.uT, t); g.uniform1f(u.uA, a); g.uniform2f(u.uSh, E.sh[0], E.sh[1]); g.bindVertexArray(mCr.vao); g.drawArrays(g.TRIANGLES, 0, mCr.n); },
      shards: function (tb, tilt) {
        var u = use('shard'); g.uniform2f(u.uP, E.P[0], E.P[1]); g.uniform2f(u.uSh, E.sh[0], E.sh[1]); g.uniform1f(u.uTb, tb); g.uniform1f(u.uTilt, tilt); g.uniform1f(u.uG, E.G); g.uniform1f(u.uHas, has);
        if (has) { g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); }
        g.bindVertexArray(mSh.vao); g.drawArrays(g.TRIANGLES, 0, mSh.n); g.disable(g.DEPTH_TEST);
      },
      bits: function (t, v) { if (!mSp.n) return; var u = use('bits'); g.uniform1f(u.uT, t); g.uniform1f(u.uG, E.G); g.uniform1f(u.uV, v); g.bindVertexArray(mSp.vao); g.drawArraysInstanced(g.TRIANGLES, 0, 6, mSp.n); },
      check: function () { ['cut', 'glass', 'crack', 'shard', 'dark', 'bits'].forEach(use); },
      free: function () { if (gone) return; gone = true; E.dead = true; var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.width = cv.height = 1; }
    };
  }

  /* ---------- царапина: точки пальца → гладкая дорожка → лента на карте поверхности ---------- */
  function newCut(E, pen) { return { raw: [], pts: [], s: 0, done: 0, seed: 0.05 + E.R() * 0.9, w: pen ? 1.05 : 1.55, pen: !!pen, sent: 0 }; }
  function cutPush(c, x, y) {   // сглаживание Катмулла — Рома, шаг ≈ 4 px
    var r = c.raw, n = r.length; if (n && Math.hypot(x - r[n - 1][0], y - r[n - 1][1]) < 1.5) return;
    r.push([x, y]); if (n >= 2) cutSpan(c, n < 3 ? r[n - 2] : r[n - 3], r[n - 2], r[n - 1], r[n]); else if (!n) c.pts.push([x, y, 0]);
  }
  function cutSpan(c, a, b, d, e) {
    var L = Math.hypot(d[0] - b[0], d[1] - b[1]), k = Math.max(1, Math.round(L / 4));
    for (var i = 1; i <= k; i++) {
      var t = i / k, t2 = t * t, t3 = t2 * t, q = [0, 1].map(function (j) { return 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t3); });
      var l = c.pts[c.pts.length - 1], dl = Math.hypot(q[0] - l[0], q[1] - l[1]); if (dl < 0.8) continue; c.s = l[2] + dl; c.pts.push([q[0], q[1], c.s]);
    }
  }
  function cutEnd(c) { var r = c.raw, n = r.length; if (n >= 2) cutSpan(c, r[Math.max(0, n - 3)], r[n - 2], r[n - 1], r[n - 1]); c.ended = true; }
  function cutStrip(c, all) {   // новые отрезки ленты; ширина ленты — запас под сколы и пудру
    var p = c.pts, out = [], H = 15 * c.w / 1.5, from = all ? 1 : Math.max(1, c.sent), to = c.ended ? p.length : p.length - 1;
    var nrm = function (i) { var a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    var wd = function (i) { return c.w * (c.ended ? Math.min(1, 0.25 + (c.s - p[i][2]) / 26) : 1) * (0.82 + 0.3 * Math.sin(p[i][2] * 0.013 + c.seed * 9)); };
    for (var i = from; i < to; i++) {
      var a = p[i - 1], b = p[i], m = nrm(i - 1), n = nrm(i), w0 = wd(i - 1), w1 = wd(i), q = [[a, m, -1, w0], [a, m, 1, w0], [b, n, -1, w1], [b, n, -1, w1], [a, m, 1, w0], [b, n, 1, w1]];
      q.forEach(function (v) { out.push(v[0][0] + v[1][0] * H * v[2], v[0][1] + v[1][1] * H * v[2], v[0][2], H * v[2], c.seed, v[3], 0, 0); });
    }
    c.sent = Math.max(from, to); return out;
  }
  function blotch(x, y, R, seed) { var o = []; [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (q) { o.push(x + q[0] * R, y + q[1] * R, q[0] * R, q[1] * R, seed, 1, 1, 0); }); return o; }
  function redraw(E) { E.gl.wipe(); E.cuts.forEach(function (c) { E.gl.cut(cutStrip(c, true)); }); E.dirty = true; kick(); }
  /* крошка: E.bits — кольцевой список; [x, y, vx, vy, vz, размер, начало, срок, вид, зерно] */
  function bit(E, x, y, vx, vy, vz, size, t0, life, kind) { E.bits.push([x, y, 0, 0, vx, vy, vz, size, t0, life, kind, E.R()]); E.bitsNew = true; E.bitsTill = Math.max(E.bitsTill, t0 + life); }
  function spray(E, c, L) {   // из-под острия: мелкие ледяные чешуйки и облачко пудры
    var p = c.pts, n = p.length; if (n < 3) return; var b = p[n - 1], a = p[n - 3], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l, R = E.R;
    E.crumb += Math.min(L, 90);
    while (E.crumb > 9) {
      E.crumb -= 9; var s = R() < 0.5 ? -1 : 1, v = 30 + 190 * R() * R(), k = R() * Math.min(L, 60);
      if (E.bits.length < 420) bit(E, b[0] - dx * k, b[1] - dy * k, dx * v * 0.8 - dy * s * v, dy * v * 0.8 + dx * s * v - 60 * R(), 80 * R(), 0.8 + 2.3 * R() * R(), E.t, 0.55 + 0.6 * R(), 0);
      if (R() < 0.28) bit(E, b[0] - dx * k, b[1] - dy * k, -dy * s * 46, dx * s * 46 - 14, 0, 5 + 9 * R(), E.t, 0.7 + 0.5 * R(), 1);
    }
  }

  /* ---------- раскол: лучи от места удара, ветвление, редкие поперечные трещины; где клетку пересекает царапина — трещина идёт по борозде ---------- */
  function fracture(E) {
    var w = E.W, hh = E.H, Pp = E.P, R = E.R, D0 = Math.hypot(w, hh), M = 8, k = Math.min(1.5, Math.max(1, Math.min(w, hh) / 430)), cells = [], lines = [];
    var Rm = 0; [[0, 0], [w, 0], [0, hh], [w, hh]].forEach(function (c) { Rm = Math.max(Rm, Math.hypot(c[0] - Pp[0], c[1] - Pp[1])); }); Rm = (Rm + 30) * 1.35;
    var rnd = function (a, b) { return a + R() * (b - a); };
    function ray(th, r0) { var q = { th: th, n: [[r0, 0]], j: R() }, r = Math.max(r0, 10), a = 0; while (r < Rm) { r *= rnd(1.5, 2.3); a += rnd(-0.055, 0.055); q.n.push([r, a]); } return q; }
    function at(q, r) { var n = q.n, i = 0; while (i < n.length - 2 && n[i + 1][0] < r) i++; var A = pol(q, n[i]), B = pol(q, n[i + 1]), f = (r - n[i][0]) / (n[i + 1][0] - n[i][0]); return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]; }
    function pol(q, v) { return [Pp[0] + Math.cos(q.th + v[1]) * v[0], Pp[1] + Math.sin(q.th + v[1]) * v[0]]; }
    function side(q, a, b) { var o = [at(q, a)]; q.n.forEach(function (v) { if (v[0] > a + 0.5 && v[0] < b - 0.5) o.push(pol(q, v)); }); o.push(at(q, b)); return o; }
    var when = function (x, y, j) {   // трещина бежит рывком: быстро, остановка, ещё рывок до края
      var d = Math.hypot(x - Pp[0], y - Pp[1]), st = D0 * (0.16 + 0.34 * j); return d / (3600 - 1100 * j) + (d > st ? 0.12 + 0.13 * j + (d - st) / 4600 : 0);
    };
    function line(p, j, t0, sp, wd) { lines.push({ p: p, j: j, t0: t0, sp: sp, wd: wd }); }
    function sector(A, B, ra, rb, depth) {
      for (var g = 0; g < 12; g++) {
        var a = at(A, ra), b = at(B, rb), wd = Math.hypot(a[0] - b[0], a[1] - b[1]), rr = Math.min(ra, rb);
        if (rr > Rm * 0.72) return;
        if (depth < 4 && wd > rnd(62, 150) * k) {   // широкий сектор: от середины поперечной трещины уходит новый луч
          var f = rnd(0.36, 0.64), m = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], q = ray(Math.atan2(m[1] - Pp[1], m[0] - Pp[0]), Math.hypot(m[0] - Pp[0], m[1] - Pp[1]));
          line(side(q, q.n[0][0], Rm * 0.74), q.j, null, 0, rnd(0.5, 1.05)); sector(A, q, ra, q.n[0][0], depth + 1); sector(q, B, q.n[0][0], rb, depth + 1); return;
        }
        var far = rr > 120 * k, step = far && R() < 0.42 ? 9 : rnd(1.45, far ? 2.7 : 2.1), na = Math.min(Rm * 0.74, ra * step * rnd(0.86, 1.16) + 7), nb = Math.min(Rm * 0.74, rb * step * rnd(0.86, 1.16) + 7);
        var sa = side(A, ra, na), sb = side(B, rb, nb), a2 = sa[sa.length - 1], b2 = sb[sb.length - 1];
        if (R() < 0.34 && rr > 18 && wd > 16) { var up = R() < 0.5; if (up) { cells.push(sa.concat([b])); cells.push([b, a2].concat(sb.slice(1).reverse())); line([b, a2], R(), 'c', 1500, rnd(0.45, 0.8)); } else { cells.push([a].concat(sb.slice().reverse())); cells.push(sa.concat([b2])); line([a, b2], R(), 'c', 1500, rnd(0.45, 0.8)); } }
        else cells.push(sa.concat(sb.slice().reverse()));
        if (Math.min(na, nb) < Rm * 0.72) line([a2, b2], R(), 'c', 1500, rnd(0.4, 0.85));
        ra = na; rb = nb;
      }
    }
    var N = 13 + Math.floor(R() * 4), off = R() * 6.28, rays = [], r0 = [], i;
    for (i = 0; i < N; i++) { rays.push(ray(off + (i + 0.62 * (R() - 0.5)) / N * 6.2832, 0.01)); r0.push(rnd(9, 20) * k); }
    rays.forEach(function (q) { line(side(q, 3, Rm * 0.74), q.j, null, 0, rnd(0.75, 1.5)); });
    for (i = 0; i < N; i++) { var q0 = rays[i], q1 = rays[(i + 1) % N], u = r0[i], v = r0[(i + 1) % N]; cells.push([[Pp[0], Pp[1]]].concat(side(q0, 0.02, u).slice(1), side(q1, 0.02, v).slice(1).reverse())); line([at(q0, u), at(q1, v)], R(), 'c', 1500, 0.6); sector(q0, q1, u, v, 0); }
    /* обрезка по экрану */
    var clip = function (p, nx, ny, c) { var o = []; for (var q = 0; q < p.length; q++) { var a = p[q], b = p[(q + 1) % p.length], da = a[0] * nx + a[1] * ny - c, db = b[0] * nx + b[1] * ny - c; if (da <= 0) o.push(a); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { var t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
    var area = function (p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s / 2); };
    cells = cells.map(function (p) { p = clip(clip(clip(clip(p, -1, 0, M), 1, 0, w + M), 0, -1, M), 0, 1, hh + M); return p.filter(function (v, i) { var u = p[(i + 1) % p.length]; return u && Math.hypot(v[0] - u[0], v[1] - u[1]) > 0.4; }); }).filter(function (p) { return p.length > 2 && area(p) > 5; });
    /* борозды: клетка раскалывается вдоль царапины */
    E.cuts.forEach(function (c) {
      var pts = c.pts, inside = function (p, x, y) { var r = false; for (var i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; }, next = [];
      cells.forEach(function (p) {
        if (area(p) < 900 * k) { next.push(p); return; } var f = null, l = null; for (var i = 0; i < pts.length; i += 3) if (inside(p, pts[i][0], pts[i][1])) { if (!f) f = pts[i]; l = pts[i]; }
        if (!f || Math.hypot(l[0] - f[0], l[1] - f[1]) < 34 * k) { next.push(p); return; }
        var dx = l[0] - f[0], dy = l[1] - f[1], n = Math.hypot(dx, dy), nx = -dy / n, ny = dx / n, cc = f[0] * nx + f[1] * ny, a = clip(p, nx, ny, cc), b = clip(p, -nx, -ny, -cc);
        if (a.length < 3 || b.length < 3 || area(a) < 160 || area(b) < 160) { next.push(p); return; }
        next.push(a, b); var on = a.filter(function (v) { return Math.abs(v[0] * nx + v[1] * ny - cc) < 0.05; }); if (on.length >= 2) line([on[0], on[on.length - 1]], R(), 's', 2600, rnd(0.5, 0.95));
      }); cells = next;
    });
    /* трещины: ленты со временем прихода */
    var cr = [], bitsAt = [], last = 0;
    lines.forEach(function (e) {
      var ch = e.p, ts = ch.map(function (v) { return when(v[0], v[1], e.j); }), S = [0], i; for (i = 1; i < ch.length; i++) S.push(S[i - 1] + Math.hypot(ch[i][0] - ch[i - 1][0], ch[i][1] - ch[i - 1][1]));
      if (e.t0) { if (ts[0] > ts[ts.length - 1]) { ch = ch.slice().reverse(); ts.reverse(); S = S.map(function (x) { return S[S.length - 1] - x; }).reverse(); } var b0 = e.t0 === 'c' ? Math.max(ts[0], ts[ts.length - 1]) + 0.02 + 0.3 * R() * R() : ts[0] + 0.02; ts = S.map(function (x) { return b0 + x / e.sp; }); }
      var sd = R(), H = 9 * e.wd + 2;
      for (i = 0; i < ch.length - 1; i++) {
        var a = ch[i], b = ch[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5 || (Math.max(a[0], b[0]) < -20 || Math.min(a[0], b[0]) > w + 20 || Math.max(a[1], b[1]) < -20 || Math.min(a[1], b[1]) > hh + 20)) continue;
        var nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, br = 0.5 + 0.5 * (nx * E.L[0] + ny * E.L[1]), sg = Math.floor(br * 7.99) + Math.min(0.99, sd); last = Math.max(last, Math.min(ts[i + 1], 0.9));
        [[a, -3, ts[i], S[i]], [a, H, ts[i], S[i]], [b, -3, ts[i + 1], S[i + 1]], [b, -3, ts[i + 1], S[i + 1]], [a, H, ts[i], S[i]], [b, H, ts[i + 1], S[i + 1]]].forEach(function (v) { cr.push(v[0][0] + nx * v[1], v[0][1] + ny * v[1], v[3], v[1], v[2], sg, e.wd, 0); });
        if (R() < 0.5) { var f = R(); bitsAt.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, ts[i]]); }
      }
    });
    /* осколки: веер от центра, фаска, торцы, изнанка */
    var sv = [], T = 7 * k, r1, r2;
    cells.forEach(function (c) {
      var p = c, cx = 0, cy = 0, A2 = 0; p.forEach(function (v, i) { var u = p[(i + 1) % p.length], z = v[0] * u[1] - u[0] * v[1]; A2 += z; cx += (v[0] + u[0]) * z; cy += (v[1] + u[1]) * z; }); cx /= 3 * A2; cy /= 3 * A2; r1 = R(); r2 = R();
      var d = Math.hypot(cx - Pp[0], cy - Pp[1]), del = d / 3600 + 0.05 * R() + 0.34 * Math.pow(Math.min(1, d / (D0 * 0.8)), 1.6) * R();
      var put = function (x, y, z, ty, e, nx, ny) { sv.push(x, y, z, 0, ty, e, 0, 0, cx, cy, r1, r2, del, nx, ny, 0); };
      p.forEach(function (a, i) {
        var b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, h = (a[0] - cx) * nx + (a[1] - cy) * ny; if (h < 0) { nx = -nx; ny = -ny; h = -h; }
        put(cx, cy, 0, 0, h, nx, ny); put(a[0], a[1], 0, 0, 0, nx, ny); put(b[0], b[1], 0, 0, 0, nx, ny);
        put(cx, cy, -T, -1, h, nx, ny); put(b[0], b[1], -T, -1, 0, nx, ny); put(a[0], a[1], -T, -1, 0, nx, ny);
        put(a[0], a[1], 0, 1, 1, nx, ny); put(a[0], a[1], -T, 1, 0, nx, ny); put(b[0], b[1], 0, 1, 1, nx, ny); put(b[0], b[1], 0, 1, 1, nx, ny); put(a[0], a[1], -T, 1, 0, nx, ny); put(b[0], b[1], -T, 1, 0, nx, ny);
      });
    });
    return { cracks: cr, shards: sv, n: cells.length, last: last, bits: bitsAt };
  }

  /* ---------- слой ---------- */
  function on(t, n, f, o) { var g2 = guard(f); t.addEventListener(n, g2, o); if (ev) ev.offs.push(function () { t.removeEventListener(n, g2, o); }); }
  function guard(f) { return function (e) { try { return f(e); } catch (x) { abort('исключение: ' + (x && x.message || x), x); } }; }
  function mount(mode) {   // прозрачный слой поверх страницы: касания проходят сквозь него, страница листается как обычно
    var seed = SEED !== null ? SEED : Math.floor(cryptoRand() * 1e9), st = D.createElement('style');
    st.textContent = '.ck-root{position:fixed;left:0;top:0;width:100%;height:100%;height:100lvh;z-index:2147483390;pointer-events:none;overflow:hidden;contain:strict}.ck-cv{position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none}' +
      '.ck-cap{position:absolute;inset:0;pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}';
    var E = ev = { mode: mode, R: mulberry(seed), seed: seed, root: D.createElement('div'), cv: D.createElement('canvas'), st: st, cuts: [], cur: null, t: 0, lastTs: 0, raf: 0, L: [-0.55, -0.83], tip: [0, 0, 0], sh: [0, 0], P: [0, 0], G: 2500, bits: [], bitsTill: 0, crumb: 0, off: 0, offs: [], timers: [], dirty: true, dt: [] };
    D.head.appendChild(st); E.root.className = 'ck-root'; E.root.setAttribute('aria-hidden', 'true'); E.cv.className = 'ck-cv'; E.root.appendChild(E.cv); D.body.appendChild(E.root);
    var r = E.root.getBoundingClientRect(); E.W = Math.round(r.width); E.H = Math.round(r.height); if (E.W < 200 || E.H < 200) throw new Error('слой не построен');
    E.dpr = Math.min(CF.maxDpr, W.devicePixelRatio || 1, Math.sqrt(CF.maxCanvasPx / (E.W * E.H))); E.cv.width = Math.round(E.W * E.dpr); E.cv.height = Math.round(E.H * E.dpr);
    if (FAULT === 'throw') throw new Error('искусственный сбой');
    E.gl = makeGlass(E); E.gl.wipe(); E.ang = angle();
    watchGl(E);
    on(W, 'resize', onResize); on(W, 'orientationchange', onResize); on(D, 'visibilitychange', onVis); on(W, 'keydown', function (e) { if (e.key === 'Escape' || e.key === 'Esc') finish('Escape'); }, true);
    phase = 'scratching'; E.mounted = true;
    E.timers.push(setTimeout(guard(function () { E.gl.check(); }), 60)); return E;
  }
  function watchGl(E) { on(E.cv, 'webglcontextlost', function (e) { e.preventDefault(); if (ev === E && !E.dead && e.target === E.cv) abort('потерян контекст WebGL'); }); }
  function angle() { var s = W.screen && screen.orientation; return s && typeof s.angle === 'number' ? s.angle : +W.orientation || 0; }
  function onResize() {   // панель адреса слой не трогает (100lvh); поворот: царапины остаются на том же месте стекла
    var E = ev; if (!E || !E.gl) return;
    var r = E.root.getBoundingClientRect(), w = Math.round(r.width), hh = Math.round(r.height); if (w === E.W && Math.abs(hh - E.H) < 3) return;
    if (phase !== 'scratching') { finish('поворот или изменение размера'); return; }
    var a = ((angle() - E.ang) % 360 + 360) % 360, W0 = E.W, H0 = E.H, turn = (w > hh) !== (W0 > H0), f = !turn ? function (p) { return [p[0] / W0 * w, p[1] / H0 * hh]; } : a === 90 ? function (p) { return [p[1] / H0 * w, (1 - p[0] / W0) * hh]; } : function (p) { return [(1 - p[1] / H0) * w, p[0] / W0 * hh]; };
    if (!turn && Math.abs(w - W0) < 3) f = function (p) { return p; };
    E.cur = null; var old = E.cuts; E.cuts = []; E.ang = angle(); try { E.gl.free(); } catch (x) { /* нет */ } E.dead = false;
    var cv = D.createElement('canvas'); cv.className = 'ck-cv'; E.cv.remove(); E.cv = cv; E.root.appendChild(cv); E.W = w; E.H = hh; E.dpr = Math.min(CF.maxDpr, W.devicePixelRatio || 1, Math.sqrt(CF.maxCanvasPx / (w * hh))); cv.width = Math.round(w * E.dpr); cv.height = Math.round(hh * E.dpr); E.gl = makeGlass(E); watchGl(E);
    old.forEach(function (c) { E.cuts.push(cutFrom(c.pts.filter(function (p, i) { return i % 4 === 0 || i === c.pts.length - 1; }).map(f), c.seed, c.w)); }); redraw(E); saveLive(E);
  }
  function cutFrom(list, seed, w) { var c = { raw: [], pts: [], s: 0, seed: seed, w: w, sent: 0 }; list.forEach(function (p) { cutPush(c, p[0], p[1]); }); cutEnd(c); return c; }

  /* ---------- незаконченное стекло: царапины живут в этой вкладке и на соседних страницах семинаров ---------- */
  function saveLive(E) {
    if (DEMO) return; try { if (!E || !E.cuts.length) W.sessionStorage.removeItem(LIVE); else W.sessionStorage.setItem(LIVE, JSON.stringify({ v: 1, at: Date.now(), season: C.seasonId(), w: E.W, h: E.H, c: E.cuts.map(function (c) { return { s: +c.seed.toFixed(4), w: c.w, p: c.pts.filter(function (p, i) { return i % 5 === 0 || i === c.pts.length - 1; }).map(function (p) { return [Math.round(p[0]), Math.round(p[1])]; }) }; }) })); } catch (e) { /* нет */ }
  }
  function readLive() {
    if (DEMO) return null; var q = null; try { q = JSON.parse(W.sessionStorage.getItem(LIVE) || 'null'); } catch (e) { q = null; }
    if (!q || q.v !== 1 || q.season !== C.seasonId() || Date.now() - q.at > CF.sessionGapMin * 60000 || !q.c || !q.c.length || q.c.length >= CF.scratches || Math.abs(q.w - W.innerWidth) > 4) { if (q) try { W.sessionStorage.removeItem(LIVE); } catch (e) { /* нет */ } return null; }
    return q;
  }

  /* ---------- жест: листание пальцем или пером. Страница листается сама, модуль только смотрит на касание ---------- */
  var G = null;   // { x0, y0, x, y, live, pen, id }
  function noCut(t) {   // не листание: ползунки, поля, перетаскивание внутри модели
    for (var el = t; el && el.nodeType === 1 && el !== D.documentElement; el = el.parentElement) {
      if (isField(el) || (el.tagName === 'INPUT' && el.type === 'range') || el.getAttribute('draggable') === 'true' || el.getAttribute('role') === 'slider') return true;
      if (getComputedStyle(el).touchAction === 'none') return true;
    }
    return false;
  }
  function gStart(x, y, id, pen, target) {
    G = null; if (phase !== 'armed' && phase !== 'scratching') return; if (ev && (ev.cuts.length >= CF.scratches || ev.cur || ev.waiting)) return;
    if (noCut(target)) return; var why = unsafe(!!ev); if (why) { diag('листание без царапины: ' + why); return; }
    G = { x0: x, y0: y, x: x, y: y, id: id, pen: pen, live: false, list: [[x, y]], sy: W.pageYOffset, at: Date.now(), vx: 0, ask: null };
    if (!ev) G.ask = acq('crack', { ignoreQuiet: DEMO, onLost: function () { if (ev) abort('событие перехвачено'); } });   // пока палец разгоняется, занимаем событие
  }
  function gMove(x, y) {
    var g = G; if (!g) return; var now = Date.now(); g.vx = (x - g.x) / Math.max(8, now - g.at); g.x = x; g.y = y; g.at = now; g.sy = W.pageYOffset;
    if (!g.live) { g.list.push([x, y]); if (Math.hypot(x - g.x0, y - g.y0) < CF.minSwipePx) return; g.live = true; launch(g); return; }
    if (g.list) { g.list.push([x, y]); return; }
    var E = ev; if (!E || !E.cur) return; feed(E, x, y);
  }
  function glassY(E, tc) {   // Android прячет панель адреса во время прокрутки — вся страница съезжает; царапина должна остаться на том же месте стекла
    if (!E || E.noOff || device.os !== 'android' || typeof tc.screenY !== 'number') return; var b = tc.screenY - tc.clientY; if (E.bar === undefined) { E.bar = b; return; }
    var o = E.bar - b; if (Math.abs(o) > 130) { E.noOff = true; o = 0; } if (Math.abs(o - E.off) < 2) return; E.off = o; E.cv.style.transform = o ? 'translateY(' + o + 'px)' : '';
  }
  function feed(E, x, y) { var s0 = E.cur.s; cutPush(E.cur, x, y - E.off); E.tip = [x, y - E.off, 1]; spray(E, E.cur, E.cur.s - s0); kick(); }
  function launch(g) {   // палец прошёл порог: первая царапина открывает событие
    var go = function (ok) {
      if (!ok) { G = null; return; }
      if (!ev) { if (!canShow()) { C.events.release('crack', { quiet: false }); G = null; return; } try { mount(DEMO ? 'demo' : 'auto'); } catch (e) { abort('старт: ' + (e && e.message || e), e); return; } markShown(); diag('первая царапина (' + ev.W + '×' + ev.H + ' @' + ev.dpr.toFixed(2) + ')'); }
      var E = ev; if (E.cuts.length >= CF.scratches) return;
      E.cur = newCut(E, g.pen); E.cuts.push(E.cur); g.list.forEach(function (p) { feed(E, p[0], p[1]); }); g.list = null; if (g.over) gEnd2(E);
    };
    if (g.ask) g.ask.then(guard(go)); else go(true);
  }
  function gEnd() { var g = G; G = null; if (!g) return; if (!g.live) { if (g.ask && !ev) g.ask.then(function (ok) { if (ok && !ev) C.events.release('crack', { quiet: false }); }); return; } g.over = true; if (ev && ev.cur && !g.list) gEnd2(ev); }
  function gEnd2(E) {
    var c = E.cur; if (!c) return; cutEnd(c); E.cur = null; E.tipOff = true; var e = c.pts[c.pts.length - 1];
    for (var i = 0; i < 7; i++) bit(E, e[0], e[1], (E.R() - 0.5) * 190, (E.R() - 0.7) * 170, 60 * E.R(), 1 + 2.6 * E.R(), E.t, 0.6 + 0.5 * E.R(), 0);
    diag('царапина ' + E.cuts.length + ' (' + Math.round(c.s) + ' px)'); snapPrepare(); kick();
    if (E.cuts.length >= CF.scratches) { E.waiting = true; grab(E); saveLive(null); E.timers.push(setTimeout(guard(function () { if (ev === E) crack(E); }), CF.crackDelayMs)); } else { saveLive(E); if (E.cuts.length === CF.scratches - 1) E.timers.push(setTimeout(guard(function () { if (ev === E) hair(E); }), 260)); }
  }
  function hair(E) {   // после третьей: от борозд пошли волосяные трещинки — стекло едва держит
    if (phase !== 'scratching') return; var arr = [], R = E.R;
    E.cuts.forEach(function (c, ci) {
      for (var j = 0; j < 2; j++) {
        var i = Math.floor((0.2 + 0.6 * R()) * (c.pts.length - 6)) + 3, p = c.pts[i], q = c.pts[Math.max(0, i - 3)]; if (!p || !q) continue; var a = Math.atan2(p[1] - q[1], p[0] - q[0]) + (R() < 0.5 ? -1 : 1) * (0.7 + 0.7 * R()), x = p[0], y = p[1], t = 0.05 + ci * 0.11 + 0.3 * R(), s = 0, n = 2 + Math.floor(R() * 3), sd = R();
        for (var k = 0; k < n; k++) {
          var l = 11 + 20 * R(), x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l, nx = -Math.sin(a), ny = Math.cos(a), w = 0.5 - 0.08 * k, H = 6, t2 = t + l / 260;
          [[x, y, -3, t, s], [x, y, H, t, s], [x2, y2, -3, t2, s + l], [x2, y2, -3, t2, s + l], [x, y, H, t, s], [x2, y2, H, t2, s + l]].forEach(function (v) { arr.push(v[0] + nx * v[2], v[1] + ny * v[2], v[4], v[2], v[3], 5 + sd * 0.99, w, 0); }); x = x2; y = y2; t = t2; s += l; a += (R() - 0.5) * 0.7;
        }
      }
    });
    E.hair = arr; E.hairT = E.t; E.gl.setCracks(arr); kick();
  }
  function grab(E) {   // последние мгновения: страница под стеклом замирает, жесты больше не проходят
    if (E.cap) return; E.cap = D.createElement('div'); E.cap.className = 'ck-cap'; E.root.appendChild(E.cap); E.sx = W.pageXOffset; E.sy = W.pageYOffset;
    on(E.cap, 'touchmove', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false }); on(E.cap, 'wheel', function (e) { e.preventDefault(); }, { passive: false }); on(E.cap, 'contextmenu', function (e) { e.preventDefault(); });
  }
  function still(E) { try { W.scrollTo({ left: E.sx, top: E.sy, behavior: 'instant' }); } catch (e) { W.scrollTo(E.sx, E.sy); } }

  /* ---------- треск и разлёт ---------- */
  function crack(E) {
    if (E.off) { E.cuts.forEach(function (c) { c.pts.forEach(function (p) { p[1] += E.off; }); }); E.off = 0; E.cv.style.transform = ''; redraw(E); }
    phase = 'cracking'; E.tc = E.t; if (E.dt.length > 20) { var q = E.dt.slice().sort(function (a, b) { return a - b; }); E.low = q[q.length >> 1] > 28; } E.sx = W.pageXOffset; E.sy = W.pageYOffset; still(E); on(W, 'scroll', function () { if (phase === 'cracking' && (Math.abs(W.pageYOffset - E.sy) > 1 || Math.abs(W.pageXOffset - E.sx) > 1)) still(E); });
    try { C.holdSnow && C.holdSnow(true); } catch (x) { /* нет */ }
    /* место удара — точка четвёртой царапины ближе к середине экрана */
    var c = E.cuts[E.cuts.length - 1], best = 1e9, cx = E.W / 2, cy = E.H * 0.46; c.pts.forEach(function (p) { var d = Math.hypot((p[0] - cx) * 1.2, p[1] - cy); if (d < best) { best = d; E.P = [p[0], p[1]]; } });
    E.P = [Math.min(E.W - 40, Math.max(40, E.P[0])), Math.min(E.H - 60, Math.max(60, E.P[1]))];
    var t0 = performance.now(), F = fracture(E); E.shN = F.n; E.crLast = F.last; E.gl.setCracks(F.cracks); E.gl.setShards(F.shards); E.gl.cut(blotch(E.P[0], E.P[1], 46, E.R())); E.planMs = Math.round(performance.now() - t0);
    var R = E.R, T = E.t; F.bits.forEach(function (b) { bit(E, b[0], b[1], (R() - 0.5) * 150, (R() - 0.75) * 150, 40 + 160 * R(), 0.9 + 3 * R() * R(), T + b[2], 0.6 + 0.6 * R(), 0); });
    for (var i = 0; i < 46; i++) { var a = R() * 6.283, v = 70 + 420 * R() * R(); bit(E, E.P[0], E.P[1], Math.cos(a) * v, Math.sin(a) * v - 80, 260 * R(), 1 + 4.5 * R() * R(), T + 0.02 * R(), 0.6 + 0.6 * R(), i % 5 ? 0 : 1); }
    E.jolt = [[0, 5]]; E.timers.push(setTimeout(guard(function () { takeSnap(E); }), 230)); kick();
  }
  function takeSnap(E) {   // снимок делается, когда трещины уже замерли: пауза в отрисовке не видна
    if (ev !== E) return; if (FAULT === 'snap') { E.snap = 'нет'; return; }
    snapPage(E.W, E.H, E.dpr).then(guard(function (c) { if (ev !== E || phase !== 'cracking' || E.snap) return; E.gl.page(c); E.snap = 'есть'; E.snapInfo = c.info; E.snapT = E.t - E.tc; c.width = c.height = 1; }), function (e) { if (ev === E && !E.snap) { E.snap = 'нет'; diag('снимок страницы не получился — стекло лопнет без него', e); } });
  }
  function burst(E) {
    phase = 'burst'; E.tb = E.t; var R = E.R, n = E.low ? 150 : Math.min(520, Math.round(E.W * E.H / 1150)), D0 = Math.hypot(E.W, E.H); E.bits = E.bits.filter(function (b) { return b[8] + b[9] > E.t; });
    for (var i = 0; i < n; i++) {
      var a = R() * 6.283, r = Math.pow(R(), 0.62) * D0 * 0.62, x = E.P[0] + Math.cos(a) * r, y = E.P[1] + Math.sin(a) * r; if (x < -10 || y < -10 || x > E.W + 10 || y > E.H + 10) continue;
      var k = Math.exp(-r / 230), v = 120 + (900 * R() + 240) * k + 160 * R(), dust = i % 7 === 0; bit(E, x, y, Math.cos(a) * v, Math.sin(a) * v - 230 * R(), (1500 * R() * R() + 200) * (0.25 + k) - 120, dust ? 16 + 34 * R() : 1.6 + 8.5 * Math.pow(R(), 3), E.t + r / 3600 + 0.04 * R(), dust ? 0.8 + 0.7 * R() : 0.8 + 0.9 * R(), dust ? 1 : 0);
    }
    E.jolt.push([E.t - E.tc, 9]);
  }
  function giveBack(E) {   // управление — как только страница снова видна; последние осколки падают уже поверх рабочей страницы
    if (E.back) return; E.back = true; if (E.cap) { E.cap.remove(); E.cap = null; }
    var until = Date.now() + 350, eat = function (e) { if (Date.now() < until) { e.stopPropagation(); e.preventDefault(); } D.removeEventListener('click', eat, true); }; D.addEventListener('click', eat, true); setTimeout(function () { D.removeEventListener('click', eat, true); }, 400);
  }

  /* ---------- кадр ---------- */
  function kick() { if (ev && !ev.raf && !D.hidden) ev.raf = W.requestAnimationFrame(guard(frame)); }
  function pushBits(E) { if (!E.bitsNew) return; E.bitsNew = false; if (E.bits.length > 700) E.bits.splice(0, E.bits.length - 700); var a = new Float32Array(E.bits.length * 12); E.bits.forEach(function (b, i) { a.set([b[0], b[1], 0, 0, b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11]], i * 12); }); E.gl.setBits(a); }
  function frame(ts) {
    var E = ev; if (!E) return; E.raf = 0; var dt = E.lastTs ? Math.min(0.05, (ts - E.lastTs) / 1000) : 1 / 60; if (E.lastTs && ts - E.lastTs < 200) E.dt.push(ts - E.lastTs); E.lastTs = ts; E.t += HOLD !== null && phase === 'burst' && E.t - E.tb >= HOLD ? 0 : dt;
    var g = E.gl, busy = false;
    if (phase === 'scratching') {
      if (E.cur) { ghost(E); g.cut(cutStrip(E.cur)); busy = !!G; } else if (E.cuts.length) { var l = E.cuts[E.cuts.length - 1]; if (l.sent < l.pts.length) g.cut(cutStrip(l)); }
      if (!E.cur && E.tip[2] > 0) { E.tip[2] = Math.max(0, E.tip[2] - dt * 2.2); busy = true; }
      if (E.hair && E.t - E.hairT < 1.6) busy = true;
      if (E.t < E.bitsTill) busy = true; else if (E.bits.length) { E.bits = []; E.bitsNew = true; }
      pushBits(E); g.begin(); g.glass(); if (E.hair) g.cracks(E.t - E.hairT, 0.9); g.bits(E.t, 0);
      if (busy || E.dirty) { E.dirty = false; kick(); } else E.lastTs = 0; return;
    }
    var tc = E.t - E.tc; E.sh = shake(E, tc); pushBits(E); g.begin();
    if (phase === 'cracking') {
      if (E.snap === 'есть' && E.j1 === undefined && tc > Math.max(0.62, E.crLast * 0.86)) { E.j1 = tc; E.jolt.push([tc, 4]); }
      if (!E.snap && tc > CF.snapWaitSec) E.snap = 'поздно';
      if (E.snap && E.snap !== 'есть' && E.j1 === undefined && tc > Math.max(0.62, E.crLast * 0.86)) { E.j1 = tc; E.jolt.push([tc, 4]); }
      var tj = E.j1 === undefined ? -1 : tc - E.j1, tilt = tj < 0 ? 0 : 0.45 * sstep(tj / 0.07) + 0.6 * sstep((tj - 0.3) / 0.06) + 0.25 * sstep((tj - 0.46) / 0.12); if (tj >= 0.3 && !E.j2) { E.j2 = 1; E.jolt.push([tc, 6]); }
      if (tj >= 0 && E.snap === 'есть') { g.dark(-1, 0, 1); g.shards(-1, tilt); } else { g.glass(); if (tj >= 0) g.shards(-1, tilt); }
      g.cracks(tc, 1); g.bits(E.t, 0);
      if (tj > 0.6) { E.tiltEnd = tilt; burst(E); }
    } else {
      var tb = E.t - E.tb, sp = tb < 0.1 ? 1 : 1 - 0.62 * sstep((tb - 0.1) / 0.16) + 0.75 * sstep((tb - 0.62) / 0.4); E.ts = (E.ts || 0) + (HOLD !== null && tb >= HOLD ? 0 : dt) * sp; var real = E.snap === 'есть', b0 = 0.62, b1 = 1.5;
      if (real) g.dark(tb, b0, b1); g.shards(E.ts, E.tiltEnd); if (tb < 0.09) g.cracks(tc, 1 - tb / 0.09); g.bits(E.t - tb + E.ts, real ? 1 - sstep((tb - b0) / (b1 - b0)) : 0);
      if (tb > (real ? b1 : 0.9)) giveBack(E);
      if (tb > 2.5) { finish('стекло лопнуло'); return; }
    }
    kick();
  }
  function shake(E, t) { var x = 0, y = 0; E.jolt.forEach(function (j, i) { var d = t - j[0]; if (d >= 0 && d < 0.4) { var a = j[1] * Math.exp(-d * 15); x += a * Math.sin(d * 118 + i * 2); y += a * Math.cos(d * 97 + i); } }); return E.snap === 'есть' && E.j1 !== undefined ? [x * 0.6, y * 0.6] : [x * 0.25, y * 0.25]; }
  function ghost(E) {   // Android во время прокрутки присылает касания редко: между ними острие ведёт сама прокрутка
    var g = G; if (!g || !g.live || g.list || Date.now() - g.at < 40) return; var dy = W.pageYOffset - g.sy; if (Math.abs(dy) < 2) return; var x = g.x + g.vx * Math.min(200, Date.now() - g.at), y = g.y - dy;
    if (y > 0 && y < E.H) feed(E, Math.min(E.W, Math.max(0, x)), y);
  }

  /* ---------- окончание ---------- */
  function finish(why) { var E = ev; if (!E) return; var n = E.cuts.length, was = phase; saveLive(null); giveBack(E); cleanup(E); phase = DEMO ? 'armed' : 'finished'; lastEnd = { how: 'finished', why: why, from: was, cuts: n, snap: E.snap || null, info: E.snapInfo || null, shards: E.shN || 0, at: Date.now() }; diag('событие завершено: ' + why); }
  function abort(why, e) {   // аварийное снятие: страница сразу доступна
    var E = ev; diag('аварийное снятие: ' + why, e); G = null; saveLive(null);
    if (E) { try { cleanup(E); } catch (x) { /* продолжать */ } } else if (C.events.current === 'crack') C.events.release('crack', { quiet: false });
    try { Array.prototype.forEach.call(D.querySelectorAll('.ck-root'), function (n) { n.remove(); }); } catch (x) { /* нет */ }
    phase = 'aborted'; lastEnd = { how: 'aborted', why: why, at: Date.now() };
  }
  function cleanup(E) {   // идемпотентно
    if (!E || E.cleaned) return; E.cleaned = true; G = null; if (E.raf) W.cancelAnimationFrame(E.raf); E.raf = 0;
    E.timers.forEach(clearTimeout); E.offs.forEach(function (f) { try { f(); } catch (x) { /* нет */ } }); E.offs = [];
    try { if (E.gl) E.gl.free(); } catch (x) { /* нет */ } E.root.remove(); E.st.remove(); if (ev === E) ev = null; snapKit = null;
    try { C.holdSnow && C.holdSnow(false); } catch (x) { /* нет */ }
    C.events.release('crack', DEMO || !E.mounted || E.parked ? { quiet: false } : undefined);
  }
  function onVis() {
    var E = ev; if (!E) return;
    if (D.hidden) { if (E.raf) { W.cancelAnimationFrame(E.raf); E.raf = 0; } if (E.cur) { cutEnd(E.cur); E.cur = null; } G = null; if (phase !== 'scratching') { finish('вкладка скрыта'); return; } E.hide = setTimeout(guard(function () { if (ev === E && D.hidden) park('долго в фоне'); }), 60000); E.timers.push(E.hide); return; }
    clearTimeout(E.hide); E.lastTs = 0; E.dirty = true; kick();
  }
  function park(why) { var E = ev; if (!E) return; saveLive(E); E.parked = true; cleanup(E); phase = 'idle'; diag('царапины отложены: ' + why); }   // событие освобождено, царапины вернутся вместе с читателем
  function restore() {   // соседняя страница семинара или возвращение на вкладку: те же царапины на том же стекле
    if (ev || busyStart || D.hidden || !C.on() || C.reducedMotion()) return; var q = readLive(); if (!q) return; busyStart = true;
    acq('crack', { onLost: function () { if (ev) abort('событие перехвачено'); } }).then(guard(function (ok) {
      busyStart = false; if (!ok) return; if (ev) return;
      try { var E = mount('restore'); q.c.forEach(function (c) { E.cuts.push(cutFrom(c.p, c.s, c.w)); }); redraw(E); E.hair = null; if (E.cuts.length === CF.scratches - 1) hair(E); diag('царапины на месте: ' + q.c.length); } catch (e) { abort('возврат царапин: ' + (e && e.message || e), e); }
    }), function (e) { busyStart = false; diag('координатор', e); });
  }
  function onTheme() { if (ev) { ev.dirty = true; kick(); } }

  /* =====================================================================
     5. Планировщик: сеанс, розыгрыш, задержка, частота; событие начинает сам читатель — следующим листанием
     ===================================================================== */
  var lastTick = Date.now(), busyStart = false, tickN = 0;
  function present() { return !D.hidden && ((D.hasFocus && D.hasFocus()) || Date.now() - lastAct < 120000); }
  function offNow() {   // оформление выключено: выигранный показ отменяется
    update(function (st) { if (st.sess && st.sess.res === 'win' && !st.sess.done) { st.sess.res = 'off'; return st; } return null; });
    if (phase === 'scheduled' || phase === 'armed') phase = 'idle';
  }
  function canShow() { if (DEMO) return true; var st = read(), s = st.sess; return !!(s && s.res === 'win' && !s.done && !blocked(st, Date.now())); }
  function markShown() {   // метка «раз за сезон» — с первой царапиной, после успешного построения слоя
    if (DEMO) return; update(function (st) { var s = st.sess; if (!s || s.done) return null; st.last = Date.now(); st.season = C.seasonId(); s.done = true; s.res = 'shown'; return st; }).catch(function (e) { diag('хранилище', e); });
  }
  function tick() {
    var now = Date.now(), dt = Math.min(Math.max(now - lastTick, 0), 2000) / 1000; lastTick = now; tickN++;
    if (ev && (!C.on() || (phase !== 'scratching' && now - (ev.wd || (ev.wd = now)) > 9000))) { abort(C.on() ? 'предельная длительность' : 'оформление выключено'); return; }
    if (ev || busyStart || DEMO) return;
    if (!C.on()) { offNow(); return; }
    if (!present()) return;
    if (tickN % 5 === 1) restore();
    var ready = false;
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
      if (s.res === 'win' && !s.done) { s.acc = Math.min(s.acc + dt, 1e6); s.seen = now; ch = true; ready = s.acc >= s.target; }
      return ch ? st : null;
    }).then(function (st) {
      if (ev || G) return;
      var win = st && st.sess && st.sess.res === 'win' && !st.sess.done; phase = win ? (ready ? 'armed' : 'scheduled') : (phase === 'finished' || phase === 'aborted' ? phase : 'idle');
      if (phase === 'armed') snapPrepare();
    }, function (e) { diag('хранилище', e); });
  }

  function demoPanel() {}

  /* ---------- API для проверки (на публичном сайте — только чтение состояния) ---------- */
  var api = {
    state: function () {
      var s = read();
      return { phase: phase, device: device, page: PAGE_OK, demo: DEMO, test: TEST, local: LOCAL, store: !!STORE, key: KEY, probability: PROB,
        session: s.sess ? { res: s.sess.res, acc: Math.round(s.sess.acc), target: Math.round(s.sess.target || 0), done: !!s.sess.done } : null,
        last: s.last || 0, shownSeason: s.season || 0, seasonId: C.seasonId(), touchSeen: touchSeen, unsafe: unsafe(!!ev), lastEnd: lastEnd, busy: !!(ev && ev.raf),
        event: ev ? { mode: ev.mode, cuts: ev.cuts.length, len: ev.cuts.map(function (c) { return Math.round(c.s); }), t: +ev.t.toFixed(2), W: ev.W, H: ev.H, dpr: +ev.dpr.toFixed(2), snap: ev.snap || null, snapT: ev.snapT, info: ev.snapInfo || null, planMs: ev.planMs, shards: ev.shN || 0, low: !!ev.low, off: ev.off, tc: ev.tc === undefined ? null : +(ev.t - ev.tc).toFixed(3), tb: ev.tb === undefined ? null : +(ev.t - ev.tb).toFixed(3), back: !!ev.back } : null,
        config: CF, diag: diagLog.slice() };
    },
    classify: classify, signals: signals
  };
  WT.crack = api;

  /* ---------- запуск ---------- */
  function startModule() {
    if (!CF.enabled || !C.features.iceCrack || !PAGE_OK) { diag('модуль выключен или страница не подходит'); return; }
    if (!DEMO) {
      if (!device.ok) { diag('устройство не подходит: ' + device.why); return; }
      if (!STORE) { diag('localStorage недоступен — автоматический запуск выключен'); return; }
    }
    if (!W.PointerEvent || !W.requestAnimationFrame || !W.WebGL2RenderingContext) { diag('нет Pointer Events / WebGL 2 — не запускается'); return; }
    var S = C.scope ? C.scope() : null;   // таймеры и обработчики — только пока оформление включено
    var listen = function (t, n, f, o) { if (S) S.listen(t, n, f, o); else t.addEventListener(n, f, o); }, pas = { passive: true };
    var penAt = null;
    ['pointerdown', 'keydown', 'input', 'wheel', 'scroll'].forEach(function (n) { listen(D, n, function (e) { lastAct = Date.now(); if (n === 'pointerdown') { lastPtrType = e.pointerType || ''; if (/^(touch|pen)$/.test(e.pointerType) && e.isTrusted) touchSeen = true; } }, { capture: true, passive: true }); });
    listen(W, 'touchstart', guard(function (e) {
      if (e.touches.length > 1 || e.defaultPrevented) { gEnd(); return; } var t = e.changedTouches[0]; if (ev && ev.cap) return; glassY(ev, t); gStart(t.clientX, t.clientY, t.identifier, t.touchType === 'stylus' || lastPtrType === 'pen', e.target);
    }), pas);
    // перо без касаний (планшеты с Windows): браузер сообщает о нём только указателем; там, где перо даёт касания (iPad, Android), работает обычный путь
    listen(W, 'touchstart', function () { penAt = null; }, { capture: true, passive: true });
    listen(W, 'pointerdown', guard(function (e) { penAt = e.pointerType === 'pen' && e.isPrimary && e.button === 0 && !e.defaultPrevented ? { x: e.clientX, y: e.clientY, id: e.pointerId, t: e.target } : null; }), { passive: true });
    listen(W, 'pointermove', guard(function (e) {
      if (e.pointerType !== 'pen') return; var a = penAt;
      if (a && e.pointerId === a.id && (e.buttons & 1)) { penAt = null; if (ev && ev.cap) return; gStart(a.x, a.y, 'p', true, a.t); }
      if (G && G.id === 'p') { if (!(e.buttons & 1)) gEnd(); else gMove(e.clientX, e.clientY); }
    }), { passive: true });
    ['pointerup', 'pointercancel'].forEach(function (n) { listen(W, n, guard(function (e) { if (e.pointerType === 'pen') { penAt = null; if (G && G.id === 'p') gEnd(); } }), { passive: true }); });
    listen(W, 'touchmove', guard(function (e) {
      if (!G) return; if (e.defaultPrevented) { if (!G.live) { gEnd(); } return; } for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; if (t.identifier === G.id) { glassY(ev, t); gMove(t.clientX, t.clientY); } }
    }), pas);
    listen(W, 'touchend', guard(gEnd), pas); listen(W, 'touchcancel', guard(gEnd), pas);
    if (DEMO) {   // демо на компьютере: мышь с нажатой кнопкой
      listen(W, 'pointerdown', guard(function (e) { if (e.pointerType === 'mouse' && e.button === 0 && !(e.target.closest && e.target.closest('button,a,input,.ck-demo'))) gStart(e.clientX, e.clientY, 'm', false, e.target); }));
      listen(W, 'pointermove', guard(function (e) { if (e.pointerType === 'mouse' && G && G.id === 'm') (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(function (q) { gMove(q.clientX, q.clientY); }); }));
      listen(W, 'pointerup', guard(function (e) { if (e.pointerType === 'mouse') gEnd(); }));
    }
    listen(W, 'hashchange', function () { lastNav = Date.now(); });
    listen(W, 'pagehide', function () { if (!ev) return; if (phase === 'scratching') park('уход со страницы'); else finish('уход со страницы'); });
    listen(W, 'pageshow', function (e) { if (e.persisted) { lastTick = Date.now(); restore(); } });
    listen(D, 'visibilitychange', function () { if (!D.hidden && !ev) restore(); });
    C.events.on('theme', function () { try { onTheme(); } catch (e) { abort('смена темы', e); } });
    C.events.on('change', function () { if (!C.on()) { if (ev) { saveLive(null); abort('оформление выключено'); } if (!DEMO) offNow(); } });
    if (S) { S.every(tick, 1000); S.add(function () { lastTick = Date.now(); }); } else setInterval(tick, 1000);
    if (DEMO) { phase = 'armed'; snapPrepare(); demoPanel(); if (AUTOSTART) setTimeout(function () { api.play(); }, 1200); } else restore();
    diag('готов: ' + (DEMO ? 'демо' : TEST ? 'проверка (тестовый ключ)' : 'рабочий режим') + ', устройство — ' + (device.ok ? device.kind + ' (' + device.os + ')' : 'нет'));
  }
  try { startModule(); } catch (e) { diag('модуль не запущен', e); }
})();
