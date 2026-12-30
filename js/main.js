(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var root = document.documentElement;

  /* ---------- первый экран: зуб собирается при прокрутке ---------- */
  var N = 54, FW = 1440, FH = 900;             // размер кадра; в m/ те же кадры, но 1080x675 для телефона
  var L = 80, R = 1306, T = 195, B = 862;                 // где в кадре d/ бывает модель за всю анимацию
  var BG = '30,27,78';                                    // --scene, фон кадров
  var marks = [0.13, 0.45, 0.645, 0.87];                  // когда меняется подпись
  var hero = $('[data-hero]'), stage = $('.stage'), cv = $('canvas', stage), ctx = cv.getContext('2d');
  var steps = all('.step'), textBox = $('.steps'), pager = $('[data-marks]'), facts = $('.facts'), tabs = all('[data-marks] button');
  var side = matchMedia('(min-width: 1000px), (max-height: 519px) and (orientation: landscape)');   // текст слева, модель справа
  var frames = [], gen = 0, dir = '', cur = 0, want = 0, W = 0, H = 0, raf = 0, step = 0, fade = 0, grads = [], box = null;

  function load(i, g) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () { if (g === gen) { frames[i] = im; if (!raf) paint(); } ok(); };
      im.onerror = ok;
      im.src = dir + (i < 10 ? '0' : '') + i + '.webp';
    });
  }
  function loadAll() {
    var g = ++gen, order = [0], step, i, next = 0;
    frames = [];
    // сначала редкие кадры, потом все остальные
    for (step = 8; step >= 1; step /= 2) for (i = 0; i < N; i += step) if (order.indexOf(i) < 0) order.push(i);
    var work = function () { if (g === gen && next < order.length) load(order[next++], g).then(work); };
    for (i = 0; i < 5; i++) work();
  }

  function layout() {
    var s, x, y, ends = [], top = 0, a, tr;
    if (side.matches) {
      a = H - facts.offsetHeight;                         // свободная высота над строкой фактов
      tr = textBox.offsetLeft + textBox.offsetWidth + (H < 480 ? 12 : 32);
      s = Math.min((W - 28 - tr) / (R - L), a / (B - T + 110));
      x = tr + (W - 28 - tr - (R - L) * s) * 0.5 - L * s;
      y = a - B * s - (a - (B - T) * s) * 0.42;
    } else {
      ends = steps.map(function (e) { return textBox.offsetTop + e.offsetTop + e.offsetHeight + 4; });
      top = Math.max.apply(null, ends);
      var c = pager.offsetTop - 10;
      a = c - top - 14;
      // начало и конец видны целиком, в середине крайние зубы могут уйти за край экрана
      s = Math.min(0.72, a / (B - T), (W - 16) / 950);
      x = W / 2 - 690 * s;
      y = c - B * s - (a - (B - T) * s) * 0.45;
    }
    return { s: s, x: x, y: y, ends: ends };
  }
  function size() {
    W = stage.clientWidth; H = stage.clientHeight;
    var dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var b = box = layout(), s = b.s, d = W > 520 ? 'frames/d/' : 'frames/m/';
    b.w = FW * s; b.h = FH * s;
    var c0 = 'rgba(' + BG + ',1)', c1 = 'rgba(' + BG + ',0)';
    var mk = function (x0, y0, x1, y1) { var g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
    // края кадра растворяются в фоне, верх растворяется под подписью (см. paint)
    var e = 24;
    b.h1 = Math.min(56, b.h * 0.1); b.top = mk(0, 0, 0, b.h1);
    grads = [[mk(0, b.y + b.h, 0, b.y + b.h - e), 0, b.y + b.h - e, W, e + 1]];
    if (b.x > -2) grads.push([mk(b.x, 0, b.x + e, 0), b.x - 1, 0, e + 1, H]);
    if (b.x + b.w < W + 2) grads.push([mk(b.x + b.w, 0, b.x + b.w - e, 0), b.x + b.w - e, 0, e + 1, H]);
    fade = b.ends[step] || 0;
    if (d !== dir) { dir = d; loadAll(); }
    paint();
  }
  function nearest(i) { for (var k = 0; k < N; k++) { if (frames[i - k]) return i - k; if (frames[i + k]) return i + k; } return -1; }
  function paint() {
    if (!box) return;
    var a = Math.floor(cur), k = cur - a, b = box;
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgb(' + BG + ')'; ctx.fillRect(0, 0, W, H);
    // смешиваем соседние кадры только на ходу; если какого-то ещё нет, берём один ближайший
    if (k < 0.02 || !frames[a] || !frames[a + 1]) { a = nearest(Math.round(cur)); k = 0; }
    if (a < 0) return;
    ctx.drawImage(frames[a], b.x, b.y, b.w, b.h);
    if (k) { ctx.globalAlpha = k; ctx.drawImage(frames[a + 1], b.x, b.y, b.w, b.h); ctx.globalAlpha = 1; }
    grads.forEach(function (g) { ctx.fillStyle = g[0]; ctx.fillRect(g[1], g[2], g[3], g[4]); });
    var f = Math.max(b.y, fade);
    ctx.fillStyle = 'rgb(' + BG + ')'; ctx.fillRect(0, 0, W, f + 1);
    ctx.save(); ctx.translate(0, f); ctx.fillStyle = b.top; ctx.fillRect(0, 0, W, b.h1); ctx.restore();
  }
  function tick() {
    raf = 0;
    var d = want - cur, t = box.ends[step] || 0, u = t - fade;
    cur = Math.abs(d) < 0.05 ? want : cur + d * 0.22;
    fade = Math.abs(u) < 1 ? t : fade + u * 0.2;
    paint();
    if (cur !== want || fade !== t) raf = requestAnimationFrame(tick);
  }
  // p от 0 до 1: сколько пройдено по первому экрану
  function run() { return (hero.offsetHeight - H) * 0.95; }
  function start() { return hero.getBoundingClientRect().top + pageYOffset - parseFloat(getComputedStyle(stage).top); }
  function onScroll() {
    var p = clamp((pageYOffset - start()) / (run() || 1), 0, 1), n = 0;
    want = Math.round(p * (N - 1));                       // в покое всегда целый кадр, без двоения
    marks.forEach(function (m) { if (p > m) n++; });
    steps.forEach(function (s, i) { s.classList.toggle('on', i === n); });
    step = n;
    tabs.forEach(function (t, i) {
      t.style.setProperty('--k', clamp((p - marks[i]) / (marks[i + 1] - marks[i]), 0, 1).toFixed(3));
      t.classList.toggle('now', n === i + 1);
    });
    if (!raf && (cur !== want || fade !== (box.ends[step] || 0))) raf = requestAnimationFrame(tick);
  }
  if (root.classList.contains('anim')) {
    var redo = function () { size(); onScroll(); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', redo);
    redo();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redo);
    tabs.forEach(function (t) { t.addEventListener('click', function () { scrollTo({ top: start() + run() * t.dataset.p, behavior: 'smooth' }); }); });
  }

  /* ---------- меню, текущий раздел, нижняя панель ---------- */
  var menu = $('#menu'), burger = $('[data-burger]'), dock = $('[data-dock]'), rest = [$('main'), $('footer')];
  var busy = {};
  function dockState() { dock.classList.toggle('off', menu.classList.contains('open') || busy.zapis || busy.kontakty || false); }
  function toggle(open) {
    menu.classList.toggle('open', open); root.classList.toggle('locked', open);
    burger.textContent = open ? 'Закрыть' : 'Меню'; burger.setAttribute('aria-expanded', open);
    rest.forEach(function (e) { e.inert = open; });
    dockState();
  }
  burger.addEventListener('click', function () {
    var open = !menu.classList.contains('open');
    if (open && $('[data-top]').getBoundingClientRect().top > 0) scrollTo({ top: $('.demo').offsetHeight, behavior: 'instant' });
    toggle(open);
  });
  menu.addEventListener('click', function (e) { if (e.target.closest('a') && menu.classList.contains('open')) toggle(false); });
  $('.top .brand').addEventListener('click', function () { toggle(false); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { toggle(false); burger.focus(); } });
  matchMedia('(min-width: 1000px)').addEventListener('change', function () { toggle(false); });
  if ('IntersectionObserver' in window) {
    var links = all('.menu > a');
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        links.forEach(function (a) {
          if (a.hash !== '#' + e.target.id) return;
          if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-40% 0px -59% 0px' });
    links.forEach(function (a) { spy.observe($(a.hash)); });
    var hide = new IntersectionObserver(function (es) { es.forEach(function (e) { busy[e.target.id] = e.isIntersecting; }); dockState(); }, { rootMargin: '0px 0px -90px 0px' });
    hide.observe($('#zapis')); hide.observe($('#kontakty'));
  }

  /* ---------- схема зубов ---------- */
  var svg = $('[data-teeth]'), NS = 'http://www.w3.org/2000/svg', chosen = null;
  var under = document.createElementNS(NS, 'g'); svg.appendChild(under);   // области для пальца, лежат под зубами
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
        var pos = 'translate(' + (200 + s * o[0][0]) + ' ' + (cy + o[0][1]) + ') rotate(' + ang + ')';
        el('rect', { 'class': 'hit', 'data-n': num, x: -Math.max(z[0], 28) / 2, y: -30, width: Math.max(z[0], 28), height: 60, transform: pos }, under);
        var g = el('g', { 'class': 'tooth', role: 'button', tabindex: 0, 'aria-pressed': 'false', transform: pos }, svg);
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

  var msg = $('[data-msg]'), note = $('[data-note]'), picked = $('[data-picked]');
  function build() {
    var w = $('[data-what] input:checked'), s = 'Здравствуйте! Хочу записаться на бесплатную консультацию.';
    var z = chosen ? ' ' + chosen.dataset.n + ' (' + chosen.dataset.t + ')' : '';
    if (w) s += ' ' + w.value.replace('#', z).replace('@', z && ', особенно зуб' + z);
    else if (z) s += ' Беспокоит зуб' + z + '.';
    tag.textContent = chosen ? chosen.dataset.n : '';
    picked.hidden = !chosen; if (chosen) $('span', picked).textContent = 'Зуб ' + chosen.dataset.n;
    msg.textContent = s + ' Когда можно прийти?';
  }
  function pick(g) {
    if (!g) return;
    if (chosen) chosen.setAttribute('aria-pressed', 'false');
    chosen = chosen === g ? null : g;
    if (chosen) chosen.setAttribute('aria-pressed', 'true');
    build();
  }
  svg.addEventListener('click', function (e) {
    var h = e.target.closest('.hit');
    pick(h ? $('.tooth[data-n="' + h.dataset.n + '"]', svg) : e.target.closest('.tooth'));
  });
  $('button', picked).addEventListener('click', function () { var g = chosen; pick(g); g.focus({ preventScroll: true }); });
  svg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(e.target.closest('.tooth')); } });
  $('[data-what]').addEventListener('change', build);
  // повторное нажатие снимает ответ
  var last = null;
  $('[data-what]').addEventListener('click', function (e) {
    if (e.target.name !== 'w') return;
    if (last === e.target && e.detail !== 0) { e.target.checked = false; last = null; build(); } else last = e.target;
  });
  build();   // браузер мог запомнить выбор после «назад»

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
  var sl = $('[data-slider]'), inp = $('input', sl), labL = $('.lab.l', sl), labR = $('.lab.r', sl);
  function show() {
    var w = sl.clientWidth, v = +inp.value;
    sl.style.setProperty('--x', v + '%');
    labL.classList.toggle('off', w * v / 100 < 110); labR.classList.toggle('off', w * (100 - v) / 100 < 110);
  }
  inp.addEventListener('input', show); show();
  // тянуть можно с любого места картинки; вертикальный жест листает страницу и линию не двигает
  var from = null, on = false, was = 0;
  function put(e) { var r = sl.getBoundingClientRect(); inp.value = clamp((e.clientX - r.left) / r.width * 100, 0, 100); show(); }
  sl.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    from = [e.clientX, e.clientY]; was = inp.value; on = e.pointerType === 'mouse';
    if (on) { sl.setPointerCapture(e.pointerId); put(e); }
  });
  sl.addEventListener('pointermove', function (e) {
    if (!from) return;
    var dx = Math.abs(e.clientX - from[0]), dy = Math.abs(e.clientY - from[1]);
    if (!on && dy > 6 && dy >= dx) { from = null; return; }
    if (!on && dx > 8 && dx > dy * 1.3) { on = true; sl.setPointerCapture(e.pointerId); }
    if (on) put(e);
  });
  sl.addEventListener('pointerup', function (e) {
    if (from && (on || Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 6)) put(e);
    from = null; on = false;
  });
  sl.addEventListener('pointercancel', function () { if (from) { inp.value = was; show(); } from = null; on = false; });
})();
