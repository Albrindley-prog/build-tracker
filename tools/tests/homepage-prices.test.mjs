// The homepage must say Stock Control is £99 a month and must not sell it through the shared £32 Payment Link.
// Run: node --test tools/tests/homepage-prices.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = readFileSync(path.join(here, '..', '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const lines = html.split('\n');
const lineWith = s => lines.find(l => l.includes(s)) || '';

// the "Choose the software" pop-up only: the menus above it list the same tool names with other wording
const chooser = html.slice(html.indexOf('id="selectionModal"'), html.indexOf('<script', html.indexOf('id="selectionModal"')));

test('the sign-up list says Stock Control is £99/month (approx. $133) and no longer £32', () => {
  const line = chooser.split('\n').find(l => l.includes('<strong>Stock Control</strong><small>')) || '';
  assert.match(line, /Inventory & suppliers — £99\/month <span class="usd">\(approx\. \$133\)<\/span>/);
  assert.doesNotMatch(line, /£32/);
});

test('the Stock Control card has the tailored offer as plain text (the card is itself a link, so no links inside it)', () => {
  const start = html.indexOf('<a class="mkt-card tool-link" href="stock-control/index.html">');
  assert.ok(start > 0, 'Stock Control card not found');
  const card = html.slice(start, html.indexOf('</a>', start));
  assert.match(card, /From £300 a month/);
  assert.match(card, /info@build-tracker\.co\.uk/);
  assert.match(card, /07931 095631/);
  assert.doesNotMatch(card.replace(/^<a [^>]*>/, ''), /<a /, 'a link inside a link is not valid');
});

test('the pricing section carries the tailored offer with email and phone links', () => {
  const p = html.slice(html.indexOf('id="pricing"'));
  assert.match(p, /Stock Control is £99 a month/);
  assert.match(p, /From £300 a month/);
  assert.match(p, /href="mailto:info@build-tracker\.co\.uk"/);
  assert.match(p, /href="tel:07931095631"/);
});

test('no sentence still says all the main tools are £32', () => {
  assert.doesNotMatch(html, /Our main tools are £32 a month with a 30‑day free trial;/);
  assert.doesNotMatch(html, /Choose the tools you need — £32\/month each<\/li>/);
  assert.doesNotMatch(html, /Pay only £32\/month per tool <span[^>]*>\(approx\. \$43 USD\)<\/span> if you want to continue\./);
  assert.match(lineWith('"description": "Tools from £3.99 per month.'), /Stock Control £99/);
  assert.match(lineWith('Choose the tools you need'), /Stock Control is £99\/month/);
  assert.match(lineWith('Pay only £32/month per tool'), /Stock Control is £99\/month/);
  assert.match(lineWith('After that, £32 per month'), /Stock Control is £99/);
});

// The chooser code (the tool pages, openSelection, selectSoftware) is read out of the page and run with stand-ins for what it touches.
function loadChooser() {
  const m = html.match(/const TOOL_PAGES = \{[\s\S]*?function selectSoftware\([^)]*\)\s*\{[\s\S]*?\n\}/);
  assert.ok(m, 'chooser code (TOOL_PAGES ... selectSoftware) not found');
  const calls = { opened: [], closed: 0, alerts: [], paid: [], went: [] };
  const api = new Function('openModal', 'closeModal', 'alert', 'startPayment', 'location', `${m[0]}; return { openSelection, selectSoftware, TOOL_PAGES };`)(
    id => calls.opened.push(id), () => { calls.closed++; }, msg => calls.alerts.push(msg), name => calls.paid.push(name),
    { set href(v) { calls.went.push(v); } });
  return { ...api, calls };
}

