// hexagram-mapper.js
// Pure mapping logic: six-line patterns <-> King Wen sequence numbers.
// This module uses no DOM or browser globals, so it runs under Node for tests.
//
// A pattern is an array of six polarities ('yin' | 'yang').
// Index 0 is Line_Position 1 (bottom); index 5 is Line_Position 6 (top).
// A key is a 6-bit integer 0..63 where Line_Position 1 is the least
// significant bit and a set bit means yang.

const LINE_COUNT = 6;

// The eight trigrams, each defined by its three lines from bottom to top
// (1 = yang, 0 = yin). The order also indexes the rows and columns of
// KING_WEN_MATRIX below.
const TRIGRAMS = Object.freeze([
  Object.freeze({ name: 'Qian', lines: Object.freeze([1, 1, 1]) }), // Heaven
  Object.freeze({ name: 'Zhen', lines: Object.freeze([1, 0, 0]) }), // Thunder
  Object.freeze({ name: 'Kan', lines: Object.freeze([0, 1, 0]) }), // Water
  Object.freeze({ name: 'Gen', lines: Object.freeze([0, 0, 1]) }), // Mountain
  Object.freeze({ name: 'Kun', lines: Object.freeze([0, 0, 0]) }), // Earth
  Object.freeze({ name: 'Xun', lines: Object.freeze([0, 1, 1]) }), // Wind
  Object.freeze({ name: 'Li', lines: Object.freeze([1, 0, 1]) }), // Fire
  Object.freeze({ name: 'Dui', lines: Object.freeze([1, 1, 0]) }), // Lake
]);

// King Wen numbers indexed as KING_WEN_MATRIX[upper][lower], with both
// indices following the TRIGRAMS order above.
// Columns (lower): Qian Zhen Kan Gen Kun Xun Li Dui
const KING_WEN_MATRIX = Object.freeze([
  Object.freeze([1, 25, 6, 33, 12, 44, 13, 10]), // upper Qian
  Object.freeze([34, 51, 40, 62, 16, 32, 55, 54]), // upper Zhen
  Object.freeze([5, 3, 29, 39, 8, 48, 63, 60]), // upper Kan
  Object.freeze([26, 27, 4, 52, 23, 18, 22, 41]), // upper Gen
  Object.freeze([11, 24, 7, 15, 2, 46, 36, 19]), // upper Kun
  Object.freeze([9, 42, 59, 53, 20, 57, 37, 61]), // upper Xun
  Object.freeze([14, 21, 64, 56, 35, 50, 30, 38]), // upper Li
  Object.freeze([43, 17, 47, 31, 45, 28, 49, 58]), // upper Dui
]);

function trigramBits(trigram) {
  return trigram.lines.reduce((bits, line, i) => bits | (line << i), 0);
}

// Authoritative table: KEY_TO_KINGWEN[key] = King Wen number (1..64).
// Derived from KING_WEN_MATRIX: the lower trigram fills bits 0-2 and the
// upper trigram fills bits 3-5.
const KEY_TO_KINGWEN = (() => {
  const table = new Array(64).fill(0);
  TRIGRAMS.forEach((upper, u) => {
    TRIGRAMS.forEach((lower, l) => {
      const key = trigramBits(lower) | (trigramBits(upper) << 3);
      table[key] = KING_WEN_MATRIX[u][l];
    });
  });
  return Object.freeze(table);
})();

// Inverse table: KINGWEN_TO_KEY[kingWen] = key. Index 0 is unused.
const KINGWEN_TO_KEY = (() => {
  const table = new Array(65).fill(-1);
  KEY_TO_KINGWEN.forEach((kingWen, key) => {
    if (table[kingWen] !== -1) {
      throw new Error(`King Wen table is invalid: number ${kingWen} appears more than once.`);
    }
    table[kingWen] = key;
  });
  for (let n = 1; n <= 64; n += 1) {
    if (table[n] === -1) {
      throw new Error(`King Wen table is invalid: number ${n} is missing.`);
    }
  }
  return Object.freeze(table);
})();

function toPolarity(item, index) {
  const polarity = item !== null && typeof item === 'object' ? item.polarity : item;
  if (polarity !== 'yin' && polarity !== 'yang') {
    throw new TypeError(
      `Invalid line at index ${index}: expected 'yin', 'yang', or a Line object with a polarity, got ${String(polarity)}.`
    );
  }
  return polarity;
}

function assertSixLines(lines, fnName) {
  if (!Array.isArray(lines) || lines.length !== LINE_COUNT) {
    const got = Array.isArray(lines) ? `${lines.length} lines` : `a ${typeof lines}`;
    throw new RangeError(`${fnName} expects exactly ${LINE_COUNT} lines, got ${got}.`);
  }
}

