import { expect, it } from 'vitest';
import { isLockedBySkip, skipChange } from '@/features/requisitions/lib/additional-products';
import { line, product, record } from '@/features/requisitions/lib/fixtures/builders';
import { buildLines } from '@/features/requisitions/lib/lines';

const edit = (column: string, options: { fullSupply?: boolean; approver?: boolean } = {}) => ({
  model: buildLines(record({ requisitionLineItems: [line({ skipped: true })] }), [
    product({ programs: [{ programId: 'program', fullSupply: options.fullSupply ?? false }] }),
  ])[0],
  column,
  approver: options.approver ?? false,
});

it('keeps skipped additional products editable, for approvers only the approved quantity', () => {
  expect(isLockedBySkip(edit('requestedQuantity'))).toBe(false);
  expect(isLockedBySkip(edit('approvedQuantity', { approver: true }))).toBe(false);
  expect(isLockedBySkip(edit('remarks', { approver: true }))).toBe(true);
  expect(isLockedBySkip(edit('requestedQuantity', { fullSupply: true }))).toBe(true);
});

it('un-skips an additional product when a value is typed', () => {
  expect(skipChange(edit('requestedQuantity'), '5')).toEqual({ skipped: false });
  expect(skipChange(edit('approvedQuantity', { approver: true }), '5')).toEqual({ skipped: false });
  expect(skipChange(edit('requestedQuantity', { fullSupply: true }), '5')).toEqual({});
});

it('skips the product again when an approver clears the quantity they typed', () => {
  const typed = edit('approvedQuantity', { approver: true });
  typed.model = { ...typed.model, line: { ...typed.model.line, skipped: false } };
  expect(skipChange(typed, '')).toEqual({ skipped: true });
  typed.model.line.requestedQuantity = 3;
  expect(skipChange(typed, '', { skipped: false })).toEqual({ skipped: true });
  expect(skipChange(typed, '')).toEqual({});
});
