import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:5178'

export default defineConfig({
  testMatch: 'demo.spec.ts',
  use: {
    baseURL,
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: 'npm run demo',
    cwd: '..',
    url: baseURL,
    reuseExistingServer: true,
  },
})
