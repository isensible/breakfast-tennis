/**
 * Breakfast Tennis court bookings — Google Apps Script backend.
 *
 * Tabs in the spreadsheet this script is bound to (created automatically; other tabs are never touched):
 *   Settings:   book-ahead days, courts, indoor courts, booking lengths, start step, confirm hours, ban rule,
 *               session times
 *   Players:    ID | Name | Booker | Free to book from | Ban note   — everyone who books or plays on a booking.
 *               Free to book from is the club's ban: a date, or "Banned" for a ban with no end date yet.
 *   Aliases:    Alias | Player | Player name | Added by | Updated   — other names players sign up under,
 *               e.g. as saved in an admin's phone contacts ("Bob Tennis"). Each admin has their own; a
 *               sign-up name is matched to your alias first, then to everyone's if they all agree.
 *   Bookings:   Date | Court | Start | Finish | Minutes | Status | Booker | Players |
 *               Booker name | Player names | Updated | Updated by | ID
 *               ("Players" here means the people named on the booking besides the booker.)
 *   Black marks: ID | Date | Player | Reason | Session | Booking | Note | Status | Status note |
 *               Player name | Updated | Updated by
 *   Sign-ups:   Date | Names | Count | Updated | Updated by | Poll names | Poll votes | Players
 *               Poll names come from the WhatsApp poll (replaced each time it's captured); Names are
 *               people added by hand, e.g. those who don't use the poll. Count is everyone on either, once.
 *               Poll votes is the poll's own vote count for the session ("9 votes"), blank if not known;
 *               the page saves the poll names only when there are that many. Names added by hand don't count.
 *               Players is a headcount an admin typed in (blank if none), used for working out courts when
 *               it's more than the names; it's separate from Poll votes and never stops a save.
 *
 * Tournaments (Tournament.gs) add four more tabs when first used: Tournaments, Tournament ratings,
 * Tournament teams and Tournament fixtures.
 *
 * Bookings and black marks refer to players by ID; the name columns are only there to make
 * the sheet readable, and are refreshed whenever a player is renamed.
 *
 * Booking status:
 *   A booking with players named is Confirmed. Without them it is Provisional if it was made
 *   more than "Confirm players (hours before)" ahead, otherwise Confirmed. A Provisional booking
 *   past that deadline may have been cancelled by the club; the app flags it but doesn't block anything.
 *
 * The club is the system of record for bookings, black marks and bans; this app is the admins' working
 * copy, so black marks and bans never block or change anything about bookings. They're information only.
 *
 * Black marks are recorded by admins against any player, optionally linked to a session or booking.
 * Status is Active, Disputed (admins are asking the club to clear it) or Cleared. As a guide, Active and
 * Disputed marks are run through the club's usual rule: "Black marks for a ban" (3) within "Black mark
 * period (days)" (90) gives a ban that starts the day after the last of them (the club's system runs
 * overnight) and lasts "Ban length (days)" (30) days, so the player is free to book again 30 days after
 * it starts (a third mark on 18 Nov: banned 19 Nov to 18 Dec, free to book from 19 Dec). The marks that
 * led to it are used up. Setting "Black marks for a ban" to 0 turns the calculation off.
 * A player's "Free to book from" date on the Players tab is the club's actual ban: when it's set it
 * replaces the worked-out ban for that player, whether longer, shorter or already over. "Banned" there
 * (set with "Mark as banned") is a ban the club has given with no end date yet, black marks or not.
 */

// Versions. Bump APP_VERSION with every new deployment: open pages compare it with the version they
// loaded and offer a reload. EXTENSION_VERSION is the latest Eggstension (its manifest.json "version"):
// the app tells anyone opening it from an older Eggstension to update.
const APP_VERSION = '1.10.2';
const EXTENSION_VERSION = '1.5.0';

const LOOKBACK_DAYS = 56;     // how far back the page loads bookings
const CLEARED_DAYS = 365;     // how far back cleared black marks are loaded (active ones always are)
const SETTINGS = 'Settings';
const BOOKINGS = 'Bookings';
const PLAYERS = 'Players';
const OLD_BOOKERS = 'Bookers';
const MARKS = 'Black marks';
const SIGNUPS = 'Sign-ups';
const SIGNUPS_HEADER = ['Date', 'Names', 'Count', 'Updated', 'Updated by', 'Poll names', 'Poll votes', 'Players'];
const BOOKINGS_HEADER = ['Date', 'Court', 'Start', 'Finish', 'Minutes', 'Status', 'Booker', 'Players',
  'Booker name', 'Player names', 'Updated', 'Updated by', 'ID'];
const COL = { date: 0, court: 1, start: 2, finish: 3, minutes: 4, status: 5, booker: 6, opponents: 7,
  bookerName: 8, opponentNames: 9, updated: 10, by: 11, id: 12 };
const PLAYERS_HEADER = ['ID', 'Name', 'Booker', 'Free to book from', 'Ban note'];
const ALIASES = 'Aliases';
const ALIASES_HEADER = ['Alias', 'Player', 'Player name', 'Added by', 'Updated'];
const MARKS_HEADER = ['ID', 'Date', 'Player', 'Reason', 'Session', 'Booking', 'Note', 'Status', 'Status note',
  'Player name', 'Updated', 'Updated by'];
const MCOL = { id: 0, date: 1, player: 2, reason: 3, session: 4, booking: 5, note: 6, status: 7, statusNote: 8,
  name: 9, updated: 10, by: 11 };
const REASONS = ['No-show', 'Late', 'System fault', 'Other'];
const MARK_ACTIVE = 'Active', MARK_DISPUTED = 'Disputed', MARK_CLEARED = 'Cleared';
const PROVISIONAL = 'Provisional', CONFIRMED = 'Confirmed';

// Defaults written to a new Settings tab. Edit the tab, not these.
const DEFAULT_SETTINGS = [
  ['Setting', 'Value', ''],
  ['Book ahead days', '9', ''],
  ['Courts', '14', ''],
  ['Indoor courts', '10', ''],
  ['Booking lengths (minutes)', '60, 90, 120', ''],
  ['Start time step (minutes)', '30', ''],
  ['Confirm players (hours before)', '72', ''],
  ['Black marks for a ban', '3', ''],
  ['Black mark period (days)', '90', ''],
  ['Ban length (days)', '30', ''],
  ['Players per court', '4', ''],
  ['Periods per session', '3', ''],
  ['Tournament sheet', '', ''],
  ['Player page', '', ''],
  ['', '', ''],
  ['Day', 'Start', 'Finish'],
  ['Wednesday', '06:30', '08:00'],
  ['Friday', '06:30', '08:00'],
  ['Sunday', '07:00', '08:30'],
];
const DEFAULT_LENGTHS = [60, 90, 120];
const DEFAULT_STEP = 30;
const DEFAULT_CONFIRM_HOURS = 72;
const DEFAULT_INDOOR_COURTS = 10;
const DEFAULT_BAN = { marks: 3, periodDays: 90, banDays: 30 };
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---------- web app ----------

