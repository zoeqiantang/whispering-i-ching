import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  appendLine,
  linesToKingWen,
  keyToPattern,
  kingWenToPattern,
  patternToKey,
  relatingLines,
} from '../src/hexagram-mapper.js';
import { castLine, classifyLine } from '../src/caster.js';

// Shared generators for this file. Later describe blocks may reuse them.

// A value a random source may return: a double in [0, 1).
const unitDouble = fc.double({ min: 0, max: 1, maxExcluded: true, noNaN: true });

// Builds a deterministic random source that replays the given values in order.
function sequenceSource(values) {
  let i = 0;
  return () => {
    if (i >= values.length) {
      throw new Error('sequenceSource ran out of values.');
    }
    const v = values[i];
    i += 1;
    return v;
  };
}

// Six casts use three coins each, so 18 random values.
const sixCastValues = fc.array(unitDouble, { minLength: 18, maxLength: 18 });

describe('appendLine: cast positions', () => {
  // Feature: whispering-i-ching, Property 4: Six-cast positions are 1 through 6 in order
  // **Validates: Requirements 3.2**
  it('assigns positions 1..6 bottom to top across six casts', () => {
    fc.assert(
      fc.property(sixCastValues, (values) => {
        const source = sequenceSource(values);
        let lines = [];
        const cast = [];
        for (let n = 0; n < 6; n += 1) {
          const line = castLine(source);
          cast.push(line);
          lines = appendLine(lines, line);
        }
        expect(lines.map((l) => l.position)).toEqual([1, 2, 3, 4, 5, 6]);
        // Each positioned line keeps the cast result it was given.
        lines.forEach((l, i) => {
          expect(l.value).toBe(cast[i].value);
          expect(l.polarity).toBe(cast[i].polarity);
          expect(l.changing).toBe(cast[i].changing);
        });
      }),
      { numRuns: 100 }
    );
  });

  it('rejects a seventh line', () => {
    let lines = [];
    for (let n = 0; n < 6; n += 1) {
      lines = appendLine(lines, castLine(() => 0.7));
    }
    expect(() => appendLine(lines, castLine(() => 0.7))).toThrow(RangeError);
  });
});

// Every yin/yang pattern, built independently of the mapper's key encoding:
// bit i of n (i = 0 is Line_Position 1) set means yang.
function allPatterns() {
  const patterns = [];
  for (let n = 0; n < 64; n += 1) {
    const pattern = [];
    for (let i = 0; i < 6; i += 1) {
      pattern.push(Math.floor(n / 2 ** i) % 2 === 1 ? 'yang' : 'yin');
    }
    patterns.push(pattern);
  }
  return patterns;
}

// A sequence of six traditional line values.
const sixLineValues = fc.array(fc.constantFrom(6, 7, 8, 9), { minLength: 6, maxLength: 6 });

describe('linesToKingWen: bijection over all 64 patterns', () => {
  // Feature: whispering-i-ching, Property 5: Pattern-to-King-Wen mapping is a bijection over all 64 patterns
  // **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 6.2, 6.3**
  it('maps the 64 patterns one-to-one onto {1, ..., 64} (exhaustive)', () => {
    const patterns = allPatterns();
    expect(new Set(patterns.map((p) => p.join(','))).size).toBe(64);

    const numbers = patterns.map((p) => linesToKingWen(p));
    numbers.forEach((n) => {
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(64);
    });
    // No duplicates, and the result set is exactly 1..64.
    expect(new Set(numbers).size).toBe(64);
    expect([...numbers].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 64 }, (_, i) => i + 1)
    );
  });

  it('agrees with keyToPattern for every key (exhaustive)', () => {
    const numbers = new Set();
    for (let key = 0; key < 64; key += 1) {
      numbers.add(linesToKingWen(keyToPattern(key)));
    }
    expect(numbers.size).toBe(64);
  });

  // Feature: whispering-i-ching, Property 5: Pattern-to-King-Wen mapping is a bijection over all 64 patterns
  // **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 6.2, 6.3**
  it('maps every sequence of six line values to exactly one number in 1..64', () => {
    fc.assert(
      fc.property(sixLineValues, (values) => {
        const lines = values.map((v) => classifyLine(v));
        const first = linesToKingWen(lines);
        expect(Number.isInteger(first)).toBe(true);
        expect(first).toBeGreaterThanOrEqual(1);
        expect(first).toBeLessThanOrEqual(64);
        // Deterministic: the same lines always give the same single number.
        expect(linesToKingWen(lines)).toBe(first);
        // Distinct polarity patterns give distinct numbers: the number matches
        // the exhaustive table entry for this exact pattern.
        const pattern = lines.map((l) => l.polarity);
        const matches = allPatterns()
          .filter((p) => linesToKingWen(p) === first)
          .map((p) => p.join(','));
        expect(matches).toEqual([pattern.join(',')]);
      }),
      { numRuns: 200 }
    );
  });
});

