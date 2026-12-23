/* MAZUNIN / EDU — «Полночный салют» v2.0 (новогодний модуль зимнего оформления), 22.12.2026.
   Источник движка: офлайн-превью v4 (проект P40 «EDU • Полночный салют»); на сайте нет панели предпросмотра, виртуальных часов
   и ручного запуска — только календарь устройства.
   Загружается только зимней оболочкой (winter-theme.js), если оформление включено (сезон и выбор посетителя) и флаг
   WINTER_FEATURES.midnightSalute = true, и только 31 декабря и 1 января. Без сети, библиотек, звука и телеметрии.

   Сценарий: 1 января с 00:00:00 до 00:02:00 по местному времени устройства поверх страницы идёт двухминутный салют. С 00:00:05
   до 00:00:15 — открытка «С Новым ГГГГ годом!»; затем затемнение слабеет до 40 %, и текст задания читается без остановки. Кто
   открыл страницу позже (с 00:00:14 до 00:01:57), видит короткое поздравление на 5 с и только оставшуюся часть показа.
   С 00:02:00 ничего не показывается. На время показа страница — в ночной теме (html[data-theme="dark"]); в 00:02, по кнопке
   «Остановить салют», по Esc и при выключении оформления возвращается прежнее значение атрибута. Выбор посетителя (тема,
   «Зимнее оформление») не меняется и никуда не записывается: модуль ничего не пишет в localStorage и sessionStorage.
   Среди залпов — пять клеточных фигур, каждая один раз за показ: ДНК, митохондрия, аппарат Гольджи, ядро с хромосомами,
   веретено деления (решение владельца 22.12.2026).
   Уменьшение движения — только статичная открытка без вспышек и анимации; тема меняется мгновенно.
   Координатор (решение владельца 18.12.2026): салют главнее остальных пасхалок. С 23:59:55 модуль держит общее событие
   'salute' с приоритетом (preempt): идущая пасхалка — Гринч, «Замёрзший семинар», «Снежный шар», митохондрия — прерывается
   в этой и в других вкладках; тот же салют в другой вкладке не прерывается, а идёт вместе. После салюта (окончание в 00:02,
   «Остановить салют», Esc, выключение оформления) действует обычная общая пауза: остальные пасхалки — не раньше чем через
   15 минут активного пребывания на страницах курсов. Если захватить событие всё же не удалось (сбой хранилища), вместо
   салюта — только короткое поздравление. */
(function () {
'use strict';
var W = window, D = document, ROOT = D.documentElement;
try { if (W.self !== W.top) return; } catch (e) { return; }
if (W.__eduSalute) return; W.__eduSalute = true;
var WT = W.EDUWinter, C = WT && WT.ctx;
if (!C || !C.scope || !C.events || typeof C.events.acquire !== 'function') return;   // оболочка прежней версии — модуль молчит
/* Где тема страницы хранится в другом атрибуте (входная страница edu.mazunin.science, mazunin.science), его называет ctx.themeAttr;
   слова открытки для страниц вне курсов — ctx.saluteText. На страницах курсов — значения ниже. */
var TA=C.themeAttr||'data-theme';
var TX={brand:'MAZUNIN / EDU', title:'С Новым # годом!', wish:'Пусть новый год принесёт вам радость открытий, вдохновение и веру в себя.', sign:'Кафедра биологии и генетики',
  stop:'Остановить салют', close:'Закрыть поздравление', done:'Салют завершён, обычное зимнее оформление вернулось.',
  stopped:'Салют остановлен, обычное зимнее оформление вернулось.', off:'Салют остановлен: зимнее оформление выключено.'};
if(C.saluteText) for(var txk in C.saluteText) TX[txk]=C.saluteText[txk];
function hello(y){ return TX.title.replace('#',y); }
var TITLE=TX.title.replace('#','<span class="wts-year"></span>');

/* ════════════════════ 1. Время и окно события (чистые функции) ════════════════════ */
var SHOW_LEN=120, PRELUDE=5, GREET_IN=5, GREET_OUT=15, NIGHT_OFF=1.2, VEIL_AFTER=.4, LATE_DUR=5;

/* Возвращает фазу по местному времени устройства. year — год из даты события (1 января). */
function midnightWindow(ms){
  var d=new Date(ms), mo=d.getMonth(), da=d.getDate(), h=d.getHours(), mi=d.getMinutes(), s=d.getSeconds();
  if(mo===0&&da===1&&h===0&&mi<2){
    var m0=new Date(d.getFullYear(),0,1,0,0,0,0).getTime();
    return {phase:'show',t:(ms-m0)/1000,year:d.getFullYear()};
  }
  if(mo===11&&da===31&&h===23&&mi===59&&s>=60-PRELUDE){
    var n0=new Date(d.getFullYear()+1,0,1,0,0,0,0).getTime();
    return {phase:'prelude',t:(ms-n0)/1000,year:d.getFullYear()+1};
  }
  return {phase:'idle',t:0,year:0};
}
function greetOpacity(t){
  if(t<GREET_IN||t>=GREET_OUT) return 0;
  var a=Math.min(1,(t-GREET_IN)/1.5), b=Math.min(1,(GREET_OUT-t)/1.5);
  a=Math.min(a,b); return a*a*(3-2*a);
}
/* Итоговое решение: что показывать. stopped — год, для которого посетитель нажал «Остановить». */
/* Короткое поздравление тем, кто пришёл после большой открытки: arrival — момент входа в секундах показа */
/* Короткое поздравление на LATE_DUR секунд, начиная с t0 (секунды показа) */
function toast(t,t0){
  var d=t-t0; if(d<0||d>=LATE_DUR||t>=SHOW_LEN) return 0;
  var a=Math.max(0,Math.min(1,d/.6,(LATE_DUR-d)/.6,(SHOW_LEN-t)/.6)); return a*a*(3-2*a);
}
/* Тем, кто пришёл после большой открытки: arrival — момент входа в секундах показа */
function lateGreet(t,arrival){
  if(arrival==null||arrival<GREET_OUT-1.5||SHOW_LEN-arrival<3) return 0;
  return toast(t,arrival);
}
/* Итоговое решение для кадра. o: winter — оформление включено; reduced — уменьшение движения; stopped — год, для которого
   посетитель остановил показ; arrival — момент входа; lock — 'held' | 'pending' | 'refused' (общее событие координатора). */
function decide(ms,o){
  var w=midnightWindow(ms);
  var r={mode:'none',phase:w.phase,t:w.t,year:w.year,remaining:0,greet:0,mini:0,calm:false,veil:0,fade:1,night:false};
  if(!o.winter) return r;                                  // оформление выключено: событие не запускается
  if(w.phase==='prelude'){ r.mode='prelude'; r.calm=true; return r; }
  if(w.phase!=='show'||o.stopped===w.year) return r;
  r.remaining=SHOW_LEN-w.t;
  if(o.lock==='pending'){ r.mode='wait'; return r; }       // доли секунды, пока координатор отвечает
  if(o.lock!=='held'){                                     // идёт другое событие: без салюта, только короткое поздравление
    if(!o.reduced) r.mini=toast(w.t,Math.max(1,o.arrival==null?1:o.arrival));
    r.mode=r.mini>0?'quiet':'none'; return r;
  }
  r.calm=true; r.night=true;
  if(o.reduced){ r.mode='static'; r.greet=1; return r; }   // без движения и вспышек; тема меняется мгновенно
  r.night = w.t < SHOW_LEN-NIGHT_OFF;                      // обратный переход темы (0,9 с) завершается до 00:02
  r.mode='show'; r.greet=greetOpacity(w.t);
  // после исчезновения большой открытки затемнение за 2 с слабеет до 40 %: текст задания читается без остановки
  var dim = w.t<GREET_OUT ? 1 : Math.max(VEIL_AFTER, 1-(w.t-GREET_OUT)/2*(1-VEIL_AFTER));
  r.veil=Math.max(0,Math.min(1,w.t/2.5,(SHOW_LEN-w.t)/2.5))*dim;
  r.mini=lateGreet(w.t,o.arrival);
  r.fade=Math.max(0,Math.min(1,(SHOW_LEN-NIGHT_OFF-1.2-w.t)/3));   // залпы догорают до возврата темы
  return r;
}
/* Ближайший момент, когда пора проснуться: начало прелюдии (31 декабря 23:59:55 по местному времени) */
function nextPrelude(ms){
  var d=new Date(ms), y=d.getFullYear(), p=new Date(y,11,31,23,59,60-PRELUDE,0).getTime();
  return ms<p ? p : new Date(y+1,11,31,23,59,60-PRELUDE,0).getTime();
}

/* ════════════════════ 2. Программа залпов (детерминирована по году) ════════════════════ */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/* Цвета — в линейном свете: белая сердцевина и цветной ореол получаются сами, при сведении яркости, как на плёнке */
var COL={gold:[1,.50,.13],warm:[1,.34,.07],champ:[.88,.64,.36],silver:[.60,.68,.80],ice:[.20,.47,1],ruby:[1,.09,.15],emerald:[.10,.86,.34]};
var PAL={
  chrys:[['gold','champ'],['silver','ice'],['ice','silver'],['gold','ruby'],['champ','gold']],
  peony:[['ruby','gold'],['emerald','silver'],['ice','silver'],['gold','ruby'],['silver','emerald'],['ice','ruby']],
  willow:[['warm','gold'],['gold','warm']],
  kamuro:[['gold','ruby'],['gold','emerald'],['champ','ice'],['gold','warm']],
  palm:[['gold','warm'],['champ','ice'],['warm','gold']],
  ring:[['silver','ice'],['ice','silver'],['champ','ruby'],['emerald','champ']],
  comet:[['silver','ice'],['champ','gold'],['gold','warm']],
  embers:[['champ','gold'],['gold','warm']]
};
function buildSchedule(year){
  var R=mulberry32(year*7919+2027), S=[];
  function pick(a){return a[(R()*a.length)|0]}
  var lastNear=-99;
  // Соседние по времени залпы расходятся по небу: одно и то же место не вспыхивает дважды подряд
  function place(t){ var x=.5, best=-1, bx=.5; for(var k=0;k<7;k++){ x=.12+R()*.76; var d=1; S.forEach(function(e){ if(e.type!=='embers'&&Math.abs(e.t-t)<1.7) d=Math.min(d,Math.abs(e.sx-x)); }); if(d>best){ best=d; bx=x; } } return bx; }
  function add(t,type,layer,o){ o=o||{};
    if(layer==='near'&&type!=='embers'&&!o.hero){ if(Math.abs(t-lastNear)<2.6) layer='mid'; else lastNear=t; }
    if(o.hero) lastNear=t;
    S.push({t:t,type:type,layer:layer,sx:o.sx!=null?o.sx:place(t),sy:o.sy!=null?o.sy:.14+R()*.26,
      pal:o.pal||pick(PAL[type]),scale:o.scale||(.88+R()*.3),rise:Math.min(t-.1,o.rise!=null?o.rise:1.15+R()*.55),
      dir:R()<.5?-1:1,twinkle:o.twinkle!=null?o.twinkle:(R()<.4),crackle:o.crackle!=null?o.crackle:(R()<.3),seed:(R()*4294967295)>>>0}); }
  function lay(p){var r=R();return r<p[0]?'far':r<p[0]+p[1]?'mid':'near'}
  // Открытие
  add(1.5,'chrys','mid',{sx:.5,sy:.25,pal:['gold','champ'],scale:1.25,crackle:false});
  add(2.3,'ring','far',{sx:.22,sy:.2,rise:0}); add(2.8,'ring','far',{sx:.79,sy:.18,rise:0});
  add(3.6,'peony','mid',{sx:.28,sy:.3,pal:['ruby','gold']}); add(4.4,'peony','mid',{sx:.74,sy:.27,pal:['ice','silver']});
  // Поздравление: спокойнее и по краям
  var side=[.16,.84,.2,.8,.12,.88,.24,.76];
  add(5.7,'chrys','far',{sx:.5,sy:.1,rise:0,pal:['silver','ice']});
  add(6.9,'willow','mid',{sx:side[0],sy:.22}); add(8.4,'chrys','mid',{sx:side[1],sy:.22,pal:['silver','ice']});
  add(9.8,'kamuro','mid',{sx:side[1],sy:.24,pal:['gold','ruby']}); add(11.3,'peony','far',{sx:side[2],sy:.16,rise:0});
  add(12.6,'palm','mid',{sx:side[4],sy:.26}); add(13.4,'comet','mid',{sx:side[5],sy:.2});
  add(14.4,'peony','mid',{sx:side[3],sy:.24,pal:['emerald','silver']});
  // Основная часть
  var t=15.8, nextBouquet=24.5, nextEmbers=26, fi=0;
  while(t<95){
    var left=fi<FIG_AT.length?FIG_AT[fi]-t:99;
    if(left<=.45){ // клеточная фигура: в центре, вокруг — только дальние тихие залпы по краям
      var ft=FIG_AT[fi], side2=R()<.5; add(ft,FIG_ORDER[fi],'mid',{sx:.5,sy:.45,pal:['gold','champ'],scale:1,rise:1.5,crackle:false});
      add(ft+1.7,'peony','far',{sx:side2?.09:.91,sy:.15,rise:0}); add(ft+3.1,'chrys','far',{sx:side2?.90:.10,sy:.17,rise:0,crackle:false});
      t=ft+FIG_LEN; fi++; nextBouquet=Math.max(nextBouquet,t+1.2); nextEmbers=Math.max(nextEmbers,t+3); continue;
    }
    if(left<4.6) nextBouquet=Math.max(nextBouquet,FIG_AT[fi]+FIG_LEN+1);
    if(t>=nextBouquet){
      // Букет: дальний, средний и ближний план почти разом — здесь глубина видна лучше всего
      var B=pick([[['silver','ice'],['gold','champ'],['ruby','gold']],[['gold','champ'],['ice','silver'],['champ','gold']],[['emerald','silver'],['ruby','gold'],['silver','ice']]]), m=R()<.5;
      add(t,'chrys','far',{sx:m?.2:.8,sy:.18,pal:B[0]}); add(t+.35,'peony','mid',{sx:.5,sy:.25,pal:B[1],scale:1.15});
      add(t+.8,R()<.5?'kamuro':'chrys','near',{sx:m?.76:.24,sy:.27,pal:pick([['gold','ruby'],['champ','ice'],['gold','emerald']]),hero:true});
      t+=2.3; nextBouquet=t+10+R()*4; continue;
    }
    if(t>=nextEmbers&&left>7){ add(t,'embers','near',{sy:.04,rise:0}); nextEmbers=t+9+R()*5; }
    var r=R(), type=r<.27?'chrys':r<.51?'peony':r<.63?'willow':r<.74?'kamuro':r<.83?'palm':r<.94?'ring':'comet';
    var layer= type==='ring'? (R()<.6?'far':'mid') : type==='willow'||type==='kamuro'? lay([.2,.65]) : type==='comet'||type==='palm'? lay([.25,.75]) : lay([.3,.52]);
    var nearFig=left<3.4; if(nearFig&&(type==='willow'||type==='kamuro'||type==='comet')) type='peony'; if(nearFig&&layer==='near') layer='mid';   // перед фигурой небо очищается
    add(t,type,layer,{rise:type==='ring'&&layer==='far'?0:undefined});
    t+=.8+R()*.85; if(fi<FIG_AT.length&&t>FIG_AT[fi]-.45) t=FIG_AT[fi]-.4;
  }
  // Финал: плотнее, без строба (не больше 4 залпов в секунду)
  t=96;
  while(t<106.6){ var r2=R(); add(t, r2<.32?'chrys':r2<.52?'willow':r2<.8?'peony':r2<.9?'palm':'ring', R()<.3?'far':'mid'); t+=.46+R()*.3; }
  var cur=[.12,.88,.31,.69,.5];
  for(var i=0;i<5;i++) add(107.6+i*.36,'kamuro','mid',{sx:cur[i],sy:.18+(i%2)*.05,pal:['gold','warm']});
  add(110.6,'ring','far',{sx:.3,sy:.14,rise:0,pal:['silver','ice']}); add(111,'ring','far',{sx:.7,sy:.14,rise:0,pal:['champ','ruby']});
  add(112.2,'chrys','near',{sx:.5,sy:.25,pal:['champ','gold'],scale:1.12,twinkle:true,crackle:false,hero:true});
  add(113.2,'kamuro','mid',{sx:.5,sy:.2,pal:['gold','warm'],scale:1.4});
  S.sort(function(a,b){return (a.t-(a.rise||0))-(b.t-(b.rise||0))});
  return S;
}

/* ════════════════════ 3. Сцена: аналитическая физика частиц ════════════════════
   Звезда с сопротивлением воздуха и ветром: p(τ) = O + (v − u)·A + u·τ, A = (1 − e^{−kτ})/k, u — установившаяся скорость
   (ветер и падение). Искра отрывается от звезды в момент s, наследует часть её скорости и дальше летит по тому же закону со
   своими k и u. Всё — функция времени: вход в 00:01 сразу даёт ту картину, что была бы при непрерывном показе. */
var LAYER={far:{z:[560,720],r:.12,s:1.25,g:.055,b:1},mid:{z:[270,380],r:.255,s:1.9,g:.085,b:1},near:{z:[165,195],r:.37,s:2.3,g:.1,b:.8}};
/* n — звёзд; k — торможение; life — горение, с; L — длина светового следа, с; w/h — толщина следа и головы; I — яркость;
   sn/sl/si — искр на звезду, их жизнь и яркость; inh — доля скорости звезды; glit — мерцание искр в конце жизни */
var TYPE={
  chrys: {n:185,k:1.9,life:2.6,pow:.95,L:.34,w:.44,h:.64,I:1.45,   grav:1,  sn:26,sl:.80,si:1.5,inh:.22,glit:.3,light:1},
  peony: {n:190,k:2.35,life:2.15,pow:.75,L:.11,w:.70,h:1.02,I:1.35, grav:1,  sn:0, sl:0,  si:0,  inh:0,  glit:0,  light:1},
  willow:{n:78, k:1.75,life:4.6,pow:.8,L:.6,w:.40,h:.56,I:.95,  grav:1.25,sn:72,sl:2.0,si:1.15,inh:.05,glit:.2,light:.75},
  kamuro:{n:150,k:2.1,life:4.6,pow:.80,L:.42,w:.38,h:.56,I:.95,  grav:1.3,sn:54,sl:1.7,si:1.15,inh:.05,glit:.55,light:.9},
  palm:  {n:17, k:1.45,life:3.0,pow:.7,L:.42,w:1.2,h:1.7,I:1.1, grav:1.25,sn:260,sl:1.3,si:1.3,inh:.12,glit:.25,light:.6},
  ring:  {n:84, k:2.0,life:2.3,pow:.8, L:.13,w:.7,h:1.0,I:1.3, grav:.85,sn:0, sl:0,  si:0,  inh:0,  glit:0,  light:.55}
};
/* ── Клеточные фигуры кафедры: пять «фигурных бомб», каждая раскрывается за показ один раз ──
   Фигура — набор звёзд, уложенных в заряде по форме; разлёт с торможением сохраняет форму. Второе движение (разлёт хромосом, расхождение
   хроматид, отпочковывание пузырьков) — смещение d, начинающееся в момент t2. Единица длины — радиус фигуры, sp — шаг между звёздами.
   Оси: x — вправо, y — вверх, z — от зрителя. Точка: [x,y,z, цвет 0…1, яркость, жизнь, dx,dy,dz, t2]. */
var FIG={dna:1,mito:1,golgi:1,nucleus:1,spindle:1};
var FIG_ORDER=['dna','mito','golgi','nucleus','spindle'], FIG_AT=[18.8,33.6,48.4,63.4,78.8], FIG_LEN=4.8;
function path(fn,sp,closed){ // равномерный шаг вдоль кривой fn(0…1)
  var N=600, P=[], S=[0], i; for(i=0;i<=N;i++){ P.push(fn(i/N)); if(i) S.push(S[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2])); }
  var n=Math.max(3,Math.round(S[N]/sp)), out=[], j=0, m=closed?n:n+1; for(i=0;i<m;i++){ var s=S[N]*i/n; while(j<N-1&&S[j+1]<s) j++; var f=(s-S[j])/Math.max(1e-9,S[j+1]-S[j]); out.push([0,1,2].map(function(k){return P[j][k]+(P[j+1][k]-P[j][k])*f;})); }
  return out; }
function poly(pts){ var L=[0]; for(var i=1;i<pts.length;i++) L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])); var T=L[L.length-1];
  return function(u){ var s=u*T, i=1; while(i<L.length-1&&L[i]<s) i++; var f=(s-L[i-1])/Math.max(1e-9,L[i]-L[i-1]); return [pts[i-1][0]+(pts[i][0]-pts[i-1][0])*f,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*f,0]; }; }
