// validate-data.mjs
// Checks data/hexagrams.json and prints a short English summary.
// Usage: npm run validate:data   (exits 1 when the data has problems)
//
// It runs validateDataset from src/data-loader.js (the same check the app
// uses at load time, which stops at the first problem), plus checks that
// list every problem at once. Checking that Chinese characters are
// Traditional is not done: it cannot be checked reliably without a
// character table.
//
// Fix problems by editing the data by hand from the cited source.
// Never fill in Judgment text from memory.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { validateDataset } from '../src/data-loader.js';
import { linesToKingWen } from '../src/hexagram-mapper.js';

const DATA_PATH = fileURLToPath(new URL('../data/hexagrams.json', import.meta.url));
const COUNT = 64;
const QUESTION = '{{question}}';
const REQUIRED_TEXT = [
  'chineseName',
  'pinyin',
  'leggeRomanization',
  'englishName',
  'judgment',
  'reflectionTemplate',
];

function label(entry, index) {
  return entry && Number.isInteger(entry.kingWen)
    ? `entry ${index} (King Wen ${entry.kingWen})`
    : `entry ${index}`;
}

function checkEntry(entry, index, problems) {
  const name = label(entry, index);
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
    problems.push(`${name} is not an object.`);
    return;
  }
  if (!Number.isInteger(entry.kingWen) || entry.kingWen < 1 || entry.kingWen > COUNT) {
    problems.push(`${name}: kingWen must be an integer from 1 to 64, got ${String(entry.kingWen)}.`);
  }

  const pattern = entry.pattern;
  if (!Array.isArray(pattern) || pattern.length !== 6) {
    problems.push(`${name}: pattern must list exactly 6 lines.`);
  } else if (!pattern.every((p) => p === 'yin' || p === 'yang')) {
    problems.push(`${name}: every pattern line must be "yin" or "yang".`);
  } else {
    const mapped = linesToKingWen(pattern);
    if (mapped !== entry.kingWen) {
      problems.push(`${name}: pattern maps to King Wen ${mapped}, not ${entry.kingWen}.`);
    }
  }

  for (const field of REQUIRED_TEXT) {
    const value = entry[field];
    if (typeof value !== 'string' || value.trim() === '') {
      problems.push(`${name}: "${field}" must be non-empty text.`);
    }
  }

  if (typeof entry.reflectionTemplate === 'string') {
    const copies = entry.reflectionTemplate.split(QUESTION).length - 1;
    if (copies !== 1) {
      problems.push(`${name}: reflectionTemplate has ${copies} copies of ${QUESTION}; it needs exactly one.`);
    }
  }

  if (typeof entry.judgmentIsPlaceholder !== 'boolean') {
    problems.push(`${name}: "judgmentIsPlaceholder" must be true or false.`);
  }
  if ('leggeRomanizationIsPlaceholder' in entry && typeof entry.leggeRomanizationIsPlaceholder !== 'boolean') {
    problems.push(`${name}: "leggeRomanizationIsPlaceholder" must be true or false.`);
  }
}

function checkAll(raw) {
  const problems = [];
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { problems: ['The file must contain a JSON object.'], entries: [] };
  }
  if ('mengQuoteIsPlaceholder' in raw && typeof raw.mengQuoteIsPlaceholder !== 'boolean') {
    problems.push('"mengQuoteIsPlaceholder" must be true or false.');
  }
  const entries = raw.hexagrams;
  if (!Array.isArray(entries)) {
    problems.push('The "hexagrams" list is missing.');
    return { problems, entries: [] };
  }
  if (entries.length !== COUNT) {
    problems.push(`Expected exactly 64 hexagram entries, found ${entries.length}.`);
  }

  const seen = new Map();
  entries.forEach((entry, index) => {
    checkEntry(entry, index, problems);
    const kw = entry && entry.kingWen;
    if (Number.isInteger(kw)) {
      if (seen.has(kw)) {
        problems.push(`King Wen ${kw} appears more than once (entries ${seen.get(kw)} and ${index}).`);
      } else {
        seen.set(kw, index);
      }
    }
  });
  const missing = [];
  for (let n = 1; n <= COUNT; n += 1) {
    if (!seen.has(n)) missing.push(n);
  }
  if (missing.length > 0) {
    problems.push(`Missing King Wen numbers: ${missing.join(', ')}.`);
  }
  return { problems, entries };
}

async function main() {
  let raw;
  try {
    raw = JSON.parse(await readFile(DATA_PATH, 'utf8'));
  } catch (err) {
    console.error(`Could not read data/hexagrams.json as JSON: ${err.message}`);
    return 1;
  }

  const { problems, entries } = checkAll(raw);
  try {
    validateDataset(raw);
  } catch (err) {
    problems.push(`App loader check: ${err.message}`);
  }

  if (problems.length > 0) {
    console.error(`data/hexagrams.json has ${problems.length} problem(s):`);
    for (const p of problems) console.error(`  - ${p}`);
    console.error('Fix these by hand from the cited source. Do not fill in Judgment text from memory.');
    return 1;
  }

  const judgmentPlaceholders = entries.filter((e) => e.judgmentIsPlaceholder).length;
  const romanizationPlaceholders = entries.filter((e) => e.leggeRomanizationIsPlaceholder === true).length;
  console.log('data/hexagrams.json is valid.');
  console.log(`  Entries: ${entries.length}, King Wen 1 to 64 each once, patterns match.`);
  console.log(`  Judgment placeholders: ${judgmentPlaceholders}`);
  console.log(`  Legge romanization placeholders: ${romanizationPlaceholders}`);
  console.log(`  Meng quote rendering placeholder: ${raw.mengQuoteIsPlaceholder !== false}`);
  return 0;
}

process.exitCode = await main();
