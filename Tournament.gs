/**
 * Breakfast Tennis tournaments — doubles tournaments run in a normal session's time slot.
 *
 * Who plays is the session's sign-ups. Admins rate each player (gender and ability 1–5); the page pairs
 * them into balanced teams, draws the fixtures for the session's periods on the courts booked for them,
 * takes results and shows the leaderboard. The pairing and draw run in the page, so admins can look,
 * reshuffle and swap before saving; this file stores and checks them.
 *
 * Tabs (created the first time something is saved; never read into existence):
 *   Tournaments:         Date | Name | Format | Win | Draw | Loss | Bye | Golden eggs | Updated | Updated by |
 *                        Teams | Sitting out | Team of 3 | Entry | Start | Finish | Rounds | Scoring | Rules |
 *                        Player instructions | Round starts | Team names
 *                        Start and Finish are the tournament's own times (the session's to begin with); Round
 *                        starts lists each round's start ("07:10, 07:35, 08:00"), blank for an even split.
 *                        Team names is Fun (breakfast names) or Numbers ("Team 1").
 *                        Format is Fixed (all rounds drawn at the start) or Swiss (each round drawn from the
 *                        leaderboard once the one before is finished). Scoring is Points (Win/Draw/Loss/Bye
 *                        points), Games (games won) or Difference (game difference).
 *                        Golden eggs: 0 off, otherwise one per team, doubling its score for one round.
 *                        Checking is Admin (admins check each score and egg move from the player page) or Auto
 *                        (they count straight away; a different score sent later waits for an admin).
 *                        Rules and Player instructions: admins' own text for the player page (blank: the usual).
 *                        Entry is Codes or Open, for the player page (player/Player.gs), which also reads
 *                        Start, Finish, Rounds (copied from Settings) and Round starts for the round times.
 *                        Teams is how many teams to make (blank: as many as the players allow). Sitting out
 *                        is signed-up players not playing (reserves), one per line. Team of 3 is No to stop
 *                        an odd number of players making one team of three bookers, who take turns.
 *   Tournament ratings:  Name | Gender | Ability | Updated | Updated by
 *                        One row per player name, kept between tournaments. Gender M or F, ability 1–5.
 *   Tournament teams:    Date | Team | Team name | Player 1 | Player 2 | Updated | Updated by | Player 3 |
 *                        Code | Egg round | Egg request | Egg requested
 *                        Player 3 is filled in only for a team of three. Code is the team's code for the player
 *                        page. Egg round is the round its golden egg is on (blank: the last); Egg request a
 *                        round asked for on the player page, waiting for an admin.
 *   Tournament fixtures: Date | Round | Court | Team A | Team B | Games A | Games B | Golden egg A |
 *                        Golden egg B | Updated | Updated by | ID | Reported A | Reported B | Reported by |
 *                        Reported at
 *                        Teams by number. Team B blank is a bye. Court 0 or blank: no court yet. Games are the
 *                        checked result; Reported are from the player page, waiting for an admin. (The Golden
 *                        egg columns are from 1.8 and no longer used.)
 *
 * All but ratings live in the spreadsheet named in Settings as "Tournament sheet", if any.
 */

const TOURNAMENTS = 'Tournaments';
const TOURNAMENTS_HEADER = ['Date', 'Name', 'Format', 'Win', 'Draw', 'Loss', 'Bye', 'Golden eggs', 'Updated', 'Updated by',
  'Teams', 'Sitting out', 'Team of 3', 'Entry', 'Start', 'Finish', 'Rounds', 'Scoring', 'Rules', 'Player instructions',
  'Round starts', 'Team names', 'Checking'];
const RATINGS = 'Tournament ratings';
const RATINGS_HEADER = ['Name', 'Gender', 'Ability', 'Updated', 'Updated by'];
const TEAMS = 'Tournament teams';
const TEAMS_HEADER = ['Date', 'Team', 'Team name', 'Player 1', 'Player 2', 'Updated', 'Updated by', 'Player 3',
  'Code', 'Egg round', 'Egg request', 'Egg requested'];