function round2(q){ for(var it=0;it<2;it++){ var o=[]; for(var i=0;i<q.length-1;i++){ var a=q[i], b=q[i+1]; o.push([a[0]*.75+b[0]*.25,a[1]*.75+b[1]*.25],[a[0]*.25+b[0]*.75,a[1]*.25+b[1]*.75]); } o.push(o[0]); q=o; } return q; }   // скруглённые изгибы замкнутой линии
function ball(n){ var a=[]; for(var i=0;i<n;i++){ var y=1-(i+.5)/n*2, r=Math.sqrt(1-y*y), p=i*2.39996; a.push([Math.cos(p)*r,y,Math.sin(p)*r]); } return a; }
function rotX(p,a){ var c=Math.cos(a), s=Math.sin(a); return [p[0],p[1]*c-p[2]*s,p[1]*s+p[2]*c]; }
function rotZ(p,a){ var c=Math.cos(a), s=Math.sin(a); return [p[0]*c-p[1]*s,p[0]*s+p[1]*c,p[2]]; }
function rotV(p,k,a){ var c=Math.cos(a), s=Math.sin(a), d=(k[0]*p[0]+k[1]*p[1]+k[2]*p[2])*(1-c); return [p[0]*c+(k[1]*p[2]-k[2]*p[1])*s+k[0]*d,p[1]*c+(k[2]*p[0]-k[0]*p[2])*s+k[1]*d,p[2]*c+(k[0]*p[1]-k[1]*p[0])*s+k[2]*d]; }
function figure(type,sp,R){
  var parts=[], tilt=0, axis=[0,1,0], a0=-.42, om=.19, k2=1.5, soft=0, life=5.2;
  function part(c1,c2,I){ var q={c1:c1,c2:c2,I:I||1,p:[]}; parts.push(q); return q.p; }
  function put(a,P,mix,br,lf,d,t2){ P.forEach(function(q){ var e=d?d(q):[0,0,0]; a.push([q[0],q[1],q[2],mix,br||1,lf||1,e[0],e[1],e[2],t2||0]); }); }
  if(type==='dna'){
    // B-форма: правая спираль, шаг : диаметр = 3,4 : 2, 10,5 пары на виток, бороздки неравные (сдвиг нитей 143°)
    var r=.27, pitch=.92, H=1, turns=2*H/pitch, off=2.5, bb=part('ice','champ'), bp=part('ruby','gold',.8), bq=part('emerald','silver',.8);
    var strand=function(o){ return function(u){ var th=u*turns*2*Math.PI+o; return [r*Math.sin(th),-H+2*H*u,-r*Math.cos(th)]; }; };   // z от зрителя, поэтому спереди нити поднимаются слева направо — спираль правая
    put(bb,path(strand(0),sp),0); put(bb,path(strand(off),sp),1);
    for(var n=Math.round(turns*10.5),i=0;i<n;i++){ var u=(i+.5)/n, A=strand(0)(u), B=strand(off)(u), m=Math.max(4,Math.round(Math.hypot(A[0]-B[0],A[2]-B[2])/sp/1.15)), to=R()<.5?bp:bq, fl=R()<.5;
      for(var j=1;j<m;j++){ var f=j/m; to.push([A[0]+(B[0]-A[0])*f,A[1],A[2]+(B[2]-A[2])*f,(f<.5)===fl?0:1,.8,1,0,0,0,0]); } }
    tilt=-.45; axis=rotZ([0,1,0],tilt); a0=0; om=.95;
  } else if(type==='mito'){
    // Наружная мембрана, внутренняя с кристами (складки продолжают мембрану), кольца мтДНК в матриксе
    var out=part('gold','champ'), inn=part('ruby','gold',1.05), dn=part('ice','silver',1.1);
    var stad=function(a,b){ var L=a-b; return path(poly((function(){ var q=[],i; for(i=0;i<=24;i++){ var t=-Math.PI/2+Math.PI*i/24; q.push([L+b*Math.cos(t),b*Math.sin(t)]); } for(i=0;i<=24;i++){ t=Math.PI/2+Math.PI*i/24; q.push([-L+b*Math.cos(t),b*Math.sin(t)]); } q.push(q[0]); return q; })()),sp,true); };
    put(out,stad(1,.47),0,1.05);
    put(out,ball(Math.round(70)).map(function(q){ var L=.53; return [q[0]*.47+(q[0]>0?L:-L)*Math.min(1,Math.abs(q[0])*2.2),q[1]*.47,q[2]*.47]; }),1,.32);        // редкие искры по поверхности — объём
    var a=.89,b=.36,L=a-b,w=.036,q=[],k,t; var top=[-.5,-.17,.17,.5], bot=[.335,0,-.335], dep=[.50,.46,.50,.44];
    for(k=0;k<=16;k++){ t=Math.PI*1.5-Math.PI*k/16; q.push([-L+b*Math.cos(t),b*Math.sin(t)]); }                                                              // левый полюс снизу вверх
    var fold=function(x,s,dir,h){ q.push([x-w*dir,s*b]); q.push([x-w*dir,s*(b-h+w)]); for(var c=1;c<6;c++){ var g=Math.PI*c/6; q.push([x-w*dir*Math.cos(g),s*(b-h+w-w*Math.sin(g))]); } q.push([x+w*dir,s*(b-h+w)]); q.push([x+w*dir,s*b]); };
    top.forEach(function(x,i){ fold(x,1,1,dep[i]); }); for(k=0;k<=16;k++){ t=Math.PI/2-Math.PI*k/16; q.push([L+b*Math.cos(t),b*Math.sin(t)]); } bot.forEach(function(x,i){ fold(x,-1,-1,dep[i]); }); q.push(q[0]);
    put(inn,path(poly(round2(q)),sp*.88,true),0);
    [[-.72,-.03,.055],[.71,.05,.055]].forEach(function(c){ put(dn,path(function(u){ return [c[0]+c[2]*Math.cos(u*6.2832),c[1]+c[2]*Math.sin(u*6.2832),0]; },sp*.72,true),0); });
    tilt=.30; a0=-.5; om=.21;
  } else if(type==='golgi'){
    // Стопка уплощённых цистерн: внизу выпуклая цис-сторона, вверху вогнутая транс-сторона; пузырьки отходят от краёв и обеих сторон
    var cs=part('ruby','gold'), vs=part('champ','silver',1.05), W=[.60,.72,.80,.74,.62], y0=[.34,.18,.02,-.14,-.30];
    W.forEach(function(wd,i){ put(cs,path(function(u){ var t=u*6.2832, x=wd*Math.cos(t); return rotX([x,y0[i]-.02+.44*x*x*(1-.10*i),.34*wd*Math.sin(t)],-.21); },sp*1.02,true),i/4); });
    var V=[[-.86,.55,-.30,.22],[.86,.52,.30,.20],[-.98,.33,-.34,.02],[.99,.30,.34,.04],[-.90,.10,-.36,-.12],[.88,.08,.36,-.14],[-.30,-.40,-.16,-.34],[.05,-.44,.02,-.40],[.38,-.38,.18,-.32],[-.05,.56,-.04,.26]];
    V.forEach(function(v,i){ var rr=.055+.012*(i%3); put(vs,ball(16).map(function(s){ return [v[0]*.93+s[0]*rr,v[1]*.95+s[1]*rr,s[2]*rr+(i%2?.12:-.1)]; }),i%2?0:1,1,1,function(){ return [v[2],v[3],(i%2?.2:-.2)]; },1.5+.09*i); });
    tilt=-.10; axis=[.12,.985,.12]; a0=-.35; om=.16; k2=1.1; soft=1;
  } else if(type==='nucleus'){
    // Ядро: оболочка и ядрышко; оболочка разрывается, конденсированные хромосомы (по две сестринские хроматиды) разлетаются. Гомологи — одного цвета и размера
    var env=part('ice','silver',.85), nl=part('champ','gold',1), ca=part('ruby','gold',1.15), cb=part('emerald','silver',1.15), T=1.75;
    put(env,ball(Math.round(Math.min(330,1.1*4*Math.PI*.36/(sp*sp*3.2)))).map(function(s){return [s[0]*.6,s[1]*.6,s[2]*.6];}),0,.9,.50,function(s){ return [s[0]*1.5,s[1]*1.5,s[2]*1.5]; },T);
    put(nl,ball(44).map(function(s){return [.14+s[0]*.12,.10+s[1]*.12,s[2]*.12];}),0,.9,.36);
    var dirs=ball(8);
    dirs.forEach(function(d,i){ var h=i%4, sz=[.27,.23,.20,.24][h], qa=.62+.1*h, ang=i*1.9+.4, to=h<2?ca:cb, col=h%2, c0=[d[0]*.33,d[1]*.33,d[2]*.33], an=i*2.39996+.35, c1=[1.02*Math.cos(an)*(i%2?.86:1.06),.70*Math.sin(an),(i%2?-.35:.35)], tz=ang+(i%2?1.1:-1.1), tk=[Math.sin(i),Math.cos(i),0];
      [-1,1].forEach(function(sd){ path(function(u){ var s=-qa+u*(1+qa); return [sd*sz*(.07+.50*Math.pow(Math.abs(s),1.25)),sz*s,0]; },sp*.60).forEach(function(p){
        var s0=rotV(rotZ(p,ang),tk,.9), s1=rotV(rotZ(p,tz),tk,-.35); to.push([c0[0]+s0[0],c0[1]+s0[1],c0[2]+s0[2],col,1,1,c1[0]+s1[0]-c0[0]-s0[0],c1[1]+s1[1]-c0[1]-s0[1],c1[2]+s1[2]-c0[2]-s0[2],T]); }); }); });
    a0=-.3; om=.13; k2=1.7; soft=0;
  } else {
    // Веретено деления: полюса с центросомами и звёздами микротрубочек, метафазная пластинка; затем анафаза — хроматиды идут к полюсам центромерой вперёд, плечи отстают
    var mt=part('emerald','ice',.62), po=part('champ','gold',1.2), ch=part('ruby','gold',1.25), PX=.95, k, T3=2.0;
    for(k=0;k<8;k++){ var ph=k/8*6.2832+.2; put(mt,path(function(u){ var x=-PX+2*PX*u, r=.52*Math.pow(Math.max(0,1-(x/PX)*(x/PX)),.62); return [x,r*Math.cos(ph),r*Math.sin(ph)]; },sp*1.5),0,.8); }
    [-1,1].forEach(function(s){ put(po,ball(20).map(function(q){return [s*PX+q[0]*.035,q[1]*.035,q[2]*.035];}),0,1);
      for(k=0;k<9;k++){ var a1=-1.25+2.5*k/8, zz=(k%3-1)*.10; put(mt,path(function(u){ var l=.06+u*.20; return [s*(PX+l*Math.cos(a1)),l*Math.sin(a1),zz*u]; },sp*1.3),1,.7); } });
    for(k=0;k<4;k++){ var cy=[.36,.12,-.12,-.36][k], cz=[.06,-.16,.16,-.06][k], al=[.23,.17,.23,.17][k];   // 2n = 4: две пары гомологов, у пары один цвет и размер
      [-1,1].forEach(function(s){ [-1,1].forEach(function(arm){ path(function(u){ return [0,u,0]; },sp*.62/al).forEach(function(q){ // метафаза: хроматиды рядом, плечи врозь; анафаза: центромера впереди, плечи «V» отстают
          var u=q[1], L=al*(arm>0?1:.70), w=Math.sqrt(u), y=cy+arm*u*L*.40, z=cz+arm*u*L*.20, x=s*(.016+L*.34*u*u+L*.10*u), x1=s*(.74-u*u*L*1.05), y1=cy*.74+arm*w*L*.30, z1=cz*.6+arm*w*L*.12; ch.push([x,y,z,k%2,1,1,x1-x,y1-y,z1-z,T3]); }); }); }); }
    tilt=.16; axis=rotZ([0,1,0],tilt); a0=-.36; om=.15; k2=1.9; soft=1; life=5.6;
  }
  parts.forEach(function(q){ q.p.forEach(function(p){ if(!tilt) return; var a=rotZ(p,tilt), d=rotZ([p[6],p[7],p[8]],tilt); p[0]=a[0]; p[1]=a[1]; p[2]=a[2]; p[6]=d[0]; p[7]=d[1]; p[8]=d[2]; }); });
  return {parts:parts,axis:axis,a0:a0,om:om,k2:k2,soft:soft,life:life};
}
var STR=12;
function one(a){ var d=new Float32Array(STR); d.set(a); return d; }
function smooth(a,b,x){ x=Math.max(0,Math.min(1,(x-a)/(b-a))); return x*x*(3-2*x); }
function Scene(){ this.view={W:1,H:1,f:1,G:1}; this.bursts=[]; this.year=0; this.schedule=[]; this.idx=0; this.lastT=-1e9; this.q=1; this.budget=1; this.hazeOn=true; this.embersOn=true; this.wind=[0,0,0]; }
Scene.prototype.setView=function(W_,H_){ this.view={W:W_,H:H_,f:Math.max(H_*1.05,W_*.62),G:Math.sqrt(W_*H_)}; };
Scene.prototype.reset=function(year){ this.year=year; this.schedule=buildSchedule(year); this.bursts=[]; this.idx=0; this.lastT=-1e9; this.gen=(this.gen||0)+1;
  var R=mulberry32(year+99); this.wind=[(R()<.5?-1:1)*(.012+R()*.010),0,-.006]; };                 // доля G в секунду