// A yin/yang pattern of six polarities, bottom to top.
const polarityPattern = fc.array(fc.constantFrom('yin', 'yang'), { minLength: 6, maxLength: 6 });

describe('round trip: pattern <-> King Wen number', () => {
  // Feature: whispering-i-ching, Property 6: Pattern/King-Wen round-trip is the identity
  // **Validates: Requirements 4.6, 6.4**
  it('pattern -> King Wen -> pattern returns the original pattern', () => {
    fc.assert(
      fc.property(polarityPattern, (pattern) => {
        expect(kingWenToPattern(linesToKingWen(pattern))).toEqual(pattern);
      }),
      { numRuns: 200 }
    );
  });

  // Feature: whispering-i-ching, Property 6: Pattern/King-Wen round-trip is the identity
  // **Validates: Requirements 4.6, 6.4**
  it('King Wen -> pattern -> King Wen returns the original number', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 64 }), (kingWen) => {
        expect(linesToKingWen(kingWenToPattern(kingWen))).toBe(kingWen);
      }),
      { numRuns: 200 }
    );
  });

  // Feature: whispering-i-ching, Property 6: Pattern/King-Wen round-trip is the identity
  // **Validates: Requirements 4.6, 6.4**
  it('round-trips through Line objects, ignoring the changing flag', () => {
    fc.assert(
      fc.property(sixLineValues, (values) => {
        const lines = values.map((v) => classifyLine(v));
        const pattern = lines.map((l) => l.polarity);
        expect(kingWenToPattern(linesToKingWen(lines))).toEqual(pattern);
      }),
      { numRuns: 200 }
    );
  });

  // Feature: whispering-i-ching, Property 6: Pattern/King-Wen round-trip is the identity
  // **Validates: Requirements 4.6, 6.4**
  it('key <-> pattern round-trips in both directions', () => {
    fc.assert(
      fc.property(polarityPattern, fc.integer({ min: 0, max: 63 }), (pattern, key) => {
        expect(keyToPattern(patternToKey(pattern))).toEqual(pattern);
        expect(patternToKey(keyToPattern(key))).toBe(key);
      }),
      { numRuns: 200 }
    );
  });

  it('round-trips every King Wen number exhaustively', () => {
    for (let n = 1; n <= 64; n += 1) {
      const pattern = kingWenToPattern(n);
      expect(pattern).toHaveLength(6);
      expect(linesToKingWen(pattern)).toBe(n);
    }
  });
});

// Swaps a line value for the one with the same polarity and the opposite
// changing flag: 6 <-> 8 (yin), 7 <-> 9 (yang).
const SAME_POLARITY_SWAP = { 6: 8, 8: 6, 7: 9, 9: 7 };

