const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30000,
  use: { baseURL: 'http://localhost:8092' },
  webServer: {
    command: 'npx @11ty/eleventy --quiet && python3 -m http.server 8092 -d _site',
    port: 8092,
    reuseExistingServer: !process.env.CI,
  },
});
