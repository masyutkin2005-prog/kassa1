/* Первый экран: рука ставит подпись в ведомости. Один проход ~5,2 с, клик/Enter — заново. */
(function () {
  "use strict";
  var scene = document.getElementById("hero-scene");
  if (!scene) return;

  var wrap = scene.querySelector(".hs-slipwrap");
  var pops = Array.prototype.slice.call(scene.querySelectorAll(".hs-pop"));
  var items = Array.prototype.slice.call(scene.querySelectorAll(".hs-slip > .slip-title, .hs-slip .line"));
  var path = scene.querySelector(".hs-path");
  var svg = path.ownerSVGElement;
  var stamp = scene.querySelector(".hs-stamp");
  var hand = scene.querySelector(".hs-hand");
  var TX = 0.244, TY = 0.788; /* кончик ручки в hand.png (900×900, фон вырезан): замер по canvas, 219/900 и 709/900 */
  var L = 0, raf = 0, startedOnce = false;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* тайминг, мс */
  var T_STAR = 130, D_STAR = 520, T_SLIP = 150, D_SLIP = 800, T_LINE = 800, G_LINE = 170, D_LINE = 260;
  var T_IN = 1500, D_IN = 700, T_W0 = 2200, T_W1 = 4200, T_OUT = 4200, D_OUT = 550;
  var T_STAMP = 4700, D_STAMP = 380, T_NUDGE = 5000, D_NUDGE = 180, TOTAL = 5200;

  try {
    var nm = localStorage.getItem("kassa1-name");
    if (nm && nm.trim()) document.getElementById("hs-name").textContent = nm.trim();
  } catch (e) {}

  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function outCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function inCubic(x) { return x * x * x; }
  function inOutQuad(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
  function outBack(x) { var c = 2.2; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }

  function tipAt(len) {
    var pt = svg.createSVGPoint(), q = path.getPointAtLength(len);
    pt.x = q.x; pt.y = q.y;
    var s = pt.matrixTransform(path.getScreenCTM()), r = scene.getBoundingClientRect();
    return { x: s.x - r.left - scene.clientLeft, y: s.y - r.top - scene.clientTop };
  }

  function render(t, final) {
    var H = scene.clientHeight, i;
    for (i = 0; i < pops.length; i++) {
      var s = final ? 1 : t <= i * T_STAR ? 0 : outBack(clamp((t - i * T_STAR) / D_STAR));
      pops[i].style.transform = "scale(" + s + ")";
    }
    var e = final ? 1 : outCubic(clamp((t - T_SLIP) / D_SLIP));
    var nq = final ? 0 : clamp((t - T_NUDGE) / D_NUDGE);
    wrap.style.transform = "translateY(" + ((1 - e) * H * 0.95 + 2 * Math.sin(Math.PI * nq)).toFixed(2) + "px) rotate(-4deg)";
    for (i = 0; i < items.length; i++) {
      var p = final ? 1 : clamp((t - T_LINE - i * G_LINE) / D_LINE);
      items[i].style.opacity = p > 0 ? 1 : 0;
      items[i].style.clipPath = p >= 1 ? "" : "inset(-10% -10% " + ((1 - p) * 110).toFixed(1) + "% -10%)";
    }
    var w = final ? 1 : clamp((t - T_W0) / (T_W1 - T_W0));
    var ew = 0.7 * w + 0.3 * inOutQuad(w);
    path.style.visibility = ew > 0 ? "visible" : "hidden";
    path.style.strokeDashoffset = (L * (1 - ew)).toFixed(2);
    var su = final ? 1 : clamp((t - T_STAMP) / D_STAMP);
    stamp.style.opacity = su > 0 ? Math.min(1, su * 4) : 0;
    stamp.style.transform = "rotate(" + (-14 + 6 * su).toFixed(2) + "deg) scale(" + (1.6 - 0.6 * inCubic(su)).toFixed(3) + ")";

    if (final || t < T_IN || t > T_OUT + D_OUT) { hand.style.visibility = "hidden"; return; }
    hand.style.visibility = "visible";
    var W = hand.offsetWidth, tp, dx = 0, dy = 0;
    if (t < T_W0) {
      var ue = outCubic(clamp((t - T_IN) / D_IN));
      tp = tipAt(0); dx = (1 - ue) * W * 0.95; dy = (1 - ue) * W * 0.15;
    } else if (t <= T_W1) {
      tp = tipAt(L * ew);
    } else {
      var ux = inCubic(clamp((t - T_OUT) / D_OUT));
      tp = tipAt(L); dx = ux * W * 0.95; dy = -ux * W * 0.1;
    }
    var ang = 2 * Math.sin(t / 190);
    hand.style.transform = "translate(" + (tp.x + dx - TX * W).toFixed(2) + "px," + (tp.y + dy - TY * W).toFixed(2) + "px) rotate(" + ang.toFixed(2) + "deg)";
  }

  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  function showFinal() {
    stop(); L = path.getTotalLength();
    path.style.strokeDasharray = L + " " + (L + 2);
    render(TOTAL + 1, true);
    scene.classList.add("is-done");
  }

  function play() {
    if (reduce) { showFinal(); return; }
    stop(); scene.classList.remove("is-done");
    L = path.getTotalLength();
    path.style.strokeDasharray = L + " " + (L + 2);
    var t0 = performance.now();
    scene.dataset.started = "1";
    (function frame(now) {
      var t = now - t0;
      if (t >= TOTAL) { showFinal(); return; }
      render(t, false);
      raf = requestAnimationFrame(frame);
    })(t0);
  }

  function begin() { if (startedOnce) return; startedOnce = true; play(); }

  /* исходное состояние до старта: скрыто, чтобы не мелькал финал */
  if (!reduce) { L = path.getTotalLength(); path.style.strokeDasharray = L + " " + (L + 2); render(0, false); }
  else showFinal();

  scene.addEventListener("click", play);
  scene.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter" || ev.key === " " || ev.key === "Spacebar") { ev.preventDefault(); play(); }
  });

  if (reduce) return;
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (en) {
      if (en[0].isIntersecting) { io.disconnect(); begin(); }
    }, { threshold: 0.35 });
    io.observe(scene);
  } else begin();

  /* для проверки: kassa1 hero seek (кадр на заданной миллисекунде) */
  window.KASSA_HERO = {
    total: TOTAL,
    seek: function (ms) { stop(); startedOnce = true; scene.classList.remove("is-done"); render(ms, false); },
    replay: play
  };
})();