const FIXTURES = 'Tournament fixtures';
const FIXTURES_HEADER = ['Date', 'Round', 'Court', 'Team A', 'Team B', 'Games A', 'Games B', 'Golden egg A', 'Golden egg B',
  'Updated', 'Updated by', 'ID', 'Reported A', 'Reported B', 'Reported by', 'Reported at'];
const T_DEFAULTS = { name: 'Charity Doubles', format: 'Fixed', win: 3, draw: 2, loss: 1, bye: 2, eggs: 1, scoring: 'Points' };
const T_TEXT_MAX = 3000;   // characters in the Rules and Player instructions
/** Points (win/draw/loss points), Games (games won) or Difference (game difference). */
function scoring_(v) { const t = String(v || '').trim(); return /^games/i.test(t) ? 'Games' : /^(diff|gd|game diff)/i.test(t) ? 'Difference' : 'Points'; }
/** Text an admin typed: lines kept, spaces tidied, at most T_TEXT_MAX characters. */
function cleanText_(v) {
  return String(v == null ? '' : v).replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim().slice(0, T_TEXT_MAX);
}
const MAX_ABILITY = 5;
const CODE_CHARS = 'ACDEFHJKMNPRTUVWXY34679';   // no look-alikes (0/O, 1/I/L, 2/Z, 5/S, 8/B)

// ---------- reading (for getData) ----------

/**
 * Everything the page needs: { ratings: [...], tournaments: [...] }, tournaments from `since` on. A problem with
 * the tournament sheet (a Settings value that isn't a link, no access) comes back as .error, so bookings still load.
 */
function readTournamentData_(since) {
  try { return readTournamentData0_(since); }
  catch (e) { return { ratings: readRatings_(), tournaments: [], error: e.message, playerUrl: '', tournamentSheet: '', tournamentSheetName: '' }; }
}
function readTournamentData0_(since) {
  const teams = readTeams_(), fixtures = readFixtures_();
  return {
    ratings: readRatings_(),
    tournamentSheet: tSheetUrl_(),
    tournamentSheetName: (function () { try { return tss_().getName(); } catch (e) { return ''; } })(),
    playerUrl: tSetting_('player page'),
    tournaments: readTournaments_().filter(t => t.date >= since).map(t => {
      const ts = teams.filter(x => x.date === t.date);
      const egg = {};   // team -> the round its golden egg is on (the last round unless moved)
      ts.forEach(x => { egg[x.team] = x.egg || t.rounds; });
      return Object.assign(t, {
        teams: ts.map(x => ({ team: x.team, name: x.name, players: x.players, code: x.code, egg: egg[x.team], eggReq: x.eggReq, eggReqAt: x.eggReqAt })),
        fixtures: fixtures.filter(x => x.date === t.date).map(x => ({ id: x.id, round: x.round, court: x.court, a: x.a, b: x.b,
          ga: x.ga, gb: x.gb, auto: x.ga != null && / via player page$/.test(x.by) ? x.by.replace(/ via player page$/, '') : '', ea: !!t.eggs && egg[x.a] === x.round, eb: !!t.eggs && !!x.b && egg[x.b] === x.round,
          ra: x.ra, rb: x.rb, rby: x.rby, rat: x.rat })),
      });
    }),
  };
}

// The tournament tabs can live in their own spreadsheet (so the player page can be bound to it): put its
// link or ID in the Settings tab's "Tournament sheet" row. Without it they're in this spreadsheet.
// Ratings always stay here.
let tss_cache_ = null;
function tss_() {
  if (tss_cache_) return tss_cache_;
  const id = tSheetId_();
  if (!id) return (tss_cache_ = SpreadsheetApp.getActiveSpreadsheet());
  try { return (tss_cache_ = SpreadsheetApp.openById(id)); }
  catch (e) { throw new Error('Can’t open the tournament sheet in Settings. Ask its owner to share it with you as an Editor. (' + e.message + ')'); }
}
/**
 * A Settings tab value by the start of its label, or ''. A pasted link that Sheets has turned into a chip or
 * a link shows the file's name, not its address, so the cell's link (or a HYPERLINK formula's) comes first.
 */
