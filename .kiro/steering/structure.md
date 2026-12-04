---
inclusion: always
---

# Structure: The Whispering I Ching

```
whispering-i-ching/
├── index.html              Single page: header, question card, casting card, result area; loads styles/main.css and src/main.js
├── styles/
│   └── main.css            All styling: zhiguai theme, paper cards, candle, coins, hexagram lines, seal stamp, annotations, responsive layout, reduced-motion rules
├── src/
│   ├── caster.js           Pure. tossCoins, classifyLine (6/7/8/9 → Old_Yin/Young_Yang/Young_Yin/Old_Yang), castLine; injectable randomSource
│   ├── hexagram-mapper.js  Pure. King Wen table derived from the 8×8 trigram matrix; patternToKey, keyToPattern, linesToKingWen, kingWenToPattern, relatingLines, appendLine
│   ├── question-rules.js   Pure. MAX_QUESTION_LENGTH (500), canCast, clampQuestion
│   ├── interpretation.js   Pure. buildReflection(question, primary, relating): fills the {{question}} placeholder of the primary hexagram's template
│   ├── data-loader.js      validateDataset (pure validation of the 64 entries) and loadHexagrams (fetches ./data/hexagrams.json)
│   ├── result-view.js      DOM. drawHexagram, createSealStamp, renderResult, renderMengBlock, renderReflectionBlock, clearResult; placeholder and note texts
│   ├── annotations.js      DOM. Info-icon term explanations (hover, click, tap, focus; Escape and outside click close); TERM_EXPLANATIONS
│   ├── animations.js       DOM. playCast (candle flicker, coin fall, line fade-in), CAST_TIMING / TOTAL_CAST_MS, prefersReducedMotion
│   └── main.js             Entry point. initApp wires the question input, Cast and New Question buttons, casting session state, data loading, and the result view
├── data/
│   └── hexagrams.json      source citation, mengQuote, mengQuoteRendering, and 64 hexagram entries (kingWen, pattern, chineseName, pinyin, leggeRomanization, englishName, judgment, reflectionTemplate, placeholder flags)
├── assets/
│   ├── background.webp     Night-study background scene
│   ├── coin-heads.webp     Coin face (heads, value 3)
│   ├── coin-tails.webp     Coin face (tails, value 2)
│   ├── paper-texture.webp  Old paper texture for cards
│   ├── ink-mountains.webp  Ink-wash mountains decoration
│   ├── fret-frame.svg      Original fret corner ornament
│   └── *.png               Original source images (git-ignored; input to scripts/prepare-images.mjs)
├── scripts/
│   └── prepare-images.mjs  Dev-only: converts assets/*.png to the WebP files with sharp (installed outside the project)
├── tests/
│   ├── hexagram-mapper.test.js  Property and anchor tests for caster + mapper: cast positions, bijection, round trip, polarity-only, relating hexagram
│   ├── data-file.test.js        Data file consistency with the mapper; reflection template validation
│   └── result-view.test.js      jsdom tests: Meng block, reflection block, term annotations, popover layer, hexagram placeholders
├── .kiro/
│   ├── specs/whispering-i-ching/  requirements.md, design.md, tasks.md (the spec for this App)
│   ├── steering/                  product.md, tech.md, structure.md (always-included agent guidance)
│   └── hooks/                     Agent hooks (for example running tests when source or data files are saved)
├── vitest.config.js        Vitest config: Node environment, tests/**/*.test.js
├── package.json            Scripts: test (vitest run), preview (npx serve .); dev dependencies only
├── README.md               Purpose, sources and credits (Legge citation, image credits)
├── LICENSE                 MIT
└── .gitignore              node_modules/, assets/*.png, OS junk files
```

## Rules

- `.kiro/` must stay tracked in git (specs, steering, hooks). Never add it to `.gitignore`.
- `node_modules/` and `assets/*.png` are git-ignored. The App references only the `.webp` and `.svg` assets.
- Keep pure logic in the pure modules listed above and DOM code in the DOM modules. New pure logic gets tests in `tests/`.
- Hexagram content lives only in `data/hexagrams.json`, not in code.
- Empty `.gitkeep` files in `assets/`, `data/`, `src/`, `styles/`, and `tests/` are leftovers from scaffolding and can be ignored.
