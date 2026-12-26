/* MAZUNIN / EDU — «Зимняя сцена»: объёмное зимнее оформление главных страниц курсов «Биология» и «Молекулярная биология».
   Источник: _Каркас_Биология/kit/зимняя_тема/ (копии на сайтах обновляет зимняя_тема.py; руками не править).
   Загружается только оболочкой winter-theme.js (флаг WINTER_FEATURES.scene3d) и только на главной курса. Лес, деревня, ёлка и сани
   просчитаны заранее как объёмные сцены со светом и лежат слоями в winter-scene/*.webp; здесь слои складываются в WebGL 2: небо, луна,
   сияние, дымка, дым из трубы, мерцание огоньков, гирлянда, проезд Деда Мороза на оленях, снежные шапки на карточках.
   Снегопад, шапка на «М», кнопка, сезон и расписание саней — в winter-theme.js. Нет WebGL 2 или картинки не загрузились —
   модуль сообщает оболочке, и страница получает прежний плоский вид. Декор — aria-hidden, pointer-events:none, без сети и звука. */
(() => {
'use strict';
const WT = window.EDUWinter, C = WT && WT.ctx; if (!C || !C.scene) return;
const D = document, H = D.documentElement, $ = s => D.querySelector(s), COURSE = C.course === 'bio' ? 'bio' : 'mb';
const DIR = C.base + 'winter-scene/', VER = '?v=20261223';
const META = {"bio":{"bulbs":[[0.5447,0.1579,1,0.92],[0.5242,0.1806,0,0.96],[0.4797,0.1859,3,1],[0.4513,0.1814,1,0.96],[0.4378,0.1926,2,0.96],[0.572,0.2237,1,0.16],[0.5708,0.219,0,0.92],[0.5543,0.2316,3,0.48],[0.5219,0.2297,1,0.96],[0.483,0.2469,2,0.96],[0.4438,0.2459,0,0.92],[0.4105,0.2446,1,0.92],[0.5408,0.2746,1,0.16],[0.609,0.2993,0,0.4],[0.5942,0.3006,3,0.16],[0.5654,0.2965,2,0.96],[0.5318,0.2973,1,0.96],[0.4938,0.2981,0,0.92],[0.4636,0.3059,3,0.36],[0.4345,0.3135,1,0.56],[0.4109,0.3233,2,0.88],[0.3992,0.3291,1,0.52],[0.6372,0.3592,3,0.88],[0.5809,0.3691,1,0.92],[0.5386,0.3794,0,0.96],[0.4991,0.3674,3,0.92],[0.4534,0.374,1,0.96],[0.4185,0.3813,2,0.92],[0.3918,0.3849,0,0.88],[0.3612,0.3829,1,0.88],[0.3694,0.3941,3,0.68],[0.3827,0.398,1,0.2],[0.393,0.3984,0,0.24],[0.619,0.4453,1,0.56],[0.5777,0.4454,0,0.48],[0.5392,0.4419,1,0.92],[0.4997,0.4542,3,0.96],[0.4672,0.4496,2,0.96],[0.4292,0.4568,1,0.96],[0.4067,0.4723,0,0.8],[0.3658,0.4581,3,0.92],[0.3355,0.4607,1,0.92],[0.3478,0.4725,0,0.28],[0.6716,0.5037,1,0.36],[0.6652,0.5038,0,0.16],[0.6558,0.5207,3,0.56],[0.6445,0.5152,1,0.92],[0.5898,0.5258,0,0.88],[0.5569,0.5238,1,0.88],[0.5178,0.5236,3,0.92],[0.4788,0.5252,2,0.92],[0.4399,0.5336,1,0.44],[0.3533,0.5373,1,0.24],[0.3043,0.542,0,0.96],[0.6952,0.5788,1,0.32],[0.7201,0.5862,1,0.96],[0.6808,0.6081,1,0.84],[0.6576,0.603,3,0.96],[0.6288,0.62,2,0.92],[0.5832,0.6214,1,0.32],[0.5166,0.6232,3,0.96],[0.4816,0.6116,1,0.28],[0.4395,0.6168,2,0.96],[0.4114,0.6219,0,0.6],[0.3843,0.6246,1,0.88],[0.3569,0.636,3,0.92],[0.3336,0.6225,2,0.88],[0.297,0.6253,0,0.64],[0.6887,0.6825,0,0.16],[0.6951,0.6769,1,0.64],[0.6751,0.6824,2,0.88],[0.6196,0.6971,1,0.16],[0.6049,0.714,3,0.88],[0.5644,0.7129,2,0.96],[0.5256,0.7025,1,0.92],[0.4873,0.7166,0,0.24],[0.4547,0.7049,3,0.92],[0.4246,0.7091,1,0.92],[0.3879,0.7162,2,0.88],[0.3468,0.717,0,0.96],[0.33,0.7245,1,0.88],[0.3036,0.7115,3,0.68],[0.2803,0.7104,2,0.92],[0.2625,0.7248,1,0.2],[0.2757,0.716,0,0.84],[0.7591,0.7808,3,0.2],[0.7288,0.7857,1,0.84],[0.6809,0.7911,2,0.84],[0.6445,0.7868,0,1],[0.6103,0.793,1,0.32],[0.5433,0.8081,2,0.68],[0.5038,0.7983,1,0.28],[0.4713,0.8102,0,1],[0.4314,0.8145,3,1],[0.3914,0.8108,1,0.56],[0.3196,0.8199,0,0.8]],"star":[0.5,0.0832]},"mb":{"bulbs":[[0.5447,0.1579,1,0.92],[0.5242,0.1806,0,0.96],[0.4797,0.1859,3,1],[0.4513,0.1814,1,0.96],[0.4378,0.1926,2,0.96],[0.572,0.2237,1,0.16],[0.5708,0.219,0,0.92],[0.5543,0.2316,3,0.48],[0.5219,0.2297,1,0.96],[0.483,0.2469,2,0.96],[0.4438,0.2459,0,0.92],[0.4105,0.2446,1,0.92],[0.5408,0.2746,1,0.16],[0.609,0.2993,0,0.4],[0.5942,0.3006,3,0.16],[0.5654,0.2965,2,0.96],[0.5318,0.2973,1,0.96],[0.4938,0.2981,0,0.92],[0.4636,0.3059,3,0.96],[0.4345,0.3135,1,0.56],[0.4109,0.3233,2,0.88],[0.3992,0.3291,1,0.52],[0.6372,0.3592,3,0.88],[0.5809,0.3691,1,0.92],[0.5386,0.3794,0,0.96],[0.4991,0.3674,3,0.92],[0.4534,0.374,1,0.96],[0.4185,0.3813,2,0.92],[0.3918,0.3849,0,0.88],[0.3612,0.3829,1,0.88],[0.3694,0.3941,3,0.68],[0.3827,0.398,1,0.2],[0.393,0.3984,0,0.24],[0.619,0.4453,1,0.56],[0.5777,0.4454,0,0.48],[0.5392,0.4419,1,0.92],[0.4997,0.4542,3,0.96],[0.4672,0.4496,2,0.96],[0.4292,0.4568,1,0.96],[0.4067,0.4723,0,0.8],[0.3658,0.4581,3,0.92],[0.3355,0.4607,1,0.92],[0.3478,0.4725,0,0.28],[0.6716,0.5037,1,0.36],[0.6652,0.5038,0,0.16],[0.6558,0.5207,3,0.56],[0.6445,0.5152,1,0.92],[0.5898,0.5258,0,0.88],[0.5569,0.5238,1,0.88],[0.5178,0.5236,3,0.92],[0.4788,0.5252,2,0.92],[0.4399,0.5336,1,0.44],[0.4006,0.5386,0,0.2],[0.3533,0.5373,1,0.24],[0.3043,0.542,0,0.96],[0.6952,0.5788,1,0.32],[0.7201,0.5862,1,0.96],[0.6808,0.6081,1,0.84],[0.6576,0.603,3,0.96],[0.6288,0.62,2,0.92],[0.5832,0.6214,1,0.24],[0.5166,0.6232,3,0.96],[0.4816,0.6116,1,0.28],[0.4395,0.6168,2,0.96],[0.4114,0.6219,0,0.6],[0.3843,0.6246,1,0.88],[0.3569,0.636,3,0.92],[0.3336,0.6225,2,0.88],[0.297,0.6253,0,0.64],[0.6887,0.6825,0,0.16],[0.6951,0.6769,1,0.64],[0.6751,0.6824,2,0.88],[0.6196,0.6971,1,0.16],[0.6049,0.714,3,0.88],[0.5644,0.7129,2,0.96],[0.5256,0.7025,1,0.92],[0.4547,0.7049,3,0.92],[0.4246,0.7091,1,0.92],[0.3879,0.7162,2,0.88],[0.3468,0.717,0,0.96],[0.33,0.7245,1,0.88],[0.3036,0.7115,3,0.68],[0.2803,0.7104,2,0.92],[0.2625,0.7248,1,0.2],[0.2757,0.716,0,0.84],[0.7591,0.7808,3,0.2],[0.7288,0.7857,1,0.84],[0.6809,0.7911,2,0.84],[0.6445,0.7868,0,1],[0.6103,0.793,1,0.32],[0.5433,0.8081,2,0.68],[0.5038,0.7983,1,0.28],[0.4713,0.8102,0,1],[0.4314,0.8145,3,1],[0.3914,0.8108,1,0.56],[0.3196,0.8199,0,0.8]],"star":[0.5,0.0832]},"chimney":[0.5945,0.3963],"lamp":[0.6981,0.5883]};   // координаты огоньков, звезды, трубы и фонаря — из рендера (сцена_3D_исходники/упаковка.py)
const M = { bulbs: META[COURSE].bulbs, star: META[COURSE].star, chimney: META.chimney, lamp: META.lamp };
/* Входная страница (карта дисциплин): своя сцена — железная дорога: виадук, станция, поезд вместо деревни, ёлки и саней. Картинки rail-*, train-*. */
const EDU = !!C.edu, RAIL = {"chimney":[0.6505,0.4196],"lamps":[[0.6135,0.5429],[0.8106,0.5429],[0.8829,0.5429]],"star":[0.8352,0.4437],"clock":[0.7092,0.4347],"win":[0.7069,0.601],"ry":0.6757,"pm":0.015034,"bulbs":[[0.5809,0.7167,0],[0.5715,0.7249,1],[0.5622,0.7304,2],[0.5529,0.7331,3],[0.5435,0.7331,0],[0.5342,0.7304,1],[0.5249,0.7249,2],[0.5156,0.7167,3],[0.4969,0.7167,0],[0.4876,0.7249,1],[0.4782,0.7304,2],[0.4689,0.7331,3],[0.4596,0.7331,0],[0.4502,0.7304,1],[0.4409,0.7249,2],[0.4316,0.7167,3],[0.4129,0.7167,0],[0.4036,0.7249,1],[0.3942,0.7304,2],[0.3849,0.7331,3],[0.3756,0.7331,0],[0.3663,0.7304,1],[0.3569,0.7249,2],[0.3476,0.7167,3],[0.3289,0.7167,0],[0.3196,0.7249,1],[0.3103,0.7304,2],[0.3009,0.7331,3],[0.2916,0.7331,0],[0.2823,0.7304,1],[0.2729,0.7249,2],[0.2636,0.7167,3],[0.2449,0.7167,0],[0.2356,0.7249,1],[0.2263,0.7304,2],[0.217,0.7331,3],[0.2076,0.7331,0],[0.1983,0.7304,1],[0.189,0.7249,2],[0.1796,0.7167,3],[0.161,0.7167,0],[0.1516,0.7249,1],[0.1423,0.7304,2],[0.133,0.7331,3],[0.1236,0.7331,0],[0.1143,0.7304,1],[0.105,0.7249,2],[0.0956,0.7167,3],[0.077,0.7167,0],[0.0677,0.7249,1],[0.0583,0.7304,2],[0.049,0.7331,3],[0.0397,0.7331,0],[0.0303,0.7304,1],[0.021,0.7249,2],[0.0117,0.7167,3],[0.6358,0.5548,0],[0.642,0.5569,1],[0.6482,0.5548,2],[0.6544,0.5569,3],[0.6606,0.5548,0],[0.6668,0.5569,1],[0.673,0.5548,2],[0.6792,0.5569,3],[0.6854,0.5548,0],[0.7446,0.5548,1],[0.7508,0.5569,2],[0.757,0.5548,3],[0.7632,0.5569,0],[0.7694,0.5548,1],[0.7756,0.5569,2],[0.7818,0.5548,3],[0.788,0.5569,0],[0.7942,0.5548,1],[0.8501,0.638,2],[0.8279,0.634,3],[0.848,0.6259,0],[0.8207,0.622,1],[0.8365,0.6137,2],[0.8487,0.6059,3],[0.8255,0.6018,0],[0.8429,0.5935,1],[0.8451,0.5861,2],[0.8322,0.5815,3],[0.8454,0.5735,0],[0.8255,0.5699,1],[0.8382,0.5612,2],[0.8441,0.5539,3],[0.8301,0.5495,0],[0.8414,0.5413,1],[0.8275,0.5382,2],[0.8349,0.5292,3],[0.8414,0.5216,0],[0.8303,0.5178,1],[0.8378,0.5093,2],[0.8391,0.502,3],[0.8336,0.4975,0],[0.838,0.4896,1],[0.8325,0.486,2],[0.8355,0.4776,3],[0.8361,0.4699,0],[0.8349,0.4659,1]],"loco":[[0.118,0.498,0],[0.137,0.521,1],[0.157,0.532,2],[0.176,0.532,3],[0.196,0.521,0],[0.215,0.498,1],[0.235,0.521,2],[0.254,0.532,3],[0.274,0.532,0],[0.293,0.521,1],[0.313,0.498,2],[0.332,0.521,3],[0.352,0.532,0],[0.371,0.532,1],[0.391,0.521,2],[0.41,0.498,3],[0.429,0.521,0],[0.449,0.532,1],[0.468,0.532,2],[0.488,0.521,3],[0.507,0.498,0]],"car":[[0.082,0.351,0],[0.115,0.369,1],[0.149,0.378,2],[0.182,0.378,3],[0.216,0.369,0],[0.249,0.351,1],[0.283,0.369,2],[0.316,0.378,3],[0.35,0.378,0],[0.383,0.369,1],[0.416,0.351,2],[0.45,0.369,3],[0.483,0.378,0],[0.517,0.378,1],[0.55,0.369,2],[0.584,0.351,3],[0.617,0.369,0],[0.65,0.378,1],[0.684,0.378,2],[0.717,0.369,3],[0.751,0.351,0],[0.784,0.369,1],[0.818,0.378,2],[0.851,0.378,3],[0.885,0.369,0],[0.918,0.351,1]],"tree":[[0.392,0.678,0],[0.367,0.657,1],[0.595,0.626,2],[0.519,0.603,3],[0.591,0.591,0],[0.425,0.581,1],[0.565,0.566,2],[0.385,0.561,3],[0.481,0.543,0],[0.409,0.522,1],[0.559,0.471,2],[0.499,0.447,3],[0.56,0.436,0],[0.437,0.426,1],[0.533,0.411,2],[0.419,0.406,3],[0.475,0.388,0],[0.434,0.368,1],[0.536,0.341,2],[0.524,0.316,3],[0.488,0.293,0],[0.524,0.281,1],[0.458,0.272,2],[0.505,0.257,3],[0.457,0.252,0],[0.478,0.235,1],[0.466,0.214,2],[0.499,0.185,3],[0.491,0.163,0],[0.077,0.664,1],[0.119,0.68,2],[0.161,0.688,3],[0.204,0.688,0],[0.246,0.68,1],[0.288,0.664,2],[0.331,0.68,3],[0.373,0.688,0],[0.415,0.688,1],[0.458,0.68,2],[0.5,0.664,3],[0.542,0.68,0],[0.585,0.688,1],[0.627,0.688,2],[0.669,0.68,3],[0.712,0.664,0],[0.754,0.68,1],[0.796,0.688,2],[0.839,0.688,3],[0.881,0.68,0],[0.923,0.664,1]]};
if (EDU) { M.chimney = RAIL.chimney; M.lamp = RAIL.lamps[0]; }
const RM = () => C.reducedMotion(), isNight = () => C.isDark();
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const rnd = (a, b) => a + Math.random() * (b - a);
let on = false, night = isNight() ? 1 : 0, nightTo = night, VW = 0, VH = 0;

/* ================= WebGL-сцена ================= */
const cv = D.createElement('canvas'); cv.className = 'wt-scene'; cv.setAttribute('aria-hidden', 'true');
// браузер сам считает отрисовку слишком медленной — тогда плоский вид; иначе чёткость подбирается по скорости (tick)
const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
if (!gl) { C.scene.fail('нет WebGL 2'); return; }
const HEAD = `#version 300 es
precision highp float; precision highp int;
vec3 dec(vec3 c,float r){return c*c*r;} vec3 tm(vec3 x){x=max(x,0.);x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);return pow(clamp(x,0.,1.),vec3(.4545));}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
`;
const QV = `#version 300 es
precision highp float; uniform vec2 uRes; uniform vec4 uBox; uniform float uRot; out vec2 vU; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vU=c; vec2 q=(c-.5)*uBox.zw; float s=sin(uRot),k=cos(uRot); q=vec2(k*q.x-s*q.y,s*q.x+k*q.y)+uBox.xy; gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0.,1.); }`;
const FS_BG = HEAD + `
in vec2 vU; out vec4 o; uniform vec2 uRes; uniform float uT,uN,uHz; uniform vec4 uLand; uniform vec3 uMoon,uBg,uTree; uniform vec4 uGw,uSl; uniform vec2 uFade,uChim,uLamp; uniform vec2 uWin,uTx; uniform float uDim; uniform sampler2D tD,tN,tA,tZ,tL,tSd,tSn,tSl; uniform vec4 uSb,uSf; uniform float uPx;
// снеговик: лист 8×4, вырез того же пейзажа вдвое чётче; uSb — место, uSf — два соседних кадра, их доля и видимость; без mip — четыре отсчёта
vec2 sc(vec2 b,float f){ return (vec2(mod(f,8.),floor(f/8.))+clamp(b,vec2(.004),vec2(.996)))/vec2(8.,4.); }
vec3 sf(sampler2D t,vec2 b,vec2 dx,vec2 dy,float g){ vec3 c=vec3(0); for(int i=0;i<4;i++){ vec2 q=b+(i==0?dx*.125+dy*.375:i==1?-dx*.125-dy*.375:i==2?dx*.375-dy*.125:-dx*.375+dy*.125); c+=mix(dec(textureLod(t,sc(q,uSf.x),0.).rgb,g),dec(textureLod(t,sc(q,uSf.y),0.).rgb,g),uSf.z)*.25; } return c; }
void main(){ vec2 p=vU*uRes; float t=clamp(p.y/uHz,0.,1.); float S=uLand.z/1600.; vec3 col=vec3(0);
 // дневное небо: морозное утро
 vec3 dy=mix(vec3(.27,.50,.96),vec3(1.0,.83,.76),pow(t,1.25))*.94; { vec2 g=(p-vec2(-.02*uRes.x,uHz-24.*S))/vec2(uRes.x*.62,uHz*.62); dy+=vec3(1.,.60,.30)*.42*exp(-dot(g,g)*2.6); float c=fb(vec2(p.x/330.+uT*.006,p.y/52.)+3.); dy=mix(dy,vec3(1.12,.99,.98),smoothstep(.46,.80,c)*.55*smoothstep(0.,.3,t)); }
 // ночное небо
 vec3 nt=mix(vec3(.0055,.012,.042),vec3(.050,.088,.205),pow(t,1.7));
 if(uN>.01){ float sky=1.-smoothstep(.55,1.05,t);
  for(int k=0;k<2;k++){ float g=k==0?34.:71.; vec2 q=p/g+float(k)*31.7,i=floor(q),f=fract(q); float h=h2(i+float(k)*7.); vec2 c=vec2(h2(i+3.1),h2(i+8.7))*.8+.1; float r=length((f-c)*g); float tw=.62+.38*sin(uT*(.6+2.2*h2(i+1.3))+h*40.); float b=pow(h,k==0?7.:3.)*(k==0?.9:1.7)*tw; nt+=mix(vec3(.75,.85,1.),vec3(1.,.88,.72),h2(i+5.5))*b*(exp(-r*r*1.7)+(k==1?.10*exp(-r*.55):0.))*sky; }
  // полярное сияние
  float x=p.x/uRes.x; for(int k=0;k<2;k++){ float fk=float(k); float w=.10*fb(vec2(x*2.6+uT*.013+fk*5.,uT*.02+fk))+.035*sin(x*7.+uT*.05+fk*2.); float y0=(.50-.17*fk+w)*uHz; float d=(y0-p.y)/(uHz*.42); float st=fb(vec2(x*(17.+7.*fk)+1.6*w*30.+uT*.02,uT*.045+fk*3.)); float I=smoothstep(-.06,.05,d)*exp(-max(d,0.)*(2.6+1.4*st))*smoothstep(.30,.75,st)*(.45+.55*sin(uT*.07+fk*2.+x*4.)*.5+.27); vec3 c=mix(vec3(.06,.95,.50),vec3(.42,.22,.95),clamp(d*1.7,0.,1.)); nt+=c*I*(.20-.05*fk)*(1.-.72*uDim*smoothstep(uTx.x+90.,uTx.x-60.,p.x)*smoothstep(uTx.y-40.,uTx.y+10.,p.y)); }
  // луна
  vec2 m=(p-uMoon.xy)/uMoon.z; float r=length(m); nt+=vec3(.55,.66,.95)*(.30*exp(-r*.62)+.085*exp(-r*.17)); nt+=vec3(.7,.75,1.)*.016*exp(-pow((r-4.6)/.55,2.)); if(r<1.03){ float ma=smoothstep(.40,.66,fb(m*1.35+vec2(4.2,1.7))); float cr=fb(m*6.+9.); vec3 mc=vec3(1.,.955,.86)*(1.28-.55*ma-.22*(cr-.5))*(.80+.20*sqrt(max(0.,1.-r*r))); nt=mix(nt,mc*1.25,smoothstep(1.02,.965,r)); }
  float c=fb(vec2(p.x/300.-uT*.010,p.y/40.)+11.); nt=mix(nt,vec3(.075,.105,.20)*(1.+1.6*exp(-r*.45)),smoothstep(.50,.82,c)*.42*smoothstep(.05,.4,t)); }
 col=mix(dy,nt,uN);
 // пейзаж
 vec2 u=(p-uLand.xy)/uLand.zw; float a=0.,z=0.; if(u.y>0.){ vec2 v=vec2(clamp(u.x,.0008,.9992),clamp(u.y>1.?1.-min((u.y-1.)*.22,.05):u.y,.0008,.9985)); float ed=smoothstep(.001,.012,u.y); a=texture(tA,v).r*ed; a=smoothstep(.02,.985,a); z=texture(tZ,v).r; vec3 cd=dec(texture(tD,v).rgb,4.), cn=dec(texture(tN,v).rgb,1.), L=dec(texture(tL,v).rgb,4.);
  if(uSf.w>0.){ vec2 b=(v-uSb.xy)/uSb.zw, dx=vec2(1./uLand.z,0.)/uSb.zw*uPx, dy=vec2(0.,1./uLand.w)/uSb.zw*uPx, e=min(b,1.-b)*vec2(1.36,1.); float k=uSf.w*smoothstep(0.,.05,min(e.x,e.y)); if(k>0.){ cd=mix(cd,sf(tSd,b,dx,dy,4.),k); cn=mix(cn,sf(tSn,b,dx,dy,1.),k); L=mix(L,sf(tSl,b,dx,dy,4.),k); } }
  cd*=.92; cn*=.80; cd=max(cd-vec3(.105,.085,.075)*a*(1.-smoothstep(.45,.75,z)),0.)*1.13; float fl=.94+.06*sin(uT*7.3+sin(uT*3.1)*2.)*ns(vec2(uT*3.,1.)); col=col*(1.-a)+(mix(cd,cn,uN)+L*mix(.30,1.05*fl,uN))*ed; }
 // стелющаяся дымка
 { float b=exp(-pow((p.y-uHz+2.*S)/(30.*S),2.))*smoothstep(.36,.60,z)*(1.-smoothstep(.80,.97,z)*.7); float f=fb(vec2(p.x/(210.*S)-uT*.022,p.y/(34.*S)+uT*.006)); float f2=fb(vec2(p.x/(95.*S)-uT*.035,p.y/(24.*S)-3.)); col=mix(col,mix(vec3(1.04,.90,.87),vec3(.115,.17,.35),uN),clamp(b*(smoothstep(.28,.72,f)*.75+.35*f2),0.,.8)); }
 // дым из трубы
 { vec2 q=(p-uChim)/S; float h=-q.y; if(h>-3.&&h<190.){ float bend=.0016*h*h+4.*sin(h*.050-uT*.55)*smoothstep(0.,60.,h); float w=5.+.20*h; float d=smoothstep(1.,.0,abs(q.x-bend)/w); float n=fb(vec2((q.x-bend)*.075+3.,h*.050-uT*.50)); float k=d*mix(1.,smoothstep(.25,.62,n),smoothstep(0.,26.,h))*smoothstep(-3.,4.,h)*pow(1.-h/190.,1.4); vec3 sc=mix(vec3(1.02,.95,.95),vec3(.20,.25,.42)+vec3(.35,.17,.06)*exp(-h/16.),uN); col=mix(col,sc,clamp(k*1.25,0.,.85)); } }
 // свет окон, фонаря, ёлки и саней
 { vec2 d=(p-uWin)/S; col+=vec3(1.,.46,.15)*.055*uN*exp(-dot(d*vec2(1.,1.5),d*vec2(1.,1.5))/9000.); d=(p-uLamp)/S; col+=vec3(1.,.55,.20)*(.55*exp(-length(d)/5.5)+.09*exp(-dot(d,d)/1500.))*mix(.22,1.,uN); }
 float snow=a*smoothstep(uHz+16.*S,uHz+44.*S,p.y);
 { vec3 lc=vec3(1.,.10,.07)*uGw.x+vec3(1.,.55,.16)*uGw.y+vec3(.10,.85,.22)*uGw.z+vec3(.12,.30,1.)*uGw.w; vec2 d=(p-uTree.xy)/vec2(uTree.z*.78,uTree.z*.17); float e=exp(-dot(d,d)*1.5); col+=lc*e*snow*mix(.035,.115,uN); float sw=sin(p.x*.055)*sin(p.x*.021+2.); col+=vec3(1.,.4,.25)*e*snow*.03*sw*uN; }
 { vec2 d=(p-uSl.xy)/vec2(150.,26.)/S; col+=vec3(1.,.55,.22)*uSl.z*exp(-dot(d,d))*snow*mix(.10,.32,uN); vec2 g=(p-uSl.xy-vec2(.10*uSl.w,0.))/vec2(uSl.w*.44,9.*S); col*=1.-uSl.z*.50*exp(-dot(g,g)*1.6)*snow; }
 // искры на снегу
 { float g=19.; vec2 q=p/g,i=floor(q),f=fract(q); float h=h2(i+2.); vec2 c=vec2(h2(i+3.),h2(i+4.))*.7+.15,d=(f-c)*g; float tw=pow(max(0.,sin(uT*(.35+.9*h2(i+6.))+h*50.)),26.); float s=exp(-dot(d,d)*1.6)+.35*(exp(-abs(d.x)*1.1-abs(d.y)*5.)+exp(-abs(d.y)*1.1-abs(d.x)*5.)); col+=mix(vec3(.9,.95,1.1)*.9,vec3(.65,.82,1.2)*.75,uN)*s*tw*step(.45,h)*snow; }
 vec3 c=tm(col); c=mix(c,uBg,smoothstep(uFade.x,uFade.y,p.y)); c+=(h2(gl_FragCoord.xy+fract(uT)*61.)-.5)/255.; o=vec4(c,1.); }`;
const FS_TREE = HEAD + `
in vec2 vU; out vec4 o; uniform float uT,uN; uniform vec4 uGw; uniform float uGs; uniform sampler2D tD,tN,tA,tL;
vec3 lt(vec2 u,float i){ vec2 c=vec2(mod(i,3.),floor(i/3.)); vec2 q=clamp(u,vec2(.002),vec2(.998)); return dec(texture(tL,(c+q)/vec2(3.,2.)).rgb,3.); }
void main(){ vec2 u=vU; float k=pow(clamp((.86-u.y)/.80,0.,1.),1.4); u.x+=k*(.0030*sin(uT*.62)+.0016*sin(uT*1.37+u.y*5.))+k*.0010*sin(uT*2.1+u.x*22.+u.y*17.); u=clamp(u,0.,1.);
 float a=texture(tA,u).r; vec3 d=dec(texture(tD,u).rgb,4.)*.92,n=dec(texture(tN,u).rgb,1.)*.85; vec3 L=lt(u,0.)*uGw.x+lt(u,1.)*uGw.y*.9+lt(u,2.)*uGw.z*.85+lt(u,3.)*uGw.w*1.15; float g=dot(L,vec3(.3,.5,.2)); L=max(mix(vec3(g),L,1.45),0.); L+=lt(u,4.)*uGs*mix(.45,.72,uN);
 vec3 c=mix(d+L*.42,n+L*1.02,uN); a=max(a,.0001); o=vec4(tm(c/a)*a,a); }`;
const FS_SLE = HEAD + `
in vec2 vU; out vec4 o; uniform float uN,uF,uA; uniform sampler2D tD,tN,tA; vec3 cD,cN; float cA;
/* лист 8×4 клетки 464×380: 0…29 — фазы рыси (левая часть упряжки), 30 — сани */
void add(float c,vec2 q,float w){ vec2 u=(vec2(mod(c,8.),floor(c/8.))*vec2(464.,380.)+clamp(q,vec2(.5),vec2(463.5,379.5)))/vec2(3712.,1520.); cA+=w*texture(tA,u).r; cD+=w*dec(texture(tD,u).rgb,4.); cN+=w*dec(texture(tN,u).rgb,4.); }
void tap(vec2 v){ if(v.x<460.){ float f=mod(uF,30.),k=fract(f); f=floor(f); add(f,v,.25*(1.-k)); add(mod(f+1.,30.),v,.25*k); } else add(30.,v-vec2(456.,0.),.25); }
void main(){ vec2 v=vU*vec2(800.,380.),a=dFdx(v),b=dFdy(v); cD=vec3(0);cN=vec3(0);cA=0.; tap(v+a*.125+b*.375); tap(v-a*.125-b*.375); tap(v+a*.375-b*.125); tap(v-a*.375+b*.125);
 float A=max(cA,.0001); o=vec4(tm(mix(cD*.85,cN*1.25,uN)/A)*A,A)*uA; }`;
const FS_TR = HEAD + `
in vec2 vU; out vec4 o; uniform float uN,uF; uniform vec2 uQ; uniform sampler2D tD,tN,tA; vec3 cD,cN; float cA;
/* лист 1740×807: ряд 285 — паровоз с тендером, вагон, платформа; ниже 16 полос 522×87 — фазы колёс и дышел */
void add(vec2 q,float w){ vec2 u=q/vec2(1740.,807.); cA+=w*texture(tA,u).r; cD+=w*dec(texture(tD,u).rgb,4.); cN+=w*dec(texture(tN,u).rgb,4.); }
void ad2(float i,vec2 v,float w){ add(vec2(mod(i,3.)*522.,285.+floor(i/3.)*87.)+clamp(v-vec2(0.,198.),vec2(.5),vec2(521.5,86.5)),w); }
void tap(vec2 v){ if(uF>=0.&&v.x<522.&&v.y>=198.){ float k=fract(uF),f=floor(uF); ad2(f,v,.25*(1.-k)); ad2(mod(f+1.,16.),v,.25*k); } else add(vec2(uQ.x,0.)+clamp(v,vec2(.5),vec2(uQ.y-.5,284.5)),.25); }
void main(){ vec2 v=vU*vec2(uQ.y,285.),a=dFdx(v),b=dFdy(v); cD=vec3(0);cN=vec3(0);cA=0.; tap(v+a*.125+b*.375); tap(v-a*.125-b*.375); tap(v+a*.375-b*.125); tap(v-a*.375+b*.125); float A=max(cA,.0001); o=vec4(tm(mix(cD,cN,uN)/A)*A,A); }`;
const VS_B = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 uRes; uniform float uK; out vec2 vU; out vec3 vC; out float vB; void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vU=c; vec2 q=uK>0.?(c-.5)*a.w*uK:vec2((c.x-.5)*a.w*.66,(c.y-.06)*a.w); float s=sin(a.z),k=cos(a.z); if(uK>0.)q+=vec2(-s,k)*a.w*.55; else q=vec2(k*q.x-s*q.y,s*q.x+k*q.y); q+=a.xy; vC=b.rgb; vB=b.a; gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0.,1.); }`;
const FS_B = HEAD + `
in vec2 vU; in vec3 vC; in float vB; out vec4 o; uniform float uN,uK; void main(){ if(uK>0.){ float d=length(vU-.5)*2.; float g=(exp(-d*d*9.)*.42+exp(-d*4.2)*.40)*(1.-smoothstep(.75,1.,d)); o=vec4(vC*g*vB*mix(.20,1.,uN),0.); return; }
 float x=(vU.x-.5)*2.,y=vU.y; float e=fwidth(x)*1.2; vec3 c=vec3(0); float a=0.;
 if(y<.30){ float w=.40-.05*step(y,.06); a=smoothstep(w+e,w-e,abs(x))*smoothstep(0.,.03,y); float n=x/w; float l=.25+.75*sqrt(max(0.,1.-n*n)); c=vec3(.045,.12,.075)*l+vec3(.5,.7,.6)*pow(max(0.,1.-abs(n+.45)*3.),3.)*.16; c*=.8+.35*step(.5,fract(y*22.)); c+=vC*vB*.10*smoothstep(.12,.30,y); c=pow(c,vec3(.6)); }
 if(y>=.24){ float s=clamp((y-.24)/.74,0.,1.); float w=.93*pow(s+.015,.30)*pow(max(0.,1.-s),.52)*1.42; float ag=smoothstep(w+e,w-e,abs(x))*step(s,.999); float n=clamp(x/max(w,.001),-1.,1.),nz=sqrt(1.-n*n); float ed=pow(1.-nz,2.); vec3 base=vC*(.20+.35*nz)+vec3(.05); vec3 em=vC*(1.05+1.0*nz*nz)*vB; float fi=exp(-(x*x)/.055-pow((s-.40)/.20,2.)); em+=mix(vC,vec3(1.,.96,.88),.72)*fi*1.9*vB; vec3 g=base*mix(1.9,.35,uN)+em*mix(.42,.92,uN); g*=1.-.45*ed; g+=vec3(1.)*(.55*exp(-pow((x+.40*w)/.09,2.)-pow((s-.28)/.13,2.))+.13*exp(-pow((x-.52*w)/.06,2.)-pow((s-.42)/.20,2.))); g=tm(g*.95); c=mix(c,g,ag); a=max(a,ag); }
 o=vec4(c*a,a); }`;
const VS_W = `#version 300 es
precision highp float; layout(location=0) in vec3 a; uniform vec2 uRes; out float v; void main(){ v=a.z; gl_Position=vec4(a.x/uRes.x*2.-1.,1.-a.y/uRes.y*2.,0.,1.); }`;
const FS_W = HEAD + `in float v; out vec4 o; uniform float uN; void main(){ float e=1.-smoothstep(.70,1.,abs(v)); vec3 c=mix(vec3(.07,.19,.13),vec3(.025,.07,.06),uN)+vec3(.35,.5,.42)*pow(max(0.,1.-abs(v+.35)*2.2),2.)*mix(.5,.22,uN); o=vec4(c*e,e); }`;
const VS_P = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 uRes; uniform float uD; out vec4 vC; flat out float vT; out float vS; void main(){ float t=floor(a.w); vT=t; vS=fract(a.w); vC=b; gl_PointSize=min(a.z*uD,250.); gl_Position=vec4(a.x/uRes.x*2.-1.,1.-a.y/uRes.y*2.,0.,1.); }`;
const FS_P = HEAD + `in vec4 vC; flat in float vT; in float vS; out vec4 o; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.)discard; if(vT<.5){ float n=fb(q*1.7+vS*37.); float k=vC.a*smoothstep(1.,.05,r+.55*(n-.5)); o=vec4(vC.rgb*k,k); } else { float fall=1.-smoothstep(.6,1.,r); float g=exp(-r*r*26.)*1.5+exp(-r*5.5)*.42; if(vT>1.5&&vT<2.5||vT>3.5) g+=.55*(exp(-abs(q.x)*3.6-abs(q.y)*34.)+exp(-abs(q.y)*3.6-abs(q.x)*34.)); vec3 c=mix(vC.rgb,vec3(1.),clamp(exp(-r*r*60.)*.75,0.,1.)); o=vec4(c*g*vC.a*fall,0.); } }`;
function prog(vs, fs) { const p = gl.createProgram(); [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; }
let P = null, T = {}, dummy = null, ready = false, gen = 0, vaoE, vaoB, bufB, vaoW, bufW, vaoP, bufP;
function initGL() {
  P = { bg: prog(QV, FS_BG), tree: prog(QV, FS_TREE), sl: prog(QV, FS_SLE), tr: EDU ? prog(QV, FS_TR) : null, b: prog(VS_B, FS_B), w: prog(VS_W, FS_W), p: prog(VS_P, FS_P) };
  const mk = (stride, at, div) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); at.forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride, o); if (div) gl.vertexAttribDivisor(l, 1); }); return [v, b]; };
  vaoE = gl.createVertexArray(); [vaoB, bufB] = mk(32, [[0, 4, 0], [1, 4, 16]], true); [vaoW, bufW] = mk(12, [[0, 3, 0]]); [vaoP, bufP] = mk(32, [[0, 4, 0], [1, 4, 16]]);
  T = {}; dummy = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, dummy); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
}
/* слои грузятся по надобности: сначала пейзаж и ёлка действующей темы, сани — следом, слои второй темы — при её включении */
const FILES = { base: ['land-a', 'land-z', 'land-l', 'tree-a', 'tree-l'], day: ['land-day', 'tree-day'], night: ['land-night', 'tree-night'] }, LOAD = {};
if (EDU) for (const k in FILES) FILES[k] = FILES[k].filter(n => !/^tree/.test(n));
function load(k) {
  const g = gen; return LOAD[k] || (LOAD[k] = (async () => {
    const im = new Image(); im.src = DIR + (EDU ? k.replace('land-', 'rail-').replace('sleigh-', 'train-') : k.replace('tree-', 'tree-' + COURSE + '-')) + '.webp' + VER; await im.decode(); if (g !== gen) return;
    const gray = /-(a|z)$/.test(k), t = gl.createTexture(), mip = !/^sleigh|tree-l|^snowman/.test(k), par = (a, b) => gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (gray) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D); par(gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); par(gl.TEXTURE_MAG_FILTER, gl.LINEAR); par(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); par(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); T[k] = t;
  })().catch(e => { delete LOAD[k]; throw e; }));
}
const all = a => Promise.all(a.map(load)), tn = n => n ? 'night' : 'day';
const loadSleigh = () => all(['sleigh-a', 'sleigh-' + tn(nightTo)]).then(() => { if (RM()) redraw(); }).catch(() => { /* без саней: проезд откладывается */ });
const sleighReady = () => T['sleigh-a'] && T['sleigh-' + tn(nightTo)] && (night === nightTo || T['sleigh-' + tn(night > 0.5)]);

