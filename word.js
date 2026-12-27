/* ذكاء — كلمات: كلمة اليوم + مسار مراحل */
(function () {
  "use strict";
  var Z = window.Zaka, $ = Z.$, el = Z.el, L = window.Zaka.Levels;

  function norm(s) {
    return (s || "").replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
      .replace(/\u0649/g, "\u064A").replace(/\u0624/g, "\u0648")
      .replace(/\u0626/g, "\u064A").replace(/\s+/g, "");
  }
  var AR = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function toAr(n) { return String(n).replace(/\d/g, function (d) { return AR[+d]; }); }

  var RAW = (window.WORDS || []).filter(function (w) { return norm(w).length === 5; });
  var ANSWERS = RAW.map(norm);
  var DAY = Z.dayNumber();
  var IDX = ((DAY % ANSWERS.length) + ANSWERS.length) % ANSWERS.length;

  var KEY_ROWS = [
    ["ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح", "ج"],
    ["ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك"],
    ["ظ", "ط", "ذ", "د", "ز", "ر", "و", "ة", "ء"]
  ];

  var mode = "daily";
  var session = null;
  var boardEl, kbEl, hintEl, shareBtn, statsBtn, titleEl, dateEl;

  /* ---------- الجلسات ---------- */
  function dailySession() {
    var saved = Z.store.get("word", null);
    var today = Z.dayKey();
    var s;
    if (!saved || saved.day !== today) s = { day: today, guesses: [], status: "playing" };
    else {
      s = saved;
      s.guesses = (s.guesses || []).map(norm).filter(function (g) { return g.length === 5; });
      if (!s.status) s.status = "playing";
    }
    return {
      kind: "daily", answer: ANSWERS[IDX], answerTxt: RAW[IDX],
      guesses: s.guesses, typing: s.typing || "", status: s.status, max: 6, hint: null, raw: s
    };
  }

  function pathWord(level, stage) {
    var P = window.WORD_PATH;
    if (level === 1) return P.easy[stage % P.easy.length];
    if (level === 2) return P.med[stage % P.med.length];
    var pool = P.hard.concat(P.med);
    return pool[((level - 3) * 30 + stage) % pool.length];
  }
  function guessesFor(level) { return level <= 2 ? 6 : level === 3 ? 5 : 4; }

  function pathSession(level, stage) {
    var word = pathWord(level, stage);
    var key = level + ":" + stage;
    var saved = Z.store.get("wordPath", null);
    var s = (saved && saved.key === key) ? saved : { key: key, guesses: [], status: "playing" };
    s.guesses = (s.guesses || []).map(norm).filter(function (g) { return g.length === 5; });
    if (!s.status) s.status = "playing";
    return {
      kind: "path", level: level, stage: stage, answer: norm(word), answerTxt: word,
      guesses: s.guesses, typing: s.typing || "", status: s.status,
      max: guessesFor(level), hint: (level === 1 && stage < 10) ? norm(word)[0] : null, raw: s
    };
  }

  function saveSession() {
    if (!session) return;
    if (session.kind === "daily") {
      session.raw.guesses = session.guesses; session.raw.status = session.status; session.raw.day = Z.dayKey();
      Z.store.set("word", session.raw);
    } else {
      session.raw.guesses = session.guesses; session.raw.status = session.status;
      Z.store.set("wordPath", session.raw);
    }
  }

  /* ---------- إحصائيات اليوم ---------- */
  function stats() {
    return Z.store.get("wordStats", { played: 0, wins: 0, streak: 0, max: 0, dist: [0, 0, 0, 0, 0, 0], last: null });
  }
  function bumpStats(won, row) {
    var s = stats();
    s.played += 1;
    if (won) {
      s.wins += 1; s.dist[Math.min(row, 5)] += 1;
      var yesterday = Z.dayKey(new Date(Date.now() - 86400000));
      s.streak = (s.last === yesterday) ? s.streak + 1 : 1;
      s.max = Math.max(s.max, s.streak);
      s.last = Z.dayKey();
    } else { s.streak = 0; s.last = Z.dayKey(); }
    Z.store.set("wordStats", s);
  }

  function feedback(guess, answer) {
    var out = new Array(5).fill("no"), left = {};
    for (var i = 0; i < 5; i++) {
      if (guess[i] === answer[i]) out[i] = "ok";
      else left[answer[i]] = (left[answer[i]] || 0) + 1;
    }
    for (var j = 0; j < 5; j++) {
      if (out[j] === "ok") continue;
      if (left[guess[j]] > 0) { out[j] = "near"; left[guess[j]] -= 1; }
    }
    return out;
  }

  /* ---------- البناء ---------- */
  function build() {
    boardEl = $("#wordBoard"); kbEl = $("#wordKb"); hintEl = $("#wordHint");
    shareBtn = $("#wordShareBtn"); statsBtn = $("#wordStatsBtn");
    titleEl = $("#wordTitle"); dateEl = $("#wordDate");

    boardEl.innerHTML = "";
    for (var r = 0; r < 6; r++) {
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
        b.type = "button"; b.setAttribute("data-key", k); b.setAttribute("aria-label", "حرف " + k);
        row.appendChild(b);
      });
      if (i === 2) {
        var del = el("button", "key wide", "مسح");
        del.type = "button"; del.setAttribute("data-key", "DEL"); del.setAttribute("aria-label", "مسح حرف");
        row.appendChild(del);
      }
      kbEl.appendChild(row);
    });
    var enter = el("button", "btn wide", "تخمين");
    enter.type = "button"; enter.setAttribute("data-key", "ENTER"); enter.style.marginTop = "8px";
    kbEl.appendChild(enter);

    kbEl.addEventListener("click", function (e) {
      var b = e.target.closest("[data-key]");
      if (b) press(b.getAttribute("data-key"));
    });
    shareBtn.addEventListener("click", share);
    statsBtn.addEventListener("click", showStats);

    Array.prototype.forEach.call(document.querySelectorAll("#wordModes button"), function (b) {
      b.addEventListener("click", function () { setMode(b.getAttribute("data-mode")); });
    });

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

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    Array.prototype.forEach.call(document.querySelectorAll("#wordModes button"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === m));
    });
    if (m === "daily") session = dailySession();
    else {
      var g = L.get("word");
      var a = L.activeStage();
      var lvl = (a && a.game === "word") ? a.level : g.level;
      var st = (a && a.game === "word") ? a.stage : Math.min(g.cleared, 29);
      session = pathSession(lvl, st);
    }
    render();
  }

  function render() {
    if (!session) session = dailySession();
    if (session.kind === "daily") {
      titleEl.textContent = "كلمة اليوم";
      var d = new Date();
      var days = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
      var months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
      dateEl.textContent = days[d.getDay()] + " " + toAr(d.getDate()) + " " + months[d.getMonth()];
    } else {
      titleEl.textContent = "المسار";
      dateEl.textContent = "المستوى " + toAr(session.level) + " · مرحلة " + toAr(session.stage + 1) + " من " + toAr(30);
    }
    var rows = boardEl.children;
    for (var r = 0; r < 6; r++) {
      var guess = session.guesses[r];
      var typing = (r === session.guesses.length && session.status === "playing") ? session.typing : "";
      for (var c = 0; c < 5; c++) {
        var tile = rows[r].children[c];
        var ch = guess ? guess[c] : (typing[c] || "");
        tile.textContent = ch || "";
        tile.className = "tile" + (ch ? " filled" : "");
        if (guess) tile.classList.add(feedback(guess, session.answer)[c]);
      }
      rows[r].style.display = r < session.max ? "" : "none";
    }
    paintKeyboard();
    updateFoot();
  }

  function paintKeyboard() {
    var rank = { no: 0, near: 1, ok: 2 }, best = {};
    session.guesses.forEach(function (g) {
      var fb = feedback(g, session.answer);
      for (var i = 0; i < 5; i++) {
        if (!best[g[i]] || rank[fb[i]] > rank[best[g[i]]]) best[g[i]] = fb[i];
      }
    });
    Array.prototype.forEach.call(kbEl.querySelectorAll("[data-key]"), function (b) {
      var k = b.getAttribute("data-key");
      b.classList.remove("ok", "near", "no");
      if (best[k]) b.classList.add(best[k]);
    });
  }

  function updateFoot() {
    var done = session.status !== "playing";
    shareBtn.hidden = !(done && session.kind === "daily");
    statsBtn.hidden = session.kind !== "daily";
    if (done) {
      if (session.kind === "path") {
        hintEl.textContent = session.status === "won"
          ? "خلصت المرحلة. اللي بعدها مستنياك."
          : "الكلمة كانت «" + session.answerTxt + "». جرّب المرحلة تاني.";
      } else {
        var next = new Date(); next.setHours(24, 0, 0, 0);
        var hrs = Math.max(1, Math.round((next - new Date()) / 3600000));
        hintEl.textContent = session.status === "won"
          ? "خلصت النهاردة. الكلمة الجديدة بعد " + toAr(hrs) + " ساعة."
          : "الكلمة كانت «" + session.answerTxt + "». الجديدة بعد " + toAr(hrs) + " ساعة.";
      }
      return;
    }
    var left = session.max - session.guesses.length;
    var extra = session.hint ? " أول حرف: «" + session.hint + "»." : "";
    hintEl.textContent = "فاضل " + toAr(left) + (left === 1 ? " محاولة" : " محاولات") + "." + extra +
      " الأخضر في مكانه، والأصفر في الكلمة بس مش في مكانه.";
  }

  function press(k) {
    if (session.status !== "playing") {
      if (k === "ENTER") Z.toast("الكلمة خلصت");
      return;
    }
    if (k === "DEL") { session.typing = (session.typing || "").slice(0, -1); render(); return; }
    if (k === "ENTER") { submit(); return; }
    if ((session.typing || "").length >= 5) return;
    session.typing = (session.typing || "") + k;
    Z.haptic(6);
    render();
  }

  function submit() {
    var g = session.typing || "";
    if (g.length < 5) {
      boardEl.classList.add("shake");
      setTimeout(function () { boardEl.classList.remove("shake"); }, 420);
      Z.toast("الكلمة خمس حروف");
      return;
    }
    session.guesses.push(g);
    session.typing = "";
    var row = session.guesses.length - 1;
    var won = g === session.answer;
    if (won) session.status = "won";
    else if (session.guesses.length >= session.max) session.status = "lost";
    saveSession();

    var fb = feedback(g, session.answer);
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
    setTimeout(function () {
      render();
      if (won) { Z.haptic([18, 60, 18]); finishWin(row); }
      else if (session.status === "lost") finishLose();
    }, 5 * 170 + 320);
  }

  function starsFor(row) {
    var third = Math.ceil(session.max / 3);
    if (row + 1 <= third) return 3;
    if (row + 1 <= third * 2) return 2;
    return 1;
  }

  function finishWin(row) {
    if (session.kind === "daily") {
      bumpStats(true, row);
      var s = stats();
      Z.openSheet('<div class="big">🎉</div><h3>' + (row === 0 ? "من أول مرة!" : "برافو!") + "</h3>" +
        "<p>حلّيتها في " + toAr(row + 1) + " من " + toAr(session.max) + " محاولات.</p>" +
        '<div class="stats">' +
        "<div><b>" + toAr(s.played) + "</b><small>لعبت</small></div>" +
        "<div><b>" + toAr(s.played ? Math.round((s.wins / s.played) * 100) : 0) + "٪</b><small>كسبت</small></div>" +
        "<div><b>" + toAr(s.streak) + "</b><small>متتالية</small></div>" +
        "<div><b>" + toAr(s.max) + "</b><small>أطول متتالية</small></div>" +
        "</div>" +
        '<div class="actions"><button class="btn wide" data-share>شارك النتيجة</button>' +
        '<button class="btn ghost wide" data-close>تمام</button></div>');
      var b = document.querySelector("#sheetPanel [data-share]");
      if (b) b.addEventListener("click", share);
      return;
    }
    var st = starsFor(row);
    var res = L.clearStage("word", session.level, session.stage, st);
    Z.openSheet('<div class="big">🎉</div><h3>المرحلة خلصت</h3>' +
      "<p>الكلمة كانت «" + session.answerTxt + "» في " + toAr(row + 1) + " محاولات.</p>" +
      '<div class="stars">' + "★★★".slice(0, st) + "</div>" +
      '<div class="actions"><button class="btn wide" data-next>المرحلة اللي بعدها</button>' +
      '<button class="btn ghost wide" data-close>تمام</button></div>');
    var p = document.getElementById("sheetPanel");
    p.querySelector("[data-next]").addEventListener("click", function () {
      Z.closeSheet();
      if (res.levelUp) { L.levelDoneSheet("word", res.level - 1, res.level); return; }
      L.start("word", res.level, res.cleared);
    });
  }

  function finishLose() {
    if (session.kind === "daily") { bumpStats(false, 0); }
    Z.openSheet('<div class="big">🙂</div><h3>' + (session.kind === "path" ? "المرحلة لأ" : "النهاردة لأ") + "</h3>" +
      "<p>الكلمة كانت <b>«" + session.answerTxt + "»</b>.</p>" +
      '<div class="actions">' +
      (session.kind === "path" ? '<button class="btn wide" data-again>جرّب تاني</button>' : "") +
      '<button class="btn ghost wide" data-close>تمام</button></div>');
    var p = document.getElementById("sheetPanel");
    var again = p.querySelector("[data-again]");
    if (again) again.addEventListener("click", function () {
      Z.closeSheet();
      Z.store.set("wordPath", { key: "", guesses: [], status: "playing" });
      session = pathSession(session.level, session.stage);
      render();
    });
  }

  function shareText() {
    var d = new Date();
    var marks = { ok: "🟩", near: "🟨", no: "⬛" };
    var grid = session.guesses.map(function (g) {
      return feedback(g, session.answer).map(function (f) { return marks[f]; }).join("");
    }).join("\n");
    var score = session.status === "won" ? toAr(session.guesses.length) : "X";
    return "ذكاء · كلمة اليوم " + toAr(d.getDate()) + "/" + toAr(d.getMonth() + 1) + "\n" +
      grid + "\n" + score + "/" + toAr(session.max) + "\n" + location.origin + location.pathname;
  }
  function share() {
    var text = shareText();
    if (navigator.share) navigator.share({ text: text }).catch(function () {});
    else copy(text);
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { Z.toast("النتيجة اتنسخت"); }, function () { fallback(text); });
    } else fallback(text);
  }
  function fallback(text) {
    var ta = el("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); Z.toast("النتيجة اتنسخت"); } catch (e) { Z.toast("مقدرتش أنسخ"); }
    document.body.removeChild(ta);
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
      "<div><b>" + toAr(s.max) + "</b><small>أطول متتالية</small></div></div>" + bars +
      '<div class="actions" style="margin-top:14px"><button class="btn wide" data-close>تمام</button></div>');
  }

  Z.register("word", {
    onShow: function () {
      var a = L.activeStage();
      if (a && a.game === "word") {
        mode = "path";
        Array.prototype.forEach.call(document.querySelectorAll("#wordModes button"), function (b) {
          b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === "path"));
        });
        session = pathSession(a.level, a.stage);
      } else if (mode === "path") {
        var g = L.get("word");
        session = pathSession(g.level, Math.min(g.cleared, 29));
      } else {
        session = dailySession();
      }
      render();
    },
    summary: function () {
      var g = L.get("word");
      return { text: "المستوى " + toAr(g.level) + " · مرحلة " + toAr(Math.min(g.cleared + 1, 30)) };
    },
    _test: {
      feedback: feedback, norm: norm, shareText: shareText,
      session: function () { return session; }, setMode: setMode, pathWord: pathWord
    }
  });

  build();

  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__wordTest = {
      feedback: feedback, press: press, norm: norm, shareText: shareText,
      session: function () { return session; }, setMode: setMode
    };
    window.__answer = ANSWERS[IDX];
  }
})();