/* Камера медленно обходит сцену вокруг среднего плана: дальние и ближние залпы смещаются по-разному (параллакс) */
var PIVOT=325;
Scene.prototype.cam=function(t){ var y=.075*Math.sin(t*.21-.6)+.02*Math.sin(t*.47), p=.018*Math.sin(t*.17+.4), d=PIVOT+9*Math.sin(t*.12);
  return {yaw:y,pitch:p,x:-d*Math.sin(y)*Math.cos(p),y:-d*Math.sin(p),z:PIVOT-d*Math.cos(y)*Math.cos(p)}; };
/* Синхронизация со временем: создаёт всё, что должно быть видно в момент t, и убирает догоревшее */
var MAXL=12;
Scene.prototype.sync=function(t){
  if(t<this.lastT-0.25){ this.bursts=[]; this.idx=0; this.gen++; }      // перемотка назад
  var S=this.schedule;
  if(this.idx===0||t-this.lastT>1){                                       // вход посреди показа или перемотка вперёд
    this.bursts=this.bursts.filter(function(b){return b.end>t});
    var have={}; this.bursts.forEach(function(b){have[b.key]=1});
    for(var i=0;i<S.length;i++){ var e=S[i], st=e.t-(e.rise||0); if(st>t) { this.idx=i; break; } this.idx=i+1;
      if(e.t+MAXL>t) this.spawn(e,i,have); }
  } else {
    while(this.idx<S.length){ var e2=S[this.idx], st2=e2.t-(e2.rise||0); if(st2>t) break; this.spawn(e2,this.idx,{}); this.idx++; }
  }
  this.lastT=t;
  this.bursts=this.bursts.filter(function(b){return b.end>t});
};
Scene.prototype.spawn=function(e,i,have){
  var self=this, list=this.make(e,i);
  list.forEach(function(b){ if(!have[b.key]) self.bursts.push(b); });
};
/* Строит частицы залпа (детерминированно по seed); количество зависит от фактической производительности.
   data: по 12 чисел на частицу — скорость xyz, жизнь; случайное число, цвет (0 — первый, 1 — второй), яркость, размер; второе движение xyz и его начало */
