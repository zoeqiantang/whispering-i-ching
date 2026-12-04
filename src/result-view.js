// Result_View rendering (DOM). All dynamic text is set with textContent.

export const PLACEHOLDER_TEXT =
  "This text from James Legge's 1882 translation is not available yet.";

function polarityOf(line) {
  return typeof line === 'string' ? line : line && line.polarity;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

// Draws up to six lines. lines[0] is Line_Position 1 (bottom). The container
// uses column-reverse so a partial cast grows from the bottom up.
// Accepts Line objects ({ polarity, changing, ... }) or 'yin'/'yang' strings.
export function drawHexagram(container, lines = []) {
  container.replaceChildren();
  const figure = el('div', 'hexagram');
  figure.setAttribute('role', 'img');

  const labels = [];
  lines.slice(0, 6).forEach((line, index) => {
    const polarity = polarityOf(line);
    if (polarity !== 'yin' && polarity !== 'yang') {
      throw new RangeError(`Line ${index + 1} has invalid polarity: ${polarity}`);
    }
    const row = el('div', `hexagram-line hexagram-line--${polarity}`);
    row.dataset.position = String(index + 1);
    if (typeof line === 'object' && line.changing) {
      row.classList.add('hexagram-line--changing');
    }
    if (polarity === 'yang') {
      row.append(el('span', 'segment'));
    } else {
      row.append(el('span', 'segment'), el('span', 'segment'));
    }
    figure.append(row);
    labels.push(`line ${index + 1} ${polarity === 'yang' ? 'solid yang' : 'broken yin'}`);
  });

  figure.setAttribute(
    'aria-label',
    labels.length
      ? `Hexagram, bottom to top: ${labels.join(', ')}`
      : 'Hexagram, no lines cast yet'
  );
  container.append(figure);
  return figure;
}

// Renders the result for a completed cast.
// primary: a hexagram data entry (see data/hexagrams.json), optionally with
// `lines` (the cast Line objects); falls back to the entry's `pattern`.
export function renderResult(container, { question, primary }) {
  container.replaceChildren();

  const questionBlock = el('div', 'result-question');
  questionBlock.append(
    el('h2', null, 'Your question'),
    el('p', 'question-text', question ?? '')
  );

  const hexBlock = el('div', 'result-primary');
  const heading = el('h2', 'hexagram-title');
  heading.append(
    el('span', 'king-wen', `Hexagram ${primary.kingWen}`),
    document.createTextNode(' '),
    el('span', 'chinese-name', primary.chineseName),
    document.createTextNode(' '),
    el('span', 'pinyin', primary.pinyin)
  );
  const english = el('p', 'english-name', primary.englishName);

  const drawing = el('div', 'result-drawing');
  drawHexagram(drawing, primary.lines || primary.pattern || []);

  const judgmentText =
    primary.judgmentIsPlaceholder || !primary.judgment
      ? PLACEHOLDER_TEXT
      : primary.judgment;
  const judgment = el('div', 'judgment');
  judgment.append(el('h3', null, 'Judgment'), el('p', 'judgment-text', judgmentText));

  hexBlock.append(heading, english, drawing, judgment);
  container.append(questionBlock, hexBlock);
  container.hidden = false;
  return container;
}
