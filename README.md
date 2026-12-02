# Breakfast Tennis court bookings — setup

A small web app for the admin team to record court bookings, sign-ups and black marks for Breakfast Tennis sessions. Each session shows one lane per court on a time axis, with the published session times marked, so it's easy to see which courts are covered for the whole session, partly covered, or free. Data is stored in a Google Sheet; the page is served by Google Apps Script.

Bookings are individual time slots: a court can have several in one session (for example 06:00–07:00 and 07:00–08:30), and a booking may start before or finish after the session's published times, as long as it overlaps the session.

## Files

- `Code.gs` — server code (reads and writes the sheet, enforces the rules)
- `Index.html` — the page
- `appsscript.json` — project settings (London time zone, sign-in and access)
- `extension/` — Eggstension, the optional browser extension that reads the WhatsApp poll (see its README)

## Setup (about 10 minutes)

1. Create a new Google Sheet (or open your existing tracker). The app adds six tabs, **Settings**, **Players**, **Bookings**, **Black marks**, **Sign-ups** and **Aliases**, and never touches other tabs.
2. In the sheet: **Extensions → Apps Script**.
3. Replace the contents of `Code.gs` with this `Code.gs`.
4. Click **+ → HTML**, name it `Index` (exactly), and paste in `Index.html`.
5. **Project Settings (gear) → tick "Show appsscript.json manifest file in editor"**, then paste in `appsscript.json`.
6. Back in the editor, choose the `setup` function and click **Run**. Approve the permissions. This creates the tabs.
7. **Deploy → New deployment → Web app**. Check it shows *Execute as: User accessing the web app* and *Who has access: Anyone with a Google account*. Click **Deploy** and copy the web app URL.
8. Share the **Google Sheet** with each admin as an **Editor**. Send them the web app URL.

## Using it

- **Add a booking:** tap **+** at the end of a court's lane (it starts at the court's first uncovered time and picks a length that fills the gap), or tap an empty spot on the lane to start at that time.
- **Change or delete a booking:** tap the green block.
- The form shows the finish time, notes when a booking starts before or runs past the session, and won't save if it clashes with another booking on that court.
- Court numbers are coloured by coverage of the published session: green = covered, yellow = partly, dashed = free.
- Each session is split into **periods** (3 by default), each a short timed match after which players change courts. Dotted lines on each court mark them. A court counts for a period only if it's booked for the whole of it.
- Each session's header shows players (from its sign-ups) against courts booked per period, with a verdict (courts needed = players ÷ 4, rounded up): for example "18 players · 5 / 5 / 4 courts · Period 3: book 1 more". When every period has the same number of courts it just says "4 courts". The week line says how many sessions are short of courts.

### Players

The **Players** view lists everyone who books courts or plays on a booking. Each player has a fixed ID (P0001, P0002 …) that bookings and attendance use, so renaming a player updates them everywhere.

- **Booker**: tick for the people who book courts. Only bookers appear under "Booked by" in the booking form.
- **Rename** and **Remove**: a player who is on a booking or has a black mark can't be removed; untick Booker instead.
- Names must be unique; add an initial to tell two people apart.
- **Aliases** ("aka"): other names a player signs up under, usually their name in an admin's phone contacts, such as "Bob Tennis".
  - Each admin has their own, because contacts differ: your "Dave" may not be someone else's.
  - The Players list shows each alias with whose it is, for example "aka Bob Tennis (you), Bobby (ann)".
  - **Edit** a player to change *your* aliases for them, separated by `;`. Other admins' aliases are theirs to change, or edit the **Aliases** tab.
  - An alias can't be another player's actual name. The Players search finds people by alias too.
  - **Renaming** a player keeps their old name as an alias for everyone, so sign-up lists saved or pasted with the old name still match them.

### Players on a booking and booking status

