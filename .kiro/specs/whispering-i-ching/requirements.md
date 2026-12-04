# Requirements Document

## Introduction

The Whispering I Ching is a single-page static web application built with HTML, CSS, and JavaScript only. The application has no backend, needs no API key, and is deployable to GitHub Pages. The application is a reflection tool for people who feel torn or lost when making a decision. The user writes a question, casts a hexagram with a simulated three-coin method, and receives the hexagram's classical Judgment text (James Legge, 1882, public domain) together with a gentle, whisper-like reflection prompt. The reflection prompt helps the user pause and think. The application does not predict the future. The application also introduces Western users to the Zhouyi.

All user-facing text is in English. Chinese characters appear only as decoration and as hexagram names. The visual style follows the Chinese zhiguai (supernatural tale) aesthetic: candlelight, paper lanterns, cinnabar red, and old paper texture, with eerie effects built into the casting flow.

Priorities, from highest to lowest:

1. **P1 – Casting logic correctness**: coin toss, line values, line-to-hexagram mapping, changing lines, relating hexagram, and property-based tests (Requirements 1–5).
2. **P2 – Content and core flow**: hexagram data file, Judgment text sourcing, reflection module, question input, one-question-one-cast rule, result display, term annotations (Requirements 6–11).
3. **P3 – Visuals**: zhiguai styling, casting animations, reduced-motion support (Requirements 12–13).
4. **P4 – Implemented last**: reading history and read-aloud (Requirements 14–15).
5. **Project and deployment constraints** apply throughout (Requirement 16).

**First implementation milestone**: The first milestone is the Minimal_Runnable_Version. In this version the user enters a question, clicks "Cast" six times, and sees the correct King_Wen_Number and hexagram name. The Hexagram_Data_File may at first contain only names and line patterns, with the Placeholder_Text in place of every Judgment_Text. Work on Judgment_Text fetching, Reflection_Text, and visual effects starts only after the Minimal_Runnable_Version runs locally through the Local_Preview_Command (Requirement 16).

## Glossary

