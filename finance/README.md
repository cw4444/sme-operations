# finance/

Light bookkeeping. Not a substitute for proper accounting software — this is the day-to-day "did we get paid?" view.

- `invoices/` — one `.md` per invoice. Filename = invoice ID.
- `expenses/YYYY-MM/` — receipts and supplier bills, filed by month.
- `status.json` — flat list of invoices we care about (state: `draft | sent | paid | overdue`).

The dashboard flags anything past its due date. End-of-month, export `status.json` to your accountant.
