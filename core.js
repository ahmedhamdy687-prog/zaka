/* ذكاء — النواة: التنقل، التخزين، التنبيهات، النوافذ */
(function () {
  "use strict";

  var store = {
    get: function (k, d) {
      try { var v = localStorage.getItem("zaka." + k); return v == null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem("zaka." + k, JSON.stringify(v)); } catch (e) {}
    }
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pad2(n) { return n < 10 ? "0" + n : "" + n; }
  function dayKey(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function dayNumber(d) {
    d = d || new Date();
    var utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.floor(utc / 86400000);
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    return Math.floor(sec / 60) + ":" + pad2(sec % 60);
  }
  var toastTimer = null;
  function toast(msg) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }
  function haptic(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {}
  }

  /* نافذة منبثقة */
  var sheet = $("#sheet");
  var panel = $("#sheetPanel");
  function openSheet(html) {
    panel.innerHTML = html;
    sheet.hidden = false;
    var first = panel.querySelector("button");
    if (first) setTimeout(function () { first.focus(); }, 30);
  }
  function closeSheet() { sheet.hidden = true; panel.innerHTML = ""; }
  sheet.addEventListener("click", function (e) { if (e.target === sheet) closeSheet(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !sheet.hidden) closeSheet();
  });

  /* التنقل */
  var games = {};
  var current = "home";
  var views = {
    home: $("#view-home"), map: $("#view-map"), word: $("#view-word"),
    numbers: $("#view-numbers"), memory: $("#view-memory")
  };
  var params = {};
  function go(name, p) {
    if (!views[name]) name = "home";
    if (p) params = p;
    if (current !== name && games[current] && games[current].onHide) games[current].onHide();
    Object.keys(views).forEach(function (k) { views[k].hidden = (k !== name); });
    current = name;
    $("#backBtn").hidden = (name === "home");
    if (name === "map" && window.Zaka.Levels) window.Zaka.Levels.renderMap(params.game || "numbers");
    var hash = name === "home" ? location.pathname : "#" + name + (name === "map" ? "/" + (params.game || "numbers") : "");
    if (location.hash !== "#" + name) history.replaceState(null, "", hash);
    window.scrollTo(0, 0);
    if (games[name] && games[name].onShow) games[name].onShow();
    if (name === "home") renderHome();
    try { document.title = name === "home" ? "ذكاء — تلات ألعاب" : ({ word: "كلمة اليوم — ذكاء", numbers: "أرقام — ذكاء", memory: "ذاكرة — ذكاء" })[name]; } catch (e) {}
  }

  $("#backBtn").addEventListener("click", function () {
    if (current === "home") return;
    if (current === "map") { go("home"); return; }
    go("map", { game: current });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-go]"), function (b) {
    b.addEventListener("click", function () { haptic(8); go("map", { game: b.getAttribute("data-go") }); });
  });
  window.addEventListener("hashchange", function () {
    var h = (location.hash || "").replace("#", "").split("/");
    var name = h[0] || "home";
    if (name !== current) go(name, name === "map" ? { game: h[1] || "numbers" } : undefined);
  });

  $("#infoBtn").addEventListener("click", function () {
    openSheet(
      '<h3>ذكاء</h3>' +
      '<p>تلات ألعاب عربية صغيرة: كلمة اليوم، أرقام، وذاكرة. كل حاجة بتتسجل على تليفونك لوحده، من غير حساب ولا نت.</p>' +
      '<div class="actions"><button class="btn wide" data-close>تمام</button></div>'
    );
  });
  panel.addEventListener("click", function (e) {
    var b = e.target.closest("[data-close]");
    if (b) closeSheet();
  });

  function renderHome() {
    var w = games.word && games.word.summary ? games.word.summary() : null;
    var bw = $("#badgeWord");
    if (w) { bw.textContent = w.text; bw.className = "badge" + (w.done ? " done" : ""); }
    var n = games.numbers && games.numbers.summary ? games.numbers.summary() : null;
    if (n) $("#badgeNumbers").textContent = n.text;
    var m = games.memory && games.memory.summary ? games.memory.summary() : null;
    if (m) $("#badgeMemory").textContent = m.text;
  }

  /* تسجيل الألعاب */
  window.Zaka = {
    store: store, $: $, el: el, toast: toast, haptic: haptic,
    openSheet: openSheet, closeSheet: closeSheet, go: go,
    dayKey: dayKey, dayNumber: dayNumber, fmtTime: fmtTime, pad2: pad2, params: function () { return params; },
    register: function (name, api) { games[name] = api; }
  };

  /* الإقلاع */
  function boot() {
    var h = (location.hash || "").replace("#", "").split("/");
    var name = h[0] || "home";
    go(views[name] ? name : "home", name === "map" ? { game: h[1] || "numbers" } : undefined);
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("sw.js").catch(function () {});
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
