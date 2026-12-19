/**
 * Breakfast Tennis tournament: the players' page.
 *
 * A separate Apps Script project, bound to the tournament spreadsheet (the one named in the admin app's
 * Settings as "Tournament sheet"). Deploy it as a web app that runs as you, for anyone: players need no
 * Google account or access to any sheet. It can only do three things: show the board, take a reported
 * score, and take a request to move a team's golden egg. Both wait for an admin to check them in the
 * admin app; only checked scores and eggs count.
 *
 * Entry (Tournaments tab): "Codes" needs the team's code to report a score or move an egg; "Open" doesn't.
 * A golden egg starts on the last round. A team can move it to another round up until P_EGG_GRACE_MIN
 * minutes after that round starts, and only while the round it's on now hasn't passed that point either.
 */

const P_EGG_GRACE_MIN = 7;
const P_TZ = 'Europe/London';

function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Breakfast Tennis tournament')
    .setFaviconUrl('https://raw.githubusercontent.com/isensible/breakfast-tennis/main/favicon.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

// ---------- reading ----------

/** A tab's rows as objects keyed by heading, with .row (sheet row number). */
function pTab_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
  const head = v[0].map(h => String(h).trim());
  return v.slice(1).map((r, i) => { const o = { row: i + 2 }; head.forEach((h, j) => { if (h) o[h] = String(r[j]).trim(); }); return o; });
}
function pCol_(name, heading) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(h => String(h).trim());
  const i = head.indexOf(heading);
  if (i < 0) throw new Error('The ' + name + ' tab has no "' + heading + '" column. Open the admin app once to add it.');
  return i + 1;
}
function pDate_(t) {
  const m = String(t).match(/^(\d{4})-(\d{2})-(\d{2})$/) || [];
  if (m.length) return t;
  const u = String(t).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return u ? u[3] + '-' + ('0' + u[2]).slice(-2) + '-' + ('0' + u[1]).slice(-2) : '';
}
function pNum_(v, d) { return v === '' || v == null || isNaN(Number(v)) ? d : Number(v); }
function pMin_(hhmm) { const p = String(hhmm || '').split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }
function pToday_() { return Utilities.formatDate(new Date(), P_TZ, 'yyyy-MM-dd'); }

/** The tournament to show: today's, else the next one, else the latest. */
function pTournament_(date) {
  const list = pTab_('Tournaments').map(r => ({
    date: pDate_(r['Date']), name: r['Name'] || 'Tournament', format: r['Format'] || 'Fixed',
    win: pNum_(r['Win'], 3), draw: pNum_(r['Draw'], 2), loss: pNum_(r['Loss'], 1), bye: pNum_(r['Bye'], 2),
    eggs: pNum_(r['Golden eggs'], 1) > 0, entry: /^open/i.test(r['Entry'] || '') ? 'Open' : 'Codes',
    start: r['Start'] || '07:00', finish: r['Finish'] || '08:30', rounds: pNum_(r['Rounds'], 3),
    scoring: /^games/i.test(r['Scoring'] || '') ? 'Games' : /^diff/i.test(r['Scoring'] || '') ? 'Difference' : 'Points',
    rules: String(r['Rules'] || ''), instructions: String(r['Player instructions'] || ''),
    roundStarts: String(r['Round starts'] || '').split(/[,;\s]+/).filter(x => /^\d{1,2}:\d{2}$/.test(x)),
    names: /^num/i.test(r['Team names'] || '') ? 'Numbers' : 'Fun',
    checking: /^auto/i.test(r['Checking'] || '') ? 'Auto' : 'Admin',
  })).filter(t => t.date).sort((a, b) => a.date.localeCompare(b.date));
  if (date) return list.filter(t => t.date === date)[0] || null;
  const today = pToday_();
  return list.filter(t => t.date >= today)[0] || list[list.length - 1] || null;
}
/** When each round starts and ends (minutes from midnight): the admins' round starts, or an even split. */
function pPeriods_(t) {
  const a = pMin_(t.start), b = pMin_(t.finish), len = (b - a) / t.rounds, out = [];
  if (t.roundStarts.length === t.rounds) {
    const st = t.roundStarts.map(pMin_);
    return st.map((x, i) => ({ a: x, b: i + 1 < st.length ? st[i + 1] : b }));
  }
  for (let i = 0; i < t.rounds; i++) out.push({ a: Math.round(a + i * len), b: Math.round(a + (i + 1) * len) });
  return out;
}
/** The last moment (ms) a golden egg can be put on, or taken off, a round. */
function pEggDeadline_(t, round) {
  const p = pPeriods_(t)[round - 1];
  const at = Utilities.parseDate(t.date + ' 00:00', P_TZ, 'yyyy-MM-dd HH:mm').getTime();
  return at + (p.a + P_EGG_GRACE_MIN) * 60000;
}
function pTeams_(t) {
  return pTab_('Tournament teams').filter(r => pDate_(r['Date']) === t.date && Number(r['Team']) > 0).map(r => ({
    team: Number(r['Team']), name: t.names === 'Numbers' ? 'Team ' + Number(r['Team']) : r['Team name'], players: [r['Player 1'], r['Player 2'], r['Player 3']].filter(Boolean),
    code: String(r['Code'] || '').toUpperCase(), egg: pNum_(r['Egg round'], 0) || t.rounds, eggReq: pNum_(r['Egg request'], 0), row: r.row,
  }));
}
function pFixtures_(t) {
  const g = v => v === '' || v == null ? null : Number(v);
  return pTab_('Tournament fixtures').filter(r => pDate_(r['Date']) === t.date && Number(r['Round']) > 0).map(r => ({
    id: r['ID'], round: Number(r['Round']), court: Number(r['Court']) || 0, a: Number(r['Team A']), b: Number(r['Team B']) || 0,
    ga: g(r['Games A']), gb: g(r['Games B']), ra: g(r['Reported A']), rb: g(r['Reported B']), row: r.row,
    by: String(r['Updated by'] || ''),
  }));
}
// A result that counted straight away (Checking: Auto) is marked "… via player page" in Updated by.
const P_VIA = ' via player page';
function pAuto_(f) { return f.ga != null && f.by.slice(-P_VIA.length) === P_VIA; }
function pByTeam_(f) { const m = pAuto_(f) && f.by.match(/^Team (\d+) via/); return m ? Number(m[1]) : 0;
}