Scene.prototype.make=function(e,i){
  var R=mulberry32(e.seed), v=this.view, L=LAYER[e.layer], z=L.z[0]+R()*(L.z[1]-L.z[0]), w=z/v.f, out=[], q=this.q*this.budget;
  var sy=e.sy*(v.H>v.W?1.38:1), ox=(e.sx-.5)*v.W*w, oy=(.5-sy)*v.H*w, c1=COL[e.pal[0]], c2=COL[e.pal[1]];
  var Rw=L.r*v.G*e.scale*w, sizeK=Math.max(.8,Math.min(1.25,v.G/1050)), g=L.g*v.G*w, wd=this.wind, G=v.G*w;
  var W3=[wd[0]*G,wd[1]*G,wd[2]*G], dz=smooth(200,720,z), air=1-dz*.42;                              // воздух гасит дальний план
  function tint(c){ return [c[0]+(.42-c[0])*dz*.22, c[1]+(.55-c[1])*dz*.22, c[2]+(.85-c[2])*dz*.22]; }
  function mk(o){ o.end=o.t0+o.maxLife+(o.spark?o.spark.life:0)+(o.crackle?.9:0); o.W=W3; o.layer=e.layer; return o; }
  function term(k,gr){ return [W3[0],W3[1]-gr/k,W3[2]]; }
  function spark(n,life,I,inh,glit,size,jit,c,gr){ var ks=3.2; return {n:n,life:life,I:I*air,inh:inh,glit:glit,size:size,jit:jit,k:ks,u:term(ks,gr),c:c}; }
  var px=L.s*sizeK*w, floor_=(.5-1.05)*v.H*w;
  if(e.type==='comet'){
    var T=2.2, k=.9, dx=e.dir*.34*v.W*w, H=oy-floor_, gg=H*k/((Math.exp(k*T)-1)/k-T), v0=gg*(Math.exp(k*T)-1)/k, vx=dx*k/(1-Math.exp(-k*T));
    var u0=[0,-gg/k,0]; out.push(mk({key:i+'c',kind:'comet',t0:e.t-T*.5,n:1,O:[ox-dx,floor_,z],u:u0,k:k,data:one([vx,v0,0,T+.35,R(),0,1,0]),
      c1:tint(c1),c2:tint(c2),sw:2,I:3.4*air,pow:.6,att:.15,L:.34,M:16,w:1.5*px,h:2.8*px,twinkle:0,maxLife:T+.35,meanLife:T+.35,
      spark:spark(Math.round(420*Math.min(1,q)),1.5,1.5,.12,.5,.8*px,G*.028,tint(c2),g*.55),lightI:.25,R:Rw*.6}));
    return out;
  }
  if(e.rise>0){
    if(FIG[e.type]){ z=PIVOT; w=z/v.f; ox=(e.sx-.5)*v.W*w; oy=(.5-e.sy*(v.H>v.W?1.12:1))*v.H*w; floor_=(.5-1.05)*v.H*w; px=L.s*sizeK*w; G=v.G*w; g=L.g*G; }
    // Подъём: тормозится сопротивлением, у вершины почти останавливается; за ракетой — сноп угольных искр
    var T2=e.rise, k2=1.0, H2=oy-floor_, g2=H2*k2/((Math.exp(k2*T2)-1)/k2-T2), v02=g2*(Math.exp(k2*T2)-1)/k2;
    var sx0=(R()-.5)*.08*v.W*w, vx2=-sx0*k2/(1-Math.exp(-k2*T2));
    out.push(mk({key:i+'r',kind:'rocket',t0:e.t-T2,n:1,O:[ox+sx0,floor_,z],u:[0,-g2/k2,0],k:k2,data:one([vx2,v02,0,T2,R(),0,1,0]),
      c1:tint(COL.champ),c2:tint(COL.warm),sw:2,I:1.5*air,pow:.35,att:.12,L:.10,M:8,w:.8*px,h:1.3*px,twinkle:0,maxLife:T2,meanLife:T2,
      spark:spark(Math.round((e.layer==='far'?60:150)*Math.min(1,q)),.62,.85,.10,.1,.55*px,G*.018,tint(COL.warm),g*.5),lightI:0,R:Rw}));
  }
  if(e.type==='embers'){
    if(!this.embersOn) return out;
    var ne=Math.max(6,Math.round(14*Math.min(1,q))), de=new Float32Array(ne*STR);
    for(var a=0;a<ne;a++){ var oo=a*STR; de[oo]=(R()-.5)*.75*v.W*w; de[oo+1]=R()*.1*G; de[oo+2]=(R()-.5)*G*.12; de[oo+3]=6*(.8+R()*.4); de[oo+4]=R(); de[oo+5]=R(); de[oo+6]=.5+R()*.8; }
    out.push(mk({key:i+'e',kind:'embers',t0:e.t,n:ne,O:[ox,(.5-e.sy)*v.H*w,z*.8],u:term(1.1,g*.75),k:1.1,data:de,c1:tint(c1),c2:tint(c2),sw:2,I:.55,pow:.9,att:.9,L:0,M:0,w:0,h:1.7*px,bokeh:1,twinkle:0,maxLife:7.2,meanLife:6,lightI:0,R:Rw}));
    return out;
  }
  if(FIG[e.type]){
    z=PIVOT; w=z/v.f; G=v.G*w; px=LAYER.mid.s*sizeK*w; W3=[wd[0]*G*.5,0,0];
    var Rpx=Math.min(.285*v.G,.44*v.W,.36*v.H), Rf=Rpx*w, sp=Math.max(6.2,8.2*sizeK/Math.min(1.15,Math.max(.62,q)))/Rpx, F=figure(e.type,sp,R), kf=2.5;
    F.parts.forEach(function(pt,pi){ var n=pt.p.length, d=new Float32Array(n*STR);
      pt.p.forEach(function(p,j){ var o=j*STR; for(var c=0;c<3;c++){ d[o+c]=(p[c]+(R()-.5)*sp*.34)*Rf*kf; d[o+8+c]=p[6+c]*Rf; } d[o+3]=F.life*p[5]*(.86+R()*.28); d[o+4]=R(); d[o+5]=p[3]; d[o+6]=p[4]*(.65+R()*.7); d[o+11]=p[9]; });
      out.push(mk({key:i+'g'+pi,kind:'figure',t0:e.t,n:n,O:[(e.sx-.5)*v.W*w,(.5-e.sy*(v.H>v.W?1.12:1))*v.H*w,z],u:[W3[0],-G*.012,0],k:kf,data:d,c1:COL[pt.c1],c2:COL[pt.c2],sw:2,I:3.3*pt.I,pow:.42,att:.18,L:.10,M:6,w:.42*px,h:.60*px,
        spin:[F.axis,F.a0,F.om],spark:pi<3&&n>40?spark(4,1.1,.85,.10,.55,.30*px,G*.010,tint(COL.gold),g*.42):null,k2:F.k2,soft2:F.soft,twinkle:2,maxLife:F.life*1.15,meanLife:F.life,lightI:pi===0?.5:0,R:Rf})); });
    return out;
  }
  var P=TYPE[e.type], big=e.type==='kamuro'?1.12:e.type==='palm'?1.05:1, n=Math.max(e.type==='palm'?9:22,Math.round(P.n*Math.min(1.5,q))), pist=(e.type==='peony'||(e.type==='chrys'&&R()<.5)||(e.type==='ring'&&R()<.6));
  var np=pist?Math.round(n*(e.type==='ring'?.55:.34)):0, N=n+np, d=new Float32Array(N*STR), k3=P.k, vR=Rw*big*k3;
  var ax=1,ay=0,az=0,bx=0,by=1,bz=0;
  if(e.type==='ring'){ // плоскость кольца наклонена в глубину — видна объёмность
    var th=(R()*.7+.55)*(R()<.5?-1:1), ph=R()*Math.PI*2, nx=Math.sin(th)*Math.cos(ph), ny=Math.sin(th)*Math.sin(ph), nz=Math.cos(th);
    ax=-ny; ay=nx; az=0; var al=Math.hypot(ax,ay)||1; ax/=al; ay/=al; bx=ny*az-nz*ay; by=nz*ax-nx*az; bz=nx*ay-ny*ax;
  }
  var ga=Math.PI*(3-Math.sqrt(5)), tw0=R()*6.28, tilt=R()*6.28;
  for(var j=0;j<N;j++){
    var X,Y,Z,sp,inner=j>=n, o=j*STR;
    if(e.type==='ring'&&!inner){ var ang=j/n*Math.PI*2; X=Math.cos(ang)*ax+Math.sin(ang)*bx; Y=Math.cos(ang)*ay+Math.sin(ang)*by; Z=Math.cos(ang)*az+Math.sin(ang)*bz; sp=1.08+R()*.04; }
    else { // равномерная сфера (спираль Фибоначчи) с небольшим разбросом: ровный шар, как у настоящей бомбы, без «проплешин»
      var cnt=inner?np:n, id=inner?j-n:j, yy=1-(id+.5)/cnt*2, rr=Math.sqrt(1-yy*yy), aa=id*ga+tw0, jt=e.type==='palm'?.30:.10;
      X=Math.cos(aa)*rr+(R()-.5)*jt; Y=yy+(R()-.5)*jt; Z=Math.sin(aa)*rr+(R()-.5)*jt;
      var ct=Math.cos(tilt), st=Math.sin(tilt), y2=Y*ct-X*st; X=Y*st+X*ct; Y=y2;
      sp= inner ? (e.type==='ring'?.42:.46)+R()*.05 : e.type==='peony'?.95+R()*.08 : e.type==='willow'?.70+R()*.26 : e.type==='kamuro'?.80+R()*.18 : .88+R()*.15;
      if(e.type==='palm'){ Y=Y*.75+.28; }
    }
    d[o]=X*vR*sp; d[o+1]=Y*vR*sp+(e.type==='willow'||e.type==='kamuro'?vR*.10:0); d[o+2]=Z*vR*sp;
    d[o+3]=P.life*(inner?.82:1)*(.84+R()*.30); d[o+4]=R(); d[o+5]=inner?1:0; d[o+6]=.75+R()*.5; d[o+7]=0;
  }
  var hot=e.type==='willow'||e.type==='kamuro'||e.type==='palm';
  out.push(mk({key:i+'b',kind:e.type,t0:e.t,n:N,O:[ox,oy,z],u:term(k3,g*P.grav),k:k3,data:d,c1:tint(c1),c2:tint(c2),
    sw:e.type==='peony'&&e.twinkle?.52:e.type==='kamuro'?.58:2,I:2.7*P.I*L.b*air,pow:P.pow,att:.18,L:P.L,M:e.type==='willow'||e.type==='kamuro'?14:10,w:P.w*px,h:P.h*px,
    twinkle:e.type==='chrys'&&e.twinkle?1:0,crackle:e.crackle&&(e.type==='chrys'||e.type==='kamuro')&&e.layer!=='far'?1:0,maxLife:P.life*1.15,meanLife:P.life,
    spark:P.sn?spark(Math.max(4,Math.round(P.sn*Math.min(1.1,q))),P.sl,P.si*L.b*1.7,P.inh,P.glit,(hot?.42:.32)*px,G*(hot?.012:.02),tint(e.type==='chrys'?c1:(hot?COL.gold:c2)),g*(hot?.35:.7)):null,
    lightI:P.light*L.b*e.scale,R:Rw}));
  // Мягкая вспышка разрыва в центре (небольшая и тусклая — без строба)
  out.push(mk({key:i+'f',kind:'flash',t0:e.t,n:1,O:[ox,oy,z],u:[0,0,0],k:1,data:one([0,0,0,.6,0,0,1,0]),c1:tint(COL.champ),c2:tint(COL.champ),sw:2,I:(e.layer==='far'?.5:.42)*air,pow:2,att:.15,L:0,M:0,w:0,h:Rw*.05,soft:1,twinkle:0,maxLife:.6,meanLife:.6,lightI:0,R:Rw}));
  // Пороховой дым: клубы остаются после залпа, их сносит ветром, и следующие залпы подсвечивают их своим цветом
  if(this.hazeOn){
    var ns=Math.max(5,Math.round((e.layer==='far'?7:e.layer==='near'?13:16)*Math.min(1,q))), ds=new Float32Array(ns*STR);
    for(var s=0;s<ns;s++){ var os=s*STR, u1=R()*2-1, p1=R()*6.283, r1=Math.sqrt(1-u1*u1), ds1=(.12+.62*Math.pow(R(),.7))*Rw*1.3;
      ds[os]=r1*Math.cos(p1)*ds1; ds[os+1]=u1*ds1; ds[os+2]=r1*Math.sin(p1)*ds1; ds[os+3]=6.5+R()*4; ds[os+4]=R(); ds[os+5]=R()*6.283; ds[os+6]=.5+R()*.7; ds[os+7]=.75+R()*.6; }
    out.push(mk({key:i+'h',kind:'smoke',t0:e.t+.05,n:ns,O:[ox,oy,z],u:[W3[0],W3[1]-g*.05,W3[2]],k:1.3,data:ds,c1:[.8,.86,1],c2:[.8,.86,1],sw:2,I:air*(e.layer==='near'?.6:1),pow:1,att:.5,L:0,M:0,w:0,h:Rw*.50,twinkle:0,maxLife:10.5,meanLife:8,lightI:0,R:Rw}));
  }
  return out;
};
/* Мягкая атака: яркость нарастает за att секунд (без мгновенного пика), затем гаснет */
function intensity(age,pow,tau,att){ if(age<0||age>1) return 0; var a=Math.pow(1-age,pow); if(att>0&&tau<att){ var x=tau/att; a*=x*x*(3-2*x); } return a; }
/* Пока шар мал, сотни следов лежат друг на друге: яркость растёт вместе с раскрытием, поэтому площадь не вспыхивает разом */
function opening(b,t){ if(b.n<9||b.bokeh) return 1; return Math.pow(Math.min(1,LOOK.open+1.12*(1-Math.exp(-b.k*(t-b.t0)))),LOOK.openPow); }
/* Залпы как источники света: ими освещён дым; их сумма же управляет выдержкой камеры, чтобы плотные места не слепили */
function lights(scene,t){
  var out=[], sum=0, a=scene.view.G;
  for(var i=0;i<scene.bursts.length;i++){ var b=scene.bursts[i]; if(!b.lightI) continue; var tau=t-b.t0; if(tau<0||tau>b.maxLife) continue;
    var E=b.lightI*intensity(tau/b.maxLife,1.7,tau,b.att), c=b.c1, m=b.sw<1&&tau/b.meanLife>b.sw?b.c2:c;
    var A=(1-Math.exp(-b.k*tau))/b.k; sum+=E*(b.layer==='far'?.35:1);
    out.push({p:[b.O[0]+b.u[0]*(tau-A),b.O[1]+b.u[1]*(tau-A),b.O[2]],c:[m[0]*E,m[1]*E,m[2]*E],E:E,R:b.R}); }
  out.sort(function(p,q){return q.E-p.E}); out.sum=sum; out.exposure=1/(1+LOOK.adapt*sum); return out;
}

/* ════════════════════ 4. Рендер WebGL 2: расширенный диапазон яркости, искры, дым, свечение ════════════════════
   Проход 1 — звёзды, следы и искры складываются в буфер 16F; проход 2 — дым в четверть размера, освещённый залпами;
   проход 3 — свечение по цепочке уменьшенных копий; проход 4 — сведение: выдержка, «плёночное» насыщение, прозрачность. */
