// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  renderResult,
  PLACEHOLDER_TEXT,
  MENG_EXPLANATION,
  REFLECTION_NOTE,
} from '../src/result-view.js';
import { buildReflection } from '../src/interpretation.js';

// process.cwd() is the project root under `npm test`; jsdom's import.meta.url
// is not a file: URL, so it cannot be used here.
const data = JSON.parse(readFileSync(resolve(process.cwd(), 'data/hexagrams.json'), 'utf8'));
const primary = data.hexagrams[0];

function render(meng) {
  const container = document.createElement('div');
  renderResult(container, { question: 'Should I go?', primary, relating: null, meng });
  return container;
}

describe('Meng quote block', () => {
  it('is omitted when meng is not provided', () => {
    expect(render(undefined).querySelector('.meng-block')).toBeNull();
  });

  it('shows the Chinese quote marked zh-Hant, the rendering, and the explanation', () => {
    const c = render({ quote: data.mengQuote, rendering: 'Legge rendering', isPlaceholder: false });
    const chinese = c.querySelector('.meng-quote__chinese');
    expect(chinese.textContent).toBe('初筮告，再三瀆，瀆則不告');
    expect(chinese.getAttribute('lang')).toBe('zh-Hant');
    expect(c.querySelector('.meng-quote__rendering').textContent).toBe('Legge rendering');
    expect(c.querySelector('.meng-explanation').textContent).toBe(MENG_EXPLANATION);
  });

  it('shows the Placeholder_Text when the rendering is a placeholder', () => {
    const c = render({ quote: data.mengQuote, rendering: 'ignored', isPlaceholder: true });
    expect(c.querySelector('.meng-quote__rendering').textContent).toBe(PLACEHOLDER_TEXT);
  });

  it('inserts text literally, without parsing HTML', () => {
    const c = render({ quote: '<b>x</b>', rendering: '<img src=x>', isPlaceholder: false });
    expect(c.querySelector('.meng-block b')).toBeNull();
    expect(c.querySelector('.meng-block img')).toBeNull();
    expect(c.querySelector('.meng-quote__rendering').textContent).toBe('<img src=x>');
  });
});

