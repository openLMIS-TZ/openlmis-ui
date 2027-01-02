import { expect, it } from 'vitest';
import { memberPage } from '@/features/buq-specializations/lib/search';

const rows = [
  { id: '1', code: 'B2', name: 'Alpha' },
  { id: '2', code: 'A1', name: 'Gamma' },
  { id: '3', code: 'C3', name: 'Beta' },
];
const ids = (search: Parameters<typeof memberPage>[1]) =>
  memberPage(rows, search).data.map(({ id }) => id);

it('sorts by name unless asked otherwise', () => {
  expect(ids({})).toEqual(['1', '3', '2']);
  expect(ids({ sort: 'code', dir: 'desc' })).toEqual(['3', '1', '2']);
});

it('filters by code or name', () => {
  expect(ids({ q: 'a1' })).toEqual(['2']);
  expect(ids({ q: 'bet' })).toEqual(['3']);
});

it('falls back to the last page that still has rows', () => {
  expect(memberPage(rows, { page: 9, size: 2 })).toMatchObject({ page: 2, total: 3 });
});
