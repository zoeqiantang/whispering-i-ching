// main.js
// Entry point: wires the DOM to the pure modules and owns the app state
// machine for one Casting_Session. All dynamic text is set with textContent.
//
// States: loading -> error | awaiting; awaiting <-> ready; ready -> casting;
// casting -> casting | result; result -> awaiting (New_Question_Button).

import { castLine } from './caster.js';
import { appendLine, linesToKingWen, relatingLines } from './hexagram-mapper.js';
import { loadHexagrams } from './data-loader.js';
import { canCast, clampQuestion, MAX_QUESTION_LENGTH } from './question-rules.js';
import { drawHexagram, renderResult, clearResult } from './result-view.js';
import { annotateTerms } from './annotations.js';
import { buildReflection } from './interpretation.js';
import { playCast, prefersReducedMotion } from './animations.js';
import {
  isSupported as speechIsSupported,
  buildReadingText,
  speakReading,
  stop as stopSpeech,
} from './read-aloud.js';

// Default Read_Aloud adapter backed by the browser Web Speech API.
const DEFAULT_SPEECH = {
  isSupported: () => speechIsSupported(),
  speak: (text) => speakReading(text),
  stop: () => stopSpeech(),
};

const LINE_COUNT = 6;

export const REFLECTION_FALLBACK =
  'The reflection for this reading could not be prepared. ' +
  'You can still sit with the Judgment above.';

function requireElement(root, id) {
  const node = root.querySelector(`#${id}`);
  if (!node) {
    throw new Error(`The page is missing the element with id "${id}".`);
  }
  return node;
}

/**
 * Start the application.
 * @param {object} [options]
 * @param {Document|Element} [options.root] Element that contains the app's elements. Defaults to document.
 * @param {() => number} [options.randomSource] Random source in [0, 1). Defaults to Math.random.
 * @param {() => Promise<object>} [options.loadData] Returns the validated dataset. Defaults to loadHexagrams.
 * @param {(opts: object) => Promise<void>} [options.animate] Plays one Coin_Toss animation. Defaults to playCast.
 * @param {boolean} [options.reducedMotion] Forces Reduced_Motion_Mode on or off. When omitted,
 *   prefersReducedMotion() is checked at each cast.
 * @param {{ isSupported: () => boolean, speak: (text: string) => void, stop: () => void }} [options.speech]
 *   Read_Aloud adapter. Defaults to the Web Speech API wrapper in read-aloud.js.
 * @returns {{ ready: Promise<void>, getState: () => object, cast: () => boolean, reset: () => boolean,
 *   whenResult: () => Promise<void>, whenIdle: () => Promise<void> }}
 */
