// animations.js
// Presentational casting animations: candle flicker and a warm scene flash,
// three coins falling and landing on their cast faces, then the new line
// fading in.
//
// This module never reads or changes cast values beyond displaying them. It is
// sequenced with setTimeout (not animationend) so the total duration is fixed
// and testable with fake timers. Missing elements are skipped without error.

const HEADS = 3;

/** Timing of one Coin_Toss animation sequence, in milliseconds from the start. */
export const CAST_TIMING = Object.freeze({
  flickerStart: 0, // strong candle flicker and warm flash start with the cast
  flickerDuration: 1000, // strong flicker length; the idle flicker resumes after
  flashDuration: 800, // matches the CSS warm-flash length
  coinFallStart: 0, // first coin starts falling
  coinStagger: 120, // delay between successive coins
  coinFallDuration: 700, // matches the CSS fall-and-spin length
  lineRevealStart: 1100, // after the last coin lands (240 + 700 = 940) and a short pause
  lineFadeDuration: 500, // line fade-in length
});

/** Total length of one sequence. Must stay within 2000 ms (Requirement 12.7). */
export const TOTAL_CAST_MS = CAST_TIMING.lineRevealStart + CAST_TIMING.lineFadeDuration;

const LINE_NAMES = Object.freeze({
  6: 'old yin',
  7: 'young yang',
  8: 'young yin',
  9: 'old yang',
});

// Token for the sequence currently playing, so a new cast can cancel it.
let current = null;

/**
 * Whether the user has asked for reduced motion.
 * @param {Window} [win] Window to query. Defaults to the global window.
 * @returns {boolean} True if `(prefers-reduced-motion: reduce)` matches; false
 *   if matchMedia is unavailable.
 */
export function prefersReducedMotion(win = globalThis.window) {
  if (!win || typeof win.matchMedia !== 'function') return false;
  try {
    return Boolean(win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

/** "heads" for 3, "tails" for 2. */
function faceName(coin) {
  return coin === HEADS ? 'heads' : 'tails';
}

/**
 * English caption for a toss, e.g. "Heads, tails, heads: 8, young yin".
 * @param {number[]} coins Three coin values (2 or 3).
 * @returns {string}
 */
export function describeCoins(coins) {
  const faces = coins.map(faceName).join(', ');
  const value = coins.reduce((sum, c) => sum + c, 0);
  const name = LINE_NAMES[value];
  const text = `${faces.charAt(0).toUpperCase()}${faces.slice(1)}: ${value}`;
  return name ? `${text}, ${name}` : text;
}

function query(root, selector) {
  if (!root || typeof root.querySelector !== 'function') return null;
  return root.querySelector(selector);
}

function queryAll(root, selector) {
  if (!root || typeof root.querySelectorAll !== 'function') return [];
  return Array.from(root.querySelectorAll(selector));
}

function getElements(root) {
  const tray = query(root, '#coin-tray');
  return {
    candle: query(root, '#candle'),
    warmth: query(root, '#scene-warmth'),
    coinEls: queryAll(tray || root, tray ? '.coin' : '#coin-tray .coin'),
    caption: query(root, '#coin-result'),
  };
}

function showLine(lineElement, withReveal) {
  if (!lineElement) return;
  if (lineElement.hidden) lineElement.hidden = false;
  if (lineElement.style) lineElement.style.opacity = '';
  if (withReveal && lineElement.classList) {
    lineElement.classList.add('hexagram-line--reveal');
  }
}

function landCoin(coinEl, coin) {
  coinEl.setAttribute('data-face', faceName(coin));
  coinEl.classList.remove('is-falling');
  coinEl.classList.add('is-landed');
}

/** Put every element into its final, at-rest state. */
function finalState({ candle, warmth, coinEls, caption }, coins, lineElement, withReveal) {
  if (candle) candle.classList.remove('is-flickering');
  if (warmth) warmth.classList.remove('is-flashing');
  coinEls.forEach((el, i) => {
    if (i < coins.length) landCoin(el, coins[i]);
    el.style.removeProperty('--coin-delay');
  });
  if (caption) caption.textContent = describeCoins(coins);
  showLine(lineElement, withReveal);
}

/**
 * Play the casting animation for one Coin_Toss.
 * @param {object} options
 * @param {number[]} options.coins Three coin values (2 or 3) from castLine.
 * @param {Element} [options.lineElement] The `.hexagram-line` element to reveal.
 * @param {boolean} [options.reducedMotion] Skip all animation when true.
 * @param {Document|Element} [options.root] Where to find #candle, #scene-warmth, #coin-tray, #coin-result.
 * @param {object} [options.timing] Override for CAST_TIMING (e.g. in tests).
 * @returns {Promise<void>} Resolves when the sequence ends, immediately in
 *   reduced motion, or early if a newer playCast cancels this one.
 */
export function playCast({
  coins,
  lineElement = null,
  reducedMotion = prefersReducedMotion(),
  root = globalThis.document,
  timing = CAST_TIMING,
} = {}) {
  if (!Array.isArray(coins) || coins.length !== 3) {
    return Promise.reject(new TypeError('playCast expects coins to be an array of three coin values.'));
  }

  // Cancel any sequence still playing, leaving its elements at rest.
  if (current) current.cancel();

  const els = getElements(root);

  if (reducedMotion) {
    finalState(els, coins, lineElement, false);
    return Promise.resolve();
  }

  const t = { ...CAST_TIMING, ...timing };
  const total = t.lineRevealStart + t.lineFadeDuration;
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));

  return new Promise((resolve) => {
    const token = {
      cancel() {
        timers.forEach(clearTimeout);
        finalState(els, coins, lineElement, true);
        finish();
      },
    };
    function finish() {
      if (current === token) current = null;
      resolve();
    }
    current = token;

    // Reset faces and caption so the previous result does not flash.
    els.coinEls.forEach((el) => {
      el.setAttribute('data-face', '');
      el.classList.remove('is-landed', 'is-falling');
    });
    if (els.caption) els.caption.textContent = '';

    // Strong candle flicker for about a second, plus a brief warm flash.
    later(t.flickerStart, () => {
      if (els.candle) els.candle.classList.add('is-flickering');
      if (els.warmth) {
        els.warmth.classList.remove('is-flashing');
        // Force a fresh animation when casts follow each other quickly.
        void els.warmth.offsetWidth;
        els.warmth.classList.add('is-flashing');
      }
    });
    later(t.flickerStart + t.flickerDuration, () => {
      if (els.candle) els.candle.classList.remove('is-flickering');
    });
    later(t.flickerStart + t.flashDuration, () => {
      if (els.warmth) els.warmth.classList.remove('is-flashing');
    });

    // Coins fall with a stagger and land on their cast faces.
    els.coinEls.slice(0, 3).forEach((el, i) => {
      const delay = i * t.coinStagger;
      later(t.coinFallStart, () => {
        el.style.setProperty('--coin-delay', `${delay}ms`);
        // Force a fresh animation if the class was just removed.
        void el.offsetWidth;
        el.classList.add('is-falling');
      });
      later(t.coinFallStart + delay + t.coinFallDuration, () => landCoin(el, coins[i]));
    });

    // Caption once the last coin has landed.
    const lastLanding = t.coinFallStart + 2 * t.coinStagger + t.coinFallDuration;
    later(lastLanding, () => {
      if (els.caption) els.caption.textContent = describeCoins(coins);
    });

    // Line fade-in.
    later(t.lineRevealStart, () => showLine(lineElement, true));

    // Clean up and resolve.
    later(total, () => {
      finalState(els, coins, lineElement, true);
      finish();
    });
  });
}
