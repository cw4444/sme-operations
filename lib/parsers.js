// Best-effort parsers for the kinds of files a small business actually gets.
// Zero dependencies — we extract what we can from each format with plain Node.
// Heavier extraction (full PDF text, OCR on screenshots) is left as a hook:
// drop a binary into PATH and we'll shell out; otherwise we degrade gracefully.

import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);

const MONEY_RE = /(?:£|\$|€|GBP|USD|EUR)\s?(\d{1,3}(?:[,\s]?\d{3})*(?:\.\d{1,2})?)|(\d{1,3}(?:[,\s]?\d{3})*(?:\.\d{1,2})?)\s?(?:GBP|USD|EUR|pounds?|dollars?|euros?)/gi;
const DATE_RE = /\b(\d{4}-\d{2}-\d{2})|(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})|((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?)\b/gi;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

export const PARSERS = {
  '.pdf': parsePdf,
  '.eml': parseEml,
  '.msg': parseUnsupportedBinary('email (Outlook .msg)'),
  '.txt': parseText,
  '.md': parseText,
  '.png': parseImage,
  '.jpg': parseImage,
  '.jpeg': parseImage,
  '.heic': parseImage,
  '.vtt': parseTranscript,
  '.srt': parseTranscript,
  '.json': parseJson,
};

export async function parseFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const parser = PARSERS[ext];
  const stat = await fs.stat(filePath);
  const base = {
    path: filePath,
    filename: path.basename(filePath),
    ext,
    size_bytes: stat.size,
    modified: stat.mtime.toISOString(),
    parsed_at: new Date().toISOString(),
  };
  if (!parser) {
    return { ...base, kind: 'unknown', summary: `No parser for ${ext}.` };
  }
  try {
    const detail = await parser(filePath);
    return { ...base, ...detail };
  } catch (err) {
    return { ...base, kind: 'error', error: String(err.message || err) };
  }
}

// ---------- format-specific ----------

async function parsePdf(filePath) {
  // Try pdftotext if installed (poppler-utils). Otherwise metadata only.
  let text = '';
  let textSource = 'none';
  try {
    const { stdout } = await exec('pdftotext', ['-q', '-layout', filePath, '-']);
    text = stdout.slice(0, 8000);
    textSource = 'pdftotext';
  } catch {
    // pdftotext not available — leave text empty
  }
  const summary = text ? firstLine(text) : '(install poppler-utils for pdftotext to enable text extraction)';
  return {
    kind: classifyFromText(text, path.basename(filePath)),
    summary,
    text_source: textSource,
    text_preview: text.slice(0, 400),
    ...harvest(text),
  };
}

async function parseEml(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  const headerEnd = raw.indexOf('\n\n');
  const headerBlock = headerEnd === -1 ? raw : raw.slice(0, headerEnd);
  const body = headerEnd === -1 ? '' : raw.slice(headerEnd + 2);
  const headers = parseHeaders(headerBlock);
  const classified = classifyFromText(`${headers.subject || ''} ${body}`, path.basename(filePath));
  return {
    kind: classified === 'document' ? 'email' : classified,
    summary: headers.subject || firstLine(body) || '(no subject)',
    from: headers.from || null,
    to: headers.to || null,
    date: headers.date || null,
    subject: headers.subject || null,
    text_preview: stripQuoted(body).slice(0, 400),
    ...harvest(body),
  };
}

async function parseText(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  return {
    kind: classifyFromText(raw, path.basename(filePath)) || 'note',
    summary: firstLine(raw) || '(empty note)',
    text_preview: raw.slice(0, 400),
    ...harvest(raw),
  };
}

async function parseImage(filePath) {
  return {
    kind: 'image',
    summary: '(image — no OCR. Install tesseract and re-run to extract text.)',
  };
}

async function parseTranscript(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  // Strip VTT/SRT timing lines, keep spoken text.
  const lines = raw
    .split(/\r?\n/)
    .filter(l => l && !/^\d+$/.test(l) && !/-->/.test(l) && !/^WEBVTT/.test(l));
  const text = lines.join(' ').slice(0, 8000);
  return {
    kind: 'voice-transcript',
    summary: firstLine(text) || '(empty transcript)',
    text_preview: text.slice(0, 400),
    ...harvest(text),
  };
}

async function parseJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf8');
  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    return { kind: 'json', summary: 'invalid JSON', error: err.message };
  }
  return {
    kind: 'json',
    summary: `JSON document, top-level keys: ${Object.keys(data).slice(0, 6).join(', ')}`,
    text_preview: raw.slice(0, 400),
  };
}

function parseUnsupportedBinary(label) {
  return async () => ({
    kind: 'unsupported',
    summary: `${label} — convert to .eml or .txt for parsing.`,
  });
}

// ---------- helpers ----------

function parseHeaders(block) {
  const out = {};
  const lines = block.split(/\r?\n/);
  let lastKey = null;
  for (const line of lines) {
    if (/^\s/.test(line) && lastKey) {
      out[lastKey] += ' ' + line.trim();
      continue;
    }
    const m = line.match(/^([A-Za-z-]+):\s*(.*)$/);
    if (m) {
      lastKey = m[1].toLowerCase();
      out[lastKey] = m[2].trim();
    }
  }
  return out;
}

function stripQuoted(body) {
  return body
    .split(/\r?\n/)
    .filter(l => !/^>/.test(l))
    .join('\n')
    .trim();
}

function firstLine(s) {
  return (s || '').split(/\r?\n/).map(l => l.trim()).find(Boolean) || '';
}

function harvest(text) {
  if (!text) return { dates: [], amounts: [], emails: [] };
  const dates = unique(matchAll(text, DATE_RE).map(m => m[0])).slice(0, 8);
  const amounts = unique(matchAll(text, MONEY_RE).map(m => m[0].trim())).slice(0, 8);
  const emails = unique(matchAll(text, EMAIL_RE).map(m => m[0])).slice(0, 8);
  return { dates, amounts, emails };
}

function matchAll(s, re) {
  const out = [];
  let m;
  const rx = new RegExp(re.source, re.flags);
  while ((m = rx.exec(s))) out.push(m);
  return out;
}

function unique(arr) {
  return [...new Set(arr)];
}

function classifyFromText(text, filename) {
  const haystack = ((text || '') + ' ' + filename).toLowerCase();
  if (/invoice|inv-\d|amount due|please remit/.test(haystack)) return 'invoice';
  if (/receipt|paid|thank you for your (purchase|payment)/.test(haystack)) return 'receipt';
  if (/statement of work|sow|proposal|quote/.test(haystack)) return 'quote';
  if (/contract|agreement|terms of/.test(haystack)) return 'contract';
  if (/policy|gdpr|privacy/.test(haystack)) return 'policy';
  if (/newsletter|campaign|press release/.test(haystack)) return 'marketing';
  if (/cv|résumé|resume|application/.test(haystack)) return 'hr';
  return 'document';
}

export function suggestedRoute(meta) {
  switch (meta.kind) {
    case 'invoice':
    case 'receipt':
      return 'finance/';
    case 'quote':
    case 'contract':
      return 'jobs/';
    case 'policy':
      return 'policies/';
    case 'marketing':
      return 'marketing/';
    case 'voice-transcript':
    case 'note':
      return 'inbox/_processed/';
    case 'email':
      return 'clients/?';
    default:
      return 'inbox/_processed/';
  }
}
