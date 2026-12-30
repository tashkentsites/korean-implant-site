(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- зуб собирается при прокрутке ---------- */
  var N = 54, FW = 1440, FH = 900, MW = 720;   // m/ это середина того же кадра
  var hero = $('[data-hero]'), stage = $('.stage'), cv = $('canvas', stage), ctx = cv.getContext('2d');
  var poster = $('.poster'), steps = [].slice.call(document.querySelectorAll('.step'));
  var small = matchMedia('(max-width: 470px)').matches;
  var dir = small ? 'frames/m/' : 'frames/d/', fw = small ? MW : FW;
  var frames = [], cur = 0, want = 0, W = 0, H = 0, dpr = 1, raf = 0, grads = null;
  var marks = [0.13, 0.45, 0.645, 0.87];       // когда меняется подпись

  function load(i) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () { frames[i] = im; if (Math.abs(i - cur) < 2 || !poster.hidden) paint(); ok(); };
      im.onerror = ok;
      im.src = dir + (i < 10 ? '0' : '') + i + '.webp';
    });
  }
  function near(i, d) { for (; i >= 0 && i < N; i += d) if (frames[i]) return i; return -1; }

  var cta = $('.cta'), top = 0;
  // модель стоит между подписью и кнопкой
  function box() {
    var s, x, y, c = cta.offsetTop;
    top = 0;
    if (H < 520) { s = H / 900; x = W * 0.7 - fw * s / 2; y = (H - FH * s) / 2; }
    else if (W < 1000) {
      steps.forEach(function (e) { top = Math.max(top, e.parentNode.offsetTop + e.offsetHeight); });
      s = Math.min(small ? 0.66 : W / 1150, (c - top) / 720);
      if (small) s = Math.max(s, W / fw);
      x = (W - fw * s) / 2; y = c - 880 * s - Math.max(0, c - top - 660 * s) * 0.12;
    } else { s = Math.min(W / 1440, H / 900) * 0.79; x = (W - fw * s) / 2; y = c - 8 - 875 * s; }
    return { w: fw * s, h: FH * s, x: x, y: y };
  }
  function size() {
    W = stage.clientWidth; H = stage.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var b = box(), c0 = 'rgba(169,198,184,1)', c1 = 'rgba(169,198,184,0)';
    var mk = function (x0, y0, x1, y1) { var g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
    // края кадра растворяются в фоне
    var e = Math.min(70, b.w * 0.05);
    var f = Math.max(b.y, top + 4);
    grads = [[c0, 0, 0, W, f + 1], [mk(0, f, 0, f + b.h * 0.12), 0, f, W, b.h * 0.12 + 1], [mk(0, b.y + b.h, 0, b.y + b.h - 40), 0, b.y + b.h - 40, W, 41]];
    if (b.x > -2) grads.push([mk(b.x, 0, b.x + e, 0), b.x - 1, b.y, e + 1, b.h], [mk(b.x + b.w, 0, b.x + b.w - e, 0), b.x + b.w - e, b.y, e + 1, b.h]);
    paint();
  }
  function paint() {
    var a = near(Math.floor(cur), -1), z = near(Math.ceil(cur), 1);
    if (a < 0) a = z; if (z < 0) z = a; if (a < 0 || !grads) return;
    var b = box(), k = a === z ? 0 : (cur - a) / (z - a);
    ctx.globalAlpha = 1; ctx.fillStyle = '#A9C6B8'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(frames[a], b.x, b.y, b.w, b.h);
    if (k > 0.02) { ctx.globalAlpha = k; ctx.drawImage(frames[z], b.x, b.y, b.w, b.h); ctx.globalAlpha = 1; }
    grads.forEach(function (g) { ctx.fillStyle = g[0]; ctx.fillRect(g[1], g[2], g[3], g[4]); });
    poster.hidden = true;
  }
  function tick() {
    raf = 0;
    var d = want - cur;
    cur = Math.abs(d) < 0.02 ? want : cur + d * 0.22;
    paint();
    if (cur !== want) raf = requestAnimationFrame(tick);
  }
  function onScroll() {
    var r = hero.getBoundingClientRect(), p = clamp(-r.top / (r.height - H || 1), 0, 1);
    p = clamp(p / 0.95, 0, 1);
    want = Math.round(p * (N - 1));   // в покое всегда целый кадр, без двоения
    var n = 0; marks.forEach(function (m) { if (p > m) n++; });
    steps.forEach(function (s, i) { s.classList.toggle('on', i === n); });
    if (!raf) raf = requestAnimationFrame(tick);
  }
  if (calm) {
    poster.src = 'images/teeth.webp';
    poster.alt = 'Прозрачная модель челюсти: имплант стоит в ряду зубов';
  } else {
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', function () { size(); onScroll(); });
    size(); onScroll();
    // сначала редкие кадры, потом все остальные
    var order = [0], step, i;
    for (step = 8; step >= 1; step /= 2) for (i = 0; i < N; i += step) if (order.indexOf(i) < 0) order.push(i);
    order.push(N - 1);
    var next = 0, work = function () { if (next < order.length) load(order[next++]).then(work); };
    for (i = 0; i < 5; i++) work();
  }

  /* ---------- схема зубов ---------- */
  var svg = $('[data-teeth]'), NS = 'http://www.w3.org/2000/svg', chosen = null;
  // ширина и глубина зубов от центра к краю
  var up = [[33, 25], [26, 23], [29, 28], [27, 32], [27, 32], [36, 37], [34, 36], [29, 32]];
  var lo = [[21, 22], [23, 23], [27, 27], [27, 29], [28, 30], [39, 35], [37, 34], [32, 32]];
  var ord = ['первый', 'второй', 'третий', 'четвёртый', 'пятый', 'шестой', 'седьмой', 'восьмой'];
  function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; }
  function shape(w, d, n) {
    var a = w / 2 - 1, b = d / 2, r = n < 3 ? 0.5 : 0.36, q = n < 3 ? 0.62 : 0.9;
    return 'M' + -a + ',' + (-b + b * r) + 'Q' + -a + ',' + -b + ' ' + (-a + a * r * 2) + ',' + -b + 'L' + (a - a * r * 2) + ',' + -b + 'Q' + a + ',' + -b + ' ' + a + ',' + (-b + b * r) +
      'L' + a * q + ',' + (b - b * r) + 'Q' + a * q + ',' + b + ' ' + (a * q - a * r) + ',' + b + 'L' + (-a * q + a * r) + ',' + b + 'Q' + -a * q + ',' + b + ' ' + -a * q + ',' + (b - b * r) + 'Z';
  }
  function arch(list, top) {
    var A = top ? 148 : 138, B = top ? 196 : 186, cy = top ? 236 : 264, sg = top ? -1 : 1;
    // дуга: идём от центра и отмеряем ширину каждого зуба
    var pt = function (t) { return [A * Math.sin(t), sg * B * Math.cos(t)]; }, t = 0, out = [];
    list.forEach(function (z, i) {
      var go = function (len) { var l = 0, p = pt(t), q; while (l < len) { t += 0.002; q = pt(t); l += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } };
      go(z[0] / 2); var c = pt(t), dx = A * Math.cos(t), dy = -sg * B * Math.sin(t); out.push([c, Math.atan2(dy, dx) * 180 / Math.PI, z, i]); go(z[0] / 2);
    });
    [-1, 1].forEach(function (s) {
      (s < 0 ? out.slice().reverse() : out).forEach(function (o) {
        var i = o[3], z = o[2], num = (top ? (s > 0 ? 1 : 2) : (s > 0 ? 4 : 3)) + '' + (i + 1);
        var ang = s * o[1] + (top ? 0 : 180), side = s > 0 ? 'справа' : 'слева';
        var g = el('g', { 'class': 'tooth', role: 'button', tabindex: 0, 'aria-pressed': 'false', transform: 'translate(' + (200 + s * o[0][0]) + ' ' + (cy + o[0][1]) + ') rotate(' + ang + ')' }, svg);
        g.dataset.n = num; g.dataset.t = (top ? 'верхний' : 'нижний') + ' ' + side + ', ' + ord[i] + ' от центра';
        g.setAttribute('aria-label', 'Зуб ' + num + ', ' + g.dataset.t);
        el('path', { d: shape(z[0], z[1], i) }, g);
        if (i > 4) el('path', { 'class': 'fis', d: 'M' + -z[0] * 0.24 + ',0H' + z[0] * 0.24 + 'M0,' + -z[1] * 0.2 + 'V' + z[1] * 0.2 }, g);
        else if (i > 2) el('path', { 'class': 'fis', d: 'M' + -z[0] * 0.18 + ',0H' + z[0] * 0.18 }, g);
      });
    });
  }
  arch(up, true); arch(lo, false);
  el('text', { x: 200, y: 150 }, svg).textContent = 'Верх'; el('text', { x: 200, y: 362 }, svg).textContent = 'Низ';
  var tag = el('text', { x: 200, y: 262, 'class': 'tag' }, svg);

  var msg = $('[data-msg]'), note = $('[data-note]');
  function build() {
    var w = $('[data-what] input:checked'), s = 'Здравствуйте! Хочу записаться на бесплатную консультацию.';
    var z = chosen ? ' ' + chosen.dataset.n + ' (' + chosen.dataset.t + ')' : '';
    if (w) s += ' ' + w.value.replace('#', z).replace('@', z && ', особенно зуб' + z);
    else if (z) s += ' Беспокоит зуб' + z + '.';
    tag.textContent = chosen ? 'Зуб ' + chosen.dataset.n : '';
    msg.textContent = s + ' Когда можно прийти?';
  }
  function pick(g) {
    if (!g) return;
    if (chosen) chosen.setAttribute('aria-pressed', 'false');
    chosen = chosen === g ? null : g;
    if (chosen) chosen.setAttribute('aria-pressed', 'true');
    build();
  }
  svg.addEventListener('click', function (e) { pick(e.target.closest('.tooth')); });
  svg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e.target.closest('.tooth')); } });
  $('[data-what]').addEventListener('change', build);

  $('[data-send]').addEventListener('click', function (e) {
    var t = document.createElement('textarea'), ok = false;
    t.value = msg.textContent; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.appendChild(t); t.select(); t.setSelectionRange(0, t.value.length);
    try { ok = document.execCommand('copy'); } catch (_) { /* ниже скажем об этом */ }
    t.remove();
    if (ok) { note.textContent = 'Скопировано. Вставьте текст в чат и отправьте.'; return; }
    e.preventDefault();
    var r = document.createRange(); r.selectNodeContents(msg); var s = getSelection(); s.removeAllRanges(); s.addRange(r);
    note.innerHTML = 'Не получилось скопировать. Скопируйте выделенный текст вручную и <a href="https://ig.me/m/korean_implant_center" target="_blank" rel="noopener">откройте Instagram</a>.';
  });

  /* ---------- рентген ---------- */
  var sl = $('[data-slider]'), inp = $('input', sl);
  var set = function (v) { sl.style.setProperty('--x', v + '%'); };
  inp.addEventListener('input', function () { set(inp.value); });
  // тянуть можно с любого места картинки; вертикальный жест листает страницу и ползунок не трогает
  var from = null, on = false;
  var put = function (e) { var r = sl.getBoundingClientRect(); inp.value = clamp((e.clientX - r.left) / r.width * 100, 0, 100); set(inp.value); };
  sl.addEventListener('pointerdown', function (e) { from = e.clientX; on = e.pointerType === 'mouse'; if (on) { sl.setPointerCapture(e.pointerId); put(e); } });
  sl.addEventListener('pointermove', function (e) { if (from === null) return; if (!on && Math.abs(e.clientX - from) > 6) on = true; if (on) put(e); });
  sl.addEventListener('pointerup', function (e) { if (from !== null) put(e); from = null; });
  sl.addEventListener('pointercancel', function () { from = null; });
})();
