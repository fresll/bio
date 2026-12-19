/* MAZUNIN / EDU — «Полночный салют» v1.0 (новогодний модуль зимнего оформления), 18.12.2026.
   Источник движка: офлайн-превью v3 (проект P40 «EDU • Полночный салют»); на сайте нет панели предпросмотра, виртуальных часов
   и ручного запуска — только календарь устройства.
   Загружается только зимней оболочкой (winter-theme.js), если оформление включено (сезон и выбор посетителя) и флаг
   WINTER_FEATURES.midnightSalute = true, и только 31 декабря и 1 января. Без сети, библиотек, звука и телеметрии.

   Сценарий: 1 января с 00:00:00 до 00:02:00 по местному времени устройства поверх страницы идёт двухминутный салют. С 00:00:05
   до 00:00:15 — открытка «С Новым ГГГГ годом!»; затем затемнение слабеет до 40 %, и текст задания читается без остановки. Кто
   открыл страницу позже (с 00:00:14 до 00:01:57), видит короткое поздравление на 5 с и только оставшуюся часть показа.
   С 00:02:00 ничего не показывается. На время показа страница — в ночной теме (html[data-theme="dark"]); в 00:02, по кнопке
   «Остановить салют», по Esc и при выключении оформления возвращается прежнее значение атрибута. Выбор посетителя (тема,
   «Зимнее оформление») не меняется и никуда не записывается: модуль ничего не пишет в localStorage и sessionStorage.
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
var COL={gold:[1,.80,.46],warm:[1,.66,.34],champ:[1,.91,.76],silver:[.86,.9,1],ice:[.58,.78,1],ruby:[.95,.40,.50],emerald:[.36,.86,.62]};
var PAL={
  chrys:[['gold','champ'],['silver','ice'],['ice','silver'],['gold','ice'],['champ','gold']],
  peony:[['ruby','gold'],['emerald','silver'],['ice','silver'],['gold','ruby'],['silver','emerald']],
  willow:[['warm','gold'],['gold','warm']],
  ring:[['silver','ice'],['ice','silver'],['champ','silver']],
  comet:[['silver','ice'],['ice','silver'],['champ','gold']],
  embers:[['champ','gold'],['gold','warm']]
};
function buildSchedule(year){
  var R=mulberry32(year*7919+2027), S=[];
  function pick(a){return a[(R()*a.length)|0]}
  var lastNear=-99;
  function add(t,type,layer,o){ o=o||{};
    if(layer==='near'&&type!=='embers'){ if(Math.abs(t-lastNear)<2.6) layer='mid'; else lastNear=t; }
    S.push({t:t,type:type,layer:layer,sx:o.sx!=null?o.sx:.12+R()*.76,sy:o.sy!=null?o.sy:.13+R()*.27,
      pal:o.pal||pick(PAL[type]),scale:o.scale||(.86+R()*.28),rise:Math.min(t-.1,o.rise!=null?o.rise:1.05+R()*.55),
      dir:R()<.5?-1:1,twinkle:o.twinkle!=null?o.twinkle:(R()<.45),seed:(R()*4294967295)>>>0}); }
  function lay(p){var r=R();return r<p[0]?'far':r<p[0]+p[1]?'mid':'near'}
  // Открытие
  add(1.5,'chrys','mid',{sx:.5,sy:.24,pal:['gold','champ'],scale:1.08});
  add(2.2,'ring','far',{sx:.24,sy:.2,rise:0}); add(2.6,'ring','far',{sx:.78,sy:.18,rise:0});
  add(3.5,'peony','mid',{sx:.3,sy:.3,pal:['gold','ruby']}); add(4.3,'peony','far',{sx:.72,sy:.26,pal:['ice','silver']});
  // Поздравление: спокойнее и по краям
  var side=[.16,.84,.2,.8,.12,.88,.24,.76];
  add(5.6,'ring','far',{sx:.5,sy:.12,rise:0});
  add(6.9,'willow','mid',{sx:side[0],sy:.22}); add(8.4,'chrys','far',{sx:side[1],sy:.2,pal:['silver','ice']});
  add(9.8,'willow','mid',{sx:side[1],sy:.24}); add(11.3,'ring','far',{sx:side[2],sy:.16,rise:0});
  add(12.6,'chrys','mid',{sx:side[4],sy:.3}); add(13.4,'comet','mid',{sx:side[5],sy:.2});
  add(14.4,'peony','far',{sx:side[3],sy:.22});
  // Основная часть
  var t=15.6, nextBouquet=24, nextEmbers=20;
  while(t<95){
    if(t>=nextBouquet){
      var P=[['gold','champ'],['silver','ice'],['ice','silver']];
      add(t,'chrys','far',{sx:.24,sy:.2,pal:P[1]}); add(t+.3,'peony','mid',{sx:.5,sy:.26,pal:P[0]}); add(t+.6,'chrys','near',{sx:.78,sy:.24,pal:P[2]});
      t+=1.5; nextBouquet=t+11+R()*4; continue;
    }
    if(t>=nextEmbers){ add(t,'embers','near',{sy:.04,rise:0}); nextEmbers=t+9+R()*5; }
    var r=R(), type=r<.28?'chrys':r<.52?'peony':r<.7?'willow':r<.86?'ring':'comet';
    var layer= type==='ring'? (R()<.75?'far':'mid') : type==='willow'? lay([.15,.7]) : type==='comet'? lay([.35,.65]) : lay([.3,.55]);
    add(t,type,layer,{rise:type==='ring'&&layer==='far'?0:undefined});
    t+=.72+R()*.85;
  }
  // Финал: плотнее, без строба (не больше 4 залпов в секунду)
  t=96;
  while(t<107){ var r2=R(); add(t, r2<.35?'chrys':r2<.6?'willow':r2<.82?'peony':'ring', R()<.25?'far':'mid'); t+=.42+R()*.28; }
  var cur=[.12,.31,.5,.69,.88];
  for(var i=0;i<5;i++) add(107.6+i*.34,'willow','mid',{sx:cur[i],sy:.17+(i%2)*.04,pal:['gold','warm']});
  add(110.4,'ring','far',{sx:.3,sy:.14,rise:0,pal:['silver','ice']}); add(110.8,'ring','far',{sx:.7,sy:.14,rise:0,pal:['champ','silver']});
  add(112.2,'chrys','mid',{sx:.5,sy:.22,pal:['gold','champ'],scale:1.25,twinkle:true});
  add(113.4,'willow','mid',{sx:.5,sy:.16,pal:['gold','warm'],scale:1.15});
  S.sort(function(a,b){return (a.t-(a.rise||0))-(b.t-(b.rise||0))});
  return S;
}

/* ════════════════════ 3. Сцена: аналитическая физика частиц ════════════════════
   Положение частицы зависит только от возраста τ: p = O + v(1−e^{−kτ})/k − ŷ·g(τ − (1−e^{−kτ})/k)/k.
   Поэтому вход в 00:01 сразу даёт ту картину, что была бы при непрерывном показе, а оба рендера рисуют одну сцену. */
