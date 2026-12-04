// Read-aloud wrapper around the Web Speech API (P4). Requirements 15.2, 15.3, 15.4.
// No DOM manipulation. speechSynthesis and SpeechSynthesisUtterance are injectable
// so tests can pass mocks. Every function is a safe no-op when the API is missing.

/** Speech rate for the reading (slow, whisper-like). */
export const RATE = 0.8;

/** Speech pitch for the reading (slightly low). */
export const PITCH = 0.8;

/**
 * Utterance language. British English is used because the Judgment text is
 * James Legge's 1882 British translation.
 */
export const LANG = 'en-GB';

const ONES = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty'];

/**
 * Returns true only if `win` provides both speechSynthesis and
 * SpeechSynthesisUtterance.
 * @param {any} [win]
 * @returns {boolean}
 */
export function isSupported(win = globalThis.window) {
  return Boolean(win && win.speechSynthesis && win.SpeechSynthesisUtterance);
}

/**
 * Turns a King Wen number 1..64 into English words, for example 42 → "forty-two".
 * @param {number} n
 * @returns {string}
 * @throws {RangeError} if n is not an integer from 1 to 64
 */
export function numberToWords(n) {
  if (!Number.isInteger(n) || n < 1 || n > 64) {
    throw new RangeError(`numberToWords expects an integer from 1 to 64, got ${n}`);
  }
  if (n < 20) return ONES[n];
  const tens = TENS[Math.floor(n / 10)];
  const ones = n % 10;
  return ones === 0 ? tens : `${tens}-${ONES[ones]}`;
}

/** Trims text and ensures it ends with exactly one terminal punctuation mark. */
function endSentence(text) {
  const trimmed = String(text).trim();
  if (trimmed === '') return '';
  if (/[.!?]$/.test(trimmed)) return trimmed.replace(/([.!?])[.!?]+$/, '$1');
  return `${trimmed}.`;
}

/**
 * Builds the text to read for the Primary_Hexagram entry:
 * "Hexagram <words>, <pinyin>, <englishName>. <judgment>".
 * The Judgment is omitted when it is a placeholder. The Reflection_Text is never read.
 * @param {{kingWen:number, pinyin:string, englishName:string, judgment?:string, judgmentIsPlaceholder?:boolean}} primary
 * @returns {string}
 */
export function buildReadingText(primary) {
  const name = String(primary.englishName).trim().replace(/[.!?]+$/, '');
  const header = `Hexagram ${numberToWords(primary.kingWen)}, ${String(primary.pinyin).trim()}, ${name}.`;
  if (primary.judgmentIsPlaceholder || !primary.judgment) return header;
  const judgment = endSentence(primary.judgment);
  return judgment ? `${header} ${judgment}` : header;
}

/**
 * Cancels any speech in progress, then speaks `text` with RATE, PITCH, and LANG.
 * Returns the utterance, or null when the API is unavailable.
 * @param {string} text
 * @param {any} [synth]
 * @param {any} [Utterance]
 * @returns {any|null}
 */
export function speakReading(
  text,
  synth = globalThis.window?.speechSynthesis,
  Utterance = globalThis.window?.SpeechSynthesisUtterance,
) {
  if (
    !synth ||
    typeof synth.speak !== 'function' ||
    typeof synth.cancel !== 'function' ||
    typeof Utterance !== 'function'
  ) {
    return null;
  }
  synth.cancel();
  const utterance = new Utterance(text);
  utterance.rate = RATE;
  utterance.pitch = PITCH;
  utterance.lang = LANG;
  synth.speak(utterance);
  return utterance;
}

/**
 * Cancels any speech in progress. No-op when the API is unavailable.
 * @param {any} [synth]
 */
export function stop(synth = globalThis.window?.speechSynthesis) {
  if (synth && typeof synth.cancel === 'function') synth.cancel();
}
