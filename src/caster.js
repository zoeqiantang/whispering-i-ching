// caster.js
// Pure casting logic: simulated three-coin tosses and line classification.
// This module uses no DOM or browser globals, so it runs under Node for tests.
//
// A coin shows heads (value 3) or tails (value 2).
// A Line is { value: 6|7|8|9, polarity: 'yin'|'yang', changing: boolean }.

const HEADS = 3;
const TAILS = 2;

// Line value -> classification, following the traditional coin method.
const LINE_TYPES = Object.freeze({
  6: Object.freeze({ polarity: 'yin', changing: true }), // Old_Yin
  7: Object.freeze({ polarity: 'yang', changing: false }), // Young_Yang
  8: Object.freeze({ polarity: 'yin', changing: false }), // Young_Yin
  9: Object.freeze({ polarity: 'yang', changing: true }), // Old_Yang
});

/**
 * Toss three coins.
 * @param {() => number} randomSource Returns a number in [0, 1). Defaults to Math.random.
 * @returns {{ coins: number[], value: number }} Three coin values and their sum (6..9).
 */
export function tossCoins(randomSource = Math.random) {
  if (typeof randomSource !== 'function') {
    throw new TypeError('tossCoins expects randomSource to be a function returning a number in [0, 1).');
  }
  const coins = [];
  for (let i = 0; i < 3; i += 1) {
    // Each coin is drawn independently with equal chance of tails (2) or heads (3).
    coins.push(randomSource() < 0.5 ? TAILS : HEADS);
  }
  const value = coins[0] + coins[1] + coins[2];
  return { coins, value };
}

/**
 * Classify a line value into a Line object.
 * @param {number} value One of 6, 7, 8, 9.
 * @returns {{ value: number, polarity: 'yin'|'yang', changing: boolean }}
 * @throws {RangeError} If value is not one of 6, 7, 8, 9.
 */
export function classifyLine(value) {
  if (!Number.isInteger(value) || !Object.prototype.hasOwnProperty.call(LINE_TYPES, value)) {
    throw new RangeError(
      `Invalid line value: ${String(value)} (type ${typeof value}). ` +
        'A line value must be the integer 6, 7, 8, or 9.'
    );
  }
  const { polarity, changing } = LINE_TYPES[value];
  return { value, polarity, changing };
}

/**
 * Toss three coins and classify the result.
 * @param {() => number} randomSource Returns a number in [0, 1). Defaults to Math.random.
 * @returns {{ value: number, polarity: 'yin'|'yang', changing: boolean, coins: number[] }}
 *   A Line object, plus the coin results so the UI can show them.
 */
export function castLine(randomSource = Math.random) {
  const { coins, value } = tossCoins(randomSource);
  return { ...classifyLine(value), coins };
}