- **App**: The Whispering I Ching single-page static web application as a whole.
- **Caster**: The module that simulates coin tosses and produces Line_Values.
- **Hexagram_Mapper**: The module that converts a sequence of six Lines into a King Wen sequence number.
- **Hexagram_Data_File**: The separate JSON file that stores data for all 64 hexagrams.
- **Data_Preparer**: The developer or coding agent who fills the Hexagram_Data_File with content during development.
- **Data_Loader**: The module that reads and validates the Hexagram_Data_File.
- **Interpretation_Module**: The independent JavaScript module (for example `interpretation.js`) that produces the Reflection_Text for a cast.
- **Result_View**: The part of the UI that displays the Primary_Hexagram, the Relating_Hexagram, the Judgment texts, and the Reflection_Text.
- **Question_Input**: The text field where the user enters a question.
- **Cast_Button**: The UI button labeled "Cast" that triggers one coin toss.
- **New_Question_Button**: The UI button labeled "Ask a new question" that resets the App for a new question.
- **History_Store**: The module that saves and reads past readings in browser localStorage.
- **History_View**: The part of the UI that lists past readings.
- **Read_Aloud**: The optional feature that speaks text using the browser Web Speech API.
- **Annotation**: An info icon next to a term that shows an English explanation of the term on hover, click, or tap.
- **Coin_Toss**: One simulated toss of three coins, in which each coin shows heads (value 3) or tails (value 2).
- **Line_Value**: The sum of the three coin values of one Coin_Toss; one of 6, 7, 8, or 9.
- **Line** (yao): One of the six horizontal strokes of a hexagram, either yin (broken) or yang (solid).
- **Old_Yin**: A Line with Line_Value 6; a yin Line that is changing.
- **Young_Yang**: A Line with Line_Value 7; a yang Line that is not changing.
- **Young_Yin**: A Line with Line_Value 8; a yin Line that is not changing.
- **Old_Yang**: A Line with Line_Value 9; a yang Line that is changing.
- **Changing_Line**: A Line that is Old_Yin or Old_Yang.
- **Line_Position**: The position of a Line in a hexagram, numbered 1 (bottom) to 6 (top).
- **Primary_Hexagram** (ben gua): The hexagram formed by the six cast Lines, read bottom to top.
- **Relating_Hexagram** (zhi gua): The hexagram formed by inverting every Changing_Line of the Primary_Hexagram (Old_Yin becomes yang, Old_Yang becomes yin) and keeping every other Line unchanged.
- **King_Wen_Number**: The traditional King Wen sequence number of a hexagram, an integer from 1 to 64.
- **Judgment_Text**: The Judgment (tuan ci) of a hexagram from James Legge's 1882 translation in Sacred Books of the East, Volume 16.
- **Legge_Source**: The web pages under https://baharna.com/iching/legge/ (James Legge's 1882 translation, text as edited by Joseph F. Morales), the permitted source for Judgment_Text, approved by the user after the Reference_Edition could not be read with the Fetch URL tool. Only Legge's Judgment (Thwan) text is taken from the Legge_Source, with no editor notes or images.
- **Reference_Edition**: The web pages under https://sacred-texts.com/ich/index.htm, recorded as the reference edition of Legge's translation but not used as a source of copied text.
- **Legge_Romanization**: The hexagram name in Legge's original romanization (for example "Khien").
- **Placeholder_Text**: A fixed English notice displayed in place of a Judgment_Text that is not available in the Hexagram_Data_File.
- **Reflection_Text**: An original English reflection prompt for a hexagram, written for this project, with the user's question inserted through a template.
- **Seal_Stamp**: A small cinnabar-red seal graphic that marks a Changing_Line.
- **Reduced_Motion_Mode**: The state in which the user's operating system or browser reports `prefers-reduced-motion: reduce`.
- **Casting_Session**: The period from the first Coin_Toss for a question until the user activates the New_Question_Button.
- **Meng_Quote**: The Chinese text "初筮告，再三瀆，瀆則不告" from the Judgment of Hexagram 4 (Meng).
- **Meng_Quote_Rendering**: The English rendering of the Meng_Quote, taken from Legge's own 1882 translation of the Hexagram 4 Judgment on the Legge_Source.
- **Local_Preview_Command**: A single documented command (for example `npx serve .` or a Vite preview command) that serves the App over HTTP on the developer's machine.
- **Minimal_Runnable_Version**: The first implementation milestone, defined in the Introduction, in which a question and six casts produce the correct King_Wen_Number and hexagram name.
- **Viewport_Width**: The width of the browser viewport in CSS pixels.

## Requirements

### Requirement 1: Coin Toss Simulation (P1)

**User Story:** As a user, I want each cast to simulate tossing three coins, so that every line is produced by the traditional coin method.

#### Acceptance Criteria

1. WHEN a Coin_Toss is performed, THE Caster SHALL produce three coin results, each of which is either heads with value 3 or tails with value 2.
2. WHEN a Coin_Toss is performed, THE Caster SHALL set the Line_Value to the sum of the three coin values.
3. THE Caster SHALL produce only Line_Values in the set {6, 7, 8, 9}.
4. THE Caster SHALL give each coin an equal probability of heads and tails, independent of the other coins.
5. THE Caster SHALL accept an injectable random source, so that tests can supply deterministic coin results.

### Requirement 2: Line Classification (P1)

**User Story:** As a user, I want each line value to be classified correctly, so that the hexagram reflects the traditional meaning of the numbers.

#### Acceptance Criteria

1. WHEN the Line_Value is 6, THE Caster SHALL classify the Line as Old_Yin, which is yin and changing.
2. WHEN the Line_Value is 7, THE Caster SHALL classify the Line as Young_Yang, which is yang and not changing.
3. WHEN the Line_Value is 8, THE Caster SHALL classify the Line as Young_Yin, which is yin and not changing.
4. WHEN the Line_Value is 9, THE Caster SHALL classify the Line as Old_Yang, which is yang and changing.
5. IF a value outside the set {6, 7, 8, 9} is passed for classification, THEN THE Caster SHALL reject the value with a descriptive error.

### Requirement 3: Six-Cast Sequence (P1)

**User Story:** As a user, I want to click "Cast" six times to build my hexagram from bottom to top, so that I take part in each step of the reading.