function doGet() {
  const page = HtmlService.createTemplateFromFile('Index');
  page.viewer = userEmail_(); // shown when loading fails, so access problems are easy to diagnose
  page.version = APP_VERSION;
  page.appUrl = ScriptApp.getService().getUrl();
  return page.evaluate()
    .setTitle('Breakfast Tennis Courts')
    .setFaviconUrl('https://raw.githubusercontent.com/isensible/breakfast-tennis/main/favicon.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Run once from the editor to create the tabs (or convert an older sheet) and grant permissions. */
function setup() {
  settingsSheet_();
  ensureSchema_();
  sheet_(MARKS, MARKS_HEADER);
  signupsSheet_();
  aliasesSheet_();
}

// ---------- API called from the page ----------

function getData() {
  ensureSchema_();
  const config = readConfig_();
  const players = readPlayers_();
  const all = readBookings_(players);
  const marks = readMarks_(players);
  const today = today_();
  const since = addDays_(today, -LOOKBACK_DAYS);
  const clearedSince = addDays_(today, -CLEARED_DAYS);
  return {
    version: APP_VERSION,
    extensionVersion: EXTENSION_VERSION,
    today: today,
    now: Date.now(),
    config: config,
    me: userEmail_().toLowerCase(),
    players: players.map(p => ({ id: p.id, name: p.name, booker: p.booker, bannedUntil: p.bannedUntil, bannedOpen: p.bannedOpen, banNote: p.banNote })),
    aliases: readAliases_(players).map(a => ({ alias: a.alias, playerId: a.playerId, by: a.by })),
    bookings: all.filter(b => b.date >= since),
    marks: marks.filter(m => m.status !== MARK_CLEARED || m.date >= clearedSince),
    standing: standing_(marks, players, config, today),
    signups: readSignups_().filter(x => x.date >= since),
    tournament: readTournamentData_(since),   // Tournament.gs
  };
}

/**
 * Add or change a black mark.
 * m = { id (omit for new), date, playerId, reason, sessionDate?, bookingId?, note?, status?, statusNote? }
 */
function saveMark(m) {
  return withLock_(() => {
    const players = readPlayers_();
    const byId = indexBy_(players, 'id');
    const id = String(m.id || '');
    const date = String(m.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Enter the date of the black mark.');
    if (date > today_()) throw new Error('A black mark can’t be dated in the future.');
    const player = byId[String(m.playerId || '')];
    if (!player) throw new Error('Pick the player who got the black mark.');
    const reason = REASONS.indexOf(m.reason) !== -1 ? m.reason : '';
    if (!reason) throw new Error('Pick a reason: ' + REASONS.join(', ') + '.');
    const status = [MARK_ACTIVE, MARK_DISPUTED, MARK_CLEARED].indexOf(m.status) !== -1 ? m.status : MARK_ACTIVE;
    const sessionDate = String(m.sessionDate || '');
    if (sessionDate && !/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) throw new Error('Invalid session date.');
    const note = cleanName_(m.note).slice(0, 200);
    const statusNote = cleanName_(m.statusNote).slice(0, 200);

    const sh = sheet_(MARKS, MARKS_HEADER);
    const row = id ? findMarkRow_(sh, id) : 0;
    if (id && !row) throw new Error('That black mark was deleted by someone else.');
    const values = [id || newId_(), date, player.id, reason, sessionDate, String(m.bookingId || ''), note, status, statusNote,
      player.name, new Date(), userEmail_()];
    if (row) sh.getRange(row, 1, 1, values.length).setValues([values]);
    else sh.appendRow(values);
  });
}

/**
 * Save a session's sign-ups. p = { date, text, pollText, votes }: text is the names added by hand, pollText the
 * names from the WhatsApp poll, votes the poll's vote count and manual an admin's headcount ('' for none).
 * Leave pollText, votes or manual out to keep what's already saved.
 * Both lists empty removes the row.
 */
function saveSignups(p) {
  return withLock_(() => {
    const config = readConfig_();
    const date = String(p.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date.');
    if (!config.sessions.some(s => s.dow === dow_(date))) throw new Error('There is no Breakfast Tennis session on that day.');
    const manual = parseNames_(String(p.text || '').slice(0, 10000));
    const sh = signupsSheet_();
    const n = sh.getLastRow() - 1;
    let row = 0;
    if (n > 0) sh.getRange(2, 1, n, 1).getDisplayValues().forEach((r, i) => { if (!row && normDate_(r[0]) === date) row = i + 2; });
    const poll = p.pollText == null
      ? (row ? parseNames_(sh.getRange(row, 6).getDisplayValue()) : [])
      : parseNames_(String(p.pollText).slice(0, 10000));
    // "You" is whoever captured the poll, a different person for each admin: it must be resolved first.
    if (poll.concat(manual).some(x => /^you$/i.test(x))) throw new Error('Pick who “You” is before saving: tap “You ?” and pick yourself.');
    const number = (v, col, label) => {
      if (v == null) return row ? parseInt(sh.getRange(row, col).getDisplayValue(), 10) || 0 : 0;
      const t = String(v).trim();
      if (!t) return 0;
      const n = Number(t);
      if (!(n >= 0 && n <= 500 && Math.floor(n) === n)) throw new Error(label + ' must be a whole number.');
      return n;
    };
    const votes = number(p.votes, 7, 'Poll votes');
    const headcount = number(p.manual, 8, 'Players');
    const count = mergeNames_(poll, manual).length;
    if (!count && !votes && !headcount) { if (row) sh.deleteRow(row); return; }
    const values = [date, manual.join('\n'), count, new Date(), userEmail_(), poll.join('\n'), votes || '', headcount || ''];
    if (row) sh.getRange(row, 1, 1, values.length).setValues([values]);
    else sh.appendRow(values);
  });
}

function signupsSheet_() {
  const sh = sheet_(SIGNUPS, SIGNUPS_HEADER);
  // Sign-ups tabs made before poll names were kept separately get the extra heading.
  if (!String(sh.getRange(1, 6).getDisplayValue()).trim()) sh.getRange(1, 6).setValue('Poll names').setFontWeight('bold');
  if (!String(sh.getRange(1, 7).getDisplayValue()).trim()) sh.getRange(1, 7).setValue('Poll votes').setFontWeight('bold');
  if (!String(sh.getRange(1, 8).getDisplayValue()).trim()) sh.getRange(1, 8).setValue('Players').setFontWeight('bold');
  return sh;
}

function readSignups_() {
  const sh = signupsSheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const out = [];
  sh.getRange(2, 1, n, 8).getDisplayValues().forEach(r => {
    const date = normDate_(r[0]);
    if (date) out.push({ date: date, names: parseNames_(r[1]), poll: parseNames_(r[5]), votes: parseInt(r[6], 10) || 0, manual: parseInt(r[7], 10) || 0 });
  });
  return out;
}

/** Both lists as one, each name once (ignoring case), poll names first. */
function mergeNames_(a, b) {
  const seen = {}, out = [];
  a.concat(b).forEach(x => { const k = x.toLowerCase(); if (!seen[k]) { seen[k] = true; out.push(x); } });
  return out;
}

/**
 * Turn pasted text into a list of names: one per line (or comma-separated if it's all on one line).
 * Strips list markers ("1.", "-", "•", "~"), WhatsApp chat prefixes ("[21/11/2026, 19:02] Ann: …"),
 * and "(you)"; drops blank lines and repeats (ignoring case). The page uses the same rules.
 */
// Phone numbers are never shown or saved: a voter WhatsApp shows only by number (someone not in an
// admin's contacts) is kept as "Unknown …" plus the number's last 4 digits, e.g. "Unknown …4585".
// The page does the same; this is in case a number reaches the server another way.
const PHONE_RE_ = /^\+?[\d\s()-]{7,}$/;
function maskPhone_(x) { return 'Unknown …' + String(x).replace(/\D/g, '').slice(-4); }
function isUnknownNumber_(x) { return /^unknown …\d{1,4}$/i.test(String(x || '').trim()); }

function parseNames_(text) {
  let lines = String(text || '').split(/\r?\n/);
  if (lines.filter(l => l.trim()).length === 1 && lines.join('').indexOf(',') !== -1) lines = lines.join('').split(',');
  const seen = {}, out = [];
  lines.forEach(l => {
    let x = l.replace(/^\s*\[[^\]]*\]\s*/, '');                       // [date, time]
    x = x.replace(/^\s*\d{1,2}\/\d{1,2}\/\d{2,4},?\s+\d{1,2}:\d{2}\s*-\s*/, ''); // 21/11/2026, 19:02 -
    const colon = x.indexOf(':');
    if (colon > 0 && colon < 40 && /\[|\d{1,2}:\d{2}/.test(l)) x = x.slice(0, colon);    // chat line "Ann: message"
    x = x.replace(/^\s*(?:\d{1,3}[.)]|[-•*~·–—>])\s*/, '');
    x = x.replace(/\s*\((?:you|me)\)\s*$/i, '').replace(/[\u200e\u200f\u202a-\u202e]/g, '');
    x = cleanName_(x);
    if (PHONE_RE_.test(x)) x = maskPhone_(x);
    if (!x || x.length > 60) return;
    const k = x.toLowerCase();
    if (seen[k]) return;
    seen[k] = true; out.push(x);
  });
  return out;
}

function deleteMark(id) {
  return withLock_(() => {
    const sh = sheet_(MARKS, MARKS_HEADER);
    const row = findMarkRow_(sh, String(id));
    if (row) sh.deleteRow(row);
  });
}

/**
 * Create or update one booking.
 * b = { id (omit for new), date: 'yyyy-mm-dd', court, start: 'hh:mm', minutes,
 *       bookerId, opponentIds: [up to 3 player ids], status: 'Provisional' | 'Confirmed' }
 */
function saveBooking(b) {
  return withLock_(() => {
    const config = readConfig_();
    const players = readPlayers_();
    const byId = indexBy_(players, 'id');
    const date = String(b.date || '');
    const court = Number(b.court);
    const start = time_(b.start);
    const minutes = Number(b.minutes);
    const id = String(b.id || '');

    const session = validateDateCourt_(config, date, court);
    if (!start) throw new Error('Pick a start time.');
    if (config.lengths.indexOf(minutes) === -1) throw new Error('Booking length must be ' + config.lengths.join(', ') + ' minutes.');

    const bookings = readBookings_(players);
    const existing = id ? bookings.filter(x => x.id === id)[0] : null;
    if (id && !existing) throw new Error('That booking was deleted by someone else.');

    const bookerId = String(b.bookerId || '');
    const booker = byId[bookerId];
    if (!booker) throw new Error('Pick who booked the court.');
    if (!booker.booker && !(existing && existing.bookerId === bookerId)) {
      throw new Error(booker.name + ' isn’t marked as a booker on the Players list.');
    }

    const oppIds = [];
    (b.opponentIds || []).forEach(o => {
      const pid = String(o || '').trim();
      if (!pid) return;
      if (!byId[pid]) throw new Error('A player is no longer on the Players list. Reload and pick again.');
      if (pid === bookerId) throw new Error(booker.name + ' booked the court, so can’t also be listed as a player.');
      if (oppIds.indexOf(pid) !== -1) throw new Error(byId[pid].name + ' is listed twice.');
      oppIds.push(pid);
    });
    // Any number of players up to 3 is fine: not everyone needs naming for a booking to be confirmed.
    if (oppIds.length > 3) throw new Error('A booking can name at most 3 players besides the booker.');

    const s = toMin_(start), e = s + minutes;
    if (e > 24 * 60) throw new Error('A booking can’t run past midnight.');
    if (!(s < toMin_(session.end) && e > toMin_(session.start))) {
      throw new Error('That booking doesn’t overlap the ' + session.start + '–' + session.end + ' session.');
    }
    const clash = bookings.filter(o =>
      o.date === date && o.court === court && o.id !== id && toMin_(o.start) < e && s < toMin_(o.end))[0];
    if (clash) {
      throw new Error('Court ' + court + ' is already booked ' + clash.start + '–' + clash.end + ' by ' + nameOf_(byId, clash.bookerId) + '.');
    }

    let status;
    if (oppIds.length) status = CONFIRMED;
    else if (b.status === PROVISIONAL || b.status === CONFIRMED) status = b.status;
    else if (existing) status = existing.status;
    else status = Date.now() < startTime_(date, start) - config.confirmHours * 3600000 ? PROVISIONAL : CONFIRMED;

    const sh = bookingsSheet_();
    const row = id ? findRowById_(sh, id) : 0;
    const values = [date, court, start, fromMin_(e), minutes, status, bookerId, oppIds.join(', '),
      booker.name, oppIds.map(p => byId[p].name).join(', '), new Date(), userEmail_(), id || newId_()];
    if (row) sh.getRange(row, 1, 1, values.length).setValues([values]);
    else sh.appendRow(values);
  });
}

function deleteBooking(id) {
  return withLock_(() => {
    const sh = bookingsSheet_();
    const row = findRowById_(sh, String(id));
    if (row) sh.deleteRow(row);
  });
}

function addPlayer(p) {
  return withLock_(() => {
    const name = cleanName_(p && p.name);
    checkNewName_(name, readPlayers_(), '');
    createPlayer_(name, !!(p && p.booker));
  });
}

/**
 * p = { id, name?, booker?, bannedUntil?, banNote?, aliases? }: rename, change the Booker tick, set the
 * club's ban (bannedUntil: the date they can book again, 'open' for no end date yet, '' for none),
 * or replace the aliases *you* have given this player (a list, or text separated by ";").
 */
function updatePlayer(p) {
  return withLock_(() => {
    const players = readPlayers_();
    const player = players.filter(x => x.id === String(p.id))[0];
    if (!player) throw new Error('That player was removed by someone else.');
    const sh = playersSheet_();
    if (p.name != null) {
      const name = cleanName_(p.name);
      if (name !== player.name) {
        checkNewName_(name, players, player.id);
        const oldName = player.name;
        sh.getRange(player.row, 2).setValue(name);
        player.name = name;
        refreshNames_(players);
        // Keep the old name as an alias for everyone, so lists saved or pasted with it still match.
        const old = checkAlias_(oldName, player, players);
        if (old) putAlias_(old, player, '', players);
      }
    }
    if (p.booker != null) sh.getRange(player.row, 3).setValue(p.booker ? 'Yes' : '');
    if (p.bannedUntil != null) {
      const until = String(p.bannedUntil || '');
      if (until && until !== 'open' && !/^\d{4}-\d{2}-\d{2}$/.test(until)) throw new Error('Enter the date the player is free to book again.');
      sh.getRange(player.row, 4).setValue(until === 'open' ? 'Banned' : until);
      if (!until) sh.getRange(player.row, 5).setValue('');   // lifting the ban clears its note
    }
    if (p.banNote != null) sh.getRange(player.row, 5).setValue(cleanName_(p.banNote).slice(0, 200));
    if (p.aliases != null) {
      const me = userEmail_().toLowerCase();
      const wanted = splitAliases_([].concat(p.aliases).join(';')).map(a => checkAlias_(a, player, players)).filter(Boolean);
      const keys = wanted.map(a => a.toLowerCase());
      const ash = aliasesSheet_();
      // Remove your aliases for this player that aren't in the new list (bottom up, so rows don't shift).
      readAliases_(players).filter(a => a.by === me && a.playerId === player.id && keys.indexOf(a.alias.toLowerCase()) === -1)
        .map(a => a.row).sort((x, y) => y - x).forEach(r => ash.deleteRow(r));
      wanted.forEach(a => putAlias_(a, player, me, players));
    }
  });
}

/**
 * Record that, for you, a name means this player. p = { alias, playerId }. Each admin has at most one
 * player per alias, so this replaces your earlier choice for that name.
 */
function saveAlias(p) {
  return withLock_(() => {
    const players = readPlayers_();
    const player = players.filter(x => x.id === String(p.playerId))[0];
    if (!player) throw new Error('That player was removed by someone else.');
    const alias = checkAlias_(p.alias, player, players);
    if (alias) putAlias_(alias, player, userEmail_().toLowerCase(), players);
  });
}

// ---------- aliases ----------
// Aliases tab: Alias | Player | Player name | Added by | Updated. One row per admin per alias: an alias
// is what a player shows up as for that admin (usually their name in that admin's phone contacts).
// A row with no "Added by" (typed into the sheet by hand) counts for everyone.

function aliasesSheet_() {
  const sh = sheet_(ALIASES, ALIASES_HEADER);
  // Version 1.2 kept aliases in a fifth Players column; move any there to this tab, for everyone.
  const psh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PLAYERS);
  if (psh && String(psh.getRange(1, 5).getDisplayValue()).trim() === 'Aliases') {
    const n = psh.getLastRow() - 1;
    const rows = [];
    if (n > 0) psh.getRange(2, 1, n, 5).getDisplayValues().forEach(r => {
      splitAliases_(r[4]).forEach(a => { if (String(r[0]).trim()) rows.push([a, String(r[0]).trim().toUpperCase(), cleanName_(r[1]), '', new Date()]); });
    });
    if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, ALIASES_HEADER.length).setValues(rows);
    psh.getRange(1, 5, Math.max(n + 1, 1), 1).clearContent();
  }
  return sh;
}

/** All aliases: { alias, playerId, by (lower-case email, or '' for everyone), row }. Rows naming no known player are skipped. */
function readAliases_(players) {
  const sh = aliasesSheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const byId = indexBy_(players, 'id');
  const byName = {};
  players.forEach(p => { byName[p.name.toLowerCase()] = p.id; });
  const out = [];
  sh.getRange(2, 1, n, 4).getDisplayValues().forEach((r, i) => {
    let alias = cleanName_(r[0]).replace(/^~\s*/, '');
    if (PHONE_RE_.test(alias)) alias = maskPhone_(alias);
    let pid = String(r[1]).trim().toUpperCase();
    if (!byId[pid]) pid = byName[cleanName_(r[2]).toLowerCase()] || '';
    if (alias && pid) out.push({ alias: alias, playerId: pid, by: String(r[3]).trim().toLowerCase(), row: i + 2 });
  });
  return out;
}

/** Set your alias: replaces the row you already have for that name, or adds one. */
function putAlias_(alias, player, me, players) {
  const sh = aliasesSheet_();
  const k = alias.toLowerCase();
  const mine = readAliases_(players).filter(a => a.by === me && a.alias.toLowerCase() === k)[0];
  const values = [alias, player.id, player.name, me, new Date()];
  if (mine) sh.getRange(mine.row, 1, 1, values.length).setValues([values]);
  else sh.appendRow(values);
}

function splitAliases_(text) { return String(text || '').split(/\s*[;\n]\s*/).map(cleanName_).filter(Boolean); }

/** A cleaned alias, or '' if it's just the player's own name. Refuses another player's actual name, which would always win. */
function checkAlias_(alias, player, players) {
  let a = cleanName_(alias).replace(/^~\s*/, '');
  if (PHONE_RE_.test(a)) a = maskPhone_(a);
  const k = a.toLowerCase();
  if (!a || k === player.name.toLowerCase()) return '';
  if (a.length > 60) throw new Error('Keep aliases under 60 characters.');
  if (players.some(x => x.id !== player.id && x.name.toLowerCase() === k)) {
    throw new Error('"' + a + '" is already a player’s name, so it can’t be an alias of ' + player.name + '.');
  }
  return a;
}

function removePlayer(id) {
  return withLock_(() => {
    const players = readPlayers_();
    const player = players.filter(x => x.id === String(id))[0];
    if (!player) return;
    const used = readBookings_(players).filter(b => b.bookerId === player.id || b.opponentIds.indexOf(player.id) !== -1).length;
    const marked = readMarks_(players).filter(m => m.playerId === player.id).length;
    const parts = [];
    if (used) parts.push(used + ' booking' + (used === 1 ? '' : 's'));
    if (marked) parts.push(marked + ' black mark' + (marked === 1 ? '' : 's'));
    if (parts.length) {
      throw new Error(player.name + ' has ' + parts.join(' and ') + ', so can’t be removed. Untick “Books courts” if they no longer book.');
    }
    const ash = aliasesSheet_();
    readAliases_(players).filter(a => a.playerId === player.id).map(a => a.row).sort((x, y) => y - x).forEach(r => ash.deleteRow(r));
    playersSheet_().deleteRow(player.row);
  });
}

// ---------- players ----------

function playersSheet_() {
  const sh = sheet_(PLAYERS, PLAYERS_HEADER);
  // Players tabs made before bans existed (or with an earlier heading) get "Free to book from".
  const h = String(sh.getRange(1, 4).getDisplayValue()).trim();
  if (!h || h === 'Banned until' || h === 'Ban ends') sh.getRange(1, 4).setValue('Free to book from').setFontWeight('bold');
  // (A sheet from 1.2 has "Aliases" here until they're moved to the Aliases tab; leave that alone.)
  if (!String(sh.getRange(1, 5).getDisplayValue()).trim()) sh.getRange(1, 5).setValue('Ban note').setFontWeight('bold');
  return sh;
}

/** Players with their sheet row. Rows typed in by hand without an ID are given one. */
function readPlayers_() {
  const sh = playersSheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const rows = sh.getRange(2, 1, n, 5).getDisplayValues();
  const notes = String(sh.getRange(1, 5).getDisplayValue()).trim() === 'Ban note';
  const out = [];
  let next = 0;
  rows.forEach(r => { const m = String(r[0]).match(/^P(\d+)$/i); if (m) next = Math.max(next, Number(m[1])); });
  rows.forEach((r, i) => {
    const name = cleanName_(r[1]);
    if (!name) return;
    let id = String(r[0]).trim().toUpperCase();
    if (!id) { id = playerId_(++next); sh.getRange(i + 2, 1).setValue(id); }
    const until = normDate_(r[3]);
    out.push({ id: id, name: name, booker: isYes_(r[2]), bannedUntil: until,
      bannedOpen: !until && /^(banned|yes|y|indefinite)/i.test(String(r[3]).trim()),
      banNote: notes ? String(r[4]).trim() : '', row: i + 2 });
  });
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function createPlayer_(name, booker) {
  const sh = playersSheet_();
  const n = sh.getLastRow() - 1;
  let next = 0;
  if (n > 0) sh.getRange(2, 1, n, 1).getDisplayValues().forEach(r => {
    const m = String(r[0]).match(/^P(\d+)$/i); if (m) next = Math.max(next, Number(m[1]));
  });
  const id = playerId_(next + 1);
  sh.appendRow([id, name, booker ? 'Yes' : '']);
  return id;
}

function checkNewName_(name, players, selfId) {
  if (!name) throw new Error('Enter a name.');
  if (PHONE_RE_.test(name) || isUnknownNumber_(name)) throw new Error('Use their name, not a phone number.');
  if (/^(you|me)$/i.test(name)) throw new Error('Use their real name: "' + name + '" means whoever is using the app.');
  if (name.length > 40) throw new Error('Keep names under 40 characters.');
  const clash = players.filter(x => x.id !== selfId && x.name.toLowerCase() === name.toLowerCase())[0];
  if (clash) throw new Error(name + ' is already on the Players list. Add an initial to tell them apart.');
}

/** Rewrite the readable name columns in Bookings and Black marks after a rename. */
function refreshNames_(players) {
  const byId = indexBy_(players, 'id');
  const b = bookingsSheet_();
  const nb = b.getLastRow() - 1;
  if (nb > 0) {
    const ids = b.getRange(2, COL.booker + 1, nb, 2).getDisplayValues();
    const names = ids.map(r => [nameOf_(byId, String(r[0]).trim()), splitIds_(r[1]).map(id => nameOf_(byId, id)).join(', ')]);
    b.getRange(2, COL.bookerName + 1, nb, 2).setValues(names);
  }
  const m = sheet_(MARKS, MARKS_HEADER);
  const nm = m.getLastRow() - 1;
  if (nm > 0) {
    const ids = m.getRange(2, MCOL.player + 1, nm, 1).getDisplayValues();
    m.getRange(2, MCOL.name + 1, nm, 1).setValues(ids.map(r => [nameOf_(byId, String(r[0]).trim())]));
  }
  const a = aliasesSheet_();
  const na = a.getLastRow() - 1;
  if (na > 0) {
    const ids = a.getRange(2, 2, na, 2).getDisplayValues();
    a.getRange(2, 3, na, 1).setValues(ids.map(r => [byId[String(r[0]).trim()] ? byId[String(r[0]).trim()].name : r[1]]));
  }
}

// ---------- bookings ----------

function bookingsSheet_() {
  const sh = sheet_(BOOKINGS, BOOKINGS_HEADER);
  // Sheets made before "opponents" were renamed "players" get their headings updated once.
  const h = sh.getRange(1, COL.opponents + 1, 1, 3).getDisplayValues()[0];
  if (String(h[0]).trim() === 'Opponents') sh.getRange(1, COL.opponents + 1).setValue('Players');
  if (String(h[2]).trim() === 'Opponent names') sh.getRange(1, COL.opponentNames + 1).setValue('Player names');
  return sh;
}

/**
 * All bookings as plain objects. If a row typed in by hand has names but no IDs, the names are
 * looked up on the Players list. Rows without an ID are given one.
 */
function readBookings_(players) {
  const sh = bookingsSheet_();
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const byId = indexBy_(players, 'id');
  const byName = {};
  players.forEach(p => { byName[p.name.toLowerCase()] = p.id; });
  const rows = sh.getRange(2, 1, n, BOOKINGS_HEADER.length).getDisplayValues();
  const out = [];
  rows.forEach((r, i) => {
    const date = normDate_(r[COL.date]);
    const court = Number(r[COL.court]);
    const start = time_(r[COL.start]);
    let minutes = Number(r[COL.minutes]);
    if (!minutes && start && time_(r[COL.finish])) minutes = toMin_(time_(r[COL.finish])) - toMin_(start);
    if (!date || !court || !start || !(minutes > 0)) return; // skip incomplete rows
    let id = String(r[COL.id]).trim();
    if (!id) { id = newId_(); sh.getRange(i + 2, COL.id + 1).setValue(id); }

    let bookerId = String(r[COL.booker]).trim().toUpperCase();
    if (!byId[bookerId]) bookerId = byName[cleanName_(r[COL.bookerName]).toLowerCase()] || bookerId;
    let opponentIds = splitIds_(r[COL.opponents]).map(x => x.toUpperCase());
    if (!opponentIds.length && String(r[COL.opponentNames]).trim()) {
      opponentIds = String(r[COL.opponentNames]).split(',').map(x => byName[cleanName_(x).toLowerCase()]).filter(Boolean);
    }
    const st = String(r[COL.status]).trim().toLowerCase();
    const status = opponentIds.length ? CONFIRMED : st.indexOf('prov') === 0 ? PROVISIONAL : st ? CONFIRMED : PROVISIONAL;

    out.push({
      id: id, date: date, court: court, start: start,
      end: fromMin_(toMin_(start) + minutes), minutes: minutes,
      status: status, bookerId: bookerId, opponentIds: opponentIds,
      startsAt: startTime_(date, start),
    });
  });
  return out;
}

function findRowById_(sh, id) {
  const n = sh.getLastRow() - 1;
  if (n < 1 || !id) return 0;
  const ids = sh.getRange(2, COL.id + 1, n, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === id) return i + 2;
  return 0;
}

// ---------- black marks & bans ----------

/** All black marks, newest first. Rows typed in by hand with a name but no player ID are matched by name. */
function readMarks_(players) {
  const sh = sheet_(MARKS, MARKS_HEADER);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const byId = indexBy_(players, 'id');
  const byName = {};
  players.forEach(p => { byName[p.name.toLowerCase()] = p.id; });
  const out = [];
  sh.getRange(2, 1, n, MARKS_HEADER.length).getDisplayValues().forEach((r, i) => {
    const date = normDate_(r[MCOL.date]);
    let pid = String(r[MCOL.player]).trim().toUpperCase();
    if (!byId[pid]) pid = byName[cleanName_(r[MCOL.name]).toLowerCase()] || '';
    if (!date || !pid) return;
    let id = String(r[MCOL.id]).trim();
    if (!id) { id = newId_(); sh.getRange(i + 2, MCOL.id + 1).setValue(id); }
    const st = String(r[MCOL.status]).trim().toLowerCase();
    const reasonText = String(r[MCOL.reason]).trim();
    const reason = REASONS.filter(x => x.toLowerCase() === reasonText.toLowerCase())[0] || (reasonText ? 'Other' : 'No-show');
    out.push({
      id: id, date: date, playerId: pid, reason: reason,
      sessionDate: normDate_(r[MCOL.session]), bookingId: String(r[MCOL.booking]).trim(),
      note: String(r[MCOL.note]).trim(),
      status: st.indexOf('clear') === 0 ? MARK_CLEARED : st.indexOf('disput') === 0 ? MARK_DISPUTED : MARK_ACTIVE,
      statusNote: String(r[MCOL.statusNote]).trim(),
    });
  });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

function findMarkRow_(sh, id) {
  const n = sh.getLastRow() - 1;
  if (n < 1 || !id) return 0;
  const ids = sh.getRange(2, MCOL.id + 1, n, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === id) return i + 2;
  return 0;
}

/**
 * Each player's position, for information. Returns { playerId: { calculated: [{from, to, freeFrom, markIds}],
 * bans: [{from, to, freeFrom, source}], banned, counting, nextDropOff, atRisk } } for players with marks
 * or a ban. "to" is the last banned day; "freeFrom" the day they can book again (to + 1).
 *
 * Calculated bans: walking through a player's Active and Disputed marks in date order, once "marks" of
 * them fall within "periodDays" of each other, a ban starts the day after the last one and lasts
 * "banDays" days (a mark on 18 Nov: banned 19 Nov to 18 Dec, free from 19 Dec), and those marks are
 * used up. "marks" = 0 turns this off.
 * If the player has a "Free to book from" date, that is their ban (source 'manual') and replaces the
 * calculated ones; otherwise the calculated bans apply (source 'marks'). "banned" is the ban that
 * hasn't ended yet, including one starting tomorrow.
 */
function standing_(marks, players, config, today) {
  const rule = config.ban;
  const out = {};
  const byPlayer = {};
  marks.forEach(m => { if (m.status !== MARK_CLEARED) (byPlayer[m.playerId] = byPlayer[m.playerId] || []).push(m); });
  players.forEach(p => {
    const list = (byPlayer[p.id] || []).slice().sort((a, b) => a.date.localeCompare(b.date));
    if (!list.length && !p.bannedUntil && !p.bannedOpen) return;
    const calculated = [];
    let pending = [];
    list.forEach(m => {
      pending = pending.filter(x => daysBetween_(x.date, m.date) < rule.periodDays);
      pending.push(m);
      if (rule.marks > 0 && pending.length >= rule.marks) {
        const from = addDays_(m.date, 1), freeFrom = addDays_(from, rule.banDays);
        calculated.push({ from: from, to: addDays_(freeFrom, -1), freeFrom: freeFrom, source: 'marks', markIds: pending.map(x => x.id) });
        pending = [];
      }
    });
    const bans = p.bannedOpen ? [{ from: '', to: '9999-12-31', freeFrom: '', source: 'manual', open: true, note: p.banNote }]
      : p.bannedUntil ? [{ from: '', to: addDays_(p.bannedUntil, -1), freeFrom: p.bannedUntil, source: 'manual', note: p.banNote }] : calculated;
    const current = bans.filter(b => b.to >= today).sort((a, b) => b.to.localeCompare(a.to))[0] || null;
    // Marks still counting towards the next ban (not used up and within the period up to today).
    const counting = pending.filter(x => daysBetween_(x.date, today) < rule.periodDays);
    const nextDropOff = counting.length ? addDays_(counting[0].date, rule.periodDays) : '';
    out[p.id] = {
      calculated: calculated,
      bans: bans,
      banned: current ? { from: current.from, to: current.to, freeFrom: current.freeFrom, source: current.source, open: !!current.open, note: current.note || '' } : null,
      counting: counting.map(x => x.id),
      nextDropOff: nextDropOff,
      atRisk: !current && rule.marks > 1 && counting.length >= rule.marks - 1,
    };
  });
  return out;
}

// ---------- schema & migration ----------

/**
 * Makes sure the Players and Bookings tabs are in the current layout. Converts a sheet from the
 * previous version once: bookers and opponent names become players, and the old Bookings tab is
 * kept as "Bookings (before players)".
 */
function ensureSchema_() {
  const layout = bookingsLayout_();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (layout === 'v1') {
    throw new Error('The Bookings tab is in a much older layout. Rename or delete that tab, then reload: the app will create a new one.');
  }
  if (layout === 'current' && ss.getSheetByName(PLAYERS)) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('The sheet is being updated. Try again in a moment.');
  try {
    const now = bookingsLayout_(); // re-check: someone else may have just done it
    if (now === 'current' && ss.getSheetByName(PLAYERS)) return;
    migrate_(now);
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}

function bookingsLayout_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BOOKINGS);
  if (!sh || sh.getLastColumn() < 1) return 'none';
  const head = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 6)).getDisplayValues()[0].map(s => String(s).trim().toLowerCase());
  if (head[5] === 'status') return 'current';
  if (head[2] === 'start' && head[5] === 'booker') return 'v2';
  if (sh.getLastRow() <= 1 && !head.join('')) return 'none';
  return 'v1';
}

