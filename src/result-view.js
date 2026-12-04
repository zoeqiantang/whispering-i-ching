// Result_View rendering (DOM). All dynamic text is set with textContent.

import { attachTermAnnotation } from './annotations.js';

// Annotation handles created by renderResult, per container. They are
// destroyed before the next render and by clearResult, so an annotation that
// was open never leaves document listeners behind.
const resultAnnotations = new WeakMap();

function destroyAnnotations(container) {
  const handles = resultAnnotations.get(container);
  if (handles) handles.forEach((handle) => handle.destroy());
  resultAnnotations.delete(container);
}

// Empties and hides the Result_View, removing its annotations cleanly.
export function clearResult(container) {
  destroyAnnotations(container);
  container.replaceChildren();
  container.hidden = true;
}

export const PLACEHOLDER_TEXT =
  "This text from James Legge's 1882 translation is not available yet.";

export const NO_CHANGING_NOTE =
  'No lines are changing, so there is no relating hexagram for this cast.';

const SVG_NS = 'http://www.w3.org/2000/svg';

function polarityOf(line) {
  return typeof line === 'string' ? line : line && line.polarity;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    node.setAttribute(name, String(value));
  }
  return node;
}

// Original inline SVG seal: a cinnabar square with a carved border and the
// Traditional Chinese character 變 ("change"). The character is decorative;
// the wrapper carries the accessible English label.
export function createSealStamp() {
  const seal = el('span', 'seal-stamp');
  seal.setAttribute('role', 'img');
  seal.setAttribute('aria-label', 'changing line');
  seal.title = 'Changing line';

  const svg = svgEl('svg', {
    viewBox: '0 0 24 24',
    width: '24',
    height: '24',
    focusable: 'false',
    'aria-hidden': 'true',
  });
  svg.append(
    svgEl('rect', { x: 1, y: 1, width: 22, height: 22, rx: 2, class: 'seal-stamp__body' }),
    svgEl('rect', {
      x: 3.5, y: 3.5, width: 17, height: 17, rx: 1, fill: 'none', class: 'seal-stamp__border',
    })
  );
  const glyph = svgEl('text', {
    x: 12, y: 17, 'text-anchor': 'middle', class: 'seal-stamp__glyph',
  });
  glyph.textContent = '變';
  svg.append(glyph);
  seal.append(svg);
  return seal;
}

// Draws up to six lines. lines[0] is Line_Position 1 (bottom). The container
// uses column-reverse so a partial cast grows from the bottom up.
// Accepts Line objects ({ polarity, changing, ... }) or 'yin'/'yang' strings.
// Each changing line gets a Seal_Stamp.
// options.placeholders: when true, adds 6 − n faint empty slots
// (`hexagram-line--empty`, aria-hidden) above the cast lines, so only the
// lines already cast are drawn. When the option is omitted, the container's
// `data-placeholders="true"` attribute turns it on (used by the casting area).
export function drawHexagram(container, lines = [], options = {}) {
  const placeholders =
    options.placeholders ??
    Boolean(container.dataset && container.dataset.placeholders === 'true');
  container.replaceChildren();
  const figure = el('div', 'hexagram');
  figure.setAttribute('role', 'img');

  const labels = [];
  lines.slice(0, 6).forEach((line, index) => {
    const polarity = polarityOf(line);
    if (polarity !== 'yin' && polarity !== 'yang') {
      throw new RangeError(`Line ${index + 1} has invalid polarity: ${polarity}`);
    }
    const changing = typeof line === 'object' && Boolean(line.changing);
    const row = el('div', `hexagram-line hexagram-line--${polarity}`);
    row.dataset.position = String(index + 1);
    if (polarity === 'yang') {
      row.append(el('span', 'segment'));
    } else {
      row.append(el('span', 'segment'), el('span', 'segment'));
    }
    if (changing) {
      row.classList.add('hexagram-line--changing');
      row.append(createSealStamp());
    }
    figure.append(row);
    labels.push(
      `line ${index + 1} ${polarity === 'yang' ? 'solid yang' : 'broken yin'}` +
        (changing ? ' changing' : '')
    );
  });

  if (placeholders) {
    for (let position = labels.length + 1; position <= 6; position += 1) {
      const slot = el('div', 'hexagram-line hexagram-line--empty');
      slot.dataset.position = String(position);
      slot.setAttribute('aria-hidden', 'true');
      figure.append(slot);
    }
  }

  figure.setAttribute(
    'aria-label',
    labels.length
      ? `Hexagram, bottom to top: ${labels.join(', ')}`
      : 'Hexagram, no lines cast yet'
  );
  container.append(figure);
  return figure;
}

