// The owner does not want the website calling anything "secure" (7 December 2026): nothing can be promised to be.
// Checks every page and script a visitor receives, the chat helper's facts, and the script that builds the Stock Control
// page. Run: node --test tools/tests/no-secure-claims.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CLAIM = /\bsecure(ly)?\b/i;
// Not ours to word (vendor libraries), or never sent to a visitor.
const SKIP = new Set(['.git', 'node_modules', 'vendor', 'docs', 'tools']);

function served(dir = '') {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const file = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) return SKIP.has(entry.name) || entry.name.startsWith('_') ? [] : served(file);
    return /\.(html|js|ts)$/.test(entry.name) ? [file] : [];
  });
}

test('no page, script or chat helper fact calls anything secure', () => {
  const files = [...served(), 'tools/make-stock-control-website.mjs'];
  for (const needed of ['index.html', 'privacy.html', 'supabase/functions/ask-assistant/index.ts']) {
    assert.ok(files.includes(needed), `${needed} was not looked at`);
  }
  const found = files.flatMap(file => readFileSync(path.join(root, file), 'utf8').split('\n')
    .map((line, i) => (CLAIM.test(line) ? `${file}:${i + 1} ${line.trim().slice(0, 90)}` : null))
    .filter(Boolean));
  assert.deepEqual(found, []);
});
