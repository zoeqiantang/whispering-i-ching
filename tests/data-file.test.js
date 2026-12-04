import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validateDataset } from '../src/data-loader.js';
import { kingWenToPattern, linesToKingWen } from '../src/hexagram-mapper.js';

const DATA_PATH = fileURLToPath(new URL('../data/hexagrams.json', import.meta.url));
const raw = JSON.parse(readFileSync(DATA_PATH, 'utf8'));

describe('data/hexagrams.json', () => {
  // Feature: whispering-i-ching, Property 11: Data file is consistent with the mapper
  // **Validates: Requirements 6.6, 7.3**

  it('passes validateDataset', () => {
    expect(() => validateDataset(raw)).not.toThrow();
  });

  it('has exactly 64 entries whose King Wen numbers are the set 1..64 with no duplicates', () => {
    expect(raw.hexagrams).toHaveLength(64);
    const numbers = raw.hexagrams.map((e) => e.kingWen).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 64 }, (_, i) => i + 1));
  });

  it('every entry pattern agrees with the mapper in both directions (exhaustive)', () => {
    for (const entry of raw.hexagrams) {
      expect(linesToKingWen(entry.pattern)).toBe(entry.kingWen);
      expect(kingWenToPattern(entry.kingWen)).toEqual(entry.pattern);
    }
  });

  it('Property 11: for any King Wen number, the validated entry matches the mapper', () => {
    const { byKingWen } = validateDataset(raw);
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 64 }), (kw) => {
        const entry = byKingWen[kw];
        expect(entry).toBeDefined();
        expect(entry.kingWen).toBe(kw);
        expect(linesToKingWen(entry.pattern)).toBe(kw);
        expect(kingWenToPattern(kw)).toEqual(entry.pattern);
      }),
      { numRuns: 200 }
    );
  });
});
