(function () {
  "use strict";
  var root = document.getElementById("program-app");
  var K = window.KASSA;
  if (!root || !K || !K.days) return;

  var WD = { "пн": "Понедельник", "вт": "Вторник", "ср": "Среда", "чт": "Четверг", "пт": "Пятница", "сб": "Суббота", "вс": "Воскресенье" };
  var TYPE = { open: "Открытие", weekday: "Будний день", payday: "День зарплаты", close: "Закрытие" };
  var PLACE = "Хлебозавод №9, Новодмитровская ул., 1, «Котельная»";
  var INTERACTIVE = "Интерактив весь день: конверт, четыре окна, чек «Мой первый бюджет»";

  var selected = 0;
  for (var i = 0; i < K.days.length; i++) if (K.days[i].d === 2) selected = i;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function hoursOf(day) {
    if (day.type === "open") return "18:00–20:30";
    if (day.type === "payday") return K.hours.weekend;
    return K.hours.weekday;
  }
  function paydayNo(day) { return day.series; }
  function titleOf(day) {
    return WD[day.wd] + ", " + day.d + " апреля — " + (day.type === "payday" ? "День зарплаты №" + paydayNo(day) : TYPE[day.type]);
  }

  /* ── разметка ── */
  var strip = el("div", "pg-strip");
  strip.setAttribute("role", "group");
  strip.setAttribute("aria-label", "Дни программы, 2–16 апреля 2027");
  var btns = K.days.map(function (day, idx) {
    var b = el("button", "pg-day pg-" + day.type);
    b.type = "button";
    b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", WD[day.wd] + ", " + day.d + " апреля, " + TYPE[day.type].toLowerCase());
    b.appendChild(el("span", "pg-num", String(day.d)));
    b.appendChild(el("span", "pg-wd", day.wd));
    b.addEventListener("click", function () { select(idx, false); });
    b.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var n = Math.max(0, Math.min(K.days.length - 1, selected + (e.key === "ArrowRight" ? 1 : -1)));
        select(n, true);
      }
    });
    strip.appendChild(b);
    return b;
  });

  var scroller = el("div", "pg-scroll");
  scroller.appendChild(strip);

  var legend = el("ul", "pg-legend small");
  [["open", "Открытие и закрытие"], ["payday", "День зарплаты"], ["weekday", "Будни"]].forEach(function (x) {
    var li = el("li");
    li.appendChild(el("i", "pg-sw pg-" + x[0]));
    li.appendChild(document.createTextNode(x[1]));
    legend.appendChild(li);
  });

  var card = el("div", "slip pg-card");
  card.setAttribute("aria-live", "polite");
  card.setAttribute("aria-atomic", "true");

  root.textContent = "";
  root.classList.add("pg");
  root.appendChild(scroller);
  root.appendChild(legend);
  root.appendChild(card);

  /* ── карточка ── */
  function render() {
    var day = K.days[selected];
    card.textContent = "";
    card.appendChild(el("h3", "slip-title", titleOf(day)));
    var hl = el("div", "line");
    hl.appendChild(el("span", null, "Часы работы"));
    hl.appendChild(el("span", "lead-dots"));
    hl.appendChild(el("span", "val", hoursOf(day)));
    card.appendChild(hl);

    var body = el("div", "pg-body");
    if (day.type === "open") {
      var tl = el("ol", "pg-timeline");
      K.opening.forEach(function (r) {
        var li = el("li");
        li.appendChild(el("span", "pg-time display", r[0]));
        li.appendChild(el("span", "pg-what", r[1]));
        tl.appendChild(li);
      });
      body.appendChild(tl);
    } else if (day.type === "weekday") {
      body.appendChild(el("p", "pg-p", "Свободный проход с 15:00."));
      var lec = el("div", "pg-event");
      lec.appendChild(el("span", "pg-time display", "19:00"));
      var t = el("div", "pg-what");
      t.appendChild(el("b", null, "Лекция Т—Ж: "));
      t.appendChild(document.createTextNode(K.lectures[day.lecture]));
      t.appendChild(el("div", "small", "40 минут и вопросы из зала"));
      lec.appendChild(t);
      body.appendChild(lec);
    } else if (day.type === "payday") {
      body.appendChild(el("p", "pg-p", "День зарплаты №" + paydayNo(day)));
      var ul = el("ul", "pg-list");
      K.masterclasses[day.series].forEach(function (m) { ul.appendChild(el("li", null, m)); });
      ul.appendChild(el("li", null, "19:00 · Стендап про первую работу"));
      body.appendChild(ul);
      body.appendChild(el("p", "pg-p", "Консультанты на кассе весь день."));
    } else {
      body.appendChild(el("p", "pg-p", K.closing));
      var st = el("div", "stamp");
      var sp = el("span", null, "Итоги");
      st.appendChild(sp);
      body.appendChild(st);
    }
    card.appendChild(body);
    card.appendChild(el("p", "pg-inter", INTERACTIVE));

    var cal = el("button", "btn pg-cal", "Добавить в календарь");
    cal.type = "button";
    cal.addEventListener("click", function () { downloadIcs(day); });
    card.appendChild(cal);
  }

  /* ── выбор ── */
  function select(idx, focus) {
    selected = idx;
    btns.forEach(function (b, i) {
      b.setAttribute("aria-pressed", i === idx ? "true" : "false");
      b.tabIndex = i === idx ? 0 : -1;
    });
    if (focus) btns[idx].focus({ preventScroll: true });
    // прокрутка только внутри полосы, не страницы
    var b = btns[idx];
    var left = b.offsetLeft - (scroller.clientWidth - b.offsetWidth) / 2;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (scroller.scrollTo) scroller.scrollTo({ left: Math.max(0, left), behavior: reduce || !focus && !card.firstChild ? "auto" : "smooth" });
    else scroller.scrollLeft = left;
    render();
  }

  /* ── .ics ── */
  function icsEscape(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  function fold(line) {
    var out = [], s = line;
    while (s.length > 73) { out.push(s.slice(0, 73)); s = " " + s.slice(73); }
    out.push(s);
    return out.join("\r\n");
  }
  function downloadIcs(day) {
    var h = hoursOf(day).split("–");
    var date = "202704" + pad(day.d);
    var s = date + "T" + h[0].replace(":", "") + "00";
    var e = date + "T" + h[1].replace(":", "") + "00";
    var now = new Date();
    var stamp = now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + "T" + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + "Z";
    var desc = [titleOf(day) + ". Часы работы: " + hoursOf(day) + "."];
    if (day.type === "open") desc.push("Открытие: " + K.opening.map(function (r) { return r[0] + " " + r[1]; }).join("; ") + ".");
    if (day.type === "weekday") desc.push("19:00 лекция Т—Ж: " + K.lectures[day.lecture] + ".");
    if (day.type === "payday") desc.push("Мастер-классы: " + K.masterclasses[day.series].join("; ") + "; 19:00 · Стендап про первую работу.");
    if (day.type === "close") desc.push(K.closing);
    desc.push(INTERACTIVE + ".");
    desc.push("Учебный проект: мероприятие придумано для задания.");
    var lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Kassa 1//Program//RU", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VTIMEZONE", "TZID:Europe/Moscow",
      "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0300", "TZOFFSETTO:+0300", "TZNAME:MSK", "END:STANDARD",
      "END:VTIMEZONE",
      "BEGIN:VEVENT",
      "UID:kassa1-2027-04-" + pad(day.d) + "@kassa1.example",
      "DTSTAMP:" + stamp,
      "DTSTART;TZID=Europe/Moscow:" + s,
      "DTEND;TZID=Europe/Moscow:" + e,
      "SUMMARY:" + icsEscape("Касса №1 — " + (day.type === "payday" ? "День зарплаты №" + paydayNo(day) : TYPE[day.type])),
      "LOCATION:" + icsEscape(PLACE),
      "DESCRIPTION:" + icsEscape(desc.join("\n")),
      "END:VEVENT", "END:VCALENDAR"
    ];
    var blob = new Blob([lines.map(fold).join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "kassa1-2027-04-" + pad(day.d) + ".ics";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  select(selected, false);
})();
