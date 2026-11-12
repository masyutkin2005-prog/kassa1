/* Модуль «план зала»: SVG из KASSA.hall / zones / route, выбор зоны, карточка-чек. */
(function () {
  'use strict';
  var root = document.getElementById('plan-app');
  var K = window.KASSA;
  if (!root || !K || !K.hall || !K.zones) return;

  var NS = 'http://www.w3.org/2000/svg';
  var L = K.hall.length, D = K.hall.depth;
  var zones = K.zones.slice().sort(function (a, b) { return a.n - b.n; });
  var mq = window.matchMedia('(max-width: 599.98px)');
  var current = 1;
  var svgHost, card, legend, prevBtn, nextBtn;

  /* Обстановка плана (не данные зала, только рисунок): x, y, w, h в метрах */
  var FURN = [
    [1.2, 1.2, 2.2, 0.8, 'dark'], [3.4, 2.4, 0.3, 1.6, 'yellow'], [4.8, 0.4, 4.6, 0.3, 'paper'],
    [10.4, 2.2, 8.8, 0.8, 'dark'], [10.4, 0.4, 8.8, 0.3, 'paper'],
    [21.2, 1.2, 1.6, 1.2, 'yellow'], [21.2, 3.4, 1.6, 1.2, 'yellow'], [21.2, 5.6, 1.6, 1.2, 'yellow'],
    [10.6, 6.6, 3.2, 3.2, 'dark'], [11.2, 7.4, 2, 1.6, 'yellow'], [23.3, 11.2, 0.3, 3.6, 'dark'],
    [5, 14, 8.6, 0.7, 'dark'], [4.6, 15.3, 9.4, 0.3, 'paper']
  ];

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function zoneByN(n) { return zones.filter(function (z) { return z.n === n; })[0]; }
  function label(z) { return 'Зона ' + z.n + ': ' + z.name; }

  function buildSvg() {
    var small = mq.matches;
    /* размеры в метрах: на телефоне план ~12 px/м, поэтому всё крупнее */
    var P = small
      ? { left: 5.2, top: 3.4, right: 3.6, bottom: 4.6, r: 1.75, num: 2.1, txt: 1.45, wall: 0.45, route: 0.3 }
      : { left: 3.4, top: 2.6, right: 3, bottom: 3.4, r: 1.1, num: 1.3, txt: 0.78, wall: 0.3, route: 0.2 };
    var vx = -P.left, vy = -P.top, vw = L + P.left + P.right, vh = D + P.top + P.bottom;
    var svg = el('svg', {
      viewBox: vx + ' ' + vy + ' ' + vw + ' ' + vh, role: 'group', 'class': 'plan-svg',
      'aria-label': 'План зала «Котельная», 24 на 16 метров. Семь зон.'
    });
    el('title', {}, svg).textContent = 'План зала «Котельная»';
    var i, g;

    /* миллиметровка */
    g = el('g', { 'class': 'plan-grid', 'aria-hidden': 'true' }, svg);
    for (i = 0; i <= L; i++) el('line', { x1: i, y1: 0, x2: i, y2: D }, g);
    for (i = 0; i <= D; i++) el('line', { x1: 0, y1: i, x2: L, y2: i }, g);

    /* обстановка */
    g = el('g', { 'class': 'plan-furn', 'aria-hidden': 'true' }, svg);
    FURN.forEach(function (f) { el('rect', { x: f[0], y: f[1], width: f[2], height: f[3], 'class': 'f-' + f[4] }, g); });
    for (var r = 0; r < 5; r++) for (var c = 0; c < 6; c++)
      el('rect', { x: 16.6 + c, y: 11 + r * 0.9, width: 0.6, height: 0.6, 'class': 'f-dark' }, g);
    el('circle', { cx: 12.2, cy: 8.2, r: 2, 'class': 'plan-podium' }, g);

    /* стены с проёмами входа/выхода в левой стене */
    var en = K.hall.entrance, ex = K.hall.exit;
    el('path', {
      'class': 'plan-wall', 'stroke-width': P.wall, 'aria-hidden': 'true',
      d: 'M0 ' + en[0] + ' V0 H' + L + ' V' + D + ' H0 V' + ex[1] + ' M0 ' + ex[0] + ' V' + en[1]
    }, svg);

    /* зоны (под маршрутом, штампы поверх) */
    var zg = el('g', { 'class': 'plan-zones' }, svg);
    var stamps = [];
    zones.forEach(function (z) {
      var zg1 = el('g', {
        'class': 'plan-zone', tabindex: '0', role: 'button', 'data-n': z.n,
        'aria-label': label(z), 'aria-pressed': z.n === current ? 'true' : 'false'
      }, zg);
      el('rect', { 'class': 'zone-fill', x: z.x, y: z.y, width: z.w, height: z.h }, zg1);
      el('rect', { 'class': 'zone-focus', x: z.x - 0.15, y: z.y - 0.15, width: z.w + 0.3, height: z.h + 0.3 }, zg1);
      var lx = z.lx != null ? z.lx : z.x + z.w / 2;
      var ly = z.ly != null ? z.ly : z.y + z.h / 2;
      if (z.n === 4) { lx = z.x + z.w / 2; ly = 8.4; }
      stamps.push([zg1, lx, ly]);
      zg1.addEventListener('click', function () { select(z.n, false); });
      zg1.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); select(z.n, false); }
      });
    });

    /* маршрут */
    var defs = el('defs', {}, svg);
    var mk = el('marker', { id: 'plan-arrow', viewBox: '0 0 10 10', refX: 7, refY: 5, markerWidth: 4, markerHeight: 4, orient: 'auto' }, defs);
    el('path', { d: 'M0 0 L10 5 L0 10 Z', 'class': 'plan-arrow-head' }, mk);
    var d = K.route.map(function (p, j) { return (j ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join(' ');
    el('path', { d: d, 'class': 'plan-route', 'stroke-width': P.route, 'marker-end': 'url(#plan-arrow)', 'aria-hidden': 'true' }, svg);

    /* штампы с номерами — внутри кликабельных групп, но выше маршрута */
    var sg = el('g', { 'class': 'plan-stamps' }, svg);
    stamps.forEach(function (s) {
      var n = s[0].getAttribute('data-n');
      var st = el('g', { 'class': 'plan-stamp', 'data-n': n, 'pointer-events': 'none', 'aria-hidden': 'true' }, sg);
      el('circle', { cx: s[1], cy: s[2], r: P.r }, st);
      el('text', { x: s[1], y: s[2] + P.num * 0.36, 'text-anchor': 'middle', 'font-size': P.num }, st).textContent = n;
    });
    /* клики по штампам: пропускаем сквозь на зону — но штамп может лежать вне rect (зона 7 на мобильном) */
    stamps.forEach(function (s) {
      var hit = el('circle', { cx: s[1], cy: s[2], r: P.r, 'class': 'stamp-hit' }, s[0]);
      hit.setAttribute('aria-hidden', 'true');
    });

    /* подписи вход/выход */
    var ty = P.txt;
    var tIn = el('text', { x: -0.4, y: en[0] - 0.4, 'text-anchor': 'end', 'font-size': ty, 'class': 'plan-label' }, svg);
    tIn.textContent = 'вход';
    var tOut = el('text', { x: -0.4, y: ex[1] + ty + 0.4, 'text-anchor': 'end', 'font-size': ty, 'class': 'plan-label' }, svg);
    tOut.textContent = 'выход';

    /* размерные линии */
    var dg = el('g', { 'class': 'plan-dim', 'aria-hidden': 'true' }, svg);
    var yy = -1.1, xx = L + 1.1, tw = ty * 2.6;
    el('line', { x1: 0, y1: yy, x2: L, y2: yy }, dg);
    el('line', { x1: 0, y1: yy - 0.5, x2: 0, y2: yy + 0.5 }, dg);
    el('line', { x1: L, y1: yy - 0.5, x2: L, y2: yy + 0.5 }, dg);
    el('rect', { x: L / 2 - tw / 2, y: yy - ty * 0.7, width: tw, height: ty * 1.4, 'class': 'dim-bg' }, dg);
    el('text', { x: L / 2, y: yy + ty * 0.35, 'text-anchor': 'middle', 'font-size': ty }, dg).textContent = '24 м';
    el('line', { x1: xx, y1: 0, x2: xx, y2: D }, dg);
    el('line', { x1: xx - 0.5, y1: 0, x2: xx + 0.5, y2: 0 }, dg);
    el('line', { x1: xx - 0.5, y1: D, x2: xx + 0.5, y2: D }, dg);
    el('rect', { x: xx - ty * 0.7, y: D / 2 - tw / 2, width: ty * 1.4, height: tw, 'class': 'dim-bg' }, dg);
    el('text', {
      x: xx, y: D / 2 + ty * 0.35, 'text-anchor': 'middle', 'font-size': ty,
      transform: 'rotate(-90 ' + xx + ' ' + D / 2 + ')'
    }, dg).textContent = '16 м';

    /* примечание */
    var note = el('text', { x: -P.left + 0.4, y: D + (small ? 2.6 : 2.2), 'font-size': small ? 1.2 : 0.7, 'class': 'plan-note' }, svg);
    if (small) {
      note.textContent = 'габариты условные:';
      var t2 = el('text', { x: -P.left + 0.4, y: D + 4.1, 'font-size': 1.2, 'class': 'plan-note' }, svg);
      t2.textContent = '384 м² по площади 380 м²';
    } else {
      note.textContent = 'габариты условные: 384 м² по площади 380 м²';
    }
    return svg;
  }

  function renderSvg() {
    svgHost.textContent = '';
    svgHost.appendChild(buildSvg());
    paint();
  }

  function paint() {
    var gs = svgHost.querySelectorAll('.plan-zone');
    Array.prototype.forEach.call(gs, function (g) {
      var on = +g.getAttribute('data-n') === current;
      g.classList.toggle('is-active', on);
      g.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(svgHost.querySelectorAll('.plan-stamp'), function (s) {
      s.classList.toggle('is-active', +s.getAttribute('data-n') === current);
    });
    Array.prototype.forEach.call(legend.querySelectorAll('.chip'), function (b) {
      b.setAttribute('aria-pressed', +b.getAttribute('data-n') === current ? 'true' : 'false');
    });
    var z = zoneByN(current);
    card.textContent = '';
    var head = h('div', 'plan-card-head');
    head.appendChild(h('span', 'plan-card-num', String(z.n)));
    var ht = h('div', 'plan-card-ttl');
    ht.appendChild(h('h3', 'slip-title', z.name));
    head.appendChild(ht);
    card.appendChild(head);
    var ln = h('div', 'line');
    ln.appendChild(h('span', '', 'Площадь'));
    ln.appendChild(h('span', 'lead-dots'));
    ln.appendChild(h('span', 'val', '~' + z.area + ' м²'));
    card.appendChild(ln);
    card.appendChild(h('p', 'plan-card-text', z.text));
    if (z.img) {
      var im = h('img', 'plan-card-img');
      im.src = z.img; im.alt = z.name + ': фото зоны'; im.loading = 'lazy';
      card.appendChild(im);
    }
    prevBtn.disabled = current <= zones[0].n;
    nextBtn.disabled = current >= zones[zones.length - 1].n;
  }

  /* fromNav — фокус остаётся на кнопке; иначе остаётся там, где был */
  function select(n) {
    if (!zoneByN(n)) return;
    current = n;
    paint();
  }

  function build() {
    root.textContent = '';
    root.classList.add('plan');
    var main = h('div', 'plan-main');
    svgHost = h('div', 'plan-svg-host');
    main.appendChild(svgHost);

    legend = h('div', 'plan-legend');
    legend.setAttribute('role', 'group');
    legend.setAttribute('aria-label', 'Зоны по порядку маршрута');
    zones.forEach(function (z) {
      var b = h('button', 'chip plan-chip');
      b.type = 'button';
      b.setAttribute('data-n', z.n);
      b.setAttribute('aria-pressed', 'false');
      b.appendChild(h('b', '', String(z.n)));
      b.appendChild(document.createTextNode(' ' + z.name));
      b.addEventListener('click', function () { select(z.n); });
      legend.appendChild(b);
    });
    main.appendChild(legend);

    var side = h('div', 'plan-side');
    var slip = h('div', 'slip plan-slip');
    card = h('div', 'plan-card');
    card.setAttribute('aria-live', 'polite');
    card.setAttribute('aria-atomic', 'true');
    slip.appendChild(card);
    var nav = h('div', 'plan-nav');
    prevBtn = h('button', 'btn btn-ghost', '← пред.');
    nextBtn = h('button', 'btn', 'след. →');
    prevBtn.type = nextBtn.type = 'button';
    prevBtn.addEventListener('click', function () { select(current - 1); });
    nextBtn.addEventListener('click', function () { select(current + 1); });
    nav.appendChild(prevBtn); nav.appendChild(nextBtn);
    slip.appendChild(nav);
    side.appendChild(slip);

    root.appendChild(main);
    root.appendChild(side);
    renderSvg();
  }

  build();
  var onChange = function () { renderSvg(); };
  if (mq.addEventListener) mq.addEventListener('change', onChange); else mq.addListener(onChange);
})();