/* Пасхалка «Снеговик у калитки» (23.12.2026): страница открыта две минуты — он поворачивается к зрителю и машет рукой, ночью вспыхивают красные глаза;
   дальше — раз в час, пока страница открыта. Кадры (0…13 поворот, 14…18 рука вверх, 19…31 взмах, 25 — его середина) скачиваются за 15 с до показа.
   Не начинается при уменьшении движения, на слабых устройствах, во время проезда саней и других событий, если снеговика не видно на экране. */
const SNOW = { box: [0.609375,0.600962,0.053125,0.120192], eyes: [[[0.64014,0.64588],[0.64167,0.64585]],[[0.64003,0.64588],[0.64166,0.64585]],[[0.63972,0.64589],[0.64161,0.64585]],[[0.63923,0.64589],[0.64147,0.64586]],[[0.6386,0.64589],[0.64121,0.64587]],[[0.63788,0.64589],[0.64082,0.64587]],[[0.63715,0.64589],[0.64034,0.64588]],[[0.6365,0.64589],[0.63984,0.64588]],[[0.63599,0.64588],[0.63939,0.64589]],[[0.63568,0.64588],[0.6391,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63679,0.6457],[0.6402,0.64628]],[[0.63659,0.64571],[0.64001,0.6462]],[[0.6364,0.64574],[0.63981,0.64612]],[[0.6362,0.64577],[0.63961,0.64606]],[[0.636,0.6458],[0.63942,0.646]],[[0.6358,0.64584],[0.63922,0.64594]],[[0.63561,0.64588],[0.63902,0.64589]],[[0.63541,0.64593],[0.63882,0.64584]],[[0.63521,0.64599],[0.63863,0.6458]],[[0.63502,0.64605],[0.63843,0.64577]],[[0.63482,0.64611],[0.63823,0.64574]],[[0.63462,0.64619],[0.63803,0.64572]],[[0.63443,0.64626],[0.63784,0.6457]]], first: 120, gap: 3600, turn: 1.35, hold: 0.35, lift: 0.45, wave: 3.8, period: 0.95, keys: ['snowman-day', 'snowman-night', 'snowman-l'] };
const SNOW_ON = !EDU && C.features.snowman; let hi = null, hiAt = 0, hiLoad = 0;
const hiReady = () => SNOW.keys.every(k => T[k]);
function hiFree() { SNOW.keys.forEach(k => { if (T[k]) gl.deleteTexture(T[k]); delete T[k]; delete LOAD[k]; }); hiLoad = 0; }
function hiStart() { const y = G.land[1] + (SNOW.box[1] + SNOW.box[3] * 0.5) * G.land[3] - scrollY, x = G.land[0] + (SNOW.box[0] + SNOW.box[2] / 2) * G.land[2]; if (!hiReady() || ride || C.events.current || y < 70 || y > VH - 30 || x < 20 || x > VW - 20) return false; hi = { t0: now }; return true; }
function hiWatch() {   // на каждом кадре: срок — по часам, кадры — заранее
  if (RM() || still) hiEnd(); if (!SNOW_ON || hi || RM() || still) return; const t = Date.now(); if (!hiAt) hiAt = t + SNOW.first * 1000;
  if (t > hiAt - 15000 && !hiLoad) { hiLoad = 1; const g = gen; all(SNOW.keys).catch(() => { if (g === gen) { hiFree(); hiAt = Date.now() + SNOW.gap * 1000; } }); }
  if (t > hiAt && hiReady()) { if (!hiStart()) hiAt = t + 1000; }
}
function hiEnd() { if (hi) { hi = null; hiAt = Date.now() + SNOW.gap * 1000; hiFree(); } }
function hiPose() {   // [кадр, соседний кадр, доля, видимость, сила глаз, вспышка]
  const S = SNOW, t = now - hi.t0, a = 0.30, b = a + S.turn, c = b + S.hold, d = c + S.lift, e = d + S.wave, f = e + S.lift, g = f + S.hold, h = g + S.turn, z = h + 0.35; if (t >= z) return null;
  const turn = u => { const v = cl(u, 0, 1) * 13, i = Math.min(12, v | 0); return [i, i + 1, v - i]; }, lift = u => { const K = [13, 14, 15, 16, 17, 18, 25], v = cl(u, 0, 1) * 6, i = Math.min(5, v | 0); return [K[i], K[i + 1], v - i]; };
  const wave = u => { const v = 25 + 6 * Math.sin(u / S.period * 2 * Math.PI) * ss(0, 0.25, u) * ss(S.wave, S.wave - 0.25, u), i = cl(Math.floor(v), 19, 30); return [i, i + 1, v - i]; };
  const q = t < b ? turn((t - a) / S.turn) : t < c ? lift(0) : t < d ? lift((t - c) / S.lift) : t < e ? wave(t - d) : t < f ? lift(1 - (t - e) / S.lift) : t < g ? lift(0) : turn(1 - (t - g) / S.turn);
  const fl = (x, w) => t < x ? ss(x - 0.10, x, t) : Math.exp(-(t - x) / w), p = Math.max(fl(b + 0.05, 0.28), 0.9 * fl(b + 0.50, 0.30), 0.8 * fl(e + 0.10, 0.30));
  q[2] = t > b && t < g ? Math.round(q[2]) : ss(0.25, 0.75, q[2]);   // рука — без смешения кадров: тонкая ветка иначе двоится и просвечивает
  return [...q, ss(0, 0.30, t) * ss(z, h + 0.05, t), ss(b - 0.25, b + 0.05, t) * ss(g + 0.15, g - 0.15, t), p];
}
/* раскладка сцены по реальной странице */
const G = { h: 0, S: 1 }; let q = 1;
function layout() {
  VW = H.clientWidth; VH = innerHeight; const sec = !$('body.cat .catalog'), cat = $('body.cat .catalog') || $('body.cat .goal') || $('body.cat .cards'), head = $('body.cat .cat-head'); if (!cat || !head || !on || !VW) return false;
  const y = el => el.getBoundingClientRect().top + scrollY, top = y(cat), ph = VW < 700, r = cat.getBoundingClientRect(), hb = head.getBoundingClientRect().bottom + scrollY;
  G.top = top; G.sec = sec; G.ph = ph; G.h = Math.round(top + 190); G.S = ph ? (EDU ? 0.62 : 0.70) : Math.max(0.80, Math.min(1, VW / 1500), VW / 1600);
  const S = G.S, lw = 1600 * S, lh = 520 * S, hx = (EDU ? 1131 : 950) * S, tx = EDU ? (ph ? 0.74 : VW < 1100 ? 0.82 : 0.70) * VW : ph ? 0.30 * VW : 0.55 * VW; G.land = [-cl(hx - tx, 0, Math.max(0, lw - VW)), top - 462 * S, lw, lh]; if (lw < VW) G.land[0] = 0;
  G.hz = G.land[1] + 330 * S; const inL = (u) => [G.land[0] + u[0] * lw, G.land[1] + u[1] * lh]; G.chim = inL(M.chimney); G.lamp = inL(M.lamp); G.win = EDU ? inL(RAIL.win) : [hx + G.land[0] + 20 * S, G.land[1] + 320 * S];
  let vis = Math.min(ph ? 262 : 430, top - (ph ? 150 : hb) + (ph ? 0 : -8));
  if (sec) {   // страница раздела: длинный заголовок — ёлка ниже ровно настолько, чтобы не заходить на буквы
    const R = [], g = D.createRange(), right = $('body.cat .cat-main').getBoundingClientRect().right; D.querySelectorAll('body.cat .cat-main>h1,body.cat .cat-main>.kick').forEach(e => { g.selectNodeContents(e); for (const c of g.getClientRects()) R.push([c.right, c.bottom + scrollY]); });
    while (vis > 96 && R.some(c => { const w = vis / 0.865 * 0.8, y = top - vis, k = cl((c[1] - y) / vis, 0, 1); return c[1] > y + 4 && c[0] > right - w * (ph ? 0.335 : 0.40) - w * 0.5 * (0.15 + 0.8 * k) - 8; })) vis -= 6;
  }
  G.tH = vis / 0.865; G.tW = G.tH * 0.8; { const rr = sec ? $('body.cat .cat-main').getBoundingClientRect().right : r.right; G.tcx = rr - G.tW * (ph ? 0.335 : 0.40); } G.tcy = top - 13 - 0.902 * G.tH + G.tH / 2;
  G.moon = ph ? [VW * 0.865, 80, 17] : [VW * (VW < 1100 ? 0.50 : 0.475), Math.max(hb + 62, 168), cl(VW * 0.024, 26, 38)]; G.gy = top - 36 * S; { const af = $('.cat-main>.affil'), g = D.createRange(); if (af) { g.selectNodeContents(af); let x = 0, t = 1e9; for (const c of g.getClientRects()) { if (c.width < VW * 0.8 && c.height < 40) x = Math.max(x, c.right); t = Math.min(t, c.top + scrollY); } G.tx = [x || VW * 0.3, t]; } else G.tx = [VW * 0.3, hb]; }
  if (EDU) {   // луна — справа от заголовка, на телефоне между названием и кнопкой; туман под текстом — по подзаголовку; G.pm — пикселей на метр у пути, G.ry — головка рельса
    const g = D.createRange(), h1 = $('body.cat .cat-main>h1'); let x = 0; D.querySelectorAll('body.cat .cat-main>h1,body.cat .cat-main>p').forEach(e => { g.selectNodeContents(e); for (const c of g.getClientRects()) x = Math.max(x, c.right); });
    g.selectNodeContents(h1); const b = g.getBoundingClientRect(); G.moon = ph ? [VW * 0.44, 68, 13] : VW < 1100 ? [b.right + 64, b.top + scrollY + 12, G.moon[2] * 0.62] : [b.right + 92, (b.top + b.bottom) / 2 + scrollY - 2, G.moon[2] * 0.86]; G.tx = [x, hb]; G.pm = RAIL.pm * lw; G.ry = G.land[1] + RAIL.ry * lh; G.pt = inL;
  }
  const dpr = Math.min(devicePixelRatio || 1, 2) * q; G.d = Math.min(dpr, Math.sqrt(4.2e6 / (VW * G.h))); cv.style.height = G.h + 'px'; const w = Math.round(VW * G.d), h = Math.round(G.h * G.d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  { const h1 = $('body.cat .cat-main>h1'); G.tt = null; if (h1 && !ph) { const g = D.createRange(); g.selectNodeContents(h1); const b = g.getBoundingClientRect(); G.tt = [b.right, b.top + scrollY]; } }
  buildGarland(); buildCaps(); return true;
}
/* гирлянда */
const BC = [[1, 0.06, 0.05], [1, 0.52, 0.10], [0.06, 0.90, 0.22], [0.08, 0.28, 1], [0.92, 0.10, 0.72]]; let GAR = [];
function buildGarland() { GAR = []; const n = Math.max(2, Math.round(VW / (G.ph ? 190 : 285))), w = VW / n; let k = 0; for (let i = 0; i < n; i++) { const sag = (G.ph ? 21 : 30) * (0.85 + 0.3 * ((i * 0.618) % 1)), m = Math.round(w / (G.ph ? 27 : 33)), bl = []; for (let j = 0; j < m; j++) bl.push({ t: (j + 0.5) / m, c: k++ % 5, ph: (k * 1.37) % 6.28, tilt: ((k * 0.754) % 1 - 0.5) * 0.5 }); GAR.push({ x0: i * w, w, sag, ph: i * 1.7, bl }); } }
const wind = t => 0.55 * Math.sin(t * 0.31) + 0.30 * Math.sin(t * 0.83 + 1.3) + 0.15 * Math.sin(t * 1.9 + 0.4);
function drawGarland(t) {
  const W = [], B = [], sz = G.ph ? 23 : 28;
  for (const s of GAR) { const sw = wind(t * 1.0 + s.ph) * 5.5, pt = u => { const k = 4 * u * (1 - u); return [s.x0 + s.w * u + sw * k, -3 + s.sag * k + 0.10 * Math.abs(sw) * k]; }; let a = pt(0); const hw = 1.5; for (let i = 1; i <= 26; i++) { const b = pt(i / 26), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * hw, ny = dx / l * hw; W.push(a[0] - nx, a[1] - ny, -1, a[0] + nx, a[1] + ny, 1, b[0] - nx, b[1] - ny, -1, b[0] - nx, b[1] - ny, -1, a[0] + nx, a[1] + ny, 1, b[0] + nx, b[1] + ny, 1); a = b; }
    for (const b of s.bl) { const p = pt(b.t), an = b.tilt * 0.5 - 0.10 * wind(t * 1.0 + s.ph + 0.35) * (1 + 0.4 * Math.sin(b.ph)) + 0.05 * Math.sin(t * 1.7 + b.ph), br = RM() ? 0.95 : 0.50 + 0.50 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.85 - b.c * 1.2566), 1.0); B.push(p[0], p[1] - 1, an, sz, BC[b.c][0], BC[b.c][1], BC[b.c][2], br); } }
  gl.useProgram(P.w.p); gl.uniform2f(P.w.u.uRes, VW, G.h); gl.uniform1f(P.w.u.uN, night); gl.bindVertexArray(vaoW); gl.bindBuffer(gl.ARRAY_BUFFER, bufW); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(W), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, W.length / 3);
  gl.useProgram(P.b.p); gl.uniform2f(P.b.u.uRes, VW, G.h); gl.uniform1f(P.b.u.uN, night); gl.bindVertexArray(vaoB); gl.bindBuffer(gl.ARRAY_BUFFER, bufB); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(B), gl.DYNAMIC_DRAW); [4.6, 0].forEach(k => { gl.uniform1f(P.b.u.uK, k); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, B.length / 8); });
}
/* проезд Деда Мороза */
let ride = null; const parts = [];
function ridePos(u) { const gy = G.gy, m = G.moon, w = VW, ph = G.ph, W = G.slW, K = [[w + W * 1.2, gy, 1], [w + W * 0.62, gy, 1], [w * 0.80, gy - 1, 1], [w * (ph ? 0.60 : 0.655), gy - 5, 1], [mix(w * 0.55, m[0], 0.35), mix(gy, m[1], 0.42), 0.86], [m[0] - 6, m[1] + 8, 0.66], [ph ? w * 0.28 : w * 0.31, m[1] - (ph ? 62 : 58), 0.50], [ph ? -w * 0.18 : w * 0.10, m[1] - (ph ? 135 : 128), 0.40], [-w * 0.12, m[1] - 215, 0.33], [-w * 0.3, m[1] - 280, 0.3]]; if (ph) K.splice(4, 6, [w * 0.36, gy - 46, 0.86], [w * 0.05, gy - 78, 0.74], [-w * 0.40, gy - 112, 0.62], [-w * 0.8, gy - 140, 0.55]); else if (G.tt && G.tt[0] + W * 0.2 > w * 0.5) { const x = Math.min(w * 0.86, G.tt[0] + W * 0.52); K.splice(2, 4, [Math.max(w * 0.93, x + W * 0.35), gy - 1, 1], [x + W * 0.16, gy - 34, 0.97], [x - W * 0.02, mix(gy, G.tt[1], 0.62), 0.84], [mix(x, m[0], 0.42), G.tt[1] - 22, 0.72], [m[0] - 6, m[1] + 8, 0.62]); }   // длинный заголовок: подъём правее него
  const n = K.length - 3, f = cl(u, 0, 0.9999) * n, i = f | 0, t = f - i, c = k => { const a = K[i][k], b = K[i + 1][k], d = K[i + 2][k], e = K[i + 3][k]; return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }; return [c(0), c(1), c(2)]; }
