import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

export default defineConfig({
  root: path('.'),
  base: './',
  envDir: false,
  plugins: [react(), tailwindcss()],
  // ResearchStatus normally polls Django. The demo clock supplies each state.
  resolve: {
    alias: [{ find: /^\.\.\/useAttempt$/, replacement: path('replayAttempt.ts') }],
  },
  server: {
    host: '127.0.0.1',
    port: 5178,
    strictPort: true,
    fs: { allow: [path('..'), path('../../docs/demo/teleprompter.srt'),
      path('../../docs/demo/teleprompter-slow.srt'), path('../../docs/demo/closing-frame.png')] },
  },
})