function migrate_(layout) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const players = ss.getSheetByName(PLAYERS) ? readPlayers_() : [];
  const byName = {};
  players.forEach(p => { byName[p.name.toLowerCase()] = p; });
  let next = 0;
  players.forEach(p => { const m = p.id.match(/^P(\d+)$/); if (m) next = Math.max(next, Number(m[1])); });
  const added = [], makeBooker = [];
  function ensure(name, booker) {
    name = cleanName_(name);
    if (!name) return '';
    const k = name.toLowerCase();
    const p = byName[k];
    if (p) { if (booker && !p.booker) { p.booker = true; if (p.row) makeBooker.push(p.row); } return p.id; }
    const np = { id: playerId_(++next), name: name, booker: !!booker };
    byName[k] = np; players.push(np); added.push(np);
    return np.id;
  }

  // Everyone on the old Bookers list becomes a booker.
  const old = ss.getSheetByName(OLD_BOOKERS);
  if (old && old.getLastRow() > 1) old.getRange(2, 1, old.getLastRow() - 1, 1).getDisplayValues().forEach(r => ensure(r[0], true));

  // Convert the previous Bookings layout (… | Booker | Updated | Updated by | ID | Opponent).
  const rows = [];
  let hadOpponentColumn = false;
  if (layout === 'v2') {
    const sh = ss.getSheetByName(BOOKINGS);
    const n = sh.getLastRow() - 1;
    const vals = n > 0 ? sh.getRange(2, 1, n, 10).getDisplayValues() : [];
    // Sheets from before provisional bookings existed have no Opponent column: those bookings were
    // simply bookings, so they come across as Confirmed. With the column, no opponent meant provisional.
    hadOpponentColumn = String(sh.getRange(1, 10).getDisplayValue()).trim().toLowerCase() === 'opponent';
    vals.forEach(r => {
      const date = normDate_(r[0]), start = time_(r[2]);
      let minutes = Number(r[4]);
      if (!minutes && start && time_(r[3])) minutes = toMin_(time_(r[3])) - toMin_(start);
      if (!date || !Number(r[1]) || !start || !(minutes > 0)) return;
      const bookerId = ensure(r[5], true);
      const opps = String(r[9] || '').split(/\s*[,;&\/]\s*|\s+and\s+/i).map(cleanName_).filter(Boolean)
        .map(nm => ensure(nm, false)).filter(pid => pid && pid !== bookerId);
      rows.push({ date: date, court: Number(r[1]), start: start, minutes: minutes, bookerId: bookerId,
        opps: opps.slice(0, 3), updated: r[6], by: r[7], id: String(r[8]).trim() || newId_() });
    });
    let backup = BOOKINGS + ' (before players)', k = 2;
    while (ss.getSheetByName(backup)) backup = BOOKINGS + ' (before players ' + (k++) + ')';
    sh.setName(backup);
  }

  // Write the Players tab.
  const psh = playersSheet_();
  makeBooker.forEach(r => psh.getRange(r, 3).setValue('Yes'));
  if (added.length) psh.getRange(psh.getLastRow() + 1, 1, added.length, 3).setValues(added.map(p => [p.id, p.name, p.booker ? 'Yes' : '']));

  // Write the new Bookings tab.
  const bsh = bookingsSheet_();
  if (rows.length) {
    const byId = indexBy_(players, 'id');
    bsh.getRange(2, 1, rows.length, BOOKINGS_HEADER.length).setValues(rows.map(x => [
      x.date, x.court, x.start, fromMin_(toMin_(x.start) + x.minutes), x.minutes,
      x.opps.length || !hadOpponentColumn ? CONFIRMED : PROVISIONAL, x.bookerId, x.opps.join(', '),
      nameOf_(byId, x.bookerId), x.opps.map(p => nameOf_(byId, p)).join(', '), x.updated, x.by, x.id]));
  }
}

