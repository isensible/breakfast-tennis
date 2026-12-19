# Breakfast Tennis court bookings — setup

A small web app for the admin team to record court bookings, sign-ups and black marks for Breakfast Tennis sessions. Each session shows one lane per court on a time axis, with the published session times marked, so it's easy to see which courts are covered for the whole session, partly covered, or free. Data is stored in a Google Sheet; the page is served by Google Apps Script.

Bookings are individual time slots: a court can have several in one session (for example 06:00–07:00 and 07:00–08:30), and a booking may start before or finish after the session's published times, as long as it overlaps the session.

## Files

- `Code.gs` — server code (reads and writes the sheet, enforces the rules)
- `Index.html` — the page
- `Tournament.gs` — server code for tournaments (a second script file in the same project)
- `appsscript.json` — project settings (London time zone, sign-in and access)
- `extension/` — Eggstension, the optional browser extension that reads the WhatsApp poll (see its README)

## Setup (about 10 minutes)

1. Create a new Google Sheet (or open your existing tracker). The app adds six tabs, **Settings**, **Players**, **Bookings**, **Black marks**, **Sign-ups** and **Aliases**, and never touches other tabs.
2. In the sheet: **Extensions → Apps Script**.
3. Replace the contents of `Code.gs` with this `Code.gs`.
4. Click **+ → HTML**, name it `Index` (exactly), and paste in `Index.html`.
   Then **+ → Script**, name it `Tournament`, and paste in `Tournament.gs`.
5. **Project Settings (gear) → tick "Show appsscript.json manifest file in editor"**, then paste in `appsscript.json`.
6. Back in the editor, choose the `setup` function and click **Run**. Approve the permissions. This creates the tabs.
7. **Deploy → New deployment → Web app**. Check it shows *Execute as: User accessing the web app* and *Who has access: Anyone with a Google account*. Click **Deploy** and copy the web app URL.
8. Share the **Google Sheet** with each admin as an **Editor**. Send them the web app URL.

## Using it

The app has four tabs: **Sessions**, **Players**, **Marks** and **Tournament**.

### Sessions

- **Courts shown:** the indoor courts (1–10) always show, so gaps between booked courts are easy to spot when trying for courts next to each other. Outdoor courts (11–14) show only when one is booked; tap **Show courts 11–14** under a session to see them all. The split comes from **Indoor courts** in Settings.
- **Add a booking:** tap **+** at the end of a court's lane. It starts at the court's first uncovered time and picks a length that fills the gap; change either in the form.
- **Change or delete a booking:** tap its block.
- The form shows the finish time, notes when a booking starts before or runs past the session, and won't save if it clashes with another booking on that court.
- Court numbers are coloured by coverage of the published session: green = covered, yellow = partly, dashed = free.
- Each session is split into **periods** (3 by default), each a short timed match after which players change courts. Dotted lines on each court mark them. A court counts for a period only if it's booked for the whole of it.
- Each session's header shows players (from its sign-ups) against courts booked per period, with a verdict (courts needed = players ÷ 4, rounded up): for example "18 players · 5 / 5 / 4 courts · Period 3: book 1 more". When every period has the same number of courts it just says "4 courts". The week line says how many sessions are short of courts.

### Players on a booking and booking status

- Besides the booker, a booking can name **up to 3 players**. The form shows one player box; tap **+ Another player** for more. You don't need to name everyone who'll play. Add new people on the Players tab first.
- A booking with at least one player named is **Confirmed**.
- A booking with no players named, made **more than 72 hours ahead**, starts as **Provisional** (hatched, "Prov" tag). The form says when players must be named by. One made **inside 72 hours** starts as **Confirmed**. The 72 comes from **Confirm players (hours before)** in Settings.
- A provisional booking still with no players named at the deadline is flagged **"Cancelled?"** (orange), because the club may have cancelled it. Nothing is blocked: check the club system, then name a player, tap **Still booked on the club system** (it saves as Confirmed), or delete it.
- The **Needs players** list at the top of the Sessions tab shows "Cancelled?" bookings and any provisional booking whose deadline is within 2 days. Tap one to open it.

### Sign-ups

Players sign up for each session through the weekly WhatsApp poll, but some don't use the poll or WhatsApp. Each session card has a **Sign-ups** section. **Changes save automatically**: a moment after you stop typing, when you leave the box, or straight away for everything else. The line beside **Copy list** says "Saving…", "Saved" or what's stopping it.