var GH='#version 300 es\nprecision highp float;precision highp int;\n';
var VCOM=GH+
'layout(location=0) in vec4 a_v;layout(location=1) in vec4 a_s;layout(location=2) in vec4 a_w;\n'+
'uniform float u_tau,u_k,u_I,u_pow,u_att,u_sw,u_tw,u_T;uniform vec3 u_O,u_u,u_cam,u_c1,u_c2,u_ax;uniform vec4 u_view,u_rot,u_sp;\n'+
'vec3 posAt(vec3 v,float t){float A=(1.-exp(-u_k*t))/u_k;vec3 r=v*A;\n'+
' if(u_sp.z>0.){float x=max(0.,t-a_w.w),c,s,a=u_sp.x+u_sp.y*t;r+=a_w.xyz*(1.-exp(-u_sp.z*x)*(1.+u_sp.w*u_sp.z*x));c=cos(a);s=sin(a);r=r*c+cross(u_ax,r)*s+u_ax*dot(u_ax,r)*(1.-c);}\n'+   // фигуры: второе движение и поворот
' return u_O+r+u_u*(t-A);}\n'+
'vec3 velAt(vec3 v,float t){return (v-u_u)*exp(-u_k*t)+u_u;}\n'+
'vec3 toCam(vec3 p){vec3 q=p-u_cam;float x=q.x*u_rot.y-q.z*u_rot.x,z=q.x*u_rot.x+q.z*u_rot.y;return vec3(x,q.y*u_rot.w-z*u_rot.z,q.y*u_rot.z+z*u_rot.w);}\n'+
'vec2 scr(vec3 q){return q.xy*u_view.z/q.z;}\n'+
'vec4 clipP(vec2 s){return vec4(s.x/(u_view.x*.5),s.y/(u_view.y*.5),0.,1.);}\n'+
'float h1(float n){return fract(sin(n)*43758.5453);}\n'+
'float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n'+
'float burn(float t,float life){float x=t/life;if(x<0.||x>1.)return 0.;float a=pow(1.-x,u_pow);if(t<u_att){float y=t/u_att;a*=y*y*(3.-2.*y);}return a;}\n'+
'vec3 starCol(float x){return mix(u_c1,u_c2,clamp(a_s.y+smoothstep(u_sw-.06,u_sw+.06,x),0.,1.));}\n'+
'float depthK(float z){return pow(clamp(u_O.z/z,.4,2.4),1.35)*smoothstep(28.,75.,z);}\n'+           // ближняя половина шара ярче дальней
'float twk(float x){if(u_tw>1.5)return .78+.55*pow(.5+.5*sin(a_s.x*61.+u_T*(5.+a_s.x*6.)),3.);return u_tw>.5&&x>.5?mix(1.,.25+1.5*pow(.5+.5*sin(a_s.x*61.+u_T*(15.+a_s.x*9.)),3.),smoothstep(.5,.62,x)):1.;}\n'+
'void cull(){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;}\n';
/* Световой след звезды: лента, повёрнутая к зрителю, без разрывов на точки */
var VS_RIB=VCOM+'uniform float u_L,u_M,u_w;out vec3 v_c;out float v_x;\n'+
'void main(){float side=float(gl_VertexID&1)*2.-1.,a=float(gl_VertexID>>1)/u_M;v_x=side;v_c=vec3(0.);\n'+
' float x=u_tau/a_v.w;if(x>1.||u_tau<=0.){cull();return;}\n'+
' float t=max(0.,u_tau-a*u_L);vec3 q=toCam(posAt(a_v.xyz,t)),q2=toCam(posAt(a_v.xyz,max(0.,t-.012)));\n'+
' if(q.z<28.||q2.z<20.){cull();return;}\n'+
' vec2 s=scr(q),d=s-scr(q2);float l=length(d);vec2 nrm=l>1e-4?vec2(-d.y,d.x)/l:vec2(1.,0.);\n'+
' float wp=u_w*u_view.z/q.z*mix(1.,.45,a)*2.4,mn=1.5/u_view.w,en=1.;if(wp<mn){en=wp/mn;wp=mn;}\n'+
' gl_Position=clipP(s+nrm*side*wp);\n'+
' v_c=starCol(x)*(u_I*burn(u_tau,a_v.w)*pow(1.-a,1.7)*en*a_s.z*depthK(q.z)*twk(x));}\n';
var FS_RIB=GH+'in vec3 v_c;in float v_x;out vec4 o;void main(){float d=v_x*v_x;vec3 c=v_c*(exp(-d*5.)*.42+exp(-d*34.)*2.6);c+=vec3(max(v_c.r,max(v_c.g,v_c.b)))*exp(-d*60.)*.55;o=vec4(c*(1.-d*d),0.);}\n';
/* Голова звезды, вспышка разрыва, размытые искры переднего плана */
var VS_HEAD=VCOM+'uniform float u_h,u_mode;out vec3 v_c;\n'+
'void main(){v_c=vec3(0.);float x=u_tau/a_v.w;if(x>1.||u_tau<0.){cull();return;}\n'+
' vec3 q=toCam(posAt(a_v.xyz,u_tau));if(q.z<28.){cull();return;}\n'+
' gl_Position=clipP(scr(q));float sz=u_mode>1.5?.5+a_s.z*.7:1.;\n'+
' float ps=u_h*sz*u_view.z/q.z*6.*u_view.w,en=1.;if(ps<3.){en=ps*ps/9.;ps=3.;}gl_PointSize=min(ps,500.);\n'+
' v_c=starCol(x)*(u_I*burn(u_tau,a_v.w)*en*a_s.z*(u_mode>.5?1.:1.9*depthK(q.z))*twk(x));}\n';
var FS_HEAD=GH+'uniform float u_mode;in vec3 v_c;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;\n'+
' float a;if(u_mode>1.5)a=(exp(-r*5.)*.5+exp(-r*40.)*2.4)*(1.-r);else a=exp(-r*(u_mode>.5?3.2:9.))*(1.-r);\n'+
' vec3 c=v_c*a;if(u_mode<.5)c=c*.72+(v_c*.6+vec3(max(v_c.r,max(v_c.g,v_c.b)))*.55)*exp(-r*46.)*1.5;o=vec4(c,0.);}\n';
/* Искры: у каждой звезды постоянный поток; искра наследует часть скорости, тормозится, остывает от бело-жёлтого к красному */
var VS_SPK=VCOM+'uniform float u_sn,u_sl,u_sI,u_inh,u_jit,u_sk,u_sz,u_glit,u_crk;uniform vec3 u_su,u_sc;out vec3 v_c;\n'+
'void main(){v_c=vec3(0.);float i=float(gl_InstanceID),life=a_v.w,s,age,L=u_sl;float seed=a_s.x*917.;\n'+
' if(u_crk>.5){s=life*.93+h2(vec2(i,seed))*.75;age=u_tau-s;L=.10+.10*h2(vec2(seed,i));}\n'+             // треск: россыпь крошечных искр на месте догоревшей звезды
' else{float ph=(i+a_s.x)/u_sn;float m=floor(u_tau/u_sl-ph);if(m<0.){cull();return;}s=(m+ph)*u_sl;\n'+
'  if(s>life){s-=ceil((s-life)/u_sl)*u_sl;}if(s<0.){cull();return;}age=u_tau-s;L=u_sl*(.35+.65*h2(vec2(i*1.7+s*3.1,seed)));}\n'+
' if(age<0.||age>L){cull();return;}\n'+
' float r1=h2(vec2(i+s*7.7,seed+1.3)),r2=h2(vec2(i*2.3+s*5.1,seed+7.9)),r3=h2(vec2(i*3.1+s*2.9,seed+3.7));\n'+
' float cz=r1*2.-1.,an=r2*6.2832,cr=sqrt(1.-cz*cz);vec3 jd=vec3(cr*cos(an),cz,cr*sin(an))*(.25+r3);\n'+
' float st=min(s,life);vec3 p0=posAt(a_v.xyz,st),v0=velAt(a_v.xyz,st)*u_inh*(.5+r1)+jd*u_jit*(u_crk>.5?5.:1.);\n'+
' float A=(1.-exp(-u_sk*age))/u_sk;vec3 p=p0+(v0-u_su)*A+u_su*age;if(u_crk>.5)p+=jd.zxy*u_jit*(s-life)*2.;\n'+
' vec3 q=toCam(p);if(q.z<28.){cull();return;}gl_Position=clipP(scr(q));\n'+
' float x=age/L,e=u_crk>.5?sin(3.1416*x)*5.:pow(1.-x,1.6);\n'+
' if(u_crk<.5){float fl=.65+.35*sin(u_T*(24.+r1*22.)+r2*40.);float gl=exp(-pow((x-.55-.35*r3)/.05,2.))*3.4;e=mix(e*fl,e*.42*fl+gl,u_glit*step(.35,r2));\n'+
'  e*=pow(max(0.,1.-s/life),.45)*smoothstep(0.,u_att,s+age);}\n'+
' float ps=u_sz*(.7+.7*r3)*u_view.z/q.z*5.*u_view.w,en=1.;if(ps<2.2){en=ps*ps/4.84;ps=2.2;}gl_PointSize=min(ps,64.);\n'+
' vec3 hot=mix(vec3(1.,.86,.62),u_sc,.35),cool=u_sc*vec3(1.,.55,.35);\n'+
' vec3 c=u_crk>.5?vec3(1.,.93,.80):mix(mix(hot,u_sc,smoothstep(0.,.22,x)),cool,smoothstep(.35,1.,x)*step(u_sc.b,u_sc.r));\n'+
' v_c=c*(u_sI*e*en*a_s.z*depthK(q.z));}\n';
var FS_SPK=GH+'in vec3 v_c;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;o=vec4(v_c*exp(-r*4.)*(1.-r),0.);}\n';
/* Дым: клубы с шумовой плотностью; свет — от восьми самых ярких залпов, сторона к источнику светлее */
var VS_SMK=VCOM+'uniform float u_h;uniform int u_ln;uniform vec4 u_lp[8];uniform vec3 u_lc[8];out vec3 v_c;out vec2 v_r;out vec2 v_o;out vec2 v_d;out float v_e;\n'+
'void main(){v_c=vec3(0.);v_r=vec2(1.,0.);v_o=v_d=vec2(0.);v_e=0.;float x=u_tau/a_v.w;if(x>1.||u_tau<0.){cull();return;}\n'+
' vec3 p=posAt(a_v.xyz*u_k,u_tau);vec3 q=toCam(p);if(q.z<60.){cull();return;}gl_Position=clipP(scr(q));\n'+
' float ps=u_h*a_s.w*(1.+1.15*(1.-exp(-u_tau*.55)))*u_view.z/q.z*2.*u_view.w;gl_PointSize=min(ps,500.);\n'+
' vec3 L=vec3(.010,.013,.022);vec2 dir=vec2(0.);for(int i=0;i<8;i++){if(i>=u_ln)break;vec3 d=u_lp[i].xyz-p;float a=1./(1.+dot(d,d)/(u_lp[i].w*u_lp[i].w));a*=a;L+=u_lc[i]*a;\n'+
'  dir+=normalize(d.xy+1e-3)*a*dot(u_lc[i],vec3(.4));}\n'+
' float l=length(dir);v_d=l>1e-4?dir/l*min(1.,l*3.):vec2(0.);\n'+
' float an=a_s.y+u_tau*(a_s.x-.5)*.25;v_r=vec2(cos(an),sin(an));v_o=vec2(a_s.x*7.3,a_s.x*3.1);v_e=x;\n'+
' v_c=L*(u_I*a_s.z*smoothstep(0.,u_att,u_tau)*pow(1.-x,1.4)*smoothstep(60.,120.,q.z));}\n';
var FS_SMK=GH+'uniform sampler2D u_n;in vec3 v_c;in vec2 v_r;in vec2 v_o;in vec2 v_d;in float v_e;out vec4 o;\n'+
'void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;vec2 q=vec2(p.x*v_r.x-p.y*v_r.y,p.x*v_r.y+p.y*v_r.x);\n'+
' float n=texture(u_n,q*.24+v_o).r*.62+texture(u_n,q*.61-v_o).r*.38;float d=(1.-r);d=d*d*smoothstep(.34+.2*v_e,.92,n+(1.-r)*.16)*1.5;\n'+
' o=vec4(v_c*d*(.62+.55*dot(vec2(p.x,-p.y),v_d)),0.);}\n';
var VS_FULL=GH+'out vec2 uv;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}\n';
var FS_DOWN=GH+'uniform sampler2D u_a;uniform vec2 u_px;uniform float u_first;in vec2 uv;out vec4 o;\n'+
'vec3 T(float x,float y){return min(texture(u_a,uv+vec2(x,y)*u_px).rgb,vec3(60.));}float K(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b)));}\n'+
'void main(){vec3 a=T(-2.,2.),b=T(0.,2.),c=T(2.,2.),d=T(-2.,0.),e=T(0.,0.),f=T(2.,0.),g=T(-2.,-2.),h=T(0.,-2.),i=T(2.,-2.),j=T(-1.,1.),k=T(1.,1.),l=T(-1.,-1.),m=T(1.,-1.);\n'+
' if(u_first>.5){vec3 g0=(a+b+d+e)*.25,g1=(b+c+e+f)*.25,g2=(d+e+g+h)*.25,g3=(e+f+h+i)*.25,g4=(j+k+l+m)*.25;\n'+      // усреднение Кариса: одиночные яркие точки не мерцают в ореоле
'  float w0=K(g0)*.125,w1=K(g1)*.125,w2=K(g2)*.125,w3=K(g3)*.125,w4=K(g4)*.5;o=vec4((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4),0.);}\n'+
' else o=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,0.);}\n';
var FS_UP=GH+'uniform sampler2D u_a;uniform vec2 u_px;uniform float u_w;in vec2 uv;out vec4 o;\n'+
'vec3 T(float x,float y){return texture(u_a,uv+vec2(x,y)*u_px).rgb;}\n'+
'void main(){o=vec4((T(0.,0.)*4.+(T(-1.,0.)+T(1.,0.)+T(0.,1.)+T(0.,-1.))*2.+T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.))/16.*u_w,0.);}\n';
var FS_OUT=GH+'uniform sampler2D u_a,u_b,u_s;uniform float u_cap,u_exp,u_bs,u_fade,u_smk,u_T;in vec2 uv;out vec4 o;\n'+
'float n(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n'+
'void main(){vec3 g=texture(u_b,uv).rgb*u_bs+texture(u_s,uv).rgb*u_smk;g/=1.+max(g.r,max(g.g,g.b))*u_cap;\n'+   // ореол и дым занимают большую площадь: их яркость ограничена (защита от вспышек), искры — нет
' vec3 h=texture(u_a,uv).rgb+g;\n'+
' h*=u_exp;float m=max(max(h.r,h.g),max(h.b,1e-5));vec3 c=mix(h/m*(1.-exp(-m)),1.-exp(-h),.45);\n'+   // цвет держится до высокой яркости, белеет только сердцевина
' c=c*c/(c+.012);c=pow(c,vec3(1./2.2))*u_fade;\n'+                                                     // мягкий порог: слабая засветка не ложится пеленой на текст
' c=max(c+(n(gl_FragCoord.xy+fract(u_T)*61.)-.5)/255.*step(.002,c),0.);float a=max(c.r,max(c.g,c.b));o=vec4(c,a);}\n';
var CAP=24000;
function noiseTex(gl){ // бесшовный шум 128×128 для клубов дыма — считается на месте, без файлов
  var S=128, R=mulberry32(4242), px=new Uint8Array(S*S), acc=new Float32Array(S*S), amp=.5;
  for(var o=0,c=4;o<5;o++,c*=2,amp*=.55){ var g=new Float32Array(c*c); for(var i=0;i<c*c;i++) g[i]=R();
    for(var y=0;y<S;y++) for(var x=0;x<S;x++){ var fx=x/S*c, fy=y/S*c, x0=fx|0, y0=fy|0, tx=fx-x0, ty=fy-y0; tx=tx*tx*(3-2*tx); ty=ty*ty*(3-2*ty); var x1=(x0+1)%c, y1=(y0+1)%c;
      acc[y*S+x]+=amp*((g[y0*c+x0]*(1-tx)+g[y0*c+x1]*tx)*(1-ty)+(g[y1*c+x0]*(1-tx)+g[y1*c+x1]*tx)*ty); } }
  var lo=1e9, hi=-1e9; for(i=0;i<S*S;i++){ lo=Math.min(lo,acc[i]); hi=Math.max(hi,acc[i]); } for(i=0;i<S*S;i++) px[i]=255*(acc[i]-lo)/(hi-lo);
  var t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,S,S,0,gl.RED,gl.UNSIGNED_BYTE,px);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); return t;
}
function GLRenderer(canvas){
  var gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
  if(!gl) throw new Error('webgl2');
  if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float')) throw new Error('нет буфера 16F');
  this.gl=gl; this.canvas=canvas; this.kind='gl'; this.lost=false; this.map=new Map(); this.head=0; this.gen=-1; this.mips=[];
  function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
  function prog(vs,fs){ var p=gl.createProgram(); gl.attachShader(p,sh(gl.VERTEX_SHADER,vs)); gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs)); gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    var u={}, n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); for(var i=0;i<n;i++){ var nm=gl.getActiveUniform(p,i).name.replace('[0]',''); u[nm]=gl.getUniformLocation(p,nm); } return {p:p,u:u}; }
  this.P={rib:prog(VS_RIB,FS_RIB),head:prog(VS_HEAD,FS_HEAD),spk:prog(VS_SPK,FS_SPK),smk:prog(VS_SMK,FS_SMK),down:prog(VS_FULL,FS_DOWN),up:prog(VS_FULL,FS_UP),out:prog(VS_FULL,FS_OUT)};
  this.buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.buf); gl.bufferData(gl.ARRAY_BUFFER,CAP*STR*4,gl.DYNAMIC_DRAW);
  this.vaoP=gl.createVertexArray(); this.vaoI=gl.createVertexArray(); this.vao0=gl.createVertexArray(); this.noise=noiseTex(gl);
  var self=this; canvas.addEventListener('webglcontextlost',function(ev){ev.preventDefault(); self.lost=true;});
  this.levels=6;
}
GLRenderer.prototype.target=function(w,h){ var gl=this.gl, t=gl.createTexture(), f=gl.createFramebuffer(); w=Math.max(1,w|0); h=Math.max(1,h|0);
  gl.bindTexture(gl.TEXTURE_2D,t); gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,w,h);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE&&!gl.isContextLost()) throw new Error('буфер 16F не собран'); return {t:t,f:f,w:w,h:h}; };
GLRenderer.prototype.resize=function(W_,H_,dpr){
  var gl=this.gl, w=Math.max(2,Math.round(W_*dpr)), h=Math.max(2,Math.round(H_*dpr)); this.dpr=dpr; if(this.main&&this.canvas.width===w&&this.canvas.height===h) return;
  this.canvas.width=w; this.canvas.height=h;
  (this.main?[this.main,this.smoke]:[]).concat(this.mips).forEach(function(x){ gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); });
  this.main=this.target(w,h); this.sd=Math.max(2,Math.round(dpr*2)); this.smoke=this.target(w/this.sd,h/this.sd); this.mips=[];
  var n=Math.max(3,Math.min(7,Math.floor(Math.log(Math.min(w,h))/Math.LN2)-3)); for(var i=1;i<=n;i++) this.mips.push(this.target(w>>i,h>>i));
};
GLRenderer.prototype.upload=function(b){ var gl=this.gl; if(this.head+b.n>CAP) this.head=0;
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buf); gl.bufferSubData(gl.ARRAY_BUFFER,this.head*STR*4,b.data); this.map.set(b,this.head); this.head+=b.n; };
GLRenderer.prototype.bindP=function(vao,start,div){ var gl=this.gl; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER,this.buf);
  for(var a=0;a<3;a++){ gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,4,gl.FLOAT,false,STR*4,start*STR*4+a*16); gl.vertexAttribDivisor(a,div); } };