// ---------- API called from the page ----------

/** Everything the page shows. Never includes team codes. */
function getBoard() {
  const t = pTournament_();
  if (!t) return { none: true, now: Date.now(), why: pWhyNone_() };
  const teams = pTeams_(t);
  return {
    now: Date.now(), graceMin: P_EGG_GRACE_MIN, tournament: t, periods: pPeriods_(t),
    deadlines: pPeriods_(t).map((_, i) => pEggDeadline_(t, i + 1)),
    teams: teams.map(x => ({ team: x.team, name: x.name, players: x.players, egg: x.egg, eggReq: x.eggReq })),
    fixtures: pFixtures_(t).map(f => ({ id: f.id, round: f.round, court: f.court, a: f.a, b: f.b, ga: f.ga, gb: f.gb, ra: f.ra, rb: f.rb, auto: pAuto_(f), byTeam: pByTeam_(f) })),
  };
}

/** Why there's no tournament to show, so it can be put right: which spreadsheet this page reads, and what's in it. */
function pWhyNone_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) return 'This page isn’t attached to a spreadsheet. Its Apps Script project must be opened from the tournament sheet (Extensions → Apps Script).';
  const where = 'This page reads the spreadsheet “' + ss.getName() + '”';
  const sh = ss.getSheetByName('Tournaments');
  if (!sh) return where + ', which has no Tournaments tab. Is that the sheet in the admin app’s Settings (Tournament sheet)? If so, start the tournament in the admin app again.';
  if (sh.getLastRow() < 2) return where + '. Its Tournaments tab is empty: start the tournament in the admin app.';
  const first = sh.getRange(2, 1).getDisplayValue();
  return where + '. Its Tournaments tab has ' + (sh.getLastRow() - 1) + ' row(s), but no date this page can read (the first is “' + first + '”; it should look like 2026-12-20).';
}

function pCheck_(t, team, code) {
  if (!team) throw new Error('That team has changed. Reload the page.');
  if (t.entry === 'Codes' && String(code || '').trim().toUpperCase() !== team.code) throw new Error('That’s not ' + team.name + '’s code.');
}
function pLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Busy: try again in a moment.');
  try { fn(); SpreadsheetApp.flush(); } finally { lock.releaseLock(); }
  return getBoard();
}

