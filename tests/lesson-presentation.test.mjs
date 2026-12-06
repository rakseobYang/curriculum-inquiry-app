import assert from 'node:assert/strict';
import { test } from 'node:test';
import { slideLines } from '../lib/lesson-presentation.ts';

test('blank lesson text is flagged for teacher completion', () => {
  assert.deepEqual(slideLines('  '), ['교사 보완 필요']);
});

test('long Korean text is preserved across readable lines', () => {
  const content = '관측기록자료'.repeat(80);
  const lines = slideLines(content);
  assert.equal(lines.join(''), content);
  assert.ok(lines.every(line => Array.from(line).length <= 20));
});