- Besides the booker, each booking can name **up to 3 players**, picked from the Players list. You don't need to name everyone who'll play. Add new people on the Players view first.
- A booking with at least one player named is **Confirmed**.
- A booking with no players named, made **more than 72 hours ahead**, starts as **Provisional** (hatched, "Prov" tag), with the deadline for naming players. One made **inside 72 hours** starts as **Confirmed**. The 72 comes from **Confirm players (hours before)** in Settings.
- When no players are named you can switch the status between Provisional and Confirmed yourself, for example once you've checked the club system.
- A provisional booking still with no players named at the deadline is flagged **"Cancelled?"** (orange), because the club may have cancelled it. Nothing is blocked: check the club system, then name the players, mark it confirmed, or delete it.
- The **Needs players** list at the top of the Sessions view shows "Cancelled?" bookings and any provisional booking whose deadline is within 2 days. Tap one to open it.

### Sign-ups

Players sign up for each session through the weekly WhatsApp poll, but some don't use the poll or WhatsApp. Each session card has a **Sign-ups** section with two lists:

- **From the WhatsApp poll**: filled in by the Eggstension extension (see `extension/README.md`), or paste the names from the poll, one per line. Each capture replaces this list, so re-capture as votes change during the week.
- **Added by hand**: people who aren't on the poll. This list is kept when the poll list is replaced.
- Both boxes tidy pasted text: numbering, bullets, WhatsApp chat prefixes ("[21/11/2026, 19:02] Ann: …"), "~" and "(you)" are removed; blank lines and repeated names are ignored. A single line of names separated by commas also works.
- Everyone on either list counts once. The section shows how many signed up (and how many by hand), the courts needed (players ÷ 4, rounded up: 13 players need 4 courts), how many courts are booked, and a short verdict: "Book 1 more", "Just right" or "1 spare".
- Names that match an alias are shown, counted and saved as that player's name, so "Bob Tennis" from the poll becomes "Bob S". In order, a name means:
  1. the player with that name;
  2. the player **you** gave that alias;
  3. the player everyone else's aliases agree on.
- If other admins' aliases point at different players and you have none for that name, it's flagged ("Dave?", and "1 to check" on the Sign-ups line) with a **Which?** picker. Pick the player, or someone else entirely.
- Either way, **Match…** and **Which?** save the name as your alias for that player, so it's recognised for you from then on. The name in that session changes straight away, as an unsaved change until you tap **Save sign-ups**.
- Names that aren't on the Players list are shown dashed. They still count. Either:
  - **Match…**: pick the player they are. The name becomes your alias for them. Other admins see it too, until they have their own alias for that name.
  - **+ Add**: add them as a new player, if they'll be named on bookings.
