import assert from 'node:assert/strict';
import { test } from 'node:test';
import standards from '../data/standards.json' with { type: 'json' };
import { suggestedEquipment } from '../lib/equipment-suggestions.ts';

test('all published standards have preparation suggestions within the request limits', () => {
  assert.equal(standards.length, 87);
  for (const { code } of standards) {
    const equipment = suggestedEquipment(code).split(',').map(item => item.trim());
    assert.ok(equipment.length <= 12 && equipment.every(item => item.length > 0 && item.length <= 100), code);
  }
  assert.match(suggestedEquipment('[9과02-01]'), /현미경/u);
  assert.match(suggestedEquipment('[9과07-04]'), /손전등/u);
  assert.equal(suggestedEquipment('unknown'), '');
});
