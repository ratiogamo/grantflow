const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  workers: 1,
  use: { baseURL: process.env.GRANTFLOW_TEST_URL || 'http://127.0.0.1:8899' },
  webServer: process.env.GRANTFLOW_TEST_URL ? undefined : {
    command: 'node server.js',
    env: { HOST: '127.0.0.1', PORT: '8899', PUBLIC_ORIGIN: 'http://127.0.0.1:8899', GRANTFLOW_USERNAME: 'test-account', GRANTFLOW_PASSWORD: 'test-only-password', GRANTFLOW_PIN: '432198' },
    url: 'http://127.0.0.1:8899',
    reuseExistingServer: false,
  },
});