describe('linesToKingWen: polarity-only mapping', () => {
  // Feature: whispering-i-ching, Property 7: Mapping depends only on polarity, not on the changing flag
  // **Validates: Requirements 4.5**
  it('gives the same number when any subset of changing flags is flipped', () => {
    fc.assert(
      fc.property(
        sixLineValues,
        fc.array(fc.boolean(), { minLength: 6, maxLength: 6 }),
        (values, flips) => {
          const original = values.map((v) => classifyLine(v));
          const swapped = values.map((v, i) => classifyLine(flips[i] ? SAME_POLARITY_SWAP[v] : v));
          // The swap keeps polarity and toggles the changing flag at flipped positions.
          swapped.forEach((l, i) => {
            expect(l.polarity).toBe(original[i].polarity);
            expect(l.changing).toBe(flips[i] ? !original[i].changing : original[i].changing);
          });
          expect(linesToKingWen(swapped)).toBe(linesToKingWen(original));
        }
      ),
      { numRuns: 200 }
    );
  });

  // Feature: whispering-i-ching, Property 7: Mapping depends only on polarity, not on the changing flag
  // **Validates: Requirements 4.5**
  it('gives the same number for Line objects and their polarity strings', () => {
    fc.assert(
      fc.property(sixLineValues, (values) => {
        const lines = values.map((v) => classifyLine(v));
        expect(linesToKingWen(lines.map((l) => l.polarity))).toBe(linesToKingWen(lines));
      }),
      { numRuns: 200 }
    );
  });

  it('maps old and young lines of the same polarity to the same number', () => {
    // All old (6/9) versus all young (8/7) for the all-yang and all-yin anchors.
    const six = (v) => Array.from({ length: 6 }, () => classifyLine(v));
    expect(linesToKingWen(six(9))).toBe(1);
    expect(linesToKingWen(six(7))).toBe(1);
    expect(linesToKingWen(six(6))).toBe(2);
    expect(linesToKingWen(six(8))).toBe(2);
  });
});

describe('linesToKingWen: anchor mappings and invalid input', () => {
  // Patterns are written literally, index 0 = Line_Position 1 (bottom).
  const ANCHORS = [
    { name: 'Qian (all yang)', pattern: ['yang', 'yang', 'yang', 'yang', 'yang', 'yang'], kingWen: 1 },
    { name: 'Kun (all yin)', pattern: ['yin', 'yin', 'yin', 'yin', 'yin', 'yin'], kingWen: 2 },
    { name: 'Zhen (yang at 1 and 4)', pattern: ['yang', 'yin', 'yin', 'yang', 'yin', 'yin'], kingWen: 51 },
    { name: 'Xun (yin at 1 and 4)', pattern: ['yin', 'yang', 'yang', 'yin', 'yang', 'yang'], kingWen: 57 },
    { name: 'Tai (lower Qian, upper Kun)', pattern: ['yang', 'yang', 'yang', 'yin', 'yin', 'yin'], kingWen: 11 },
    { name: 'Pi (lower Kun, upper Qian)', pattern: ['yin', 'yin', 'yin', 'yang', 'yang', 'yang'], kingWen: 12 },
    { name: 'Ji Ji (lower Li, upper Kan)', pattern: ['yang', 'yin', 'yang', 'yin', 'yang', 'yin'], kingWen: 63 },
    { name: 'Wei Ji (lower Kan, upper Li)', pattern: ['yin', 'yang', 'yin', 'yang', 'yin', 'yang'], kingWen: 64 },
  ];

  // Requirements 4.7
  it.each(ANCHORS)('maps $name to $kingWen', ({ pattern, kingWen }) => {
    expect(linesToKingWen(pattern)).toBe(kingWen);
  });

  it.each(ANCHORS)('kingWenToPattern($kingWen) returns the $name pattern', ({ pattern, kingWen }) => {
    expect(kingWenToPattern(kingWen)).toEqual(pattern);
  });

  // Requirements 4.8
  it.each([0, 5, 7])('rejects %i lines with a descriptive error', (count) => {
    const lines = Array.from({ length: count }, () => 'yang');
    expect(() => linesToKingWen(lines)).toThrow(RangeError);
    expect(() => linesToKingWen(lines)).toThrow(/exactly 6 lines/);
    expect(() => linesToKingWen(lines)).toThrow(new RegExp(`got ${count} lines`));
  });

  it('rejects 0, 5, and 7 Line objects as well', () => {
    for (const count of [0, 5, 7]) {
      const lines = Array.from({ length: count }, () => classifyLine(7));
      expect(() => linesToKingWen(lines)).toThrow(RangeError);
    }
  });
});

// Six line values with at least one changing line (6 or 9).
const sixLineValuesWithChange = sixLineValues.filter((values) =>
  values.some((v) => v === 6 || v === 9)
);

const flip = (polarity) => (polarity === 'yang' ? 'yin' : 'yang');