function tSetting_(label) {
  const sh = settingsSheet_(), rows = sh.getDataRange().getDisplayValues();
  const i = rows.findIndex(r => String(r[0]).trim().toLowerCase().indexOf(label) === 0);
  if (i < 0) return '';
  const cell = sh.getRange(i + 1, 2);
  try {
    const rt = cell.getRichTextValue();
    const link = rt && (rt.getLinkUrl() || (rt.getRuns() || []).map(x => x.getLinkUrl()).filter(Boolean)[0]);
    if (link) return String(link).trim();
  } catch (e) { /* no rich text: use the text */ }
  const f = String(cell.getFormula() || '').match(/HYPERLINK\(\s*"([^"]+)"/i);
  return f ? f[1] : String(rows[i][1]).trim();
}
function tSheetId_() {
  const v = tSetting_('tournament sheet');
  const m = v.match(/\/d\/([\w-]{20,})/) || v.match(/^([\w-]{20,})$/);
  // Something's there but it isn't a link: say so, rather than quietly using this spreadsheet.
  if (!m && v) throw new Error('The Tournament sheet in Settings (“' + v + '”) isn’t a link to a spreadsheet. Paste the tournament sheet’s address from the browser.');
  return m ? m[1] : '';
}
function tSheetUrl_() { return tSheetId_() ? 'https://docs.google.com/spreadsheets/d/' + tSheetId_() + '/edit' : ''; }
function tBook_(name) { return name === RATINGS ? SpreadsheetApp.getActiveSpreadsheet() : tss_(); }

/** A tab if it exists (and is the app's), or null: reading never adds tabs to the sheet. */
function existing_(name, header) {
  const sh = tBook_(name).getSheetByName(name);
  return sh ? sheet_(name, header, tBook_(name)) : null;
}

function tSheet_(name, header) {
  const sh = sheet_(name, header, tBook_(name));
  if (name !== RATINGS && sh.getRange(1, 1).getNumberFormat() !== '@') sh.getRange('A:A').setNumberFormat('@'); // dates as text
  // Tabs made before a heading was added get it (e.g. Teams and Sitting out on Tournaments).
  header.forEach((h, i) => { if (!String(sh.getRange(1, i + 1).getDisplayValue()).trim()) sh.getRange(1, i + 1).setValue(h).setFontWeight('bold'); });
  return sh;
}

function rows_(name, header) {
  const sh = existing_(name, header);
  if (!sh) return [];
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, header.length).getDisplayValues() : [];
}

function num_(v, dflt) { const t = String(v == null ? '' : v).trim(); return t === '' || isNaN(Number(t)) ? dflt : Number(t); }

function readTournaments_() {
  return rows_(TOURNAMENTS, TOURNAMENTS_HEADER).map((r, i) => ({
    date: normDate_(r[0]), name: cleanName_(r[1]) || T_DEFAULTS.name,
    format: /^swiss/i.test(String(r[2]).trim()) ? 'Swiss' : 'Fixed',
    win: num_(r[3], T_DEFAULTS.win), draw: num_(r[4], T_DEFAULTS.draw), loss: num_(r[5], T_DEFAULTS.loss),
    bye: num_(r[6], T_DEFAULTS.bye), eggs: num_(r[7], T_DEFAULTS.eggs),
    trio: !/^no/i.test(String(r[12] || '').trim()),
    entry: /^open/i.test(String(r[13] || '').trim()) ? 'Open' : 'Codes', rounds: num_(r[16], 3),
    scoring: scoring_(r[17]), rules: cleanText_(r[18]), instructions: cleanText_(r[19]),
    start: time_(r[14]), finish: time_(r[15]), roundStarts: String(r[20] || '').split(/[,;\s]+/).map(time_).filter(Boolean),
    names: /^num/i.test(String(r[21] || '').trim()) ? 'Numbers' : 'Fun',
    checking: /^auto/i.test(String(r[22] || '').trim()) ? 'Auto' : 'Admin',
    size: num_(r[10], 0), sitOut: String(r[11] || '').split(/\n/).map(cleanName_).filter(Boolean), row: i + 2,
  })).filter(t => t.date);
}

