# clients/

One folder per client, named with a short kebab-case slug (e.g. `acme-co`).

Each client folder holds:
- `profile.md` — who they are, what they buy from you, how to reach them
- `contacts.json` — structured contact list
- `notes.md` — dated log, append-only
- `status.json` — `last_touched`, owner, current_engagement (optional)

Copy `_template/` to spin up a new client.
