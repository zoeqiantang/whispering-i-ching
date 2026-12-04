# Design Document

## Overview

The Whispering I Ching is a single-page static web application written in HTML, CSS, and vanilla JavaScript (ES modules). It has no backend, needs no API key, and is served as plain files from GitHub Pages. The user types a question, clicks "Cast" six times to build a hexagram from the bottom up with a simulated three-coin method, and then reads the hexagram's classical Judgment text (James Legge, 1882, public domain) together with an original, whisper-like reflection prompt. The application is a reflection aid, not a prediction engine.

The design separates **pure logic** (coin tosses, line classification, pattern-to-King-Wen mapping, relating-hexagram computation) from **side-effecting code** (DOM rendering, animation, localStorage, Web Speech). The pure logic is the highest-priority code (P1) and is covered by property-based tests written with fast-check and run with Vitest. The pure modules depend on no browser globals so they can run under Node for testing.

Content lives in a separate `hexagrams.json` data file. The application ships first as a **Minimal Runnable Version** in which the data file holds only names and line patterns and every Judgment is a placeholder; the question-to-cast-to-King-Wen-number-and-name flow works end to end before any Judgment text, reflection text, or visual effects are added.

### Design goals and priorities

The design follows the requirement priorities:

1. **P1 — Casting logic correctness** (Requirements 1–6): pure, deterministic, injectable RNG, fully property-tested.
2. **P2 — Content and core flow** (Requirements 7–11): data file, Judgment sourcing, reflection module, question input, one-question-one-cast, result display, annotations.
3. **P3 — Visuals** (Requirements 12–13): zhiguai styling, casting animations, reduced-motion support.
4. **P4 — Implemented last** (Requirements 14–15): reading history and read-aloud.
5. **Project and deployment constraints** (Requirement 16) apply throughout.

### Key design decisions

| Decision | Rationale |
| --- | --- |
| Vanilla ES modules, no framework | Requirement 16 forbids backends and keeps the dependency surface to dev-only tooling. ES modules load natively in modern browsers from GitHub Pages. |
| Pure logic modules with no DOM imports | Lets Vitest run the logic under Node, satisfies the testability requirements (1.5, 6), and allows the `Interpretation_Module` to be swapped for an LLM later (9.3). |
| Separate `hexagrams.json` loaded with `fetch` | Requirement 7 wants reviewable content separate from code; `fetch` of a relative URL works on GitHub Pages subpaths and forces the documented `Local_Preview_Command` for local dev (16.7, 16.8). |
| Encode line patterns as a 6-bit integer | Gives an O(1) bijective mapping to King Wen numbers and makes the bijection easy to property-test (Requirements 4, 6). |
| Injectable random source | Requirement 1.5 and property testing both need deterministic coin results. |
| All text in English, Chinese only for names/decoration/Meng quote | Requirement 11.3, 16.5. |

## Architecture

### Module layout

```
whispering-i-ching/
├── index.html              # single page, loads main.js as a module
├── styles/
│   └── main.css            # zhiguai styling, responsive, reduced-motion
├── src/
│   ├── main.js             # entry point: wiring, app state machine (side effects)
│   ├── caster.js           # PURE: coin toss, line value, classification
│   ├── hexagram-mapper.js  # PURE: pattern <-> King Wen number, relating hexagram
│   ├── interpretation.js   # PURE: reflection text from templates (LLM-replaceable)
│   ├── data-loader.js      # loads + validates hexagrams.json
│   ├── result-view.js      # renders the Result_View (DOM)
│   ├── annotations.js      # term annotation popovers (DOM)
│   ├── animations.js       # candle, coin-fall, line fade-in (DOM, reduced-motion aware)
│   ├── history-store.js    # localStorage read/write (P4)
│   ├── history-view.js     # history list rendering (P4)
│   └── read-aloud.js       # Web Speech API wrapper (P4)
├── data/
│   └── hexagrams.json      # 64 hexagram entries
├── assets/                 # original / openly licensed images, fonts
├── tests/
│   ├── caster.test.js
│   ├── hexagram-mapper.test.js
│   ├── interpretation.test.js
│   ├── data-file.test.js
│   └── history-store.test.js
├── package.json            # dev deps only: vitest, fast-check, (serve)
├── .gitignore              # node_modules ignored, .kiro tracked
└── README.md
```