const PAGES = {
  'Build Tracker': 'build-tracker/index.html',
  'Body Shop Pro': 'body-shop-pro/index.html',
  'Workshop Scheduler & Diary': 'workshop-scheduler-diary/index.html',
  'Electronics Repair': 'electronics-repair/index.html',
  'Stock Control': 'stock-control/index.html',
  'Purchase Order System': 'supplier-purchase-order-system/index.html',
  'Job Card & Workshop Log': 'job-card-workshop-log-system/index.html',
  'Quote Builder': 'quoting-tool/quotebuilder.html',
  'Workshop Tracker': 'https://bms-system.onrender.com',
};
const listed = [...chooser.matchAll(/selectSoftware\('([^']+)'\)/g)].map(m => m[1]);

test('every tool in the chooser has its own page, and the pages on this site exist', () => {
  assert.deepEqual([...listed].sort(), Object.keys(PAGES).sort());
  assert.deepEqual(loadChooser().TOOL_PAGES, PAGES);
  for (const page of Object.values(PAGES)) {
    if (!page.startsWith('https://')) assert.ok(existsSync(path.join(here, '..', '..', page)), `${page} is not in the site`);
  }
});

test('from a Start Trial button, choosing any tool opens its page: no price alert, no payment', () => {
  for (const name of listed) {
    const { openSelection, selectSoftware, calls } = loadChooser();
    openSelection();
    selectSoftware(name);
    assert.deepEqual(calls.went, [PAGES[name]], name);
    assert.deepEqual(calls.paid, [], name);
    assert.deepEqual(calls.alerts, [], name);
    assert.deepEqual(calls.opened, ['selectionModal'], name);
    assert.equal(calls.closed, 1, name);
  }
});

test('a name the chooser does not know never leads to payment from a Start Trial button', () => {
  const { openSelection, selectSoftware, calls } = loadChooser();
  openSelection();
  selectSoftware('Something New');
  assert.deepEqual(calls.paid, []);
  assert.deepEqual(calls.went, ['#features']);
});

test('from a Subscribe button, choosing a £32 tool still goes to payment as before', () => {
  const { openSelection, selectSoftware, calls } = loadChooser();
  openSelection('pay');
  selectSoftware('Quote Builder');
  assert.deepEqual(calls.paid, ['Quote Builder']);
  assert.match(calls.alerts[0], /£32\.00 per month/);
  assert.deepEqual(calls.went, []);
});

test('Stock Control never uses the £32 payment link, from either kind of button', () => {
  for (const mode of [undefined, 'pay']) {
    const { openSelection, selectSoftware, calls } = loadChooser();
    openSelection(mode);
    selectSoftware('Stock Control');
    assert.deepEqual(calls.went, ['stock-control/index.html']);
    assert.deepEqual(calls.paid, []);
    assert.deepEqual(calls.alerts, []);
  }
});

test('having used a Subscribe button does not make the next Start Trial ask for payment', () => {
  const { openSelection, selectSoftware, calls } = loadChooser();
  openSelection('pay');
  openSelection();
  selectSoftware('Quote Builder');
  assert.deepEqual(calls.paid, []);
  assert.deepEqual(calls.went, ['quoting-tool/quotebuilder.html']);
});

test('only the buttons that say Subscribe open the chooser for payment; the Trial buttons do not', () => {
  const buttons = [...html.matchAll(/<button[^>]*onclick="openSelection\(([^)]*)\)"[^>]*>([^<]*)</g)].map(m => ({ mode: m[1], text: m[2] }));
  assert.equal(buttons.length, 4, JSON.stringify(buttons));
  for (const { mode, text } of buttons) {
    if (/Subscribe/.test(text)) assert.equal(mode, "'pay'", text);
    else { assert.match(text, /Trial/); assert.equal(mode, '', text); }
  }
});

test('the shared Payment Link is still only opened from startPayment', () => {
  const uses = html.match(/buy\.stripe\.com\/[A-Za-z0-9]+/g) || [];
  assert.equal(uses.length, 1, 'expected the one Payment Link used by startPayment');
  assert.match(html, /async function startPayment[\s\S]*?buy\.stripe\.com/);
});

test('a paying Stock Control customer can manage and cancel from the dashboard, like every other paid tool', () => {
  const managed = html.match(/const MANAGED_PRODUCTS = \[([^\]]*)\];/);
  assert.ok(managed, 'MANAGED_PRODUCTS not found');
  assert.match(managed[1], /'stock-control'/, "'stock-control' must be in MANAGED_PRODUCTS (Manage button, Cancel list and the dashboard lock all read it)");
  assert.match(html, /'stock-control': 'Stock Control'/, 'the Cancel list needs a readable name for Stock Control');
  // the dashboard card (the second one: the first is the sales card higher up the page)
  const at = html.indexOf('<h3>Stock Control</h3>', html.indexOf('Your Dashboard</h2>'));
  assert.ok(at > 0, 'dashboard Stock Control card not found');
  const card = html.slice(at, html.indexOf('</div>', at));
  assert.match(card, /id="ms-btn-stock-control" class="mkt-btn mkt-btn-manage hidden" onclick="openBillingPortal\('stock-control'\)">Manage Subscription<\/button>/);
  assert.match(card, /<a href="stock-control\/index\.html" class="mkt-btn mkt-btn-blue">Open<\/a>/, 'Open stays');
});