/* Ход саней: скорость ровная (вдали — меньше, по перспективе), темп рыси взят из скорости у земли: одно и то же копыто не скользит по снегу. STRIDE — путь за цикл рыси, 6.32 — ширина кадра (единицы модели сцена_3D_исходники/gait.js). */
const STRIDE = 2.0, FR = 30; let way = null;
function rideWay() {
  const key = [VW, G.gy, G.slW, G.moon, G.tt].join(); if (way && way.key === key) return way;
  const n = 560, T = [0]; let a = ridePos(0); for (let i = 1; i <= n; i++) { const b = ridePos(i / n), k = (a[2] + b[2]) / 2; T.push(T[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.pow(k, 0.8)); a = b; }
  const dur = G.ph ? 9 : 16, L = T[n], m = 240, raw = [], tilt = []; way = { key, dur, hz: L / dur / (STRIDE * G.slW / 6.32), at(q) { q = cl(q, 0, 1) * L; let i = 0, j = n; while (j - i > 1) { const m = (i + j) >> 1; T[m] > q ? j = m : i = m; } return (i + (q - T[i]) / (T[j] - T[i] || 1)) / n; }, an(q) { const f = cl(q, 0, 1) * m, i = Math.min(m - 1, f | 0); return mix(tilt[i], tilt[i + 1], f - i); } };
  for (let i = 0; i <= m; i++) { const a = ridePos(way.at(Math.max(0, i / m - 0.004))), b = ridePos(way.at(Math.min(1, i / m + 0.004))); raw.push(cl(Math.atan2(a[1] - b[1], a[0] - b[0]), -0.4, 0.5) * 0.85); }
  const w = 0.42 / dur * m; for (let i = 0; i <= m; i++) { let v = 0, k = 0; for (let j = 0; j <= m; j++) { const e = Math.exp(-0.5 * Math.pow((j - i + w * 0.9) / w, 2)); v += raw[j] * e; k += e; } tilt.push(v / k); }   // наклон плавный и чуть позже пути: сначала отрыв, потом нос вверх
  return way;
}
function spawn(x, y, vx, vy, s, life, type, c, al, g) { if (parts.length < 900) parts.push({ x, y, vx, vy, s, life, age: 0, type, c, al, g, sd: Math.random() * 0.98 }); }
/* поезд: паровоз с тендером, вагоны, платформа с ёлкой; едет ровно, колёса повёрнуты по пройденному пути, пар — четыре выхлопа за оборот */
const CARS = () => G.ph ? [['car', 11.1], ['car', 19.3], ['tree', 26.9]] : [['car', 11.1], ['car', 19.3], ['car', 27.5], ['tree', 35.1]], PART = { loco: [0, 810, -6.1], car: [810, 504, -4.2], tree: [1314, 426, -3.55] };
function stepTrain(t, dt) {
  const pm = G.pm, list = CARS(), len = list[list.length - 1][1] + 4; G.train = null; let x = null, ph = 0;
  if (RM()) { if (T['sleigh-a']) x = G.pt(RAIL.clock)[0] - (G.ph ? 0 : 7) * pm; }
  else if (ride) { const dur = G.ph ? 13 : 18, path = VW + (7 + len) * pm, k = (t - ride.t0) / dur; if (k >= 1) ride = null; else { const s = path * k; x = VW + 7 * pm - s; ph = s / pm / (2 * Math.PI * 0.66);
    if (window.EDUTrainSound) EDUTrainSound.tick(t - ride.t0, dur, path / dur / pm / (2 * Math.PI * 0.66) * 4, x / VW, (x + len * 0.5 * pm) / VW);
    const v = path / dur, chuff = Math.pow(0.5 + 0.5 * Math.cos(ph * 8 * Math.PI), 2), n = dt * 60, cx = x - 4.35 * pm, cy = G.ry - 3.66 * pm, sc = mix(1, 0.70, night), col = [mix(0.90, 0.62, night), mix(0.92, 0.70, night), mix(0.97, 0.92, night)];
    ride.acc = (ride.acc || 0) + n * (0.7 + 1.9 * chuff); while (ride.acc > 1) { ride.acc--; spawn(cx + rnd(-2, 2), cy + rnd(-2, 2), -v * rnd(0.10, 0.34) + rnd(-5, 5), -rnd(14, 44) * G.S, rnd(20, 38) * G.S, rnd(1.4, 3.6), 0, col, rnd(0.55, 0.9) * sc, -2); }
    if (Math.random() < 0.30 * n) spawn(x - 4.2 * pm + rnd(-4, 4), G.ry - 0.35 * pm, -v * 0.2 + rnd(-14, 14), rnd(-10, 2), rnd(8, 18) * G.S, rnd(0.5, 1.3), 0, col, rnd(0.12, 0.26) * sc, 0);
    if (Math.random() < 0.55 * n) spawn(x + rnd(-2, len) * pm, G.ry + rnd(-1, 3), -v * rnd(0.05, 0.3), rnd(-16, -3), rnd(6, 15) * G.S, rnd(0.5, 1.2), 0, col, rnd(0.10, 0.24), 16);
  } }
  if (x != null) G.train = { x, ph };
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age += dt; if (p.age > p.life) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.vx *= 1 - 1.1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  return null;
}
function drawTrain(g) {
  const R = G.train, pm = G.pm, a = []; if (R && T['sleigh-a']) { const p = P.tr; gl.useProgram(p.p); tex(p, { tD: 'sleigh-day', tN: 'sleigh-night', tA: 'sleigh-a' }); gl.uniform1f(p.u.uN, night); const h = 4.75 * pm, y1 = G.ry + 0.15 * pm;
    [...CARS().reverse(), ['loco', 0]].forEach(([k, o]) => { const [ax, aw, x0] = PART[k], w = aw / 60 * pm, l = R.x + (o + x0) * pm; if (l > VW || l + w < 0) return; gl.uniform2f(p.u.uQ, ax, aw); gl.uniform1f(p.u.uF, k === 'loco' ? (R.ph * 16) % 16 : -1); quad(p, l + w / 2, y1 - h / 2, w, h);
      RAIL[k].forEach((b, i) => a.push(l + b[0] * w, y1 - h + b[1] * h, pm * 0.62, 1.3, ...BC[b[2]], g[b[2]] * (0.8 + 0.3 * Math.sin(now * 0.9 + i * 2.1)) * mix(0.26, 0.72, night)));
      if (k === 'loco') a.push(l + 0.96 * pm, G.ry - 2.92 * pm, pm * 5.2, 1.2, 1, 0.74, 0.40, mix(0.30, 0.85, night), l + 8.05 * pm, G.ry - 2.6 * pm, pm * 5, 1.1, 1, 0.5, 0.18, 0.40 * night);
      if (k === 'car') a.push(l + 0.3 * w, G.ry - 2.4 * pm, pm * 6, 1.1, 1, 0.52, 0.20, 0.30 * night, l + 0.7 * w, G.ry - 2.4 * pm, pm * 6, 1.1, 1, 0.52, 0.20, 0.30 * night);
      if (k === 'tree') a.push(l + 3.45 * pm, G.ry - 4.28 * pm, pm * 2.6, 2.2, 1, 0.75, 0.34, mix(0.35, 0.8, night)); }); points(a); }
}
function drawStation(g) {   // огоньки виадука, перрона и ёлочки, фонари, часы, звезда
  const a = [], pm = G.pm; RAIL.bulbs.forEach((b, i) => { const p = G.pt(b); if (p[0] < -20 || p[0] > VW + 20) return; a.push(p[0], p[1], pm * 0.62, 1.3, ...BC[b[2]], g[b[2]] * (0.8 + 0.3 * Math.sin(now * 0.7 + i * 2.4)) * mix(0.24, 0.72, night)); });
  RAIL.lamps.forEach(b => { const p = G.pt(b); a.push(p[0], p[1], pm * 4.6, 1.2, 1, 0.60, 0.26, mix(0.16, 0.62, night)); }); const s = G.pt(RAIL.star), c = G.pt(RAIL.clock); a.push(s[0], s[1], pm * 2.6, 2.4, 1, 0.74, 0.32, mix(0.30, 0.75, night), c[0], c[1], pm * 4.2, 1.6, 1, 0.70, 0.36, 0.13 * night); points(a);
}
function stepRide(t, dt) {
  if (EDU) return stepTrain(t, dt);
  G.slW = (G.ph ? 268 : 420) * (G.ph ? 1 : G.S); let sl = null;
  if (RM()) { sl = !T['sleigh-a'] ? null : { x: G.ph ? VW * 0.36 : VW * 0.36, y: G.gy, k: 1, an: 0, fr: 7, gr: 1 }; }
  else if (ride) { const R = rideWay(), dur = R.dur, q0 = (t - ride.t0) / dur, u = R.at(q0); if (q0 >= 1) { ride = null; } else {
    const p = ridePos(u), p2 = ridePos(Math.min(1, u + 0.004)), dx = p2[0] - p[0], dy = p2[1] - p[1], du = (R.at(q0 + 0.004) - R.at(q0 - 0.004)) / (Math.min(1, q0 + 0.004) - Math.max(0, q0 - 0.004)), fl = ss(0.42, 0.56, u), an = R.an(q0), W = G.slW * p[2], hh = W * 350 / 800; ride.ph = (ride.ph || 0) + dt * R.hz * (1 - 0.18 * fl); sl = { x: p[0], y: p[1], k: p[2], an, fr: ride.ph * FR % FR, gr: 1 - ss(0.36, 0.46, u), W };
    const n = dt * 60, vx = dx / 0.004 * du / dur, vy = dy / 0.004 * du / dur, at = (a, b) => { const X = (a - 0.5) * W, Y = (b - 0.9) * hh; return [p[0] + X * Math.cos(an) - Y * Math.sin(an), p[1] + X * Math.sin(an) + Y * Math.cos(an)]; };
    const sc = mix(1, 0.62, night), col = [mix(0.97, 0.66, night), mix(0.97, 0.76, night), mix(1.0, 0.98, night)];
    if (sl.gr > 0.3) for (let i = 0; i < 1.7 * n; i++) { const h = Math.random() < 0.55, a = h ? at(rnd(0.12, 0.5), 0.92) : at(rnd(0.55, 0.96), 0.9); spawn(a[0], a[1] + rnd(-1, 3), vx * rnd(0.12, 0.5) + rnd(-12, 26), rnd(-46, -8) * p[2], rnd(8, h ? 24 : 34) * G.S, rnd(0.6, 1.7), 0, col, rnd(0.12, 0.42), 34); }
    else for (let i = 0; i < 0.35 * n; i++) { const a = at(rnd(0.2, 0.9), 0.9); spawn(a[0], a[1], vx * 0.1, rnd(4, 20), rnd(6, 16) * p[2], rnd(0.8, 1.8), 0, col, 0.16, 14); }
    if (fl > 0.05) for (let i = 0; i < 2.6 * n * fl; i++) { const a = at(rnd(0.30, 1.02), rnd(0.62, 1.0)), go = Math.random(); spawn(a[0], a[1], vx * rnd(0, 0.16) + rnd(-9, 9), rnd(-6, 16), rnd(7, 24) * mix(0.75, 1, p[2]), rnd(1.0, 3.4), go < 0.35 ? 2 : 1, go < 0.75 ? [1, 0.72, 0.28] : [0.75, 0.88, 1], rnd(0.4, 1) * mix(0.8, 1, night), 9); }
  } }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age += dt; if (p.age > p.life) { parts.splice(i, 1); continue; } p.vy += p.g * dt; p.vx *= 1 - 1.1 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  return sl;
}
function quad(pr, x, y, w, h, r) { gl.uniform2f(pr.u.uRes, VW, G.h); gl.uniform4f(pr.u.uBox, x, y, w, h); gl.uniform1f(pr.u.uRot, r || 0); gl.bindVertexArray(vaoE); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
function tex(pr, m) { let i = 0; for (const k in m) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, T[m[k]] || dummy); gl.uniform1i(pr.u[k], i++); } }
function points(a) { if (!a.length) return; gl.useProgram(P.p.p); gl.uniform2f(P.p.u.uRes, VW, G.h); gl.uniform1f(P.p.u.uD, G.d); gl.bindVertexArray(vaoP); gl.bindBuffer(gl.ARRAY_BUFFER, bufP); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, a.length / 8); }
const BGD = EDU ? [1, 1, 1] : [242 / 255, 245 / 255, 245 / 255], BGN = EDU ? [25 / 255, 23 / 255, 25 / 255] : [20 / 255, 33 / 255, 40 / 255];
function drawHero(t, dt) {
  const sl = stepRide(t, dt), g = [0, 1, 2, 3].map(i => RM() ? 0.85 : 0.72 + 0.34 * Math.sin(t * 0.85 - i * 1.5708)), gs = RM() ? 1 : 0.92 + 0.10 * Math.sin(t * 0.9);
  gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); let p = P.bg; gl.useProgram(p.p); tex(p, { tD: 'land-day', tN: 'land-night', tA: 'land-a', tZ: 'land-z', tL: 'land-l', tSd: 'snowman-day', tSn: 'snowman-night', tSl: 'snowman-l' }); const u = p.u;
  let hp = hi && hiPose(); if (hi && !hp) hiEnd(); gl.uniform4f(u.uSb, ...SNOW.box); gl.uniform4f(u.uSf, ...(hp ? hp.slice(0, 4) : [0, 0, 0, 0])); gl.uniform1f(u.uPx, 1 / G.d);
  gl.uniform1f(u.uT, t); gl.uniform1f(u.uN, night); gl.uniform1f(u.uHz, G.hz); gl.uniform4f(u.uLand, ...G.land); gl.uniform3f(u.uMoon, ...G.moon); gl.uniform3f(u.uBg, ...BGD.map((v, i) => mix(v, BGN[i], night))); if (EDU) { const s = G.pt(RAIL.star); gl.uniform3f(u.uTree, s[0], G.ry + 16 * G.S, 90 * G.S); } else gl.uniform3f(u.uTree, G.tcx, G.top - 14, G.tW); gl.uniform4f(u.uGw, ...g); gl.uniform4f(u.uSl, sl ? sl.x : -9999, G.gy + 3, sl ? sl.gr : 0, sl ? sl.W || G.slW : 1); gl.uniform2f(u.uFade, G.top + (EDU ? mix(6, -96, night) : G.sec ? -26 : 6), EDU ? G.top + mix(184, 104, night) : G.sec ? G.top + 96 : G.h - 6); gl.uniform2f(u.uChim, ...G.chim); gl.uniform2f(u.uLamp, ...G.lamp); gl.uniform2f(u.uWin, ...G.win); gl.uniform2f(u.uTx, ...G.tx); gl.uniform1f(u.uDim, 1); quad(p, VW / 2, G.h / 2, VW, G.h);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const pa = [], add = f => { for (const q of parts) if (f(q)) { const k = q.age / q.life, al = q.type ? q.al * Math.min(1, q.age * 7) * Math.pow(1 - k, 1.1) * (0.6 + 0.4 * Math.sin(q.age * 9 + q.sd * 40)) : q.al * Math.min(1, q.age * 8) * (1 - k); pa.push(q.x, q.y, q.type ? q.s * (1 - 0.35 * k) : q.s * (1 + 1.3 * k), q.type + q.sd, q.c[0], q.c[1], q.c[2], al); } };
  if (EDU) { drawStation(g); drawTrain(g); }
  if (hp && hp[4] * night > 0.02) {   // красные глаза — только ночью: ровный огонёк, вспышка с лучами, отсвет на снегу
    const e = [0, 1].map(j => [0, 1].map(k => G.land[k] + mix(SNOW.eyes[hp[0]][j][k], SNOW.eyes[hp[1]][j][k], hp[2]) * G.land[2 + k])), I = hp[4] * night, F = hp[5] * night, w = Math.abs(e[1][0] - e[0][0]), a = []; e.forEach(q => a.push(q[0], q[1], w * 2.0, 1.2, 1, 0.03, 0.02, I * (0.80 + 0.35 * F), q[0], q[1], w * 6.5, 2.2, 1, 0.02, 0.01, 0.42 * F)); a.push((e[0][0] + e[1][0]) / 2, e[0][1] + w * 2, w * 20, 1.4, 1, 0.03, 0.02, 0.06 * I + 0.16 * F); points(a); }
  add(q => q.type > 0); points(pa);
  if (sl) { p = P.sl; gl.useProgram(p.p); tex(p, { tD: 'sleigh-day', tN: 'sleigh-night', tA: 'sleigh-a' }); gl.uniform1f(p.u.uN, night); gl.uniform1f(p.u.uF, sl.fr); gl.uniform1f(p.u.uA, 1); const W = G.slW * sl.k, hh = W * 350 / 800; const c = Math.cos(sl.an), s = Math.sin(sl.an), HH = W * 380 / 800, Y = HH / 2 - 0.9 * hh; quad(p, sl.x - Y * s, sl.y + Y * c, W, HH, sl.an); const lp = (a, b) => { const X = (a - 0.5) * W, Z = (b - 0.9) * hh; return [sl.x + X * c - Z * s, sl.y + X * s + Z * c]; }, a = lp(0.560, 0.482), b = lp(0.683, 0.182), k = mix(0.35, 1, night); points([a[0], a[1], W * 0.36, 1.2, 1, 0.55, 0.2, 0.75 * k, b[0], b[1], W * 0.30, 2.2, 0.72, 0.86, 1, 0.85 * k]); }
  pa.length = 0; add(q => q.type === 0); points(pa);
  if (EDU) { drawGarland(t); return; }
  p = P.tree; gl.useProgram(p.p); tex(p, { tD: 'tree-day', tN: 'tree-night', tA: 'tree-a', tL: 'tree-l' }); gl.uniform1f(p.u.uT, RM() ? 0 : t); gl.uniform1f(p.u.uN, night); gl.uniform4f(p.u.uGw, ...g); gl.uniform1f(p.u.uGs, gs); quad(p, G.tcx, G.tcy, G.tW, G.tH);
  { const a = [], x0 = G.tcx - G.tW / 2, y0 = G.tcy - G.tH / 2, C4 = [BC[0], BC[1], BC[2], BC[3]]; const sway = y => { const k = Math.pow(cl((0.86 - y) / 0.8, 0, 1), 1.4), tt = RM() ? 0 : t; return -k * (0.0030 * Math.sin(tt * 0.62) + 0.0016 * Math.sin(tt * 1.37 + y * 5)); }; M.bulbs.forEach((b, i) => { const w = g[b[2]] * (0.85 + 0.25 * Math.sin(t * 0.7 + i * 2.4)); a.push(x0 + (b[0] + sway(b[1])) * G.tW, y0 + b[1] * G.tH, G.tH * 0.074 * (0.75 + 0.35 * b[3]), 1.3, ...C4[b[2]], w * mix(0.42, 0.72, night) * (0.6 + 0.4 * b[3])); }); a.push(x0 + (M.star[0] + sway(M.star[1])) * G.tW, y0 + M.star[1] * G.tH, G.tH * 0.52, 4.3, 1, 0.70, 0.30, gs * mix(0.16, 0.50, night)); points(a); }
  drawGarland(t);
}
/* ================= Снежные шапки на карточках ================= */
const caps = new Map();
function buildCaps() {
  const dr = !!C.drifts;   // сугробы копятся и у каждой карточки своей формы (26.12.2026) — вершины выше прежних
  const set = (host, o) => { let c = caps.get(host); if (!c) { c = D.createElement('canvas'); c.className = 'wt-cap'; c.setAttribute('aria-hidden', 'true'); host.append(c); caps.set(host, c); } if (C.snowCap) C.snowCap(c, host.offsetWidth, o, nightTo > 0.5); };
  D.querySelectorAll('body.cat .tile').forEach((t, i) => set(t, EDU ? { up: 14, down: 5, over: 3, seed: 3 + i * 7.3, form: i, at: 0 } : { up: dr ? 28 : 25, down: 11, over: 5, seed: 3 + i * 7.3, form: i, at: 0 }));
  D.querySelectorAll('body.cat .lesson').forEach((t, i) => set(t, { up: dr ? 27 : 17, down: 9, over: 5, seed: 5 + i * 7.3, form: i + 1, at: 0 }));
  const hd = $('body.cat .cat-head'); if (hd) set(hd, { up: 10, down: 5, over: 4, seed: 41, form: dr ? C.pageForm() : 0, at: hd.offsetHeight - 2 }); const ft = $('body.cat .cat-foot'); if (ft) set(ft, { up: 16, down: 4, over: 4, seed: 67, form: 6, at: 0 });
}
/* ================= Цикл ================= */
let now = 0, lt = 0, raf = 0, odd = 0, acc = 0, cnt = 0, still = false, shown = false, was = false;
const frozen = () => C.events.current === 'salute';   // под завесой салюта сцена стоит: видеокарта занята им
const live = () => on && ready && !D.hidden && !C.paused();
function redraw() { if (!live()) return; drawHero(RM() ? 3 : now, 0); if (!shown) { shown = true; cv.classList.add('is-on'); } }
function tick(ts) {
  raf = 0; if (!live()) return; const raw = lt ? ts - lt : 16, dt = Math.min(0.05, raw / 1000); lt = ts;
  const moving = Math.abs(nightTo - night) > 0.002; if (moving) night += (nightTo - night) * Math.min(1, dt * 3.2); else night = nightTo;
  if (frozen()) hiEnd(); else {
    hiWatch(); now += dt; acc += raw; cnt++;
    if (cnt >= 90) { const a = acc / cnt; if (a > 30) { if (q > 0.5) { q *= 0.8; layout(); } else if (a > 45) still = true; } acc = cnt = 0; }   // слабое устройство: ниже чёткость, затем неподвижная сцена
    if (scrollY < G.h || moving) { odd ^= 1; if (ride || hi || moving || odd || parts.length) drawHero(now, ride || hi || moving || parts.length ? dt : dt * 2); }
    else { hiEnd(); if (ride) { ride = null; parts.length = 0; } }
  }
  if (frozen() && (moving || was)) drawHero(now, 0);   // но день/ночь меняется вместе со страницей: переход и последний кадр рисуются
  was = moving;
  if (moving || (!RM() && (!still || ride))) raf = requestAnimationFrame(tick); else redraw();
}
const kick = () => { if (!raf && live()) { lt = 0; acc = cnt = 0; raf = requestAnimationFrame(tick); } };
function toTheme() {
  const n = isNight() ? 1 : 0, g = gen; if (n === nightTo && ready) { buildCaps(); return; }
  all(FILES[tn(n)]).then(() => { if (g !== gen || (isNight() ? 1 : 0) !== n) return; nightTo = n; if (RM()) night = n; buildCaps(); redraw(); kick(); loadSleigh(); }).catch(e => { if (!ready) throw e; });
}
function start() {   // первый показ и восстановление после потери контекста
  const g = ++gen; Object.keys(LOAD).forEach(k => delete LOAD[k]); ready = false; night = nightTo = isNight() ? 1 : 0;
  try { initGL(); } catch (e) { C.scene.fail(e); return; }
  all(FILES.base.concat(FILES[tn(night)])).then(() => { if (g !== gen) return; ready = true; place(); toTheme(); setTimeout(loadSleigh, 1500); }).catch(e => { if (g === gen) C.scene.fail(e); });
}
function place() { if (layout()) { redraw(); kick(); } }
let started = false, lostT = 0;
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; ride = null; parts.length = 0; if (hi) hiAt = Date.now() + SNOW.gap * 1000; hi = null; hiLoad = 0; clearTimeout(lostT); lostT = setTimeout(() => { if (gl.isContextLost() && !D.hidden) C.scene.fail('контекст WebGL потерян'); }, 6000); });
cv.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); start(); });
// вернулись на вкладку, когда срок уже прошёл, — не с порога, а через несколько секунд; страница из кэша «Назад» — новый заход
D.addEventListener('visibilitychange', () => { if (!D.hidden && hiAt) hiAt = Math.max(hiAt, Date.now() + 4000); });
addEventListener('pageshow', e => { if (e.persisted) { hiEnd(); hiAt = 0; } });
C.scene.attach({
  mount() { on = true; D.body.prepend(cv); if (!started) { started = true; start(); } else { toTheme(); } place(); },
  unmount() { on = false; ride = null; parts.length = 0; hiEnd(); if (raf) cancelAnimationFrame(raf); raf = 0; cv.remove(); caps.forEach(c => c.remove()); caps.clear(); },
  place, theme: toTheme, sync() { redraw(); kick(); },
  ride() { if (!live() || ride || RM() || !sleighReady() || scrollY > G.h * 0.6) return false; ride = { t0: now }; kick(); return true; },
  stopRide() { ride = null; parts.length = 0; }, riding: () => !!ride, ready: () => ready,

  state: () => ({ ready, night, still, q, d: G.d, h: G.h, S: G.S, parts: parts.length, sleigh: !!sleighReady(), hello: !!hi, helloAt: hiAt })
});
})();
