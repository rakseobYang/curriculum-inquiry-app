import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inquiryExample, isInquiryDirection, plotPoints, validClip } from '../lib/inquiry-activities.ts';

test('activity directions and examples use known modes', () => {
  assert.ok(isInquiryDirection('graph'));
  assert.ok(isInquiryDirection('video'));
  assert.equal(isInquiryDirection('unknown'), false);
  assert.notEqual(inquiryExample('[9과19-01]', 'graph'), inquiryExample('[9과19-01]', 'video'));
  assert.equal(inquiryExample('[9과99-99]', 'video'), undefined);
});

test('graph scales real coordinates and centres a constant series', () => {
  assert.deepEqual(plotPoints([{ x: -2, y: 0 }, { x: 2, y: 10 }]), [{ x: 48, y: 144 }, { x: 304, y: 36 }]);
  assert.deepEqual(plotPoints([{ x: 4, y: 2 }]), [{ x: 176, y: 90 }]);
  assert.deepEqual(plotPoints([]), []);
});

test('clip length and timeline bounds are enforced', () => {
  assert.ok(validClip(1, 3, 10));
  for (const pair of [[-1, 3], [3, 2], [0, 0.1], [0, 31], [1, Infinity]]) {
    assert.equal(validClip(pair[0], pair[1], 40), false);
  }
  assert.equal(validClip(0, 2, 1), false);
});
