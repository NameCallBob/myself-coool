import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveEntries, matches } from './archive.ts';
import { PROJECTS } from './projects.ts';

const NOW = Date.UTC(2026, 8, 26);

test('every project gets exactly one card, numbered from 1 without gaps', () => {
  const entries = archiveEntries(NOW);
  assert.equal(entries.length, PROJECTS.length);
  assert.deepEqual(entries.map((e) => e.no), entries.map((_, i) => i + 1));
});

test('numbers follow start date and undated work sorts last', () => {
  const entries = archiveEntries(NOW);
  const dated = entries.filter((e) => e.start !== null);
  for (let i = 1; i < dated.length; i++) assert.ok(dated[i].start! >= dated[i - 1].start!);
  const firstUndated = entries.findIndex((e) => e.start === null);
  if (firstUndated >= 0) assert.ok(entries.slice(firstUndated).every((e) => e.start === null));
});

test('search is case-insensitive and needs every word', () => {
  const [entry] = archiveEntries(NOW);
  assert.ok(matches(entry, '', 'zh'));
  assert.ok(matches(entry, entry.stack[0].toLowerCase(), 'zh'));
  assert.ok(!matches(entry, 'zzzz-no-such-word', 'zh'));
});
