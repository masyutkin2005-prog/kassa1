/* Модуль register: регистрация-демо и пропуск «Сотрудник первого года».
   Ничего не отправляется; localStorage — только для удобства. */
(function () {
  "use strict";
  var root = document.getElementById("register-app");
  if (!root) return;

  var K = window.KASSA || {};
  var HOURS = K.hours || { weekday: "15:00–21:00", weekend: "12:00–21:00" };
  var ROLES = ["Стажёр", "Джун", "Подработка", "Пока учусь"];
  var DAYS = (K.days && K.days.length) ? K.days : [];
  var KEY_NAME = "kassa1-name", KEY_PASS = "kassa1-pass";
  var state = { role: "", pass: null };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  function dayInfo(d) {
    var rec = DAYS.filter(function (x) { return x.d === d; })[0];
    var wd = rec ? rec.wd : "";
    if (!rec) { var w = new Date(2027, 3, d).getDay(); wd = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"][w]; }
    var hours = d === 2 ? "18:00–20:30" : (wd === "сб" || wd === "вс" ? HOURS.weekend : HOURS.weekday);
    var label = d + " апреля";
    return { d: d, wd: wd, hours: hours, label: label, full: d === 2 ? label + " — открытие" : label + ", " + wd };
  }

  function passNumber(name) {
    var h = 2166136261, s = name.trim().toLowerCase();
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return String(100 + (h % 900));
  }

  function validate(v) {
    v = v.trim().replace(/\s+/g, " ");
    if (!v) return "Впиши имя — без него ведомость не подпишешь.";
    if (v.length < 2) return "Слишком коротко: нужно хотя бы 2 буквы.";
    if (v.length > 40) return "Длинновато: уложись в 40 символов.";
    if (!/^[\p{L}][\p{L} \-]*$/u.test(v)) return "Только буквы, пробел и дефис. Цифры и знаки в ведомость не пускают.";
    return "";
  }

  /* ── форма ── */
  function renderForm(prefill) {
    root.textContent = "";
    var form = el("form", "reg-form slip");
    form.noValidate = true;
    form.setAttribute("aria-labelledby", "reg-title");
    form.appendChild(el("h3", "slip-title", "Ведомость №1")).id = "reg-title";

    var f1 = el("div", "field");
    var l1 = el("label", null, "Как тебя зовут?"); l1.htmlFor = "reg-name";
    var inp = el("input"); inp.id = "reg-name"; inp.type = "text"; inp.autocomplete = "given-name";
    inp.maxLength = 60; inp.placeholder = "Например, Аня";
    inp.setAttribute("aria-describedby", "reg-err");
    var err = el("p", "reg-err"); err.id = "reg-err"; err.setAttribute("aria-live", "polite");
    f1.append(l1, inp, err);

    var f2 = el("div", "field");
    var l2 = el("label", null, "Когда придёшь?"); l2.htmlFor = "reg-day";
    var sel = el("select"); sel.id = "reg-day";
    for (var d = 2; d <= 16; d++) {
      var o = el("option", null, dayInfo(d).full); o.value = d; sel.appendChild(o);
    }
    f2.append(l2, sel);

    var f3 = el("div", "field");
    var l3 = el("span", "reg-lbl", "Кем ты сейчас?"); l3.id = "reg-role-l";
    var chips = el("div", "reg-chips"); chips.setAttribute("role", "group"); chips.setAttribute("aria-labelledby", "reg-role-l");
    ROLES.forEach(function (r) {
      var c = el("button", "chip", r); c.type = "button"; c.setAttribute("aria-pressed", "false");
      c.addEventListener("click", function () {
        var on = c.getAttribute("aria-pressed") === "true";
        state.role = on ? "" : r;
        [].forEach.call(chips.children, function (x) { x.setAttribute("aria-pressed", String(x === c && !on)); });
      });
      chips.appendChild(c);
    });
    f3.append(l3, chips);

    var note = el("p", "small reg-note", "Демо: данные остаются в этом браузере и никуда не отправляются");
    var btn = el("button", "btn", "Расписаться в ведомости"); btn.type = "submit";
    form.append(f1, f2, f3, note, btn);
    root.appendChild(form);

    state.role = "";
    if (prefill) {
      inp.value = prefill.name; sel.value = String(prefill.day);
      [].forEach.call(chips.children, function (c) {
        if (c.textContent === prefill.role) { c.setAttribute("aria-pressed", "true"); state.role = prefill.role; }
      });
    }

    function check() {
      var m = validate(inp.value);
      err.textContent = m;
      inp.setAttribute("aria-invalid", m ? "true" : "false");
      inp.classList.toggle("is-bad", !!m);
      return !m;
    }
    inp.addEventListener("input", function () { if (inp.classList.contains("is-bad")) check(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!check()) { inp.focus(); return; }
      var name = inp.value.trim().replace(/\s+/g, " ");
      var pass = { name: name, day: +sel.value, role: state.role, no: passNumber(name) };
      store(KEY_NAME, name);
      store(KEY_PASS, JSON.stringify(pass));
      renderSign(pass);
    });
  }

  /* ── подпись в ведомости ── */
  function renderSign(pass) {
    root.textContent = "";
    var wrap = el("div", "reg-sign slip");
    wrap.appendChild(el("h3", "slip-title", "Ведомость №1"));
    wrap.appendChild(el("p", "small", "Получил(а): первая зарплата, игровая."));
    var row = el("div", "reg-sign-row");
    row.appendChild(el("span", "reg-sign-x", "Подпись"));
    var line = el("div", "reg-sign-line");
    var nm = el("span", "reg-ink", pass.name);
    line.appendChild(nm);
    row.appendChild(line);
    wrap.appendChild(row);
    root.appendChild(wrap);
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { renderPass(pass, false); return; }
    nm.classList.add("is-writing");
    setTimeout(function () { renderPass(pass, true); }, 1700);
  }

  /* ── пропуск ── */
  function renderPass(pass, animate) {
    state.pass = pass;
    root.textContent = "";
    var di = dayInfo(pass.day);
    var role = pass.role || "Сотрудник первого года";

    var box = el("div", "reg-pass-box");
    var card = el("article", "reg-card");
    card.setAttribute("aria-label", "Пропуск сотрудника первого года");
    var top = el("div", "reg-card-top");
    var logo = el("img"); logo.src = "img/shield.svg"; logo.alt = ""; logo.width = 44; logo.height = 44;
    var tt = el("div", "reg-card-title");
    tt.append(el("b", null, "Касса №1"), el("span", null, "Пропуск № " + pass.no));
    top.append(logo, tt);
    var nameEl = el("p", "display reg-card-name", pass.name);
    var roleEl = el("p", "reg-card-role", role);
    var info = el("div", "reg-card-info");
    [["Дата визита", di.full], ["Часы работы", di.hours]].forEach(function (p) {
      var r = el("div", "reg-card-row"); r.append(el("span", null, p[0]), el("b", null, p[1])); info.appendChild(r);
    });
    var place = el("p", "reg-card-place", "Хлебозавод №9 · «Котельная»");
    var qr = el("div", "reg-qr");
    qr.append(el("b", null, "QR пропуска"), el("span", null, "на входе покажи этот экран"));
    card.append(top, nameEl, roleEl, info, place, qr);

    var stamp = el("div", "stamp reg-stamp");
    var sp = el("span", null, "Принято"); sp.appendChild(el("small", null, "в ведомость"));
    stamp.appendChild(sp);
    box.append(card, stamp);
    if (animate) box.classList.add("is-new");

    var acts = el("div", "reg-acts");
    var save = el("button", "btn", "Сохранить пропуск картинкой"); save.type = "button";
    var go = el("a", "btn btn-ghost", "Разложить зарплату →"); go.href = "#budget";
    var edit = el("button", "btn btn-ghost", "Изменить данные"); edit.type = "button";
    var msg = el("p", "small reg-msg"); msg.setAttribute("aria-live", "polite");
    acts.append(save, go, edit);
    root.append(box, acts, msg);

    save.addEventListener("click", function () {
      msg.textContent = "Рисую картинку…";
      savePng(pass, di, role).then(function () { msg.textContent = "Готово: файл в загрузках."; })
        .catch(function () { msg.textContent = "Не вышло сохранить картинку. Сделай скриншот этого экрана."; });
    });
    edit.addEventListener("click", function () { renderForm(pass); var i = document.getElementById("reg-name"); if (i) i.focus(); });
    if (animate) nameEl.setAttribute("tabindex", "-1");
  }

  /* ── PNG через canvas ── */
  function css(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
  function loadImg(src) {
    return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
  }
  function fitFont(ctx, text, weight, family, max, start) {
    var s = start;
    do { ctx.font = weight + " " + s + "px " + family; s -= 4; } while (ctx.measureText(text).width > max && s > 28);
  }
  function savePng(pass, di, role) {
    var fonts = document.fonts && document.fonts.load ? Promise.all([
      document.fonts.load("700 80px Oswald", pass.name), document.fonts.load("600 32px 'Google Sans'", "Пропуск № 0123"),
      document.fonts.load("500 32px 'Google Sans'", "Хлебозавод")]).then(function () { return document.fonts.ready; }) : Promise.resolve();
    return Promise.all([fonts, loadImg("img/shield.svg")]).then(function (r) {
      var shield = r[1];
      var W = 900, H = 1300, c = document.createElement("canvas"); c.width = W; c.height = H;
      var x = c.getContext("2d");
      var black = css("--black"), yellow = css("--yellow"), paper = css("--paper"), grey = css("--grey"), stampC = css("--stamp"), slip = css("--slip");
      var F = css("--font") || "sans-serif", D = css("--display") || "sans-serif";
      x.fillStyle = paper; x.fillRect(0, 0, W, H);
      x.fillStyle = black; rr(x, 50, 60, 800, 1180, 28); x.fill();
      x.drawImage(shield, 100, 110, 110, 110);
      x.textBaseline = "alphabetic"; x.fillStyle = yellow; x.font = "700 56px " + D;
      x.fillText("КАССА №1", 240, 155);
      x.fillStyle = paper; x.font = "600 32px " + F; x.fillText("Пропуск № " + pass.no, 240, 205);
      x.fillStyle = yellow; fitFont(x, pass.name.toUpperCase(), 700, D, 700, 150);
      x.fillText(pass.name.toUpperCase(), 100, 420);
      x.fillStyle = paper; x.font = "500 40px " + F; x.fillText(role, 100, 485);
      x.strokeStyle = grey; x.lineWidth = 2; x.setLineDash([10, 8]); x.beginPath(); x.moveTo(100, 540); x.lineTo(800, 540); x.stroke();
      x.setLineDash([]);
      x.fillStyle = paper; x.font = "500 28px " + F; x.fillText("Дата визита", 100, 600);
      x.font = "600 40px " + F; x.fillText(di.full, 100, 652);
      x.font = "500 28px " + F; x.fillText("Часы работы", 100, 725);
      x.font = "600 40px " + F; x.fillText(di.hours, 100, 777);
      x.fillStyle = yellow; x.font = "600 32px " + F; x.fillText("Хлебозавод №9 · «Котельная»", 100, 860);
      x.strokeStyle = paper; x.lineWidth = 4; x.setLineDash([16, 12]); rr(x, 100, 910, 700, 260, 16); x.stroke(); x.setLineDash([]);
      x.fillStyle = paper; x.textAlign = "center"; x.font = "700 52px " + D; x.fillText("QR ПРОПУСКА", 450, 1030);
      x.font = "500 30px " + F; x.fillText("на входе покажи этот экран", 450, 1085);
      x.textAlign = "left";
      /* штамп */
      x.save(); x.translate(690, 130); x.rotate(-0.1);
      x.fillStyle = slip; x.fillRect(-120, -60, 240, 120);
      x.strokeStyle = stampC; x.fillStyle = stampC; x.lineWidth = 6; x.strokeRect(-120, -60, 240, 120);
      x.lineWidth = 3; x.strokeRect(-108, -48, 216, 96);
      x.textAlign = "center"; x.font = "700 48px " + D; x.fillText("ПРИНЯТО", 0, 10);
      x.font = "500 22px " + F; x.fillText("в ведомость", 0, 38); x.restore();
      return new Promise(function (ok, no) {
        c.toBlob(function (b) {
          if (!b) return no();
          var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "kassa1-propusk-" + pass.no + ".png";
          document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); ok();
        }, "image/png");
      });
    });
  }
  function rr(x, a, b, w, h, r) {
    x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
    x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
  }

  /* ── старт ── */
  var saved = null;
  try { var raw = load(KEY_PASS); if (raw) saved = JSON.parse(raw); } catch (e) { saved = null; }
  if (saved && typeof saved.name === "string" && !validate(saved.name) && saved.day >= 2 && saved.day <= 16) {
    saved.no = passNumber(saved.name);
    renderPass(saved, false);
  } else {
    renderForm(null);
  }
})();
