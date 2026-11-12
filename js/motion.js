/* Появление разделов при прокрутке и «удар» штампов. Логику модулей не трогает. */
(function () {
  "use strict";
  if (!("IntersectionObserver" in window)) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var pending = [];
  function reveal(el) {
    var i = pending.indexOf(el);
    if (i < 0) return;
    pending.splice(i, 1);
    io.unobserve(el);
    (el._mGroup || [el]).forEach(function (n) {
      n.classList.add("m-in");
      if (n.classList.contains("slip")) setTimeout(function () { n.classList.add("m-done"); }, 1100);
    });
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) reveal(en.target); });
  }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });

  /* страховка: при быстром прыжке по странице IntersectionObserver может пропустить блок,
     оставшийся выше экрана — открываем всё, что уже не ниже нижней границы */
  var sweeping = false;
  function sweep() {
    sweeping = false;
    pending.slice().forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.92) reveal(el);
    });
  }
  function onScroll() { if (!sweeping) { sweeping = true; requestAnimationFrame(sweep); } }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  function prep(el, delay) {
    el.classList.add("m-pre");
    el.style.setProperty("--md", delay + "s");
  }

  /* шапки разделов: плашка, h2, лид — одна группа, триггер — плашка */
  Array.prototype.forEach.call(document.querySelectorAll(".section > .wrap"), function (w) {
    var plate = w.querySelector(":scope > .plate");
    if (!plate) return;
    var group = [plate];
    prep(plate, 0);
    var h = w.querySelector(":scope > .display");
    var l = w.querySelector(":scope > .lead");
    if (h) { prep(h, 0.12); h.classList.add("m-head"); group.push(h); }
    if (l) { prep(l, 0.26); l.classList.add("m-head"); group.push(l); }
    plate._mGroup = group;
    pending.push(plate); io.observe(plate);
  });

  /* ленты и штампы внутри разделов; для динамических модулей — первый показ в контейнере */
  var seen = new WeakSet();
  function scan(root) {
    Array.prototype.forEach.call(root.querySelectorAll(".section .slip, .section .stamp"), function (el) {
      if (seen.has(el)) return;
      seen.add(el);
      var box = el.closest("[data-module]");
      if (box) {
        var key = el.classList.contains("slip") ? "mSlip" : "mStamp";
        if (box.dataset[key]) return;
        box.dataset[key] = "1";
      }
      prep(el, 0);
      pending.push(el); io.observe(el);
    });
  }
  scan(document);

  var mods = document.querySelectorAll("[data-module]");
  if ("MutationObserver" in window) {
    var mo = new MutationObserver(function (list) {
      list.forEach(function (m) {
        Array.prototype.forEach.call(m.addedNodes, function (n) {
          if (n.nodeType === 1) { if (n.matches && n.matches(".slip,.stamp")) { scan(n.parentNode || document); } else scan(n); }
        });
      });
    });
    Array.prototype.forEach.call(mods, function (m) { mo.observe(m, { childList: true, subtree: true }); });
  }
})();
