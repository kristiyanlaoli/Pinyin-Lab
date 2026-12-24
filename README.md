# Pinyin Lab v1.6.1 · Pinyin keyboard fix

The study editor keeps the same input focused between syllables. Chinese keyboard composition is read for previews without replacing the text under composition. The change applies to Daily Review, Free Practice and Mistake Review for every deck.

Upgrade from v1.6 by replacing public/index.html and public/sw.js together, or deploy the full package. No SQL or environment changes are required. The cache version changes automatically. Close older open tabs and reload. Keep browser storage to preserve local progress.

Optional browser regression test with Playwright installed and a local preview on port 3000 (override with PINYIN_TEST_URL including #hsk):

    node tests/study-input.browser.cjs chromium
    node tests/study-input.browser.cjs webkit
    node tests/study-input.browser.cjs firefox 1366

# Pinyin Lab v1.6 · HSK 3.0 (2026)

The HSK study deck ships separately from the two existing course decks and uses no Supabase audio quota. Keep the full public/hsk directory, including the 44 recording packs and the license notice. No new environment variables or database changes are needed for HSK. The v1.5.2 account deletion setup still applies if upgrading from an earlier version.

Choose a level under My decks, or select HSK 3.0 (2026) on Home. The 11,000 entries are arranged in 440 lessons of 25. Both character sets use one progress history. Choosing a level in Games opens its lesson list. The official advanced band is grouped as HSK 7–9.

The compact rows in public/hsk/words.json store Simplified, optional Traditional, display pinyin, English gloss, level, optional MP3 offset and byte length, plus dictionary/spoken tone pairs. Row indices are permanent identifiers. Do not reorder them. Recordings are in audio-N.bin where N is the zero-based row index divided by 250 and rounded down. The app downloads packs on demand. Mandarin speech synthesis is the fallback. See [attribution](public/hsk/credits.txt).

# Pinyin Lab v1.5.2 · Self-service account deletion

**One-time setup for the existing v1.5.1 project.** In the dedicated Pinyin Lab Supabase project, open SQL Editor, create a new query and run the entire [ACCOUNT-DELETION-v1.5.2.sql](ACCOUNT-DELETION-v1.5.2.sql) file. This installs two authenticated API calls and upload safeguards. Running the installation does not remove users. Use this only when deleting a Supabase Auth login is appropriate for the whole project. Deploy the updated app using your existing Vercel settings. No new environment variables or server secrets are needed.

For a fresh project, first run SUPABASE.sql and STORAGE-v1.0.sql and expose the pinyin_lab schema to the Data API. The script requires standard Supabase Auth sessions with password sign-in and the private pinyin-lab-private Storage bucket.

**How it works.** Signed-in users choose Settings → Delete account, verify their password, acknowledge permanent deletion and press Delete permanently. The password goes directly to Supabase Auth. Only the verified caller's personal files are removed, using the Storage API in batches of 100. A database transaction removes the login, registry and progress after checking that private backups are gone. A five-minute verification window applies. If an interruption occurs, some backups may already have been removed. Retry after checking the connection. Profiles on other devices must be cleared separately. Guest progress remains untouched.

**Before releasing**, try the flow with a disposable account and a sample private backup, then verify the login is gone in Supabase Authentication and the user's folder is gone from the private bucket. The public policy link is /privacy-en.html#delete and the settings shortcut is /#delete-account. Both policy pages still carry a draft label pending your review.


The **Privacy Policy** link in the footer opens the [English policy](public/privacy-en.html). Choose **Indonesia** for the [Indonesian policy](public/privacy.html). Both include account deletion instructions and work without signing in.

This update is for the Vercel web app in `public/`. The legacy Python app in `local/` is unchanged.

- Choose a deck on Home and open **Daily Review**, **Free Practice** or **Mistake Review** to configure a session. Two consecutive correct answers clear a mistake. Use number keys for tones and tap a rating to schedule a review.
- Xiǎolóng grows automatically for each deck. Correct daily reviews earn 3 XP per card per day, and practice adds 1 XP per card per day across practice modes. The first completed game per lesson per day gives 1 XP per 3 words, rounded up. Later stages also require mastery. A 4,500-card deck reaches its final stage at 50,000 XP and 80% mastered.
- Review XP follows the saved answer history. The dragon element, stage, daily streak and game rewards are local to each browser profile. A separate preview domain starts with its own storage.
- Open **Games** to play [Hanzi Hexa](HANZI-HEXA.md), **Hanzi Rain** or **Tone Hunter**. Each game awards XP independently. Replaying the same game on a different speed does not grant a second reward that day.

## Support Pinyin Lab

The optional **Support Pinyin Lab** dialog combines Trakteer (Indonesia) and Ko-fi (international). It opens from the sidebar, Settings and the bottom of Home on mobile. Donations are voluntary and have no effect on XP, study schedules or access to features.

To enable support, place your public creator URLs in `public/support-config.js`. A ZIP customized on the download page already has those values. Alternatively, set `PINYIN_TRAKTEER_URL` and/or `PINYIN_KOFI_URL` in Vercel and rebuild. These public values override the corresponding bundled links. Only use a public profile URL on trakteer.id or ko-fi.com, without query parameters, private credentials or tokens.

Each empty provider is hidden in the deployed app. With both fields empty the support buttons are hidden. Open the live profiles yourself and verify the recipients before publishing. The external providers handle all payments. No database change is needed.

## Tone Hunter

Open **Games → Tone Hunter** or `/#tone-hunter`. Pick a deck, book and lesson. Listen to each word and choose one of four tone patterns. Use **Replay** to hear the word again or **Play tones** for a synthesized pitch guide. Number 5 is the neutral tone.

Answers follow the spoken tones in the deck. For example, 你好 is spoken as ní hǎo (2–3). The feedback also shows the dictionary form nǐ hǎo (3–3). The picker skips entries without Hanzi, readings longer than eight syllables, invalid readings and cards whose variants have different spoken tone patterns.

Each cleared word earns a star. After each round, retry only missed words. The first completed lesson each day awards XP after every word is correct. Leaving via Back stores the round in memory until a new Tone Hunter round starts or the page reloads. This activity does not modify FSRS or flashcard mistake history.

The game uses deck recordings, then a Mandarin device voice, then the pitch guide. For the built-in decks, keep the existing Vercel project settings. The build uses `PINYIN_PUBLISH_DEFAULT=yes` and `PINYIN_AUDIO_READY=yes` when the courses and licensed recordings are ready to be served from the configured Supabase project. The ZIP does not include the MP3 files.

## Hanzi Rain

Choose **Games → Hanzi Rain**, select a lesson and a speed, then press **Start game**. The link `/#hanzi-rain` opens this picker directly. Each round shuffles the lesson and speeds up as you play. Eligible cards contain Hanzi, at most 10 display characters, and a usable pinyin reading. The picker shows the number of skipped entries.

Enter the pinyin for any visible word and press Enter. For 老師, try `lao3shi1` or `lǎoshī`. Both original and spoken tones are accepted. Use 5 for a neutral tone and v for ü. Touch controls insert tone numbers at the cursor.

Each correct answer scores 10 points plus 2 points for each earlier hit in the combo, up to 20 points per word. A wrong submission breaks the combo. A word reaching the water costs a life, shows its reading and returns to the queue. Clear every word before losing all three lives. Your results show missed words. Games do not change flashcard schedules or mistake history.

Pause with Escape or the pause button. Returning to the picker keeps the round in memory until you start another Rain round or reload the page.

## Build and tests

Run `node --test tests/*.js` to check the lesson, game and companion logic. For the Vercel build, keep the existing public Supabase configuration and deck publishing settings. Run `npm install` and `npm run build` in a fresh working copy. The build writes `public/site-config.js` and empties the default deck manifest unless `PINYIN_PUBLISH_DEFAULT=yes`. Use that setting only for decks you have permission to publish.

## Earlier release notes

# v0.7.2 — Simple login and account list

No username, avatar or profile editor. Existing email/password sign-in, registration and cloud progress remain unchanged. Existing shared-project users: run UPDATE-v0.7.2.sql in SQL Editor, then replace program files without deleting APKG/local_decks. Keep same origin/browser. New installs can run the full SUPABASE.sql instead. In Table Editor select pinyin_lab > pl_users. Each signed-in account is recorded at its first successful registration RPC (normally initial sync); accounts with existing cloud progress are backfilled. Accounts pending email confirmation are not listed until successful sign-in/sync. first_recorded_at is a registry timestamp, not the original Auth signup timestamp. Registry failure is shown as a sync warning and retried next sync; it does not prevent progress sync. SQL and live Supabase integration require validation in your project.

# v0.7.1 — Shared Supabase project (current setup)

Use an existing active project. The new SUPABASE.sql installs only the pinyin_lab schema, its own RLS-protected progress table and RPC. In project Data API settings append pinyin_lab to Exposed schemas, keeping public and all existing entries/order. Do not change the existing Site URL or remove existing redirect URLs. In Authentication > URL Configuration add http://127.0.0.1:8765 and http://127.0.0.1:8765/ as allowed redirects. Signup now supplies its own redirect URL; email template customization in a shared project may affect confirmation behavior. Use the existing Project URL and publishable/anon key in Settings. Authentication users and project-level settings/quotas are shared. Review RLS and grants for all old app tables and RPCs: Pinyin Lab users are also authenticated users of that project. Do not share with a project whose data access relies only on authenticated status. Do not use secret/service_role keys. This does not copy previous public.pl_progress data, if any; do not delete that table. Existing local progress remains in the same browser and may be synced to the new schema. Live Supabase not tested. Earlier setup instructions below are historical; use this section instead.

# Pinyin Lab v0.7 — Account & Cloud Sync (integration preview)

## Update from v0.6.1
Stop the old server with Ctrl+C. Extract the ZIP and replace the program files inside your existing folder. Keep your original Modern Chinese APKG and `local_decks/`. Run `START-WINDOWS.bat`, use the same browser and http://127.0.0.1:8765, and press Ctrl+F5. Guest mode continues to work without a Supabase connection.

## Set up your Supabase project
1. Create a project at https://supabase.com/dashboard (or use a dedicated existing project).
2. Open SQL Editor, New query, paste the complete `SUPABASE.sql`, and Run. It creates `pl_progress` and a merge RPC. Row Level Security restricts rows to the signed-in user. Do not disable RLS.
3. Under Authentication, enable the Email provider. For email confirmation, set the Site URL to http://127.0.0.1:8765 while testing locally. Confirm the email first, then sign in manually; this version does not automatically consume the confirmation link as a login. If confirmation email delivery fails, check the Auth settings/logs and SMTP configuration.
4. In the Supabase project dashboard find Project URL and Publishable key (a legacy anon key also works). Never use a service_role key, secret key, database password, or management API token.
5. In Pinyin Lab open Settings → Account & cloud sync → Supabase connection. Paste the URL/key and Save connection. Create an account, confirm its email if required, then Sign in.
6. To bring in your existing guest progress, click Copy guest progress and confirm. This is explicit, not automatic; the original guest records and guest draft are retained. Repeating the operation does not duplicate the same review logs. This version copies card states and completed reviews, not settings or drafts.
7. Sync now uploads and downloads progress. Automatic sync is attempted when opening the signed-in workspace, every minute when outside a study session, and after reconnection when idle. Sync is deferred while studying. On errors, your local account cache remains available. Before switching devices, finish/pause the session, open Settings and check that Sync now succeeds. Use the same Supabase project and account on the second device.

## Scope & conflict rules
- Guest IndexedDB stays at the original database name. Signed-in profiles use a separate IndexedDB and a separate local session key, scoped to project and user. Signing out changes back to the guest workspace. The account cache remains on that browser, so on shared computers use separate browser profiles; sign-out is not a secure wipe of local data.
- The cloud holds completed review/practice logs (deduplicated by event ID) and FSRS card state. Simultaneous offline reviews of the same card retain both event logs but use the most recent lastReview timestamp for the schedule; cloud wins ties. The schedule is not reconstructed from the merged history. Avoid reviewing the same deck concurrently on two devices. Clock skew can affect conflicts.
- Default deck must be present on each local server. For imported decks, copy the corresponding entire `local_decks/<deck-key>/` folder (APKG + deck.json) to the other machine with its original name before starting the server; importing independently creates a new deck key and does not match the synced progress. Do not copy other people's content without permission. Audio and custom deck files are NOT uploaded automatically; the local deck library is shared by profiles on the same server. Paused sessions, theme, and daily limits do not sync across devices. Daily limits are separately stored for each local account.
- Sync sends local progress rows in batches and downloads all cloud rows using keyset pagination. This is a basic integration, not an optimized incremental sync; large histories may be slow. No live Supabase project or credentials are included. No password reset or OAuth flow in this release. No public deployment; Python local server remains necessary.
- Access and refresh tokens are stored in this browser's localStorage. Only the configured HTTPS Supabase project receives credentials or tokens. Do not share browser profiles, and never embed secret keys.

## Tests run for v0.7
`node test.js`, `node test_fsrs.js`, `node test_modes.js`, `node test_analytics.js`, `node test_session.js`, `python test_session_browser.py`, and `python test_cloud_browser.py` passed. Browser tests use simulated local storage/deck API and simulated Supabase. Native HTTP navigation was blocked, so real IndexedDB, SQL execution, RLS enforcement, registration/email confirmation, live login/token refresh and multi-device sync have not been verified. Python server syntax checked only; Windows and audio not retested.

## Live acceptance checklist
- Register account A; confirm email and sign in. Copy guest progress twice. Verify no duplicate events in History and unchanged guest data after sign out.
- Complete reviews on device A, sync, then sign in and sync on device B with the same default deck. Check History and FSRS intervals.
- Create account B and verify it cannot read account A rows (including a REST request filtered to A's user ID). Do not rely on the UI alone to verify RLS.
- Go offline during a session, complete a review, pause, reconnect, sync, and confirm the review appears once on both devices.
- Check email confirmation, token renewal, sign out and local guest session restoration.

---
## Historical v0.6.1 notes (older verification claims refer to those versions)

# Pinyin Lab v0.6.1 — Exit & Resume Session

## Update
Stop the old server with Ctrl+C. Copy every file from the new ZIP into your existing project directory, replacing program files. Keep your original APKG and `local_decks/`. Restart `START-WINDOWS.bat`, use the same browser and http://127.0.0.1:8765, and refresh with Ctrl+F5. This release adds `session.js` and changes the server static-file list; replacing index.html alone will not work.

## Sessions
- Exit Session opens a confirmation showing completed cards, fully correct completed cards and accuracy. Continue Studying cancels exit and restores focus if still typing. Exit & Save pauses the session and returns to Overview.
- Resume Session restores the original deck, mode, fixed card order, current position, typed Pinyin, active syllable, and checked-but-not-rated feedback. The current answer is not counted until rating/Next Card is saved. Discard removes the paused session, not the completed reviews. Starting a new session requires confirmation if a paused session exists. Completing the last card clears the paused session.
- One paused session per browser profile and origin; drafts are in localStorage and review records are in the existing IndexedDB database (schema version 2). The new review event key is unique per session/card position; resume reconciles the draft with committed logs, including a save completed immediately before a page closed. No change to existing numeric event keys, FSRS formula, or card identifiers. Local storage must remain available. Prefer one open Pinyin Lab tab. Resume retains the original queue, even across a calendar-day boundary; daily caps are applied when starting new sessions.
- No cloud sync yet; clearing browser data or changing origin/profile can lose the saved session and progress. If the saved deck is deleted or its card IDs change, restore the original deck or discard the paused session.

## Verification for v0.6.1
`node test.js`, `node test_fsrs.js`, `node test_modes.js`, `node test_analytics.js`, `node test_session.js`, `python test_session_browser.py` passed. The last script uses Chromium with a simulated deck API and storage bridge; it checks pause/cancel, autofocus, restoring typed and checked drafts after reopening, review counts, discard, free mode and mobile layout. Native HTTP navigation remains blocked in the development environment; real IndexedDB and audio integration and Windows are not retested. Older browser scripts mentioned below refer to previous releases and are not included here.

Manual acceptance: answer and rate one card, type part of the next answer, click Exit Session and Exit & Save. Close the browser, reopen the same address, click Resume Session, verify the same card and input, then rate it. Check History for exactly two saved answers. Repeat with checked-but-not-rated feedback and verify that Discard does not delete earlier reviews. Repeat in Free Practice and Mistake Review.

---

# v0.5 — Study modes

Upgrade by stopping the server and replacing all source files (including the new `modes.js` and updated `server.py`, `progress.js`, `deck.js`, `index.html`). Keep the original APKG, `local_decks/`, and the same browser profile and exact URL. Close other Pinyin Lab tabs before launching the new version. IndexedDB schema v2 adds a deck index to the existing reviews store without deleting cards or reviews. Older daily logs without `mode` are recognized as Daily Review. The first run migrates in place; do not downgrade to v0.4.1 after migration (older code opens schema v1). Backing up your browser profile before upgrade is prudent. No built-in progress export yet.

- Daily Review uses FSRS and existing daily caps and rating controls.
- Free Practice includes all matching cards, independent of due date or daily limits. After feedback, Next Card records the attempt but does not write to the FSRS cards store or consume daily quota.
- Mistake Review includes cards ever answered incorrectly across all three modes, within the selected deck/book/lesson. Filter all, tone, spelling, or missing/extra syllables; sort by most frequent wrong attempts (default), original order, or shuffle. Previously missed cards remain in the list even after a correct answer. No reveal. The attempt is recorded when pressing Next Card; exiting before rating/Next does not record the current answer. All practice logs are local.
- All original engine, audio, source examples, import and autofocus features retained. No changes to the FSRS formula.
- Tests: `node test.js`, `node test_fsrs.js`, `node test_modes.js`; `python browser_test.py` (requires Playwright + Chromium at `/usr/bin/chromium`; storage/API bridge only). Native IndexedDB migration and persistence are not verified in this environment, because browser navigation is blocked by policy. Check on your laptop: after upgrading, verify that existing Daily Review counters are unchanged; answer a card incorrectly in Free Practice, press Next Card, return to Decks, open Mistake Review, and verify it appears and Daily Review counters remain unchanged. Then restart browser and verify the same history. Windows launcher not retested.

---

# v0.4.1 — Start fix

Fixes a JavaScript ReferenceError caused by binding beginSession before deck.js loads. Replace the existing index.html or all source files; preserve the APKG and local_decks folder. Use the same browser and URL for existing progress.

# Pinyin Lab v0.4 — FSRS and local progress

## Upgrade from v0.3.1
Stop the existing local server (Ctrl+C), extract this ZIP, and replace the source files in the existing project folder. Keep your original APKG and `local_decks/`. Use the same browser profile and address `http://127.0.0.1:8765` for subsequent versions.

## Windows
1. Extract this ZIP to a normal folder.
2. Copy your original `modernchinese-20260914160730.apkg` into the same folder as `server.py`. The original file is not duplicated in the ZIP. Do not rename it.
3. Install Python 3 (with the Windows Python launcher `py`) if not installed. Double-click `START-WINDOWS.bat`. First launch installs `zstandard` via pip (internet required). Keep the terminal open.
4. Browser opens http://127.0.0.1:8765. If it does not, type that address yourself.

Manual start: `py -3 -m pip install -r requirements.txt` then `py -3 server.py`.
macOS/Linux: `python3 -m pip install -r requirements.txt` then `python3 server.py` (a virtual environment is recommended). `zstd` executable is supported as a fallback. Stop using Ctrl+C.

## New in v0.4
- Independent implementation of the published FSRS-6 memory model, using its 21 default weights and 90% target retention. See https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm#fsrs-6 . No npm dependency; no optimizer or exact Anki scheduler parity. Learning/relearning steps and interval rounding are app-specific: new card Again 1 min, Hard 5 min, Good 10 min, Easy approximately 8 days. Subsequent Good graduates to a day-based FSRS interval; a review lapse enters 10-minute relearning. Intervals depend on the card's prior rating and memory state.
- Four actual rating buttons, interval preview, automatic recommendation (Good for fully correct, Again otherwise). The manual rating controls the schedule. Rating, error counts, and card memory state are committed together in an IndexedDB transaction. Progress uses deck key and note UID; original Anki review history is not imported.
- New, due learning and due review queues, prioritized as learning, review, then new. New and review limits default to 20 and 200 per local calendar day per deck, editable; learning and relearning do not consume the day-based review limit. Due counts reflect book/lesson filters and remaining daily allowance. Original order or shuffle applies to new cards; due cards are ordered by due time. Limits persist in localStorage. Multiple simultaneous sessions in separate tabs may exceed daily limits; stale updates to the same card are rejected.
- A session is a fixed batch. Short-interval cards are available in the next session once due, rather than reappearing early or forcing the user to wait; dashboard refreshes every 15 seconds and on return. No free practice or mistake review yet (v0.5).
- Progress is local to this browser profile and origin; changing browser, switching localhost vs 127.0.0.1, private browsing, or clearing site data can lose access to progress. No cloud sync or backup/export yet. Keep the original deck key; deleting and reimporting an imported deck creates a new identity and does not recover old progress.
- All 4,064 cards, original audio, example sentences, smart field mapping, Pinyin engine, and autofocus retained. 3,155 cards have source examples. No audio or examples generated. Original APKG is required on disk and not duplicated in ZIP.

## Verification
`node test.js` — previous engine, 8,368 generated answer checks. `node test_fsrs.js` — interval calculation, learning/relearning, queue, caps and 3,000 simulated reviews. Both passed. Native browser IndexedDB and full UI integration could not be validated in this environment because Chromium policy blocks localhost; the additional bridge-based test did not complete. Windows launcher not tested on Windows.

Manual acceptance test (recommended before using for long-term progress):
1. Open the default deck, Book 1, Lesson 00. Start a session. Answer the first card and check that all four buttons show time intervals. Choose Good. The next card should have autofocus.
2. Return to Decks. Confirm the New counter decreases by one. Close the browser, reopen the same address/profile, and check the same counter. The first card must not appear before its due time.
3. Set New cards/day to 0 and wait until a previously rated learning card is due (or choose Again on a new card before setting the limit). Return to Decks. Start review when Learning due increases. Rate Good and verify a day-based interval on the rating button. A review due later is not available until its due time.
4. Import a small test APKG. Confirm deck-specific progress and examples; do not delete your original imported deck if you want to preserve its identity. For audio autoplay, use the speaker if the browser blocks it.
5. Do not rely on progress for important study history until persistence is verified on your laptop.

Do not publish original course materials or audio without distribution rights. Local Python development server is not intended for public hosting. Future versions will replace this architecture for deployment and sync. Pinyin parser limitations remain: ambiguous segmentation, regional variations and context-sensitive tone sandhi require validation; audio recordings are not independently verified against predicted spoken Pinyin.


# v0.6 — Workspace redesign and learning analytics

All eight redesign decisions are implemented: Graphite + Indigo, collapsible sidebar, floating study card, compact correction with sticky ratings, mobile bottom navigation, advanced analytics, hybrid overview, minimal modern UI. The navigation disappears in study mode. Dark is the default; Settings also offers light and system themes. The interface remains in English. Existing Python local server and APKG library are unchanged; keep `modernchinese-20260914160730.apkg` and `local_decks` in the application directory.

## Upgrade from v0.5
1. Stop the server (Ctrl+C), back up the project directory (especially APKG and local_decks), and extract v0.6.
2. Copy the contents of `pinyin-lab-v0.6` into your existing project directory, replacing program files. Do not delete the original APKG or `local_decks`.
3. Launch `START-WINDOWS.bat`, use the same browser profile and address `http://127.0.0.1:8765`, refresh with Ctrl+F5 if needed.
4. Verify your existing counts, complete a few reviews, open Statistics and History, close/reopen the browser to check persistence. The IndexedDB name, version (2), store names, existing keys and card identifiers have not changed. No destructive migration is performed. Old review events remain usable for totals, accuracy, mistakes and streaks. Per-tone observations exist only in review/practice events saved starting v0.6. There are no invented historical values. Events are saved after a rating or Next Card as in v0.5.

## Analytics definitions
- Accuracy = fully correct saved answers / all saved answers in selected deck/book/lesson/mode/period; unique count = distinct cards with saved answers. Current streak = consecutive local calendar days ending today or yesterday, filtered by deck/book/lesson/mode but independent of selected period. Study data is read from the local browser, not from original Anki review history.
- Current vocabulary state uses FSRS: new = no state, learning includes relearning, young = review interval <21 days, mature = review interval >=21 days. This is a scheduling proxy, not proof of mastery. FSRS status and forecast ignore period and mode filters. Forecast = existing scheduled due dates for today plus 13 days; already-due count may overlap today's bar; it does not predict new cards or future reviews after a rating. Book and lesson selectors constrain the relevant vocabulary; progress-by-book displays counts for the selection.
- Tone accuracy uses the aligned target syllable's spoken tone and accepted original/spoken answers. Missing or misspelled target syllables count as incorrect; extra syllables do not have a reference tone. This is target-syllable accuracy by tone (not pure tone-only accuracy). Old events lack observations, so excluded from these denominators. Error breakdown counts individual alignment errors. Most difficult vocabulary is ranked by wrong saved answers in selection.
- Heatmap shows last 182 days (26 weeks), selected mode, independent of date filter; all-time trend plots latest 90 days only; all-time totals include all matching events. History displays last 100 saved events across available decks. Deleted decks are excluded from analytics. No cloud sync.

## Verification and limitations
- `node test.js`, `node test_fsrs.js`, `node test_modes.js`, `node test_analytics.js`: passed (core, 8,368 reference forms, FSRS simulation, mode and analytics tests).
- `python test_workspace_bridge.py` (requires Playwright + Chromium, update executable_path for your machine): exercises all three study modes, autofocus, sidebar, theme, stats filtering, history and mobile layout using mocked API + in-memory progress. Not a true IndexedDB or APKG/audio integration test.
- `python test_workspace.py`: native IndexedDB + intercepted HTTP fixture test provided for local execution. In the development sandbox HTTP navigation was blocked by administrator policy; this test could not run there. Python zstandard dependency was also unavailable there, so the full local APKG server was not started in this development pass. `server.py` syntax checked; existing APKG implementation unchanged. Native Windows/browser and audio replay verification remain to be performed.
- The prior `browser_test.py` is the v0.5 legacy test; use `test_workspace_bridge.py` for v0.6 navigation.
