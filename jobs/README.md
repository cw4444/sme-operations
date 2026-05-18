# jobs/

One folder per active job. Slug pattern: `J-YYYY-NNNN` works well. Copy `_template/`.

Each job has:
- `job.md` — scope, price, deadline, the brief
- `status.json` — stage, owner, next_action, due_date, last_touched

Stages: `quoted → accepted → in-progress → delivered → invoiced → closed`.

Once a job hits `delivered`, the `book-keeper` agent should draft the invoice in `finance/invoices/`.