function readRatings_() {
  const seen = {}, out = [];
  rows_(RATINGS, RATINGS_HEADER).forEach((r, i) => {
    const name = cleanName_(r[0]); if (!name) return;
    const k = name.toLowerCase(); if (seen[k]) return; seen[k] = true;
    const g = String(r[1]).trim().toUpperCase().charAt(0);
    const a = Number(r[2]);
    out.push({ name: name, gender: g === 'M' || g === 'F' ? g : '', ability: a >= 1 && a <= MAX_ABILITY ? Math.round(a) : 0, row: i + 2 });
  });
  return out;
}

function readTeams_() {
  return rows_(TEAMS, TEAMS_HEADER).map((r, i) => ({
    date: normDate_(r[0]), team: Number(r[1]), name: cleanName_(r[2]),
    players: [cleanName_(r[3]), cleanName_(r[4]), cleanName_(r[7])].filter(Boolean), row: i + 2,
    code: String(r[8] || '').trim().toUpperCase(), egg: num_(r[9], 0), eggReq: num_(r[10], 0), eggReqAt: String(r[11] || ''),
  })).filter(t => t.date && t.team > 0);
}

function readFixtures_() {
  const sh = existing_(FIXTURES, FIXTURES_HEADER);
  return rows_(FIXTURES, FIXTURES_HEADER).map((r, i) => {
    let id = String(r[11]).trim();
    if (!id && sh) { id = newId_(); sh.getRange(i + 2, 12).setValue(id); }
    const g = v => { const t = String(v).trim(); return t === '' ? null : Number(t); };
    return { date: normDate_(r[0]), round: Number(r[1]), court: Number(r[2]) || 0, a: Number(r[3]), b: Number(r[4]) || 0,
      ga: g(r[5]), gb: g(r[6]), ea: isYes_(r[7]), eb: isYes_(r[8]), id: id, row: i + 2,
      ra: g(r[12]), rb: g(r[13]), rby: String(r[14] || '').trim(), rat: String(r[15] || ''), by: String(r[10] || '').trim() };
  }).filter(f => f.date && f.round > 0 && f.a > 0);
}

function hasResult_(f) { return f.ga != null || f.gb != null; }

// ---------- API called from the page ----------

/**
 * Start or change a tournament. t = { date, name?, format?, scoring?, win?, draw?, loss?, bye?, eggs?, size?, sitOut?,
 * trio?, entry?, rules?, instructions?, start?, finish?, roundStarts?, names? }. start and finish are 'hh:mm';
 * roundStarts each round's start (a list, the first being start), or '' for an even split; names Fun or Numbers.
 * scoring is Points, Games or Difference; rules and instructions are text shown on the player page ('' for the
 * usual ones).
 * size is how many teams to make ('' or 0: as many as the players allow); sitOut the names not playing.
 * Anything left out is kept as it was.
 */