var LAYER={far:{z:[560,700],r:.115,s:1.35,g:.05,b:1},mid:{z:[260,360],r:.235,s:2.0,g:.08,b:1},near:{z:[128,168],r:.31,s:2.9,g:.1,b:.72}};
var TYPE={
  chrys:{n:150,k:1.7,life:2.6,trail:9,dt:.035,pow:1.2,size:1,grav:1,bright:1},
  peony:{n:120,k:2.3,life:2.05,trail:3,dt:.022,pow:1.5,size:1.25,grav:1,bright:1.05},
  willow:{n:95,k:2.8,life:4.4,trail:14,dt:.07,pow:.8,size:.85,grav:.55,bright:.78},
  ring:{n:80,k:1.9,life:2.25,trail:5,dt:.03,pow:1.3,size:1,grav:.8,bright:1},
  embers:{n:9,k:.55,life:6,trail:1,dt:.05,pow:.9,size:2.6,grav:.25,bright:.65}
};
var HAZE=[.78,.84,.95];
function Scene(){ this.view={W:1,H:1,f:1,G:1}; this.bursts=[]; this.year=0; this.schedule=[]; this.idx=0; this.lastT=-1e9; this.q=1; this.budget=1; this.hazeOn=true; this.embersOn=true; }
Scene.prototype.setView=function(W_,H_){ this.view={W:W_,H:H_,f:Math.max(H_*1.05,W_*.62),G:Math.sqrt(W_*H_)}; };
Scene.prototype.reset=function(year){ this.year=year; this.schedule=buildSchedule(year); this.bursts=[]; this.idx=0; this.lastT=-1e9; this.gen=(this.gen||0)+1; };
Scene.prototype.cam=function(t){ return [7*Math.sin(t*.13)+3*Math.sin(t*.31+1), 3*Math.sin(t*.17), 0]; };
/* Синхронизация со временем: создаёт всё, что должно быть видно в момент t, и убирает догоревшее */
Scene.prototype.sync=function(t){
  if(t<this.lastT-0.25){ this.bursts=[]; this.idx=0; this.gen++; }      // перемотка назад
  var S=this.schedule, MAXL=7.5;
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
/* Строит частицы залпа (детерминированно по seed); количество зависит от фактической производительности */
Scene.prototype.make=function(e,i){
  var R=mulberry32(e.seed), v=this.view, L=LAYER[e.layer], z=L.z[0]+R()*(L.z[1]-L.z[0]), w=z/v.f;
  var ox=(e.sx-.5)*v.W*w, oy=(.5-e.sy)*v.H*w, out=[], q=this.q*this.budget, c1=COL[e.pal[0]], c2=COL[e.pal[1]];
  var Rw=L.r*v.G*e.scale*w, sizeK=Math.max(.75,Math.min(1.2,v.G/1100)), g=L.g*v.G*w;
  var dz=Math.max(0,Math.min(1,(z-150)/550));
  function tint(c,b){ return [ (c[0]+(HAZE[0]-c[0])*dz*.35)*b, (c[1]+(HAZE[1]-c[1])*dz*.35)*b, (c[2]+(HAZE[2]-c[2])*dz*.35)*b ]; }
  var depthA=1-dz*.45;
  function mk(o){ o.end=o.t0+o.maxLife; return o; }
  if(e.type==='comet'){
    var T=2.1, k=1.0, gg, dx=e.dir*.32*v.W*w, H=(.5-e.sy)*v.H*w-(.5-1.04)*v.H*w;
    gg=H*k/((Math.exp(k*T)-1)/k-T); var v0=gg*(Math.exp(k*T)-1)/k, vx=dx*k/(1-Math.exp(-k*T));
    out.push(mk({key:i+'c',kind:'comet',t0:e.t-T*.5,n:1,O:[ox-dx,(.5-1.04)*v.H*w,z],vel:new Float32Array([vx,v0,0]),life:new Float32Array([T+.35]),seed:new Float32Array([R()]),
      k:k,g:gg,size:L.s*1.5*sizeK*w,soft:.15,col:tint(c1,1.1*depthA),col2:tint(c2,depthA),sw:2,trail:18,dt:.045,pow:1.1,twinkle:0,att:.15,maxLife:T+.35,meanLife:T+.35}));
    // у кометы нет подъёма из графика — она начинается за полсекунды до своей отметки
    return out;
  }
  if(e.rise>0){
    var T2=e.rise, k2=1.0, H2=oy-(.5-1.04)*v.H*w, g2=H2*k2/((Math.exp(k2*T2)-1)/k2-T2), v02=g2*(Math.exp(k2*T2)-1)/k2;
    var sx0=(R()-.5)*.06*v.W*w, vx2=-sx0*k2/(1-Math.exp(-k2*T2));
    out.push(mk({key:i+'r',kind:'rocket',t0:e.t-T2,n:1,O:[ox+sx0,(.5-1.04)*v.H*w,z],vel:new Float32Array([vx2,v02,0]),life:new Float32Array([T2]),seed:new Float32Array([R()]),
      k:k2,g:g2,size:L.s*.85*sizeK*w,soft:.1,col:tint(COL.warm,.8*depthA),col2:tint(COL.warm,.8*depthA),sw:2,trail:e.layer==='far'?8:14,dt:.032,pow:.5,twinkle:0,att:.12,maxLife:T2,meanLife:T2}));
  }
  var P=TYPE[e.type];
  if(e.type==='embers'){
    if(!this.embersOn) return out;
    var ne=Math.max(4,Math.round(P.n*Math.min(1,q+.2))), ve=new Float32Array(ne*3), le=new Float32Array(ne), se=new Float32Array(ne);
    for(var a=0;a<ne;a++){ ve[a*3]=(R()-.5)*1.3*v.W*w*.55; ve[a*3+1]=(R()*.3)*Rw; ve[a*3+2]=(R()-.5)*Rw*.4; le[a]=P.life*(.85+R()*.3); se[a]=R(); }
    out.push(mk({key:i+'e',kind:'embers',t0:e.t,n:ne,O:[ox,(.5-e.sy)*v.H*w,z],vel:ve,life:le,seed:se,k:P.k,g:g*P.grav,size:L.s*P.size*sizeK*w,soft:.75,
      col:tint(c1,P.bright),col2:tint(c2,P.bright),sw:2,trail:1,dt:.05,pow:P.pow,twinkle:0,att:.8,maxLife:P.life*1.15,meanLife:P.life}));
    return out;
  }
  var n=Math.max(18,Math.round(P.n*q)), vel=new Float32Array(n*3), life=new Float32Array(n), sd=new Float32Array(n), k3=P.k, vR=Rw*k3;
  var nx=0,ny=0,nz=1, ax=1,ay=0,az=0, bx=0,by=1,bz=0;
  if(e.type==='ring'){ // плоскость кольца наклонена в глубину — видна объёмность
    var th=(R()*.8+.35)*(R()<.5?-1:1), ph=R()*Math.PI*2;
    nx=Math.sin(th)*Math.cos(ph); ny=Math.sin(th)*Math.sin(ph); nz=Math.cos(th);
    ax=-ny; ay=nx; az=0; var al=Math.hypot(ax,ay)||1; ax/=al; ay/=al;
    bx=ny*az-nz*ay; by=nz*ax-nx*az; bz=nx*ay-ny*ax;
  }
  var inner=e.type==='ring'&&R()<.5;
  for(var j=0;j<n;j++){
    var dxj,dyj,dzj,sp;
    if(e.type==='ring'){
      var ang=j/n*Math.PI*2, f2=inner&&j%2? .55:1;
      dxj=(Math.cos(ang)*ax+Math.sin(ang)*bx)*f2; dyj=(Math.cos(ang)*ay+Math.sin(ang)*by)*f2; dzj=(Math.cos(ang)*az+Math.sin(ang)*bz)*f2; sp=.97+R()*.05;
    } else {
      var u=R()*2-1, p=R()*Math.PI*2, s=Math.sqrt(1-u*u); dxj=s*Math.cos(p); dyj=u; dzj=s*Math.sin(p);
      sp= e.type==='peony'? .93+R()*.09 : e.type==='willow'? .72+R()*.3 : .86+R()*.18;
    }
    vel[j*3]=dxj*vR*sp; vel[j*3+1]=dyj*vR*sp+(e.type==='willow'?vR*.08:0); vel[j*3+2]=dzj*vR*sp;
    life[j]=P.life*(.86+R()*.28); sd[j]=R();
  }
  var col1=tint(c1,P.bright*depthA*L.b), colB=tint(c2,P.bright*depthA*L.b);
  out.push(mk({key:i+'b',kind:e.type,t0:e.t,n:n,O:[ox,oy,z],vel:vel,life:life,seed:sd,k:k3,g:g*P.grav,size:L.s*P.size*sizeK*w,soft:0,
    col:col1,col2:e.type==='peony'?colB:col1,sw:e.type==='peony'?.55:2,trail:P.trail,dt:P.dt,pow:P.pow,
    twinkle:(e.type==='chrys'&&e.twinkle)?1:0,att:.18,maxLife:P.life*1.15,meanLife:P.life}));
  // Мягкая вспышка в центре (небольшая и тусклая — без строба)
  out.push(mk({key:i+'f',kind:'flash',t0:e.t,n:1,O:[ox,oy,z],vel:new Float32Array(3),life:new Float32Array([.5]),seed:new Float32Array([0]),k:1,g:0,
    size:Rw*.17,soft:1,col:tint(COL.champ,depthA*(e.layer==='far'?.16:e.layer==='near'?.13:.22)),col2:tint(COL.champ,.2),sw:2,trail:1,dt:.1,pow:2,twinkle:0,att:.15,maxLife:.6,meanLife:.6}));
  // Лёгкая дымка после залпа
  if(this.hazeOn&&e.layer!=='far'){
    var hc=[(col1[0]*.5+.35)*.075,(col1[1]*.5+.35)*.075,(col1[2]*.5+.4)*.08];
    out.push(mk({key:i+'h',kind:'haze',t0:e.t+.15,n:1,O:[ox,oy,z],vel:new Float32Array([Rw*.15*(R()-.5),Rw*.1,0]),life:new Float32Array([6]),seed:new Float32Array([0]),
      k:.45,g:-g*.04,size:Rw*.55,soft:1,col:hc,col2:hc,sw:2,trail:1,dt:.1,pow:1.4,twinkle:0,att:.8,maxLife:6,meanLife:6}));
  }
  return out;
};
/* Мягкая атака: яркость нарастает за att секунд (без мгновенного пика), затем гаснет */
function intensity(age,pow,tau,att){ if(age<0||age>1) return 0; var a=Math.pow(1-age,pow); if(att>0&&tau<att){ var x=tau/att; a*=x*x*(3-2*x); } return a; }

/* ════════════════════ 4. Рендер WebGL 2 (объёмный) ════════════════════ */
var VS='#version 300 es\nprecision highp float;\n'+
'layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;layout(location=3) in vec4 a3;layout(location=4) in vec4 a4;layout(location=5) in vec4 a5;\n'+
'uniform float u_t,u_f,u_dpr,u_fade,u_ts;uniform vec3 u_cam;uniform vec2 u_res;\n'+
'out vec3 v_col;out float v_a,v_soft;\n'+
'void cull(){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;v_a=0.;}\n'+
'void main(){\n'+
' float i=float(gl_InstanceID);float N=max(1.,floor(a5.x*u_ts+.5));float dt=a5.y*a5.x/N;\n'+
' float age0=u_t-a0.w;float life=a1.w;\n'+
' bool glow=(i==N);if(glow)i=0.;\n'+
' if((i>=N&&!glow)||age0<0.||age0>life){cull();return;}\n'+
' float tau=age0-i*dt;if(tau<0.){cull();return;}\n'+
' float k=a2.x,g=a2.y;float e=exp(-k*tau);float A=(1.-e)/k;float B=(tau-A)/k;\n'+
' vec3 p=a0.xyz+a1.xyz*A-vec3(0.,g*B,0.);vec3 q=p-u_cam;if(q.z<20.){cull();return;}\n'+
' vec2 s=vec2(u_res.x*.5+q.x*u_f/q.z,u_res.y*.5-q.y*u_f/q.z);\n'+
' gl_Position=vec4(s.x/u_res.x*2.-1.,1.-s.y/u_res.y*2.,0.,1.);\n'+
' float tw=step(5.,a4.w);float att=a4.w-tw*10.;\n'+
' float age=age0/life;float I=pow(1.-age,a5.z);if(att>0.&&age0<att){float x=age0/att;I*=x*x*(3.-2.*x);}\n'+
' float tf=1.-i/N;if(i>0.)I*=.78*pow(tf,1.25);\n'+
' if(tw>.5&&age>.55){I*=.5+.5*max(0.,sin(a5.w*61.+u_t*(17.+a5.w*9.)));}\n'+
' v_col=mix(a3.rgb,a4.rgb,smoothstep(a3.w-.06,a3.w+.06,age));\n'+
' float px=a2.z*u_f/q.z*(i>0.?mix(.42,.92,tf):1.);float ps=px*4.*u_dpr;\n'+
' if(glow){ps*=3.2;I*=.16;}\n'+
' if(ps<2.){I*=ps*ps/4.;ps=2.;}\n'+
' gl_PointSize=min(ps,480.);v_a=I*u_fade;v_soft=glow?1.:a2.w;}\n';
var FS='#version 300 es\nprecision mediump float;in vec3 v_col;in float v_a,v_soft;out vec4 o;\n'+
'void main(){vec2 p=gl_PointCoord*2.-1.;float r2=dot(p,p);if(r2>1.)discard;\n'+
' float core=exp(-r2*mix(18.,2.6,v_soft));float halo=exp(-r2*3.5)*.4*(1.-v_soft);\n'+
' float I=(core+halo)*v_a*(1.-r2);vec3 c=mix(v_col,vec3(1.),core*.45*(1.-v_soft))*I;\n'+
' o=vec4(c,min(1.,I*max(v_col.r,max(v_col.g,v_col.b))));}\n';
var FLOATS=24, CAP=48000;
function GLRenderer(canvas){
  var gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,powerPreference:'high-performance'});
  if(!gl) throw new Error('webgl2');
  this.gl=gl; this.canvas=canvas; this.kind='gl';
  function sh(t,src){var s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
  var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);
  if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  this.pr=pr; this.u={}; var self=this;
  ['u_t','u_f','u_dpr','u_fade','u_ts','u_cam','u_res'].forEach(function(n){self.u[n]=gl.getUniformLocation(pr,n)});
  this.vao=gl.createVertexArray(); gl.bindVertexArray(this.vao);
  this.buf=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,this.buf); gl.bufferData(gl.ARRAY_BUFFER,CAP*FLOATS*4,gl.DYNAMIC_DRAW);
  for(var a=0;a<6;a++){ gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,4,gl.FLOAT,false,FLOATS*4,a*16); }
  this.head=0; this.map=new Map(); this.gen=-1; this.lost=false;
  canvas.addEventListener('webglcontextlost',function(ev){ev.preventDefault(); self.lost=true;});
  var dbg=gl.getExtension('WEBGL_debug_renderer_info');
  this.rendererName=dbg? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  this.software=/swiftshader|llvmpipe|software|basic render/i.test(this.rendererName);
}
GLRenderer.prototype.upload=function(b){
  var gl=this.gl, n=b.n, arr=new Float32Array(n*FLOATS);
  for(var j=0;j<n;j++){ var o=j*FLOATS;
    arr[o]=b.O[0];arr[o+1]=b.O[1];arr[o+2]=b.O[2];arr[o+3]=b.t0;
    arr[o+4]=b.vel[j*3];arr[o+5]=b.vel[j*3+1];arr[o+6]=b.vel[j*3+2];arr[o+7]=b.life[j];
    arr[o+8]=b.k;arr[o+9]=b.g;arr[o+10]=b.size;arr[o+11]=b.soft;
    arr[o+12]=b.col[0];arr[o+13]=b.col[1];arr[o+14]=b.col[2];arr[o+15]=b.sw;
    arr[o+16]=b.col2[0];arr[o+17]=b.col2[1];arr[o+18]=b.col2[2];arr[o+19]=b.att+(b.twinkle?10:0);
    arr[o+20]=b.trail;arr[o+21]=b.dt;arr[o+22]=b.pow;arr[o+23]=b.seed[j]; }
  if(this.head+n>CAP) this.head=0;
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buf); gl.bufferSubData(gl.ARRAY_BUFFER,this.head*FLOATS*4,arr);
  this.map.set(b,{start:this.head,n:n}); this.head+=n;
};
GLRenderer.prototype.resize=function(W_,H_,dpr){ this.canvas.width=Math.round(W_*dpr); this.canvas.height=Math.round(H_*dpr); this.dpr=dpr; };
GLRenderer.prototype.draw=function(scene,t,fade,ts){
  var gl=this.gl, v=scene.view, self=this, cnt=0;
  if(this.gen!==scene.gen){ this.map=new Map(); this.head=0; this.gen=scene.gen; }
  var live=new Set(scene.bursts); this.map.forEach(function(_,b){ if(!live.has(b)) self.map.delete(b); });
  gl.viewport(0,0,this.canvas.width,this.canvas.height); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(this.pr); gl.bindVertexArray(this.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
  var c=scene.cam(t);
  gl.uniform1f(this.u.u_t,t); gl.uniform1f(this.u.u_f,v.f); gl.uniform1f(this.u.u_dpr,this.dpr); gl.uniform1f(this.u.u_fade,fade);
  gl.uniform1f(this.u.u_ts,ts); gl.uniform3f(this.u.u_cam,c[0],c[1],c[2]); gl.uniform2f(this.u.u_res,v.W,v.H);
  for(var i=0;i<scene.bursts.length;i++){ var b=scene.bursts[i]; if(t<b.t0||t>b.end) continue;
    if(!this.map.has(b)) this.upload(b);
    var r=this.map.get(b), N=Math.max(1,Math.round(b.trail*ts));
    gl.drawArraysInstanced(gl.POINTS,r.start,r.n,b.soft<.5&&b.kind!=='rocket'?N+1:N); cnt+=r.n*(N+1); }
  return cnt;
};

/* ════════════════════ 5. Рендер Canvas 2D (перспектива, тот же вид) ════════════════════ */
function C2DRenderer(canvas,lite){ this.canvas=canvas; this.ctx=canvas.getContext('2d'); this.lite=!!lite; this.kind=lite?'lite':'c2d'; this.sprites={}; }
C2DRenderer.prototype.resize=function(W_,H_,dpr){ this.canvas.width=Math.round(W_*dpr); this.canvas.height=Math.round(H_*dpr); this.dpr=dpr; };
C2DRenderer.prototype.sprite=function(c,soft){
  var key=(c[0]*20|0)+','+(c[1]*20|0)+','+(c[2]*20|0)+(soft?'s':'');
  var s=this.sprites[key]; if(s) return s;
  s=D.createElement('canvas'); s.width=s.height=64; var x=s.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32);
  var m=Math.max(c[0],c[1],c[2],.001), r=Math.round(255*Math.min(1,c[0]/m)), gg=Math.round(255*Math.min(1,c[1]/m)), b=Math.round(255*Math.min(1,c[2]/m));
  if(soft){ g.addColorStop(0,'rgba('+r+','+gg+','+b+',1)'); g.addColorStop(.5,'rgba('+r+','+gg+','+b+',.35)'); g.addColorStop(1,'rgba('+r+','+gg+','+b+',0)'); }
  else { g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.12,'rgba('+r+','+gg+','+b+',.95)'); g.addColorStop(.3,'rgba('+r+','+gg+','+b+',.28)'); g.addColorStop(1,'rgba('+r+','+gg+','+b+',0)'); }
  x.fillStyle=g; x.fillRect(0,0,64,64); this.sprites[key]=s; return s;
};
C2DRenderer.prototype.draw=function(scene,t,fade,ts){
  var x=this.ctx, v=scene.view, cam=scene.cam(t), cnt=0, lite=this.lite;
  x.setTransform(1,0,0,1,0,0); x.clearRect(0,0,this.canvas.width,this.canvas.height);
  x.setTransform(this.dpr,0,0,this.dpr,0,0); x.globalCompositeOperation='lighter'; x.lineCap='round';
  var hx=v.W*.5, hy=v.H*.5, f=v.f, head=this._h||(this._h=new Float32Array(4096));
  for(var bi=0;bi<scene.bursts.length;bi++){
    var b=scene.bursts[bi], tau=t-b.t0; if(tau<0||tau>b.maxLife) continue;
    var age=tau/b.meanLife, I=intensity(Math.min(age,1),b.pow,tau,b.att)*fade; if(I<=.004) continue;
    var col= age>b.sw ? b.col2 : b.col, m=Math.max(col[0],col[1],col[2],.001), A0=Math.min(1,I*m);
    var oz=b.O[2]-cam[2], k=b.k, g=b.g;
    var N=b.trail>1? Math.max(2,Math.min(lite?3:8,Math.round(b.trail*ts))) : 1, dtE=b.dt*b.trail/N;
    var ee=[],AA=[],BB=[]; for(var s=0;s<N;s++){ var ts_=tau-s*dtE; if(ts_<0) break; var e=Math.exp(-k*ts_), A=(1-e)/k; ee.push(ts_); AA.push(A); BB.push((ts_-A)/k); }
    var NS=AA.length, n=b.n; if(n*2>head.length) head=this._h=new Float32Array(n*2);
    var rr=Math.round(255*Math.min(1,col[0]/m)), gg=Math.round(255*Math.min(1,col[1]/m)), bb=Math.round(255*Math.min(1,col[2]/m));
    var stroke= NS>1 && b.soft<.5;
    if(stroke){ x.beginPath(); }
    var sizePx=b.size*f/oz;
    for(var j=0;j<n;j++){
      if(tau>b.life[j]) { head[j*2]=-1e5; continue; }
      if(b.twinkle&&age>.55&&Math.sin(b.seed[j]*61+t*(17+b.seed[j]*9))<-.25){ head[j*2]=-1e5; continue; }
      var vx=b.vel[j*3],vy=b.vel[j*3+1],vz=b.vel[j*3+2];
      for(s=0;s<NS;s++){
        var px=b.O[0]+vx*AA[s]-cam[0], py=b.O[1]+vy*AA[s]-g*BB[s]-cam[1], pz=b.O[2]+vz*AA[s]-cam[2];
        if(pz<20) break;
        var sx=hx+px*f/pz, sy=hy-py*f/pz;
        if(s===0){ head[j*2]=sx; head[j*2+1]=sy; if(stroke) x.moveTo(sx,sy); } else if(stroke) x.lineTo(sx,sy);
      }
    }
    if(stroke){
      x.strokeStyle='rgba('+rr+','+gg+','+bb+','+(A0*.5).toFixed(3)+')'; x.lineWidth=Math.max(.7,sizePx*1.2); x.stroke();
      if(!lite&&b.kind!=='rocket'){ x.strokeStyle='rgba('+rr+','+gg+','+bb+','+(A0*.05).toFixed(3)+')'; x.lineWidth=Math.max(2.5,sizePx*4.5); x.stroke(); }
    }
    var sp=this.sprite(col,b.soft>.5), R_=Math.max(1.4,sizePx*4), ga=Math.min(1,I*m*(b.soft>.5?1:.9));
    if(R_<2.5) ga*=R_/2.5;
    x.globalAlpha=ga;
    for(j=0;j<n;j++){ var hx2=head[j*2]; if(hx2<-1e4) continue; x.drawImage(sp,hx2-R_,head[j*2+1]-R_,R_*2,R_*2); cnt++; }
    x.globalAlpha=1;
    cnt+=n*(NS-1);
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
var GREET_WISH='Пусть новый год принесёт вам радость открытий, вдохновение и веру в себя.', GREET_SIGN='Кафедра биологии и генетики';

var el=null;   // {style, veil, gl, c2, greet, mini, live, stop}
function mk(tag,id,cls,html){ var e=D.createElement(tag); if(id) e.id=id; if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; }
function build(){
  if(el) return el;
  el={};
  el.style=mk('style','wts-css'); el.style.textContent=CSS; D.head.appendChild(el.style);
  el.veil=mk('div','wts-veil','wts-layer'); el.gl=mk('canvas','wts-gl','wts-layer'); el.c2=mk('canvas','wts-2d','wts-layer');
  el.greet=mk('div','wts-greet',null,STARS+'<div class="wts-brand">MAZUNIN / EDU</div><div class="wts-title">С Новым <span class="wts-year"></span> годом!</div>'+
    '<p class="wts-text">'+GREET_WISH+'</p><div class="wts-sign">'+GREET_SIGN+'</div>');
  el.mini=mk('div','wts-mini',null,'✦ С Новым <span class="wts-year"></span> годом!');
  el.live=mk('div','wts-live','wts-sr'); el.live.setAttribute('aria-live','polite');
  el.stop=mk('button','wts-stop',null,'<span aria-hidden="true">✦</span> <span class="wts-stop-t">Остановить салют</span>'); el.stop.type='button';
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
  if(on){ night.had=ROOT.hasAttribute('data-theme'); night.prev=ROOT.getAttribute('data-theme'); night.on=true;
    apply=function(){ if(!night.on) return; ROOT.setAttribute('data-theme','dark'); watchTheme(); }; }
  else { night.on=false; unwatchTheme(); var had=night.had, prev=night.prev;
    apply=function(){ if(night.on) return; if(had) ROOT.setAttribute('data-theme',prev); else ROOT.removeAttribute('data-theme'); }; }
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
    if(night.on&&ROOT.getAttribute('data-theme')!=='dark'){ night.on=false; night.override=curYear; unwatchTheme(); ROOT.classList.remove('wts-theme-anim'); }
  });
  mo.observe(ROOT,{attributes:true,attributeFilter:['data-theme']});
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
function applyBudget(sc,kind){ sc.budget = kind==='gl'?1.55 : kind==='c2d'?.72 : .4; sc.hazeOn = kind!=='lite'; sc.embersOn = kind!=='lite'; sc.q = kind==='lite'?.8:1; }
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
  var dpr=Math.min(2,W.devicePixelRatio||1); if(renderer.kind==='lite'||scene.q<.55) dpr=Math.min(dpr,1);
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
  if(perf.slow>=2){ var q0=scene.q; scene.q=Math.max(minQ,scene.q*.8); perf.slow=0;
    if(q0<.56!==scene.q<.56) sizeRenderer();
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
      scene.sync(state.t);
      var ts= renderer.kind==='gl' ? .55+.45*scene.q : 1;
      perf.cnt=renderer.draw(scene,state.t,state.fade,ts);
      adapt(dt);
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
    if(state.mini>0&&greetAnnounced!==state.year){ greetAnnounced=state.year; e.live.textContent='С Новым '+state.year+' годом!'; }
    if(gVis&&greetAnnounced!==state.year){ greetAnnounced=state.year; e.live.textContent='С Новым '+state.year+' годом! '+GREET_WISH+' '+GREET_SIGN; }
    // кнопка остановки
    e.stop.style.display = gOn ? 'inline-flex' : 'none';
    e.stop.querySelector('.wts-stop-t').textContent = state.mode==='static' ? 'Закрыть поздравление' : 'Остановить салют';
    if(!gOn&&D.activeElement===e.stop) restoreFocus();
    if(prevMode!==state.mode){
      if(state.mode==='none'&&(prevMode==='show'||prevMode==='static')&&stoppedYear!==state.year) e.live.textContent='Салют завершён, обычное зимнее оформление вернулось.';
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
  if(el) el.live.textContent='Салют остановлен, обычное зимнее оформление вернулось.';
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
  if(prevMode==='show'||prevMode==='static'){ if(el&&stoppedYear!==curYear) el.live.textContent='Салют завершён, обычное зимнее оформление вернулось.'; }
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
    if(el&&(prevMode==='show'||prevMode==='static')&&stoppedYear!==curYear) el.live.textContent='Салют остановлен: зимнее оформление выключено.';
    if(el&&D.activeElement===el.stop) restoreFocus();
    prevMode='none'; state=null; dropLock(); hideFx(); hideAll();
    clearTimeout(unbuildT); unbuildT=setTimeout(function(){ if(!armed) unbuild(); },3000);
  };
});

/* Только чтение — для проверки в консоли (управления нет) */
WT.salute={ state:function(){ return { mode:state?state.mode:'none', t:state?+state.t.toFixed(2):0, year:state?state.year:0, night:night.on,
  theme:ROOT.getAttribute('data-theme'), renderer:renderer?renderer.kind:null, q:+scene.q.toFixed(2), fps:Math.round(perf.fps), lock:lock.state,
  greet:state?+state.greet.toFixed(3):0, mini:state?+state.mini.toFixed(3):0, veil:state?+state.veil.toFixed(3):0, armed:armed, layers:!!el,
  gl:glInfo?glInfo.name:'' }; } };
})();
