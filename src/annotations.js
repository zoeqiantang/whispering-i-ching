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
// Document listeners are added only while a popover is open and removed when
// it closes, so closed annotations hold no global listeners.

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

// Shift the popover horizontally so it stays inside the viewport.
function keepInViewport(popover) {
  popover.style.transform = '';
  const view = popover.ownerDocument.defaultView;
  const viewportWidth =
    (view && view.innerWidth) || popover.ownerDocument.documentElement.clientWidth || 0;
  if (!viewportWidth) return;
  const rect = popover.getBoundingClientRect();
  if (!rect.width) return;
  let shift = 0;
  if (rect.right > viewportWidth - VIEWPORT_MARGIN) {
    shift = viewportWidth - VIEWPORT_MARGIN - rect.right;
  }
  if (rect.left + shift < VIEWPORT_MARGIN) {
    shift = VIEWPORT_MARGIN - rect.left;
  }
  if (shift) popover.style.transform = `translateX(${Math.round(shift)}px)`;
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

  function onDocumentClick(event) {
    if (!wrapper.contains(event.target)) close();
  }

  function onDocumentKeydown(event) {
    if (event.key === 'Escape' || event.key === 'Esc') close();
  }

  function open(how = 'pinned') {
    if (mode === null) {
      popover.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      wrapper.classList.add('annotation--open');
      doc.addEventListener('click', onDocumentClick, true);
      doc.addEventListener('keydown', onDocumentKeydown);
      keepInViewport(popover);
    }
    mode = how;
  }

  function close() {
    if (mode === null) return;
    mode = null;
    popover.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    wrapper.classList.remove('annotation--open');
    doc.removeEventListener('click', onDocumentClick, true);
    doc.removeEventListener('keydown', onDocumentKeydown);
  }

  function onMouseEnter() {
    if (mode === null) open('hover');
  }

  function onMouseLeave() {
    if (mode === 'hover') close();
  }

  function onFocus() {
    if (mode === null) open('focus');
  }

  function onFocusOut(event) {
    if (mode === 'focus' && !wrapper.contains(event.relatedTarget)) close();
  }

  function onClick() {
    if (mode === 'pinned') close();
    else open('pinned');
  }

  wrapper.addEventListener('mouseenter', onMouseEnter);
  wrapper.addEventListener('mouseleave', onMouseLeave);
  button.addEventListener('focus', onFocus);
  wrapper.addEventListener('focusout', onFocusOut);
  button.addEventListener('click', onClick);

  function destroy() {
    close();
    wrapper.removeEventListener('mouseenter', onMouseEnter);
    wrapper.removeEventListener('mouseleave', onMouseLeave);
    button.removeEventListener('focus', onFocus);
    wrapper.removeEventListener('focusout', onFocusOut);
    button.removeEventListener('click', onClick);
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