// Builds positioned Line objects (positions 1..6) from six line values.
function primaryFromValues(values) {
  return values.reduce((lines, v) => appendLine(lines, classifyLine(v)), []);
}

describe('relatingLines: flips exactly the changing positions', () => {
  // Feature: whispering-i-ching, Property 8: Relating hexagram flips exactly the changing positions
  // **Validates: Requirements 5.1, 5.3, 5.4, 6.5**
  it('inverts polarity at changing positions and keeps it elsewhere', () => {
    fc.assert(
      fc.property(sixLineValuesWithChange, (values) => {
        const primary = primaryFromValues(values);
        const snapshot = JSON.parse(JSON.stringify(primary));

        const relating = relatingLines(primary);
        expect(relating).not.toBeNull();
        expect(relating).toHaveLength(6);

        relating.forEach((line, i) => {
          const expected = primary[i].changing ? flip(primary[i].polarity) : primary[i].polarity;
          expect(line.polarity).toBe(expected);
          expect(line.position).toBe(primary[i].position);
        });

        // The input is not mutated.
        expect(primary).toEqual(snapshot);
      }),
      { numRuns: 200 }
    );
  });

  // Feature: whispering-i-ching, Property 8: Relating hexagram flips exactly the changing positions
  // **Validates: Requirements 5.1, 5.3, 5.4, 6.5**
  it('fully inverts the pattern when all six lines change', () => {
    const allChanging = fc.array(fc.constantFrom(6, 9), { minLength: 6, maxLength: 6 });
    fc.assert(
      fc.property(allChanging, (values) => {
        const primary = primaryFromValues(values);
        const relating = relatingLines(primary);
        expect(relating.map((l) => l.polarity)).toEqual(primary.map((l) => flip(l.polarity)));
        expect(linesToKingWen(relating)).toBe(
          linesToKingWen(primary.map((l) => flip(l.polarity)))
        );
      }),
      { numRuns: 100 }
    );
  });

  it('maps all old yang (Qian) to Kun and all old yin (Kun) to Qian', () => {
    const six = (v) => primaryFromValues(Array.from({ length: 6 }, () => v));
    expect(linesToKingWen(relatingLines(six(9)))).toBe(2);
    expect(linesToKingWen(relatingLines(six(6)))).toBe(1);
  });
});

describe('relatingLines: no changing line in the result', () => {
  // Feature: whispering-i-ching, Property 9: Relating hexagram contains no changing line
  // **Validates: Requirements 5.5**
  it('returns lines that all have changing === false and a young value', () => {
    fc.assert(
      fc.property(sixLineValuesWithChange, (values) => {
        const relating = relatingLines(primaryFromValues(values));
        expect(relating).not.toBeNull();
        expect(relating).toHaveLength(6);
        relating.forEach((line) => {
          expect(line.changing).toBe(false);
          // Young lines only: 7 for yang, 8 for yin.
          expect(line.value).toBe(line.polarity === 'yang' ? 7 : 8);
        });
      }),
      { numRuns: 200 }
    );
  });
});

// Six young line values only (7 or 8): no line is changing.
const sixYoungValues = fc.array(fc.constantFrom(7, 8), { minLength: 6, maxLength: 6 });

describe('relatingLines: no changing line yields no relating hexagram', () => {
  // Feature: whispering-i-ching, Property 10: No changing line yields no relating hexagram
  // **Validates: Requirements 5.2**
  it('returns null when every line is young (7 or 8)', () => {
    fc.assert(
      fc.property(sixYoungValues, (values) => {
        const primary = primaryFromValues(values);
        expect(primary.every((l) => l.changing === false)).toBe(true);
        expect(relatingLines(primary)).toBeNull();
      }),
      { numRuns: 200 }
    );
  });

  // Feature: whispering-i-ching, Property 10: No changing line yields no relating hexagram
  // **Validates: Requirements 5.2**
  it('returns null only when no input line is changing', () => {
    fc.assert(
      fc.property(sixLineValues, (values) => {
        const primary = primaryFromValues(values);
        const anyChanging = primary.some((l) => l.changing);
        expect(relatingLines(primary) === null).toBe(!anyChanging);
      }),
      { numRuns: 200 }
    );
  });
});
