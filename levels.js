/* ذكاء — المستويات والمراحل: حالة مشتركة وخريطة */
(function () {
  "use strict";
  var Z = window.Zaka, $ = Z.$, el = Z.el;

  var STAGES = 30;
  var NAMES = { numbers: "أرقام", memory: "ذاكرة", word: "كلمات" };

  var CHANGE = {
    numbers: [
      "المستوى الأول: من بلاطة ١٦ لحد ١٢٨، وخلايا مسدودة في النص.",
      "المستوى التاني: السقف بيوصل ٢٥٦، والحركات بتضيق، وخليتين مسدودتين.",
      "المستوى التالت: السقف ٥١٢، وميزانية الحركات بقت على حدود اللعب النضيف.",
      "من هنا وطالع: خلايا مسدودة أكتر وميزانية أضيق، والسقف ٥١٢."
    ],
    memory: [
      "المستوى الأول: من ٤ أزواج لـ ١٠، ومعاينة في أول ١٠ مراحل بس.",
      "المستوى التاني: من غير معاينة، والسماح في الحركات أقل.",
      "المستوى التالت: وقت محدد مع كل لوحة.",
      "من هنا وطالع: أزواج أكتر وسماح أقل ووقت أقصر."
    ],
    word: [
      "المستوى الأول: ٦ محاولات، وأول حرف ببلاش في أول ١٠ مراحل.",
      "المستوى التاني: ٦ محاولات من غير حرف ببلاش، وكلمات أصعب.",
      "المستوى التالت: ٥ محاولات.",
      "من هنا وطالع: ٤ محاولات وكلمات أقل شيوعاً."
    ]
  };

  function blank() { return { numbers: { level: 1, cleared: 0, stars: {} }, memory: { level: 1, cleared: 0, stars: {} }, word: { level: 1, cleared: 0, stars: {} } }; }
  function all() {
    var s = Z.store.get("levels", null);
    if (!s || !s.numbers || !s.memory || !s.word) s = blank();
    return s;
  }
  function save(s) { Z.store.set("levels", s); }

  function get(game) {
    var s = all();
    if (!s[game]) s[game] = { level: 1, cleared: 0, stars: {} };
    return s[game];
  }

  function starsOf(game, level) {
    var g = get(game);
    return g.stars[level] || [];
  }

  function totalStars(game) {
    var g = get(game), t = 0;
    Object.keys(g.stars).forEach(function (k) {
      g.stars[k].forEach(function (v) { t += v || 0; });
    });
    return t;
  }

  function maxLevel(game) { return get(game).level; }

  /* تسجيل إنهاء مرحلة. بيرجع {levelUp:bool} */
  function clearStage(game, level, idx, stars) {
    var s = all();
    var g = s[game];
    if (!g.stars[level]) g.stars[level] = [];
    var prev = g.stars[level][idx] || 0;
    if (stars > prev) g.stars[level][idx] = stars;
    var up = false;
    if (level === g.level) {
      if (idx + 1 > g.cleared) g.cleared = Math.min(STAGES, idx + 1);
      if (g.cleared >= STAGES) { g.level = level + 1; g.cleared = 0; up = true; }
    }
    save(s);
    return { levelUp: up, level: g.level, cleared: g.cleared };
  }

  function unlocked(game, level, idx) {
    var g = get(game);
    if (level < g.level) return true;
    if (level > g.level) return false;
    return idx <= g.cleared;
  }

  function activeStage() { return Z.store.get("activeStage", null); }

  function start(game, level, idx) {
    Z.store.set("activeStage", { game: game, level: level, stage: idx });
    Z.go(game);
  }

  /* ---------- الخريطة ---------- */
  var viewLevel = null;

  function renderMap(game) {
    var g = get(game);
    if (viewLevel == null || viewLevel > g.level) viewLevel = g.level;
    var lvl = viewLevel;
    var stars = starsOf(game, lvl);
    var total = stars.reduce(function (a, b) { return a + (b || 0); }, 0);

    $("#mapTitle").textContent = NAMES[game];
    $("#mapLevel").textContent = "المستوى " + toAr(lvl);
    $("#mapStars").textContent = "★ " + toAr(total) + " / " + toAr(STAGES * 3);
    $("#mapHint").textContent = CHANGE[game][Math.min(lvl - 1, CHANGE[game].length - 1)];

    var chips = $("#mapLevels");
    chips.innerHTML = "";
    for (var L = 1; L <= g.level; L++) {
      (function (L) {
        var b = el("button", "lvlchip", toAr(L));
        b.type = "button";
        b.setAttribute("aria-pressed", String(L === lvl));
        b.addEventListener("click", function () { viewLevel = L; renderMap(game); });
        chips.appendChild(b);
      })(L);
    }

    var grid = $("#mapGrid");
    grid.innerHTML = "";
    for (var i = 0; i < STAGES; i++) {
      (function (i) {
        var done = !!stars[i];
        var open = unlocked(game, lvl, i);
        var current = open && !done && i === g.cleared && lvl === g.level;
        var b = el("button", "stage" + (done ? " done" : "") + (open ? " open" : " locked") + (current ? " current" : ""));
        b.type = "button";
        b.setAttribute("aria-label", "مرحلة " + (i + 1) + (done ? " مخلصة" : open ? "" : " مقفولة"));
        b.innerHTML = '<span class="num">' + toAr(i + 1) + "</span>" +
          '<span class="st">' + (done ? "★★★".slice(0, stars[i]) : "") + "</span>";
        b.addEventListener("click", function () {
          if (!open) { Z.toast("خلص اللي قبله الأول"); return; }
          Z.haptic(8);
          start(game, lvl, i);
        });
        grid.appendChild(b);
      })(i);
    }
  }

  function toAr(n) { return String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; }); }

  /* شاشة خلاص المستوى */
  function levelDoneSheet(game, level, nextLevel) {
    var stars = starsOf(game, level);
    var total = stars.reduce(function (a, b) { return a + (b || 0); }, 0);
    Z.openSheet('<div class="big">🏅</div><h3>خلصت المستوى ' + toAr(level) + "</h3>" +
      "<p>جمعت " + toAr(total) + " نجمة من " + toAr(STAGES * 3) + ".</p>" +
      '<p style="font-size:14px">' + (CHANGE[game][Math.min(nextLevel - 1, CHANGE[game].length - 1)]) + "</p>" +
      '<div class="actions"><button class="btn wide" data-next>المستوى ' + toAr(nextLevel) + "</button>" +
      '<button class="btn ghost wide" data-close>تمام</button></div>');
    var p = document.getElementById("sheetPanel");
    var b = p.querySelector("[data-next]");
    if (b) b.addEventListener("click", function () {
      Z.closeSheet();
      viewLevel = nextLevel;
      Z.go("map", { game: game });
    });
  }

  window.Zaka.Levels = {
    STAGES: STAGES, NAMES: NAMES, get: get, all: all, save: save,
    clearStage: clearStage, unlocked: unlocked, start: start,
    activeStage: activeStage, starsOf: starsOf, totalStars: totalStars,
    maxLevel: maxLevel, renderMap: renderMap, levelDoneSheet: levelDoneSheet,
    toAr: toAr,
    setViewLevel: function (v) { viewLevel = v; },
    viewLevel: function () { return viewLevel; }
  };
})();