GLRenderer.prototype.common=function(P,b,t,cam,v,scale){ var gl=this.gl, u=P.u; gl.useProgram(P.p);
  gl.uniform1f(u.u_tau,t-b.t0); gl.uniform1f(u.u_k,b.k); gl.uniform1f(u.u_I,b.I*(b.kind==='smoke'?1:opening(b,t))); gl.uniform1f(u.u_pow,b.pow); gl.uniform1f(u.u_att,b.att); gl.uniform1f(u.u_sw,b.sw); gl.uniform1f(u.u_tw,b.twinkle||0); gl.uniform1f(u.u_T,t);
  gl.uniform3fv(u.u_O,b.O); gl.uniform3fv(u.u_u,b.u); gl.uniform3fv(u.u_c1,b.c1); gl.uniform3fv(u.u_c2,b.c2); gl.uniform3f(u.u_cam,cam.x,cam.y,cam.z);
  gl.uniform4f(u.u_view,v.W,v.H,v.f,scale); gl.uniform4f(u.u_rot,Math.sin(cam.yaw),Math.cos(cam.yaw),Math.sin(cam.pitch),Math.cos(cam.pitch));
  if(b.spin){ gl.uniform3fv(u.u_ax,b.spin[0]); gl.uniform4f(u.u_sp,b.spin[1],b.spin[2],b.k2,b.soft2); } else gl.uniform4f(u.u_sp,0,0,0,0); return u; };
GLRenderer.prototype.tex=function(unit,t,loc){ var gl=this.gl; gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,t); gl.uniform1i(loc,unit); };
GLRenderer.prototype.draw=function(scene,t,fade,ts){
  var gl=this.gl, v=scene.view, self=this, cnt=0, cam=scene.cam(t), P=this.P, i, b, u, st;
  if(this.gen!==scene.gen){ this.map=new Map(); this.head=0; this.gen=scene.gen; }
  var live=new Set(scene.bursts); this.map.forEach(function(_,x){ if(!live.has(x)) self.map.delete(x); });
  var LT=lights(scene,t), list=scene.bursts.filter(function(x){ return t>=x.t0&&t<=x.end; });
  list.forEach(function(x){ if(!self.map.has(x)) self.upload(x); });
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.clearColor(0,0,0,0);
  // 1. звёзды, следы, искры
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.main.f); gl.viewport(0,0,this.main.w,this.main.h); gl.clear(gl.COLOR_BUFFER_BIT);
  for(i=0;i<list.length;i++){ b=list[i]; if(b.kind==='smoke') continue; st=this.map.get(b);
    var alive=t<b.t0+b.maxLife;
    if(alive&&b.L>0){ this.bindP(this.vaoI,st,1); u=this.common(P.rib,b,t,cam,v,this.dpr); gl.uniform1f(u.u_L,b.L); gl.uniform1f(u.u_M,b.M); gl.uniform1f(u.u_w,b.w);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(b.M+1),b.n); cnt+=b.n*b.M; }
    this.bindP(this.vaoP,st,0);
    if(alive){ u=this.common(P.head,b,t,cam,v,this.dpr); gl.uniform1f(u.u_h,b.h); gl.uniform1f(u.u_mode,b.bokeh?2:b.soft?1:0); gl.drawArrays(gl.POINTS,0,b.n); cnt+=b.n; }
    var S=b.spark; if(S){ u=this.common(P.spk,b,t,cam,v,this.dpr); var N=Math.max(3,Math.round(S.n*ts));
      gl.uniform1f(u.u_sn,N); gl.uniform1f(u.u_sl,S.life); gl.uniform1f(u.u_sI,S.I*opening(b,t)); gl.uniform1f(u.u_inh,S.inh); gl.uniform1f(u.u_jit,S.jit); gl.uniform1f(u.u_sk,S.k); gl.uniform1f(u.u_sz,S.size); gl.uniform1f(u.u_glit,S.glit); gl.uniform1f(u.u_crk,0);
      gl.uniform3fv(u.u_su,S.u); gl.uniform3fv(u.u_sc,S.c); gl.drawArraysInstanced(gl.POINTS,0,b.n,N); cnt+=b.n*N;
      if(b.crackle&&t-b.t0>b.meanLife*.7){ gl.uniform1f(u.u_crk,1); gl.uniform1f(u.u_sn,5); gl.drawArraysInstanced(gl.POINTS,0,b.n,5); cnt+=b.n*5; } }
  }
  // 2. дым
  gl.bindFramebuffer(gl.FRAMEBUFFER,this.smoke.f); gl.viewport(0,0,this.smoke.w,this.smoke.h); gl.clear(gl.COLOR_BUFFER_BIT);
  var nl=Math.min(8,LT.length), lp=this._lp||(this._lp=new Float32Array(32)), lc=this._lc||(this._lc=new Float32Array(24));
  for(i=0;i<nl;i++){ lp[i*4]=LT[i].p[0]; lp[i*4+1]=LT[i].p[1]; lp[i*4+2]=LT[i].p[2]; lp[i*4+3]=LT[i].R*.95; lc.set(LT[i].c,i*3); }
  for(i=0;i<list.length;i++){ b=list[i]; if(b.kind!=='smoke') continue; this.bindP(this.vaoP,this.map.get(b),0); u=this.common(P.smk,b,t,cam,v,this.dpr/this.sd);
    gl.uniform1f(u.u_h,b.h); gl.uniform1i(u.u_ln,nl); gl.uniform4fv(u.u_lp,lp); gl.uniform3fv(u.u_lc,lc); this.tex(0,this.noise,u.u_n); gl.drawArrays(gl.POINTS,0,b.n); cnt+=b.n; }
  // 3. свечение
  gl.bindVertexArray(this.vao0); gl.disable(gl.BLEND); gl.useProgram(P.down.p); var src=this.main, M=this.mips;
  for(i=0;i<M.length;i++){ gl.bindFramebuffer(gl.FRAMEBUFFER,M[i].f); gl.viewport(0,0,M[i].w,M[i].h); this.tex(0,src.t,P.down.u.u_a); gl.uniform2f(P.down.u.u_px,1/src.w,1/src.h); gl.uniform1f(P.down.u.u_first,i===0?1:0); gl.drawArrays(gl.TRIANGLES,0,3); src=M[i]; }
  gl.enable(gl.BLEND); gl.useProgram(P.up.p);
  for(i=M.length-1;i>0;i--){ gl.bindFramebuffer(gl.FRAMEBUFFER,M[i-1].f); gl.viewport(0,0,M[i-1].w,M[i-1].h); this.tex(0,M[i].t,P.up.u.u_a); gl.uniform2f(P.up.u.u_px,1/M[i].w,1/M[i].h); gl.uniform1f(P.up.u.u_w,LOOK.wide); gl.drawArrays(gl.TRIANGLES,0,3); }
  // 4. сведение
  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,this.canvas.width,this.canvas.height); gl.useProgram(P.out.p); u=P.out.u;
  this.tex(0,this.main.t,u.u_a); this.tex(1,M[0].t,u.u_b); this.tex(2,this.smoke.t,u.u_s);
  gl.uniform1f(u.u_exp,LOOK.exposure*LT.exposure); gl.uniform1f(u.u_bs,LOOK.bloom); gl.uniform1f(u.u_smk,LOOK.smoke); gl.uniform1f(u.u_cap,LOOK.cap); gl.uniform1f(u.u_fade,fade); gl.uniform1f(u.u_T,t); gl.drawArrays(gl.TRIANGLES,0,3);
  return cnt;
};
var LOOK={exposure:1.16,bloom:.29,wide:.68,smoke:.46,cap:13,open:.10,openPow:2.3,adapt:.3};

/* ════════════════════ 5. Рендер Canvas 2D (запасной: та же сцена, следы линиями, свечение уменьшенной копией) ════════════════════ */
function C2DRenderer(canvas,lite){ this.canvas=canvas; this.ctx=canvas.getContext('2d'); this.lite=!!lite; this.kind=lite?'lite':'c2d'; this.sprites={}; }
C2DRenderer.prototype.resize=function(W_,H_,dpr){ this.canvas.width=Math.round(W_*dpr); this.canvas.height=Math.round(H_*dpr); this.dpr=dpr;
  if(!this.lite){ var self=this; this.glow=[6,24].map(function(k,i){ var c=self.glow&&self.glow[i]||D.createElement('canvas'); c.width=Math.max(8,Math.round(W_/k)); c.height=Math.max(8,Math.round(H_/k)); return c; }); } };
function disp(c){ var m=Math.max(c[0],c[1],c[2],.001); return [Math.pow(c[0]/m,.4545),Math.pow(c[1]/m,.4545),Math.pow(c[2]/m,.4545)]; }
C2DRenderer.prototype.sprite=function(c,soft){
  var key=(c[0]*20|0)+','+(c[1]*20|0)+','+(c[2]*20|0)+(soft?'s':''), s=this.sprites[key]; if(s) return s;
  s=D.createElement('canvas'); s.width=s.height=64; var x=s.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32), k=Math.round(c[0]*255)+','+Math.round(c[1]*255)+','+Math.round(c[2]*255);
  if(soft){ g.addColorStop(0,'rgba('+k+',1)'); g.addColorStop(.5,'rgba('+k+',.35)'); g.addColorStop(1,'rgba('+k+',0)'); }
  else { g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.14,'rgba('+k+',.95)'); g.addColorStop(.34,'rgba('+k+',.28)'); g.addColorStop(1,'rgba('+k+',0)'); }
  x.fillStyle=g; x.fillRect(0,0,64,64); this.sprites[key]=s; return s;
};
C2DRenderer.prototype.draw=function(scene,t,fade,ts){
  var x=this.ctx, v=scene.view, cam=scene.cam(t), cnt=0, lite=this.lite, LT=lights(scene,t), ex=.55+.45*LT.exposure, sy=Math.sin(cam.yaw), cy=Math.cos(cam.yaw), sp=Math.sin(cam.pitch), cp=Math.cos(cam.pitch);
  x.setTransform(1,0,0,1,0,0); x.globalAlpha=1; x.globalCompositeOperation='source-over'; x.clearRect(0,0,this.canvas.width,this.canvas.height);
  x.setTransform(this.dpr,0,0,this.dpr,0,0); x.globalCompositeOperation='lighter'; x.lineCap='round'; x.lineJoin='round';
  var hx=v.W*.5, hy=v.H*.5, f=v.f, head=this._h||(this._h=new Float32Array(4096)), S=[0,0,0];
  function proj(px,py,pz){ px-=cam.x; py-=cam.y; pz-=cam.z; var X=px*cy-pz*sy, z=px*sy+pz*cy, Y=py*cp-z*sp; z=py*sp+z*cp; S[2]=z; if(z<30) return false; S[0]=hx+X*f/z; S[1]=hy-Y*f/z; return true; }
  for(var bi=0;bi<scene.bursts.length;bi++){
    var b=scene.bursts[bi], tau=t-b.t0; if(tau<0||tau>b.maxLife) continue; var d=b.data, k=b.k, n=b.n, j, s;
    if(b.kind==='smoke'){ // одно мягкое пятно дыма, подсвеченное своим залпом
      var As=(1-Math.exp(-k*tau))/k, E=0, c=[0,0,0]; LT.forEach(function(l){ var q=Math.hypot(l.p[0]-b.O[0],l.p[1]-b.O[1],l.p[2]-b.O[2])/l.R, a=1/(1+q*q); a*=a; for(var z=0;z<3;z++) c[z]+=l.c[z]*a; });
      E=Math.max(c[0],c[1],c[2]); if(E<.01||!proj(b.O[0]+b.u[0]*(tau-As),b.O[1]+b.u[1]*(tau-As),b.O[2])) continue;
      var r0=b.R*(.9+.6*(1-Math.exp(-tau*.5)))*f/S[2]; x.globalAlpha=Math.min(.16,E*.15)*Math.min(1,tau/b.att)*Math.pow(1-tau/b.maxLife,1.4)*fade; x.drawImage(this.sprite(disp(c),true),S[0]-r0,S[1]-r0,r0*2,r0*2); x.globalAlpha=1; continue; }
    var age=tau/b.meanLife, I=intensity(Math.min(age,1),b.pow,tau,b.att)*fade*ex; if(I<=.004) continue;
    var A0=opening(b,t)*Math.min(1,I*(b.soft?.35:b.bokeh?.22:Math.min(1,b.I*(lite?.95:b.spin?.62:.30)))), len=b.L+(b.spark&&!b.spin?Math.min(.9,b.spark.life*.5):0), N=len>0?(lite?4:8):1, TT=[],AA=[];
    for(s=0;s<N;s++){ var tq=tau-s*len/Math.max(1,N-1); if(tq<0){ if(s) { TT.push(0); AA.push(0); } break; } TT.push(tq); AA.push((1-Math.exp(-k*tq))/k); }
    var NS=TT.length; if(n*2>head.length) head=this._h=new Float32Array(n*2);
    for(var pass=0;pass<2;pass++){ // два цвета: внешние звёзды и сердцевина
      var col=disp((pass===1||age>b.sw)?b.c2:b.c1), any=0, rgb=Math.round(col[0]*255)+','+Math.round(col[1]*255)+','+Math.round(col[2]*255), sizePx=0;
      x.beginPath();
      for(j=0;j<n;j++){ var o=j*STR; if((d[o+5]>.5?1:0)!==pass&&!b.bokeh){ continue; } if(b.bokeh&&pass) continue;
        head[j*2]=-1e5; if(tau>d[o+3]) continue; if(b.twinkle===1&&age>.55&&Math.sin(d[o+4]*61+t*(15+d[o+4]*9))<-.25) continue;
        for(s=0;s<NS;s++){ var A=AA[s], tt=TT[s]; var rx=d[o]*A, ry=d[o+1]*A, rz=d[o+2]*A; if(b.spin){ var x2=Math.max(0,tt-d[o+11]), f2=1-Math.exp(-b.k2*x2)*(1+b.soft2*b.k2*x2), rv=rotV([rx+d[o+8]*f2,ry+d[o+9]*f2,rz+d[o+10]*f2],b.spin[0],b.spin[1]+b.spin[2]*tt); rx=rv[0]; ry=rv[1]; rz=rv[2]; }
          if(!proj(b.O[0]+rx+b.u[0]*(tt-A),b.O[1]+ry+b.u[1]*(tt-A),b.O[2]+rz+b.u[2]*(tt-A))) break;
          if(s===0){ head[j*2]=S[0]; head[j*2+1]=S[1]; any++; if(NS>1) x.moveTo(S[0],S[1]); } else x.lineTo(S[0],S[1]); } }
      if(!any) continue; sizePx=f/b.O[2];
      if(NS>1){ x.strokeStyle='rgba('+rgb+','+(A0*(lite?.7:.42)).toFixed(3)+')'; x.lineWidth=Math.max(.8,b.w*sizePx*1.7); x.stroke(); }
      var R_=Math.max(1.6,b.h*sizePx*(b.soft||b.bokeh?3:2.9)), im=this.sprite(col,b.soft||b.bokeh); x.globalAlpha=A0;
      for(j=0;j<n;j++){ if((d[j*STR+5]>.5?1:0)!==pass&&!b.bokeh) continue; if(b.bokeh&&pass) continue; var X=head[j*2]; if(X<-1e4) continue; x.drawImage(im,X-R_,head[j*2+1]-R_,R_*2,R_*2); cnt++; }
      x.globalAlpha=1; cnt+=any*(NS-1);
    }
  }
  if(this.glow){ // свечение: кадр сжимается и складывается обратно растянутым
    var src=this.canvas; x.setTransform(1,0,0,1,0,0); x.imageSmoothingEnabled=true;
    for(var gi=0;gi<2;gi++){ var g=this.glow[gi], gx=g.getContext('2d'); gx.globalCompositeOperation='copy'; gx.imageSmoothingEnabled=true; if('imageSmoothingQuality' in gx) gx.imageSmoothingQuality='high'; gx.drawImage(src,0,0,g.width,g.height); src=g; }
    x.globalAlpha=.5; x.drawImage(this.glow[0],0,0,this.canvas.width,this.canvas.height); x.globalAlpha=.45; x.drawImage(this.glow[1],0,0,this.canvas.width,this.canvas.height); x.globalAlpha=1;
  }
  return cnt;
};

