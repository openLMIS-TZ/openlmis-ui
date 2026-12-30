import { expect, it } from 'vitest';
import { listedLevel, openedZones, zonePath } from '@/features/buq/lib/national-zones';

const TREE = { tz: { moshi: { manyara: ['hanang', 'mbulu'], arusha: [] }, empty: {} } };

it('finds a zone at every level', () => {
  expect(zonePath(TREE, 'tz')).toEqual(['tz']);
  expect(zonePath(TREE, 'mbulu')).toEqual(['tz', 'moshi', 'manyara', 'mbulu']);
  expect(zonePath(TREE, 'gone')).toEqual([]);
});

it.each([
  ['tz', 'regions'],
  ['moshi', 'regions'],
  ['manyara', 'districts'],
  ['hanang', 'facilities'],
  ['arusha', 'facilities'],
  ['empty', 'facilities'],
])('lists under %s its %s', (id, level) => {
  expect(listedLevel(TREE, id)).toBe(level);
});

it('keeps the way from the searched zone to the opened one, ignoring a zone outside it', () => {
  expect(openedZones(TREE, 'moshi', 'hanang')).toEqual(['moshi', 'manyara', 'hanang']);
  expect(openedZones(TREE, 'tz')).toEqual(['tz']);
  expect(openedZones(TREE, 'arusha', 'hanang')).toEqual(['arusha']);
});
