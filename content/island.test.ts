import { test } from 'node:test';
import assert from 'node:assert/strict';
import { floorsFor, islandPlan, spiral, stateAt } from './island.ts';
import { buildTimeline } from './timeline.ts';
import { DAY } from './units.ts';

const NOW = Date.UTC(2026, 8, 28);

test('spiral never puts two lots on the same plot', () => {
  const cells = spiral(40);
  const keys = new Set(cells.map((cell) => `${cell.gx},${cell.gz}`));
  assert.equal(keys.size, 40);
  assert.deepEqual(cells[0], { gx: 0, gz: 0 });
});

test('every non-rework span gets exactly one lot', () => {
  const spans = buildTimeline(NOW).filter((span) => span.kind !== 'rework');
  const plan = islandPlan(NOW);
  assert.equal(plan.lots.length, spans.length);
  assert.deepEqual(
    plan.lots.map((lot) => lot.id).sort(),
    spans.map((span) => span.id).sort()
  );
});

test('reworks become floors on their original building, not new lots', () => {
  const reworks = buildTimeline(NOW).filter((span) => span.kind === 'rework');
  const plan = islandPlan(NOW);
  const attached = plan.lots.reduce((total, lot) => total + lot.reworks.length, 0);
  assert.equal(attached, reworks.length);
});

test('nothing is built before it started or claims to finish in the future', () => {
  for (const lot of islandPlan(NOW).lots) {
    assert.ok(lot.builtBy > lot.start, lot.id);
    assert.ok(lot.builtBy <= Math.max(NOW, lot.start + 45 * DAY), lot.id);
  }
});

test('an unrecorded end does not grow into a tower', () => {
  assert.equal(floorsFor({ start: 0, end: 10 * 365 * DAY, unrecorded: true }), 4);
  assert.equal(floorsFor({ start: 0, end: DAY, unrecorded: false }), 2);
  assert.equal(floorsFor({ start: 0, end: 10 * 365 * DAY, unrecorded: false }), 12);
});

test('state follows the clock', () => {
  const lot = islandPlan(NOW).lots.find((entry) => entry.ongoing && entry.kind === 'project');
  assert.ok(lot, 'expected at least one ongoing project');
  assert.equal(stateAt(lot, lot.start - DAY), 'planned');
  assert.equal(stateAt(lot, lot.start + DAY), 'building');
});
