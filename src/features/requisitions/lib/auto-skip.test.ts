import { expect, it } from 'vitest';
import { skipBlankLines } from '@/features/requisitions/lib/auto-skip';
import { column, line, record } from '@/features/requisitions/lib/fixtures/builders';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';

const input = (name: string, order: number) =>
  column(name, order, { source: 'USER_INPUT', columnDefinition: { columnType: 'NUMERIC' } });

function requisition(
  lines: Parameters<typeof line>[0][],
  overrides: Partial<RequisitionRecord> = {},
  skippedShown = true,
) {
  return {
    ...record({
      status: 'INITIATED',
      template: {
        columnsMap: {
          beginningBalance: input('beginningBalance', 1),
          totalConsumedQuantity: input('totalConsumedQuantity', 2),
          skipped: column('skipped', 0, { source: 'USER_INPUT', isDisplayed: skippedShown }),
        },
      },
      requisitionLineItems: lines.map((values, index) => line({ id: `${index}`, ...values })),
    }),
    ...overrides,
  } as RequisitionRecord;
}
const skipped = (value: RequisitionRecord) =>
  skipBlankLines(value).requisitionLineItems.map((item) => !!item.skipped);

const blank = { beginningBalance: null, totalConsumedQuantity: 0 };
const carried = { beginningBalance: 40, totalConsumedQuantity: null };

it('skips the blank lines of a new requisition and keeps lines with a quantity', () => {
  expect(skipped(requisition([blank, carried]))).toEqual([true, false]);
  expect(skipped(requisition([blank, carried], { reportOnly: true }))).toEqual([true, false]);
});

it('leaves the lines alone once one of them is skipped', () => {
  expect(skipped(requisition([blank, { ...blank, skipped: true }]))).toEqual([false, true]);
});

it('leaves other requisitions alone', () => {
  expect(skipped(requisition([blank], { emergency: true }))).toEqual([false]);
  expect(skipped(requisition([blank], { status: 'SUBMITTED' }))).toEqual([false]);
  expect(skipped(requisition([blank], { status: 'REJECTED' }))).toEqual([false]);
  expect(skipped(requisition([blank], {}, false))).toEqual([false]);
});
