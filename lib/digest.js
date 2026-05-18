import { loadAllStatus, deriveNeedsDoing } from './status.js';

export async function buildDigest(date = new Date()) {
  const all = await loadAllStatus();
  const needs = deriveNeedsDoing(all);
  const today = date.toISOString().slice(0, 10);

  const byUrgency = {
    high: needs.filter(n => n.urgency === 'high'),
    medium: needs.filter(n => n.urgency === 'medium'),
    low: needs.filter(n => n.urgency === 'low'),
  };

  const counts = {
    jobs_open: all.jobs.items.filter(j => j.stage && j.stage !== 'closed').length,
    invoices_outstanding: all.finance.items.filter(i => i.state !== 'paid').length,
    clients_total: all.clients.items.length,
    marketing_drafts: all.marketing.items.filter(m => m.state !== 'published').length,
  };

  const lines = [];
  lines.push(`# Daily digest — ${today}`);
  lines.push('');
  lines.push(`Jobs open: **${counts.jobs_open}** · Invoices outstanding: **${counts.invoices_outstanding}** · Clients: **${counts.clients_total}** · Marketing drafts: **${counts.marketing_drafts}**`);
  lines.push('');

  if (byUrgency.high.length) {
    lines.push('## Needs doing today');
    for (const item of byUrgency.high) lines.push(formatItem(item));
    lines.push('');
  }
  if (byUrgency.medium.length) {
    lines.push('## This week');
    for (const item of byUrgency.medium) lines.push(formatItem(item));
    lines.push('');
  }
  if (byUrgency.low.length) {
    lines.push('## Watching');
    for (const item of byUrgency.low) lines.push(formatItem(item));
    lines.push('');
  }

  if (!needs.length) {
    lines.push('_Nothing flagged. Either you\'re on top of things or the status files are empty._');
  }

  return { markdown: lines.join('\n'), counts, needs, date: today };
}

function formatItem(n) {
  const bits = [`- **[${n.domain}]**`, n.action];
  if (n.due) bits.push(`_(due ${n.due})_`);
  if (n.amount) bits.push(`· £${n.amount}`);
  bits.push(`· ${n.owner}`);
  return bits.join(' ');
}
