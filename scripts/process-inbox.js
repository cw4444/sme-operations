#!/usr/bin/env node
// Walk inbox/, parse every file we recognise, write a .meta.json sidecar next to it.
// Pass --apply to actually move files into their suggested routes.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFile, PARSERS, suggestedRoute } from '../lib/parsers.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const INBOX = path.join(ROOT, 'inbox');

const apply = process.argv.includes('--apply');

const SKIP = new Set(['.gitkeep', '.DS_Store', 'README.md', 'readme.md']);

async function main() {
  const files = await listInbox();
  if (!files.length) {
    console.log('Inbox empty.');
    return;
  }
  console.log(`Processing ${files.length} item(s)${apply ? ' (will move)' : ' (dry run — sidecars only)'}…\n`);
  let routed = 0, skipped = 0;
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (!PARSERS[ext]) {
      console.log(`  skip  ${path.relative(ROOT, file)}  (no parser for ${ext})`);
      skipped++;
      continue;
    }
    const meta = await parseFile(file);
    meta.suggested_route = suggestedRoute(meta);
    const sidecar = file + '.meta.json';
    await fs.writeFile(sidecar, JSON.stringify(meta, null, 2));
    console.log(`  ${meta.kind.padEnd(16)} ${path.relative(ROOT, file)}  →  ${meta.suggested_route}`);

    if (apply && meta.suggested_route && !meta.suggested_route.includes('?')) {
      const destDir = path.join(ROOT, meta.suggested_route);
      await fs.mkdir(destDir, { recursive: true });
      const destFile = path.join(destDir, path.basename(file));
      await fs.rename(file, destFile);
      await fs.rename(sidecar, destFile + '.meta.json');
      routed++;
    }
  }
  console.log(`\nDone. Sidecars: ${files.length - skipped}. Skipped: ${skipped}.${apply ? ` Moved: ${routed}.` : ''}`);
  if (!apply) console.log('Re-run with --apply to move files to their suggested routes.');
}

async function listInbox() {
  let entries;
  try {
    entries = await fs.readdir(INBOX, { withFileTypes: true });
  } catch {
    console.error(`No inbox folder at ${INBOX}.`);
    process.exit(1);
  }
  const out = [];
  for (const e of entries) {
    if (e.isDirectory()) continue;
    if (SKIP.has(e.name)) continue;
    if (e.name.endsWith('.meta.json')) continue;
    out.push(path.join(INBOX, e.name));
  }
  return out;
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
