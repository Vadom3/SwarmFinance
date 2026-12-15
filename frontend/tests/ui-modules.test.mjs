import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { test } from 'node:test'

const files = readdirSync('src', { recursive: true }).filter(file => file.endsWith('.tsx'))
const shared = file => file.startsWith('ui' + sep)
const read = file => readFileSync(join('src', file), 'utf8')

test('screens use shared form controls and dialogs', () => {
  for (const file of files.filter(file => !shared(file))) {
    const source = read(file)
    assert.doesNotMatch(source, /<(button|dialog|input|select)\b/, file)
    if (file !== join('chat', 'Composer.tsx')) assert.doesNotMatch(source, /<textarea\b/, file)
  }
})

test('views delegate requests and shared UI stays independent of screens', () => {
  for (const file of files) {
    const source = read(file)
    assert.doesNotMatch(source, /\bfetch\s*\(/, file)
    if (shared(file)) assert.doesNotMatch(source, /\bfrom\s+['"]\.\.\//, file)
  }
})
