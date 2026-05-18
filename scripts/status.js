#!/usr/bin/env node
// Print the "what needs doing?" list to the terminal.
import { loadAllStatus, deriveNeedsDoing } from '../lib/status.js';

const all = await loadAllStatus();
const needs = deriveNeedsDoing(all);

if (!needs.length) {
  console.log('Nothing flagged.');
  process.exit(0);
}

const groups = { high: [], medium: [], low: [] };
for (const n of needs) groups[n.urgency]?.push(n);

const headers = { high: 'Needs doing today', medium: 'This week', low: 'Watching' };
for (const k of ['high', 'medium', 'low']) {
  if (!groups[k].length) continue;
  console.log(`\n  ${headers[k]}`);
  for (const n of groups[k]) {
    const due = n.due ? ` (due ${n.due})` : '';
    console.log(`    [${n.domain}] ${n.action}${due}  — ${n.owner}`);
  }
}
console.log();
