import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const python = existsSync('../.venv/Scripts/python.exe')
  ? '.venv\\Scripts\\python.exe'
  : '.venv/bin/python'

export default defineConfig({
  testDir: './tests',
  webServer: [
    {
      command: python + ' backend/manage.py migrate --noinput && ' +
        python + ' backend/manage.py runserver 127.0.0.1:8001 --noreload',
      cwd: '..',
      env: { DJANGO_DEBUG: '1', SQLITE_FILENAME: 'browser-test.sqlite3' },
      url: 'http://127.0.0.1:8001/api/auth/session/',
    },
    {
      command: 'npx --no-install vite preview --host 127.0.0.1 --port 5174 --strictPort',
      env: { LOCAL_API_URL: 'http://127.0.0.1:8001' },
      url: 'http://127.0.0.1:5174/',
    },
  ],
})
