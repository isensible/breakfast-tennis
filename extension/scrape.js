// Injected into WhatsApp Web by the popup. Reads the "Poll details" panel (opened with
// "View votes") and returns { title, options: [{ label, names, expected }], warnings } or { error }.
// It works from the visible text rather than WhatsApp's class names, which change often.
(function () {
  var DAY_START = /^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/i;
  var TIME = "\\d{1,2}:\\d{2}\\s*(?:[ap]\\.?m\\.?)?";
  var WHEN = "(?:(?:today|yesterday|(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*|\\d{1,2}\\/\\d{1,2}\\/\\d{2,4}),?\\s*(?:at\\s*)?)?";
  var TIMESTAMP = new RegExp("^" + WHEN + TIME + "$", "i");
  var TRAILING_TIMESTAMP = new RegExp("\\s*" + WHEN + TIME + "$", "i");
  var PHONE = /^\+?[\d\s()-]{7,}$/;
  var NOISE =/^(see all|view all|poll details|view votes|select one( or more)?|votes?|today|yesterday|\d{1,2}\/\d{1,2}\/\d{2,4}|[★☆✓✔·•\-–—]+)$/i;

  // Lines of the panel's text -> options with their voters.
  function parse(lines, labels) {
    var options = [], cur = null;
    lines.forEach(function (raw) {
      var line = raw.replace(/[‎‏‪-‮]/g, "").trim();
      if (!line) return;
      // An option heading, possibly run together with its count ("Wednesday 6.30-8am3 votes").
      var label = labels.filter(function (l) { return line === l || line.indexOf(l) === 0; })[0];
      if (label) {
        cur = options.filter(function (o) { return o.label === label; })[0];
        if (!cur) { cur = { label: label, names: [], expected: null }; options.push(cur); }
        var c = line.slice(label.length).match(/^\s*(\d+)\s*votes?$/i);
        if (c && cur.expected == null) cur.expected = Number(c[1]);
        return;
      }
      if (!cur) return;
      var count = line.match(/^(\d+)(\s+votes?)?$/i);
      if (count) { if (!cur.names.length && cur.expected == null) cur.expected = Number(count[1]); return; }
      if (NOISE.test(line) || TIMESTAMP.test(line)) return;
      var name = line.replace(TRAILING_TIMESTAMP, "").trim();
      if (!PHONE.test(name)) name = name.replace(/\s*\+?\d[\d\s()-]{6,}$/, "").trim();   // "~ Bob+44 7700 …" on one line
      if (!name || name.length > 60 || cur.names.indexOf(name) !== -1) return;
      // Someone who isn't in your contacts shows as a phone number plus "~Their name": keep one, the name.
      var last = cur.names[cur.names.length - 1] || "";
      if (PHONE.test(name) && /^~/.test(last) && cur.lastWasName) return;
      if (/^~/.test(name) && PHONE.test(last) && cur.lastWasPhone) { cur.names[cur.names.length - 1] = name; cur.lastWasPhone = false; return; }
      cur.lastWasName = /^~/.test(name); cur.lastWasPhone = PHONE.test(name);
      cur.names.push(name);
    });
    return options.map(function (o) { return { label: o.label, names: o.names, expected: o.expected }; });
  }

  if (typeof document === "undefined") { module.exports = { parse: parse }; return; }

  var skip = [document.getElementById("main"), document.getElementById("pane-side")].filter(Boolean);
  function outside(el) { return !skip.some(function (s) { return s.contains(el); }); }
  function visible(el) { return el.getClientRects().length > 0; }
  function leafText(el) {
    var onlyInline = Array.prototype.every.call(el.children, function (c) { return /^(IMG|BR|SPAN)$/.test(c.tagName) && !c.childElementCount; });
    return onlyInline ? (el.innerText || "").trim() : "";
  }
  var leaves = Array.prototype.filter.call(document.querySelectorAll("span, div, p"), function (el) {
    return el.childElementCount <= 3 && outside(el) && visible(el);
  });

  // Option labels: the first visible text in the panel starting with each day name.
  var optionEls = [], seenDay = {};
  leaves.forEach(function (el) {
    var t = leafText(el);
    if (!t || t.indexOf("\n") !== -1 || !DAY_START.test(t) || TIMESTAMP.test(t)) return;
    var day = t.slice(0, 3).toLowerCase();
    if (seenDay[day]) return;
    if (optionEls.some(function (o) { return o.contains(el) || el.contains(o); })) return;
    seenDay[day] = true; optionEls.push(el);
  });
  if (!optionEls.length) return { error: "Couldn't find the poll's votes. Open the poll, click View votes, then try again." };

  // The panel holding the options is their closest shared ancestor.
  function ancestors(el) { var out = []; for (var x = el; x; x = x.parentElement) out.push(x); return out; }
  var box = optionEls[0];
  if (optionEls.length > 1) {
    var first = ancestors(optionEls[0]);
    optionEls.slice(1).forEach(function (el) {
      for (var x = el; x; x = x.parentElement) if (first.indexOf(x) !== -1 && x.contains(box)) { box = x; break; }
    });
  } else {
    for (var i = 0; i < 6 && box.parentElement; i++) box = box.parentElement;
  }

  // An option's text without a vote count run on after it ("Wednesday 6.30-8am4 votes").
  var labels = optionEls.map(function (el) { return leafText(el).replace(/\s*\d+\s*votes?$/i, ""); });
  var options = parse((box.innerText || "").split("\n"), labels);

  var titleEl = leaves.filter(function (el) { return /w\s*\/\s*c/i.test(leafText(el)); })[0];
  if (!titleEl) {
    var inChat = Array.prototype.filter.call(document.querySelectorAll("#main span"), function (el) { return /w\s*\/\s*c/i.test(leafText(el)); });
    titleEl = inChat[inChat.length - 1];
  }

  var warnings = [];
  options.forEach(function (o) {
    if (o.expected != null && o.names.length < o.expected) {
      warnings.push(o.label + ": found " + o.names.length + " of " + o.expected + ". Scroll through the list or click See all, then capture again.");
    }
  });
  var seeAll = Array.prototype.some.call(box.querySelectorAll("span, div, button"), function (el) { return /^(see|view) all$/i.test(leafText(el)); });
  if (seeAll && !warnings.length) warnings.push("The panel has a See all link, so some names may be hidden. Click it, then capture again.");

  return { title: titleEl ? leafText(titleEl) : "", options: options, warnings: warnings };
})();