describe('Reflection block', () => {
  function renderWith(reflection, meng = null) {
    const container = document.createElement('div');
    renderResult(container, { question: 'q', primary, relating: null, meng, reflection });
    return container;
  }

  it('is omitted when no reflection is given', () => {
    expect(renderWith(null).querySelector('.reflection')).toBeNull();
  });

  it('shows the Reflection_Text and the not-a-prediction note', () => {
    const question = 'Should I move?';
    const c = renderWith(buildReflection(question, primary, null));
    expect(c.querySelector('.reflection-text').textContent).toContain(question);
    expect(c.querySelector('.reflection-note').textContent).toBe(REFLECTION_NOTE);
    expect(REFLECTION_NOTE).toMatch(/not a prediction/);
  });

  it('shows HTML in the question literally', () => {
    const question = '<img src=x onerror=alert(1)>';
    const c = renderWith(buildReflection(question, primary, null));
    expect(c.querySelector('.reflection img')).toBeNull();
    expect(c.querySelector('.reflection-text').textContent).toContain(question);
  });

  it('comes before the Meng block', () => {
    const c = renderWith('text', { quote: data.mengQuote, rendering: 'r', isPlaceholder: false });
    const reflection = c.querySelector('.reflection');
    const meng = c.querySelector('.meng-block');
    expect(reflection.compareDocumentPosition(meng) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe('Term annotations in the UI', () => {
  it('has an English explanation for each required term', async () => {
    const { TERM_EXPLANATIONS, TERM_LABELS } = await import('../src/annotations.js');
    const keys = ['line', 'oldYin', 'oldYang', 'changingLine', 'relatingHexagram'];
    expect(Object.keys(TERM_EXPLANATIONS).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(TERM_LABELS[key]).toBeTruthy();
      expect(TERM_EXPLANATIONS[key]).not.toMatch(/[\u3400-\u9fff]/);
    }
  });

  it('annotates every legend term in index.html once, even if run twice', async () => {
    const { annotateTerms } = await import('../src/annotations.js');
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    const root = document.createElement('div');
    root.innerHTML = new DOMParser()
      .parseFromString(html, 'text/html')
      .querySelector('#term-legend').outerHTML;
    annotateTerms(root);
    annotateTerms(root);
    const labels = [...root.querySelectorAll('.annotation__button')].map((b) =>
      b.getAttribute('aria-label')
    );
    expect(labels).toEqual([
      'Explain: line (yao)',
      'Explain: old yin',
      'Explain: old yang',
      'Explain: changing line',
      'Explain: relating hexagram',
    ]);
    // Each button shows a decorative seal "i"; the name comes from aria-label.
    root.querySelectorAll('.annotation__button').forEach((b) => {
      const seal = b.querySelector('.annotation__seal');
      expect(seal.textContent).toBe('i');
      expect(seal.getAttribute('aria-hidden')).toBe('true');
    });
  });

  it('annotates the Relating hexagram label, or the no-changing note', () => {
    const container = document.createElement('div');
    renderResult(container, { question: 'q', primary, relating: data.hexagrams[1] });
    const relatingButton = container.querySelector('.result-relating .hexagram-role .annotation__button');
    expect(relatingButton.getAttribute('aria-label')).toBe('Explain: relating hexagram');

    renderResult(container, { question: 'q', primary, relating: null });
    const noteButton = container.querySelector('.no-changing-note .annotation__button');
    expect(noteButton.getAttribute('aria-label')).toBe('Explain: changing line');
  });

  it('closes an open annotation when the result is re-rendered or cleared', async () => {
    const { clearResult } = await import('../src/result-view.js');
    const container = document.createElement('div');
    document.body.append(container);
    renderResult(container, { question: 'q', primary, relating: null });
    const button = container.querySelector('.annotation__button');
    button.click();
    const popover = container.querySelector('.annotation__popover');
    expect(popover.hidden).toBe(false);

    clearResult(container);
    expect(popover.hidden).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(container.hidden).toBe(true);
    expect(container.childElementCount).toBe(0);
    container.remove();
  });
});

describe('drawHexagram placeholders', () => {
  const lines = [
    { polarity: 'yang', changing: false },
    { polarity: 'yin', changing: true },
  ];

  it('adds 6 − n aria-hidden empty slots above the cast lines when enabled', async () => {
    const { drawHexagram } = await import('../src/result-view.js');
    const container = document.createElement('div');
    const figure = drawHexagram(container, lines, { placeholders: true });
    const rows = [...figure.children];
    expect(rows).toHaveLength(6);
    expect(rows.slice(0, 2).every((r) => !r.classList.contains('hexagram-line--empty'))).toBe(true);
    const empty = rows.slice(2);
    expect(empty.every((r) => r.classList.contains('hexagram-line--empty'))).toBe(true);
    expect(empty.every((r) => r.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(empty.map((r) => r.dataset.position)).toEqual(['3', '4', '5', '6']);
    expect(figure.getAttribute('aria-label')).toBe(
      'Hexagram, bottom to top: line 1 solid yang, line 2 broken yin changing'
    );
  });

  it('draws no placeholders by default, and honours data-placeholders on the container', async () => {
    const { drawHexagram } = await import('../src/result-view.js');
    const plain = document.createElement('div');
    expect(drawHexagram(plain, lines).querySelectorAll('.hexagram-line--empty')).toHaveLength(0);

    const casting = document.createElement('div');
    casting.dataset.placeholders = 'true';
    expect(drawHexagram(casting, []).querySelectorAll('.hexagram-line--empty')).toHaveLength(6);
    expect(
      drawHexagram(casting, [], { placeholders: false }).querySelectorAll('.hexagram-line--empty')
    ).toHaveLength(0);
  });

  it('keeps result hexagrams free of placeholders', () => {
    const container = document.createElement('div');
    renderResult(container, { question: 'q', primary, relating: null });
    expect(container.querySelectorAll('.hexagram-line--empty')).toHaveLength(0);
    expect(container.querySelectorAll('.result-primary .hexagram-line')).toHaveLength(6);
  });
});