function saveTournament(t) {
  return withLock_(() => {
    const config = readConfig_();
    const date = String(t.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Pick the session for the tournament.');
    if (!config.sessions.some(s => s.dow === dow_(date))) throw new Error('There is no Breakfast Tennis session on that day.');
    const old = readTournaments_().filter(x => x.date === date)[0];
    const cur = Object.assign({}, T_DEFAULTS, old || {});
    const name = t.name != null ? cleanName_(t.name).slice(0, 60) : cur.name;
    const format = t.format == null ? cur.format : /^swiss/i.test(t.format) ? 'Swiss' : 'Fixed';
    const pts = (k, label) => {
      if (t[k] == null || t[k] === '') return cur[k];
      const v = Number(t[k]);
      if (!(v >= 0 && v <= 20 && Math.floor(v) === v)) throw new Error(label + ' must be a whole number from 0 to 20.');
      return v;
    };
    const values = [date, name || T_DEFAULTS.name, format, pts('win', 'Points for a win'), pts('draw', 'Points for a draw'),
      pts('loss', 'Points for a loss'), pts('bye', 'Points for a bye'), pts('eggs', 'Golden eggs'), new Date(), userEmail_()];
    let size = old ? old.size : 0;
    if (t.size != null) {
      size = String(t.size).trim() === '' ? 0 : Number(t.size);
      if (!(size === 0 || (size >= 2 && size <= 40 && Math.floor(size) === size))) throw new Error('Teams must be a whole number from 2 to 40.');
    }
    const sitOut = t.sitOut != null ? [].concat(t.sitOut).map(cleanName_).filter(Boolean).slice(0, 200) : old ? old.sitOut : [];
    const trio = t.trio != null ? !!t.trio : old ? old.trio : true;
    const entry = t.entry != null ? (/^open/i.test(t.entry) ? 'Open' : 'Codes') : old ? old.entry : 'Codes';
    const session = config.sessions.filter(x => x.dow === dow_(date))[0];
    // The number of rounds is copied here for the player page, which can't read Settings.
    const scoring = t.scoring != null ? scoring_(t.scoring) : cur.scoring;
    const rules = t.rules != null ? cleanText_(t.rules) : old ? old.rules : '';
    const instructions = t.instructions != null ? cleanText_(t.instructions) : old ? old.instructions : '';
    // The tournament's own times: the session's unless changed. Rounds can start at any time, e.g. 07:10.
    const hhmm = (v, label) => { const x = time_(v); if (!x) throw new Error(label + ': enter a 24-hour time, e.g. 07:10.'); return x; };
    const start = t.start != null ? hhmm(t.start, 'Start') : old && old.start ? old.start : session.start;
    const finish = t.finish != null ? hhmm(t.finish, 'Finish') : old && old.finish ? old.finish : session.end;
    if (finish <= start) throw new Error('Finish must be after the start.');
    let roundStarts = t.roundStarts != null ? (Array.isArray(t.roundStarts) ? t.roundStarts : String(t.roundStarts).split(/[,;\s]+/)).filter(x => String(x).trim()).map((x, i) => hhmm(x, 'Round ' + (i + 1)))
      : old ? old.roundStarts : [];
    if (roundStarts.length && roundStarts.length !== config.periods) roundStarts = [];   // the number of rounds has changed: split evenly
    if (roundStarts.length) {
      if (roundStarts[0] !== start) throw new Error('Round 1 starts when the tournament starts.');
      roundStarts.forEach((x, i) => {
        if (i && x <= roundStarts[i - 1]) throw new Error('Round ' + (i + 1) + ' must start after round ' + i + '.');
        if (x >= finish) throw new Error('Round ' + (i + 1) + ' must start before the finish.');
      });
    }
    const names = t.names != null ? (/^num/i.test(t.names) ? 'Numbers' : 'Fun') : old ? old.names : 'Fun';
    const checking = t.checking != null ? (/^auto/i.test(t.checking) ? 'Auto' : 'Admin') : old ? old.checking : 'Admin';
    values.push(size || '', sitOut.join('\n'), trio ? 'Yes' : 'No', entry, start, finish, config.periods, scoring, rules, instructions,
      roundStarts.join(', '), names, checking);
    if (scoring === 'Points' && (values[3] < values[4] || values[4] < values[5])) throw new Error('A win must be worth at least a draw, and a draw at least a loss.');
    if (old && format !== old.format && readFixtures_().some(f => f.date === date)) {
      throw new Error('Clear the fixtures before changing the format.');
    }
    if (old && values[7] < old.eggs) {
      const used = eggsUsed_(readFixtures_().filter(f => f.date === date));
      const over = Object.keys(used).filter(k => used[k] > values[7]);
      if (over.length) throw new Error('Team ' + over.join(', ') + ' has already played more golden eggs than that.');
    }
    const sh = tSheet_(TOURNAMENTS, TOURNAMENTS_HEADER);
    if (old) sh.getRange(old.row, 1, 1, values.length).setValues([values]);
    else sh.appendRow(values);
  });
}

/** Remove a tournament with its teams and fixtures. Ratings are kept for next time. */
function deleteTournament(date) {
  return withLock_(() => {
    date = String(date || '');
    deleteRows_(existing_(FIXTURES, FIXTURES_HEADER), readFixtures_().filter(f => f.date === date));
    deleteRows_(existing_(TEAMS, TEAMS_HEADER), readTeams_().filter(t => t.date === date));
    deleteRows_(existing_(TOURNAMENTS, TOURNAMENTS_HEADER), readTournaments_().filter(t => t.date === date));
  });
}

/** Set players' gender and ability. list = [{ name, gender: 'M' | 'F' | '', ability: 0–5 }] (0 = not rated). */
function saveRatings(list) {
  return withLock_(() => {
    const sh = tSheet_(RATINGS, RATINGS_HEADER);
    const have = {};
    readRatings_().forEach(r => { have[r.name.toLowerCase()] = r; });
    const me = userEmail_(), now = new Date(), add = [];
    [].concat(list || []).slice(0, 200).forEach(x => {
      const name = cleanName_(x && x.name);
      if (!name || name.length > 60) return;
      const g = String(x.gender || '').toUpperCase();
      const a = Number(x.ability) || 0;
      if (g && g !== 'M' && g !== 'F') throw new Error('Gender must be M or F.');
      if (!(a >= 0 && a <= MAX_ABILITY && Math.floor(a) === a)) throw new Error('Ability must be 1 to ' + MAX_ABILITY + '.');
      const values = [name, g, a || '', now, me];
      const old = have[name.toLowerCase()];
      if (old && old.add) old.add.splice(0, values.length, ...values);   // named twice in one save: last wins
      else if (old) sh.getRange(old.row, 1, 1, values.length).setValues([values]);
      else { add.push(values); have[name.toLowerCase()] = { add: values }; }
    });
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, RATINGS_HEADER.length).setValues(add);
  });
}

