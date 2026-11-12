/*
 * Модуль budget — «Бухгалтерия жизни». Конверт → четыре окна → чек.
 * Читает window.KASSA, ничего никуда не отправляет.
 */
(function () {
  "use strict";

  var root = document.getElementById("budget-app");
  if (!root || !window.KASSA) return;

  var K = window.KASSA;
  var STEP = 1000;
  var MIN = 5000;
  var MAX = 1000000;
  var DEFAULT_NAME = "Сотрудник первого года";
  var LS_BUDGET = "kassa1-budget";
  var LS_NAME = "kassa1-name";
  var MONTHS = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var COLORS = ["--yellow", "--black", "--blue", "--red"];
  var SHORT = { home: "Жильё", food: "Еда", want: "Хочу", cushion: "Подушка" };
  var FOOT = "Касса №1 · Хлебозавод №9 · 2–16 апреля 2027";
  var NOTE = "игровые деньги, учебный проект";

  var state = {
    salary: 0,
    custom: false,
    alloc: {},
    submitted: false,
    name: DEFAULT_NAME,
    restored: false
  };
  K.windows.forEach(function (w) { state.alloc[w.id] = 0; });

  /* ── утилиты ── */
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }
  function rub(n) { return fmt(n) + " ₽"; }
  function todayRu() {
    var d = new Date();
    return d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function lsGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function lsSet(key, val) {
    try { window.localStorage.setItem(key, val); } catch (e) { /* не страшно */ }
  }
  function spent() {
    return K.windows.reduce(function (s, w) { return s + state.alloc[w.id]; }, 0);
  }
  function left() { return state.salary - spent(); }
  function roundK(n) { return Math.round(n / STEP) * STEP; }

  /* ── сохранение / восстановление ── */
  function save() {
    lsSet(LS_BUDGET, JSON.stringify({ salary: state.salary, alloc: state.alloc, name: state.name }));
  }
  function restore() {
    var raw = lsGet(LS_BUDGET);
    var saved = null;
    try { saved = raw ? JSON.parse(raw) : null; } catch (e) { saved = null; }
    var stored = lsGet(LS_NAME);
    if (stored && stored.trim()) state.name = stored.trim().slice(0, 30);
    if (!saved || typeof saved.salary !== "number") return;
    if (saved.salary < MIN || saved.salary > MAX || saved.salary % STEP) return;
    var total = 0;
    var ok = true;
    var a = {};
    K.windows.forEach(function (w) {
      var v = saved.alloc && saved.alloc[w.id];
      if (typeof v !== "number" || v < 0 || v % STEP) ok = false;
      a[w.id] = v;
      total += v || 0;
    });
    if (!ok || total > saved.salary) return;
    state.salary = saved.salary;
    state.alloc = a;
    state.custom = !K.salaries.some(function (s) { return s.amount === saved.salary; });
    if (!(stored && stored.trim()) && typeof saved.name === "string" && saved.name.trim()) {
      state.name = saved.name.trim().slice(0, 30);
    }
    state.restored = true;
  }

  /* ── каркас ── */
  root.textContent = "";
  root.classList.add("bd");

  var live = el("p", "bd-sr");
  live.setAttribute("aria-live", "polite");
  live.setAttribute("role", "status");

  /* Шаг 1 */
  var p1 = el("div", "bd-panel");
  p1.setAttribute("role", "group");
  p1.setAttribute("aria-labelledby", "bd-h1");
  var h1 = el("h3", "display bd-step", "Конверт");
  h1.id = "bd-h1";
  p1.appendChild(h1);
  p1.appendChild(el("p", "small", "Какую зарплату получает твой герой? Выбери сумму или впиши свою."));

  var chips = el("div", "bd-chips");
  var chipEls = [];
  K.salaries.forEach(function (s) {
    var c = el("button", "chip bd-chip");
    c.type = "button";
    c.setAttribute("aria-pressed", "false");
    c.dataset.amount = s.amount;
    c.appendChild(el("b", null, s.name));
    c.appendChild(document.createTextNode(" · " + rub(s.amount)));
    chips.appendChild(c);
    chipEls.push(c);
  });
  var customChip = el("button", "chip bd-chip", "Своя сумма");
  customChip.type = "button";
  customChip.setAttribute("aria-pressed", "false");
  chips.appendChild(customChip);
  p1.appendChild(chips);

  var customBox = el("div", "field bd-custom");
  customBox.hidden = true;
  var customLabel = el("label", null, "Сумма, игровых ₽ (от 5 000 до 1 000 000)");
  customLabel.setAttribute("for", "bd-custom-input");
  var customInput = el("input");
  customInput.id = "bd-custom-input";
  customInput.type = "text";
  customInput.inputMode = "numeric";
  customInput.autocomplete = "off";
  customInput.maxLength = 7;
  customInput.setAttribute("aria-describedby", "bd-custom-hint");
  var customHint = el("p", "small bd-hint", "Только цифры. Округлим до тысяч — ползунок ходит шагом в 1 000.");
  customHint.id = "bd-custom-hint";
  customBox.appendChild(customLabel);
  customBox.appendChild(customInput);
  customBox.appendChild(customHint);
  p1.appendChild(customBox);

  var envelope = el("div", "bd-envelope");
  envelope.appendChild(el("p", "small", "В конверте"));
  var envAmount = el("p", "display bd-amount");
  var envNum = el("span", null, "—");
  var envUnit = el("span", "bd-unit", "игровых ₽");
  envAmount.appendChild(envNum);
  envAmount.appendChild(envUnit);
  envelope.appendChild(envAmount);
  p1.appendChild(envelope);

  var go = el("button", "btn bd-go", "Взять конверт");
  go.type = "button";
  go.disabled = true;
  p1.appendChild(go);

  /* Шаг 2 */
  var p2 = el("div", "bd-panel");
  p2.hidden = true;
  p2.setAttribute("role", "group");
  p2.setAttribute("aria-labelledby", "bd-h2");

  var head2 = el("div", "bd-head2");
  var h2 = el("h3", "display bd-step", "Четыре окна");
  h2.id = "bd-h2";
  head2.appendChild(h2);
  var env2 = el("p", "bd-env2");
  var env2Num = el("b", "display");
  env2.appendChild(document.createTextNode("Конверт: "));
  env2.appendChild(env2Num);
  env2.appendChild(document.createTextNode(" игровых ₽ "));
  var change = el("button", "bd-link", "Сменить сумму");
  change.type = "button";
  env2.appendChild(change);
  head2.appendChild(env2);
  p2.appendChild(head2);

  var restoredNote = el("p", "small bd-restored", "Вернули твою прошлую раскладку. Можно переложить.");
  restoredNote.hidden = true;
  p2.appendChild(restoredNote);

  var leftBox = el("p", "bd-left");
  var leftLabel = el("span", null, "Не разложено: ");
  var leftNum = el("b", "display");
  leftBox.appendChild(leftLabel);
  leftBox.appendChild(leftNum);
  p2.appendChild(leftBox);

  var bar = el("div", "bd-bar");
  bar.setAttribute("role", "img");
  var segs = {};
  K.windows.forEach(function (w, i) {
    var s = el("span", "bd-seg bd-c" + i);
    s.appendChild(el("span", "bd-seg-t", SHORT[w.id] || w.name));
    bar.appendChild(s);
    segs[w.id] = s;
  });
  var segFree = el("span", "bd-seg bd-free");
  bar.appendChild(segFree);
  p2.appendChild(bar);

  var legend = el("ul", "bd-legend");
  var legendVals = {};
  K.windows.forEach(function (w, i) {
    var li = el("li");
    li.appendChild(el("i", "bd-sw bd-c" + i));
    li.appendChild(document.createTextNode(w.name + " "));
    var v = el("b");
    li.appendChild(v);
    legend.appendChild(li);
    legendVals[w.id] = v;
  });
  var liFree = el("li");
  liFree.appendChild(el("i", "bd-sw bd-free"));
  liFree.appendChild(document.createTextNode("Не разложено "));
  var freeVal = el("b");
  liFree.appendChild(freeVal);
  legend.appendChild(liFree);
  p2.appendChild(legend);

  var grid = el("div", "bd-grid");
  var cards = {};
  K.windows.forEach(function (w, i) {
    var card = el("section", "bd-card bd-c" + i);
    card.setAttribute("aria-labelledby", "bd-w-" + w.id);
    var top = el("div", "bd-card-top");
    var nm = el("h4", "display bd-wname", w.name);
    nm.id = "bd-w-" + w.id;
    top.appendChild(nm);
    var amt = el("p", "bd-wamt");
    top.appendChild(amt);
    card.appendChild(top);
    card.appendChild(el("p", "small bd-note", w.note));

    var row = el("div", "bd-row");
    var minus = el("button", "bd-pm", "−");
    minus.type = "button";
    minus.setAttribute("aria-label", w.name + ": меньше на 1 000 ₽");
    var range = el("input", "bd-range");
    range.type = "range";
    range.min = 0;
    range.max = 0;
    range.step = STEP;
    range.value = 0;
    range.id = "bd-r-" + w.id;
    range.setAttribute("aria-label", w.name + ", игровых рублей");
    var plus = el("button", "bd-pm", "+");
    plus.type = "button";
    plus.setAttribute("aria-label", w.name + ": больше на 1 000 ₽");
    row.appendChild(minus);
    row.appendChild(range);
    row.appendChild(plus);
    card.appendChild(row);

    var ask = el("p", "bd-ask");
    ask.hidden = true;
    var askLabel = el("span", "bd-ask-who", "Кассир: ");
    var askText = el("span", "ink");
    ask.appendChild(askLabel);
    ask.appendChild(askText);
    card.appendChild(ask);

    grid.appendChild(card);
    cards[w.id] = { range: range, minus: minus, plus: plus, amt: amt, ask: ask, askText: askText };

    range.addEventListener("input", function () { setAlloc(w.id, Number(range.value)); });
    minus.addEventListener("click", function () { setAlloc(w.id, state.alloc[w.id] - STEP); });
    plus.addEventListener("click", function () { setAlloc(w.id, state.alloc[w.id] + STEP); });
  });
  p2.appendChild(grid);

  var submitRow = el("div", "bd-submit");
  var submit = el("button", "btn bd-send", "Сдать в кассу");
  submit.type = "button";
  submit.disabled = true;
  var submitHint = el("p", "small bd-submit-hint");
  submitHint.id = "bd-submit-hint";
  submit.setAttribute("aria-describedby", "bd-submit-hint");
  submitRow.appendChild(submit);
  submitRow.appendChild(submitHint);
  p2.appendChild(submitRow);

  var cashier = el("p", "bd-cashier");
  cashier.hidden = true;
  p2.appendChild(cashier);

  /* Шаг 3 */
  var p3 = el("div", "bd-panel bd-result");
  p3.hidden = true;
  p3.setAttribute("role", "group");
  p3.setAttribute("aria-labelledby", "bd-h3");
  var h3 = el("h3", "display bd-step", "Чек");
  h3.id = "bd-h3";
  h3.tabIndex = -1;
  p3.appendChild(h3);

  var res = el("div", "bd-res");
  var nameField = el("div", "field bd-name");
  var nameLabel = el("label", null, "Как подписать чек?");
  nameLabel.setAttribute("for", "bd-name-input");
  var nameInput = el("input");
  nameInput.id = "bd-name-input";
  nameInput.type = "text";
  nameInput.maxLength = 30;
  nameInput.autocomplete = "off";
  nameField.appendChild(nameLabel);
  nameField.appendChild(nameInput);

  var slip = el("div", "slip bd-slip");
  slip.appendChild(el("h4", "slip-title", "Мой первый бюджет"));
  var slipWho = el("p", "bd-slip-who");
  var slipDate = el("p", "small bd-slip-date");
  slip.appendChild(slipWho);
  slip.appendChild(slipDate);
  var slipLines = el("div", "bd-lines");
  slip.appendChild(slipLines);
  var slipTotal = el("div", "line bd-total");
  slipTotal.appendChild(el("span", null, "Итого"));
  slipTotal.appendChild(el("span", "lead-dots"));
  var slipTotalVal = el("span", "val");
  slipTotal.appendChild(slipTotalVal);
  slip.appendChild(slipTotal);
  var stampWrap = el("div", "bd-stamp-wrap");
  var stamp = el("div", "stamp");
  var stampIn = el("span", null, "Выдано");
  stampIn.appendChild(el("small", null, "первая зарплата"));
  stamp.appendChild(stampIn);
  stampWrap.appendChild(stamp);
  slip.appendChild(stampWrap);
  slip.appendChild(el("p", "small bd-foot", FOOT));
  slip.appendChild(el("p", "small bd-game", NOTE));

  res.appendChild(nameField);
  res.appendChild(slip);
  p3.appendChild(res);

  var actions = el("div", "bd-actions");
  var saveBtn = el("button", "btn", "Сохранить чек картинкой");
  saveBtn.type = "button";
  var again = el("button", "btn btn-ghost", "Разложить заново");
  again.type = "button";
  actions.appendChild(saveBtn);
  actions.appendChild(again);
  p3.appendChild(actions);
  var saveStatus = el("p", "small bd-status");
  saveStatus.setAttribute("aria-live", "polite");
  p3.appendChild(saveStatus);

  root.appendChild(live);
  root.appendChild(p1);
  root.appendChild(p2);
  root.appendChild(p3);

  /* ── шаг 1: логика ── */
  var pending = 0; // выбранная, но не принятая сумма

  function setPending(n, fromCustom) {
    pending = n;
    envNum.textContent = n ? fmt(n) : "—";
    go.disabled = !n;
    chipEls.forEach(function (c) {
      c.setAttribute("aria-pressed", String(!fromCustom && n === Number(c.dataset.amount)));
    });
    customChip.setAttribute("aria-pressed", String(!!fromCustom));
  }

  chipEls.forEach(function (c) {
    c.addEventListener("click", function () {
      customBox.hidden = true;
      state.custom = false;
      setPending(Number(c.dataset.amount), false);
    });
  });

  function validateCustom() {
    var raw = customInput.value.replace(/\D/g, "");
    if (raw !== customInput.value) customInput.value = raw;
    var n = raw ? parseInt(raw, 10) : 0;
    var msg;
    var bad = false;
    if (!raw) {
      msg = "Впиши сумму от 5 000 до 1 000 000. Только цифры.";
    } else if (n < MIN) {
      msg = "Маловато для игры. Нужно хотя бы 5 000.";
      bad = true;
    } else if (n > MAX) {
      msg = "Многовато даже для игры. Максимум 1 000 000.";
      bad = true;
    } else {
      var r = roundK(n);
      msg = r === n ? "Подходит." : "Округлим до " + rub(r) + ".";
      n = r;
    }
    customHint.textContent = msg;
    customHint.classList.toggle("bd-bad", bad);
    customInput.setAttribute("aria-invalid", String(bad));
    setPending(bad || !raw ? 0 : n, true);
  }

  customChip.addEventListener("click", function () {
    customBox.hidden = false;
    state.custom = true;
    validateCustom();
    customInput.focus();
  });
  customInput.addEventListener("input", validateCustom);
  customInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !go.disabled) go.click();
  });

  go.addEventListener("click", function () {
    if (!pending) return;
    if (pending !== state.salary) {
      K.windows.forEach(function (w) { state.alloc[w.id] = 0; });
      state.restored = false;
    }
    state.salary = pending;
    state.submitted = false;
    showStep(2);
    renderAlloc();
    save();
    live.textContent = "Конверт взят: " + rub(state.salary) + ". Раскладывай по четырём окнам.";
    h2.tabIndex = -1;
    h2.focus({ preventScroll: true });
    p2.scrollIntoView({ block: "start", behavior: "smooth" });
  });

  change.addEventListener("click", function () {
    showStep(1);
    syncStep1();
    chipEls[0].focus({ preventScroll: true });
  });

  function syncStep1() {
    var isPreset = K.salaries.some(function (s) { return s.amount === state.salary; });
    if (state.salary && !isPreset) {
      customBox.hidden = false;
      customInput.value = String(state.salary);
      validateCustom();
    } else {
      customBox.hidden = true;
      setPending(state.salary || 0, false);
    }
  }

  /* ── шаг 2: логика ── */
  var liveTimer = 0;
  function announce(text) {
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function () { live.textContent = text; }, 500);
  }

  function setAlloc(id, value) {
    var others = spent() - state.alloc[id];
    var v = Math.max(0, Math.min(roundK(value), state.salary - others));
    var changed = v !== state.alloc[id];
    state.alloc[id] = v;
    if (changed && state.submitted) {
      state.submitted = false;
      p3.hidden = true;
      cashier.hidden = true;
    }
    renderAlloc();
    save();
    var w = K.windows.filter(function (x) { return x.id === id; })[0];
    announce(w.name + ": " + rub(v) + ". Не разложено: " + rub(left()) + ".");
  }

  function renderAlloc() {
    var free = left();
    var summary = [];
    K.windows.forEach(function (w) {
      var c = cards[w.id];
      var v = state.alloc[w.id];
      c.range.max = state.salary;
      c.range.value = v;
      c.range.style.setProperty("--pct", state.salary ? (v / state.salary) * 100 + "%" : "0%");
      c.range.setAttribute("aria-valuetext", rub(v));
      c.amt.textContent = rub(v);
      c.minus.disabled = v <= 0;
      c.plus.disabled = free <= 0;
      var pct = state.salary ? (v / state.salary) * 100 : 0;
      segs[w.id].style.width = pct + "%";
      segs[w.id].classList.toggle("bd-seg-show", pct >= 22);
      legendVals[w.id].textContent = rub(v);
      summary.push((SHORT[w.id] || w.name) + " " + rub(v));
      if (!state.submitted) c.ask.hidden = true;
    });
    var fp = state.salary ? (free / state.salary) * 100 : 0;
    segFree.style.width = fp + "%";
    freeVal.textContent = rub(free);
    leftNum.textContent = rub(free);
    leftBox.classList.toggle("bd-done", free === 0);
    bar.setAttribute("aria-label", "Раскладка: " + summary.join(", ") + ". Не разложено " + rub(free) + ".");
    env2Num.textContent = fmt(state.salary);
    submit.disabled = free !== 0;
    submitHint.textContent = free === 0
      ? "Всё разложено. Можно нести в кассу."
      : "Кнопка включится, когда разложишь всё до рубля.";
    restoredNote.hidden = !state.restored;
  }

  /* вопросы кассира */
  function questionsFor() {
    var out = [];
    K.windows.forEach(function (w) {
      var v = state.alloc[w.id];
      if (v === 0 || (w.id === "want" && v * 2 > state.salary)) out.push(w);
    });
    return out;
  }

  submit.addEventListener("click", function () {
    if (left() !== 0) return;
    state.submitted = true;
    state.restored = false;
    restoredNote.hidden = true;
    var qs = questionsFor();
    K.windows.forEach(function (w) {
      var c = cards[w.id];
      var q = qs.indexOf(w) >= 0;
      c.ask.hidden = !q;
      if (q) c.askText.textContent = w.question;
    });
    cashier.hidden = false;
    var words = ["", "один вопрос", "два вопроса", "три вопроса", "четыре вопроса"];
    cashier.textContent = qs.length
      ? "Кассир задал " + words[qs.length] + " — синими чернилами у окон. Это не приговор, просто вопросы."
      : "Кассир молча поставил штамп: вопросов к раскладке нет.";
    buildSlip();
    p3.hidden = false;
    live.textContent = cashier.textContent + " Чек готов.";
    h3.focus({ preventScroll: true });
    p3.scrollIntoView({ block: "start", behavior: "smooth" });
  });

  /* ── шаг 3: чек ── */
  function buildSlip() {
    nameInput.value = state.name;
    slipWho.textContent = state.name;
    slipDate.textContent = todayRu();
    slipLines.textContent = "";
    K.windows.forEach(function (w) {
      var l = el("div", "line");
      l.appendChild(el("span", null, w.name));
      l.appendChild(el("span", "lead-dots"));
      l.appendChild(el("span", "val", rub(state.alloc[w.id])));
      slipLines.appendChild(l);
    });
    slipTotalVal.textContent = rub(state.salary);
  }

  nameInput.addEventListener("input", function () {
    var v = nameInput.value.trim();
    state.name = v || DEFAULT_NAME;
    slipWho.textContent = state.name;
    save();
  });

  again.addEventListener("click", function () {
    K.windows.forEach(function (w) { state.alloc[w.id] = 0; });
    state.submitted = false;
    state.restored = false;
    p3.hidden = true;
    cashier.hidden = true;
    renderAlloc();
    save();
    live.textContent = "Окна пустые. Раскладывай заново.";
    p2.scrollIntoView({ block: "start", behavior: "smooth" });
    cards[K.windows[0].id].range.focus({ preventScroll: true });
  });

  /* ── чек в canvas ── */
  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function fitText(ctx, text, maxW, font, size) {
    var s = size;
    do {
      ctx.font = font.replace("{s}", s);
      s -= 2;
    } while (ctx.measureText(text).width > maxW && s > 14);
    return text;
  }

  function wrap(ctx, text, maxW) {
    var words = text.split(" ");
    var lines = [];
    var cur = "";
    words.forEach(function (w) {
      var t = cur ? cur + " " + w : w;
      if (ctx.measureText(t).width > maxW && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = t;
      }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  function paintCanvas(H) {
    var W = 720;
    var S = 2;
    var Z = 14;
    var lineH = 52;
    var cv = document.createElement("canvas");
    cv.width = W * S;
    cv.height = H * S;
    var ctx = cv.getContext("2d");
    ctx.scale(S, S);

    var cPaper = cssVar("--paper");
    var cSlip = cssVar("--slip");
    var cBlack = cssVar("--black");
    var cGrey = cssVar("--grey");
    var cRule = cssVar("--rule");
    var cStamp = cssVar("--stamp");
    var fDisplay = cssVar("--display") || "Oswald, sans-serif";
    var fText = cssVar("--font") || "sans-serif";

    ctx.fillStyle = cPaper;
    ctx.fillRect(0, 0, W, H);

    var x0 = 24;
    var x1 = W - 24;
    var y0 = 24;
    var y1 = H - 24;
    ctx.save();
    ctx.shadowColor = "rgba(20,20,20,0.18)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = cSlip;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + Z);
    var x;
    for (x = x0; x < x1; x += Z * 2) {
      ctx.lineTo(x + Z, y0);
      ctx.lineTo(Math.min(x + Z * 2, x1), y0 + Z);
    }
    ctx.lineTo(x1, y1 - Z);
    for (x = x1; x > x0; x -= Z * 2) {
      ctx.lineTo(x - Z, y1);
      ctx.lineTo(Math.max(x - Z * 2, x0), y1 - Z);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    var innerL = x0 + 36;
    var innerR = x1 - 36;
    var y = y0 + Z + 70;

    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = cBlack;
    ctx.textAlign = "left";
    ctx.font = "700 46px " + fDisplay;
    ctx.fillText("МОЙ ПЕРВЫЙ БЮДЖЕТ", innerL, y);
    y += 22;
    ctx.strokeStyle = cBlack;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.moveTo(innerL, y);
    ctx.lineTo(innerR, y);
    ctx.stroke();
    ctx.setLineDash([]);

    y += 56;
    ctx.fillStyle = cBlack;
    fitText(ctx, state.name, innerR - innerL, "500 {s}px " + fText, 32);
    ctx.fillText(state.name, innerL, y);
    y += 40;
    ctx.fillStyle = cGrey;
    ctx.font = "400 24px " + fText;
    ctx.fillText(todayRu(), innerL, y);
    y += 56;

    K.windows.forEach(function (w) {
      var val = rub(state.alloc[w.id]);
      ctx.fillStyle = cBlack;
      ctx.textAlign = "left";
      ctx.font = "500 30px " + fText;
      ctx.fillText(w.name, innerL, y);
      var nameW = ctx.measureText(w.name).width;
      ctx.textAlign = "right";
      ctx.fillText(val, innerR, y);
      var valW = ctx.measureText(val).width;
      ctx.strokeStyle = cRule;
      ctx.lineWidth = 3;
      ctx.setLineDash([2, 7]);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(innerL + nameW + 12, y - 6);
      ctx.lineTo(innerR - valW - 12, y - 6);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineCap = "butt";
      y += lineH;
    });

    y += 4;
    ctx.strokeStyle = cBlack;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(innerL, y);
    ctx.lineTo(innerR, y);
    ctx.stroke();
    y += 52;
    ctx.fillStyle = cBlack;
    ctx.textAlign = "left";
    ctx.font = "700 38px " + fDisplay;
    ctx.fillText("ИТОГО", innerL, y);
    ctx.textAlign = "right";
    ctx.font = "700 38px " + fText;
    ctx.fillText(rub(state.salary), innerR, y);

    var sx = innerR - 130;
    var sy = y + 100;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate((-6 * Math.PI) / 180);
    ctx.globalCompositeOperation = "multiply";
    ctx.strokeStyle = cStamp;
    ctx.fillStyle = cStamp;
    ctx.lineWidth = 5;
    ctx.strokeRect(-120, -52, 240, 104);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-111, -43, 222, 86);
    ctx.textAlign = "center";
    ctx.font = "700 40px " + fDisplay;
    ctx.fillText("ВЫДАНО", 0, 6);
    ctx.font = "500 18px " + fText;
    ctx.fillText("первая зарплата", 0, 32);
    ctx.restore();

    ctx.textAlign = "left";
    ctx.fillStyle = cGrey;
    ctx.font = "400 22px " + fText;
    var fy = sy + 100;
    wrap(ctx, FOOT, innerR - innerL).forEach(function (ln) {
      ctx.fillText(ln, innerL, fy);
      fy += 30;
    });
    ctx.font = "400 20px " + fText;
    ctx.fillText(NOTE, innerL, fy + 4);
    return { canvas: cv, endY: fy + 4 };
  }

  function makeCanvas() {
    /* проход 1 — измерить, проход 2 — нарисовать ленту ровно по высоте */
    var probe = paintCanvas(1400);
    var H = Math.ceil(probe.endY + 20 + 14 + 24 + 24);
    return paintCanvas(H).canvas;
  }

  function loadFonts() {
    var loads = [
      "700 40px Oswald",
      "500 30px \"Google Sans\"",
      "400 22px \"Google Sans\"",
      "700 38px \"Google Sans\""
    ].map(function (f) { return document.fonts.load(f, "МОЙ БЮДЖЕТ 0123 Выдано"); });
    return Promise.all(loads).then(function () { return document.fonts.ready; });
  }

  saveBtn.addEventListener("click", function () {
    saveBtn.disabled = true;
    saveStatus.textContent = "Рисуем чек…";
    var fontsReady = document.fonts && document.fonts.ready
      ? loadFonts().catch(function () {})
      : Promise.resolve();
    fontsReady.then(function () {
      var cv = makeCanvas();
      cv.toBlob(function (blob) {
        saveBtn.disabled = false;
        if (!blob) {
          saveStatus.textContent = "Не вышло нарисовать чек. Можно сделать скриншот.";
          return;
        }
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "moy-pervyy-byudzhet.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        saveStatus.textContent = "Чек сохранён картинкой: moy-pervyy-byudzhet.png";
      }, "image/png");
    });
  });

  /* ── показ шагов ── */
  function showStep(n) {
    p1.hidden = n !== 1;
    p2.hidden = n < 2;
    if (n === 1) p3.hidden = true;
  }

  /* ── старт ── */
  restore();
  if (state.restored) {
    showStep(2);
    renderAlloc();
    nameInput.value = state.name;
  } else {
    showStep(1);
    setPending(0, false);
  }
  syncStep1();
  if (state.restored) p1.hidden = true;
})();
