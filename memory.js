/* ذكاء — ذاكرة */
(function () {
  "use strict";
  var Z = window.Zaka, $ = Z.$, el = Z.el;

  var SYMBOLS = ["🍋", "🌙", "🚲", "⭐", "🐟", "🌻", "🌴", "🕌", "🎈", "🍉",
                 "🌽", "☕", "🎸", "🍀", "🐢", "🦋", "🍇", "🐝", "🌵", "🥁",
                 "🍒", "⛵", "🍄", "🐚"];
  var LEVELS = [
    { pairs: 6, cols: 3, rows: 4, name: "سهل" },
    { pairs: 8, cols: 4, rows: 4, name: "متوسط" },
    { pairs: 10, cols: 4, rows: 5, name: "صعب" }
  ];
  var AR = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function toAr(n) { return String(n).replace(/\d/g, function (d) { return AR[+d]; }); }

  var level = Z.store.get("memLevel", 0);
  if (!LEVELS[level]) level = 0;
  var board, movesEl, timeEl, bestEl;
  var deck = [], open = [], moves = 0, matched = 0, lock = false;
  var startAt = 0, tick = null, finished = false;

  function bestFor(i) { return Z.store.get("memBest" + i, null); }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function newDeck() {
    var L = LEVELS[level];
    var pool = shuffle(SYMBOLS.slice()).slice(0, L.pairs);
    deck = shuffle(pool.concat(pool)).map(function (s, i) {
      return { i: i, sym: s, up: false, done: false };
    });
  }

  function stopTimer() {
    if (tick) { clearInterval(tick); tick = null; }
  }
  function elapsed() {
    return startAt ? (Date.now() - startAt) / 1000 : 0;
  }
  function paintTime() { timeEl.textContent = toAr(Z.fmtTime(elapsed())); }

  function startTimer() {
    if (tick) return;
    startAt = Date.now();
    tick = setInterval(paintTime, 250);
  }

  function build() {
    var L = LEVELS[level];
    board.innerHTML = "";
    board.style.gridTemplateColumns = "repeat(" + L.cols + ", 1fr)";
    deck.forEach(function (card) {
      var b = el("button", "memcard");
      b.type = "button";
      b.setAttribute("aria-label", "كارت");
      b.dataset.i = card.i;
      b.innerHTML = '<span class="face back" aria-hidden="true">❖</span>' +
                    '<span class="face front" aria-hidden="true">' + card.sym + "</span>";
      b.addEventListener("click", function () { flip(card, b); });
      board.appendChild(b);
    });
  }

  function flip(card, node) {
    if (lock || card.up || card.done) return;
    startTimer();
    card.up = true;
    node.classList.add("up");
    Z.haptic(8);
    open.push({ card: card, node: node });
    if (open.length < 2) return;

    moves += 1;
    movesEl.textContent = toAr(moves);
    var a = open[0], b = open[1];
    if (a.card.sym === b.card.sym) {
      a.card.done = b.card.done = true;
      a.node.classList.add("done"); b.node.classList.add("done");
      open = [];
      matched += 1;
      Z.haptic(14);
      if (matched === LEVELS[level].pairs) finish();
    } else {
      lock = true;
      a.node.classList.add("bad"); b.node.classList.add("bad");
      setTimeout(function () {
        [a, b].forEach(function (o) {
          o.card.up = false;
          o.node.classList.remove("up", "bad");
        });
        open = [];
        lock = false;
      }, 750);
    }
  }

  function finish() {
    finished = true;
    stopTimer();
    var secs = Math.round(elapsed());
    var best = bestFor(level);
    var isBest = !best || secs < best.secs;
    if (isBest) Z.store.set("memBest" + level, { secs: secs, moves: moves });
    paintBest();
    Z.haptic([16, 60, 16, 60, 16]);
    Z.openSheet('<div class="big">🎉</div><h3>خلصتها</h3>' +
      "<p>" + toAr(moves) + " حركة في " + toAr(Z.fmtTime(secs)) + (isBest ? " — أحسن وقت ليك!" : "") + "</p>" +
      '<div class="actions"><button class="btn wide" data-again>العب تاني</button>' +
      '<button class="btn ghost wide" data-close>تمام</button></div>');
    var p = document.getElementById("sheetPanel");
    p.querySelector("[data-again]").addEventListener("click", function () { Z.closeSheet(); restart(); });
  }

  function paintBest() {
    var b = bestFor(level);
    bestEl.textContent = b ? toAr(Z.fmtTime(b.secs)) : "—";
  }

  function restart() {
    stopTimer();
    open = []; moves = 0; matched = 0; lock = false; finished = false; startAt = 0;
    movesEl.textContent = "٠";
    timeEl.textContent = "٠:٠٠";
    newDeck();
    build();
    paintBest();
  }

  function setLevel(i) {
    level = i;
    Z.store.set("memLevel", i);
    Array.prototype.forEach.call(document.querySelectorAll("#memLevels button"), function (b) {
      b.setAttribute("aria-pressed", String(+b.dataset.level === i));
    });
    restart();
  }

  function init() {
    board = $("#memBoard");
    movesEl = $("#memMoves");
    timeEl = $("#memTime");
    bestEl = $("#memBest");
    Array.prototype.forEach.call(document.querySelectorAll("#memLevels button"), function (b) {
      b.setAttribute("aria-pressed", String(+b.dataset.level === level));
      b.addEventListener("click", function () { setLevel(+b.dataset.level); });
    });
    $("#memRestart").addEventListener("click", restart);
    newDeck();
  }

  Z.register("memory", {
    onShow: function () {
      if (!board.children.length) { newDeck(); build(); }
      paintBest();
      timeEl.textContent = toAr(Z.fmtTime(elapsed()));
    },
    onHide: function () { stopTimer(); },
    summary: function () {
      var b = bestFor(level);
      return { text: b ? "أفضل وقت " + toAr(Z.fmtTime(b.secs)) : "تلات مستويات" };
    },
    _test: { deck: function () { return deck; }, level: function () { return level; }, setLevel: setLevel, flip: flip, state: function () { return { moves: moves, matched: matched, finished: finished }; } }
  });

  init();

  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__mem = { setLevel: setLevel, state: function () { return { moves: moves, matched: matched, finished: finished }; }, deck: function () { return deck; } };
  }
})();
