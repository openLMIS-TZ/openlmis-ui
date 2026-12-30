import { expect, it } from 'vitest';
import { column, line, product, record } from '@/features/requisitions/lib/fixtures/builders';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';
import {
  approvalReleasesOrder,
  withDefaultApprovedQuantities,
} from '@/features/requisitions/lib/tz-approval';

const userInput = { source: 'USER_INPUT' as const };
const columnsMap = {
  stockOnHand: column('stockOnHand', 0, userInput),
  maximumStockQuantity: column('maximumStockQuantity', 1, userInput),
  calculatedOrderQuantity: column('calculatedOrderQuantity', 2),
  approvedQuantity: column('approvedQuantity', 3, userInput),
};
// The server calculated 100; this UI calculates 60 - 10 = 50.
const untouched = {
  stockOnHand: 10,
  maximumStockQuantity: 60,
  calculatedOrderQuantity: 100,
  approvedQuantity: 100,
};
function approve(
  lines: Parameters<typeof line>[0][],
  overrides: Partial<RequisitionRecord> = {},
): (number | null | undefined)[] {
  const input = {
    ...record({ status: 'AUTHORIZED', template: { columnsMap } }),
    requisitionLineItems: lines.map((values, index) => line({ id: String(index), ...values })),
    ...overrides,
  } as RequisitionRecord;
  return withDefaultApprovedQuantities(input, [product()], [], 2).requisitionLineItems.map(
    (item) => item.approvedQuantity,
  );
}

it('fills the calculated quantity, never below zero, and keeps the requested one', () => {
  expect(
    approve([
      untouched,
      { ...untouched, approvedQuantity: null },
      { ...untouched, stockOnHand: 90 },
      { ...untouched, requestedQuantity: 7, approvedQuantity: 7 },
      { ...untouched, requestedQuantity: 0, approvedQuantity: 0 },
      { ...untouched, skipped: true, approvedQuantity: null },
    ]),
  ).toEqual([50, 50, 0, 7, 0, null]);
});

it('ignores products inactive at MSD when looking for earlier edits', () => {
  expect(
    approve([{ ...untouched, orderable: { id: 'inactive' }, approvedQuantity: 0 }, untouched], {
      inactiveOrderableIds: ['inactive'],
    }),
  ).toEqual([0, 50]);
});

it('keeps every quantity once an approver has saved one', () => {
  const lines = [{ ...untouched, approvedQuantity: 60 }, untouched];
  expect(approve(lines)).toEqual([60, 100]);
  expect(approve(lines, { status: 'IN_APPROVAL' })).toEqual([60, 100]);
});

it.each([
  { status: 'SUBMITTED' },
  { status: 'RELEASED' },
  { emergency: true },
  { template: { columnsMap: { ...columnsMap, approvedQuantity: undefined } } },
] as unknown as Partial<RequisitionRecord>[])('leaves the server quantity for %j', (overrides) => {
  expect(approve([untouched], overrides)).toEqual([100]);
});

it('creates the order at the second approval, except for report-only requisitions', () => {
  expect(approvalReleasesOrder({ status: 'AUTHORIZED' })).toBe(false);
  expect(approvalReleasesOrder({ status: 'IN_APPROVAL' })).toBe(true);
  expect(approvalReleasesOrder({ status: 'IN_APPROVAL', reportOnly: true })).toBe(false);
});