### Layering

```mermaid
flowchart TD
    subgraph Pure["Pure logic (P1, Node-testable, no DOM)"]
        Caster[caster.js]
        Mapper[hexagram-mapper.js]
        Interp[interpretation.js]
    end
    subgraph IO["Side-effecting layer (browser)"]
        Main[main.js — app state machine]
        Loader[data-loader.js]
        RView[result-view.js]
        Anno[annotations.js]
        Anim[animations.js]
        Hist[history-store.js / history-view.js]
        Aloud[read-aloud.js]
    end
    Data[(data/hexagrams.json)]

    Main --> Caster
    Main --> Mapper
    Main --> Interp
    Main --> Loader
    Loader --> Data
    Main --> RView
    Main --> Anim
    Main --> Hist
    Main --> Aloud
    RView --> Anno
```

The arrows point from caller to callee. The pure layer never imports from the IO layer, so a change in rendering or animation cannot affect casting results (supports Requirement 13.3: identical logic with or without animation).

### Application state machine

`main.js` owns a small explicit state machine for one `Casting_Session`.

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Error: data load/validation fails
    Loading --> AwaitingQuestion: data valid
    AwaitingQuestion --> Ready: question has non-whitespace
    Ready --> AwaitingQuestion: question cleared
    Ready --> Casting: Cast clicked (lines < 6)
    Casting --> Casting: Cast clicked (lines < 6)
    Casting --> Result: sixth line cast
    Result --> AwaitingQuestion: New question clicked
    Error --> Error: Cast stays disabled
```

State owned by `main.js`:

- `status`: one of `loading | error | awaiting | ready | casting | result`.
- `question`: the current question string.
- `lines`: array of cast `Line` objects (length 0–6).
- `data`: the validated hexagram dataset (or null).

The `Question_Input` is read-only whenever `lines.length > 0` (Requirement 3.5), and the `Cast_Button` is disabled unless `status === 'ready'` or `'casting'` with fewer than six lines and no animation in flight (Requirements 3.3, 10.1, 12.6).

### Deployment and paths

All asset, script, and data references use **relative** URLs (e.g. `./data/hexagrams.json`, `./src/main.js`) so the app works from a GitHub Pages project subpath such as `https://user.github.io/whispering-i-ching/` (Requirement 16.2). No absolute `/` paths are used. `index.html` loads the entry module with `<script type="module" src="./src/main.js"></script>`.

Because `fetch` cannot read `file://` URLs in modern browsers, the README documents a `Local_Preview_Command` (`npx serve .`) that serves the files over HTTP (Requirements 16.7, 16.8).

## Components and Interfaces

### caster.js (pure, P1)

```js
// A single coin: 3 (heads) or 2 (tails).
// Line: { value: 6|7|8|9, polarity: 'yin'|'yang', changing: boolean }

// randomSource: () => number in [0,1), defaults to Math.random.
// Returns { coins: [number, number, number], value: number }.
export function tossCoins(randomSource = Math.random) { ... }

// Classifies a line value into a Line object.
// Throws RangeError for values outside {6,7,8,9}.
export function classifyLine(value) { ... }

// Convenience: toss then classify.
export function castLine(randomSource = Math.random) { ... }
```

- Each coin: `randomSource() < 0.5 ? 2 : 3`, independent per coin (Requirements 1.1, 1.4).
- `value` is the sum of the three coins, always in {6,7,8,9} (Requirements 1.2, 1.3).
- `classifyLine`: 6 → Old_Yin (yin, changing), 7 → Young_Yang (yang, not changing), 8 → Young_Yin (yin, not changing), 9 → Old_Yang (yang, changing) (Requirement 2). Invalid values throw with a descriptive message (Requirement 2.5).
- The injectable `randomSource` satisfies Requirement 1.5 and lets property tests feed deterministic coin streams.

### hexagram-mapper.js (pure, P1)

