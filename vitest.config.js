const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['spec/**/*.spec.ts'],
    setupFiles: ['spec/setup.ts']
  }
});