/**
 * Save the teams. p = { date, teams: [{ team, name, players: [name, name] }] }. One team may have three
 * players (bookers who take turns, when the numbers are odd).
 * teams carry their number to keep it. Players can change at any time (for no-shows on the day).
 */
function saveTeams(p) {
  return withLock_(() => {
    const date = String(p.date || '');
    if (!readTournaments_().some(t => t.date === date)) throw new Error('That tournament was deleted by someone else.');
    const seen = {}, teams = [], nos = {};
    let next = 0;
    [].concat(p.teams || []).forEach(t => { const n = Number(t.team); if (n > next) next = n; });
    [].concat(p.teams || []).forEach((t, i) => {
      const players = [].concat(t.players || []).map(cleanName_).filter(Boolean);
      if (players.length !== 2 && players.length !== 3) throw new Error('Each team needs two players (one team may have three).');
      if (players.length === 3 && teams.some(x => x.players.length === 3)) throw new Error('Only one team can have three players.');
      players.forEach(n => {
        const k = n.toLowerCase();
        if (seen[k]) throw new Error(n + ' is in two teams.');
        seen[k] = true;
      });
      // A team keeps its number (and so its fixtures and results) when its players change; new teams get the next one.
      let no = Number(t.team) || 0;
      if (!(no > 0) || nos[no]) no = ++next;
      nos[no] = true;
      teams.push({ team: no, name: cleanName_(t.name).slice(0, 40) || 'Team ' + no, players: players });
    });
    if (teams.length > 40) throw new Error('That’s more teams than courts allow.');
    // Changing players never touches results: they stay with the team. When teams come or go, the fixtures
    // not yet played that involve a team that's gone are removed, and so are whole rounds not yet started,
    // so the page can redraw them.
    const old = readTeams_().filter(t => t.date === date);
    const oldNos = old.map(t => t.team).sort().join(','), newNos = teams.map(t => t.team).sort().join(',');
    if (oldNos !== newNos) {
      const fx = readFixtures_().filter(f => f.date === date);
      const started = {};
      fx.forEach(f => { if (hasResult_(f)) started[f.round] = true; });
      deleteRows_(existing_(FIXTURES, FIXTURES_HEADER), fx.filter(f => !hasResult_(f) &&
        (!started[f.round] || !nos[f.a] || (f.b && !nos[f.b]))));
    }
    const sh = tSheet_(TEAMS, TEAMS_HEADER);
    deleteRows_(sh, readTeams_().filter(t => t.date === date));
    const me = userEmail_(), now = new Date();
    // A team keeps its code and golden egg; a new team gets a new code.
    const was = {}, used = {};
    old.forEach(o => { was[o.team] = o; if (o.code) used[o.code] = true; });
    const newCode = () => { let c; do { c = ''; for (let i = 0; i < 4; i++) c += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length)); } while (used[c]); used[c] = true; return c; };
    if (teams.length) sh.getRange(sh.getLastRow() + 1, 1, teams.length, TEAMS_HEADER.length)
      .setValues(teams.map(t => { const o = was[t.team] || {};
        return [date, t.team, t.name, t.players[0], t.players[1], now, me, t.players[2] || '', o.code || newCode(), o.egg || '', o.eggReq || '', o.eggReqAt || '']; }));
  });
}