```js
// A "pattern" is an array of 6 polarities, index 0 = Line_Position 1 (bottom)
// ... index 5 = Line_Position 6 (top). Values: 'yin' | 'yang'.

// Encode a 6-line pattern to a 6-bit integer key (bottom line = least significant bit).
export function patternToKey(pattern) { ... }        // -> 0..63
export function keyToPattern(key) { ... }             // -> polarity[6]

// Map a pattern (or an array of 6 Line objects) to a King Wen number 1..64.
// Throws RangeError if the input does not contain exactly six lines.
export function linesToKingWen(lines) { ... }         // -> 1..64

// Inverse: King Wen number -> pattern (polarity[6]).
export function kingWenToPattern(kingWen) { ... }

// Relating hexagram: invert every changing line, keep others. Returns a new
// array of six non-changing Line objects. If no line changes, returns null.
export function relatingLines(primaryLines) { ... }
```

Internally the module holds a frozen constant `KEY_TO_KINGWEN` (a 64-entry lookup from 6-bit key to King Wen number) and its inverse `KINGWEN_TO_KEY`, both derived from a single authoritative table so they cannot drift. The King Wen numbers come from the standard sequence; the design verifies the table with the enumeration and round-trip tests rather than trusting it by inspection (Requirements 4.2–4.7, 6.3, 6.4).

- `linesToKingWen` ignores the changing flag and keys only on polarity, so Old_Yin and Young_Yin in the same position give the same number, and likewise Old_Yang and Young_Yang (Requirement 4.5).
- The anchor cases are asserted in tests: all-yang → 1 (Qian), all-yin → 2 (Kun), yang at positions 1 and 4 only → 51 (Zhen), yin at positions 1 and 4 only → 57 (Xun) (Requirement 4.7).
- `relatingLines` flips Old_Yin → yang and Old_Yang → yin at exactly the changing positions, leaves other positions unchanged, and returns lines with `changing: false` (Requirements 5.1, 5.3, 5.4, 5.5). It returns `null` when there is no changing line so the Result_View can show the "no lines changing" note (Requirement 5.2).

### interpretation.js (pure, P2, LLM-replaceable)

```js
// Returns the Reflection_Text for a cast. Pure and synchronous today;
// the signature allows an async LLM-backed implementation later without
// changing callers (callers may `await` the result).
// question: string (raw user text)
// primary / relating: { kingWen, template, ... } (relating may be null)
export function buildReflection(question, primary, relating) { ... }
```

- Uses the Primary_Hexagram's `reflectionTemplate` and inserts the user's question at the template placeholder (Requirement 9.2).
- Inserts the question as **plain text**. Because the Result_View injects the reflection via `textContent` (not `innerHTML`), any HTML or script in the question is shown literally and never executed (Requirement 9.4). `interpretation.js` itself performs no HTML escaping and no DOM work; escaping is unnecessary when the renderer uses `textContent`.
- Single exported function taking `(question, primary, relating)` so an LLM call can replace the body behind the same interface (Requirement 9.3).
- Templates are questions and invitations only, with no predictive statements (Requirements 9.1, 9.5); this is a content rule enforced during data preparation and spot-checked.

### data-loader.js (P2)

```js
export async function loadHexagrams(url = './data/hexagrams.json') { ... }
// Resolves to a validated dataset keyed by King Wen number, or throws a
// descriptive Error that main.js turns into the on-screen error state.
export function validateDataset(raw) { ... } // pure, used by loader and tests
```

- Fetches the relative data URL and parses JSON.
- `validateDataset` checks: exactly 64 entries; King Wen numbers are the set 1..64 with no duplicates; each entry has the required fields; each line pattern maps (via `hexagram-mapper`) to that entry's King Wen number (Requirements 7.3, 6.6).
- On load or validation failure, the loader throws; `main.js` shows an English error and keeps the Cast_Button disabled (Requirement 7.4).

### main.js (side effects, orchestration)

Owns the state machine, wires DOM events to the pure modules, and calls the view/animation/history/read-aloud modules. Responsibilities: enable/disable the Cast_Button from question content and session state (Requirements 10.1, 10.2), enforce the 500-character input limit (10.3), drive the six-cast sequence (Requirement 3), trigger animations then reveal lines (Requirement 12), build and show the result (Requirement 11), save history (Requirement 14), and reset on New_Question (10.6, 3 end of session).

### result-view.js, annotations.js, animations.js (DOM, P2/P3)

