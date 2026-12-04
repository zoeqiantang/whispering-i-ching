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