- **Save sign-ups** keeps both lists with the session so the other admins see the same count. Names filled in by Eggstension aren't saved until you tap it; **Undo changes** puts back what was saved. Saving with both boxes empty removes the session's sign-ups.
- **From a phone:** open the poll in the WhatsApp app, tap **View votes**, screenshot it and copy the text from the screenshot (iPhone: Live Text in Photos; Android: Google Lens or **Copy text**). Paste it into the session's **From the WhatsApp poll** box.
  - Vote counts, the time of each vote, day headings, phone numbers and status-bar scraps are dropped, and the `~` before non-contacts is removed. A voter shown only as a phone number still counts.
  - **Paste** (beside the box's label) replaces the names with what you copied, in one tap. If the browser won't let the app read the clipboard, it clears the box and puts the cursor in it instead: long-press and tap Paste.
  - **Clear** (beside the box's label) empties it, ready for a fresh paste. It's an unsaved change like any other, so **Undo changes** brings the names back.
  - A long list may need a second screenshot: paste its text into the same box, below the first. Names repeated across the two are counted once.
  - If the text covers several days including this session's, only this session's day is kept, and the app says what it left out. Text headed only with another day is pasted whole, with a note to check you're in the right session.
  - Your own vote shows as **You**, which means a different person for each admin. Pick yourself under **Who are you?** once and it's recognised for you from then on. Until then, the list can't be saved or copied, so "You" never reaches the sheet or the group. "You" and "Me" can't be player names either.
- **Copy list** copies a numbered list ready to post in the WhatsApp group ("Breakfast Tennis Wed 2 Dec 06:30–08:00", the names, and the number of players). If the copy doesn't work in your browser, the list appears in a box below to select and copy. If there are unsaved changes, the button reads **Save and copy list** and saves them first, so the list you post is the one the other admins see.
- Sign-ups work for sessions whose bookings haven't opened yet.

The screens keep text short; this README has the detail.

### Black marks and bans

The club's systems are the record for bookings, black marks and bans; this app is the admin team's working copy. So black marks and bans are **information only**: they never block or change a booking, and the club's own record always comes first.

Black marks are given by the club, for a no-show, being a few minutes late, or sometimes a fault in the club's attendance system. Record them on the **Players** view with **Add black mark**: any player, a date, a reason (No-show, Late, System fault, Other), optionally the session or booking it relates to, and a note.

- **Status:** **Active**, **Disputed** (you're asking the club managers to clear it) or **Cleared**, with a status note such as "Emailed the club manager on 21 Nov".
- **Worked-out bans (a guide):** the app applies the club's usual rule to Active and Disputed marks: 3 within 90 days means a 30-day court and lesson ban. It starts the day after the third mark, because the club's system runs overnight, and lasts 30 days: a third mark on Wed 18 Nov means banned from Thu 19 Nov to Fri 18 Dec, free to book again on Sat 19 Dec. A mark added today shows its ban as starting tomorrow. The marks that led to a ban are used up and labelled **Led to ban**. The 3, 90 and 30 are Settings rows; set **Black marks for a ban** to `0` to turn the calculation off.
- **The club's ban date:** open a player with **Edit** and set **Free to book from** to the date the club says they can book again. It replaces the worked-out ban for that player, whether it's longer, shorter or already over. Leave it empty to use the worked-out date.
- **Mark as banned:** for a ban the club has given, with or without black marks recorded here. Pick the player, choose **No end date yet** or the date they're **free to book from**, and add a note if you like (such as "Club email, 28 Nov"). It replaces any ban worked out from marks. Use **Change** beside them under **Banned** to set an end date when you hear one, or **Lift ban**.
- **Banned now** and **One mark from a ban** at the top of the Black marks panel show who is banned and until when, and whose marks to try to get cleared first, with the date their oldest counting mark drops off.
- The mark form shows what the usual rule would make of a mark before you save, for example "By the usual rule, this means a ban for Chris Wood from Sun 22 Nov to Mon 21 Dec, free to book again Tue 22 Dec".
- **Bookings:** anyone can be recorded as a booker or player, banned or not. The booking form just notes "Ann Lee has a ban recorded on this date (free to book from 14 Dec)" for information.

## Settings tab

Change these in the sheet; the app picks them up the next time anyone loads or refreshes the page. No code changes or redeploy needed.

| Setting | Default | Meaning |
|---|---|---|
| Book ahead days | 9 | Bookings open this many days before a session. Later sessions are locked, show their opening date, and the server refuses them. |
| Courts | 14 | Number of courts shown for each session. |
| Booking lengths (minutes) | 60, 90, 120 | The lengths offered in the booking form, separated by commas. |
| Confirm players (hours before) | 72 | A booking with no players named is *provisional*. Players must be named this many hours before it starts, or the club cancels it. If this row is missing, 72 is used. An older sheet's "Confirm opponent (hours before)" row also works. |
| Black marks for a ban | 3 | Active or disputed black marks within the period that lead to a worked-out ban. `0` turns the calculation off. If this row is missing, 3 is used. |
| Black mark period (days) | 90 | How many days black marks count for. If missing, 90. |
| Ban length (days) | 30 | How many days a ban lasts, starting the day after the last mark; the player is free to book again the day after. If missing, 30. |
| Players per court | 4 | Used by Sign-ups to work out courts needed. If missing, 4. |
| Periods per session | 3 | How many equal periods a session is split into for counting courts. If missing, 3. |
| Start time step (minutes) | 30 | Start times offered in the form (30 gives 06:00, 06:30, 07:00 …). Use 5, 10, 15, 20, 30 or 60. |

Below that, one row per session day:

| Day | Start | Finish |
|---|---|---|
| Wednesday | 06:30 | 08:00 |
| Friday | 06:30 | 08:00 |
| Sunday | 07:00 | 08:30 |

- **Day** can be written in full or shortened (Wed, Thurs). Each day may appear once.
- **Start** and **Finish** are the published session times, 24-hour. Bookings can go outside them (e.g. a Sunday court kept until 09:00 is just a booking that finishes at 09:00).
- Add a day by adding a row; remove one by deleting its row. The list ends at the first blank row.

If something in the tab doesn't make sense (a misspelt day, Finish before Start), the app shows a message naming the row to fix instead of loading.

## Who can use it

The app runs as the person using it, so access is controlled by the sheet's sharing:

- People the sheet is shared with as Editor can view and change bookings. They sign in with their Google account and approve the app once on first use (Google may show an "unverified app" screen: choose **Advanced → Go to …**).
- Anyone else who opens the link sees a message asking them to get access to the sheet. They can't read or change anything.
- Every booking records the editor's email in the **Updated by** column.

To remove someone, remove them from the sheet's sharing.

### If an admin sees the page but no bookings

The message under the title names the Google account the app is running as, and quotes Google's error:

- **"…can't open the bookings sheet"**: share the sheet with that exact address as an **Editor** (add the address directly; "anyone with the link" isn't enough).
- **"…couldn't tell which of your accounts to use"**: they're signed in to several Google accounts. Open the link in a private/incognito window and sign in with only the account the sheet is shared with.
- Make sure they're using the deployment link ending in `/exec`, not `/dev`.

## Updating the code

After editing, use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. The URL stays the same.

### Versions

The app's version is shown at the bottom of the page. Anyone with the page open when a new version is deployed sees "A new version of the app is available" with a **Reload** link within 30 seconds, so admins don't keep working on old code.

To release:

1. **App:** raise `APP_VERSION` at the top of `Code.gs` (1.1.0 → 1.2.0 for a feature, 1.1.1 for a fix), then deploy a new version as above. Without the bump, open pages won't know there's anything new.
2. **Eggstension:** raise `"version"` in `extension/manifest.json` **and** `EXTENSION_VERSION` in `Code.gs` to the same number, then deploy the app.
   - The app tells anyone who opens it from an older Eggstension to update.
   - Eggstension's popup also shows "v… is available" once the new `manifest.json` is pushed to `extension/` in the GitHub repo (`isensible/breakfast-tennis`, branch `main`).
3. Commit both to GitHub, so the repo matches what's deployed.

### Upgrading to 1.5.0 (club bans without an end date)

The **Players** tab gains a fifth column, **Ban note**, added the first time the new version runs.

### Upgrading to 1.3.0 (aliases per admin)

A new **Aliases** tab is added the first time the new version runs. If you used 1.2, its aliases (in a fifth **Players** column) are moved to the new tab as aliases for everyone, and that column is cleared.

### Upgrading to separate poll and hand-added sign-ups

The **Sign-ups** tab gains a sixth column, **Poll names**, which is added the first time the new version runs. Names already saved stay in **Names** and show under **Added by hand**. After your first capture from the poll, anyone on both lists is counted once; clear them from **Added by hand** whenever you like.

### Earlier versions

The app no longer uses an **Attendance** tab. If your sheet has one from an earlier version, it's left alone; delete it whenever you like.

### Upgrading a sheet set up with an earlier version (Bookers tab)

The first time the new version runs, it converts the sheet once:

- Everyone on **Bookers** becomes a player with Booker ticked.
- **Bookings** is rebuilt in the new layout and the old tab is kept as **Bookings (before players)**. Bookings from a sheet without an Opponent column come across as **Confirmed** (they were never provisional). Rows without an ID get one.
- New tabs are added: **Players**, **Black marks**, **Sign-ups**. New Settings rows are optional; missing ones use their defaults.
- Nothing else is changed. If a tab you already have shares a name with one the app needs (for example your own "Players"), the app stops and asks you to rename it, rather than writing into it.

Safe way to upgrade:

1. **Back up:** in the spreadsheet, **File → Make a copy**. The copy includes the script.
2. **Rehearse on the copy (recommended):** in the copy, **Extensions → Apps Script**, paste the new `Code.gs` and `Index.html`, choose `setup` and **Run**. Then **Deploy → Test deployments → Web app** and open the URL. Check the bookings, Players list and Settings look right.
3. **Upgrade the real sheet:** paste the same code into the real sheet's Apps Script, **Run** `setup`, check it, then **Deploy → Manage deployments → Edit → Version: New version → Deploy**. The link stays the same.
4. **Tidy up:** check the Players list for duplicates or nicknames and rename where needed; set **Free to book from** for anyone banned. Delete **Bookers** and **Bookings (before players)** once you're happy.

If anything looks wrong, the copy from step 1 has everything as it was.

## Editing the sheet by hand

**Players**: ID | Name | Booker | Free to book from | Ban note. **Free to book from** is a date, or `Banned` for a club ban with no end date yet. Leave ID blank on rows you add; the app fills it in. Put `Yes` under Booker for bookers. **Free to book from** is the date the club says a banned player can book again, as `yyyy-mm-dd`; it replaces the worked-out ban. (Earlier versions called this column "Banned until" or "Ban ends"; it's renamed on first load.)

**Bookings**: Date | Court | Start | Finish | Minutes | Status | Booker | Players | Booker name | Player names | Updated | Updated by | ID

- Date as `yyyy-mm-dd` (e.g. `2026-11-11`) or `dd/mm/yyyy`; Court as a number; Start as `hh:mm`.
- Fill in either **Minutes** or **Finish**; the app works out the other.
- **Status** is `Provisional` or `Confirmed`.
- **Booker** and **Players** hold player IDs (players separated by commas). On a row you add by hand you can leave them blank and type names under **Booker name** / **Player names** instead; they're matched to the Players list.
- Leave **ID** blank on rows you add; the app fills it in.

**Aliases**: Alias | Player | Player name | Added by | Updated. One row per admin per alias. **Player** is a player ID; on a row you add by hand you can leave it blank and type the name under **Player name**. **Added by** is the admin's email; leave it blank for an alias that applies to everyone.

**Sign-ups**: Date | Names | Count | Updated | Updated by | Poll names. **Names** are the people added by hand and **Poll names** those from the WhatsApp poll, one per line in each. Count (everyone on either list, once) is filled in by the app.

**Black marks**: ID | Date | Player | Reason | Session | Booking | Note | Status | Status note | Player name | Updated | Updated by. Player is a player ID; on a row you add by hand you can leave it blank and type the name under **Player name**. Reason is `No-show`, `Late`, `System fault` or `Other`; Status is `Active`, `Disputed` or `Cleared`.

## Deployments

### `breakfast-tennis`

#### v1 `AKfycbyTcKlg_Dc93scNIxOrgQYwOzSlj0VQm0JRWcWqw9gXBulBGowHYAedBqDJg-0Nq-lN`

Click here -> https://script.google.com/macros/s/AKfycbyTcKlg_Dc93scNIxOrgQYwOzSlj0VQm0JRWcWqw9gXBulBGowHYAedBqDJg-0Nq-lN/exec

