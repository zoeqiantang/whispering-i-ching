# Implementation Plan: Whispering I Ching

## Overview

The implementation uses vanilla JavaScript ES modules, HTML, and CSS, as specified in the design. Tests use Vitest and fast-check, with jsdom for DOM-level tests. All are development dependencies only.

Work proceeds in priority order:

1. **Minimal Runnable Version (tasks 1–6)**: project setup, pure casting logic, King Wen mapping, data file with names, line patterns and placeholder Judgments, and a plain UI. This milestone does not depend on any Judgment text. It must run locally through the Local_Preview_Command (`npx serve .`) with all tests passing before later work begins (Requirement 16.11).
2. **Core flow (tasks 7–12)**: changing lines, relating hexagram, seal markers, one-question rule, Meng quote, annotations, reflection module, responsive layout.
3. **Judgment text sourcing (tasks 13–14)**: a dedicated data-preparation task with strict sourcing rules.
4. **Visuals (tasks 15–16)**: zhiguai styling, animations, reduced-motion support.
5. **P4 features (tasks 17–18)**: localStorage history (task 17, skipped by user decision), then Web Speech read-aloud.
6. **README and project checks (tasks 19–20)**.
7. **Kiro steering and hooks (task 21)**: listed last, but runs after checkpoint 16 and before task 18.

All file references use relative paths so the App runs from a GitHub Pages project subpath (Requirement 16.2). All dynamic user text is rendered with `textContent`.

## Tasks

- [x] 1. Set up project structure and tooling
  - Create `package.json` with `"type": "module"`, `devDependencies` for `vitest`, `fast-check`, `jsdom`, and `serve`, and no runtime `dependencies`
  - Add scripts: `"test": "vitest run"` (single run, no watcher) and `"preview": "npx serve ."`
  - Create `vitest.config.js` (default Node environment; DOM tests opt in with `// @vitest-environment jsdom`)
  - Create `.gitignore` that lists `node_modules` and does NOT list `.kiro`
  - Create the directories `src/`, `styles/`, `data/`, `assets/`, `tests/`
  - _Requirements: 6.7, 16.1, 16.3, 16.4, 16.7_

- [x] 2. Implement pure coin-toss and line classification logic
  - [x] 2.1 Implement `src/caster.js`
    - Export `tossCoins(randomSource = Math.random)`, which returns `{ coins, value }`; each coin is `randomSource() < 0.5 ? 2 : 3`, drawn independently
    - Export `classifyLine(value)`: 6 → yin/changing, 7 → yang/not changing, 8 → yin/not changing, 9 → yang/changing; throw `RangeError` with a descriptive English message for any other value, including non-integers
    - Export `castLine(randomSource)`, which tosses and then classifies
    - Use no DOM or browser globals
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 2.5_

  - [ ]* 2.2 Write property test for coin tosses in `tests/caster.test.js`
    - **Property 1: Coin tosses yield valid coins, sum, and line value**
    - Generate arbitrary random sources with fast-check (for example, streams of doubles in [0, 1)), at least 100 runs
    - **Validates: Requirements 1.1, 1.2, 1.3**

  - [ ]* 2.3 Write property test for line classification in `tests/caster.test.js`
    - **Property 2: Line classification matches the traditional numbers**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4**

  - [ ]* 2.4 Write property test for invalid line values in `tests/caster.test.js`
    - **Property 3: Invalid line values are rejected**
    - Generate integers and doubles outside {6, 7, 8, 9}
    - **Validates: Requirements 2.5**

  - [ ]* 2.5 Write unit tests for the injectable source and coin fairness in `tests/caster.test.js`
    - A deterministic source gives the expected coins and values (for example, three draws below 0.5 give a value of 6)
    - Over many draws from `Math.random`, heads and tails each fall within a loose tolerance of 50%
    - _Requirements: 1.4, 1.5_

- [x] 3. Implement pure line-pattern to King Wen mapping
  - [x] 3.1 Implement `src/hexagram-mapper.js`
    - Export `patternToKey(pattern)` and `keyToPattern(key)`, using a 6-bit key with Line_Position 1 (index 0) as the least significant bit
    - Define one authoritative frozen table from key to King Wen number, and derive the frozen inverse table from it so the two cannot drift
    - Generate the King Wen lookup table from the standard 8x8 "upper trigram x lower trigram" matrix: define the 8 trigrams by their three lines from bottom to top, define a single 8x8 matrix of King Wen numbers indexed by `[upper][lower]`, and derive the key-to-King-Wen table from that matrix in code. Do not write the 64 entries one by one from memory
    - Export `linesToKingWen(lines)`, which accepts six polarities or six Line objects, keys on polarity only, and throws `RangeError` for any input that does not have exactly six lines
    - Export `kingWenToPattern(kingWen)`
    - Export `appendLine(lines, line)`, which returns a new array with the line added and assigned the next `position` (1 to 6), and throws if six lines already exist
    - Use no DOM or browser globals
    - _Requirements: 3.1, 3.2, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_

  - [x] 3.2 Write property test for cast positions in `tests/hexagram-mapper.test.js`
    - **Property 4: Six-cast positions are 1 through 6 in order**
    - **Validates: Requirements 3.2**

  - [x] 3.3 Write exhaustive bijection test in `tests/hexagram-mapper.test.js`
    - **Property 5: Pattern-to-King-Wen mapping is a bijection over all 64 patterns**
    - Enumerate all 64 patterns and check that each maps to exactly one number in 1..64, that there are no duplicates, and that the result set equals {1, …, 64}
    - Also add a fast-check property: every generated sequence of six Line_Values maps to exactly one King_Wen_Number in 1..64
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 6.2, 6.3**

  - [x] 3.4 Write property test for the round trip in `tests/hexagram-mapper.test.js`
    - **Property 6: Pattern/King-Wen round-trip is the identity**
    - **Validates: Requirements 4.6, 6.4**

  - [x] 3.5 Write property test for polarity-only mapping in `tests/hexagram-mapper.test.js`
    - **Property 7: Mapping depends only on polarity, not on the changing flag**
    - **Validates: Requirements 4.5**

  - [x] 3.6 Write unit tests for anchor mappings and invalid input in `tests/hexagram-mapper.test.js`
    - All yang → 1 (Qian), all yin → 2 (Kun), yang at positions 1 and 4 only → 51 (Zhen), yin at positions 1 and 4 only → 57 (Xun)
    - Additional anchors, with lines listed from bottom (position 1) to top (position 6):
      - yang yang yang yin yin yin → 11 (Tai; lower Qian, upper Kun)
      - yin yin yin yang yang yang → 12 (Pi; lower Kun, upper Qian)
      - yang yin yang yin yang yin → 63 (Ji Ji; lower Li, upper Kan)
      - yin yang yin yang yin yang → 64 (Wei Ji; lower Kan, upper Li)
    - Inputs of 0, 5, and 7 lines are rejected with a descriptive error
    - _Requirements: 4.7, 4.8_

