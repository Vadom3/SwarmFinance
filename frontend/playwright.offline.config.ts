import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: ['chat-controls.spec.ts', 'event-chat.spec.ts', 'wallet.spec.ts', 'metamask.spec.ts'],
  workers: 2,
  timeout: 20000,
})
