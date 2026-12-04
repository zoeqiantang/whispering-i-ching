// Pure question rules (no DOM). Requirements 10.1, 10.2, 10.3.

/** Maximum accepted question length, in UTF-16 code units (matches HTML maxlength). */
export const MAX_QUESTION_LENGTH = 500;

/**
 * Returns true only if the question is a string with at least one
 * non-whitespace character. Non-string input returns false.
 * @param {unknown} question
 * @returns {boolean}
 */
export function canCast(question) {
  return typeof question === 'string' && question.trim().length > 0;
}

/**
 * Caps the question at MAX_QUESTION_LENGTH characters. Non-string input
 * returns an empty string. A surrogate pair is never split at the cut.
 * @param {unknown} input
 * @returns {string}
 */
export function clampQuestion(input) {
  if (typeof input !== 'string') return '';
  if (input.length <= MAX_QUESTION_LENGTH) return input;
  let clamped = input.slice(0, MAX_QUESTION_LENGTH);
  const last = clamped.charCodeAt(clamped.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) {
    clamped = clamped.slice(0, -1);
  }
  return clamped;
}
