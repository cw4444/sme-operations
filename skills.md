# skills.md

The recipes. Each skill is a short, repeatable how-to that an agent (human or AI) can pick up and apply. Keep them small and composable.

When you find yourself doing the same thing twice, write the skill down here.

---

## summarise-document

**Input:** a file (PDF, .eml, .txt, .md).

**Steps:**
1. Read up to the first 4,000 characters of extractable text.
2. Produce a 1-sentence "what is this" and up to 5 bullet points of substance.
3. Flag any: dates, monetary amounts, names of parties, action verbs aimed at the recipient ("please", "by", "due").

**Output:** `{ summary: string, bullets: string[], dates: string[], amounts: string[], parties: string[] }`.

**Used by:** [[#triage]].

---

## extract-money

**Input:** any text.

**Steps:**
1. Match `£`, `$`, `€`, `GBP`, `USD`, `EUR` followed by a number, OR numbers followed by those.
2. Normalise to `{ amount: number, currency: 'GBP' | 'USD' | 'EUR' }`.
3. Tag each match with surrounding context (15 words either side).

**Output:** `Array<{ amount, currency, context }>`.

---

## name-the-party

**Input:** an email or document.

**Steps:**
1. Prefer the `From:` header, signature block, or letterhead.
2. Match against known contacts in `data/contacts.json`.
3. If no match, propose adding a new contact.

**Output:** `{ party_id?: string, proposed?: { name, email } }`.

---

## draft-invoice

**Input:** a job folder at stage `delivered`.

**Steps:**
1. Read `job.md` for scope, price, client_id.
2. Look up the client's billing details from `clients/<id>/contacts.json`.
3. Generate `finance/invoices/INV-YYYY-NNNN.md` with line items, terms, due date (default Net 14).
4. Add the invoice to `finance/status.json` with `state: "draft"`.

**Output:** path to the new invoice file.

---

## chase-unpaid

**Input:** `finance/status.json`.

**Steps:**
1. Find invoices where `due_date < today` and `state != "paid"`.
2. For each, draft a chase email in `inbox/_drafts/chase-<invoice-id>.md`.
3. Escalate tone by overdue band: 1–7d gentle, 8–30d firm, 30+ formal.

**Output:** count of chases drafted.

---

## weekly-content-slot

**Input:** `marketing/status.json`.

**Steps:**
1. Find the next empty slot in the calendar.
2. Propose a topic drawn from recent client work (anonymised), seasonal hooks, or repurposed past content.
3. Create a stub in `marketing/content/drafts/YYYY-MM-DD-topic.md`.

**Output:** path to the new draft.

---

## stale-check

**Input:** a folder of items, a staleness threshold (days).

**Steps:**
1. For each item with a `status.json`, read `last_touched`.
2. Items older than the threshold are stale.
3. Group by owner.

**Output:** `Array<{ id, last_touched, owner }>`.

**Used by:** [[#client-keeper]], [[#job-runner]].