#### Acceptance Criteria

1. WHEN the user activates the Cast_Button, THE App SHALL perform exactly one Coin_Toss and add the resulting Line at the next Line_Position.
2. THE App SHALL assign the first Line to Line_Position 1 (bottom) and each subsequent Line to the next higher Line_Position, ending at Line_Position 6 (top).
3. WHEN the sixth Line has been added, THE App SHALL disable the Cast_Button and show the Result_View.
4. WHILE fewer than six Lines have been cast, THE App SHALL display the number of Lines cast so far out of six.
5. WHILE a Casting_Session is in progress, THE App SHALL keep the Question_Input read-only.

### Requirement 4: Line-to-Hexagram Mapping (P1)

**User Story:** As a user, I want my six lines mapped to the correct hexagram, so that the reading I receive is faithful to the Zhouyi.

#### Acceptance Criteria

1. WHEN six Lines are provided, THE Hexagram_Mapper SHALL return the King_Wen_Number of the hexagram whose yin and yang pattern, read from Line_Position 1 to Line_Position 6, matches the six Lines.
2. THE Hexagram_Mapper SHALL map each of the 64 possible yin and yang patterns to exactly one King_Wen_Number in the range 1 to 64.
3. THE Hexagram_Mapper SHALL map distinct yin and yang patterns to distinct King_Wen_Numbers, so that no two patterns share a King_Wen_Number.
4. THE Hexagram_Mapper SHALL make every King_Wen_Number from 1 to 64 reachable from at least one yin and yang pattern.
5. THE Hexagram_Mapper SHALL return the same King_Wen_Number for an Old_Yin Line as for a Young_Yin Line in the same Line_Position, and the same King_Wen_Number for an Old_Yang Line as for a Young_Yang Line in the same Line_Position.
6. WHEN the King_Wen_Number for a yin and yang pattern is looked up and the pattern for that King_Wen_Number is then looked up, THE Hexagram_Mapper SHALL return the original yin and yang pattern (round-trip property).
7. THE Hexagram_Mapper SHALL map the all-yang pattern to King_Wen_Number 1 (Qian), the all-yin pattern to King_Wen_Number 2 (Kun), the pattern yang at Line_Position 1 and 4 with yin elsewhere to King_Wen_Number 51 (Zhen), and the pattern with yin at Line_Position 1 and 4 and yang elsewhere to King_Wen_Number 57 (Xun).
8. IF the input to the Hexagram_Mapper contains a number of Lines other than six, THEN THE Hexagram_Mapper SHALL reject the input with a descriptive error.

### Requirement 5: Changing Lines and Relating Hexagram (P1)

**User Story:** As a user, I want changing lines to be marked and the relating hexagram shown, so that I can see how my situation may move.

#### Acceptance Criteria

1. WHEN the Primary_Hexagram contains one or more Changing_Lines, THE Hexagram_Mapper SHALL compute the Relating_Hexagram by inverting every Changing_Line and keeping every other Line unchanged.
2. WHEN the Primary_Hexagram contains no Changing_Line, THE Result_View SHALL show only the Primary_Hexagram and a short English note that no lines are changing.
3. THE Hexagram_Mapper SHALL produce a Relating_Hexagram that differs from the Primary_Hexagram in exactly the Line_Positions of the Changing_Lines.
4. WHEN all six Lines are Changing_Lines, THE Hexagram_Mapper SHALL produce a Relating_Hexagram whose yin and yang pattern is the full inversion of the Primary_Hexagram pattern.
5. WHEN the Relating_Hexagram is computed, THE Hexagram_Mapper SHALL return Lines that contain no Changing_Line.
6. THE Result_View SHALL mark each Changing_Line of the Primary_Hexagram with a Seal_Stamp.
7. WHEN a Relating_Hexagram exists, THE Result_View SHALL display the King_Wen_Number, Chinese name, pinyin, English name, and Judgment_Text of the Relating_Hexagram.

### Requirement 6: Property-Based Test Coverage (P1)

**User Story:** As a developer, I want the casting logic covered by property-based tests, so that mapping errors are caught before release.

#### Acceptance Criteria

