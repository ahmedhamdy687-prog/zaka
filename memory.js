/* ذكاء — ذاكرة: مراحل بأزواج وحركات ووقت */
(function () {
  "use strict";
  var Z = window.Zaka, $ = Z.$, el = Z.el;
  var L = window.Zaka.Levels;
  var AR = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function toAr(n) { return String(n).replace(/\d/g, function (d) { return AR[+d]; }); }

  var SYMBOLS = ["🍋", "🌙", "🚲", "⭐", "🐟", "🌻", "🌴", "🕌", "🎈", "🍉",
                 "🌽", "☕", "🎸", "🍀", "🐢", "🦋", "🍇", "🐝", "🌵", "🥁",
                 "🍒", "⛵", "🍄", "🐚"];

  /* ---------- تعريف المراحل ---------- */
  var L1 = [
    [4, 8], [4, 7], [4, 6], [4, 5],
    [5, 6], [5, 5], [5, 4], [5, 4],
    [6, 5], [6, 4], [6, 3], [6, 3],
    [7, 4], [7, 3], [7, 3], [7, 2],
    [8, 4], [8, 3], [8, 2], [8, 2],
    [9, 3], [9, 3], [9, 2], [9, 2],
    [10, 3], [10, 2], [10, 2], [10, 2], [10, 1], [10, 1]
  ];

  function stageDef(level, stage) {
    var pairs, slack, preview, limit = 0;
    if (level === 1) {
      pairs = L1[stage][0]; slack = L1[stage][1];
      preview = stage < 10;
    } else if (level === 2) {
      var b = L1[stage];
      pairs = Math.max(6, b[0]);
      slack = Math.max(1, b[1] - 2);
      preview = false;
      if (stage >= 10) limit = pairs * 9;
    } else {
      var c = L1[stage];
      pairs = Math.min(10, Math.max(8, c[0] + 1));
      slack = Math.max(1, c[1] - 3);
      preview = false;
      limit = Math.max(pairs * 5, pairs * 8 - (level - 3) * 2);
    }
    return { pairs: pairs, moves: pairs + slack, preview: preview, limit: limit };
  }

  /* ---------- الحالة ---------- */
  var board, pairsEl, leftEl, timeEl, stageEl;
  var level = 1, stage = 0, def = { pairs: 4, moves: 12, preview: true, limit: 0 };
  var deck = [], open = [], moves = 0, matched = 0, lock = false;
  var startAt = 0, tick = null, done = false, previewing = false;

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function cols() { return def.pairs <= 8 ? 4 : 5; }

  function build() {
    board.innerHTML = "";
    board.style.gridTemplateColumns = "repeat(" + cols() + ", 1fr)";
    deck.forEach(function (card, i) {
      var b = el("button", "memcard" + (card.done ? " up done" : ""));
      b.type = "button";
      b.setAttribute("aria-label", "كارت " + (i + 1));
      b.dataset.i = i;
      b.innerHTML = '<span class="face back" aria-hidden="true">❖</span>' +
                    '<span class="face front" aria-hidden="true">' + card.sym + "</span>";
      b.addEventListener("click", function () { flip(i); });
      board.appendChild(b);
    });
  }

  function paint() {
    stageEl.textContent = "المستوى " + toAr(level) + " · مرحلة " + toAr(stage + 1);
    pairsEl.textContent = toAr(def.pairs);
    leftEl.textContent = toAr(Math.max(0, def.moves - moves));
    timeEl.textContent = toAr(Z.fmtTime(elapsed())) + (def.limit ? " / " + toAr(Z.fmtTime(def.limit)) : "");
  }

  function elapsed() {
    var s = startAt ? (Date.now() - startAt) / 1000 : 0;
    return def.limit ? Math.min(s, def.limit) : s;
  }
  function startTimer() {
    if (tick) return;
    startAt = Date.now();
    tick = setInterval(function () {
      paint();
      if (def.limit && elapsed() >= def.limit) { stopTimer(); lose("الوقت خلص"); }
    }, 250);
  }
  function stopTimer() { if (tick) { clearInterval(tick); tick = null; } }

  function startStage(lvl, st) {
    level = lvl; stage = st;
    def = stageDef(lvl, st);
    moves = 0; matched = 0; lock = false; done = false; open = [];
    stopTimer(); startAt = 0;
    var saved = Z.store.get("memStage", null);
    var key = lvl + ":" + st;
    if (saved && saved.key === key && saved.deck && !saved.done) {
      deck = saved.deck.map(function (sym, i) { return { sym: sym, done: !!saved.done2[i] }; });
      moves = saved.moves || 0; matched = deck.filter(function (c) { return c.done; }).length / 2;
      build(); paint();
      if (saved.elapsed) { startAt = Date.now() - saved.elapsed * 1000; startTimer(); }
      return;
    }
    var pool = shuffle(SYMBOLS.slice()).slice(0, def.pairs);
    deck = shuffle(pool.concat(pool)).map(function (s) { return { sym: s, done: false }; });
    build(); paint();
    if (def.preview) preview();
  }

  function preview() {
    previewing = true;
    var cards = board.querySelectorAll(".memcard");
    Array.prototype.forEach.call(cards, function (c) { c.classList.add("up"); });
    Z.toast("بص كويس…");
    setTimeout(function () {
      Array.prototype.forEach.call(board.querySelectorAll(".memcard"), function (c) {
        if (!c.classList.contains("done")) c.classList.remove("up");
      });
      previewing = false;
    }, 1800);
  }

  function persist() {
    Z.store.set("memStage", {
      key: level + ":" + stage,
      deck: deck.map(function (c) { return c.sym; }),
      done2: deck.map(function (c) { return !!c.done; }),
      moves: moves, elapsed: startAt ? (Date.now() - startAt) / 1000 : 0,
      done: done
    });
  }

  function flip(i) {
    if (lock || done || previewing) return;
    var card = deck[i];
    if (!card || card.done) return;
    var node = board.children[i];
    if (node.classList.contains("up")) return;
    startTimer();
    node.classList.add("up");
    Z.haptic(8);
    open.push(i);
    if (open.length < 2) return;

    moves += 1;
    var a = open[0], b = open[1];
    open = [];
    paint();
    if (deck[a].sym === deck[b].sym) {
      deck[a].done = deck[b].done = true;
      board.children[a].classList.add("done");
      board.children[b].classList.add("done");
      matched += 1;
      Z.haptic(14);
      persist();
      if (matched === def.pairs) finish();
    } else {
      lock = true;
      board.children[a].classList.add("bad");
      board.children[b].classList.add("bad");
      setTimeout(function () {
        [a, b].forEach(function (k) {
          board.children[k].classList.remove("up", "bad");
        });
        lock = false;
      }, 700);
      if (moves >= def.moves) {
        setTimeout(function () { if (!done) lose("الحركات خلصت"); }, 720);
      }
    }
  }

  function stars() {
    var extra = moves - def.pairs;
    if (extra <= 1) return 3;
    if (extra <= Math.ceil((def.moves - def.pairs) / 2)) return 2;
    return 1;
  }

  function finish() {
    done = true;
    stopTimer();
    paint();
    persist();
    var st = stars();
    var res = L.clearStage("memory", level, stage, st);
    Z.haptic([16, 50, 16]);
    Z.openSheet('<div class="big">🎉</div><h3>المرحلة خلصت</h3>' +
      "<p>" + toAr(moves) + " حركة في " + toAr(Z.fmtTime(elapsed())) + ".</p>" +
      '<div class="stars">' + "★★★".slice(0, st) + "</div>" +
      '<div class="actions"><button class="btn wide" data-next>المرحلة اللي بعدها</button>' +
      '<button class="btn ghost wide" data-close>تمام</button></div>');
    var p = document.getElementById("sheetPanel");
    p.querySelector("[data-next]").addEventListener("click", function () {
      Z.closeSheet();
      if (res.levelUp) { L.levelDoneSheet("memory", res.level - 1, res.level); return; }
      L.start("memory", res.level, res.cleared);
    });
  }

  function lose(why) {
    done = true;
    stopTimer();
    persist();
    Z.openSheet('<div class="big">🙂</div><h3>' + why + "</h3>" +
      "<p>لاقيت " + toAr(matched) + " من " + toAr(def.pairs) + " أزواج.</p>" +
      '<div class="actions"><button class="btn wide" data-again>جرّب تاني</button>' +
      '<button class="btn ghost wide" data-close>تمام</button></div>');
    var p = document.getElementById("sheetPanel");
    p.querySelector("[data-again]").addEventListener("click", function () {
      Z.closeSheet(); startStage(level, stage);
    });
  }

  function init() {
    board = $("#memBoard");
    pairsEl = $("#memPairs");
    leftEl = $("#memLeft");
    timeEl = $("#memTime");
    stageEl = $("#memStage");
    $("#memRestart").addEventListener("click", function () { startStage(level, stage); });
  }

  Z.register("memory", {
    onShow: function () {
      var a = L.activeStage();
      if (a && a.game === "memory") startStage(a.level, a.stage);
      else startStage(L.get("memory").level, L.get("memory").cleared);
    },
    onHide: function () { stopTimer(); },
    summary: function () {
      var g = L.get("memory");
      return { text: "المستوى " + toAr(g.level) + " · مرحلة " + toAr(Math.min(g.cleared + 1, 30)) };
    },
    _test: {
      stageDef: stageDef, startStage: startStage,
      state: function () { return { moves: moves, matched: matched, pairs: def.pairs, allowed: def.moves, done: done, deck: deck.map(function (c) { return c.sym; }) }; },
      flip: flip
    }
  });

  init();

  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__mem = {
      stageDef: stageDef, startStage: startStage, flip: flip,
      state: function () { return { moves: moves, matched: matched, pairs: def.pairs, allowed: def.moves, done: done, deck: deck.map(function (c) { return c.sym; }) }; }
    };
  }
})();