export function initApp({
  root = document,
  randomSource = Math.random,
  loadData = loadHexagrams,
  animate = playCast,
  reducedMotion,
  speech = DEFAULT_SPEECH,
} = {}) {
  const els = {
    error: requireElement(root, 'error-area'),
    question: requireElement(root, 'question-input'),
    cast: requireElement(root, 'cast-button'),
    newQuestion: requireElement(root, 'new-question-button'),
    progress: requireElement(root, 'progress'),
    hexagram: requireElement(root, 'hexagram-area'),
    result: requireElement(root, 'result-area'),
    // Optional decorative/helper elements: skipped when absent.
    count: root.querySelector('#question-count'),
    coins: Array.from(root.querySelectorAll('#coin-tray .coin')),
    coinResult: root.querySelector('#coin-result'),
    readAloud: root.querySelector('#read-aloud-toggle'),
  };

  const state = {
    status: 'loading',
    question: '',
    lines: [],
    data: null,
    // Incremented on every reset so a late reflection from an old session is dropped.
    session: 0,
    // Promise for the result rendering of the current session (or null).
    pendingResult: null,
    // True while a Coin_Toss animation is playing; Cast stays disabled.
    animating: false,
    // Promise for the animation of the latest cast (or null).
    pendingAnimation: null,
    // Read_Aloud toggle: off on every page load (not persisted).
    readAloud: false,
    // Primary_Hexagram of the Result_View currently shown (or null).
    shownPrimary: null,
  };

  let speechSupported = false;
  try {
    speechSupported = Boolean(speech && speech.isSupported());
  } catch {
    speechSupported = false;
  }

  // Speech failures never break the reading.
  function speakShownResult() {
    if (!speechSupported || !state.readAloud || !state.shownPrimary) return;
    try {
      speech.speak(buildReadingText(state.shownPrimary));
    } catch {
      // Ignore: the written result stays on screen.
    }
  }

  function stopReading() {
    if (!speechSupported) return;
    try {
      speech.stop();
    } catch {
      // Ignore.
    }
  }

  function setReadAloud(on) {
    state.readAloud = on;
    if (els.readAloud) els.readAloud.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) {
      speakShownResult();
    } else {
      stopReading();
    }
  }

  function canCastNow() {
    return (
      (state.status === 'ready' || state.status === 'casting') &&
      !state.animating &&
      state.lines.length < LINE_COUNT
    );
  }

  function render() {
    const castable = canCastNow();
    els.cast.disabled = !castable;
    // In the result state the Cast_Button is hidden so no recast is possible;
    // the only way forward is the New_Question_Button.
    els.cast.hidden = state.status === 'result';
    els.newQuestion.hidden = state.status !== 'result';
    els.question.readOnly = state.lines.length > 0 || state.status === 'error';
    els.progress.textContent =
      state.status === 'loading'
        ? 'Loading hexagram data…'
        : `${state.lines.length} of ${LINE_COUNT} lines cast`;
    if (els.count) {
      els.count.textContent = `${els.question.value.length} / ${MAX_QUESTION_LENGTH}`;
    }
  }

  function clearCoins() {
    els.coins.forEach((coin) => {
      coin.setAttribute('data-face', '');
      coin.classList.remove('is-falling', 'is-landed');
      coin.style.removeProperty('--coin-delay');
    });
    if (els.coinResult) els.coinResult.textContent = '';
  }

  function showError(message) {
    state.status = 'error';
    els.error.textContent = message;
    els.error.hidden = false;
    render();
  }

  function onQuestionInput() {
    const clamped = clampQuestion(els.question.value);
    if (clamped !== els.question.value) {
      els.question.value = clamped;
    }
    state.question = clamped;
    if (state.status === 'awaiting' || state.status === 'ready') {
      state.status = canCast(state.question) ? 'ready' : 'awaiting';
    }
    render();
  }

  async function finish() {
    const kingWen = linesToKingWen(state.lines);
    const entry = state.data.byKingWen[kingWen];
    if (!entry) {
      showError(`No data was found for hexagram ${kingWen}.`);
      return;
    }
    // Relating_Hexagram: null when no line is changing.
    const changedLines = relatingLines(state.lines);
    let relating = null;
    if (changedLines) {
      const relatingKingWen = linesToKingWen(changedLines);
      const relatingEntry = state.data.byKingWen[relatingKingWen];
      if (!relatingEntry) {
        showError(`No data was found for hexagram ${relatingKingWen}.`);
        return;
      }
      relating = { ...relatingEntry, lines: changedLines };
    }
    // Enter the result state before any await so no further cast is possible.
    state.status = 'result';
    render();

    const session = state.session;
    const question = state.question;
    const primary = { ...entry, lines: state.lines };
    // buildReflection may become an async LLM call; awaiting a string is harmless.
    let reflection;
    try {
      reflection = await buildReflection(question, primary, relating);
      if (typeof reflection !== 'string') reflection = REFLECTION_FALLBACK;
    } catch {
      reflection = REFLECTION_FALLBACK;
    }
    // The user started a new question while the reflection was being prepared.
    if (session !== state.session || state.status !== 'result') return;

    renderResult(els.result, {
      question,
      primary,
      relating,
      reflection,
      meng: {
        quote: state.data.mengQuote,
        rendering: state.data.mengQuoteRendering,
        isPlaceholder: state.data.mengQuoteIsPlaceholder,
      },
    });
    state.shownPrimary = primary;
    speakShownResult();
  }

  // Ends the Casting_Session and returns to `awaiting` with an empty question.
  // Returns true if a reset happened (only allowed from the result state).
  function reset() {
    if (state.status !== 'result') return false;
    stopReading();
    state.shownPrimary = null;
    state.session += 1;
    state.pendingResult = null;
    state.pendingAnimation = null;
    state.animating = false;
    state.lines = [];
    state.question = '';
    els.question.value = '';
    clearCoins();
    clearResult(els.result);
    drawHexagram(els.hexagram, []);
    state.status = 'awaiting';
    render();
    els.question.focus();
    return true;
  }

  // Plays the animation for the newest line. The cast value is already in
  // state; the animator only receives a copy of the coins, so it cannot change
  // the result. A failing animation never blocks casting.
  async function animateLine(line, position) {
    const lineElement = els.hexagram.querySelector(
      `.hexagram-line[data-position="${position}"]:not(.hexagram-line--empty)`
    );
    const reduced =
      typeof reducedMotion === 'boolean' ? reducedMotion : prefersReducedMotion();
    // Keep the new line invisible until the reveal starts (normal mode only).
    if (lineElement && !reduced) lineElement.style.opacity = '0';
    try {
      await animate({ coins: [...line.coins], lineElement, reducedMotion: reduced, root });
    } catch {
      // Fall through and show the line without animation.
    }
    if (lineElement) lineElement.style.opacity = '';
  }

  // Performs exactly one cast. Returns true if a line was added. Clicks while
  // an animation is playing are ignored.
  function cast() {
    if (!canCastNow()) return false;

    // Compute and store the result before any animation starts.
    const line = castLine(randomSource);
    state.lines = appendLine(state.lines, line);
    state.status = 'casting';
    state.animating = true;
    drawHexagram(els.hexagram, state.lines);
    render();

    const session = state.session;
    const isLast = state.lines.length === LINE_COUNT;
    const animation = animateLine(line, state.lines.length).then(() => {
      if (session !== state.session) return;
      state.animating = false;
      render();
    });
    state.pendingAnimation = animation;

    if (isLast) {
      state.pendingResult = animation
        .then(() => {
          if (session !== state.session || state.status === 'error') return undefined;
          return finish();
        })
        .catch((err) => {
          showError(`Something went wrong while showing the result: ${err.message}`);
        });
    }
    return true;
  }

  els.question.addEventListener('input', onQuestionInput);
  els.cast.addEventListener('click', () => {
    try {
      cast();
    } catch (err) {
      showError(`Something went wrong while casting: ${err.message}`);
    }
  });
  els.newQuestion.addEventListener('click', reset);

  if (els.readAloud) {
    els.readAloud.hidden = !speechSupported;
    els.readAloud.setAttribute('aria-pressed', 'false');
    if (speechSupported) {
      els.readAloud.addEventListener('click', () => setReadAloud(!state.readAloud));
    }
  }
  if (speechSupported && typeof window !== 'undefined') {
    window.addEventListener('pagehide', stopReading);
  }

  els.error.hidden = true;
  els.result.hidden = true;
  // Static term legend in index.html; annotateTerms skips already-annotated
  // elements, so a second initApp on the same page adds no duplicates.
  annotateTerms(root);
  drawHexagram(els.hexagram, []);
  render();

  const ready = Promise.resolve()
    .then(() => loadData())
    .then(
      (data) => {
        state.data = data;
        state.status = 'awaiting';
        onQuestionInput();
      },
      (err) => {
        showError(
          `The hexagram data could not be loaded, so casting is not available. ${
            err && err.message ? err.message : String(err)
          }`
        );
      }
    );

  return {
    ready,
    cast,
    reset,
    // Resolves once the result for the current session has been rendered.
    whenResult: () => state.pendingResult ?? Promise.resolve(),
    // Resolves once the animation of the latest cast has finished.
    whenIdle: () => state.pendingAnimation ?? Promise.resolve(),
    getState: () => ({
      status: state.status,
      question: state.question,
      lines: state.lines.map((line) => ({ ...line })),
    }),
  };
}

// Auto-start in the browser only. Node (Vitest, jsdom scripts) defines
// `process`, so importing this module there never starts the app.
if (
  typeof window !== 'undefined' &&
  typeof document !== 'undefined' &&
  typeof process === 'undefined' &&
  document.getElementById('app')
) {
  initApp();
}
