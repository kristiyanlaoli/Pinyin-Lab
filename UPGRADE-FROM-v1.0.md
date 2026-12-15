# v1.0 RC → v1.0.2 (combined patch)

Copy the contents of this archive into the existing Pinyin-Lab project root and replace matching files. This includes the direct APKG importer from v1.0.1 and the two-public-deck patch from v1.0.2.

This patch deliberately does not include public/default.json, local/default.json, public/site-config.js, SQL, APKG files, or credentials. Keep your prepared deck manifests and existing cloud configuration. If you have not successfully run prepare_public_decks.py --apply yet, do so using PUBLIC-DECKS-v1.0.2.md before deploying with default publication enabled.

If you customized vercel.json, merge rather than overwrite it. Ensure Install Command is npm install, Build Command is node tools/build.js, and Output Directory is public. Ensure .gitignore excludes *.apkg, *.pldeck, node_modules/, public/vendor/, and credentials. Push the changed source, not the raw APKG, to GitHub. Redeploy and hard refresh. If an old PWA shell persists, close its tabs or unregister the service worker in DevTools; do not clear site data because IndexedDB contains local progress.

Try a small APKG via My Decks → Import APKG / portable deck. This patch restores the existing v1.0.1 importer; no end-to-end Vercel or browser WASM test was performed here.