- `result-view.js` renders the question, Primary and Relating hexagram drawings (six lines, position 1 bottom to 6 top, yang solid / yin broken), King Wen number, Chinese name, pinyin, English name, Judgment text (or Placeholder_Text), Reflection_Text, the Seal_Stamp on each changing line, the not-a-prediction note, and the Meng quote block (Requirements 5.2, 5.6, 5.7, 7.5, 9.6, 10.5, 11.1, 11.2). All dynamic text is set with `textContent`.
- `annotations.js` builds accessible info icons for the terms *line (yao)*, *old yin*, *old yang*, *changing line*, and *relating hexagram*, shown on hover, click, tap, and keyboard focus, and dismissed on outside click/tap or Escape (Requirements 11.4–11.7).
- `animations.js` plays the candle flicker, three-coin fall, and line fade-in, each sequence completing within 2 seconds, keeping the Cast_Button disabled while playing. It reads `prefers-reduced-motion` and, when reduced motion is active, skips all animation and reveals lines and coin results immediately without changing results (Requirements 12.3–12.7, 13).

### history-store.js / history-view.js (P4)

- `history-store.js` exposes `saveReading(record)`, `readHistory()`, and `clearHistory()` over localStorage with a versioned key. Reads tolerate missing/malformed data by returning an empty list and signalling unavailability (Requirements 14.1, 14.3, 14.5, 14.6, 14.7).
- `history-view.js` lists records newest-first, rendering each question with `textContent` (Requirements 14.2, 14.4).

### read-aloud.js (P4)

Note: this feature was removed by user decision (see task 18.4); the description below is kept for history.

- Wraps the Web Speech API with an injectable `speechSynthesis`. Exports:
  - `isSupported(win)`: true when `win.speechSynthesis` and `win.SpeechSynthesisUtterance` exist.
  - `numberToWords(n)`: a small pure helper that turns a King_Wen_Number 1..64 into English words (for example 42 → "forty-two").
  - `buildReadingText(primary)`: a pure function that takes the Primary_Hexagram entry and returns `"Hexagram <number in words>, <pinyin>, <English name>. <Judgment_Text>"`, for example "Hexagram forty-two, Yì, Increase. " followed by the Judgment. The Reflection_Text is not read.
  - `speakReading(text, synth)`: cancels any speech in progress, then speaks the text with `rate` 0.8 and `pitch` 0.8.
  - `stop(synth)`: cancels any speech in progress.
- The toggle is off by default. When it is on and the Result_View is shown, `main.js` calls `speakReading(buildReadingText(primary), synth)`. Speech stops on toggle-off and on New_Question. If the API is absent, the toggle is hidden (Requirement 15).

## Data Models

### Line

```js
{
  value: 6 | 7 | 8 | 9,
  polarity: 'yin' | 'yang',
  changing: boolean,
  position: 1 | 2 | 3 | 4 | 5 | 6   // assigned by main.js during the sequence
}
```

### Hexagram data entry (hexagrams.json)

```json
{
  "kingWen": 1,
  "pattern": ["yang","yang","yang","yang","yang","yang"],
  "chineseName": "乾",
  "pinyin": "Qián",
  "leggeRomanization": "Khien",
  "englishName": "The Creative",
  "judgment": "…Legge Judgment text…",
  "judgmentIsPlaceholder": false,
  "reflectionTemplate": "…template with a {{question}} placeholder…"
}
```

- `chineseName` is written in Traditional Chinese characters, as are `mengQuote` and every other Chinese string in the file (Requirement 11.8).
- `pattern` index 0 is Line_Position 1 (bottom). This is the single source of truth checked against `hexagram-mapper` during validation (Requirements 7.1, 6.6).
- `judgmentIsPlaceholder` is `true` when the Judgment could not be sourced; the Result_View then shows the Placeholder_Text (Requirements 7.5, 8.3).
- `reflectionTemplate` contains a `{{question}}` placeholder (Requirements 9.1, 9.2).

### Dataset file wrapper

