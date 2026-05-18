# inbox/

Drop anything here. PDFs from suppliers, forwarded emails (saved as `.eml`), screenshots, voice transcripts (`.vtt` or `.srt`), random `.txt` notes.

Run `node scripts/process-inbox.js` to:
1. Read every file we recognise.
2. Write a `<filename>.meta.json` sidecar describing what we found.
3. Suggest a route (which top-level folder it belongs in).

The script does NOT move files unless you pass `--apply`. Always look at the sidecars first.

`_processed/` is where reviewed-but-keep items go. `_examples/` has sample files you can re-run the parser against.