/**
 * Encode a six-line pattern as a 6-bit key (Line_Position 1 = least significant bit, yang = 1).
 * @param {Array<'yin'|'yang'|{polarity: 'yin'|'yang'}>} pattern Six polarities or Line objects, bottom to top.
 * @returns {number} Key in 0..63.
 * @throws {RangeError} If the pattern does not have exactly six lines.
 */
export function patternToKey(pattern) {
  assertSixLines(pattern, 'patternToKey');
  return pattern.reduce(
    (key, item, i) => (toPolarity(item, i) === 'yang' ? key | (1 << i) : key),
    0
  );
}

/**
 * Decode a 6-bit key into a pattern of six polarities, bottom to top.
 * @param {number} key Integer in 0..63.
 * @returns {Array<'yin'|'yang'>}
 * @throws {RangeError} If key is not an integer in 0..63.
 */
export function keyToPattern(key) {
  if (!Number.isInteger(key) || key < 0 || key > 63) {
    throw new RangeError(`Invalid pattern key: ${String(key)}. A key must be an integer from 0 to 63.`);
  }
  const pattern = [];
  for (let i = 0; i < LINE_COUNT; i += 1) {
    pattern.push((key >> i) & 1 ? 'yang' : 'yin');
  }
  return pattern;
}

/**
 * Map six lines to a King Wen number. Only polarity is used; the changing flag is ignored.
 * @param {Array<'yin'|'yang'|{polarity: 'yin'|'yang'}>} lines Six polarities or Line objects, bottom to top.
 * @returns {number} King Wen number in 1..64.
 * @throws {RangeError} If the input does not have exactly six lines.
 */
export function linesToKingWen(lines) {
  assertSixLines(lines, 'linesToKingWen');
  return KEY_TO_KINGWEN[patternToKey(lines)];
}

/**
 * Look up the pattern of a King Wen number.
 * @param {number} kingWen Integer in 1..64.
 * @returns {Array<'yin'|'yang'>} Six polarities, bottom to top.
 * @throws {RangeError} If kingWen is not an integer in 1..64.
 */
export function kingWenToPattern(kingWen) {
  if (!Number.isInteger(kingWen) || kingWen < 1 || kingWen > 64) {
    throw new RangeError(`Invalid King Wen number: ${String(kingWen)}. It must be an integer from 1 to 64.`);
  }
  return keyToPattern(KINGWEN_TO_KEY[kingWen]);
}

/**
 * Compute the Relating_Hexagram lines from the Primary_Hexagram lines.
 * Each changing line is inverted (Old_Yin becomes yang, Old_Yang becomes yin);
 * every other line keeps its polarity. All returned lines have `changing: false`.
 * Inverted lines get the matching young value (yang -> 7, yin -> 8).
 * The input is not mutated; other fields such as `position` are preserved.
 * @param {Array<{polarity: 'yin'|'yang', changing: boolean}>} primaryLines Six Line objects, bottom to top.
 * @returns {Array<object>|null} Six new Line objects, or null if no line is changing.
 * @throws {RangeError} If the input does not have exactly six lines.
 * @throws {TypeError} If a line is not a Line object with a valid polarity.
 */
export function relatingLines(primaryLines) {
  assertSixLines(primaryLines, 'relatingLines');
  primaryLines.forEach((line, i) => {
    if (line === null || typeof line !== 'object') {
      throw new TypeError(`Invalid line at index ${i}: relatingLines expects Line objects.`);
    }
    toPolarity(line, i);
  });
  if (!primaryLines.some((line) => line.changing === true)) {
    return null;
  }
  return primaryLines.map((line) => {
    if (line.changing !== true) {
      return { ...line, changing: false };
    }
    const polarity = line.polarity === 'yang' ? 'yin' : 'yang';
    return { ...line, polarity, value: polarity === 'yang' ? 7 : 8, changing: false };
  });
}

/**
 * Add a line at the next Line_Position (1 at the bottom up to 6 at the top).
 * @param {Array<object>} lines Lines cast so far (0 to 5 lines).
 * @param {object} line The new Line object.
 * @returns {Array<object>} A new array with a copy of the line added, carrying its position.
 * @throws {RangeError} If six lines already exist.
 */
export function appendLine(lines, line) {
  if (!Array.isArray(lines)) {
    throw new TypeError('appendLine expects an array of lines.');
  }
  if (lines.length >= LINE_COUNT) {
    throw new RangeError(`Cannot add a line: a hexagram already has ${LINE_COUNT} lines.`);
  }
  if (line === null || typeof line !== 'object') {
    throw new TypeError('appendLine expects a Line object.');
  }
  return [...lines, { ...line, position: lines.length + 1 }];
}