// ---------- settings ----------

function settingsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SETTINGS);
  if (!sh) {
    sh = ss.insertSheet(SETTINGS, 0);
    sh.getRange(1, 1, 30, 3).setNumberFormat('@'); // keep times and lists as plain text
    sh.getRange(1, 1, DEFAULT_SETTINGS.length, 3).setValues(DEFAULT_SETTINGS);
    sh.getRange('A1:B1').setFontWeight('bold');
    sh.getRange('A16:C16').setFontWeight('bold');
    sh.getRange('E16').setValue('One row per session day. Times are 24-hour hh:mm. The list ends at the first blank row.')
      .setFontStyle('italic').setFontColor('#666666');
    sh.autoResizeColumns(1, 3);
  }
  return sh;
}

/**
 * Reads the Settings tab by its labels, so rows can move around.
 * Missing optional settings fall back to defaults. Throws a plain-English
 * error naming the problem row when something is wrong.
 */
function readConfig_() {
  const values = settingsSheet_().getDataRange().getDisplayValues();
  const found = {};
  let dayHeader = -1;
  for (let i = 0; i < values.length; i++) {
    const label = values[i][0].trim().toLowerCase();
    if (label === 'book ahead days') found.ahead = [values[i][1], i];
    else if (label === 'courts') found.courts = [values[i][1], i];
    else if (label.indexOf('indoor courts') === 0) found.indoor = [values[i][1], i];
    else if (label.indexOf('booking length') === 0) found.lengths = [values[i][1], i];
    else if (label.indexOf('start time step') === 0) found.step = [values[i][1], i];
    else if (label.indexOf('confirm player') === 0 || label.indexOf('confirm opponent') === 0) found.confirm = [values[i][1], i];
    else if (label.indexOf('black marks for a ban') === 0) found.banMarks = [values[i][1], i];
    else if (label.indexOf('black mark period') === 0) found.banPeriod = [values[i][1], i];
    else if (label.indexOf('ban length') === 0) found.banDays = [values[i][1], i];
    else if (label.indexOf('players per court') === 0) found.perCourt = [values[i][1], i];
    else if (label.indexOf('periods per session') === 0) found.periods = [values[i][1], i];
    else if (label === 'day' && dayHeader < 0) dayHeader = i;
  }
  const where = k => 'Settings tab, row ' + (found[k][1] + 1);

  if (!found.ahead) throw new Error('Settings tab: add a "Book ahead days" row, e.g. 9.');
  const bookAheadDays = Number(found.ahead[0]);
  if (!(bookAheadDays >= 0 && Math.floor(bookAheadDays) === bookAheadDays)) throw new Error(where('ahead') + ': "Book ahead days" must be a whole number, e.g. 9.');

  if (!found.courts) throw new Error('Settings tab: add a "Courts" row, e.g. 14.');
  const courts = Number(found.courts[0]);
  if (!(courts >= 1 && courts <= 40 && Math.floor(courts) === courts)) throw new Error(where('courts') + ': "Courts" must be a whole number between 1 and 40.');

  // Courts 1 to this number are always shown; the rest only when booked (or when asked for).
  let indoorCourts = Math.min(DEFAULT_INDOOR_COURTS, courts);
  if (found.indoor && found.indoor[0].trim()) {
    indoorCourts = Number(found.indoor[0]);
    if (!(indoorCourts >= 0 && indoorCourts <= courts && Math.floor(indoorCourts) === indoorCourts)) {
      throw new Error(where('indoor') + ': "Indoor courts" must be a whole number from 0 to ' + courts + ' (the number of courts).');
    }
  }

  let lengths = DEFAULT_LENGTHS.slice();
  if (found.lengths && found.lengths[0].trim()) {
    lengths = found.lengths[0].split(/[,;\s]+/).filter(Boolean).map(Number);
    if (!lengths.length || lengths.some(m => !(m >= 15 && m <= 600 && Math.floor(m) === m))) {
      throw new Error(where('lengths') + ': list booking lengths in minutes separated by commas, e.g. 60, 90, 120.');
    }
    lengths = lengths.filter((m, i) => lengths.indexOf(m) === i).sort((a, b) => a - b);
  }

  let step = DEFAULT_STEP;
  if (found.step && found.step[0].trim()) {
    step = Number(found.step[0]);
    if ([5, 10, 15, 20, 30, 60].indexOf(step) === -1) throw new Error(where('step') + ': start time step must be 5, 10, 15, 20, 30 or 60 minutes.');
  }

  let confirmHours = DEFAULT_CONFIRM_HOURS;
  if (found.confirm && found.confirm[0].trim()) {
    confirmHours = Number(found.confirm[0]);
    if (!(confirmHours >= 0 && confirmHours <= 24 * 14 && Math.floor(confirmHours) === confirmHours)) {
      throw new Error(where('confirm') + ': "Confirm players (hours before)" must be a whole number of hours, e.g. 72.');
    }
  }

  let perCourt = 4;
  if (found.perCourt && found.perCourt[0].trim()) {
    perCourt = Number(found.perCourt[0]);
    if (!(perCourt >= 1 && perCourt <= 8 && Math.floor(perCourt) === perCourt)) throw new Error(where('perCourt') + ': "Players per court" must be a whole number, e.g. 4.');
  }

  let periods = 3;
  if (found.periods && found.periods[0].trim()) {
    periods = Number(found.periods[0]);
    if (!(periods >= 1 && periods <= 6 && Math.floor(periods) === periods)) throw new Error(where('periods') + ': "Periods per session" must be a whole number from 1 to 6, e.g. 3.');
  }

  const ban = Object.assign({}, DEFAULT_BAN);
  [['banMarks', 'marks', 'Black marks for a ban', 0, 20], ['banPeriod', 'periodDays', 'Black mark period (days)', 1, 730],
   ['banDays', 'banDays', 'Ban length (days)', 1, 365]].forEach(x => {
    const f = found[x[0]];
    if (!f || !f[0].trim()) return;
    const v = Number(f[0]);
    if (!(v >= x[3] && v <= x[4] && Math.floor(v) === v)) throw new Error(where(x[0]) + ': "' + x[2] + '" must be a whole number between ' + x[3] + ' and ' + x[4] + '.');
    ban[x[1]] = v;
  });

  if (dayHeader < 0) throw new Error('Settings tab: add a row with "Day | Start | Finish" headings above the session days.');
  const sessions = [];
  for (let i = dayHeader + 1; i < values.length; i++) {
    const dayText = values[i][0].trim();
    if (!dayText) break; // a blank row ends the session list
    const at = 'Settings tab, row ' + (i + 1);
    if (/^(tournament sheet|player page)/i.test(dayText)) continue;   // tournament rows may sit anywhere
    const dow = dayIndex_(dayText);
    if (dow < 0) throw new Error(at + ': "' + dayText + '" is not a day of the week.');
    if (sessions.some(s => s.dow === dow)) throw new Error(at + ': ' + DAY_NAMES[dow] + ' is listed twice.');
    const start = time_(values[i][1]), end = time_(values[i][2]);
    if (!start || !end) throw new Error(at + ': enter Start and Finish as 24-hour times, e.g. 06:30.');
    if (end <= start) throw new Error(at + ': Finish must be after Start.');
    sessions.push({ dow: dow, day: DAY_NAMES[dow], start: start, end: end });
  }
  if (!sessions.length) throw new Error('Settings tab: list at least one session day under the "Day" heading.');
  sessions.sort((a, b) => ((a.dow + 6) % 7) - ((b.dow + 6) % 7)); // Monday first

  return { bookAheadDays: bookAheadDays, courts: courts, indoorCourts: indoorCourts, lengths: lengths, step: step, confirmHours: confirmHours,
    ban: ban, perCourt: perCourt, periods: periods, sessions: sessions };
}

