// Build Tracker Cloud is not on sale until the Cyber Essentials certificate arrives (7 December 2026): the site must say so,
// with no price and no free trial for it, and must not say tools start below what is actually on sale.
// Delete or change this file when Cloud goes back on sale.
// Run: node --test tools/tests/cloud-not-on-sale.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = file => readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html');

// From an element's opening tag to the next one of the same kind.
function block(opening, containing) {
  const at = html.indexOf(containing);
  assert.ok(at > 0, `${containing} not found`);
  const start = html.lastIndexOf(opening, at);
  const next = html.indexOf(opening, at);
  assert.ok(start > 0 && next > at, `${opening} around ${containing} not found`);
  return html.slice(start, next);
}

test('the Cloud card says it is not on sale, with no price, no trial and no button to try it', () => {
  const card = block('<div class="mkt-card addon-card">', '<h3>Build Tracker Cloud</h3>');
  assert.match(card, /Not on sale just now/i);
  assert.doesNotMatch(card, /£/);
  assert.doesNotMatch(card, /trial/i);
  assert.doesNotMatch(card, /<a |<button/);
});

test('the price list shows Cloud as not on sale, with no price and no trial', () => {
  const line = html.split('\n').find(l => l.includes('<li><div><strong>Build Tracker Cloud</strong>')) || '';
  assert.match(line, /<small>Not on sale just now<\/small>/);
  assert.doesNotMatch(line, /£|trial|ap-price/i);
});

test('the signed-in dashboard card shows no Cloud price, and keeps its Open button', () => {
  const card = block('<div class="dashboard-card">', '<h3>Cloud Storage</h3>');
  assert.match(card, /<p>File storage · not on sale just now<\/p>/);
  assert.doesNotMatch(card, /£/);
  assert.match(card, />Open<\/a>/);
});

test('nothing says tools start below £9.99, the cheapest on sale', () => {
  assert.doesNotMatch(html, /3\.99/);
  const claims = html.match(/from £\d+\.\d\d/gi) || [];
  assert.ok(claims.length >= 5, `expected the "from" price claims, found ${claims.length}`);
  for (const claim of claims) assert.match(claim, /£9\.99$/);
  assert.doesNotMatch(html, /some are shorter than 30 days/);
});

test('the Cloud video is not shown: it offers 14 days free from £3.99 and says "secure"', () => {
  assert.doesNotMatch(read('videos.html'), /build-tracker-cloud\.(mp4|jpg)/);
  assert.match(read('videos.html'), /videos\/build-tracker\.mp4/); // the other video in that section stays
});

test('no wording about Cloud calls it secure (the owner removed the word on 7 December)', () => {
  const helper = read('supabase/functions/ask-assistant/index.ts').split('\n').find(l => l.startsWith('- Build Tracker Cloud:')) || '';
  const parts = [block('<div class="mkt-card addon-card">', '<h3>Build Tracker Cloud</h3>').replace(/<svg.*<\/svg>/, ''),
    block('<div class="dashboard-card">', '<h3>Cloud Storage</h3>'), helper];
  for (const part of parts) {
    assert.ok(part, 'a piece of Cloud wording was not found');
    assert.doesNotMatch(part, /secur/i);
  }
});

test('the website chat helper is told the same', () => {
  const knows = read('supabase/functions/ask-assistant/index.ts');
  const line = knows.split('\n').find(l => l.startsWith('- Build Tracker Cloud:')) || '';
  assert.match(line, /not on sale just now/i);
  assert.match(line, /no free trial/i);
  assert.doesNotMatch(line, /pounds|14-day/i);
  assert.doesNotMatch(knows, /3\.99/);
});
