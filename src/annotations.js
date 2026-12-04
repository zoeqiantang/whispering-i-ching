// Term annotations (DOM). Each annotation is a focusable seal-styled button with an
// English explanation popover. All text is set with textContent.
//
// Opening and closing rules (Requirements 11.5, 11.6, 11.7):
// - Hover (mouseenter) opens; mouseleave closes only if hover opened it.
// - Keyboard focus opens; focus leaving the annotation closes only if focus
//   opened it.
// - Click or tap toggles a "pinned" state. A click while open by hover or
//   focus pins it open; a click while pinned closes it. On touch screens the
//   compatibility mouse events mean the first tap opens and pins, and a
//   second tap closes.
// - A click or tap outside the annotation, or the Escape key, closes it.
// - Moving the pointer from the button into the open popover keeps it open;
//   a hover-opened popover closes shortly after the pointer leaves both.
// Document and window listeners are added only while a popover is open and
// removed when it closes, so closed annotations hold no global listeners.
//
// While open, the popover is moved to a layer at the end of <body> and
// positioned with position: fixed, so no card can cover or clip it. It moves
// back into its annotation when closed. Its id never changes, so
// aria-describedby and aria-controls stay valid.

// Accessible names for the annotated terms (used in "Explain: <term>").
export const TERM_LABELS = Object.freeze({
  line: 'line (yao)',
  oldYin: 'old yin',
  oldYang: 'old yang',
  changingLine: 'changing line',
  relatingHexagram: 'relating hexagram',
});

// English explanations for newcomers (Requirement 11.4). Coins: heads = 3,
// tails = 2, so three tails total 6 and three heads total 9.
export const TERM_EXPLANATIONS = Object.freeze({
  line:
    'A line (yao) is one of the six stacked strokes of a hexagram. Each cast of ' +
    'three coins makes one line, and the hexagram is built from the bottom up.',
  oldYin:
    'Old yin comes from a coin total of 6 (three tails). It is a broken yin line ' +
    'that is changing, so it becomes a solid yang line in the relating hexagram.',
  oldYang:
    'Old yang comes from a coin total of 9 (three heads). It is a solid yang line ' +
    'that is changing, so it becomes a broken yin line in the relating hexagram.',
  changingLine:
    'A changing line is an old yin or old yang line, marked with a red seal. It ' +
    'flips to its opposite to form the relating hexagram; totals of 7 and 8 do not change.',
  relatingHexagram:
    'The relating hexagram (zhi gua) is the hexagram you get by flipping every ' +
    'changing line. Treat it as a lens for reflecting on where things may be moving, ' +
    'not as a forecast.',
});

let idCounter = 0;

// Space kept between the popover and the viewport edges, in CSS pixels.
const VIEWPORT_MARGIN = 8;

function nextId() {
  idCounter += 1;
  return `annotation-popover-${idCounter}`;
}

function requireText(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(`attachAnnotation: ${name} must be a non-empty string`);
  }
}

// Gap between the button and the popover, in CSS pixels.
const BUTTON_GAP = 6;

// Delay before a hover-opened popover closes, so the pointer can move from
// the button into the popover without it vanishing.
const HOVER_CLOSE_DELAY = 150;

const LAYER_ID = 'annotation-layer';

// Each card (.paper-card) is its own stacking context (isolation: isolate),
// so a popover left inside a card can be covered by the next card whatever
// its z-index. While open, the popover is moved into this layer, a direct
// child of <body> above the whole app, and positioned with position: fixed.
function getLayer(doc) {
  let layer = doc.getElementById(LAYER_ID);
  if (!layer) {
    layer = doc.createElement('div');
    layer.id = LAYER_ID;
    layer.className = 'annotation-layer';
    (doc.body || doc.documentElement).appendChild(layer);
  }
  return layer;
}

function viewportSize(doc) {
  const view = doc.defaultView;
  return {
    width: (view && view.innerWidth) || doc.documentElement.clientWidth || 0,
    height: (view && view.innerHeight) || doc.documentElement.clientHeight || 0,
  };
}

/**
 * Compute a fixed position for a popover next to its button. Prefers below
 * the button, flips above when there is not enough room below, and clamps
 * horizontally to VIEWPORT_MARGIN from each edge. When neither side has room,
 * it uses the larger side and returns a maxHeight so the popover scrolls.
 * All values are CSS pixels relative to the viewport.
 */
