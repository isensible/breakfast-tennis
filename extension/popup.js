// Chrome and Edge use `chrome`, Firefox `browser`; both return promises in Manifest V3.
var api = globalThis.browser || globalThis.chrome;
var DEFAULT_APP = "https://script.google.com/macros/s/AKfycbyTcKlg_Dc93scNIxOrgQYwOzSlj0VQm0JRWcWqw9gXBulBGowHYAedBqDJg-0Nq-lN/exec";
var WHATSAPP = "https://web.whatsapp.com/*";
var captured = null;
var VERSION = api.runtime.getManifest().version;
// The latest release is the manifest in the GitHub repo. If it can't be fetched, nothing is shown.
var LATEST_MANIFEST = "https://raw.githubusercontent.com/isensible/breakfast-tennis/main/extension/manifest.json";
var RELEASES = "https://github.com/isensible/breakfast-tennis/tree/main/extension";

function newer(a, b) { // is version a newer than b?
  var x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; }
  return false;
}
document.getElementById("ver").textContent = "Eggstension v" + VERSION;
fetch(LATEST_MANIFEST, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (m) {
  if (!m || !m.version || !newer(m.version, VERSION)) return;
  var a = document.getElementById("newver");
  a.textContent = "v" + m.version + " is available"; a.href = RELEASES; a.hidden = false;
}).catch(function () {});

function $(id) { return document.getElementById(id); }
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function say(text, bad) { $("msg").textContent = text; $("msg").className = "msg" + (bad ? " bad" : ""); }

api.storage.local.get({ app: DEFAULT_APP, me: "" }).then(function (s) {
  $("app").value = s.app; $("me").value = s.me;
  if (!s.me) $("settings").open = true;
});
["app", "me"].forEach(function (id) {
  $(id).addEventListener("change", function () { var o = {}; o[id] = $(id).value.trim(); api.storage.local.set(o); if (captured) show(); });
});

// WhatsApp lists your own vote as "You": swap in your name.
// The app's address from a tab showing it: https://script.google.com/macros/s/<id>/exec, possibly with
// /u/1/ (a second Google account) or /a/macros/<domain>/ (Workspace), and maybe a query or #hash after,
// which are dropped.
function appLinkFrom(url) {
  var m = String(url || "").match(/^https:\/\/script\.google\.com\/((?:a\/macros\/[^\/]+|macros)(?:\/u\/\d+)?\/s\/[\w-]+)\/(exec|dev)\b/);
  if (!m) return { error: "This tab isn’t the Breakfast Tennis app. Open the app in this tab, then try again." };
  if (m[2] === "dev") return { error: "That’s the app’s test link (/dev). Open the usual link, ending in /exec, then try again." };
  // Keep any /u/N/: it picks the Google account, which matters to admins signed in to several.
  return { link: "https://script.google.com/" + m[1] + "/exec" };
}
$("usetab").onclick = async function () {
  // activeTab lets the popup see this tab's address, because you opened Eggstension on it.
  var tab = (await api.tabs.query({ active: true, currentWindow: true }))[0];
  var r = appLinkFrom(tab && tab.url);
  if (r.error) { say(r.error, true); return; }
  $("app").value = r.link;
  await api.storage.local.set({ app: r.link });
  say("App link saved from this tab.");
};

function names(o) {
  var me = $("me").value.trim();
  return o.names.map(function (n) { return /^you$/i.test(n) && me ? me : n; });
}

function show() {
  $("options").innerHTML = captured.options.map(function (o, i) {
    var list = names(o);
    // An option nobody voted for starts unticked: sending it would empty that session's poll names.
    return '<li><label><input type="checkbox" data-i="' + i + '"' + (list.length ? ' checked' : '') + '> ' + esc(o.label) + '<span class="n">' + list.length + '</span></label>' +
      '<span class="who">' + esc(list.join(", ") || "No votes") + '</span></li>';
  }).join("");
  var warn = captured.warnings.slice();
  if (!$("me").value.trim() && captured.options.some(function (o) { return o.names.some(function (n) { return /^you$/i.test(n); }); })) {
    warn.push('Your vote shows as "You". Add your name under Settings.');
  }
  $("warnings").innerHTML = warn.map(function (w) { return '<p class="warn">' + esc(w) + '</p>'; }).join("");
  say(captured.title ? captured.title : "Captured. Untick any sessions you don't want to send.");
  $("result").hidden = false;
  $("capture").hidden = true;   // "Capture again" takes over
}

// auto: run when the popup opens. It says what to do next rather than reporting errors, and never asks
// for permission (a browser only allows that after a tap).
async function capture(auto) {
  $("capture").disabled = true;
  try {
    var tab = (await api.tabs.query({ active: true, currentWindow: true }))[0];
    if (!tab || !/^https:\/\/web\.whatsapp\.com\//.test(tab.url || "")) {
      say(auto ? "This tab isn’t WhatsApp Web. Open web.whatsapp.com here, then the poll’s View votes." : "Open WhatsApp Web (web.whatsapp.com) in this tab first.", !auto);
      return;
    }
    // Firefox asks for site access on first use; Chrome and Edge grant it on install.
    if (!(await api.permissions.contains({ origins: [WHATSAPP] }))) {
      if (auto) { say("WhatsApp Web. Tap Capture votes to let Eggstension read the poll."); return; }
      if (!(await api.permissions.request({ origins: [WHATSAPP] }))) { say("Eggstension needs access to web.whatsapp.com to read the poll.", true); return; }
    }
    var res = (await api.scripting.executeScript({ target: { tabId: tab.id }, files: ["scrape.js"] }))[0];
    var out = res && res.result;
    if (!out) { say("Couldn't read the page. Reload WhatsApp Web and try again.", !auto); return; }
    if (out.error) {
      $("result").hidden = true; $("capture").hidden = false;
      say(auto ? "WhatsApp Web. Open the poll and click View votes, then Capture votes." : out.error, !auto);
      return;
    }
    captured = out;
    show();
  } catch (e) {
    if (!auto) say("Something went wrong: " + (e && e.message ? e.message : e), true);
  } finally {
    $("capture").disabled = false;
  }
}

$("capture").onclick = function () { capture(false); };
$("again").onclick = function () { capture(false); };
$("send").onclick = function () {
  var app = $("app").value.trim() || DEFAULT_APP;
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(app)) { say("The app link should start https://script.google.com/ and end /exec.", true); $("settings").open = true; return; }
  var chosen = Array.prototype.filter.call(document.querySelectorAll("#options input:checked"), function () { return true; })
    .map(function (box) { var o = captured.options[Number(box.dataset.i)]; return { label: o.label, names: names(o), votes: o.expected }; });
  if (!chosen.length) { say("Tick at least one session.", true); return; }
  var poll = { v: VERSION, title: captured.title, options: chosen };
  api.tabs.create({ url: app + "#poll=" + encodeURIComponent(JSON.stringify(poll)) });
  window.close();
};

// Look at the tab straight away: say what to do, or capture if the votes are already open.
capture(true);
