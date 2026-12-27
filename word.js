/* ذكاء — كلمة اليوم */
(function () {
  "use strict";
  var Z = window.Zaka, $ = Z.$, el = Z.el;

  function norm(s) {
    return (s || "")
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
      .replace(/\u0649/g, "\u064A")
      .replace(/\u0624/g, "\u0648")
      .replace(/\u0626/g, "\u064A")
      .replace(/\s+/g, "");
  }
  var AR = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function toAr(n) { return String(n).replace(/\d/g, function (d) { return AR[+d]; }); }

  var RAW = (window.WORDS || []).filter(function (w) { return norm(w).length === 5; });
  var ANSWERS = RAW.map(norm);
  var DAY = Z.dayNumber();
  var IDX = ((DAY % ANSWERS.length) + ANSWERS.length) % ANSWERS.length;
  var ANSWER = ANSWERS[IDX];
  var ANSWER_TXT = RAW[IDX];
  var MAX = 6;

  var KEY_ROWS = [
    ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج"],
    ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك"],
    ["ظ", "ط", "ذ", "د", "ز", "ر", "و", "ة", "ء"]
  ];

  var state = load();
  var boardEl, kbEl, hintEl, shareBtn;

  function load() {
    var saved = Z.store.get("word", null);
    var today = Z.dayKey();
    if (!saved || saved.day !== today) {
      return { day: today, guesses: [], status: "playing" };
    }
    saved.guesses = (saved.guesses || []).map(norm).filter(function (g) { return g.length === 5; });
    if (!saved.status) saved.status = "playing";
    return saved;
  }
  function save() { Z.store.set("word", state); }

  function stats() {
    return Z.store.get("wordStats", { played: 0, wins: 0, streak: 0, max: 0, dist: [0, 0, 0, 0, 0, 0], last: null });
  }
  function bumpStats(won, row) {
    var s = stats();
    s.played += 1;
    if (won) {
      s.wins += 1;
      s.dist[Math.min(row, 5)] += 1;
      var yesterday = Z.dayKey(new Date(Date.now() - 86400000));
      s.streak = (s.last === yesterday) ? (s.streak + 1) : 1;
      s.max = Math.max(s.max, s.streak);
      s.last = state.day;
    } else {
      s.streak = 0;
      s.last = state.day;
    }
    Z.store.set("wordStats", s);
  }

  function feedback(guess, answer) {
    var out = new Array(5).fill("no");
    var left = {};
    for (var i = 0; i < 5; i++) {
      if (guess[i] === answer[i]) out[i] = "ok";
      else left[answer[i]] = (left[answer[i]] || 0) + 1;
    }
    for (var j = 0; j < 5; j++) {
      if (out[j] === "ok") continue;
      var c = guess[j];
      if (left[c] > 0) { out[j] = "near"; left[c] -= 1; }
    }
    return out;
  }

  function build() {
    boardEl = $("#wordBoard");
    kbEl = $("#wordKb");
    hintEl = $("#wordHint");
    shareBtn = $("#wordShareBtn");

    boardEl.innerHTML = "";
    for (var r = 0; r < MAX; r++) {
      var row = el("div", "brow");
      row.setAttribute("role", "row");
      for (var c = 0; c < 5; c++) {
        var t = el("div", "tile");
        t.setAttribute("role", "gridcell");
        row.appendChild(t);
      }
      boardEl.appendChild(row);
    }

    kbEl.innerHTML = "";
    KEY_ROWS.forEach(function (keys, i) {
      var row = el("div", "krow");
      keys.forEach(function (k) {
        var b = el("button", "key", k);
        b.type = "button";
        b.setAttribute("data-key", k);
        b.setAttribute("aria-label", "حرف " + k);
        row.appendChild(b);
      });
      if (i === 2) {
        var del = el("button", "key wide", "مسح");
        del.type = "button";
        del.setAttribute("data-key", "DEL");
        del.setAttribute("aria-label", "مسح حرف");
        row.appendChild(del);
      }
      kbEl.appendChild(row);
    });
    var enter = el("button", "btn wide", "تخمين");
    enter.type = "button";
    enter.setAttribute("data-key", "ENTER");
    enter.style.marginTop = "8px";
    kbEl.appendChild(enter);

    kbEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-key]");
      if (b) press(b.getAttribute("data-key"));
    });
    shareBtn.addEventListener("click", share);
    $("#wordStatsBtn").addEventListener("click", showStats);

    document.addEventListener("keydown", function (e) {
      if ($("#view-word").hidden) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Enter") { e.preventDefault(); press("ENTER"); }
      else if (e.key === "Backspace") { e.preventDefault(); press("DEL"); }
      else if (e.key.length === 1) {
        var ch = norm(e.key);
        if (ch.length === 1 && /[\u0621-\u064A]/.test(ch)) { e.preventDefault(); press(ch); }
      }
    });
  }

  function current() {
    return state.guesses.length < MAX && state.status === "playing" ? (state.typing || "") : "";
  }

  function render() {
    var rows = boardEl.children;
    for (var r = 0; r < MAX; r++) {
      var guess = state.guesses[r];
      var typing = (r === state.guesses.length) ? current() : "";
      for (var c = 0; c < 5; c++) {
        var tile = rows[r].children[c];
        var ch = guess ? guess[c] : (typing[c] || "");
        tile.textContent = ch || "";
        tile.className = "tile" + (ch ? " filled" : "");
        if (guess) {
          var fb = feedback(guess, ANSWER);
          tile.classList.add(fb[c]);
        }
      }
    }
    paintKeyboard();
    updateFoot();
  }

  function paintKeyboard() {
    var rank = { no: 0, near: 1, ok: 2 };
    var best = {};
    state.guesses.forEach(function (g) {
      var fb = feedback(g, ANSWER);
      for (var i = 0; i < 5; i++) {
        var k = g[i], v = fb[i];
        if (!best[k] || rank[v] > rank[best[k]]) best[k] = v;
      }
    });
    Array.prototype.forEach.call(kbEl.querySelectorAll("[data-key]"), function (b) {
      var k = b.getAttribute("data-key");
      b.classList.remove("ok", "near", "no");
      if (best[k]) b.classList.add(best[k]);
    });
  }

  function updateFoot() {
    var done = state.status !== "playing";
    shareBtn.hidden = !done;
    if (!done) {
      var left = MAX - state.guesses.length;
      hintEl.textContent = "فاضل " + toAr(left) + (left === 1 ? " محاولة" : " محاولات") + ". الحرف الأخضر في مكانه، والأصفر في الكلمة بس مش في مكانه.";
    } else {
      var next = new Date(); next.setHours(24, 0, 0, 0);
      var hrs = Math.max(1, Math.round((next - new Date()) / 3600000));
      hintEl.textContent = state.status === "won"
        ? "خلصت النهاردة. الكلمة الجديدة بعد " + toAr(hrs) + " ساعة."
        : "الكلمة كانت «" + ANSWER_TXT + "». الجديدة بعد " + toAr(hrs) + " ساعة.";
    }
  }

  function press(k) {
    if (state.status !== "playing") {
      if (k === "ENTER") { Z.toast("الكلمة خلصت النهاردة"); }
      return;
    }
    if (k === "DEL") {
      state.typing = (state.typing || "").slice(0, -1);
      render();
      return;
    }
    if (k === "ENTER") { submit(); return; }
    if ((state.typing || "").length >= 5) return;
    state.typing = (state.typing || "") + k;
    Z.haptic(6);
    render();
  }

  function submit() {
    var g = state.typing || "";
    if (g.length < 5) {
      boardEl.classList.add("shake");
      setTimeout(function () { boardEl.classList.remove("shake"); }, 420);
      Z.toast("الكلمة خمس حروف");
      return;
    }
    state.guesses.push(g);
    state.typing = "";
    var row = state.guesses.length - 1;
    var won = g === ANSWER;
    if (won) state.status = "won";
    else if (state.guesses.length >= MAX) state.status = "lost";
    save();

    var fb = feedback(g, ANSWER);
    var tiles = boardEl.children[row].children;
    for (var i = 0; i < 5; i++) {
      (function (i) {
        var tile = tiles[i];
        tile.textContent = g[i];
        tile.className = "tile filled reveal";
        tile.style.animationDelay = (i * 170) + "ms";
        setTimeout(function () {
          tile.classList.remove("reveal");
          tile.classList.add(fb[i]);
          Z.haptic(6);
        }, i * 170 + 210);
      })(i);
    }
    paintKeyboard();
    var wait = 5 * 170 + 320;
    setTimeout(function () {
      render();
      if (won) {
        Z.haptic([18, 60, 18]);
        finishSheet(true, row);
        bumpStats(true, row);
      } else if (state.status === "lost") {
        finishSheet(false, row);
        bumpStats(false, row);
      }
    }, wait);
  }

  function shareText() {
    var d = new Date();
    var marks = { ok: "🟩", near: "🟨", no: "⬛" };
    var grid = state.guesses.map(function (g) {
      return feedback(g, ANSWER).map(function (f) { return marks[f]; }).join("");
    }).join("\n");
    var score = state.status === "won" ? toAr(state.guesses.length) : "X";
    return "ذكاء · كلمة اليوم " + toAr(d.getDate()) + "/" + toAr(d.getMonth() + 1) + "\n" +
      grid + "\n" + score + "/" + toAr(MAX) + "\n" + location.origin + location.pathname;
  }

  function share() {
    var text = shareText();
    if (navigator.share) {
      navigator.share({ text: text }).catch(function () {});
    } else {
      copy(text);
    }
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { Z.toast("النتيجة اتنسخت"); },
        function () { fallbackCopy(text); });
    } else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    var ta = el("textarea");
    ta.value = text;
    ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); Z.toast("النتيجة اتنسخت"); }
    catch (e) { Z.toast("مقدرتش أنسخ، خد لقطة شاشة"); }
    document.body.removeChild(ta);
  }

  function finishSheet(won, row) {
    var s = stats();
    var html = "";
    if (won) {
      html += '<div class="big">🎉</div><h3>' + (row === 0 ? "من أول مرة!" : "برافو!") + "</h3>" +
        "<p>حلّيتها في " + toAr(row + 1) + " من " + toAr(MAX) + " محاولات.</p>";
    } else {
      html += '<div class="big">🙂</div><h3>النهاردة لأ</h3>' +
        "<p>الكلمة كانت <b>«" + ANSWER_TXT + "»</b>. بكرة واحدة جديدة.</p>";
    }
    html += '<div class="stats">' +
      "<div><b>" + toAr(s.played) + "</b><small>لعبت</small></div>" +
      "<div><b>" + toAr(s.played ? Math.round((s.wins / s.played) * 100) : 0) + "٪</b><small>كسبت</small></div>" +
      "<div><b>" + toAr(s.streak) + "</b><small>متتالية</small></div>" +
      "<div><b>" + toAr(s.max) + "</b><small>أطول متتالية</small></div>" +
      "</div>" +
      '<div class="actions">' +
      '<button class="btn wide" data-share>شارك النتيجة</button>' +
      '<button class="btn ghost wide" data-close>تمام</button>' +
      "</div>";
    Z.openSheet(html);
    var b = document.querySelector("#sheetPanel [data-share]");
    if (b) b.addEventListener("click", function () { share(); });
  }

  function showStats() {
    var s = stats();
    var max = Math.max.apply(null, s.dist.concat([1]));
    var bars = s.dist.map(function (n, i) {
      var w = Math.max(8, Math.round((n / max) * 100));
      return '<div style="display:flex;align-items:center;gap:8px;margin:3px 0">' +
        '<span style="width:14px;font-weight:800">' + toAr(i + 1) + "</span>" +
        '<span style="flex:1;background:var(--bg2);border-radius:6px;overflow:hidden;height:20px">' +
        '<span style="display:block;height:100%;width:' + w + "%;background:var(--accent)\"></span></span>" +
        '<span style="width:22px;color:var(--muted);font-size:13px">' + toAr(n) + "</span></div>";
    }).join("");
    Z.openSheet("<h3>إحصائياتي</h3><p>كلمة اليوم</p>" +
      '<div class="stats">' +
      "<div><b>" + toAr(s.played) + "</b><small>لعبت</small></div>" +
      "<div><b>" + toAr(s.played ? Math.round((s.wins / s.played) * 100) : 0) + "٪</b><small>كسبت</small></div>" +
      "<div><b>" + toAr(s.streak) + "</b><small>متتالية</small></div>" +
      "<div><b>" + toAr(s.max) + "</b><small>أطول متتالية</small></div>" +
      "</div>" + bars +
      '<div class="actions" style="margin-top:14px"><button class="btn wide" data-close>تمام</button></div>');
  }

  Z.register("word", {
    onShow: function () {
      if (state.day !== Z.dayKey()) { state = load(); }
      var d = new Date();
      var days = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
      var months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
      $("#wordDate").textContent = days[d.getDay()] + " " + toAr(d.getDate()) + " " + months[d.getMonth()];
      render();
    },
    summary: function () {
      if (state.status === "won") return { done: true, text: "اتحلت في " + toAr(state.guesses.length) + " محاولات" };
      if (state.status === "lost") return { done: true, text: "الكلمة فاتت النهاردة" };
      return { done: false, text: "محاولة " + toAr(state.guesses.length + 1) + " من " + toAr(MAX) };
    },
    _test: { feedback: feedback, norm: norm, answer: ANSWER, state: state, press: press }
  });

  build();

  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__answer = ANSWER;
    window.__wordTest = { feedback: feedback, press: press, state: state, shareText: shareText, norm: norm };
  }
})();
