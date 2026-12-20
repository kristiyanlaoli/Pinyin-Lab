# Hanzi Hexa for Pinyin Lab

This update targets the Vercel web app in `public/`. The legacy Python app in `local/` is unchanged. The game is independent of study sessions and spaced repetition.

## Play

1. Open **Games**, choose a deck, a book and a single lesson, then select **Start game**. The last lesson is remembered for this browser profile.
2. Tap Hanzi in word order. Tiles can be anywhere on the board. Tap a selected tile again to undo it, or clear the selection with the × button. If the word is also the beginning of a longer visible word, use **Check word** to submit it or keep playing.
3. Earn one star per word. Use the speaker on the star to hear the word again. **Hint** spends one star to highlight the next tile. Earn a star first to unlock the button. The ribbon shows how many words remain. The lesson ends when both the word list and the board are empty, regardless of your star balance. Pause it to scroll at your own pace.
4. **Back** returns to the lesson picker. **Resume game** restores an unfinished puzzle while this page stays open. Starting another puzzle or reloading the page discards that in-memory round. Completed game counts, stars, hints and mistakes stay in this browser.

Deck recordings take priority. If a recording is missing, playback depends on the device's Mandarin speech support. Entries must contain 1–10 Hanzi. The game skips punctuation and longer entries. Missing syllable alignments leave the corresponding readings blank.

## Development

The web update is based on Pinyin Lab `a260e78`. Use the full `public/` directory together so that Home, Games, the companion and offline assets match. See the README for build notes.

The standalone HTML demo includes selected sample lessons and starts with a reproducible board. The web app loads its normal library and shuffles every new round.

Run `node --test tests/hexa-*.test.js` for the game and lesson tests. For a quick local check, serve `public/` with a static server. The production build uses the existing Vercel settings and environment variables. No new service or dependency is required. The original build script writes `public/site-config.js` and replaces the default decks with an empty manifest when default publishing is disabled. Build in a disposable checkout to preserve the original data.

## Fonts

Hanzi use KaiTi where available. The bundled fallback is a subset of LXGW WenKai TC for characters in the two built-in decks. Other characters use system fonts. Latin UI text uses a subset of Nunito. Both fonts are distributed under the SIL Open Font License in `public/fonts/hexa-licenses.txt`.
