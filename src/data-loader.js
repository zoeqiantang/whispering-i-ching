// data-loader.js
// Loads and validates the hexagram data file (data/hexagrams.json).
//
// validateDataset is pure (no DOM, no fetch) so it can run under Node in tests.
// loadHexagrams uses fetch with a relative URL so it works from a GitHub Pages
// project subpath. It needs HTTP; file:// URLs do not work (use `npx serve .`).
//
// Validated dataset shape (returned by both functions):
// {
//   source: object | null,                 // citation block from the file
//   mengQuote: string | null,              // Chinese quote, decoration only
//   mengQuoteRendering: string | null,     // Legge's English rendering or placeholder
//   mengQuoteIsPlaceholder: boolean,       // true when the rendering is a placeholder
//   byKingWen: { [kingWen: number]: HexagramEntry }  // keys 1..64
// }
// HexagramEntry is the entry object from the file, unchanged:
// { kingWen, pattern, chineseName, pinyin, leggeRomanization,
//   leggeRomanizationIsPlaceholder?, englishName, judgment,
//   judgmentIsPlaceholder, reflectionTemplate }

import { linesToKingWen } from './hexagram-mapper.js';

export const DEFAULT_DATA_URL = './data/hexagrams.json';

const HEXAGRAM_COUNT = 64;

// Marker in each reflectionTemplate where the user's question is inserted.
const QUESTION_PLACEHOLDER = '{{question}}';

const STRING_FIELDS = Object.freeze([
  'chineseName',
  'pinyin',
  'leggeRomanization',
  'englishName',
  'judgment',
  'reflectionTemplate',
]);

const BOOLEAN_FIELDS = Object.freeze(['judgmentIsPlaceholder']);

const OPTIONAL_BOOLEAN_FIELDS = Object.freeze(['leggeRomanizationIsPlaceholder']);

function describeEntry(entry, index) {
  const kw = entry && typeof entry === 'object' ? entry.kingWen : undefined;
  return Number.isInteger(kw) ? `entry ${index} (King Wen ${kw})` : `entry ${index}`;
}

function validateEntry(entry, index) {
  if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) {
    throw new Error(`Hexagram data is invalid: entry ${index} is not an object.`);
  }
  const label = describeEntry(entry, index);

  if (!Number.isInteger(entry.kingWen) || entry.kingWen < 1 || entry.kingWen > HEXAGRAM_COUNT) {
    throw new Error(
      `Hexagram data is invalid: ${label} has King Wen number ${String(entry.kingWen)}; it must be an integer from 1 to 64.`
    );
  }

  for (const field of STRING_FIELDS) {
    if (typeof entry[field] !== 'string') {
      throw new Error(`Hexagram data is invalid: ${label} is missing the text field "${field}".`);
    }
  }
  const placeholderCount = entry.reflectionTemplate.split(QUESTION_PLACEHOLDER).length - 1;
  if (placeholderCount !== 1) {
    throw new Error(
      `Hexagram data is invalid: ${label} has a "reflectionTemplate" with ${placeholderCount} copies of ${QUESTION_PLACEHOLDER}; it must contain exactly one.`
    );
  }
  for (const field of BOOLEAN_FIELDS) {
    if (typeof entry[field] !== 'boolean') {
      throw new Error(`Hexagram data is invalid: ${label} is missing the true/false field "${field}".`);
    }
  }
  for (const field of OPTIONAL_BOOLEAN_FIELDS) {
    if (field in entry && typeof entry[field] !== 'boolean') {
      throw new Error(`Hexagram data is invalid: ${label} has a non-true/false value for "${field}".`);
    }
  }

  if (!Array.isArray(entry.pattern) || entry.pattern.length !== 6) {
    throw new Error(`Hexagram data is invalid: ${label} must have a "pattern" of exactly six lines.`);
  }
  let mapped;
  try {
    mapped = linesToKingWen(entry.pattern);
  } catch (err) {
    throw new Error(`Hexagram data is invalid: ${label} has a bad pattern. ${err.message}`);
  }
  if (mapped !== entry.kingWen) {
    throw new Error(
      `Hexagram data is invalid: ${label} has a pattern that maps to King Wen ${mapped}, not ${entry.kingWen}.`
    );
  }
}

/**
 * Validate a parsed hexagram data file and index it by King Wen number.
 * Pure: performs no I/O.
 * @param {unknown} raw Parsed JSON from hexagrams.json.
 * @returns {{source: object|null, mengQuote: string|null, mengQuoteRendering: string|null,
 *   mengQuoteIsPlaceholder: boolean, byKingWen: Object<number, object>}}
 * @throws {Error} With a descriptive English message when the data is invalid.
 */
export function validateDataset(raw) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Hexagram data is invalid: the file must contain a JSON object.');
  }
  const entries = raw.hexagrams;
  if (!Array.isArray(entries)) {
    throw new Error('Hexagram data is invalid: the "hexagrams" list is missing.');
  }
  if (entries.length !== HEXAGRAM_COUNT) {
    throw new Error(
      `Hexagram data is invalid: expected exactly 64 hexagram entries, found ${entries.length}.`
    );
  }

  const byKingWen = {};
  entries.forEach((entry, index) => {
    validateEntry(entry, index);
    if (Object.prototype.hasOwnProperty.call(byKingWen, entry.kingWen)) {
      throw new Error(
        `Hexagram data is invalid: King Wen number ${entry.kingWen} appears more than once.`
      );
    }
    byKingWen[entry.kingWen] = entry;
  });

  // 64 unique integers in 1..64 cover the whole set; this check is a safeguard.
  for (let n = 1; n <= HEXAGRAM_COUNT; n += 1) {
    if (!byKingWen[n]) {
      throw new Error(`Hexagram data is invalid: King Wen number ${n} is missing.`);
    }
  }

  return {
    source: raw.source && typeof raw.source === 'object' ? raw.source : null,
    mengQuote: typeof raw.mengQuote === 'string' ? raw.mengQuote : null,
    mengQuoteRendering: typeof raw.mengQuoteRendering === 'string' ? raw.mengQuoteRendering : null,
    mengQuoteIsPlaceholder: raw.mengQuoteIsPlaceholder !== false,
    byKingWen: Object.freeze(byKingWen),
  };
}

/**
 * Fetch, parse, and validate the hexagram data file.
 * @param {string} [url] Relative URL of the data file.
 * @returns {Promise<ReturnType<typeof validateDataset>>}
 * @throws {Error} With a descriptive English message on fetch, parse, or validation failure.
 */
export async function loadHexagrams(url = DEFAULT_DATA_URL) {
  let response;
  try {
    response = await fetch(url);
  } catch (err) {
    throw new Error(
      `Could not load the hexagram data from ${url}. If you opened the page as a local file, serve it over HTTP with "npx serve ." instead. (${err.message})`
    );
  }
  if (!response.ok) {
    throw new Error(
      `Could not load the hexagram data from ${url}: the server answered ${response.status}.`
    );
  }
  let raw;
  try {
    raw = await response.json();
  } catch (err) {
    throw new Error(`The hexagram data at ${url} is not valid JSON. (${err.message})`);
  }
  return validateDataset(raw);
}