export function computePopoverPosition(buttonRect, popoverSize, viewport) {
  const m = VIEWPORT_MARGIN;
  const width = Math.min(popoverSize.width, Math.max(0, viewport.width - 2 * m));
  let left = buttonRect.left;
  left = Math.min(left, viewport.width - m - width);
  left = Math.max(left, m);

  const roomBelow = viewport.height - m - (buttonRect.bottom + BUTTON_GAP);
  const roomAbove = buttonRect.top - BUTTON_GAP - m;
  let top;
  let maxHeight = null;
  let placement;
  if (popoverSize.height <= roomBelow) {
    placement = 'below';
    top = buttonRect.bottom + BUTTON_GAP;
  } else if (popoverSize.height <= roomAbove) {
    placement = 'above';
    top = buttonRect.top - BUTTON_GAP - popoverSize.height;
  } else if (roomBelow >= roomAbove) {
    placement = 'below';
    top = buttonRect.bottom + BUTTON_GAP;
    maxHeight = Math.max(0, roomBelow);
  } else {
    placement = 'above';
    maxHeight = Math.max(0, roomAbove);
    top = m;
  }
  return {
    left: Math.round(left),
    top: Math.round(top),
    maxHeight: maxHeight === null ? null : Math.floor(maxHeight),
    placement,
  };
}

function positionPopover(popover, button) {
  const doc = popover.ownerDocument;
  const viewport = viewportSize(doc);
  popover.style.maxHeight = '';
  popover.style.overflowY = '';
  if (!viewport.width || !viewport.height) return;
  const buttonRect = button.getBoundingClientRect();
  const rect = popover.getBoundingClientRect();
  if (!rect.width) return;
  const pos = computePopoverPosition(
    buttonRect,
    { width: rect.width, height: rect.height },
    viewport
  );
  popover.style.left = `${pos.left}px`;
  popover.style.top = `${pos.top}px`;
  popover.dataset.placement = pos.placement;
  if (pos.maxHeight !== null) {
    popover.style.maxHeight = `${pos.maxHeight}px`;
    popover.style.overflowY = 'auto';
  }
}

/**
 * Append an annotation (info button plus explanation popover) to `element`.
 *
 * @param {Element} element  The element that holds the annotated term.
 * @param {string} term       The term, used in the button's accessible name.
 * @param {string} explanation The English explanation shown in the popover.
 * @returns {{ wrapper: HTMLElement, button: HTMLButtonElement,
 *   popover: HTMLElement, open: Function, close: Function,
 *   isOpen: Function, destroy: Function }}
 */
