// interpretation.js
// Pure Interpretation_Module: builds the Reflection_Text for a finished cast.
// This module uses no DOM or browser globals, so it runs under Node for tests.
//
// Plain-text contract
// The question is inserted as raw text. This module does no HTML escaping and
// no DOM work. The Result_View must render the returned string with
// `textContent` (never `innerHTML`), so any HTML or script in the question is
// shown literally and never executed.
//
// Replacing this module with an LLM implementation
// `buildReflection(question, primary, relating)` is the only export, and that
// signature is the stable interface. Today it is synchronous and returns a
// string. Callers should write `const text = await buildReflection(...)`:
// awaiting a plain string is harmless, so the same call site keeps working when
// the body is later replaced by an async LLM call that returns
// Promise<string>. To swap in an LLM:
//   1. Keep the same name and parameters, make the function `async`, and send
//      the question, the primary hexagram, and the relating hexagram (which
//      may be null) to the model.
//   2. Return the model's reply as a plain string. Keep the same plain-text
//      contract; the renderer still uses `textContent`.
//   3. Optionally fall back to the template path below if the call fails.

const PLACEHOLDER = '{{question}}';

/**
 * Build the Reflection_Text from the Primary_Hexagram template.
 * @param {string} question The user's question (raw text). It is trimmed.
 * @param {{ reflectionTemplate: string }} primary Primary hexagram data entry.
 * @param {object|null} relating Relating hexagram data entry, or null when no
 *   line changes. Unused by the template implementation; part of the interface
 *   so an LLM-backed implementation can use it.
 * @returns {string} The template with every `{{question}}` replaced by the question.
 */
// eslint-disable-next-line no-unused-vars
export function buildReflection(question, primary, relating = null) {
  if (typeof question !== 'string') {
    throw new TypeError('buildReflection expects question to be a string.');
  }
  if (!primary || typeof primary.reflectionTemplate !== 'string') {
    throw new TypeError('buildReflection expects primary.reflectionTemplate to be a string.');
  }
  const text = question.trim();
  // split/join inserts the question literally: no `$&`/`$1`/`$$` patterns are
  // interpreted, and a `{{question}}` inside the question is not re-expanded
  // because the replacement happens in a single pass over the template only.
  return primary.reflectionTemplate.split(PLACEHOLDER).join(text);
}
