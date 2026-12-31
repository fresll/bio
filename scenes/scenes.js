/* Сцены разделов: ролик включается, пока рисунок виден; тёмная и светлая версии; пауза запоминается. */
(function () {
  'use strict';
  var S = [].slice.call(document.querySelectorAll('.sc')); if (!S.length) return;
  var root = document.documentElement, mqD = matchMedia('(prefers-color-scheme: dark)'), mqR = matchMedia('(prefers-reduced-motion: reduce)');
  var KEY = 'edu-scenes-pause', save = !!(navigator.connection && navigator.connection.saveData), mem = null;
  try { mem = localStorage.getItem(KEY); } catch (e) {}
  var paused = mem === null ? (mqR.matches || save) : mem === '1';
  function dark() { var t = root.getAttribute('data-theme'); return t ? t === 'dark' : mqD.matches; }
  var PLAY = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1v10l8-5z"/></svg>', STOP = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>';
  var av1 = (function () { var v = document.createElement('video'); return v.canPlayType && v.canPlayType('video/mp4; codecs="av01.0.05M.10"') === 'probably' && !/iPhone|iPad/.test(navigator.userAgent); })();
  function U(p) { return (window.SCENES_FILES || {})[p.split('/').pop()] || p; }   // автономный предпросмотр подставляет вложенные файлы
  function draw(s) {
    var v = s.v, sal = root.getAttribute('data-wt-event') === 'salute', want = s.see && !paused && !document.hidden && !sal;
    if (!want) { if (v) v.pause(); if ((paused || sal) && v) v.classList.remove('on'); return; }
    var src = U(s.base + (dark() ? '-d' : '-l') + (av1 ? '.av1.mp4' : s.pic.offsetWidth < 480 ? '-s.mp4' : '.mp4'));
    if (!v) {
      v = s.v = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.tabIndex = -1; v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
      v.addEventListener('playing', function () { v.classList.add('on'); });
      v.addEventListener('error', function () { v.classList.remove('on'); });
      s.pic.insertBefore(v, s.veil);
    }
    if (s.src !== src) { s.src = src; v.classList.remove('on'); v.src = src; }
    var p = v.play(); if (p && p.catch) p.catch(function () {});
  }
  function all() { S.forEach(function (el) { draw(el._s); var b = el._s.btn; b.innerHTML = paused ? PLAY : STOP; b.setAttribute('aria-label', paused ? 'Включить движение' : 'Остановить движение'); b.title = b.getAttribute('aria-label'); }); }
  S.forEach(function (el) {
    var s = el._s = { pic: el.querySelector('.sc-pic'), veil: el.querySelector('.sc-veil'), btn: el.querySelector('.sc-btn'), txt: el.querySelector('.sc-cap>span'), base: el.dataset.src, see: false }, rest = s.txt.innerHTML, n = +el.dataset.n;
    s.btn.hidden = false; s.btn.addEventListener('click', function () { paused = !paused; try { localStorage.setItem(KEY, paused ? '1' : '0'); } catch (e) {} all(); });
    function off() { el.removeAttribute('data-on'); s.txt.innerHTML = rest; }
    [].forEach.call(el.querySelectorAll('.sc-n'), function (a) {
      function on() {
        s.veil.style.setProperty('--m', 'url("' + new URL(U(s.base + '-m.webp'), document.baseURI).href + '")'); s.veil.style.setProperty('--y', (n > 1 ? 100 * a.dataset.i / (n - 1) : 0) + '%'); el.setAttribute('data-on', a.dataset.i);
        if (a.title0) { s.txt.textContent = ''; var b = document.createElement('b'); b.textContent = a.textContent + '. '; s.txt.append(b, a.title0); }
      }
      a.title0 = a.dataset.name || '';
      a.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') on(); }); a.addEventListener('pointerleave', off); a.addEventListener('focus', function () { if (a.matches(':focus-visible')) on(); }); a.addEventListener('blur', off);
    });
  });
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (E) { E.forEach(function (e) { e.target._s.see = e.isIntersecting; draw(e.target._s); }); }, { rootMargin: '80px', threshold: 0.15 }); S.forEach(function (el) { io.observe(el); }); }
  else S.forEach(function (el) { el._s.see = true; });
  document.addEventListener('visibilitychange', all); mqD.addEventListener && mqD.addEventListener('change', all);
  mqR.addEventListener && mqR.addEventListener('change', function () { if (mem === null) { paused = mqR.matches || save; all(); } });
  new MutationObserver(all).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-wt-event'] });
  all();
})();
