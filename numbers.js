/* ذكاء — أرقام (لعبة الدمج) */
(function () {
  "use strict";
  var Z = window.Zaka, $ = Z.$, el = Z.el;

  var N = 4;
  var COLORS = {
    2: ["#f0e9da", "#3b3a36"], 4: ["#ecdfc2", "#3b3a36"], 8: ["#f0b078", "#fff"],
    16: ["#ef9a5d", "#fff"], 32: ["#ee7a5a", "#fff"], 64: ["#e5543e", "#fff"],
    128: ["#e9c96a", "#fff"], 256: ["#e6c357", "#fff"], 512: ["#e2bd47", "#fff"],
    1024: ["#deb737", "#fff"], 2048: ["#d9ad24", "#fff"], 4096: ["#b07fd6", "#fff"],
    8192: ["#8f6ad0", "#fff"]
  };
  var VEC = { l: [0, -1], r: [0, 1], u: [-1, 0], d: [1, 0] };
  var AR = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function toAr(n) { return String(n).replace(/\d/g, function (d) { return AR[+d]; }); }

  var box, scoreEl, bestEl;
  var grid = empty();
  var tiles = {};       // id -> {el, v}
  var nextId = 1;
  var score = 0, best = Z.store.get("numBest", 0);
  var over = false, won = false, busy = false;
  var undoState = null;
  var pad = 8, gap = 8, cell = 0;
  var started = false;

  function empty() {
    var g = [];
    for (var r = 0; r < N; r++) { g.push([null, null, null, null]); }
    return g;
  }

  function px(r, c) {
    return { x: pad + c * (cell + gap), y: pad + r * (cell + gap) };
  }

  function measure() {
    if (!box || !box.clientWidth) return false;
    var w = box.clientWidth;
    var h = box.clientHeight || w;
    cell = Math.floor((Math.min(w, h) - pad * 2 - gap * (N - 1)) / N);
    return true;
  }

  function buildBackground() {
    Array.prototype.forEach.call(box.querySelectorAll(".cell"), function (n) { n.remove(); });
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var d = el("div", "cell");
        var p = px(r, c);
        d.style.width = cell + "px"; d.style.height = cell + "px";
        d.style.left = p.x + "px"; d.style.top = p.y + "px";
        box.appendChild(d);
      }
    }
  }

  function tileEl(v) {
    var node = el("div", "numtile");
    node.textContent = toAr(v);
    styleTile(node, v);
    return node;
  }
  function styleTile(node, v) {
    var col = COLORS[v] || ["#3c3a75", "#fff"];
    node.style.background = col[0];
    node.style.color = col[1];
    node.style.width = cell + "px";
    node.style.height = cell + "px";
    var digits = String(v).length;
    node.style.fontSize = Math.round(cell * (digits <= 2 ? 0.44 : digits === 3 ? 0.34 : 0.27)) + "px";
    node.style.left = "0px"; node.style.top = "0px";
  }
  function place(node, r, c, animate) {
    var p = px(r, c);
    node.style.transition = animate ? "" : "none";
    node.style.transform = "translate(" + p.x + "px," + p.y + "px)";
    if (!animate) { void node.offsetWidth; node.style.transition = ""; }
  }

  function addTile(r, c, v, isNew) {
    var id = nextId++;
    grid[r][c] = { id: id, v: v };
    var node = tileEl(v);
    node.style.transform = "translate(" + px(r, c).x + "px," + px(r, c).y + "px)";
    if (isNew) node.classList.add("new");
    box.appendChild(node);
    tiles[id] = { el: node, v: v };
    return id;
  }

  function randomEmpty() {
    var spots = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (!grid[r][c]) spots.push([r, c]);
    return spots.length ? spots[Math.floor(Math.random() * spots.length)] : null;
  }

  function spawn() {
    var s = randomEmpty();
    if (!s) return;
    addTile(s[0], s[1], Math.random() < 0.9 ? 2 : 4, true);
  }

  function clearBoard() {
    Object.keys(tiles).forEach(function (k) { tiles[k].el.remove(); });
    tiles = {};
    grid = empty();
    nextId = 1;
    box.querySelectorAll(".numtile").forEach(function (n) { n.remove(); });
  }

  function newGame() {
    clearBoard();
    score = 0; over = false; won = false; undoState = null; busy = false;
    if (!measure()) return;
    buildBackground();
    spawn(); spawn();
    updateScore();
    persist();
  }

  function updateScore() {
    if (score > best) { best = score; Z.store.set("numBest", best); }
    scoreEl.textContent = toAr(score);
    bestEl.textContent = toAr(best);
  }

  function persist() {
    Z.store.set("numState", {
      g: grid.map(function (row) { return row.map(function (t) { return t ? t.v : 0; }); }),
      score: score, over: over, won: won
    });
  }

  function restore() {
    var s = Z.store.get("numState", null);
    if (!s || !s.g) return false;
    score = s.score || 0; over = !!s.over; won = !!s.won;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var v = s.g[r] && s.g[r][c];
      if (v) addTile(r, c, v, false);
    }
    return true;
  }

  function serialize() {
    return { g: grid.map(function (row) { return row.map(function (t) { return t ? t.v : 0; }); }), score: score, over: over, won: won };
  }

  function fromSnapshot(s) {
    clearBoard();
    over = !!s.over; won = !!s.won; score = s.score || 0;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var v = s.g[r] && s.g[r][c];
      if (v) addTile(r, c, v, false);
    }
    updateScore();
    persist();
  }

  function trav(vec) {
    var rs = [], cs = [];
    for (var i = 0; i < N; i++) { rs.push(i); cs.push(i); }
    if (vec[0] === 1) rs.reverse();
    if (vec[1] === 1) cs.reverse();
    return { r: rs, c: cs };
  }

  function farthest(r, c, vec) {
    var pr = null, cr = r, cc = c;
    while (true) {
      var nr = cr + vec[0], nc = cc + vec[1];
      if (nr < 0 || nr >= N || nc < 0 || nc >= N) break;
      if (grid[nr][nc]) { pr = { r: nr, c: nc }; break; }
      cr = nr; cc = nc;
    }
    return { far: { r: cr, c: cc }, next: pr };
  }

  function move(dir) {
    if (busy || over) return;
    var vec = VEC[dir];
    var t = trav(vec);
    var moved = false, merges = [], gained = 0;
    var snapshot = serialize();

    t.r.forEach(function (r) {
      t.c.forEach(function (c) {
        var tile = grid[r][c];
        if (!tile) return;
        var f = farthest(r, c, vec);
        var other = f.next ? grid[f.next.r][f.next.c] : null;
        if (other && other.v === tile.v && !other.mergedThisMove) {
          grid[r][c] = null;
          other.v = tile.v * 2;
          other.mergedThisMove = true;
          gained += other.v;
          merges.push({ from: tile, to: other });
          moved = true;
        } else if (f.far.r !== r || f.far.c !== c) {
          grid[r][c] = null;
          grid[f.far.r][f.far.c] = tile;
          moved = true;
        }
      });
    });

    if (!moved) {
      Object.keys(tiles).forEach(function (k) { tiles[k].el.classList.remove("new", "merged"); });
      return;
    }

    undoState = snapshot;
    score += gained;
    updateScore();
    Z.haptic(6);

    // حرّك كل بلاطة لموقعها الجديد
    for (var r2 = 0; r2 < N; r2++) {
      for (var c2 = 0; c2 < N; c2++) {
        var tl = grid[r2][c2];
        if (!tl) continue;
        var node = tiles[tl.id].el;
        if (tl.mergedThisMove) node.dataset.pending = "1";
        place(node, r2, c2, true);
      }
    }
    merges.forEach(function (m) {
      var entry = tiles[m.from.id];
      if (!entry) return;
      var pos = tilePos(m.to);
      entry.el.style.zIndex = "1";
      place(entry.el, pos[0], pos[1], true);
    });

    busy = true;
    setTimeout(function () {
      merges.forEach(function (m) {
        var fromNode = tiles[m.from.id] ? tiles[m.from.id].el : null;
        if (fromNode) fromNode.remove();
        delete tiles[m.from.id];
      });
      for (var r3 = 0; r3 < N; r3++) {
        for (var c3 = 0; c3 < N; c3++) {
          var tl2 = grid[r3][c3];
          if (!tl2) continue;
          var entry = tiles[tl2.id];
          if (!entry) continue;
          if (tl2.mergedThisMove) {
            delete tl2.mergedThisMove;
            entry.v = tl2.v;
            entry.el.textContent = toAr(tl2.v);
            styleTile(entry.el, tl2.v);
            place(entry.el, r3, c3, false);
            entry.el.classList.add("merged");
          }
        }
      }
      spawn();
      busy = false;
      persist();
      checkEnd();
    }, 130);
  }

  function tilePos(t) {
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (grid[r][c] === t) return [r, c];
    return [0, 0];
  }

  function movesLeft() {
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var t = grid[r][c];
      if (!t) return true;
      if (c + 1 < N && grid[r][c + 1] && grid[r][c + 1].v === t.v) return true;
      if (r + 1 < N && grid[r + 1][c] && grid[r + 1][c].v === t.v) return true;
    }
    return false;
  }

  function checkEnd() {
    var top = 0;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (grid[r][c]) top = Math.max(top, grid[r][c].v);
    if (!won && top >= 2048) {
      won = true; persist();
      Z.openSheet('<div class="big">🏆</div><h3>وصلت ٢٠٤٨</h3><p>ممكن تكمّل، العدد مفتوح.</p>' +
        '<div class="actions"><button class="btn wide" data-close>كمّل</button>' +
        '<button class="btn ghost wide" data-new>لعبة جديدة</button></div>');
      bindSheet();
      return;
    }
    if (!movesLeft()) {
      over = true; persist();
      Z.haptic([20, 60, 20]);
      Z.openSheet('<div class="big">🙂</div><h3>خلصت الحركات</h3><p>نقاطك ' + toAr(score) + ". أفضل نتيجة " + toAr(best) + ".</p>" +
        '<div class="actions"><button class="btn wide" data-new>لعبة جديدة</button>' +
        '<button class="btn ghost wide" data-close>تمام</button></div>');
      bindSheet();
    }
  }

  function bindSheet() {
    var p = document.getElementById("sheetPanel");
    p.querySelectorAll("[data-new]").forEach(function (b) {
      b.addEventListener("click", function () { Z.closeSheet(); newGame(); });
    });
  }

  function undo() {
    if (!undoState) { Z.toast("مفيش حركة ترجعها"); return; }
    var s = undoState; undoState = null;
    fromSnapshot(s);
    over = false;
    Z.toast("رجعت حركة");
  }

  function bindKeys() {
    document.addEventListener("keydown", function (e) {
      if ($("#view-numbers").hidden) return;
      var map = { ArrowLeft: "l", ArrowRight: "r", ArrowUp: "u", ArrowDown: "d" };
      if (map[e.key]) { e.preventDefault(); move(map[e.key]); }
    });
  }

  function bindSwipe() {
    var sx = 0, sy = 0, tracking = false;
    box.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
    }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (!tracking) return;
      tracking = false;
      var t = e.changedTouches[0];
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "r" : "l");
      else move(dy > 0 ? "d" : "u");
    }, { passive: true });
    box.addEventListener("mousedown", function (e) { sx = e.clientX; sy = e.clientY; tracking = true; });
    box.addEventListener("mouseup", function (e) {
      if (!tracking) return;
      tracking = false;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "r" : "l");
      else move(dy > 0 ? "d" : "u");
    });
  }

  function relayout() {
    if (!measure()) return;
    var snap = serialize();
    clearBoard();
    buildBackground();
    over = snap.over; won = snap.won; score = snap.score;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var v = snap.g[r] && snap.g[r][c];
      if (v) addTile(r, c, v, false);
    }
    updateScore();
  }

  function init() {
    box = $("#numBox");
    scoreEl = $("#numScore");
    bestEl = $("#numBest");
    bestEl.textContent = toAr(best);
    bindKeys();
    bindSwipe();
    $("#numNew").addEventListener("click", function () {
      if (score > 0 && !over) {
        Z.openSheet("<h3>لعبة جديدة؟</h3><p>هتخسر تقدمك الحالي.</p>" +
          '<div class="actions"><button class="btn wide" data-yes>ابدأ من جديد</button>' +
          '<button class="btn ghost wide" data-close>كمّل</button></div>');
        var p = document.getElementById("sheetPanel");
        p.querySelector("[data-yes]").addEventListener("click", function () { Z.closeSheet(); newGame(); });
      } else newGame();
    });
    $("#numUndo").addEventListener("click", undo);
    window.addEventListener("resize", function () {
      if (!$("#view-numbers").hidden) relayout();
    });
    window.addEventListener("orientationchange", function () {
      setTimeout(function () { if (!$("#view-numbers").hidden) relayout(); }, 250);
    });
  }

  Z.register("numbers", {
    onShow: function () {
      if (!started) {
        started = true;
        if (!measure()) return;
        buildBackground();
        if (!restore()) { spawn(); spawn(); }
        updateScore();
      } else {
        relayout();
      }
    },
    summary: function () {
      var b = Z.store.get("numBest", 0);
      return { text: "أفضل نتيجة " + toAr(b) };
    },
    _test: { move: move, grid: function () { return serialize(); }, newGame: newGame, score: function () { return score; } }
  });

  init();

  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__num = {
      move: move, newGame: newGame, snapshot: serialize, score: function () { return score; },
      setGrid: function (rows, sc) {
        clearBoard(); if (!measure()) return false; buildBackground();
        for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) { if (rows[r] && rows[r][c]) addTile(r, c, rows[r][c], false); }
        score = sc || 0; over = false; won = false; updateScore(); return true;
      }
    };
  }
})();
