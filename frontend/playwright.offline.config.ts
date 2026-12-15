import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: ['chat-controls.spec.ts', 'event-chat.spec.ts'],
  timeout: 20000,
})