1. THE App SHALL include property-based tests, written with fast-check and run with Vitest, for Requirements 1, 2, 4, and 5.
2. THE App SHALL include a property-based test that every generated sequence of six Line_Values maps to exactly one King_Wen_Number in the range 1 to 64.
3. THE App SHALL include a test that enumerates all 64 yin and yang patterns and checks that the resulting King_Wen_Numbers are exactly the set 1 to 64 with no duplicates.
4. THE App SHALL include a property-based test of the round-trip property in Requirement 4.6.
5. THE App SHALL include a property-based test that the Relating_Hexagram differs from the Primary_Hexagram exactly at the Changing_Line positions.
6. THE App SHALL include a test that the Hexagram_Data_File contains exactly 64 entries whose King_Wen_Numbers are 1 to 64 and whose line patterns agree with the Hexagram_Mapper.
7. WHEN the test command is run in single-run mode, THE App SHALL run all tests without starting a watcher.

### Requirement 7: Hexagram Data File (P2)

**User Story:** As a developer, I want hexagram data in a separate JSON file, so that content can be reviewed and corrected without changing code.

#### Acceptance Criteria

1. THE Hexagram_Data_File SHALL store, for each of the 64 hexagrams, the King_Wen_Number, the line pattern, the Chinese name, the standard pinyin with tone marks, the Legge_Romanization, the English name, the Judgment_Text, and the Reflection_Text template.
2. THE Hexagram_Data_File SHALL include a source citation for the Judgment_Text that names James Legge, The I Ching, Sacred Books of the East Volume 16 (1882), the Legge_Source URL https://baharna.com/iching/legge/ with the editor credit Joseph F. Morales, and the Reference_Edition URL https://sacred-texts.com/ich/index.htm.
3. WHEN the App starts, THE Data_Loader SHALL load the Hexagram_Data_File and check that the file contains 64 entries with unique King_Wen_Numbers from 1 to 64.
4. IF the Hexagram_Data_File fails to load or fails validation, THEN THE App SHALL show an English error message and keep the Cast_Button disabled.
5. IF a hexagram entry has no Judgment_Text, THEN THE Result_View SHALL display the Placeholder_Text in place of the Judgment_Text.

### Requirement 8: Judgment Text Sourcing (P2)

**User Story:** As a user, I want the Judgment text to be the real Legge translation, so that I can trust what I read.

#### Acceptance Criteria

1. THE Hexagram_Data_File SHALL contain only Judgment_Text taken from the Legge_Source.
2. THE Hexagram_Data_File SHALL contain only the Judgment portion of each hexagram from the Legge_Source and exclude the line statements, the commentary, and all images of the Legge_Source.
3. IF the Legge_Source cannot be fetched for a hexagram, THEN THE Data_Preparer SHALL store the Placeholder_Text for that hexagram and report the failure to the user, with no Judgment_Text written from memory.
4. WHEN the Judgment_Text has been filled in, THE Data_Preparer SHALL spot-check at least five hexagrams, including King_Wen_Numbers 1, 2, and 4, against the Legge_Source and report the result to the user.
5. THE App README SHALL cite the Legge_Source with author, title, volume, year, URL, and public-domain status.

### Requirement 9: Reflection Interpretation Module (P2)

**User Story:** As a user, I want a gentle reflection prompt that relates to my question, so that the reading helps me think instead of telling me my future.

#### Acceptance Criteria

1. THE Hexagram_Data_File SHALL contain one original English Reflection_Text template for each of the 64 hexagrams, written for this project.
2. WHEN a cast is complete, THE Interpretation_Module SHALL return a Reflection_Text built from the Primary_Hexagram template with the user's question inserted at the template placeholder.
3. THE Interpretation_Module SHALL expose a single function that takes the question, the Primary_Hexagram, and the Relating_Hexagram and returns the Reflection_Text, so that the implementation can be replaced by an LLM call without changing callers.
4. THE Interpretation_Module SHALL insert the user's question as plain text, so that HTML or script in the question is displayed literally and is not executed.
5. THE Reflection_Text templates SHALL use the form of questions and invitations to reflect, and SHALL contain no statements that predict future events.
6. THE Result_View SHALL display a short English note that the reading is a prompt for reflection and not a prediction.

