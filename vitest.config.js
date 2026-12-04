import { defineConfig } from 'vitest/config';

// Tests run in the default Node environment because the core logic is pure.
// DOM-level tests opt in to jsdom with a `// @vitest-environment jsdom`
// comment at the top of the test file.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    passWithNoTests: true,
  },
});