```json
{
  "source": {
    "author": "James Legge",
    "title": "The I Ching",
    "series": "Sacred Books of the East, Volume 16",
    "year": 1882,
    "url": "https://baharna.com/iching/legge/",
    "editor": "Joseph F. Morales",
    "publicDomain": true,
    "sourceUsed": "baharna.com",
    "referenceUrl": "https://sacred-texts.com/ich/index.htm",
    "note": "…what was taken (Judgment text, romanizations, Meng quote rendering only) and why baharna.com was used…"
  },
  "mengQuote": "初筮告，再三瀆，瀆則不告",
  "mengQuoteRendering": "…Legge's own Hexagram 4 Judgment rendering…",
  "mengQuoteIsPlaceholder": false,
  "hexagrams": [ /* 64 entries */ ]
}
```

- The `source` block carries the citation required by Requirements 7.2 and 8.5; `url`, `editor`, and `sourceUsed` record the source actually used (baharna.com, Legge's text as edited by Joseph F. Morales, approved by the user), and `referenceUrl` records sacred-texts.com as the reference edition. ctext.org was not used.
- `mengQuoteRendering` is taken verbatim from the Hexagram 4 Judgment page of the Legge source and paired in the UI with a short plain-English explanation that asking again dulls the answer (Requirements 10.5, 10.7, 10.8).

### History record (localStorage)

```json
{
  "question": "…plain text…",
  "timestamp": "2026-01-01T12:00:00.000Z",
  "primary": { "kingWen": 1, "englishName": "The Creative" },
  "relating": { "kingWen": 2, "englishName": "The Receptive" }
}
```

`relating` is `null` when there is no changing line (Requirement 14.1).

### Judgment text data-preparation plan (separate, later step — NOT executed during design)

This is a content-preparation procedure performed after the Minimal Runnable Version works. It is written here for the record and is **not** run during the design phase.

1. **Reference edition**: `https://sacred-texts.com/ich/index.htm` (Legge, SBE vol. 16) was the planned primary source. Scripted requests (curl, PowerShell) to it return HTTP 403, and the built-in Fetch URL tool failed with "Header overflow", so no text was copied from it. It stays recorded as `source.referenceUrl`.
2. **Source actually used (user-approved change)**: with the user's explicit approval, all 64 Judgment texts, the Legge romanizations, and the Meng quote rendering were copied from `https://baharna.com/iching/legge/` (Legge's 1882 translation, public domain; text as edited by Joseph F. Morales), using the built-in **Fetch URL tool only**. Only Legge's Judgment (Thwan) text was taken, with no editor notes or images. The previously planned ctext.org fallback was not used.
3. **Last resort**: if a page cannot be fetched, keep the `Placeholder_Text` for that hexagram and set `judgmentIsPlaceholder: true`. Never write Judgment text or the Meng quote rendering from memory.
4. Extract **only the Judgment** portion of each hexagram; exclude line statements, commentary, and all images (Requirement 8.2, 12.8).
5. Record the source actually used in both the data file (`source.url`, `source.editor`, `source.sourceUsed`, with `source.referenceUrl` for sacred-texts.com) and the README.
6. After filling, spot-check at least five hexagrams, including King Wen numbers 1, 2, and 4, against the baharna.com pages, and report the result to the user (Requirement 8.4).
7. The Meng quote rendering is taken verbatim from the Hexagram 4 Judgment page of the same source; on failure, store the Placeholder_Text and report it (Requirements 10.7, 10.8).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

These properties are derived from the prework analysis above and consolidated to remove redundancy. Each is implemented by a single property-based test with at least 100 iterations (except where the input domain is the finite set of 64 patterns, which is enumerated exhaustively).

### Property 1: Coin tosses yield valid coins, sum, and line value

*For any* random source, every `tossCoins` result contains exactly three coins each equal to 2 or 3, and its `value` equals the sum of those three coins and lies in {6, 7, 8, 9}.

**Validates: Requirements 1.1, 1.2, 1.3**

### Property 2: Line classification matches the traditional numbers

*For any* line value in {6, 7, 8, 9}, `classifyLine` returns the correct polarity and changing flag: 6 → yin & changing (Old_Yin), 7 → yang & not changing (Young_Yang), 8 → yin & not changing (Young_Yin), 9 → yang & changing (Old_Yang).

**Validates: Requirements 2.1, 2.2, 2.3, 2.4**