### Requirement 10: Question Input and One-Question-One-Cast Rule (P2)

**User Story:** As a user, I want to focus on one sincere question per reading, so that the practice keeps its traditional spirit.

#### Acceptance Criteria

1. WHILE the Question_Input is empty or contains only whitespace, THE App SHALL keep the Cast_Button disabled.
2. WHEN the Question_Input contains at least one non-whitespace character, THE App SHALL enable the Cast_Button.
3. THE App SHALL limit the Question_Input to 500 characters.
4. WHEN the Result_View is shown, THE App SHALL show the New_Question_Button and provide no control to recast the same question.
5. WHEN the Result_View is shown, THE App SHALL display the Meng_Quote together with the Meng_Quote_Rendering and a short plain-English explanation that asking the same question again dulls the answer.
6. WHEN the user activates the New_Question_Button, THE App SHALL clear the Question_Input, the cast Lines, and the Result_View, and end the Casting_Session.
7. THE Data_Preparer SHALL take the Meng_Quote_Rendering verbatim from the Hexagram 4 Judgment page of the Legge_Source, with no wording written from memory.
8. IF the Legge_Source cannot be fetched for the Meng_Quote_Rendering, THEN THE Data_Preparer SHALL store the Placeholder_Text in place of the Meng_Quote_Rendering and report the failure to the user.

### Requirement 11: Result Display and Term Annotations (P2)

**User Story:** As a Western user new to the Zhouyi, I want the hexagram and its terms explained in English, so that I can understand the reading.

#### Acceptance Criteria

1. WHEN a cast is complete, THE Result_View SHALL display the user's question, and the King_Wen_Number, Chinese name, pinyin, English name, and Judgment_Text of the Primary_Hexagram, and the Reflection_Text.
2. THE Result_View SHALL draw each hexagram as six Lines from Line_Position 1 at the bottom to Line_Position 6 at the top, with yang Lines solid and yin Lines broken.
3. THE App SHALL display all instructions, labels, and explanations in English, with Chinese characters used only for hexagram names, the Meng quote, and decoration.
4. THE App SHALL show an Annotation next to each of the terms line (yao), old yin, old yang, changing line, and relating hexagram.
5. WHEN the user hovers over, clicks, or taps an Annotation, THE App SHALL show the English explanation of the term.
6. WHEN the user moves keyboard focus to an Annotation, THE App SHALL show the English explanation of the term.
7. WHEN the user clicks or taps outside an open Annotation explanation, or presses the Escape key, THE App SHALL close the explanation.
8. THE App SHALL use Traditional Chinese characters for all Chinese characters displayed by the App and stored in the Hexagram_Data_File.

### Requirement 12: Zhiguai Visual Style (P3)

**User Story:** As a user, I want an atmosphere of candlelight and old paper, so that the reading feels quiet and eerie in a Chinese way.

#### Acceptance Criteria

1. THE App SHALL use a visual style built from candlelight, paper lanterns, cinnabar red, and old paper texture.
2. THE App SHALL exclude Western Halloween imagery, including pumpkins, bats, witches, and skeletons.
3. WHEN the user activates the Cast_Button, THE App SHALL play a candle-flame flicker animation.
4. WHEN a Coin_Toss is performed, THE App SHALL play an animation of three coins falling and landing on their cast faces.
5. WHEN a Coin_Toss animation ends, THE App SHALL reveal the new Line at its Line_Position with a fade-in animation.
6. WHILE a Coin_Toss animation is playing, THE App SHALL keep the Cast_Button disabled.
7. THE App SHALL complete each Coin_Toss animation sequence within 2 seconds.
8. THE App SHALL use only original or openly licensed visual assets, and no images from the Legge_Source.

### Requirement 13: Reduced Motion Support (P3)

**User Story:** As a user who is sensitive to motion, I want animations turned off, so that I can use the App comfortably.

#### Acceptance Criteria

1. WHILE Reduced_Motion_Mode is active, THE App SHALL disable the candle-flame flicker, the coin-fall animation, the Line fade-in, and all other decorative animations.
2. WHILE Reduced_Motion_Mode is active, THE App SHALL display each new Line and the coin results immediately after each Coin_Toss.
3. WHILE Reduced_Motion_Mode is active, THE App SHALL keep the casting logic and results identical to those produced with animations enabled.