- [x] 4. Create the hexagram data file and data loader
  - [x] 4.1 Create `data/hexagrams.json` with names, line patterns, and placeholder Judgments
    - Add a wrapper with a `source` block (author James Legge; title The I Ching, Sacred Books of the East Volume 16; year 1882; URL https://sacred-texts.com/ich/index.htm; `publicDomain: true`; `sourceUsed` set to `"none yet"`)
    - Add `mengQuote` "初筮告，再三瀆，瀆則不告", `mengQuoteRendering` set to the Placeholder_Text, and `mengQuoteIsPlaceholder: true`
    - Add 64 entries, each with `kingWen`, `pattern` (index 0 = bottom line), `chineseName`, `pinyin` with tone marks, `leggeRomanization`, `englishName`, `judgment` set to the Placeholder_Text, `judgmentIsPlaceholder: true`, and `reflectionTemplate` set to a temporary `"{{question}}"`
    - Do not write any Judgment text or Meng quote rendering in this task
    - _Requirements: 7.1, 7.2, 7.5_

  - [x] 4.2 Implement `src/data-loader.js`
    - Export pure `validateDataset(raw)`: check for exactly 64 entries, King Wen numbers that form the set 1..64 with no duplicates, required fields present, and each `pattern` mapping through `linesToKingWen` to its own `kingWen`; throw a descriptive English `Error` on failure
    - Export `loadHexagrams(url = './data/hexagrams.json')`, which fetches through a relative URL, parses, validates, and returns the dataset keyed by King Wen number
    - _Requirements: 7.3, 7.4, 6.6_

  - [x] 4.3 Write data-file consistency test in `tests/data-file.test.js`
    - **Property 11: Data file is consistent with the mapper**
    - Read `data/hexagrams.json` from disk and run `validateDataset` on it
    - **Validates: Requirements 6.6, 7.3**

  - [ ]* 4.4 Write unit tests for fields, citation, and validation failures in `tests/data-file.test.js`
    - Every entry has all required fields, and the `source` block names Legge, SBE vol. 16, 1882, the baharna.com URL (`url`), and the sacred-texts.com URL (`referenceUrl`)
    - `validateDataset` rejects datasets with 63 entries, a duplicate King Wen number, a missing field, or a mismatched pattern
    - _Requirements: 7.1, 7.2, 7.3_

- [x] 5. Build the plain Minimal Runnable Version UI
  - [x] 5.1 Create `index.html` and a plain `styles/main.css`
    - Add the Question_Input (`maxlength="500"`), the Cast_Button labeled "Cast", a progress display ("n of 6 lines cast"), a hexagram drawing area, a result area, and an error area
    - Load `./src/main.js` with `<script type="module">` and use only relative paths
    - Use English text only
    - _Requirements: 3.4, 10.3, 11.3, 16.1, 16.2, 16.5_

  - [x] 5.2 Implement pure question rules in `src/question-rules.js`
    - Export `canCast(question)`, which returns true only if the question has at least one non-whitespace character
    - Export `clampQuestion(input)`, which caps the question at 500 characters
    - _Requirements: 10.1, 10.2, 10.3_

  - [ ]* 5.3 Write property test for cast enablement in `tests/question-rules.test.js`
    - **Property 14: Cast enablement follows question content**
    - **Validates: Requirements 10.1, 10.2**

  - [ ]* 5.4 Write property test for the 500-character cap in `tests/question-rules.test.js`
    - **Property 15: Question input is capped at 500 characters**
    - Include boundary examples of 499, 500, and 501 characters
    - **Validates: Requirements 10.3**

  - [x] 5.5 Implement minimal `src/result-view.js`
    - Export `drawHexagram(container, lines)`, which draws six lines from position 1 at the bottom to position 6 at the top, with yang solid and yin broken
    - Export `renderResult(container, { question, primary })`, which shows the question, the King Wen number, Chinese name, pinyin, English name, and the Judgment (the Placeholder_Text when `judgmentIsPlaceholder` is true)
    - Set all dynamic text with `textContent`
    - _Requirements: 7.5, 11.1, 11.2_

  - [x] 5.6 Implement `src/main.js` with the app state machine
    - Export `initApp({ root, randomSource, loadData })` so tests can inject the random source and the data; auto-start with defaults when loaded in the browser
    - Implement the states `loading`, `error`, `awaiting`, `ready`, `casting`, and `result` from the design
    - On load failure, show an English error and keep Cast disabled
    - Enable Cast through `canCast`; each click performs exactly one `castLine` and `appendLine`, then redraws and updates the progress display
    - Make the Question_Input read-only once the first line is cast
    - After the sixth line, disable Cast, compute `linesToKingWen`, and call `renderResult`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 7.4, 10.1, 10.2, 11.1_

- [x] 6. Checkpoint: Minimal Runnable Version
  - Ensure all tests pass with `npm test` (single run). This MUST include the required mapping tests 3.2, 3.3, 3.4, 3.5, and 3.6 (Properties 4–7 and the anchor/invalid-input unit tests) and the data-file consistency test 4.3 (Property 11); the checkpoint fails if any of them is missing or failing
  - Confirm that `npx serve .` serves the App so that a question and six casts show the correct King Wen number and hexagram name. Ask the user if questions arise. Do not start tasks 7 and later until this checkpoint passes.
  - _Requirements: 16.7, 16.11_

- [x] 7. Implement changing lines, relating hexagram, and seal markers
  - [x] 7.1 Add `relatingLines(primaryLines)` to `src/hexagram-mapper.js`
    - Invert polarity at exactly the changing positions, keep all other lines, and return lines with `changing: false`; return `null` when no line is changing
    - _Requirements: 5.1, 5.3, 5.4, 5.5_

  - [x] 7.2 Write property test for relating-hexagram flips in `tests/hexagram-mapper.test.js`
    - **Property 8: Relating hexagram flips exactly the changing positions**
    - Include the all-six-changing case (full inversion)
    - **Validates: Requirements 5.1, 5.3, 5.4, 6.5**

  - [x] 7.3 Write property test for non-changing relating lines in `tests/hexagram-mapper.test.js`
    - **Property 9: Relating hexagram contains no changing line**
    - **Validates: Requirements 5.5**

  - [x] 7.4 Write property test for the no-change case in `tests/hexagram-mapper.test.js`
    - **Property 10: No changing line yields no relating hexagram**
    - **Validates: Requirements 5.2**

  - [x] 7.5 Extend `src/result-view.js` and `styles/main.css` for changing lines
    - Mark each changing line of the Primary_Hexagram with a cinnabar Seal_Stamp (original inline SVG or CSS)
    - When a Relating_Hexagram exists, draw it and show its King Wen number, Chinese name, pinyin, English name, and Judgment (or the Placeholder_Text)
    - When there is no relating hexagram, show only the Primary_Hexagram and an English note that no lines are changing
    - _Requirements: 5.2, 5.6, 5.7, 7.5_

  - [x] 7.6 Wire the relating hexagram into `src/main.js`
    - After the sixth cast, compute `relatingLines`, look up its entry, and pass it to `renderResult`
    - _Requirements: 5.1, 5.7_

  - [ ]* 7.7 Write jsdom unit tests for result rendering in `tests/result-view.test.js`
    - Seal_Stamps appear only on changing lines, the relating block shows all required fields, and the no-change note appears when `relating` is null
    - _Requirements: 5.2, 5.6, 5.7, 11.1, 11.2_

- [x] 8. Implement the one-question rule and the Meng quote
  - [x] 8.1 Add the New_Question_Button to `index.html` and the reset logic to `src/main.js`
    - Show "Ask a new question" only in the `result` state, and provide no recast control
    - On click, clear the question, the lines, and the Result_View, make the input editable again, end the Casting_Session, and return to `awaiting`
    - _Requirements: 10.4, 10.6_

  - [x] 8.2 Add the Meng quote block to `src/result-view.js`
    - Show `mengQuote`, `mengQuoteRendering` (the Placeholder_Text when `mengQuoteIsPlaceholder` is true), and a short plain-English explanation that asking the same question again dulls the answer
    - _Requirements: 10.5, 10.8_

  - [ ]* 8.3 Write jsdom unit tests for the casting flow in `tests/main-flow.test.js`
    - Use `initApp` with a deterministic random source and in-memory data
    - Cast is disabled for empty and whitespace-only questions; each click adds one line; the input is read-only during the session; Cast is disabled after six lines; the result shows the Meng block and the New_Question_Button; reset clears everything; a data load failure shows an error and keeps Cast disabled
    - _Requirements: 3.1, 3.3, 3.4, 3.5, 7.4, 10.1, 10.4, 10.5, 10.6_

- [x] 9. Implement term annotations
  - [x] 9.1 Implement `src/annotations.js`
    - Export `attachAnnotation(element, term, explanation)`, which creates a focusable info button with an English explanation popover (`aria-describedby`/`aria-expanded`)
    - Open the popover on hover, click, tap, and keyboard focus; close it on an outside click or tap and on Escape
    - _Requirements: 11.5, 11.6, 11.7_

  - [x] 9.2 Add annotations to the UI in `index.html`, `src/result-view.js`, and `styles/main.css`
    - Annotate the terms line (yao), old yin, old yang, changing line, and relating hexagram, each with an English explanation
    - _Requirements: 11.3, 11.4_

  - [ ]* 9.3 Write jsdom unit tests for annotations in `tests/annotations.test.js`
    - Test opening on mouseenter, click, and focus, and closing on an outside click and on Escape
    - _Requirements: 11.5, 11.6, 11.7_

- [x] 10. Implement the reflection interpretation module
  - [x] 10.1 Implement `src/interpretation.js`
    - Export the single function `buildReflection(question, primary, relating)`, which replaces `{{question}}` in `primary.reflectionTemplate` with the raw question as plain text, with no HTML handling and no DOM access
    - Keep the signature compatible with a future async LLM implementation
    - _Requirements: 9.2, 9.3, 9.4_

  - [ ]* 10.2 Write property test for question insertion in `tests/interpretation.test.js`
    - **Property 12: Reflection text inserts the user's question**
    - Include questions that contain `{{`, `$&`, and other replacement-pattern characters
    - **Validates: Requirements 9.2**

  - [ ]* 10.3 Write property test for plain-text rendering in `tests/interpretation.test.js` (jsdom)
    - **Property 13: User text is rendered as plain text, never executed**
    - Generate strings that include HTML and `<script>` fragments, render them through the result-view text path, and assert that the text equals the input and that no child elements were injected
    - **Validates: Requirements 9.4, 14.4**

  - [x] 10.4 Write 64 original reflection templates in `data/hexagrams.json` and tighten validation in `src/data-loader.js`
    - Write each template in original English, phrased as questions and invitations to reflect, with no predictive statements, and containing exactly one `{{question}}`
    - Make `validateDataset` require the `{{question}}` placeholder in each template
    - _Requirements: 9.1, 9.5_

  - [x] 10.5 Display the reflection in `src/result-view.js` and wire it in `src/main.js`
    - Show the Reflection_Text through `textContent`, together with an English note that the reading is a prompt for reflection, not a prediction
    - _Requirements: 9.2, 9.6, 11.1_

- [x] 11. Implement the responsive layout
  - [x] 11.1 Update `styles/main.css` for viewports 375px and wider
    - Use fluid widths, `max-width: 100%`, `overflow-wrap: anywhere` for long questions and texts, and hexagram drawings that scale with the viewport, so there is no horizontal scrolling
    - Keep the Question_Input, Cast_Button, New_Question_Button, drawings, and result text fully visible and usable
    - _Requirements: 16.9, 16.10_

- [x] 12. Checkpoint: core flow complete
  - Ensure all tests pass, including the required relating-hexagram property tests 7.2, 7.3, and 7.4 (Properties 8–10), ask the user if questions arise.

- [x] 13. Source Judgment texts (data preparation)
  - [x] 13.1 Fill the Judgment texts in `data/hexagrams.json` from the Legge source
    - Source actually used (user-approved): the hexagram pages under https://baharna.com/iching/legge/ (Legge, SBE vol. 16, 1882; text as edited by Joseph F. Morales), read using ONLY the agent's built-in Fetch URL tool (`web_fetch`). Do NOT use curl, PowerShell, or any scripted HTTP request
    - The reference edition https://sacred-texts.com/ich/index.htm could not be read (scripted requests return HTTP 403; the Fetch URL tool failed with "Header overflow"), so the user approved baharna.com instead. ctext.org was not used
    - If a page cannot be fetched for a hexagram, keep the Placeholder_Text and `judgmentIsPlaceholder: true` for it, and report the failure to the user. NEVER write Judgment text from memory
    - Copy only the Judgment portion of each hexagram. Exclude line statements, commentary, and all images
    - Set `judgmentIsPlaceholder: false` only for entries filled from a fetched page
    - _Requirements: 8.1, 8.2, 8.3, 12.8_

  - [x] 13.2 Fill the Meng quote rendering in `data/hexagrams.json`
    - Copy Legge's rendering verbatim from the Hexagram 4 Judgment page on baharna.com (the same source as task 13.1), using the same tool rules and fallback rules as task 13.1
    - On failure, keep the Placeholder_Text with `mengQuoteIsPlaceholder: true` and report the failure to the user. NEVER write the rendering from memory
    - _Requirements: 10.7, 10.8_

  - [x] 13.3 Record the source actually used
    - In `data/hexagrams.json`, set `source.url` to https://baharna.com/iching/legge/, `source.editor` to Joseph F. Morales, `source.sourceUsed` to `"baharna.com"`, and `source.referenceUrl` to https://sacred-texts.com/ich/index.htm (reference edition, not used for copied text)
    - Add the citation and the source used to `README.md`: author, title, volume, year, baharna.com URL with the Morales editor credit, the sacred-texts.com reference URL, and public-domain status
    - _Requirements: 7.2, 8.5_

  - [x] 13.4 Spot-check the Judgment texts and report
    - Re-fetch the baharna.com pages for at least five hexagrams, including 1, 2, and 4, with the Fetch URL tool only (never from memory), compare them with the stored text, fix any mismatch from the fetched page, and report the result and any placeholder entries to the user
    - _Requirements: 8.4_

- [ ] 14. Checkpoint: content complete
  - Ensure all tests pass (the data-file consistency test must still pass), ask the user if questions arise.

- [x] 15. Implement zhiguai visuals and animations
  - [x] 15.1 Apply the zhiguai visual style in `styles/main.css` and `assets/`
    - Build the look from candlelight glow, paper lanterns, cinnabar red, and old-paper texture, using CSS gradients and original SVG only
    - Use no Western Halloween imagery (pumpkins, bats, witches, skeletons) and no images from the Legge source
    - Add a `@media (prefers-reduced-motion: reduce)` block that disables all decorative animation
    - _Requirements: 12.1, 12.2, 12.8, 13.1_

  - [x] 15.2 Implement `src/animations.js`
    - Export `playCast({ coins, lineElement, reducedMotion })`, which returns a Promise. It plays the candle flicker, three coins falling and landing on their cast faces, and then the line fade-in, finishing within 2000 ms in total
    - Export `prefersReducedMotion()` based on `matchMedia`
    - In Reduced_Motion_Mode, resolve immediately and show the coin results and the line without animation
    - _Requirements: 12.3, 12.4, 12.5, 12.7, 13.1, 13.2_

  - [x] 15.3 Wire the animations into `src/main.js`
    - Compute the cast result before animating, keep Cast disabled until the animation Promise resolves, and then enable it again (or show the result after the sixth line)
    - Make sure the animation code never affects the cast values
    - _Requirements: 12.6, 13.3_

  - [ ]* 15.4 Write property test for animation independence in `tests/cast-flow.test.js` (jsdom)
    - **Property 16: Results are independent of animation mode**
    - For generated deterministic random sources, run six casts through `initApp` with animations enabled (with fake timers) and in reduced-motion mode, and assert that the lines and King Wen numbers are identical
    - **Validates: Requirements 13.3**

  - [ ]* 15.5 Write unit tests for the animation module in `tests/animations.test.js` (jsdom)
    - The total configured duration is at most 2000 ms, reduced-motion mode resolves immediately, and the coin faces match the cast coins
    - _Requirements: 12.4, 12.7, 13.1, 13.2_

  - [x] 15.6 Compress and prepare the user-supplied images in `assets/`
    - The source images were generated by the user with ChatGPT's image tool: `background.png`, `coin-heads.png`, `coin-tails.png`, `paper-texture.png`, `ink-mountains.png`
    - Background: 1920px wide WebP (or JPG), at most 400 KB
    - Coin heads and coin tails: about 200px WebP with a circular crop (transparent outside the circle) that removes edge noise
    - Paper texture and ink mountains: compressed WebP at a sensible size; the ink-mountains image keeps its white background so `mix-blend-mode: multiply` works
    - Keep the original PNGs untouched and do not reference them from the App
    - _Requirements: 12.1, 12.8_

  - [x] 15.7 Replace the code-drawn scenery with the background image and add the candle overlay
    - Remove all code-drawn decorations (SVG lattice window, lantern, plum branches, CSS candle) from `index.html`, `styles/main.css`, and the asset references
    - Show the processed background image as a full-page background inside a fixed 16:9 container scaled like `cover`, so overlays can be positioned in percentages that match the painting; add a dark gradient overlay for text legibility
    - Add a candle overlay at the painted candle flame (about 12% x, 61% y; verify against the image): an amber radial glow plus a small flame shape with a gentle idle flicker
    - On Cast, play a stronger flicker for about 1 second plus a brief warm flash over the whole scene; when the candle is cropped out on narrow screens, keep only the warm flash; turn all of these off under `prefers-reduced-motion`
    - Keep the `#candle` / `is-flickering` contract used by `src/animations.js`, and keep each cast within 2000 ms
    - Fix: the first letter "Q" of the subtitle must no longer be hidden by the plum branch
    - _Requirements: 12.1, 12.3, 12.4, 12.5, 12.7, 13.1, 16.9, 16.10_

  - [x] 15.8 Restyle cards, input, buttons, and coins with the processed images
    - Cards: use the paper texture as a single full-cover background (not tiled) with a darkening overlay so it is darker and less yellow, add deep-brown aged edges with an inset shadow, and keep the rough edges and fret corner ornaments
    - Question_Input: nearly transparent background with a thin ink-grey border; place the ink-mountains image in the lower right corner with `mix-blend-mode: multiply` at low opacity; optionally add a faint ink-mountains strip along the bottom of the result card
    - Cast_Button: cinnabar `#A8322A` with a subtle gradient and texture, rice-paper text, and a small coin-heads icon on the left; it is the most prominent element on the page. The New_Question_Button ("Ask a new question") uses a secondary outlined style
    - Coins: the three coins use the coin-heads and coin-tails images for heads and tails; keep the fall animation
    - Fix: pinyin with tone marks must render correctly (for example, "Gǔ" must not split apart)
    - _Requirements: 12.1, 12.3, 12.4, 12.5, 12.6, 13.1, 16.9, 16.10_

  - [x] 15.9 Add a Credits section to `README.md`
    - State that the background, coin, paper texture, and ink-wash images were generated by the author with ChatGPT's image tool, and that the code and integration were done by Kiro
    - _Requirements: 12.1, 12.8_

  - [x] 15.10 Make the candle flame overlay more lifelike in `index.html` and `styles/main.css`
    - Time-boxed: if the flame cannot be made to look natural, keep the current gentle effect
    - Build a multi-layer flame on the painted candle: a white-yellow inner core, an orange outer flame, and an amber outer glow, each with its own animation
    - Give each layer a different duration where no duration is a multiple of another (for example 1.3s, 1.9s, 2.7s), combining `scaleY`, `skewX`, and a slight `translateX`, with `transform-origin` at the bottom centre of the flame, so the sway is irregular
    - Make the glow's opacity rise and fall slightly in sync with the flame, lighting the surroundings
    - On Cast, play a gust of wind: the flame leans to one side and stretches, then sways back upright after about 1 second, together with the existing warm flash over the whole scene
    - Keep the `#candle` / `is-flickering` contract used by `src/animations.js`, and keep each cast within 2000 ms
    - Turn all of these effects off under `prefers-reduced-motion`
    - _Requirements: 12.1, 12.3, 12.4, 12.7, 13.1_

  - [x] 15.11 Replace the coin shadow during casting in `styles/main.css` and `src/animations.js`
    - Replace the large diffuse purple blur with a smaller, deep-brown (not purple), slightly sharper elliptical shadow
    - Show the shadow only as each coin is about to land, and fade it out after the coin lands
    - Keep the fall animation, the coin faces, and the 2000 ms limit; show no shadow animation under `prefers-reduced-motion`
    - _Requirements: 12.1, 12.4, 12.7, 13.1_

  - [x] 15.12 Restyle the annotation icon as a cinnabar seal in `src/annotations.js` and `styles/main.css`
    - Replace the round "i" icon with a small square cinnabar seal containing a rice-paper lowercase serif "i", matching the style of the 變 Seal_Stamp
    - Keep accessibility: an English `aria-label` such as "Explain: old yin", and the existing hover, click, tap, and keyboard behaviour
    - _Requirements: 11.4, 11.5, 11.6, 11.7, 12.1_

  - [x] 15.13 Fix annotation popovers being covered or clipped in `src/annotations.js` and `styles/main.css`
    - Make popovers always render above all cards: raise the `z-index`, and check ancestor `overflow` and stacking contexts (for example `transform`, `filter`, `opacity`, `isolation`) that could trap or clip the popover
    - Reposition the popover at viewport edges so it never goes off-screen, including at 375px wide
    - _Requirements: 11.5, 11.6, 16.9, 16.10_

  - [x] 15.14 Fix the doubled candle flame in `index.html`, `styles/main.css`, and `src/animations.js`
    - Time-boxed (about 15 minutes)
    - Plan A (preferred): remove the separately drawn flame shapes; instead add a small element covering only the painted flame that shows the same `background.webp` with `background-size` and `background-position` aligned exactly to the scene frame, so it displays the original flame pixels; animate that element (`transform-origin` at the flame base, slight `skewX` and `scaleY`, several non-multiple durations layered for irregular sway); on Cast, increase the sway for about 1 second and then settle; optionally add a small dark or glow layer beneath it to hide the original flame edges revealed by the sway, so only one flame is ever visible
    - Plan B (fallback if A is not clean): remove all overlaid flame shapes, keep only the amber glow at the flame position flickering in brightness; on Cast, brighten the glow briefly and flash the whole scene warm. A second flame must never appear
    - All animation off under `prefers-reduced-motion`; keep each cast within 2000 ms
    - _Requirements: 12.1, 12.3, 12.7, 13.1_

  - [x] 15.15 Add drifting plum petals to the background in `index.html` and `styles/main.css`
    - Draw 8–12 small red plum petals in CSS or inline SVG (no new image files)
    - Petals enter from above the viewport as if blown in through the window, not falling from a specific painted flower
    - Each petal falls slowly with gentle rotation and side-to-side sway; keep them few, slow, and semi-transparent
    - Place them on the background layer, behind the cards or only in the side areas, so text legibility is unaffected
    - Use `pointer-events: none` so petals never block clicks
    - Animate only `transform` and `opacity` so the casting animation stays smooth
    - Turn the petals off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 12.2, 13.1, 16.9_

  - [x] 15.16 Add a breathing lantern glow in `index.html` and `styles/main.css`
    - Add a red-orange radial glow over the painted lantern whose opacity slowly rises and falls with a 4–6 s period
    - Do not change the lantern pixels; the glow is a separate overlay on the background layer, with no new image files
    - Hide the glow when the lantern is cropped out of the visible background
    - Use `pointer-events: none`, animate only `opacity` (and `transform` if needed), and keep text legibility unaffected
    - Turn the glow animation off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 13.1_

  - [x] 15.17 Add incense smoke in `index.html` and `styles/main.css`
    - Add 2–3 thin, semi-transparent grey-white smoke wisps above the painted incense burner, drawn in CSS or inline SVG (no new image files)
    - The wisps slowly rise, drift sideways, and fade, looping
    - Hide the smoke when the incense burner is cropped out of the visible background
    - Keep it on the background layer with `pointer-events: none`, animate only `transform` and `opacity`, and keep text legibility unaffected
    - Turn the smoke off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 13.1_

  - [ ]* 15.18 Add a subtle lantern sway or curtain drift in `index.html` and `styles/main.css` (optional)
    - Use a cut-out of `background.webp` aligned to the scene frame, the same method as the candle flame in 15.14 (no new image files)
    - Remove the effect immediately if any ghosting, visible edges, or a doubled lantern or curtain appears
    - Keep it on the background layer with `pointer-events: none`, animate only `transform` and `opacity`, and keep text legibility unaffected
    - Turn it off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 13.1_

  - [x] 15.19 Reshape the drifting petals as real plum petals in `index.html` and `styles/main.css`
    - Draw each petal as a single rounded petal with a small shallow notch at the broad end (inverted heart or teardrop shape)
    - Fill with a light pink to cinnabar gradient with soft semi-transparent edges; sizes 8–14px
    - Add a slow 3D tumble while falling (`rotateX`/`rotateY` combined with `rotateZ`) so face and edge views alternate
    - No ghosting, hard edges, or second object; background layer only with `pointer-events: none`; no new image files
    - Turn it off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 13.1_

  - [x] 15.20 Replace the incense smoke in `index.html` and `styles/main.css`
    - Remove the straight vertical wisps from 15.17
    - Either continue the painted smoke curl naturally from its upper end (curved, widening, fading, strong blur of 6–10px, very low opacity, slow sway and dissipation), or remove the smoke animation entirely if it cannot blend naturally
    - No ghosting, hard edges, or second object; background layer only with `pointer-events: none`; no new image files
    - Turn it off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 13.1_

  - [x] 15.21 Add curtain drift with an SVG turbulence filter in `index.html` and `styles/main.css`
    - Apply `feTurbulence` + `feDisplacementMap` only to an aligned `background.webp` cut-out over the sheer curtain
    - Keep displacement small (`scale` about 4–8) and change `baseFrequency` slowly over a 6–10 s cycle
    - Feather the cut-out edges; no ghosting, hard edges, or second object; background layer only with `pointer-events: none`; no new image files
    - Turn it off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 13.1_

  - [x] 15.22 Add a faint lantern shimmer in `index.html` and `styles/main.css`
    - Use the same in-place displacement method as 15.21 on an aligned lantern cut-out, with a smaller displacement than the curtain and no rigid swing
    - Remove it first if casting becomes noticeably less smooth
    - No ghosting, hard edges, or second object; background layer only with `pointer-events: none`; no new image files
    - Turn it off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 13.1_

  - [x] 15.23 Make the curtain and petals move with one shared breeze from the left window in `index.html` and `styles/main.css`
    - Curtain: horizontal-only displacement (no vertical jitter), stretched turbulence frequency (e.g. `baseFrequency` "0.003 0.03") for long vertical folds, displacement growing from almost none at the top rail to most at the hem, overall drift toward the room (right); remove the curtain effect if it cannot look natural
    - Petals: drift in diagonally from the left window side and get blown to the right instead of falling straight down; still only in the side areas, never over card text
    - Shared gust rhythm (about 8 s): during a gust the curtain sways more and the petals move sideways faster; between gusts both calm down
    - Lantern stays as it is (no sway)
    - All off under `prefers-reduced-motion: reduce`
    - _Requirements: 12.1, 13.1_

  - [x] 15.24 Remove the curtain drift and restore falling petals in `index.html` and `styles/main.css`
    - Remove the curtain drift completely (`#curtain-wave` filter, `.curtain-drift` element and styles, its reduced-motion entry); keep the static painting
    - Petals fall from above the viewport again (remove the diagonal breeze paths and the shared gust layer), 16–20 petals, keeping the notched plum petal shape and 3D tumble, only in the side areas, never over card text; hidden under prefers-reduced-motion
    - Do not change any other visual effect
    - _Requirements: 12.1, 13.1_

- [ ] 16. Checkpoint: visuals complete
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 17. Implement reading history (P4) (Skipped by user decision)
  - [ ]* 17.1 Implement `src/history-store.js`
    - Export `saveReading(record, storage)`, `readHistory(storage)`, and `clearHistory(storage)` with an injectable storage that defaults to `localStorage`, using a versioned key
    - `readHistory` returns `{ available, records }` sorted newest first
    - Missing or failing storage, or malformed data, gives `available: false` and never throws to callers
    - _Requirements: 14.1, 14.2, 14.3, 14.5, 14.7_

  - [ ]* 17.2 Write property test for history order in `tests/history-store.test.js`
    - **Property 17: History is ordered newest to oldest**
    - **Validates: Requirements 14.2**

  - [ ]* 17.3 Write property test for the history round trip in `tests/history-store.test.js`
    - **Property 18: History save/read round-trip preserves records**
    - Generate records with and without a relating hexagram, using an in-memory storage mock
    - **Validates: Requirements 14.3**

  - [ ]* 17.4 Write unit tests for unavailable storage, malformed data, and clearing in `tests/history-store.test.js`
    - _Requirements: 14.5, 14.6, 14.7_

  - [ ]* 17.5 Implement `src/history-view.js` and add a history section to `index.html`
    - List records newest first, with each question rendered through `textContent`
    - Show an English "history is unavailable" message when storage is unavailable
    - Add a clear-history button that asks for confirmation before deleting
    - _Requirements: 14.2, 14.4, 14.6, 14.7_

  - [ ]* 17.6 Wire history saving into `src/main.js`
    - On a completed cast, save the question, an ISO timestamp, the primary King Wen number and English name, and the relating King Wen number and English name (or `null`); a save failure must not interrupt the casting flow
    - _Requirements: 14.1, 14.5_

  - [ ]* 17.7 Write jsdom unit tests for the history view in `tests/history-view.test.js`
    - HTML in a stored question is shown literally, the unavailable message appears when storage is unavailable, and clearing requires confirmation
    - _Requirements: 14.4, 14.6, 14.7_

- [x] 18. Implement read-aloud (P4, lowest priority) (Removed by user decision)
  - [x] 18.1 Implement `src/read-aloud.js`
    - Export `isSupported(win)`, `buildReadingText(primary)`, `speakReading(text, synth)`, and `stop(synth)` with an injectable `speechSynthesis`
    - `buildReadingText(primary)` takes the Primary_Hexagram entry and uses a small number-to-words helper to produce, for example, "Hexagram forty-two, Yì, Increase. <Judgment>" (King_Wen_Number in words, pinyin, English name, then the Judgment_Text); the Reflection_Text is not read
    - `speakReading` speaks the text with `rate` 0.8 and `pitch` 0.8; `stop` cancels any speech in progress
    - _Requirements: 15.2, 15.3, 15.4_

  - [x] 18.2 Add the Read_Aloud toggle to `index.html` and wire it in `src/main.js`
    - The toggle is off by default and is hidden when `isSupported` returns false
    - When the toggle is on, speak `buildReadingText(primary)` when the Result_View is shown
    - Stop speech when the toggle is turned off and when the New_Question_Button is activated
    - _Requirements: 15.1, 15.2, 15.4, 15.5_

  - [ ]* 18.3 Write unit tests for read-aloud in `tests/read-aloud.test.js`
    - Check `buildReadingText` output (for example hexagram 42 gives "Hexagram forty-two, Yì, Increase." followed by the Judgment), and use a mock `speechSynthesis` to check rate and pitch of 0.8, stopping, and the unsupported case
    - _Requirements: 15.2, 15.3, 15.4, 15.5_

  - [x] 18.4 Remove the read-aloud feature
    - Delete `src/read-aloud.js`, the Read aloud toggle in `index.html`, its styles in `styles/main.css`, and all related code in `src/main.js` (imports, `speech` option, state, listeners such as `pagehide`) and any related tests
    - Update `.kiro/steering/structure.md` and `.kiro/steering/tech.md` if they mention read-aloud
    - Run `npm test` and confirm it passes
    - _Requirements: 15 (not implemented by user decision)_

- [ ] 19. Write the README and project constraint checks
  - [ ] 19.1 Complete `README.md` in English
    - Describe the purpose (a reflection aid, not a prediction tool), the Local_Preview_Command `npx serve .`, and why opening `index.html` through `file://` fails (browsers block `fetch` for local files)
    - Explain how to run the tests (`npm test`, single run) and how to deploy to GitHub Pages from a project subpath
    - Keep the Legge citation from task 13.3 (author, title, volume, year, URL, public-domain status, source actually used)
    - _Requirements: 8.5, 16.5, 16.6, 16.8_

  - [ ]* 19.2 Write project configuration tests in `tests/project-config.test.js`
    - `package.json` lists vitest and fast-check only under `devDependencies`, and the `test` script uses `vitest run`
    - `.gitignore` lists `node_modules` and does not ignore `.kiro`
    - `index.html` and the `src/` files use no absolute `/` asset, script, or data paths
    - _Requirements: 6.7, 16.1, 16.2, 16.3, 16.4_

- [ ] 20. Final checkpoint
  - Ensure all tests pass, ask the user if questions arise.

- [x] 21. Add Kiro steering and hooks
  - Runs after checkpoint 16 and before task 18 (see the Task Dependency Graph)
  - [x] 21.1 Create steering docs in `.kiro/steering/`
    - `product.md`: the App is a reflection tool, not a prediction tool; copy uses only questions and invitations, never prophecy; Judgment text comes only from Legge's 1882 translation and is never written from memory; one question, one cast; English UI with Traditional Chinese characters
    - `tech.md`: purely static, no backend, no API key; native ES modules; pure logic separated from DOM code; property-based testing requirements (fast-check with Vitest, at least 100 runs, exhaustive 64-pattern enumeration); `prefers-reduced-motion` support; relative paths only, for GitHub Pages project subpaths
    - `structure.md`: the directory structure and the responsibility of each file
    - _Requirements: 6.1, 8.2, 9.1, 9.5, 10.4, 11.8, 13.1, 16.1, 16.2_

  - [x] 21.2 Create two agent hooks in `.kiro/hooks/`
    - One hook runs `npm test` when a `.js` file under `src/` or `data/hexagrams.json` is saved
    - One hook validates the structure of the 64 entries when `data/hexagrams.json` is saved
    - _Requirements: 6.7, 7.3_

  - [x] 21.3 Run `npm test` and confirm it passes
    - _Requirements: 6.7_

## Notes

- Tasks marked with `*` are optional test tasks and can be skipped for a faster MVP. Core implementation tasks are never optional. The mapping tests (3.2–3.6), the data-file consistency test (4.3), and the relating-hexagram property tests (7.2–7.4) are required by the user and are not marked optional.
- Task 17 (reading history) is skipped by user decision: all its sub-tasks are marked optional, and its waves are placed after the final checkpoint so no required task depends on it.
- Sub-tasks 15.10–15.18 run in order, each after the previous one, and all before checkpoint 16. Sub-tasks 15.15–15.17 (plum petals, lantern glow, incense smoke) are required; 15.18 (lantern sway or curtain drift) is optional. Sub-tasks 15.19–15.22 (plum petal reshape, incense smoke replacement, curtain drift, lantern shimmer) are required and run in order after 15.18. Sub-task 15.23 (shared breeze for curtain and petals) is required and runs after 15.22. Each gets its own wave because they all edit `index.html` and `styles/main.css`. Task 21 runs after checkpoint 16 and before task 18.
- Task 18 (read-aloud) is removed by user decision. Sub-tasks 18.1 and 18.2 stay checked because they were implemented; sub-task 18.4 removes that code. 18.4 runs after 15.14 and after 18.1–18.3 in its own wave, because it touches `index.html`, `styles/main.css`, and `src/main.js`, which 15.14 and 18.2 also change.
- Tasks 1–6 form the Minimal Runnable Version and do not depend on any Judgment text. Task 6 must pass before tasks 7 and later begin.
- Task 13 is the only task that may access the web. It must use the built-in Fetch URL tool only, uses the user-approved baharna.com pages (ctext.org was not used), and must never fill Judgment text or the Meng quote rendering from memory.
- `src/question-rules.js` is a small pure module added to the design layout so that Properties 14 and 15 can be tested without the DOM. `appendLine` in `src/hexagram-mapper.js` makes Property 4 testable as pure logic.
- Each task references specific requirements for traceability. Property tests run at least 100 iterations, except the exhaustive 64-pattern enumeration, and each is tagged `Feature: whispering-i-ching, Property {n}: {text}`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1", "5.1", "5.2"] },
    { "id": 2, "tasks": ["2.2", "3.2", "4.2", "5.3", "5.5"] },
    { "id": 3, "tasks": ["2.3", "3.3", "4.3", "5.4", "5.6"] },
    { "id": 4, "tasks": ["2.4", "3.4", "4.4"] },
    { "id": 5, "tasks": ["2.5", "3.5"] },
    { "id": 6, "tasks": ["3.6"] },
    { "id": 7, "tasks": ["6"] },
    { "id": 8, "tasks": ["7.1", "9.1", "10.1", "10.4"] },
    { "id": 9, "tasks": ["7.2", "7.5", "9.3", "10.2"] },
    { "id": 10, "tasks": ["7.3", "7.6", "10.3"] },
    { "id": 11, "tasks": ["7.4", "7.7", "8.1"] },
    { "id": 12, "tasks": ["8.2"] },
    { "id": 13, "tasks": ["9.2"] },
    { "id": 14, "tasks": ["10.5"] },
    { "id": 15, "tasks": ["8.3", "11.1"] },
    { "id": 16, "tasks": ["12"] },
    { "id": 17, "tasks": ["13.1"] },
    { "id": 18, "tasks": ["13.2"] },
    { "id": 19, "tasks": ["13.3"] },
    { "id": 20, "tasks": ["13.4"] },
    { "id": 21, "tasks": ["14"] },
    { "id": 22, "tasks": ["15.1", "15.2"] },
    { "id": 23, "tasks": ["15.3", "15.5"] },
    { "id": 24, "tasks": ["15.4"] },
    { "id": 25, "tasks": ["15.6"] },
    { "id": 26, "tasks": ["15.7", "15.9"] },
    { "id": 27, "tasks": ["15.8"] },
    { "id": 28, "tasks": ["15.10"] },
    { "id": 29, "tasks": ["15.11"] },
    { "id": 30, "tasks": ["15.12"] },
    { "id": 31, "tasks": ["15.13"] },
    { "id": 32, "tasks": ["15.14"] },
    { "id": 33, "tasks": ["15.15"] },
    { "id": 34, "tasks": ["15.16"] },
    { "id": 35, "tasks": ["15.17"] },
    { "id": 36, "tasks": ["15.18"] },
    { "id": 37, "tasks": ["15.19"] },
    { "id": 38, "tasks": ["15.20"] },
    { "id": 39, "tasks": ["15.21"] },
    { "id": 40, "tasks": ["15.22"] },
    { "id": 41, "tasks": ["15.23"] },
    { "id": 42, "tasks": ["15.24"] },
    { "id": 43, "tasks": ["16"] },
    { "id": 44, "tasks": ["21.1", "21.2"] },
    { "id": 45, "tasks": ["21.3"] },
    { "id": 46, "tasks": ["18.1"] },
    { "id": 47, "tasks": ["18.2", "18.3"] },
    { "id": 48, "tasks": ["18.4"] },
    { "id": 49, "tasks": ["19.1", "19.2"] },
    { "id": 50, "tasks": ["20"] },
    { "id": 51, "tasks": ["17.1"] },
    { "id": 52, "tasks": ["17.2", "17.5"] },
    { "id": 53, "tasks": ["17.3", "17.6", "17.7"] },
    { "id": 54, "tasks": ["17.4"] }
  ]
}
```