// One hexagram card: label, number, names, drawing, Judgment.
// `term` (optional) is a TERM_EXPLANATIONS key annotated next to the label;
// the handle is pushed onto `annotations`.
function renderHexagramBlock(entry, { className, label, term, annotations }) {
  const block = el('section', `result-hexagram ${className}`);
  const role = el('p', 'hexagram-role', label);
  if (term) annotations.push(attachTermAnnotation(role, term));
  block.append(role);

  const heading = el('h2', 'hexagram-title');
  const chineseName = el('span', 'chinese-name zh', entry.chineseName);
  chineseName.lang = 'zh-Hant';
  heading.append(
    el('span', 'king-wen', `Hexagram ${entry.kingWen}`),
    document.createTextNode(' '),
    chineseName,
    document.createTextNode(' '),
    el('span', 'pinyin', entry.pinyin)
  );
  const english = el('p', 'english-name', entry.englishName);

  const drawing = el('div', 'result-drawing');
  drawHexagram(drawing, entry.lines || entry.pattern || []);

  const judgmentText =
    entry.judgmentIsPlaceholder || !entry.judgment ? PLACEHOLDER_TEXT : entry.judgment;
  const judgment = el('div', 'judgment');
  judgment.append(el('h3', null, 'Judgment'), el('p', 'judgment-text', judgmentText));

  block.append(heading, english, drawing, judgment);
  return block;
}

export const MENG_EXPLANATION =
  'This line comes from the Judgment of Hexagram 4 (Meng). It means that the ' +
  'first sincere asking is answered, but asking the same question again and ' +
  'again dulls the answer. Sit with this reading before you ask anything new.';

// Meng quote block for the one-question-one-cast rule.
// meng: { quote, rendering, isPlaceholder }. The rendering falls back to the
// Placeholder_Text when it is flagged as a placeholder or missing.
export function renderMengBlock(meng) {
  const block = el('aside', 'meng-block');
  block.setAttribute('aria-label', 'One question, one cast');
  block.append(el('h3', null, 'One question, one cast'));

  const quote = el('blockquote', 'meng-quote');
  const chinese = el('p', 'meng-quote__chinese', meng.quote ?? '');
  chinese.lang = 'zh-Hant';
  const renderingText =
    meng.isPlaceholder || !meng.rendering ? PLACEHOLDER_TEXT : meng.rendering;
  const rendering = el('p', 'meng-quote__rendering', renderingText);
  quote.append(chinese, rendering);

  block.append(quote, el('p', 'meng-explanation', MENG_EXPLANATION));
  return block;
}

export const REFLECTION_NOTE =
  'This reading is a prompt for reflection, not a prediction of what will happen.';

// Reflection block: the Reflection_Text plus the not-a-prediction note.
// The text is inserted with textContent, so HTML in the question stays literal.
export function renderReflectionBlock(reflection) {
  const block = el('section', 'reflection');
  block.setAttribute('aria-label', 'Reflection');
  block.append(
    el('h3', null, 'Reflection'),
    el('p', 'reflection-text', reflection ?? ''),
    el('p', 'reflection-note', REFLECTION_NOTE)
  );
  return block;
}

// Renders the result for a completed cast.
// primary: a hexagram data entry (see data/hexagrams.json), optionally with
// `lines` (the cast Line objects); falls back to the entry's `pattern`.
// relating: a hexagram data entry plus `lines`, or null/undefined when no
// line is changing.
// meng: optional { quote, rendering, isPlaceholder }; when omitted, no Meng
// block is rendered.
// reflection: optional Reflection_Text string; when omitted (null/undefined),
// no reflection block is rendered. It appears before the Meng block.
export function renderResult(
  container,
  { question, primary, relating = null, meng = null, reflection = null }
) {
  destroyAnnotations(container);
  container.replaceChildren();
  const annotations = [];

  const questionBlock = el('div', 'result-question');
  questionBlock.append(
    el('h2', null, 'Your question'),
    el('p', 'question-text', question ?? '')
  );

  const hexagrams = el('div', 'result-hexagrams');
  hexagrams.append(
    renderHexagramBlock(primary, { className: 'result-primary', label: 'Primary hexagram' })
  );
  if (relating) {
    hexagrams.classList.add('result-hexagrams--pair');
    hexagrams.append(
      renderHexagramBlock(relating, {
        className: 'result-relating',
        label: 'Relating hexagram',
        term: 'relatingHexagram',
        annotations,
      })
    );
  }

  container.append(questionBlock, hexagrams);
  if (!relating) {
    const note = el('p', 'no-changing-note', NO_CHANGING_NOTE);
    annotations.push(attachTermAnnotation(note, 'changingLine'));
    container.append(note);
  }
  resultAnnotations.set(container, annotations);
  if (reflection !== null && reflection !== undefined) {
    container.append(renderReflectionBlock(reflection));
  }
  if (meng) {
    container.append(renderMengBlock(meng));
  }
  container.hidden = false;
  return container;
}