- **From the WhatsApp poll:** filled in by Eggstension (see `extension/README.md`), or paste the names, one per line. Each capture replaces this list, so re-capture as votes change during the week. A capture or a **Paste** saves straight away and offers **Undo**.
- **Add someone not on the poll:** type their name and tap **Add**. Names added this way show with **×** to remove them. They're kept when the poll list is replaced.
- Pasted text is tidied: numbering, bullets, WhatsApp chat prefixes ("[21/11/2026, 19:02] Ann: …"), "~" and "(you)" are removed, phone numbers become "Unknown …" and their last 4 digits; blank lines and repeated names are ignored. A single line of names separated by commas also works.
- **Players:** a headcount you can type in, for working out courts without names or pasting the poll (for example, 18 when only 12 are named yet). When it's more than the names, the header uses it and says "18 players (12 named)". It's separate from the poll's vote count and never stops a save.
- Everyone signed up counts once, and shows as a name chip. The session header shows the count and the verdict.
- Names that match an alias are shown, counted and saved as that player's name, so "Bob Tennis" from the poll becomes "Bob S". In order, a name means:
  1. the player with that name;
  2. the player **you** gave that alias;
  3. the player everyone else's aliases agree on.
- **Names with "?"** (dashed) aren't a player on the list yet. They still count. Tap one to say who it is:
  - pick the player (it becomes your alias for them, so it's recognised for you from then on); or
  - **Add as a new player**: type the name everyone will know them by (it starts as the WhatsApp name), and choose whether to **Remember** the WhatsApp name as your alias for them. Unticked, only this list changes, and the name shows with "?" again in the next poll.
  - If other admins' aliases point at different players, those players are listed first, and the **Sign-ups** line says "1 to check".
- **"You"** is your own vote, which means a different person for each admin. Tap **You ?** and pick yourself once; it's recognised for you from then on. Until then the sign-ups aren't saved or copied, so "You" never reaches the sheet or the group.
- **From a phone** (**How?** beside the poll box shows these steps): open the poll in the WhatsApp app, tap **View votes**, screenshot it, and open the screenshot so its text can be selected (iPhone: in Photos with **Live Text**; Android: with Google Lens or Gemini). Touch and hold the text, tap **Select all**, then **Copy**. Tap **Paste** beside the poll box. There's no need to edit the copied text first:
  - Vote counts, the time of each vote, day headings, phone numbers and status-bar scraps are dropped, and the `~` before non-contacts is removed. A voter shown only as a phone number (someone not in your contacts) still counts, as "Unknown …4585" (the last 4 digits): phone numbers are never shown or saved. Tap it to pick who it is, or type their name to add them; the app recognises that number for you from then on.
  - Live Text can pick up scraps from outside the poll. The poll's vote count ("9 votes") is used to stop at that many voters, and the app says how many extra lines it left out. With **Paste more**, it stops once the list reaches the count from the first screenshot. A cut-off day name on its own line ("Monda") is dropped too.
  - The vote count is saved with the names (**Poll votes** in the sheet) and shown under the poll box ("Poll: 9 votes, so 9 names to save"). Eggstension (1.5.0 or later) sends it too. Text pasted with no vote count clears it.
  - While there's a vote count, the poll names are saved only when there are exactly that many. Until then the line by **Copy list** says, for example, "Not saved: 8 names for 9 votes", and the Sign-ups heading shows "8 of 9 voters". **Paste more** or type the missing name into the box, and it saves. Names added by hand (**Add someone not on the poll**) don't count towards it. **Don't check** removes the vote count if it's ever wrong.
  - If the browser won't let the app read the clipboard, the box is selected instead: long-press it and tap Paste.
  - A long list may need more than one screenshot. After a paste the link reads **Paste more** for 15 minutes: copy the next screenshot's text and tap it to add those names to the list instead of replacing it. Names on more than one screenshot count once, and each paste has **Undo**. After 15 minutes the link is back to **Paste**, so a fresh capture later in the week replaces the old list.
  - If the text covers several days including this session's, only this session's day is kept, and the app says what it left out. A later screenshot that carries on this session's list and runs into the next day's heading keeps just the names before that heading. Text headed only with another day is pasted whole, with a note to check you're in the right session.
- **Copy list** copies a numbered list ready to post in the WhatsApp group ("Breakfast Tennis Wed 2 Dec 06:30–08:00", the names, and the number of players). If the copy doesn't work in your browser, the list appears in a box below to select and copy.
- Sign-ups work for sessions whose bookings haven't opened yet.

The screens keep text short; this README has the detail.

### Tournament

Runs a doubles tournament in a session's time slot, for example a charity morning. Tap **Start a tournament**, pick the session, give it a name and **Start**. The session's card on the Sessions tab then links to it.

1. **Players.** Who plays is the session's sign-ups (add a stand-in with **Add**, which adds them to the sign-ups). Rate each player: **F** or **M**, and ability **1** (newer to the game) to **5** (strongest). Ratings save a moment after you tap, are kept for the next tournament, and are never in anything copied to the group. Players to rate are listed first; rated ones are grouped by gender, strongest first. Once the teams are saved the ratings fold away under **Ratings**.
   - **Out** beside a player makes them a reserve: still signed up, but not playing. They're listed under **Sitting out**, with **Play** to bring them back.
2. **Number of teams.** By default it fits the players (30 playing makes 15 teams). Use **−** and **+** to set it yourself, for example 16 teams so there's no bye. When the players and teams don't match, the card says what to do: "16 teams need 32 players and 30 are playing: add 2 stand-ins, or make 15 teams", or "15 teams take 30 players and 33 are playing: sit 3 out…" with **Sit out the last 3 to sign up**. **Fit the players** goes back to the default. If teams are already saved and the number changes, tap **Change**, then **Reshuffle**.
   - **Team of 3:** when there's one player too many for teams of two (33 players and no number set, or 33 for 16 teams), one team has three players who take turns: one sits out each round, a different one each time. It must be three **bookers** (ticked **Books courts** on the Players tab), so the app picks them from the bookers playing, mixed if it can, and the card says so if fewer than 3 bookers are playing. Its strength is the average of its pairs. The fixtures show who sits out (for example "Beth & Carl (Adam sits out)"), and the rules name who sits out which round. Untick **If the numbers are odd, one team of 3 bookers who take turns** to turn it off; then an odd number of players asks you to sit one out or add a stand-in.
3. **Teams.** **Make teams** pairs everyone: as many mixed teams as the numbers allow, then strongest with weakest so team strengths (the two abilities added) come out as even as possible. Each team gets a breakfast name (or, with **Team names: Team numbers** in Settings, just its number). Nothing is saved yet: **Reshuffle** for a different, equally balanced set; tap two players to swap them; rename a team in its box; then **Save teams**. A team that isn't mixed is labelled. The players playing must match the number of teams first (see step 2).
   - If someone drops out, they show dashed under their team, and anyone signed up since shows under **Not in a team**: tap **Change**, tap the newcomer, then the player they replace.
   - **Any pairing can be changed at any time**, even after results are in: tap **Change**, then two players to swap them. A team keeps its number, name and results when its players change.
   - **No-shows on the day:** tap **Change**, tap the player, then **… didn't turn up**. They're marked as sitting out, and anyone left on their own is placed (along with anyone playing who isn't in a team):
     - one left over joins a team of two **bookers**, which becomes a team of 3 taking turns (the one that keeps team strengths most even);
     - the rest are paired with each other by the usual rules (mixed where possible, strongest with weakest), taking over the names of the teams they came from;
     - if there's already a team of 3, or no team of two bookers, the one left over is shown under **Not in a team** to place by hand.
     A message says what happened. Check it, change anything you like, then **Save teams**.
   - **Type in teams** (for teams made outside the app): one team a line, such as `Kippers: Ann, Bob`, `Team 3: Ann & Bob` or just `Ann, Bob` (players split on commas, &, /, + or "and"; aliases work). It starts with the current teams to edit, and checks as you type: every team needs two players (one may have three), and nobody can be in two teams. Anyone not signed up is added to the session's sign-ups; anyone signed up but not in a team sits out; the number of teams follows the list. Teams keep their numbers and names in order (or the number you give with "Team 3"), so results stay with them. **Use these teams** makes the draft: check it, then **Save teams**.
   - When teams come or go, the rounds not yet played need redrawing: the Fixtures card says so and **Redraw** draws them again for the current teams, with no rematches. Results already in are kept; a team that no longer exists drops off the leaderboard.
4. **Fixtures and results.** **Draw fixtures** makes one round per period (3 by default, so 07:00–07:30, 07:30–08:00, 08:00–08:30 on Sundays, unless you change the times: see **Times** below). Matches go on the courts booked for the whole of that round, lowest number first, and the card warns when a round is short of courts. With an odd number of teams one team has a bye each round, a different team each time.
   - **Fixed draw** (default): all rounds drawn at the start, no rematches, so fixtures can be posted beforehand. **Redraw** until a result is in.
   - **Swiss draw** (in Settings): round 1 is drawn at the start; each later round is drawn from the leaderboard once the round before is finished (**Draw round 2**), leaders against leaders, no rematches, the bye to the lowest team that hasn't had one.
   - **Setting the draw yourself** (for a draw made outside the app): **Enter them yourself** instead of **Draw fixtures**, or **Edit** (**Enter by hand** for an empty round) beside any round without results. Each row is a court and two teams; pick **Bye** as the second team for a team without a match, **Add a row** for more, × to remove one. It won't save a team in two matches, a team playing itself, or a court used twice; it points out rematches, teams not playing that round, matches without a court and courts not booked for that round, but saves them. **Save round N** saves that round only. A round with a result in can't be edited: clear its results first. With a fixed draw, an empty round also has **Draw round N** to let the app draw it (no rematches).
   - Tap a match to enter the games each team won (− / + or type), or move it to another court. **Clear result** undoes it. A team's golden egg round is set under the team.
5. **Leaderboard.** Ranked by the tournament's scoring (see below), with ties broken as it says. Updates as results go in; when every round is in it becomes the **Final leaderboard**, with 🏆 for the winners and 🥄 for last place.

Each card (Players, Teams, Fixtures and results, Leaderboard) folds: tap its heading to show or hide it. A folded card still shows how it stands, such as "round 2 of 3", and anything waiting for you, such as "1 score to check". Which cards are open follows the stage: Players and Teams while you set up, then Teams and Fixtures, then Fixtures and the Leaderboard once the fixtures are drawn. Open or close one yourself and that's remembered on your device for that tournament until the next stage.

On the **Sessions** tab each session folds the same way (tap its heading); played sessions start folded, and the heading still shows the headcount and courts. The **player page** has three tabs. **Your team**: pick your team (and enter its code), then your match each round with its time, court and opponent, and **Enter score** (or **Change**, while the organisers are still checking it), plus your golden egg and the rules. **Fixtures**: every round's matches and scores, to read; the round being played is open and your matches are highlighted. **Leaderboard**: to read, with your place ("you're 8th of 15"). The tab you were on is remembered on the phone.

**Scoring** (tournament **Settings → Scoring**). Each round is a timed set; when time's called, finish the point. More games wins; level games is a draw. Three ways to score:

| Scoring | A team scores | A bye scores | Ties go to |
|---|---|---|---|
| **Points** (default) | win 3, draw 2, loss 1 (change them in Settings): everyone scores for getting up early | 2 | game difference, then games won |
| **Games won** | every game it wins, win or lose the match | the round's average games won (rounded) | game difference, then wins |
| **Game difference** | games won minus games lost (6–4 is +2, 4–6 is −2) | 0 | games won, then wins |

A bye scores once the rest of its round is finished.

- **Golden egg 🥚**: each team has one, on the last round unless it's moved. It doubles that team's score for the round: points, games won, or game difference (good or bad: −2 becomes −4). It doesn't double a bye. Tick **Golden eggs** in Settings to use them.

**Times** (tournament **Settings → Times**): a tournament starts with its session's times, split evenly into rounds. Change **Round 1** (the start), any later round's start, or **Finish**, for example round 1 at 07:10. Moving the start or finish respreads the rounds evenly until you set a round by hand; **Split evenly** goes back. Courts count for a round only when booked for the whole of it, so a later finish may need courts booked for longer. Golden egg deadlines (7 minutes after a round starts) follow the times.

**Team names** (tournament **Settings → Team names**): **Breakfast names** (default) or **Team numbers**, which shows every team as "Team 1", "Team 2" and so on, here, on the player page and in everything copied. The breakfast names are kept, so switching back brings them back.

**Rules and player page instructions** (tournament **Settings**): the Rules card is made from the settings. To write your own, type them in **Rules**, one per line (**Start from the usual rules** fills the box to edit). They're shown under Rules, copied by **Copy rules**, and shown on the player page. **Player page instructions** is the "How this page works" text at the top of the player page; leave it blank for the usual instructions.

**Copy rules**, **Copy teams**, **Copy fixtures** and **Copy leaderboard** give text ready to post in the WhatsApp group.

**Settings** also renames or deletes the tournament (its teams and fixtures; ratings are kept). The format can't change once fixtures are drawn.

### Player page (players enter their own scores)

An optional second web app that players open on their phones: no sign-in, no access to any sheet. It shows the leaderboard and every round, highlights the player's own team and next match, and lets them **report a score** and **move their golden egg**. Both wait for an admin to check them, unless the tournament counts them straight away (see **Counting straight away** below). It runs as you (the person who deploys it), so it works for everyone, and it can do nothing but those three things: the admin app's data, ratings and other tabs are out of its reach.

**Golden eggs** (one per team, when **Golden eggs** is ticked in Settings): every team's egg starts on the last round. A team can move it to another round until **7 minutes after that round starts**, as long as the round it's on now hasn't reached that point either. A move shows to admins as "Asks for round 1" under the team, with **Accept** and **Turn down**. Admins can also put any team's egg on any round with the 🥚 selector under the team.

**Scores:** a reported score shows on the match as **Check 6–3**, and the Fixtures card counts them. Tap the match: the boxes are filled in from the report; **Save** checks it (change it first if it's wrong), **Dismiss report** turns it down. A score an admin enters is checked already.

**Entry** (tournament Settings → Player page):

- **Team codes** (default): each team gets a 4-character code, shown under the team (no look-alike characters). **Copy codes** gives the list; send each team its own. A code is needed to report that team's scores or move its egg. Codes stay with a team when its players change.
- **Open entry:** no codes; anyone with the link can report any score or move any egg.

**Counting straight away** (tournament **Settings → Scores and egg moves from the player page: Count straight away**): no waiting for an admin.
- A score counts as soon as a team sends it, and the leaderboard updates. The team that sent it can **Change** it. The other team sees **Not right?**: a different score from them shows as **Check** for an admin, and the first score counts until an admin decides. The same score again changes nothing.
- An egg moves as soon as it's asked (the 7-minute rule still applies).
- The result sheet says which team sent a score. Admins can still change any result; once an admin saves one, teams can't change it from the player page.
- With open entry, anyone can send the first score; a different one after that waits for an admin.

**Setup (about 10 minutes, once):**

1. Create a new Google Sheet, e.g. "Breakfast Tennis tournaments". Share it with every admin as an **Editor**.
2. In the admin sheet's **Settings** tab, put that sheet's link in the **Tournament sheet** row (add the row if your Settings tab is older: anywhere, e.g. under **Periods per session**). The admin app now keeps tournaments there (ratings stay in the admin sheet). Admins are asked to approve the app again once, because it now opens another spreadsheet.
3. Open the admin app's Tournament tab once, and start the tournament there (or, if you'd started one before step 2, start it again: it's in the old place).
4. In the **new** sheet: **Extensions → Apps Script**. Replace `Code.gs` with `player/Player.gs`; add an HTML file named `Index` with `player/Index.html`. In **Project Settings** tick "Show appsscript.json" and paste in `player/appsscript.json`.
5. **Deploy → New deployment → Web app**: *Execute as: Me*, *Who has access: Anyone*. Authorise it, and copy the URL.
6. Put that URL in the admin sheet's **Settings** tab, **Player page** row. The Tournament tab then has **Copy player link**, and the copied rules include it.

Each player's page shows **How this page works** (your instructions, or the usual ones) and the **Rules** (yours, or a short version made from the settings). The page is always up. It shows the next tournament (today's, or the soonest after today), or the most recent one once they're all over, so the final leaderboard stays up. The page refreshes itself every 30 seconds. Players' choice of team and code are remembered on their phone.

### Players

The **Players** tab lists everyone who books courts or plays on a booking, with tags for bookers, bans and black marks. Tap a player to edit them. Each player has a fixed ID (P0001, P0002 …) in the sheet that bookings use, so renaming a player updates them everywhere.

- **Books courts:** tick for the people who book courts. Only bookers appear under "Booked by" in the booking form.
- **Remove:** a player who is on a booking or has a black mark can't be removed; untick Books courts instead.
- Names must be unique; add an initial to tell two people apart.
- **How names work** (at the bottom of the tab) explains the shared name and WhatsApp aliases for admins.
- **Your names for them** (aliases): other names a player signs up under, usually their name in your phone contacts, such as "Bob Tennis". Each is in its own box: change it, remove it with **×**, or add another with **+ Another name**.
  - Each admin has their own, because contacts differ: your "Dave" may not be someone else's. The edit form lists other admins' names for the player; theirs are theirs to change, or edit the **Aliases** tab.
  - An alias can't be another player's actual name. The Players search finds people by alias too.
  - **Renaming** a player keeps their old name as an alias for everyone, so sign-up lists saved or pasted with the old name still match them.

### Black marks and bans (Marks tab)

The club's systems are the record for bookings, black marks and bans; this app is the admin team's working copy. So black marks and bans are **information only**: they never block or change a booking, and the club's own record always comes first.

Black marks are given by the club, for a no-show, being a few minutes late, or sometimes a fault in the club's attendance system. Record them on the **Marks** tab with **Add black mark**: any player, a date, a reason (No-show, Late, System fault, Other), a status and a note.

- **Status:** **Active**, **Disputed** (you're asking the club managers to clear it) or **Cleared**. Use the note for both what happened and where things stand, such as "10 minutes late; emailed the club manager on 21 Nov".
- **Worked-out bans (a guide):** the app applies the club's usual rule to Active and Disputed marks: 3 within 90 days means a 30-day court and lesson ban. It starts the day after the third mark, because the club's system runs overnight, and lasts 30 days: a third mark on Wed 18 Nov means banned from Thu 19 Nov to Fri 18 Dec, free to book again on Sat 19 Dec. The marks that led to a ban are used up and labelled **Led to ban**. The 3, 90 and 30 are Settings rows; set **Black marks for a ban** to `0` to turn the calculation off.
- **Mark as banned:** the one place to record a ban the club has given, with or without black marks here. Pick the player, choose **No end date yet** or the date they're **free to book from**, and add a note if you like (such as "Club email, 28 Nov"). It replaces any ban worked out from marks, whether longer, shorter or already over. Use **Change** (or **Set club ban** for a worked-out ban) beside them under **Banned** to set an end date when you hear one, or **Lift ban**.
- **Banned** and **One from a ban** at the top of the tab show who is banned and until when, and whose marks to try to get cleared first, with the date their oldest counting mark drops off.
- The mark form shows what the usual rule would make of a mark before you save, for example "Ban: Sun 22 Nov – Mon 21 Dec".
- **Bookings:** anyone can be recorded as a booker or player, banned or not. The booking form just notes the ban for information.

## Settings tab

Change these in the sheet; the app picks them up the next time anyone loads or refreshes the page. No code changes or redeploy needed.

| Setting | Default | Meaning |
|---|---|---|
| Book ahead days | 9 | Bookings open this many days before a session. Later sessions are locked, show their opening date, and the server refuses them. |
| Courts | 14 | Number of courts. |
| Indoor courts | 10 | Courts 1 to this number always show. The rest (outdoor) show only when booked, or when **Show courts …** is tapped. If this row is missing, 10 is used. |
| Booking lengths (minutes) | 60, 90, 120 | The lengths offered in the booking form, separated by commas. |
| Confirm players (hours before) | 72 | A booking with no players named is *provisional*. Players must be named this many hours before it starts, or the club cancels it. If this row is missing, 72 is used. An older sheet's "Confirm opponent (hours before)" row also works. |
| Black marks for a ban | 3 | Active or disputed black marks within the period that lead to a worked-out ban. `0` turns the calculation off. If this row is missing, 3 is used. |
| Black mark period (days) | 90 | How many days black marks count for. If missing, 90. |
| Ban length (days) | 30 | How many days a ban lasts, starting the day after the last mark; the player is free to book again the day after. If missing, 30. |
| Players per court | 4 | Used to work out courts needed. If missing, 4. |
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

### Loading indicator

While the app is reading or writing the sheet, a bar runs along the top of the page. For anything you're waiting on, "Loading…" or "Saving…" shows too (the player page says "Sending…"). The background refresh every 30 seconds shows only the bar.

### Versions

The app's version is shown at the bottom of the page. Anyone with the page open when a new version is deployed sees "A new version of the app is available" with a **Reload** link within 30 seconds, so admins don't keep working on old code.

To release:

1. **App:** raise `APP_VERSION` at the top of `Code.gs` (1.1.0 → 1.2.0 for a feature, 1.1.1 for a fix), then deploy a new version as above. Without the bump, open pages won't know there's anything new.
2. **Eggstension:** raise `"version"` in `extension/manifest.json` **and** `EXTENSION_VERSION` in `Code.gs` to the same number, then deploy the app.
   - The app tells anyone who opens it from an older Eggstension to update.
   - Eggstension's popup also shows "v… is available" once the new `manifest.json` is pushed to `extension/` in the GitHub repo (`isensible/breakfast-tennis`, branch `main`).
3. Commit both to GitHub, so the repo matches what's deployed.

### Upgrading to 1.12.0 (scores that count straight away)

Copy in the new `Code.gs`, `Tournament.gs` and `Index.html` and deploy a new version; then copy the player project's `Player.gs` and `Index.html` and deploy it too. The Tournaments tab gets a **Checking** column the next time tournament settings are saved (blank means admins check).

### Upgrading to 1.11.0 (teams and draws made outside the app)

Copy in the new `Index.html` and `Code.gs` and deploy a new version. No sheet changes. Adds **Type in teams** and fixtures set by hand (see Tournament).

### Upgrading to 1.10.0 (scoring, rules, times, names)

Paste in the new `Code.gs`, `Tournament.gs` and `Index.html`, deploy a new version, and paste the new `player/Player.gs` and `player/Index.html` into the player project and deploy that too. The **Tournaments** tab gains **Scoring**, **Rules**, **Player instructions**, **Round starts** and **Team names** columns the first time a tournament is saved; existing tournaments keep scoring by points, breakfast names and their session's times.

### Upgrading to 1.9.0 (player page)

Paste in the new `Code.gs`, `Tournament.gs`, `Index.html` and `appsscript.json`, and deploy a new version. The app now asks for access to spreadsheets in general (not just this one), so it can open the tournament sheet: everyone approves it once more. Without a **Tournament sheet** in Settings, everything stays in this spreadsheet as before. New columns are added to the tournament tabs the first time they're written: **Entry**, **Start**, **Finish**, **Rounds** (Tournaments), **Code**, **Egg round**, **Egg request**, **Egg requested** (teams) and **Reported A**, **Reported B**, **Reported by**, **Reported at** (fixtures). Golden eggs now belong to teams (one each, on a round) rather than being ticked on a result.

### Upgrading to 1.8.0 (tournaments)

Add `Tournament.gs` as a second script file (**+ → Script**, name it `Tournament`), paste in the new `Code.gs` and `Index.html`, and deploy a new version. Four tabs, **Tournaments**, **Tournament ratings**, **Tournament teams** and **Tournament fixtures**, are added the first time a tournament is started; nothing changes for sheets that never use one.

### Upgrading to 1.7.0 (poll vote count, phone numbers hidden)

The **Sign-ups** tab gains two columns, **Poll votes** and **Players**, added the first time the new version runs. Phone numbers already saved show as "Unknown …" and their last 4 digits. Update Eggstension to 1.5.0 so its captures fill in Poll votes; older versions still work, without the count.

### Upgrading to 1.6.0 (simpler screens)

No changes to the sheet are needed. Optionally add an **Indoor courts** row to the Settings tab (under **Courts**); without it, courts 1–10 always show. What changed:

- Outdoor courts show only when booked; **+** is the one way to add a booking.
- Sign-ups save automatically; the poll box, chips with "?" and **Add** replace the second box, Save, Undo changes, Match…, Which? and Who are you?.
- The booking form starts with one player box and only asks about status when a booking may have been cancelled.
- Black marks have their own **Marks** tab; tap a player to edit them; bans are set only with **Mark as banned**.
- A black mark has one note. Existing status notes show after the note and are merged into it the next time the mark is saved. The session a mark relates to is no longer asked for, but existing links are kept.

### Upgrading to 1.5.0 (club bans without an end date)

The **Players** tab gains a fifth column, **Ban note**, added the first time the new version runs.

### Upgrading to 1.3.0 (aliases per admin)

A new **Aliases** tab is added the first time the new version runs. If you used 1.2, its aliases (in a fifth **Players** column) are moved to the new tab as aliases for everyone, and that column is cleared.

### Upgrading to separate poll and hand-added sign-ups

The **Sign-ups** tab gains a sixth column, **Poll names**, which is added the first time the new version runs. Names already saved stay in **Names** and show as added by hand. After your first capture from the poll, anyone on both lists is counted once.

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
4. **Tidy up:** check the Players list for duplicates or nicknames and rename where needed; use **Mark as banned** for anyone banned. Delete **Bookers** and **Bookings (before players)** once you're happy.

If anything looks wrong, the copy from step 1 has everything as it was.

## Editing the sheet by hand

**Players**: ID | Name | Booker | Free to book from | Ban note. Leave ID blank on rows you add; the app fills it in. Put `Yes` under Booker for bookers. **Free to book from** is the date the club says a banned player can book again, as `yyyy-mm-dd`, or `Banned` for a club ban with no end date yet; it replaces the worked-out ban. (Earlier versions called this column "Banned until" or "Ban ends"; it's renamed on first load.)

**Bookings**: Date | Court | Start | Finish | Minutes | Status | Booker | Players | Booker name | Player names | Updated | Updated by | ID

- Date as `yyyy-mm-dd` (e.g. `2026-11-11`) or `dd/mm/yyyy`; Court as a number; Start as `hh:mm`.
- Fill in either **Minutes** or **Finish**; the app works out the other.
- **Status** is `Provisional` or `Confirmed`.
- **Booker** and **Players** hold player IDs (players separated by commas). On a row you add by hand you can leave them blank and type names under **Booker name** / **Player names** instead; they're matched to the Players list.
- Leave **ID** blank on rows you add; the app fills it in.

**Aliases**: Alias | Player | Player name | Added by | Updated. One row per admin per alias. **Player** is a player ID; on a row you add by hand you can leave it blank and type the name under **Player name**. **Added by** is the admin's email; leave it blank for an alias that applies to everyone.

**Sign-ups**: Date | Names | Count | Updated | Updated by | Poll names | Poll votes | Players. **Names** are the people added by hand and **Poll names** those from the WhatsApp poll, one per line in each. Count (everyone on either list, once) is filled in by the app. **Poll votes** is the poll's own vote count for the session, or blank; it's compared with Poll names only. **Players** is a headcount an admin typed in, or blank.

**Black marks**: ID | Date | Player | Reason | Session | Booking | Note | Status | Status note | Player name | Updated | Updated by. Player is a player ID; on a row you add by hand you can leave it blank and type the name under **Player name**. Reason is `No-show`, `Late`, `System fault` or `Other`; Status is `Active`, `Disputed` or `Cleared`. The app now writes everything to **Note**; an older **Status note** is shown after it.

**Tournaments**: Date | Name | Format | Win | Draw | Loss | Bye | Golden eggs | Updated | Updated by | Teams | Sitting out | Team of 3 | Entry | Start | Finish | Rounds | Scoring | Rules | Player instructions | Round starts | Team names. Format is `Fixed` or `Swiss`; then points, and golden eggs (`0` off). **Start** and **Finish** are the tournament's times; **Round starts** each round's start, e.g. `07:10, 07:37, 08:05` (blank: an even split). **Team names** is `Fun` or `Numbers`. **Scoring** is `Points`, `Games` or `Difference`. **Rules** and **Player instructions** are your own text for the player page (blank: the usual). **Teams** is the number of teams to make (blank: fit the players); **Sitting out** lists reserves, one per line; **Team of 3** is `No` to turn off the team of three bookers (blank or `Yes`: allowed).

**Tournament ratings**: Name | Gender | Ability | Updated | Updated by. One row per player name: `M` or `F`, ability 1–5.

**Tournament teams**: Date | Team | Team name | Player 1 | Player 2 | Updated | Updated by | Player 3 | Code | Egg round | Egg request | Egg requested. **Player 3** is filled in only for a team of three. **Code** is the team's code for the player page; **Egg round** the round its golden egg is on (blank: the last); **Egg request** a round asked for on the player page, waiting for an admin.

**Tournament fixtures**: Date | Round | Court | Team A | Team B | Games A | Games B | Golden egg A | Golden egg B | Updated | Updated by | ID | Reported A | Reported B | Reported by | Reported at. Teams by number; Team B blank is a bye. **Games** are the checked result; **Reported** a score sent from the player page, waiting for an admin. The Golden egg columns are from 1.8 and no longer used.

## Deployments

### `breakfast-tennis`

#### v1 `AKfycbyTcKlg_Dc93scNIxOrgQYwOzSlj0VQm0JRWcWqw9gXBulBGowHYAedBqDJg-0Nq-lN`

Click here -> https://script.google.com/macros/s/AKfycbyTcKlg_Dc93scNIxOrgQYwOzSlj0VQm0JRWcWqw9gXBulBGowHYAedBqDJg-0Nq-lN/exec