/* ════════════════════ 6. Слои на странице (создаются только в окне события) ════════════════════ */
var CSS=[
'.wts-layer{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}',
'#wts-veil{z-index:9990;opacity:0;background:radial-gradient(120% 80% at 50% 0%,rgba(22,34,70,.78),rgba(8,12,26,.66) 55%,rgba(6,9,18,.42) 100%)}',
'#wts-gl,#wts-2d{z-index:9991;display:none}',
'#wts-greet{position:fixed;left:50%;top:18vh;transform:translateX(-50%);z-index:9992;pointer-events:none;opacity:0;visibility:hidden;box-sizing:border-box;',
'  width:min(560px,calc(100vw - 32px));text-align:center;padding:22px 26px 20px;border-radius:20px;',
'  background:linear-gradient(180deg,rgba(14,21,44,.9),rgba(9,14,30,.86));border:1px solid rgba(255,226,160,.36);',
'  box-shadow:0 0 60px rgba(255,200,120,.10),inset 0 0 30px rgba(160,190,255,.06);color:#F4F1EA;',
'  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);font-family:var(--f-body,"Golos Text",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif)}',
'#wts-mini{position:fixed;left:50%;transform:translateX(-50%);top:12px;z-index:9992;pointer-events:none;opacity:0;visibility:hidden;',
'  padding:8px 18px;border-radius:999px;white-space:nowrap;font:600 15px/1.2 var(--f-display,"Unbounded","Golos Text",system-ui,sans-serif);color:#F6D99A;',
'  background:rgba(12,18,38,.9);border:1px solid rgba(255,214,140,.5);box-shadow:0 4px 18px rgba(0,0,0,.35)}',
'#wts-greet .wts-brand{font:600 12px/1 var(--f-mono,"JetBrains Mono",ui-monospace,Menlo,monospace);letter-spacing:.22em;color:#CFD8EA;opacity:.85}',
'#wts-greet .wts-title{font:600 clamp(24px,4.6vw,38px)/1.18 var(--f-display,"Unbounded","Golos Text",system-ui,sans-serif);margin:12px 0 10px;',
'  background:linear-gradient(180deg,#FFF3D6,#F2C66E);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 0 24px rgba(255,205,120,.25)}',
'#wts-greet .wts-text{font-size:clamp(15px,2.2vw,17px);line-height:1.5;margin:0 auto 12px;max-width:38ch;color:#EDEAF2}',
'#wts-greet .wts-sign{font-size:14px;color:#D9C9A2}',
'#wts-greet .wts-stars{display:none;margin:0 auto 6px}',
'#wts-greet.wts-static .wts-stars{display:block}',
'#wts-stop{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:9995;display:none;align-items:center;gap:8px;',
'  border-radius:999px;padding:11px 18px;font:600 15px/1.2 var(--f-body,"Golos Text",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif);cursor:pointer;margin:0;',
'  background:rgba(14,20,38,.86);color:#F6EBD2;border:1px solid rgba(255,214,140,.55);box-shadow:0 4px 18px rgba(0,0,0,.35);-webkit-tap-highlight-color:transparent}',
'#wts-stop:hover{background:rgba(24,32,58,.95)}',
'#wts-stop:focus-visible{outline:3px solid #F2C66E;outline-offset:3px}',
'.wts-sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;margin:-1px;padding:0;border:0}',
'@media (max-width:640px){#wts-greet{background:linear-gradient(180deg,rgba(12,18,40,.94),rgba(8,12,28,.92))}#wts-mini{font-size:14px}',
'  #wts-stop{right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));padding:9px 14px;font-size:14px}}',
/* плавная смена темы — только на 1,2 с перехода; нулевая специфичность: собственные переходы страницы не перекрываются */
':where(html.wts-theme-anim),:where(html.wts-theme-anim) :where(*){transition:background-color .9s ease,color .9s ease,border-color .9s ease,fill .9s ease,stroke .9s ease,outline-color .9s ease}',
'html.wts-vt::view-transition-old(root),html.wts-vt::view-transition-new(root){animation-duration:.9s;animation-timing-function:ease-in-out}',
'html.wts-vt::view-transition-group(root){animation-duration:.9s}',
/* обычный снег оформления на время салюта затихает и потом возвращается */
'html.wts-live .wt-canvas{transition:opacity 2.4s ease}',
'html.wts-calm .wt-canvas{opacity:0;transition:opacity 1.2s ease}',
'@media (prefers-reduced-motion: reduce){:where(html.wts-theme-anim) :where(*){transition:none!important}html.wts-live .wt-canvas,html.wts-calm .wt-canvas{transition:none}}',
'@media print{#wts-veil,#wts-gl,#wts-2d,#wts-greet,#wts-mini,#wts-stop{display:none!important}}'
].join('\n');
var STARS='<svg class="wts-stars" width="180" height="34" viewBox="0 0 180 34" aria-hidden="true" focusable="false">'+
  '<g fill="#F2C66E"><path d="M30 17l3-9 3 9 9 3-9 3-3 9-3-9-9-3z" opacity=".85"/><path d="M90 6l2.2 6.6 6.6 2.2-6.6 2.2L90 23.6l-2.2-6.6-6.6-2.2 6.6-2.2z"/><path d="M150 17l3-9 3 9 9 3-9 3-3 9-3-9-9-3z" opacity=".85"/></g>'+
  '<g fill="#CFD8EA"><circle cx="60" cy="10" r="1.6"/><circle cx="120" cy="26" r="1.6"/><circle cx="8" cy="28" r="1.2"/><circle cx="172" cy="6" r="1.2"/></g></svg>';

var el=null;   // {style, veil, gl, c2, greet, mini, live, stop}
function mk(tag,id,cls,html){ var e=D.createElement(tag); if(id) e.id=id; if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; }
function build(){
  if(el) return el;
  el={};
  el.style=mk('style','wts-css'); el.style.textContent=CSS; D.head.appendChild(el.style);
  el.veil=mk('div','wts-veil','wts-layer'); el.gl=mk('canvas','wts-gl','wts-layer'); el.c2=mk('canvas','wts-2d','wts-layer');
  el.greet=mk('div','wts-greet',null,STARS+'<div class="wts-brand">'+TX.brand+'</div><div class="wts-title">'+TITLE+'</div>'+
    '<p class="wts-text">'+TX.wish+'</p>'+(TX.sign?'<div class="wts-sign">'+TX.sign+'</div>':''));
  el.mini=mk('div','wts-mini',null,'✦ '+TITLE);
  el.live=mk('div','wts-live','wts-sr'); el.live.setAttribute('aria-live','polite');
  el.stop=mk('button','wts-stop',null,'<span aria-hidden="true">✦</span> <span class="wts-stop-t">'+TX.stop+'</span>'); el.stop.type='button';
  [el.veil,el.gl,el.c2,el.greet,el.mini].forEach(function(x){ x.setAttribute('aria-hidden','true'); });
  [el.veil,el.gl,el.c2,el.greet,el.mini,el.live,el.stop].forEach(function(x){ D.body.appendChild(x); });
  el.stop.addEventListener('click',stopShow);
  // нажатие мышью не забирает фокус (Safari иначе уводит его из поля ответа в никуда); с клавиатуры кнопка фокусируется как обычно
  el.stop.addEventListener('mousedown',function(ev){ ev.preventDefault(); });
  ROOT.classList.add('wts-live');
  return el;
}
function unbuild(){
  if(!el) return;
  if(D.activeElement===el.stop) restoreFocus();
  hideFx(); glR=null;
  [el.veil,el.gl,el.c2,el.greet,el.mini,el.live,el.stop,el.style].forEach(function(x){ if(x&&x.parentNode) x.parentNode.removeChild(x); });
  el=null; ROOT.classList.remove('wts-live','wts-calm','wts-theme-anim','wts-vt');
}
/* Нижняя граница закреплённой шапки страницы (если есть): открытка и короткое поздравление — под ней */
function topInset(){
  var best=0, list=D.querySelectorAll('header, .toolbar, .topbar, .crumb');
  for(var i=0;i<list.length&&i<8;i++){ var e=list[i], cs=W.getComputedStyle(e);
    if(cs.position!=='fixed'&&cs.position!=='sticky') continue;
    var r=e.getBoundingClientRect(); if(r.top<=1&&r.bottom>0&&r.bottom<innerHeight*.4) best=Math.max(best,r.bottom); }
  return best;
}

/* ════════════════════ 7. Ночная тема на время показа ════════════════════
   Сохраняется точное прежнее значение атрибута data-theme (или его отсутствие); хранилища не трогаются. Если во время показа
   тему сменил кто-то другой (переключатель страницы, посетитель), модуль больше её не трогает. */
var night={on:false,prev:null,had:false,year:0}, animT=0, restoreT=0, mo=null;
/* Плавная смена темы — перекрёстным растворением всей страницы (View Transitions): каждый пиксель переходит от старого
   вида к новому монотонно, без промежуточных провалов яркости. Где его нет — CSS-переход цветов (запасной путь).
   При уменьшении движения и вне окна показа — мгновенно. */
var vtBusy=null;
function setNight(on,animate){
  clearTimeout(restoreT); restoreT=0;
  if(on===night.on) return;
  var apply;
  if(on){ night.had=ROOT.hasAttribute(TA); night.prev=ROOT.getAttribute(TA); night.on=true;
    apply=function(){ if(!night.on) return; ROOT.setAttribute(TA,'dark'); watchTheme(); }; }
  else { night.on=false; unwatchTheme(); var had=night.had, prev=night.prev;
    apply=function(){ if(night.on) return; if(had) ROOT.setAttribute(TA,prev); else ROOT.removeAttribute(TA); }; }
  clearTimeout(animT); ROOT.classList.remove('wts-theme-anim');
  if(animate&&!reduced()&&!D.hidden&&typeof D.startViewTransition==='function'&&el){
    try{ ROOT.classList.add('wts-vt'); var vt=D.startViewTransition(apply); vtBusy=vt;
      var done=function(){ if(vtBusy===vt){ vtBusy=null; ROOT.classList.remove('wts-vt'); } }, quietRej=function(){};
      if(vt.ready&&vt.ready.catch) vt.ready.catch(quietRej);                       // браузер может пропустить растворение — без ошибки
      if(vt.updateCallbackDone&&vt.updateCallbackDone.catch) vt.updateCallbackDone.catch(quietRej);
      vt.finished.then(done,done); return; }
    catch(e){ ROOT.classList.remove('wts-vt'); }
  }
  if(animate&&!reduced()){ ROOT.classList.add('wts-theme-anim'); animT=setTimeout(function(){ ROOT.classList.remove('wts-theme-anim'); },1300); }
  apply();
}
function watchTheme(){
  if(mo||!W.MutationObserver) return;
  mo=new MutationObserver(function(){
    if(night.on&&ROOT.getAttribute(TA)!=='dark'){ night.on=false; night.override=curYear; unwatchTheme(); ROOT.classList.remove('wts-theme-anim'); }
  });
  mo.observe(ROOT,{attributes:true,attributeFilter:[TA]});
}
function unwatchTheme(){ if(mo){ mo.disconnect(); mo=null; } }

