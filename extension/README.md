# Eggstension: WhatsApp poll → Breakfast Tennis app

A small browser extension for Chrome, Edge and Firefox (listed in the browser as "Eggstension for Breakfast Tennis"). It reads who voted for each option in the weekly WhatsApp poll ("Breakfast tennis W/C 23", with options "Wednesday 6.30-8am", "Friday 6.30-8am" and "Sunday 7-8.30/9am"). It then opens the Breakfast Tennis app with those names put into each session's **From the WhatsApp poll** box, where they're saved straight away (with **Undo**).

It only reads the page. It never sends anything in WhatsApp, and it doesn't write to the sheet itself: saving happens in the app, signed in as you, so **Updated by** still records who saved.

## Install

**Chrome or Edge**
1. Unzip the folder somewhere it can stay.
2. Go to `chrome://extensions` (or `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder.
4. Pin Eggstension to the toolbar.

**Firefox**
1. Go to `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and choose `manifest.json`.
2. A temporary add-on is removed when Firefox closes. To keep it, it has to be signed through addons.mozilla.org (it can be unlisted).
3. The first time you capture, Firefox asks to allow access to web.whatsapp.com. Allow it.

**First use:** open Eggstension's **Settings** and enter your name. WhatsApp shows your own vote as "You". The app link is already set to the current deployment. If it ever changes, open the app in a tab, click Eggstension there, and tap **Use this tab's app link** under Settings. It refuses the `/dev` test link.

## Use

1. In WhatsApp Web, open the group, find the week's poll and click **View votes**.
2. If an option has a long list, scroll it to the bottom (or click **See all**) so every name is on screen.
3. Click Eggstension. If the votes are open, it captures them straight away and shows each session with its count and names. From 1.5.0 the count is sent to the app too, as the session's **Poll votes**. Otherwise it says what to do: open WhatsApp Web, or open the poll's View votes (then tap **Capture votes**).
4. Untick any sessions you don't want to send (an option with no votes starts unticked, so it can't empty that session's names), then click **Open in the app**.
5. In the app the names are saved to each session straight away; tap **Undo** on the message if they went to the wrong place. Tap any name with "?" to say which player it is, or add them as a new player.

The week comes from the poll's title: "W/C 23" means the week starting Monday the 23rd. A poll without a W/C goes to the current week. Options are matched to sessions by the day they start with.

## Things to know

- **Names** are as saved in your phone's contacts. Someone who isn't in your contacts shows as their WhatsApp name (with a `~`, which the app removes). If Eggstension sees both their number and their name, it keeps the name.
- **Counts:** if WhatsApp shows more votes than Eggstension found names, it warns you. Scroll the list or click See all, then capture again.
- **WhatsApp changes its layout from time to time.** Eggstension reads the visible text rather than WhatsApp's internal names to reduce breakage, but if it stops finding the votes, the paste box in the app still works.
- **Signed out of Google?** If the app asks you to sign in first, the names may be lost on the way. Sign in, then capture again.

## Updating

Eggstension's version shows at the bottom of its popup. You'll hear about a new one in two ways:

- **In the popup:** "v… is available", read from `extension/manifest.json` in the GitHub repo. Click it to get the files.
- **In the app:** when Eggstension opens it with names, the app says if your Eggstension is older than the latest it knows about.

To update, replace the files in your Eggstension folder with the new ones. Then:

- **Chrome or Edge:** click the reload arrow on Eggstension's card at `chrome://extensions`.
- **Firefox:** load it again from `about:debugging`.

When releasing, raise `"version"` in `manifest.json` and `EXTENSION_VERSION` in the app's `Code.gs` together (see the app README).

## Files

- `manifest.json`: extension settings (Manifest V3). It only has access to web.whatsapp.com.
- `popup.html`, `popup.js`: the toolbar popup.
- `scrape.js`: reads the open poll's votes panel.
- `icons/`: the toolbar icon (the egg in the pan, from the app's WhatsApp group icon).
