# Two public decks — patch for v1.0.1

Copy the patch contents into the existing project, retaining all other files. Do not deploy until both new manifests have been generated. Keep private copies of the old source if needed. Finish/discard a paused old default session first.

From the project root, in PowerShell:

```
py -3 tools/prepare_public_decks.py "deck1.apkg" "deck2.apkg" --names "Deck 1" "Deck 2"
py -3 tools/prepare_public_decks.py "deck1.apkg" "deck2.apkg" --names "Deck 1" "Deck 2" --apply
```

The first command only previews. The second replaces public/default.json and local/default.json. If mapping fails, no conversion is applied; if invalid cards are reported, inspect them before optionally adding --allow-skipped. New keys are based on APKG hashes; a changed APKG file gets a new progress namespace. Do not use the old replace_default_deck.py or upload_audio_s3.py for these manifests.

If you have distribution permission, upload to the existing public bucket using the existing S3 credentials:

```
py -3 tools/upload_public_audio.py "deck1.apkg" --deck 1 --limit 1
py -3 tools/upload_public_audio.py "deck2.apkg" --deck 2 --limit 1
py -3 tools/upload_public_audio.py "deck1.apkg" --deck 1
py -3 tools/upload_public_audio.py "deck2.apkg" --deck 2
```

Skip upload if a deck has no audio. Check the two public-* folders and audio. Push changed files including both manifests to GitHub, without APKG or credentials. Keep PINYIN_PUBLISH_DEFAULT=yes and PINYIN_AUDIO_READY=yes only when both datasets are approved for public distribution and audio is ready. Redeploy, hard refresh, test both decks. The previous public deck is no longer listed. Progress for old deck is retained but not associated with the new decks; private imported decks remain unchanged.

Only after verifying the new deployment, optionally delete the old `default/` folder in Supabase Storage > pinyin-lab-audio. Do not delete the bucket, private bucket, or public-* folders. Previous Vercel deployments and Git history may still contain old material; if you need to revoke access, remove/restrict those deployments and address repository history separately. Browser caches may retain previously downloaded copies. No new SQL required.