/**
 * Replace the fixtures of some rounds. p = { date, rounds: [1, 2, 3], fixtures: [{ round, court, a, b }] }
 * (b = 0 for a bye). Rounds with a result in can't be replaced. fixtures empty clears those rounds.
 */
function saveFixtures(p) {
  return withLock_(() => {
    const config = readConfig_();
    const date = String(p.date || '');
    if (!readTournaments_().some(t => t.date === date)) throw new Error('That tournament was deleted by someone else.');
    const teams = readTeams_().filter(t => t.date === date).map(t => t.team);
    const rounds = [].concat(p.rounds || []).map(Number);
    if (!rounds.length || rounds.some(r => !(r >= 1 && r <= config.periods))) throw new Error('Rounds must be 1 to ' + config.periods + '.');
    const all = readFixtures_().filter(f => f.date === date);
    const old = all.filter(f => rounds.indexOf(f.round) !== -1);
    if (old.some(hasResult_)) throw new Error('A result is in for that round, so its fixtures can’t be redrawn. Clear the result first.');
    const add = [];
    const used = {};
    [].concat(p.fixtures || []).forEach(f => {
      const r = Number(f.round), a = Number(f.a), b = Number(f.b) || 0, c = Number(f.court) || 0;
      if (rounds.indexOf(r) === -1) throw new Error('A fixture is for a round not being saved.');
      [a, b].filter(Boolean).forEach(t => {
        if (teams.indexOf(t) === -1) throw new Error('Team ' + t + ' doesn’t exist. Reload and draw again.');
        if (used[r + ':' + t]) throw new Error('Team ' + t + ' is drawn twice in round ' + r + '.');
        used[r + ':' + t] = true;
      });
      if (a === b) throw new Error('A team can’t play itself.');
      if (c && !(c >= 1 && c <= config.courts)) throw new Error('Court must be 1–' + config.courts + '.');
      if (c && b) { if (used['c' + r + ':' + c]) throw new Error('Court ' + c + ' is used twice in round ' + r + '.'); used['c' + r + ':' + c] = true; }
      add.push([date, r, b ? c || '' : '', a, b || '', '', '', '', '', new Date(), userEmail_(), newId_(), '', '', '', '']);
    });
    const sh = tSheet_(FIXTURES, FIXTURES_HEADER);
    deleteRows_(sh, old);
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, FIXTURES_HEADER.length).setValues(add);
  });
}