### Property 3: Invalid line values are rejected

*For any* value outside the set {6, 7, 8, 9} (including non-integers), `classifyLine` throws a descriptive error.

**Validates: Requirements 2.5**

### Property 4: Six-cast positions are 1 through 6 in order

*For any* sequence of six cast lines, the assigned positions read bottom to top are exactly [1, 2, 3, 4, 5, 6].

**Validates: Requirements 3.2**

### Property 5: Pattern-to-King-Wen mapping is a bijection over all 64 patterns

*For all* 64 yin/yang patterns (enumerated exhaustively), `linesToKingWen` returns an integer in 1..64, distinct patterns return distinct numbers, and the full set of results equals {1, …, 64}.

**Validates: Requirements 4.1, 4.2, 4.3, 4.4**

### Property 6: Pattern/King-Wen round-trip is the identity

*For any* yin/yang pattern, converting it to a King Wen number and back to a pattern returns the original pattern.

**Validates: Requirements 4.6**

### Property 7: Mapping depends only on polarity, not on the changing flag

*For any* set of six lines, changing any subset of the lines' changing flags (without changing their polarity) leaves the resulting King Wen number unchanged, so Old_Yin and Young_Yin (and Old_Yang and Young_Yang) in the same position give the same number.

**Validates: Requirements 4.5**

### Property 8: Relating hexagram flips exactly the changing positions

*For any* Primary_Hexagram that has at least one changing line, the Relating_Hexagram has inverted polarity at exactly the positions of the changing lines and identical polarity at every other position; when all six lines change, the Relating_Hexagram pattern is the full inversion of the Primary pattern.

**Validates: Requirements 5.1, 5.3, 5.4**

### Property 9: Relating hexagram contains no changing line

*For any* Primary_Hexagram with at least one changing line, every line of the computed Relating_Hexagram has `changing` equal to false.

**Validates: Requirements 5.5**

### Property 10: No changing line yields no relating hexagram

*For any* Primary_Hexagram with no changing line, `relatingLines` returns null (so the Result_View shows only the Primary and the no-change note).

**Validates: Requirements 5.2**

### Property 11: Data file is consistent with the mapper

*For every* entry in the Hexagram_Data_File, the entry's line pattern maps (via `linesToKingWen`) to the entry's own King Wen number, and the file contains exactly 64 entries whose King Wen numbers are the set {1, …, 64} with no duplicates.

**Validates: Requirements 6.6, 7.3**

### Property 12: Reflection text inserts the user's question

*For any* question string and any hexagram template, `buildReflection` returns text that contains the question in place of the template placeholder and leaves no literal placeholder token behind.

**Validates: Requirements 9.2**

### Property 13: User text is rendered as plain text, never executed

*For any* question string (including strings containing HTML or script), rendering it into the Result_View or History_View via `textContent` produces a node whose text equals the input and which contains no injected child elements.

**Validates: Requirements 9.4, 14.4**

### Property 14: Cast enablement follows question content

*For any* question string, the Cast_Button is enabled if and only if the string contains at least one non-whitespace character.

**Validates: Requirements 10.1, 10.2**

### Property 15: Question input is capped at 500 characters

*For any* input string, the accepted question is at most 500 characters long.

**Validates: Requirements 10.3**

### Property 16: Results are independent of animation mode

*For any* random source, the cast lines and King Wen numbers computed with animations enabled are identical to those computed in Reduced_Motion_Mode.

**Validates: Requirements 13.3**

### Property 17: History is ordered newest to oldest

*For any* set of saved reading records, `readHistory` returns them ordered from newest to oldest by timestamp.

**Validates: Requirements 14.2**

### Property 18: History save/read round-trip preserves records

*For any* reading record, saving it and then reading history returns a record equal to the saved record.

**Validates: Requirements 14.3**

## Error Handling

