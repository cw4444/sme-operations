# agents.md

Roles, not employees. Each agent describes a hat someone (or something) wears when handling work. Map them to real people in `data/people.json` if you want.

An "agent" here is a contract: inputs, outputs, escalation rule. AI assistants and humans both consume this file — keep it specific.

---

## triage

**Owns:** `inbox/`

**Trigger:** new file lands in `inbox/`.

**Does:**
1. Reads the item (PDF, email, note, image, transcript).
2. Classifies it: client correspondence, supplier bill, lead, receipt, policy doc, marketing asset, noise.
3. Writes a `.meta.json` sidecar with `{ kind, suggested_route, summary, due_date?, amount?, party? }`.
4. Flags anything with a date in the next 7 days for the dashboard.

**Escalates when:** classifier confidence < 0.5, or the item references money over £1,000, or the sender is unknown.

**Skills used:** [[summarise-document]], [[extract-money]], [[name-the-party]].

---

## client-keeper

**Owns:** `clients/`

**Trigger:** new client folder created, or a client item arrives via triage.

**Does:**
1. Ensures every client has `profile.md`, `contacts.json`, `notes.md`, `status.json`.
2. Records every touchpoint as a dated line in `notes.md`.
3. Surfaces clients who haven't been contacted in 60+ days.

**Escalates when:** contract due to renew within 30 days, or a complaint is logged.

---

## job-runner

**Owns:** `jobs/`

**Trigger:** new job folder, status change, or stale job (no movement in 14 days).

**Does:**
1. Each job has `job.md` (scope, price, deadline) and `status.json` (`stage`, `next_action`, `owner`).
2. Moves jobs through stages: `quoted → accepted → in-progress → delivered → invoiced → closed`.
3. Triggers `book-keeper` on `delivered`.

**Escalates when:** a job is stale, or runs >20% over its quoted estimate.

---

## book-keeper

**Owns:** `finance/`

**Trigger:** a delivered job, an inbox item classified as `receipt` or `bill`, end-of-month.

**Does:**
1. Drafts an invoice in `finance/invoices/` when a job hits `delivered`.
2. Files receipts under `finance/expenses/YYYY-MM/`.
3. Maintains `finance/status.json` with `{ outstanding, due_this_week, overdue }`.

**Escalates when:** an invoice goes >30 days unpaid, or a single expense exceeds £500.

---

## marketer

**Owns:** `marketing/`

**Trigger:** weekly cadence, or a content draft lands.

**Does:**
1. Keeps a content calendar in `marketing/status.json`.
2. Drafts in `marketing/content/drafts/`, published copy in `marketing/content/published/`.
3. Reviews drafts against `policies/brand-voice.md`.

**Escalates when:** a campaign is missing a deadline, or claims are made that need legal review.

---

## policy-keeper

**Owns:** `policies/`

**Trigger:** rarely. Regulatory change, customer complaint, or annual review.

**Does:**
1. Reviews each policy doc annually; logs review date at the bottom of the file.
2. Maintains an index of policies in `policies/index.md`.

**Escalates when:** a customer-facing policy is more than 12 months old.

---

## digest-writer

**Owns:** `digests/`

**Trigger:** daily, ~8am.

**Does:**
1. Reads every domain's `status.json`.
2. Writes `digests/YYYY-MM-DD.md` with: open jobs, unpaid invoices, stale clients, today's content slot, anything overdue.

**Escalates when:** never — it's a read-only summariser.
