// Roll up every domain's status.json into one view the dashboard and digest can use.
// Each domain owns its own status.json — this module just reads them and adds derived fields.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');

const DOMAINS = ['clients', 'jobs', 'finance', 'marketing', 'policies'];

export async function loadAllStatus() {
  const out = {};
  for (const domain of DOMAINS) {
    out[domain] = await loadDomain(domain);
  }
  return out;
}

async function loadDomain(domain) {
  const top = path.join(ROOT, domain, 'status.json');
  const own = await readJson(top, { items: [] });

  // Some domains keep one status.json per subfolder (clients/<id>/status.json,
  // jobs/<id>/status.json). Merge those in too.
  const items = [...(own.items || [])];
  try {
    const entries = await fs.readdir(path.join(ROOT, domain), { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('_') || entry.name.startsWith('.')) continue;
      const child = await readJson(path.join(ROOT, domain, entry.name, 'status.json'), null);
      if (child) {
        items.push({ id: entry.name, ...child });
      }
    }
  } catch {
    // domain folder missing — fine
  }
  return { domain, items };
}

async function readJson(p, fallback) {
  try {
    const raw = await fs.readFile(p, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

const today = () => new Date().toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

export function deriveNeedsDoing(all) {
  const out = [];
  const now = today();

  for (const job of all.jobs.items) {
    if (!job.stage || job.stage === 'closed') continue;
    if (job.next_action) {
      out.push({
        domain: 'jobs',
        id: job.id || job.job_id,
        action: job.next_action,
        owner: job.owner || 'unassigned',
        due: job.due_date || null,
        urgency: urgencyFromDue(job.due_date),
        stale_days: job.last_touched ? daysBetween(job.last_touched, now) : null,
      });
    }
  }

  for (const inv of all.finance.items) {
    if (inv.state === 'paid') continue;
    const overdue = inv.due_date && inv.due_date < now;
    out.push({
      domain: 'finance',
      id: inv.id || inv.invoice_id,
      action: overdue ? `Chase invoice ${inv.id || ''} (${daysBetween(inv.due_date, now)}d overdue)` : `Watch invoice ${inv.id || ''}`,
      owner: inv.owner || 'book-keeper',
      due: inv.due_date || null,
      urgency: overdue ? 'high' : urgencyFromDue(inv.due_date),
      amount: inv.amount,
    });
  }

  for (const client of all.clients.items) {
    if (client.last_touched && daysBetween(client.last_touched, now) > 60) {
      out.push({
        domain: 'clients',
        id: client.id,
        action: `Re-engage — silent ${daysBetween(client.last_touched, now)}d`,
        owner: client.owner || 'client-keeper',
        due: null,
        urgency: 'low',
      });
    }
  }

  for (const item of all.marketing.items) {
    if (item.state === 'published') continue;
    if (item.due_date && item.due_date <= addDays(now, 7)) {
      out.push({
        domain: 'marketing',
        id: item.id,
        action: item.title ? `Publish: ${item.title}` : 'Publish content slot',
        owner: item.owner || 'marketer',
        due: item.due_date,
        urgency: urgencyFromDue(item.due_date),
      });
    }
  }

  for (const policy of all.policies.items) {
    if (policy.last_reviewed && daysBetween(policy.last_reviewed, now) > 365) {
      out.push({
        domain: 'policies',
        id: policy.id,
        action: `Annual review overdue: ${policy.id}`,
        owner: policy.owner || 'policy-keeper',
        due: null,
        urgency: 'medium',
      });
    }
  }

  const order = { high: 0, medium: 1, low: 2 };
  out.sort((a, b) => (order[a.urgency] ?? 3) - (order[b.urgency] ?? 3));
  return out;
}

function urgencyFromDue(due) {
  if (!due) return 'low';
  const now = today();
  const days = daysBetween(now, due);
  if (days < 0) return 'high';
  if (days <= 2) return 'high';
  if (days <= 7) return 'medium';
  return 'low';
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
