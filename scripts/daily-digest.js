#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDigest } from '../lib/digest.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const { markdown, date, counts, needs } = await buildDigest();
const dir = path.join(ROOT, 'digests');
await fs.mkdir(dir, { recursive: true });
const out = path.join(dir, `${date}.md`);
await fs.writeFile(out, markdown + '\n');

const data = path.join(ROOT, 'data');
await fs.mkdir(data, { recursive: true });
await fs.writeFile(path.join(data, 'latest-digest.json'), JSON.stringify({ date, counts, needs }, null, 2));

console.log(`Wrote ${path.relative(ROOT, out)}`);
console.log(`  ${counts.jobs_open} jobs · ${counts.invoices_outstanding} invoices outstanding · ${needs.length} items needing doing`);