/* ════════════════════ 8. Управление показом ════════════════════ */
var scene=new Scene(), renderer=null, glR=null, glInfo=null, autoFellBack=false;
var perf={ema:16,slow:0,fast:0,acc:0,cnt:0,frames:0,fps:0,fpsT:0};
var RM=W.matchMedia?W.matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
function reduced(){ try{ if(C.reducedMotion()) return true; }catch(e){} return !!RM.matches; }
function probeGL(){
  if(glInfo) return glInfo; glInfo={ok:false,name:'',software:false};
  try{ var c=D.createElement('canvas'), gl=c.getContext('webgl2'); if(!gl) return glInfo;
    var d=gl.getExtension('WEBGL_debug_renderer_info'); glInfo.name=d?String(gl.getParameter(d.UNMASKED_RENDERER_WEBGL)):String(gl.getParameter(gl.RENDERER));
    glInfo.ok=true; glInfo.software=/swiftshader|llvmpipe|software|basic render/i.test(glInfo.name);
    var lose=gl.getExtension('WEBGL_lose_context'); if(lose) lose.loseContext();
  }catch(e){ glInfo.ok=false; }
  return glInfo;
}
function chooseMode(){ if(autoFellBack) return 'lite'; var g=probeGL(); return (g.ok&&!g.software)?'gl':'c2d'; }
function applyBudget(sc,kind){ sc.budget = kind==='gl'?1 : kind==='c2d'?.62 : .36; sc.hazeOn = kind!=='lite'; sc.embersOn = kind!=='lite'; sc.q = kind==='lite'?.8:1; }
function setRenderer(kind){
  if(renderer&&renderer.kind===kind) return;
  var old=renderer; renderer=null;
  if(old) (old.kind==='gl'?el.gl:el.c2).style.display='none';
  try{
    if(kind==='gl'){ if(!glR) glR=new GLRenderer(el.gl); renderer=glR; el.gl.style.display='block'; }
    else { renderer=new C2DRenderer(el.c2,kind==='lite'); el.c2.style.display='block'; }
  }catch(e){ glInfo={ok:false,name:'',software:false}; renderer=new C2DRenderer(el.c2,false); el.c2.style.display='block'; }
  applyBudget(scene,renderer.kind); perf.slow=perf.fast=0; perf.ema=16;
  scene.bursts=[]; scene.idx=0; scene.lastT=-1e9; scene.gen++;
  sizeRenderer();
}
function sizeRenderer(){ if(!renderer) return; var W_=innerWidth,H_=innerHeight;
  var dpr=Math.min(2,W.devicePixelRatio||1); if(renderer.kind==='lite'||(renderer.kind!=='gl'&&scene.q<.55)) dpr=Math.min(dpr,1);
  if(renderer.kind==='c2d') dpr=Math.min(dpr,1.5);   // Canvas 2D рисует процессором
  // WebGL: не больше 3,4 Мпикс; при нехватке скорости сначала снижается разрешение
  if(renderer.kind==='gl') dpr=Math.min(dpr,Math.sqrt(3.4e6/(W_*H_)))*(scene.q>=.8?1:scene.q>=.55?.78:.6);
  scene.setView(W_,H_); renderer.resize(W_,H_,dpr); }
function hideFx(){
  if(!el) { renderer=null; return; }
  el.gl.style.display='none'; el.c2.style.display='none';
  if(renderer){ try{ if(renderer.kind==='gl'){ var gl=renderer.gl; gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); } else renderer.ctx.clearRect(0,0,el.c2.width,el.c2.height); }catch(e){} }
  renderer=null;
}
function adapt(dt){   // по фактическому времени кадра, а не по размеру экрана
  if(dt>.2) return;
  perf.ema+=(dt*1000-perf.ema)*.08; perf.acc+=dt;
  if(perf.acc<.5) return; perf.acc=0;
  if(perf.ema>24){ perf.slow++; perf.fast=0; } else if(perf.ema<15.5){ perf.fast++; perf.slow=0; } else { perf.slow=perf.fast=0; }
  var minQ=renderer&&renderer.kind==='lite'?.3:.35;
  if(perf.slow>=2){ scene.q=Math.max(minQ,scene.q*.8); perf.slow=0;
    sizeRenderer();
    if(scene.q===minQ&&perf.ema>32&&renderer&&renderer.kind!=='lite'){ autoFellBack=true; setRenderer('lite'); } }
  if(perf.fast>=8){ scene.q=Math.min(renderer&&renderer.kind==='lite'?.8:1,scene.q*1.08); perf.fast=0; }
}

var armed=false, raf=0, tmr=0, lastReal=0, state=null, prevMode='none', curYear=0;
var stoppedYear=0, arrival=null, arrivalYear=0, seenYear=0, resumed=false, greetAnnounced=0, lastFocus=null;
var lock={state:'none',year:0};
function wantLock(year){
  if(lock.year===year&&lock.state!=='none') return;
  lock.year=year; lock.state='pending';
  var my=lock;
  C.events.acquire('salute',{group:'salute',inst:'salute-'+year,ignoreQuiet:true,preempt:true,onLost:function(){ if(lock===my) lock.state='refused'; }})
    .then(function(ok){
      if(lock===my){ if(my.state==='pending') my.state=ok?'held':'refused'; }
      else if(ok&&lock.state!=='held') C.events.release('salute',{quiet:false});   // ответ пришёл, когда показ уже закончился
    },function(){ if(lock===my) my.state='refused'; });
}
function dropLock(){
  if(lock.state==='held'){ try{ C.events.release('salute'); }catch(e){} }   // после салюта — общая пауза 15 мин для остальных пасхалок
  lock={state:'none',year:0};
}

function frame(){
  raf=0; if(!armed) return;
  var nowR=performance.now(), dt=Math.min(.25,(nowR-(lastReal||nowR))/1000); lastReal=nowR;
  var ms=Date.now(), w0=midnightWindow(ms);
  if(w0.phase==='idle'){ finish(); return; }
  curYear=w0.year;
  var on=false; try{ on=C.on(); }catch(e){}
  if(on&&stoppedYear!==w0.year) wantLock(w0.year);
  // вход на страницу (или возврат во вкладку) посреди показа: запоминаем момент, если поздравление ещё не видели
  if(w0.phase==='show'&&(prevMode==='none'||prevMode==='wait'||resumed)&&seenYear!==w0.year&&arrivalYear!==w0.year){ arrival=w0.t; arrivalYear=w0.year; }
  resumed=false;
  state=decide(ms,{winter:on,reduced:reduced(),stopped:stoppedYear,arrival:arrivalYear===w0.year?arrival:null,lock:lock.state});
  if(state.mode!=='none'||w0.phase==='prelude') build();
  var e=el;
  // ночная тема: плавно — только внутри окна; не трогаем, если тему во время показа сменили на странице
  if(night.override!==w0.year) setNight(state.night,true);
  if(e){
    ROOT.classList.toggle('wts-calm',state.calm);
    if(state.calm!==prevCalm){ try{ C.holdSnow(state.calm); }catch(x){} prevCalm=state.calm; calmAt=nowR; }
    else if(state.calm&&nowR-calmAt>1000){ calmAt=nowR; try{ C.holdSnow(true); }catch(x){} }   // прерванная пасхалка могла вернуть снег при уходе
    var paused=false; try{ paused=C.paused(); }catch(x){}
    if(state.mode==='show'&&!paused){
      if(scene.year!==state.year) scene.reset(state.year);
      var want=chooseMode(); if(!renderer||renderer.kind!==want) setRenderer(want);
      if(renderer.kind==='gl'&&renderer.lost){ glInfo={ok:false,name:'',software:false}; setRenderer('c2d'); }
      adapt(dt);   // до рисования: смена размера холста его очищает, и пустой кадр не должен попасть на экран
      scene.sync(state.t);
      var ts= renderer.kind==='gl' ? .55+.45*scene.q : 1;
      perf.cnt=renderer.draw(scene,state.t,state.fade,ts);
      e.veil.style.opacity=state.veil.toFixed(3);
    } else { if(renderer) hideFx(); e.veil.style.opacity='0'; }
    // открытка
    var gOn=state.mode==='show'||state.mode==='static', gVis=state.mode==='static'||(state.mode==='show'&&state.greet>0);
    e.greet.classList.toggle('wts-static',state.mode==='static');
    e.greet.style.opacity = state.mode==='static' ? '1' : (state.mode==='show'?state.greet:0).toFixed(3);
    e.greet.style.visibility = gVis?'visible':'hidden';
    setYear(e.greet,state.year);
    if(gVis) e.greet.style.top=Math.round(Math.max(insetTop()+16,innerHeight*.18))+'px';
    if((state.mode==='show'&&state.greet>.5)||state.mode==='static'||state.mini>.5) seenYear=state.year;
    // короткое поздравление
    e.mini.style.opacity=state.mini.toFixed(3); e.mini.style.visibility=state.mini>0?'visible':'hidden';
    setYear(e.mini,state.year);
    if(state.mini>0) e.mini.style.top=Math.round(insetTop()+12)+'px';
    if(state.mini>0&&greetAnnounced!==state.year){ greetAnnounced=state.year; e.live.textContent=hello(state.year); }
    if(gVis&&greetAnnounced!==state.year){ greetAnnounced=state.year; e.live.textContent=hello(state.year)+' '+TX.wish+(TX.sign?' '+TX.sign:''); }
    // кнопка остановки
    e.stop.style.display = gOn ? 'inline-flex' : 'none';
    e.stop.querySelector('.wts-stop-t').textContent = state.mode==='static' ? TX.close : TX.stop;
    if(!gOn&&D.activeElement===e.stop) restoreFocus();
    if(prevMode!==state.mode){
      if(state.mode==='none'&&(prevMode==='show'||prevMode==='static')&&stoppedYear!==state.year) e.live.textContent=TX.done;
    }
  }
  prevMode=state.mode;
  perf.frames++; perf.fpsT+=dt; if(perf.fpsT>=.5){ perf.fps=perf.frames/perf.fpsT; perf.frames=0; perf.fpsT=0; }
  raf=W.requestAnimationFrame(frame);
}
var prevCalm=false, calmAt=0, insetAt=-1e9, insetV=0;
function insetTop(){ var n=performance.now(); if(n-insetAt>400){ insetAt=n; insetV=topInset(); } return insetV; }
function hideAll(){ var e=el; if(!e) return; e.stop.style.display='none'; e.greet.style.visibility='hidden'; e.mini.style.visibility='hidden'; e.veil.style.opacity='0'; }
function setYear(node,y){ var s=node.querySelector('.wts-year'); if(s&&s.textContent!==String(y||'')) s.textContent=y||''; }
function restoreFocus(){
  var t=lastFocus;
  if(t&&D.contains(t)&&(!el||t!==el.stop)&&typeof t.focus==='function'){ try{ t.focus({preventScroll:true}); return; }catch(e){} }
  if(D.activeElement&&el&&D.activeElement===el.stop) el.stop.blur();
}
function stopShow(){
  if(!state||(state.mode!=='show'&&state.mode!=='static')) return;
  stoppedYear=state.year;
  if(el) el.live.textContent=TX.stopped;
  if(el&&D.activeElement===el.stop) restoreFocus();
  dropLock();
}
function onKey(e){
  if(e.key!=='Escape'||e.defaultPrevented||!state||(state.mode!=='show'&&state.mode!=='static')) return;
  if(D.querySelector('dialog[open],[aria-modal="true"]')) return;   // у открытого окна страницы Esc — своё действие
  stopShow();
}
function onFocusIn(e){ if(!el||e.target!==el.stop) lastFocus=e.target; }
function onVis(){ lastReal=0; if(!D.hidden){ resumed=true; check(); } }
function onResize(){ if(renderer){ sizeRenderer(); scene.gen++; scene.bursts=[]; scene.idx=0; scene.lastT=-1e9; } }

/* Окно закончилось (или оформление выключено): вернуть тему, снег, отдать событие, убрать слои */
function finish(){
  if(raf){ W.cancelAnimationFrame(raf); raf=0; }
  if(night.on) setNight(false, midnightWindow(Date.now()).phase==='show');
  if(prevCalm){ try{ C.holdSnow(false); }catch(x){} prevCalm=false; }
  if(el) ROOT.classList.remove('wts-calm');
  if(prevMode==='show'||prevMode==='static'){ if(el&&stoppedYear!==curYear) el.live.textContent=TX.done; }
  prevMode='none'; state=null; dropLock(); hideFx(); hideAll();
  clearTimeout(unbuildT); unbuildT=setTimeout(function(){ if(!raf) unbuild(); },3000);   // снег возвращается плавно, затем слои убираются
  if(midnightWindow(Date.now()).phase==='idle'){ stoppedYear=0; night.override=0; }
  check();
}
var unbuildT=0;
function check(){
  clearTimeout(tmr); tmr=0; if(!armed) return;
  var now=Date.now(), w=midnightWindow(now);
  if(w.phase!=='idle'){ clearTimeout(unbuildT); if(!raf){ lastReal=0; raf=W.requestAnimationFrame(frame); } return; }
  var next=nextPrelude(now);
  tmr=setTimeout(check,Math.max(500,Math.min(next-now,6*3600*1000)));   // не дольше 6 ч за раз: сон, смена часов и пояса
}

/* Работает, только пока оформление включено (IA-04): при выключении — тема, снег и событие возвращаются сразу */
C.scope().add(function(){
  armed=true;
  D.addEventListener('visibilitychange',onVis); W.addEventListener('focus',check); W.addEventListener('pageshow',check);
  D.addEventListener('keydown',onKey); D.addEventListener('focusin',onFocusIn,true); W.addEventListener('resize',onResize);
  check();
  return function(){
    armed=false; clearTimeout(tmr); tmr=0;
    D.removeEventListener('visibilitychange',onVis); W.removeEventListener('focus',check); W.removeEventListener('pageshow',check);
    D.removeEventListener('keydown',onKey); D.removeEventListener('focusin',onFocusIn,true); W.removeEventListener('resize',onResize);
    if(raf){ W.cancelAnimationFrame(raf); raf=0; }
    var inWin=midnightWindow(Date.now()).phase==='show';
    // тема возвращается чуть позже: если оформление тут же снова включится (смена «уменьшения движения»), — без лишнего мигания
    if(night.on){ clearTimeout(restoreT); restoreT=setTimeout(function(){ restoreT=0; if(!armed&&night.on) setNight(false,inWin); },150); }
    if(prevCalm){ try{ C.holdSnow(false); }catch(x){} prevCalm=false; }
    if(el&&(prevMode==='show'||prevMode==='static')&&stoppedYear!==curYear) el.live.textContent=TX.off;
    if(el&&D.activeElement===el.stop) restoreFocus();
    prevMode='none'; state=null; dropLock(); hideFx(); hideAll();
    clearTimeout(unbuildT); unbuildT=setTimeout(function(){ if(!armed) unbuild(); },3000);
  };
});

/* Только чтение — для проверки в консоли (управления нет) */
WT.salute={ state:function(){ return { mode:state?state.mode:'none', t:state?+state.t.toFixed(2):0, year:state?state.year:0, night:night.on,
  theme:ROOT.getAttribute(TA), renderer:renderer?renderer.kind:null, q:+scene.q.toFixed(2), fps:Math.round(perf.fps), lock:lock.state,
  greet:state?+state.greet.toFixed(3):0, mini:state?+state.mini.toFixed(3):0, veil:state?+state.veil.toFixed(3):0, armed:armed, layers:!!el,
  gl:glInfo?glInfo.name:'' }; } };
})();
