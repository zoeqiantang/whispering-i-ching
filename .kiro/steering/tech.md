---
inclusion: always
---

# Tech: The Whispering I Ching

## Platform

- Purely static site: HTML, CSS, vanilla JavaScript, JSON, and asset files. No backend, no build step, no API keys, no runtime dependencies (no npm packages loaded in the browser).
- Native ES modules (`<script type="module">`, `import ... from './x.js'`). Always use relative paths (`./src/...`, `./data/hexagrams.json`, `./assets/...`), never root-absolute `/...` paths, so the App works from a GitHub Pages project subpath.
- Local preview: `npx serve .` (also `npm run preview`). Opening `index.html` via `file://` fails because browsers block `fetch` of the local JSON file.

## Code organization

- Pure logic modules have no DOM access and are fully testable in Node:
  `src/caster.js`, `src/hexagram-mapper.js`, `src/question-rules.js`, `src/interpretation.js`, and the validation in `src/data-loader.js` (`validateDataset`).
- DOM, rendering, and animation code lives separately: `src/main.js`, `src/result-view.js`, `src/annotations.js`, `src/animations.js`.
- Randomness is injected (`randomSource` parameter, default `Math.random`) so tests can be deterministic.
- Insert all dynamic text (especially the user's question) with `textContent` or text nodes. Never use `innerHTML` with dynamic data.
- The King Wen lookup table is derived in code from the 8×8 trigram matrix (lower × upper trigram). Never type out a 64-entry table by hand.
- Line patterns are arrays of six `'yin'`/`'yang'` values, index 0 = Line_Position 1 (bottom).

## Testing

- Vitest and fast-check are dev dependencies only (jsdom too, for DOM tests). `npm test` runs `vitest run` once with no watcher.
- Tests live in `tests/*.test.js`. Node environment by default; DOM tests opt in with `// @vitest-environment jsdom`.
- Property-based tests are mandatory for:
  - line-to-hexagram mapping: bijection over all 64 patterns, every King Wen number 1–64 reachable, no duplicates (plus an exhaustive 64-pattern enumeration test), pattern ↔ King Wen round trip, mapping depends only on polarity (old/young of the same polarity map the same), relating hexagram flips exactly the changing lines and contains no changing line;
  - data-file consistency: `data/hexagrams.json` has 64 entries, King Wen numbers 1–64, and patterns that agree with the mapper.
- Use at least 100 runs per property (`{ numRuns: 100 }` or more).
- Keep anchor example tests: all yang → 1 (Qian), all yin → 2 (Kun), yang at positions 1 and 4 → 51 (Zhen), yin at positions 1 and 4 → 57 (Xun).
- Tag property tests with `// Feature: whispering-i-ching, Property N: ...` and `// **Validates: Requirements X.Y**`.

## Animation and accessibility

- Each cast animation sequence finishes within 2000 ms (`TOTAL_CAST_MS` in `src/animations.js`).
- The Cast button stays disabled while an animation plays.
- Compute the cast result first, then animate it. Animations never change results.
- Under `prefers-reduced-motion: reduce`, turn off every decorative animation (flicker, coin fall, line fade-in) in both CSS and JS, and show results immediately.
- Layout works from a 375 px viewport width upward with no horizontal scrolling.

## Shell commands for agents

- Do not use pipes (`|`) or redirection (`>`, `>>`, `<`) in shell commands.
- Create and edit files with the file tools, not with shell commands (`echo`, `Set-Content`, `sed`, and the like).
- The environment is Windows with PowerShell.

## Images

- `scripts/prepare-images.mjs` converts the original PNGs in `assets/` to WebP using `sharp`.
- `sharp` is not a project dependency. Install it outside the project (see the script header, `SHARP_DIR`) and do not add it to `package.json`.
- The App uses only the `.webp` files; the original `.png` files are git-ignored.