function dayIndex_(text) {
  const t = text.toLowerCase();
  for (let i = 0; i < 7; i++) {
    const name = DAY_NAMES[i].toLowerCase();
    if (t === name || (t.length >= 3 && name.indexOf(t) === 0)) return i;
  }
  return -1;
}

// ---------- helpers ----------

function withLock_(fn) {
  ensureSchema_();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('Someone else is saving. Try again in a moment.');
  try { fn(); SpreadsheetApp.flush(); }
  finally { lock.releaseLock(); }
  return getData();
}

function validateDateCourt_(config, date, court) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date.');
  const session = config.sessions.filter(s => s.dow === dow_(date))[0];
  if (!session) throw new Error('There is no Breakfast Tennis session on that day.');
  if (!(court >= 1 && court <= config.courts && Math.floor(court) === court)) throw new Error('Court must be 1–' + config.courts + '.');
  const ahead = daysBetween_(today_(), date);
  if (ahead > config.bookAheadDays) {
    throw new Error('Bookings open ' + config.bookAheadDays + ' days ahead. This session opens on ' + addDays_(date, -config.bookAheadDays) + '.');
  }
  return session;
}

function sheet_(name, header, book) {
  const ss = book || SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (sh) {
    // A tab with this name already exists. Use it only if it's the app's (its first two headings match,
    // or it's empty); otherwise stop rather than write into someone else's tab.
    const top = sh.getRange(1, 1, 1, 2).getDisplayValues()[0].map(v => String(v).trim().toLowerCase());
    if (!top[0] && !top[1] && sh.getLastRow() <= 1) {
      sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
      sh.setFrozenRows(1);
    } else if (top[0] !== header[0].toLowerCase() || top[1] !== header[1].toLowerCase()) {
      throw new Error('This spreadsheet already has a tab called "' + name + '" that isn’t the app’s (its first headings aren’t "' +
        header[0] + '" and "' + header[1] + '"). Rename that tab, then reload; the app will create its own.');
    }
  }
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold');
    sh.setFrozenRows(1);
    if (name === BOOKINGS) sh.getRange('A:D').setNumberFormat('@');   // dates and times as plain text
    if (name === SIGNUPS) sh.getRange('A:A').setNumberFormat('@');
  }
  return sh;
}