/**
 * Enter, check or clear a result. r = { id, ga, gb, court?, dismiss? }: games won by each team ('' for none
 * yet) and optionally a different court. Golden eggs belong to the teams (see setEgg).
 */
function saveResult(r) {
  return withLock_(() => {
    const config = readConfig_();
    const all = readFixtures_();
    const f = all.filter(x => x.id === String(r.id || ''))[0];
    if (!f) throw new Error('That fixture was redrawn by someone else. Reload and try again.');
    if (!f.b) throw new Error('A bye has no result to enter.');
    const t = readTournaments_().filter(x => x.date === f.date)[0];
    const games = (v, label) => {
      const s = String(v == null ? '' : v).trim();
      if (s === '') return null;
      const n = Number(s);
      if (!(n >= 0 && n <= 99 && Math.floor(n) === n)) throw new Error(label + ' must be a whole number.');
      return n;
    };
    const ga = games(r.ga, 'Games'), gb = games(r.gb, 'Games');
    if ((ga == null) !== (gb == null)) throw new Error('Enter the games for both teams, or neither.');
    const others = all.filter(x => x.date === f.date && x.id !== f.id);
    let court = f.court;
    if (r.court != null && String(r.court) !== '') {
      court = Number(r.court) || 0;
      if (court && !(court >= 1 && court <= config.courts)) throw new Error('Court must be 1–' + config.courts + '.');
      const clash = others.filter(x => x.round === f.round && x.b && x.court === court)[0];
      if (court && clash) throw new Error('Court ' + court + ' already has a match in round ' + f.round + '.');
    }
    const sh = tSheet_(FIXTURES, FIXTURES_HEADER);
    sh.getRange(f.row, 3).setValue(court || '');
    sh.getRange(f.row, 6, 1, 6).setValues([[ga == null ? '' : ga, gb == null ? '' : gb, '', '', new Date(), userEmail_()]]);
    // An admin's result is the checked one: a score reported from the player page is cleared, unless dismiss
    // is false and nothing was entered (just moving court).
    if (ga != null || r.dismiss) sh.getRange(f.row, 13, 1, 4).setValues([['', '', '', '']]);
  });
}

/**
 * Set or check a team's golden egg. p = { date, team, round?, reject? }: round puts it on that round
 * (clearing any request); reject turns down a request from the player page, leaving the egg where it was.
 */
function setEgg(p) {
  return withLock_(() => {
    const date = String(p.date || '');
    const t = readTournaments_().filter(x => x.date === date)[0];
    const team = readTeams_().filter(x => x.date === date && x.team === Number(p.team))[0];
    if (!t || !team) throw new Error('That team was changed by someone else. Reload and try again.');
    const sh = tSheet_(TEAMS, TEAMS_HEADER);
    if (p.reject) { sh.getRange(team.row, 11, 1, 2).setValues([['', '']]); return; }
    const r = Number(p.round);
    if (!(r >= 1 && r <= t.rounds)) throw new Error('Pick a round from 1 to ' + t.rounds + '.');
    sh.getRange(team.row, 10, 1, 3).setValues([[r === t.rounds ? '' : r, '', '']]);
  });
}

// ---------- helpers ----------

/** Golden eggs played so far, by team number. */
function eggsUsed_(fixtures) {
  const out = {};
  fixtures.forEach(f => { if (f.ea) out[f.a] = (out[f.a] || 0) + 1; if (f.eb && f.b) out[f.b] = (out[f.b] || 0) + 1; });
  return out;
}

/** Delete these rows (objects with .row), bottom up so rows don't shift. */
function deleteRows_(sh, list) {
  if (!sh) return;
  list.map(x => x.row).sort((a, b) => b - a).forEach(r => sh.deleteRow(r));
}
