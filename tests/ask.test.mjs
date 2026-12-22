// Every term on the Ask page fills the blank with a question; each one must come back with a quote.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../js/career-engine.js';
import { quotes } from '../js/ask.js';

const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const data = JSON.parse(read('../data/career.json'));
const terms = [...read('../index.html').matchAll(/class="ask-term" data-q="([^"]*)"/g)].map(m => m[1].replace(/&amp;/g, '&'));

test('every Ask term returns a quote', () => {
  assert.ok(terms.length > 20, `found ${terms.length} terms`);
  assert.deepEqual(terms.filter(q => !quotes(E, data, q).length), []);
});

test('questions about leading people are answered', () => {
  for (const q of ['has he managed people?', 'leadership', 'people management']) assert.ok(quotes(E, data, q).length, q);
});

test('evidence comes before lists, one quote per case', () => {
  const kafka = quotes(E, data, 'Kafka');
  assert.match(kafka[0].quote, /^Paid for freshness/);
  // the case speaks once before anything else gets a second turn
  assert.notEqual(kafka[1]?.kind, 'case');
});