| Situation | Handling | Requirement |
| --- | --- | --- |
| `classifyLine` receives a value outside {6,7,8,9} | Throw `RangeError` with a descriptive message | 2.5 |
| `linesToKingWen` receives other than six lines | Throw `RangeError` with a descriptive message | 4.8 |
| `hexagrams.json` fails to fetch or parse | `data-loader` rejects; `main.js` enters the `error` state, shows an English message, keeps Cast disabled | 7.4 |
| Dataset fails validation (wrong count, duplicate/missing King Wen, pattern mismatch) | `validateDataset` throws; same error state as above | 7.3, 7.4, 6.6 |
| A hexagram has no Judgment (`judgmentIsPlaceholder: true`) | Result_View renders the Placeholder_Text in place of the Judgment | 7.5, 8.3 |
| Meng quote rendering unavailable (`mengQuoteIsPlaceholder: true`) | Result_View renders the Placeholder_Text for the rendering | 10.8 |
| User question contains HTML/script | Inserted and rendered via `textContent`; shown literally, never executed | 9.4, 14.4 |
| localStorage unavailable or history data malformed | Casting flow completes without saving; History_View shows an English "history unavailable" message | 14.5, 14.6 |
| Web Speech API absent | Read_Aloud toggle hidden | 15.5 |

Errors in the P1 pure layer are thrown as standard `Error`/`RangeError` with descriptive English messages. Errors in the IO layer are caught by `main.js` and turned into user-visible English messages; they never leave the app in a half-cast state.

## Testing Strategy

### Dual approach

- **Property-based tests** (fast-check + Vitest) verify the universal properties above across many generated inputs. They cover the P1 pure logic (Requirements 1, 2, 4, 5), the data-file consistency check, the reflection insertion, the plain-text rendering safety, the question-enablement predicate, the reduced-motion result equivalence, and the history ordering/round-trip.
- **Example-based unit tests** verify specific scenarios, the four anchor mappings (Requirement 4.7), state-machine transitions (Requirement 3.1, 3.3, 3.4, 3.5), and UI rendering completeness (Requirements 5.6, 5.7, 11.1).
- **Edge-case tests** cover invalid line values (2.5), non-six-line input (4.8), and the 500-character cap (10.3).
- **Integration / smoke tests** (manual or lightweight) cover deployment constraints, responsive layout at 375px, dev-dependency-only packaging, and README content (Requirement 16).

PBT is appropriate here because the core modules are pure functions with large or well-defined input spaces and clear universal properties (classification, bijection, round-trips, invariants). PBT is **not** used for UI look-and-feel, animation timing, Web Speech side effects, content provenance/tone, or deployment configuration; those use example, mock-based, or manual checks.

### Property test configuration

- Framework: **Vitest**; property library: **fast-check**. Both are **development dependencies only**, with no runtime dependency (Requirement 16.3).
- Each property test runs a **minimum of 100 iterations** (`fc.assert(..., { numRuns: 100 })` or higher). Properties over the finite 64-pattern domain are enumerated exhaustively instead.
- Each property test is tagged with a comment in the form **`Feature: whispering-i-ching, Property {number}: {property_text}`** referencing the matching property above.
- Tests run in single-run (non-watch) mode via `vitest run` so CI starts no watcher (Requirement 6.7).

### Test-to-requirement mapping

| Test file | Covers |
| --- | --- |
| `tests/caster.test.js` | Properties 1–3 (Requirements 1, 2); injectable-source and distribution examples (1.4, 1.5) |
| `tests/hexagram-mapper.test.js` | Properties 4–10 (Requirements 3.2, 4, 5); anchor-mapping and non-six-line examples (4.7, 4.8) |
| `tests/data-file.test.js` | Property 11 (Requirements 6.6, 7.3); field-presence and citation examples (7.1, 7.2) |
| `tests/interpretation.test.js` | Properties 12–13 (Requirements 9.2, 9.4) |
| `tests/history-store.test.js` | Properties 17–18 (Requirements 14.2, 14.3); unavailable/malformed and clear examples (14.5–14.7) |
| UI-level tests (jsdom) | Properties 13–16 where they touch the DOM (Requirements 9.4, 10.1–10.3, 13.3, 14.4); rendering and annotation examples (Requirement 11) |

### Milestone-first test order

Because the Minimal Runnable Version does not depend on Judgment text, the P1 tests (`caster`, `hexagram-mapper`) and the data-file structural test are written and must pass first. Judgment-text spot-checks, reflection content review, and visual/reduced-motion checks follow after the minimal flow runs locally through the `Local_Preview_Command`.
