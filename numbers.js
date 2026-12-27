/* ذكاء — أرقام: مراحل بهدف وميزانية حركات */
(function () {
  "use strict";
  var Z = window.Zaka, $ = Z.$, el = Z.el;
  var L = window.Zaka.Levels;

  var N = 4;
  var AR = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function toAr(n) { return String(n).replace(/\d/g, function (d) { return AR[+d]; }); }

  var COLORS = {
    2: ["#fdfaf2", "#3b3a36"], 4: ["#f7ecd4", "#3b3a36"], 8: ["#f0b078", "#fff"],
    16: ["#ef9a5d", "#fff"], 32: ["#ee7a5a", "#fff"], 64: ["#e5543e", "#fff"],
    128: ["#e9c96a", "#fff"], 256: ["#e6c357", "#fff"], 512: ["#e2bd47", "#fff"],
    1024: ["#deb737", "#fff"], 2048: ["#d9ad24", "#fff"], 4096: ["#b07fd6", "#fff"],
    8192: ["#8f6ad0", "#fff"]
  };
  var VEC = { l: [0, -1], r: [0, 1], u: [-1, 0], d: [1, 0] };

  /* ---------- تعريف المراحل ---------- */
  var BASE = { 16: 10, 32: 21, 64: 41, 128: 77, 256: 149, 512: 282 };
  var WALLS1 = [[1, 1], [2, 2], [1, 2], [2, 1], [0, 1]];
  var WALLS2 = [[1, 1, 2, 2], [0, 2, 3, 1], [1, 2, 2, 1], [0, 1, 3, 2], [1, 1, 2, 1]];

  function wallsFor(level, stage) {
    if (level === 1 && stage < 12) return [];
    if (level === 1) {
      var w = WALLS1[stage % WALLS1.length];
      return [[w[0], w[1]]];
    }
    if (level === 2 && stage < 7) return [[WALLS1[stage % WALLS1.length][0], WALLS1[stage % WALLS1.length][1]]];
    var p = WALLS2[stage % WALLS2.length];
    return [[p[0], p[1]], [p[2], p[3]]];
  }

  function stageDef(level, stage) {
    var lvl1 = [
      [16, 24], [16, 21], [16, 18], [16, 16],
      [32, 36], [32, 32], [32, 28], [32, 25], [32, 23],
      [64, 62], [64, 56], [64, 50], [64, 45], [64, 42], [64, 39],
      [64, 58], [64, 54], [64, 50], [64, 46],
      [128, 105], [128, 98], [128, 92], [128, 86], [128, 80], [128, 76],
      [128, 98], [128, 92], [128, 86], [128, 80], [128, 75]
    ];
    var lvl2 = [
      [32, 30], [32, 27], [32, 25],
      [64, 55], [64, 50], [64, 46], [64, 42], [64, 39],
      [64, 52], [64, 48], [64, 45], [64, 42],
      [128, 92], [128, 86], [128, 80], [128, 76], [128, 72], [128, 68],
      [128, 86], [128, 80], [128, 76], [128, 72], [128, 68],
      [256, 175], [256, 165], [256, 155], [256, 148],
      [256, 170], [256, 160], [256, 150]
    ];
    var lvl3 = [
      [64, 48], [64, 44],
      [128, 80], [128, 75], [128, 70], [128, 66],
      [128, 78], [128, 73], [128, 68], [128, 64],
      [256, 160], [256, 150], [256, 142], [256, 135], [256, 128], [256, 122],
      [256, 155], [256, 145], [256, 138], [256, 130], [256, 124],
      [512, 300], [512, 285], [512, 270], [512, 258], [512, 248],
      [512, 295], [512, 280], [512, 265], [512, 252]
    ];
    var d;
    if (level === 1) d = lvl1[stage];
    else if (level === 2) d = lvl2[stage];
    else {
      d = lvl3[stage];
      var tighten = Math.max(0.85, Math.pow(0.95, level - 3));
      d = [d[0], Math.max(BASE[d[0]] * 0.9, Math.round(d[1] * tighten))];
    }
    return { target: d[0], moves: d[1], walls: wallsFor(level, stage) };
  }

  /* ---------- الحالة ---------- */
  var box, targetEl, leftEl, scoreEl, stageEl, hintEl;
  var grid = empty();
  var tiles = {};
  var nextId = 1;
  var score = 0, moves = 0, budget = 0, target = 16;
  var walls = [];
  var level = 1, stage = 0;
  var over = false, won = false, busy = false, undoState = null;
  var pad = 8, gap = 8, cell = 0;

  function empty() {
    var g = [];
    for (var r = 0; r < N; r++) g.push([null, null, null, null]);
    return g;
  }
  function isWall(r, c) {
    for (var i = 0; i < walls.length; i++) if (walls[i][0] === r && walls[i][1] === c) return true;
    return false;
  }
  function px(r, c) { return { x: pad + c * (cell + gap), y: pad + r * (cell + gap) }; }

  function measure() {
    if (!box || !box.clientWidth) return false;
    cell = Math.floor((box.clientWidth - pad * 2 - gap * (N - 1)) / N);
    return true;
  }

  function buildBackground() {
    Array.prototype.forEach.call(box.querySelectorAll(".cell,.wallcell"), function (n) { n.remove(); });
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var p = px(r, c);
        var d = el("div", isWall(r, c) ? "wallcell" : "cell");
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
  }

  function randomEmpty() {
    var spots = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (!grid[r][c] && !isWall(r, c)) spots.push([r, c]);
    return spots.length ? spots[Math.floor(Math.random() * spots.length)] : null;
  }
  function spawn() {
    var s = randomEmpty();
    if (s) addTile(s[0], s[1], Math.random() < 0.9 ? 2 : 4, true);
  }

  function clearBoard() {
    Object.keys(tiles).forEach(function (k) { tiles[k].el.remove(); });
    tiles = {}; grid = empty(); nextId = 1;
    Array.prototype.forEach.call(box.querySelectorAll(".numtile"), function (n) { n.remove(); });
  }

  function startStage(lvl, st) {
    level = lvl; stage = st;
    var def = stageDef(lvl, st);
    target = def.target; budget = def.moves; walls = def.walls;
    score = 0; moves = 0; over = false; won = false; busy = false; undoState = null;
    if (!measure()) return;
    clearBoard();
    buildBackground();
    var saved = Z.store.get("numStage", null);
    var key = lvl + ":" + st;
    if (saved && saved.key === key && saved.grid && !saved.done) {
      score = saved.score || 0; moves = saved.moves || 0;
      for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
        var v = saved.grid[r] && saved.grid[r][c];
        if (v) addTile(r, c, v, false);
      }
    } else {
      spawn(); spawn();
    }
    paintHeader();
  }

  function paintHeader() {
    stageEl.textContent = "المستوى " + toAr(level) + " · مرحلة " + toAr(stage + 1);
    targetEl.textContent = toAr(target);
    leftEl.textContent = toAr(Math.max(0, budget - moves));
    scoreEl.textContent = toAr(score);
  }

  function persist() {
    Z.store.set("numStage", {
      key: level + ":" + stage,
      grid: grid.map(function (row) { return row.map(function (t) { return t ? t.v : 0; }); }),
      score: score, moves: moves, done: over || won
    });
  }

  function serialize() {
    return {
      g: grid.map(function (row) { return row.map(function (t) { return t ? t.v : 0; }); }),
      score: score, moves: moves
    };
  }
  function fromSnapshot(s) {
    clearBoard();
    score = s.score; moves = s.moves; over = false; won = false;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var v = s.g[r] && s.g[r][c];
      if (v) addTile(r, c, v, false);
    }
    paintHeader(); persist();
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
      if (isWall(nr, nc)) break;
      if (grid[nr][nc]) { pr = { r: nr, c: nc }; break; }
      cr = nr; cc = nc;
    }
    return { far: { r: cr, c: cc }, next: pr };
  }

  function move(dir) {
    if (busy || over || won) return;
    var vec = VEC[dir], t = trav(vec);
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

    if (!moved) return;

    undoState = snapshot;
    score += gained;
    moves += 1;
    paintHeader();
    Z.haptic(6);

    for (var r2 = 0; r2 < N; r2++) for (var c2 = 0; c2 < N; c2++) {
      var tl = grid[r2][c2];
      if (tl) place(tiles[tl.id].el, r2, c2, true);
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
        var n = tiles[m.from.id];
        if (n) n.el.remove();
        delete tiles[m.from.id];
      });
      for (var r3 = 0; r3 < N; r3++) for (var c3 = 0; c3 < N; c3++) {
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
      spawn();
      busy = false;
      persist();
      check();
    }, 130);
  }

  function tilePos(t) {
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (grid[r][c] === t) return [r, c];
    return [0, 0];
  }

  function topTile() {
    var m = 0;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (grid[r][c]) m = Math.max(m, grid[r][c].v);
    return m;
  }

  function anyMove() {
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var t = grid[r][c];
      if (!t) { if (!isWall(r, c)) return true; continue; }
      if (c + 1 < N && grid[r][c + 1] && grid[r][c + 1].v === t.v) return true;
      if (r + 1 < N && grid[r + 1][c] && grid[r + 1][c].v === t.v) return true;
    }
    return false;
  }

  function stars(movesUsed, budgetMoves) {
    var r = movesUsed / budgetMoves;
    if (r <= 0.7) return 3;
    if (r <= 0.85) return 2;
    return 1;
  }

  function check() {
    if (topTile() >= target) { win(); return; }
    if (moves >= budget || !anyMove()) { lose(); return; }
  }

  function win() {
    won = true;
    persist();
    var st = stars(moves, budget);
    Z.haptic([16, 50, 16]);
    var res = L.clearStage("numbers", level, stage, st);
    Z.openSheet('<div class="big">🏆</div><h3>المرحلة خلصت</h3>' +
      "<p>وصّلت " + toAr(target) + " في " + toAr(moves) + " حركة من " + toAr(budget) + ".</p>" +
      '<div class="stars">' + "★★★".slice(0, st) + "</div>" +
      '<div class="actions"><button class="btn wide" data-next>المرحلة اللي بعدها</button>' +
      '<button class="btn ghost wide" data-close>تمام</button></div>');
    bindNext(res, "numbers");
  }

  function lose() {
    over = true;
    persist();
    Z.openSheet('<div class="big">🙂</div><h3>الحركات خلصت</h3>' +
      "<p>كنت محتاج توصل " + toAr(target) + " ووصلت " + toAr(topTile()) + ".</p>" +
      '<div class="actions"><button class="btn wide" data-again>جرّب تاني</button>' +
      '<button class="btn ghost wide" data-close>تمام</button></div>');
    var p = document.getElementById("sheetPanel");
    p.querySelector("[data-again]").addEventListener("click", function () { Z.closeSheet(); startStage(level, stage); });
  }

  function bindNext(res, game) {
    var p = document.getElementById("sheetPanel");
    var b = p.querySelector("[data-next]");
    if (!b) return;
    b.addEventListener("click", function () {
      Z.closeSheet();
      if (res.levelUp) { L.levelDoneSheet(game, res.level - 1, res.level); return; }
      L.start(game, res.level, res.cleared);
    });
  }

  function undo() {
    if (!undoState) { Z.toast("مفيش حركة ترجعها"); return; }
    var s = undoState; undoState = null;
    fromSnapshot(s);
  }

  function relayout() {
    if (!measure()) return;
    var snap = serialize();
    clearBoard();
    buildBackground();
    score = snap.score; moves = snap.moves;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var v = snap.g[r] && snap.g[r][c];
      if (v) addTile(r, c, v, false);
    }
    paintHeader();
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

  function init() {
    box = $("#numBox");
    targetEl = $("#numTarget");
    leftEl = $("#numLeft");
    scoreEl = $("#numScore");
    stageEl = $("#numStage");
    hintEl = $("#numHint");
    bindKeys();
    bindSwipe();
    $("#numNew").addEventListener("click", function () { startStage(level, stage); });
    $("#numUndo").addEventListener("click", undo);
    window.addEventListener("resize", function () { if (!$("#view-numbers").hidden) relayout(); });
  }

  Z.register("numbers", {
    onShow: function () {
      var a = L.activeStage();
      if (a && a.game === "numbers") startStage(a.level, a.stage);
      else startStage(L.get("numbers").level, L.get("numbers").cleared);
    },
    summary: function () {
      var g = L.get("numbers");
      return { text: "المستوى " + toAr(g.level) + " · مرحلة " + toAr(Math.min(g.cleared + 1, 30)) };
    },
    _test: {
      move: move, stageDef: stageDef, startStage: startStage,
      state: function () { return { moves: moves, budget: budget, target: target, top: topTile(), won: won, over: over, walls: walls }; },
      setGrid: function (rows, sc, mv) {
        clearBoard(); if (!measure()) return false; buildBackground();
        for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (rows[r] && rows[r][c]) addTile(r, c, rows[r][c], false);
        score = sc || 0; moves = mv || 0; paintHeader(); return true;
      }
    }
  });

  init();

  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    window.__num = {
      move: move, startStage: startStage, stageDef: stageDef,
      setGrid: function (rows, sc, mv) {
        clearBoard(); if (!measure()) return false; buildBackground();
        for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (rows[r] && rows[r][c]) addTile(r, c, rows[r][c], false);
        score = sc || 0; moves = mv || 0; paintHeader(); return true;
      },
      state: function () { return { moves: moves, budget: budget, target: target, top: topTile(), won: won, over: over }; }
    };
  }
})();