export function attachAnnotation(element, term, explanation) {
  if (!element || typeof element.appendChild !== 'function' || !element.ownerDocument) {
    throw new TypeError('attachAnnotation: element must be a DOM element');
  }
  requireText(term, 'term');
  requireText(explanation, 'explanation');

  const doc = element.ownerDocument;
  const id = nextId();

  const wrapper = doc.createElement('span');
  wrapper.className = 'annotation';

  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'annotation__button';
  // Visible icon: a small cinnabar seal with a lowercase serif "i", styled to
  // match the 變 Seal_Stamp. The glyph is decorative; the button's
  // aria-label carries the accessible English name.
  const seal = doc.createElement('span');
  seal.className = 'annotation__seal';
  seal.setAttribute('aria-hidden', 'true');
  seal.textContent = 'i';
  button.append(seal);
  button.setAttribute('aria-label', `Explain: ${term.toLowerCase()}`);
  button.setAttribute('aria-describedby', id);
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', id);

  const popover = doc.createElement('span');
  popover.id = id;
  popover.className = 'annotation__popover';
  popover.setAttribute('role', 'tooltip');
  popover.textContent = explanation;
  popover.hidden = true;

  wrapper.append(button, popover);
  element.appendChild(wrapper);

  // null when closed; otherwise 'hover', 'focus', or 'pinned'.
  let mode = null;
  let closeTimer = null;
  const view = doc.defaultView;

  // The popover lives in the body-level layer while open, so "inside" means
  // the wrapper or the popover.
  function isInside(node) {
    return !!node && (wrapper.contains(node) || popover.contains(node));
  }

  function cancelClose() {
    if (closeTimer !== null) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  }

  function onDocumentClick(event) {
    if (!isInside(event.target)) close();
  }

  function onDocumentKeydown(event) {
    if (event.key === 'Escape' || event.key === 'Esc') close();
  }

  function reposition() {
    if (mode !== null) positionPopover(popover, button);
  }

  function open(how = 'pinned') {
    cancelClose();
    if (mode === null) {
      getLayer(doc).appendChild(popover);
      popover.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      wrapper.classList.add('annotation--open');
      doc.addEventListener('click', onDocumentClick, true);
      doc.addEventListener('keydown', onDocumentKeydown);
      if (view) {
        view.addEventListener('scroll', reposition, { capture: true, passive: true });
        view.addEventListener('resize', reposition, { passive: true });
      }
      mode = how;
      positionPopover(popover, button);
    }
    mode = how;
  }

  function close() {
    cancelClose();
    if (mode === null) return;
    mode = null;
    popover.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    wrapper.classList.remove('annotation--open');
    doc.removeEventListener('click', onDocumentClick, true);
    doc.removeEventListener('keydown', onDocumentKeydown);
    if (view) {
      view.removeEventListener('scroll', reposition, { capture: true });
      view.removeEventListener('resize', reposition);
    }
    // Return the closed popover to its annotation so it is removed with it.
    wrapper.appendChild(popover);
  }

  function onMouseEnter() {
    cancelClose();
    if (mode === null) open('hover');
  }

  function onMouseLeave(event) {
    if (mode !== 'hover' || isInside(event.relatedTarget)) return;
    cancelClose();
    closeTimer = setTimeout(() => {
      closeTimer = null;
      if (mode === 'hover') close();
    }, HOVER_CLOSE_DELAY);
  }

  function onFocus() {
    if (mode === null) open('focus');
  }

  function onFocusOut(event) {
    if (mode === 'focus' && !isInside(event.relatedTarget)) close();
  }

  function onClick() {
    if (mode === 'pinned') close();
    else open('pinned');
  }

  wrapper.addEventListener('mouseenter', onMouseEnter);
  wrapper.addEventListener('mouseleave', onMouseLeave);
  popover.addEventListener('mouseenter', onMouseEnter);
  popover.addEventListener('mouseleave', onMouseLeave);
  button.addEventListener('focus', onFocus);
  wrapper.addEventListener('focusout', onFocusOut);
  button.addEventListener('click', onClick);

  function destroy() {
    close();
    wrapper.removeEventListener('mouseenter', onMouseEnter);
    wrapper.removeEventListener('mouseleave', onMouseLeave);
    popover.removeEventListener('mouseenter', onMouseEnter);
    popover.removeEventListener('mouseleave', onMouseLeave);
    button.removeEventListener('focus', onFocus);
    wrapper.removeEventListener('focusout', onFocusOut);
    button.removeEventListener('click', onClick);
    popover.remove();
    wrapper.remove();
  }

  return {
    wrapper,
    button,
    popover,
    open: () => open('pinned'),
    close,
    isOpen: () => mode !== null,
    destroy,
  };
}

/**
 * Attach the annotation for a known term key (see TERM_EXPLANATIONS).
 * @param {Element} element
 * @param {keyof typeof TERM_EXPLANATIONS} key
 */
export function attachTermAnnotation(element, key) {
  if (!Object.prototype.hasOwnProperty.call(TERM_EXPLANATIONS, key)) {
    throw new RangeError(`attachTermAnnotation: unknown term "${key}"`);
  }
  return attachAnnotation(element, TERM_LABELS[key], TERM_EXPLANATIONS[key]);
}

/**
 * Attach an annotation to every element under `root` with a `data-term`
 * attribute. Elements already annotated are skipped, so calling this twice
 * does not add duplicate buttons or listeners.
 * @param {Document|Element} root
 * @returns {Array<ReturnType<typeof attachAnnotation>>}
 */
export function annotateTerms(root) {
  const handles = [];
  root.querySelectorAll('[data-term]').forEach((node) => {
    if (node.dataset.annotated === 'true') return;
    handles.push(attachTermAnnotation(node, node.dataset.term));
    node.dataset.annotated = 'true';
  });
  return handles;
}