/**
 * Report a score. p = { id, team (who's reporting), code, ga, gb }. It waits for an admin to check it, or with
 * Checking: Auto counts straight away. Then the team that sent it can change it; a different score from anyone
 * else waits for an admin, and the same score again changes nothing.
 */
function reportScore(p) {
  return pLock_(() => {
    const t = pTournament_(); if (!t) throw new Error('No tournament is on.');
    const f = pFixtures_(t).filter(x => x.id === String(p.id || ''))[0];
    if (!f || !f.b) throw new Error('That match has changed. Reload the page.');
    const no = Number(p.team);
    if (t.entry === 'Codes' && no !== f.a && no !== f.b) throw new Error('Only the two teams in a match can report its score.');
    if (t.entry === 'Codes') pCheck_(t, pTeams_(t).filter(x => x.team === no)[0], p.code);
    if (f.ga != null && !(t.checking === 'Auto' && pAuto_(f))) throw new Error('The organisers have already checked this score. Ask them if it’s wrong.');
    const n = v => { const x = Number(v); if (String(v).trim() === '' || !(x >= 0 && x <= 30 && Math.floor(x) === x)) throw new Error('Enter the games won as whole numbers.'); return x; };
    const ga = n(p.ga), gb = n(p.gb);
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tournament fixtures');
    const by = t.entry === 'Codes' ? 'Team ' + no : 'Player page';
    const col = h => pCol_('Tournament fixtures', h);
    const clearReport = () => ['Reported A', 'Reported B', 'Reported by', 'Reported at'].forEach(h => sh.getRange(f.row, col(h)).setValue(''));
    if (t.checking === 'Auto') {
      const same = f.ga === ga && f.gb === gb;
      if (f.ga != null && same) return;
      if (f.ga == null || (t.entry === 'Codes' && pByTeam_(f) === no)) {
        sh.getRange(f.row, col('Games A')).setValue(ga);
        sh.getRange(f.row, col('Games B')).setValue(gb);
        sh.getRange(f.row, col('Updated')).setValue(new Date());
        sh.getRange(f.row, col('Updated by')).setValue(by + P_VIA);
        if (f.ra == null || (f.ra === ga && f.rb === gb)) clearReport();
        return;
      }
      // Someone else says it was different: it waits for an admin, and the score in counts meanwhile.
    }
    sh.getRange(f.row, pCol_('Tournament fixtures', 'Reported A')).setValue(ga);
    sh.getRange(f.row, pCol_('Tournament fixtures', 'Reported B')).setValue(gb);
    sh.getRange(f.row, pCol_('Tournament fixtures', 'Reported by')).setValue(by);
    sh.getRange(f.row, pCol_('Tournament fixtures', 'Reported at')).setValue(Utilities.formatDate(new Date(), P_TZ, 'HH:mm'));
  });
}

/** Move a team's golden egg to another round. p = { team, code, round }. An admin checks it, unless Checking is Auto. */
function moveEgg(p) {
  return pLock_(() => {
    const t = pTournament_(); if (!t) throw new Error('No tournament is on.');
    if (!t.eggs) throw new Error('There are no golden eggs in this tournament.');
    const team = pTeams_(t).filter(x => x.team === Number(p.team))[0];
    pCheck_(t, team, p.code);
    const r = Number(p.round);
    if (!(r >= 1 && r <= t.rounds)) throw new Error('Pick a round.');
    const now = Date.now(), current = team.eggReq || team.egg;
    if (r !== team.egg && now > pEggDeadline_(t, r)) throw new Error('Too late for round ' + r + ': eggs can be moved until ' + P_EGG_GRACE_MIN + ' minutes after a round starts.');
    if (current !== r && now > pEggDeadline_(t, current)) throw new Error('Your egg is already in play in round ' + current + '.');
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Tournament teams');
    if (t.checking === 'Auto') {
      sh.getRange(team.row, pCol_('Tournament teams', 'Egg round')).setValue(r === t.rounds ? '' : r);
      sh.getRange(team.row, pCol_('Tournament teams', 'Egg request')).setValue('');
      sh.getRange(team.row, pCol_('Tournament teams', 'Egg requested')).setValue('');
      return;
    }
    sh.getRange(team.row, pCol_('Tournament teams', 'Egg request')).setValue(r === team.egg ? '' : r);
    sh.getRange(team.row, pCol_('Tournament teams', 'Egg requested')).setValue(r === team.egg ? '' : Utilities.formatDate(new Date(), P_TZ, 'HH:mm'));
  });
}