function indexBy_(list, key) { const o = {}; list.forEach(x => { o[x[key]] = x; }); return o; }
function nameOf_(byId, id) { return byId[id] ? byId[id].name : (id || ''); }
function splitIds_(text) { return String(text || '').split(/[,;\s]+/).map(s => s.trim()).filter(Boolean); }
function cleanName_(s) { return String(s == null ? '' : s).trim().replace(/\s+/g, ' '); }
function isYes_(v) { return /^(yes|y|true|x|✓|1)$/i.test(String(v).trim()); }
function playerId_(n) { return 'P' + String(n).padStart(4, '0'); }
function newId_() { return Utilities.getUuid().slice(0, 8); }

function userEmail_() {
  try { return Session.getActiveUser().getEmail() || ''; } catch (e) { return ''; }
}

/** "6:30", "06:30", "6:30:00" or "6:30 AM" → "06:30"; anything else → "". */
function time_(text) {
  const m = String(text == null ? '' : text).trim().match(/^(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?$/i);
  if (!m) return '';
  let h = Number(m[1]);
  const min = Number(m[2]);
  if (m[3]) {
    if (h < 1 || h > 12) return '';
    h = (h % 12) + (/^p/i.test(m[3]) ? 12 : 0);
  }
  if (h > 23 || min > 59) return '';
  return fromMin_(h * 60 + min);
}
function toMin_(hhmm) { const p = hhmm.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function fromMin_(m) { const h = Math.floor(m / 60), x = m % 60; return (h < 10 ? '0' : '') + h + ':' + (x < 10 ? '0' : '') + x; }

/** 'yyyy-mm-dd' or UK 'dd/mm/yyyy' → 'yyyy-mm-dd'; anything else → ''. */
function normDate_(text) {
  const t = String(text).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t;
  const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return m[3] + '-' + (m[2].length < 2 ? '0' : '') + m[2] + '-' + (m[1].length < 2 ? '0' : '') + m[1];
  return '';
}

function tz_() { return Session.getScriptTimeZone() || 'Europe/London'; }
function today_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
/** Milliseconds timestamp of a booking's start, in the club's time zone (handles clock changes). */
function startTime_(ymd, hhmm) { return Utilities.parseDate(ymd + ' ' + hhmm, tz_(), 'yyyy-MM-dd HH:mm').getTime(); }
function utc_(ymd) { const p = String(ymd).split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); }
function dow_(ymd) { return new Date(utc_(ymd)).getUTCDay(); }
function addDays_(ymd, n) { return new Date(utc_(ymd) + n * 86400000).toISOString().slice(0, 10); }
function daysBetween_(a, b) { return Math.round((utc_(b) - utc_(a)) / 86400000); }