### Requirement 14: Reading History (P4, implemented last)

> Deferred: skipped by user decision; not implemented in this version.

**User Story:** As a returning user, I want to see my past readings, so that I can reflect on how my questions have changed.

#### Acceptance Criteria

1. WHEN a cast is complete, THE History_Store SHALL save a record containing the question, the date and time, the Primary_Hexagram King_Wen_Number and English name, and the Relating_Hexagram King_Wen_Number and English name when a Relating_Hexagram exists.
2. WHEN the user opens the History_View, THE History_View SHALL list saved records from newest to oldest.
3. WHEN a record is saved and the History_Store is then read, THE History_Store SHALL return a record equal to the saved record (round-trip property).
4. THE History_View SHALL display each question as plain text, so that HTML or script in a stored question is not executed.
5. IF localStorage is unavailable or the stored history data is malformed, THEN THE App SHALL complete the casting flow without saving a record.
6. IF localStorage is unavailable or the stored history data is malformed, THEN THE History_View SHALL show an English message that history is unavailable.
7. WHEN the user confirms a clear-history action in the History_View, THE History_Store SHALL delete all saved records.

### Requirement 15: Read-Aloud (P4, lowest priority, implemented last)

Not implemented: removed by user decision.

**User Story:** As a user, I want the option to hear the hexagram's name and Judgment read slowly, so that the reading feels like a whisper.

#### Acceptance Criteria

1. THE App SHALL provide a Read_Aloud toggle in the UI that is off by default.
2. WHERE Read_Aloud is enabled, WHEN the Result_View is shown, THE Read_Aloud SHALL speak only the Primary_Hexagram's King_Wen_Number in words, pinyin, English name, and Judgment_Text (for example "Hexagram forty-two, Yì, Increase." followed by the Judgment), using the Web Speech API.
3. WHERE Read_Aloud is enabled, THE Read_Aloud SHALL use a speech rate of 0.8 and a pitch of 0.8.
4. WHEN the user turns the Read_Aloud toggle off or activates the New_Question_Button, THE Read_Aloud SHALL stop any speech in progress.
5. IF the browser does not support the Web Speech API, THEN THE App SHALL hide the Read_Aloud toggle.

### Requirement 16: Project and Deployment Constraints

**User Story:** As the project owner, I want a simple static project, so that it can be hosted on GitHub Pages without a server.

#### Acceptance Criteria

1. THE App SHALL consist only of static HTML, CSS, JavaScript, JSON, and asset files that run in a browser with no backend and no API key.
2. THE App SHALL run correctly when served from a GitHub Pages project subpath.
3. THE App SHALL use fast-check and Vitest only as development dependencies, with no runtime dependency on either package.
4. THE repository .gitignore SHALL list node_modules and SHALL leave the .kiro directory tracked.
5. THE App SHALL contain English text in all source code, comments, README, and UI text, apart from the Chinese characters permitted by Requirement 11.3.
6. THE README SHALL describe the purpose of the App, how to run the tests, how to deploy to GitHub Pages, and the Judgment_Text source citation.
7. THE App SHALL provide a Local_Preview_Command that serves the App over HTTP, so that the Data_Loader can fetch the Hexagram_Data_File during local development.
8. THE README SHALL document the Local_Preview_Command and explain that opening index.html through a file:// URL fails because browsers block fetch requests for local files.
9. WHILE the Viewport_Width is 375 pixels or greater, THE App SHALL display all content with no horizontal scrolling in current versions of Chrome, Firefox, Safari, and Edge on mobile and desktop.
10. WHILE the Viewport_Width is 375 pixels or greater, THE App SHALL keep the Question_Input, the Cast_Button, the New_Question_Button, the hexagram drawings, and the Result_View text fully visible and usable without horizontal scrolling.
11. THE Minimal_Runnable_Version SHALL run locally through the Local_Preview_Command before implementation of Judgment_Text fetching, the Interpretation_Module, and the visual effects of Requirements 12 and 13 begins.
