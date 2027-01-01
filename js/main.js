(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var root = document.documentElement;

  /* ---------- первый экран: модель с прозрачным фоном стоит перед большим словом ---------- */
  var N = 54, FW = 1440, FH = 900;                        // размер кадра; в m/ те же кадры, но 1080x675 для телефона
  var TOP = 170, BOT = 880, MID = 722, END = 232;                    // где в кадре зубы сверху, край подставки и имплант
  var marks = [0.13, 0.45, 0.73, 0.89];                  // когда меняется слово
  var hero = $('[data-hero]'), stage = $('.stage'), cv = $('canvas', stage), ctx = cv.getContext('2d');
  var steps = all('.step'), says = all('.say'), tabs = all('[data-marks] button');
  var wide = matchMedia('(min-width: 1000px), (max-height: 519px) and (orientation: landscape)');
  var frames = [], gen = 0, dir = '', cur = 0, want = 0, W = 0, H = 0, raf = 0, floor = 0, top = 0, heads = all('.step .big');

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
  function size() {
    W = stage.clientWidth; H = stage.clientHeight;
    var dpr = Math.min(devicePixelRatio || 1, 2), d = W > 520 ? 'frames/d/' : 'frames/m/';
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // нижний край модели: над подписями
    floor = wide.matches && H < 480 ? H - 6 : Math.min.apply(null, says.map(function (e) { return e.offsetTop; })) - (wide.matches ? 6 : 10);
    var sd = $('.side', stage).offsetTop;
    if (H >= 480 && sd) floor = Math.min(floor, sd - 8);
    top = 0; heads[4].style.top = '';
    if (!wide.matches) {
      // слова не должны прятаться за зубами больше, чем на пятую часть высоты
      heads.slice(1, 4).forEach(function (e) { top = Math.max(top, e.offsetTop + e.offsetHeight - parseFloat(getComputedStyle(e).fontSize) * 0.34); });
      var f = parseFloat(getComputedStyle(heads[4]).fontSize), far = far0();
      heads[4].style.top = Math.max(0, Math.round(floor - (BOT - 110 - END) * far - heads[4].offsetHeight + f * 0.3)) + 'px';
    }
    if (d !== dir) { dir = d; loadAll(); }
    paint();
  }
  function far0() { return Math.min(W / 960, (floor - top) / (BOT - TOP), (floor - 20) / (BOT - 110 - END + 60)); }
  function ease(a, b, t) { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function place() {
    var t = cur / (N - 1), s, cx = W / 2, low = 0;
    if (wide.matches && H >= 480) s = Math.min((floor - H * 0.2) / (BOT - TOP), W * 0.86 / FW);
    else if (wide.matches) { s = (floor - 8) / (BOT - TOP + 30); cx = W * 0.7; }
    else {
      // телефон: в начале и в конце виден весь ряд, в середине крупно имплант
      var far = far0(), near = Math.min((floor - top) / (BOT - TOP), W / 620);
      s = far * 1.1 + (near - far * 1.1) * ease(0.04, 0.26, t) + (far - near) * ease(0.82, 0.98, t);
      low = 110 * (1 - ease(0.04, 0.26, t) + ease(0.82, 0.98, t)); // общий план: модель стоит ниже в кадре, опускаем её к тексту
    }
    return { s: s, x: cx - MID * s, y: floor - (BOT - low) * s };
  }
  function nearest(i) { for (var k = 0; k < N; k++) { if (frames[i - k]) return i - k; if (frames[i + k]) return i + k; } return -1; }
  function paint() {
    var i = nearest(Math.round(cur)), b = place();
    ctx.clearRect(0, 0, W, H);
    if (i >= 0) ctx.drawImage(frames[i], b.x, b.y, FW * b.s, FH * b.s);
    // телефон: пока виден главный заголовок, деталь выезжает из-под него
    var a = wide.matches ? 0 : 1 - ease(0.09, 0.14, cur / (N - 1));
    if (a > 0) {
      var y = heads[0].offsetTop + heads[0].offsetHeight, g = ctx.createLinearGradient(0, y - 12, 0, y + 22);
      g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, y + 22); ctx.globalCompositeOperation = 'source-over';
    }
  }
  function tick() {
    raf = 0;
    var d = want - cur;
    cur = Math.abs(d) < 0.05 ? want : cur + d * 0.22;
    paint();
    if (cur !== want) raf = requestAnimationFrame(tick);
  }
  // p от 0 до 1: сколько пройдено по первому экрану
  function run() { return (hero.offsetHeight - H) * 0.95; }
  function start() { return hero.getBoundingClientRect().top + pageYOffset - parseFloat(getComputedStyle(stage).top); }
  function onScroll() {
    var p = clamp((pageYOffset - start()) / (run() || 1), 0, 1), n = 0;
    want = Math.round(p * (N - 1));
    marks.forEach(function (m) { if (p > m) n++; });
    steps.forEach(function (s, i) { s.classList.toggle('on', i === n); });
    tabs.forEach(function (t, i) {
      t.style.setProperty('--k', clamp((p - marks[i]) / (marks[i + 1] - marks[i]), 0, 1).toFixed(3));
      if (n === i + 1) t.setAttribute('aria-current', 'step'); else t.removeAttribute('aria-current');
    });
    if (!raf && cur !== want) raf = requestAnimationFrame(tick);
  }
  if (root.classList.contains('anim')) {
    var redo = function () { size(); onScroll(); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', redo);
    redo();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redo);
    tabs.forEach(function (t) { t.addEventListener('click', function () { scrollTo({ top: start() + run() * t.dataset.p, behavior: 'smooth' }); }); });
  }

  /* ---------- лечение: большая картинка меняется вместе с шагом ---------- */
  var shots = all('.scene img'), visits = all('.visits li');
  var shown = 0, mark = function () {
    if (innerWidth < 1000) return;
    var best = 0, d = 1e9;
    visits.forEach(function (v, k) { var r = v.getBoundingClientRect(), x = Math.abs((r.top + r.bottom - innerHeight) / 2); if (x < d) { d = x; best = k; } });
    if (best === shown) return;
    shown = best;
    [shots, visits].forEach(function (l) { l.forEach(function (e, k) { e.classList.toggle('on', k === best); }); });
  };
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  if (visits[0]) { visits[0].classList.add('on'); mark(); }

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
