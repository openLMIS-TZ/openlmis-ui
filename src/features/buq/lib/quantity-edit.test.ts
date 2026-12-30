import { expect, it } from 'vitest';
import {
  editedQuantities,
  editReasonSchema,
  hasEditableQuantities,
  mayEditQuantities,
  withQuantity,
} from '@/features/buq/lib/quantity-edit';
import type { BuqForecast, BuqStatus } from '@/features/buq/lib/types';
import { parsePermissions } from '@/lib/permissions';

it.each<[BuqStatus, boolean]>([
  ['DRAFT', false],
  ['SUBMITTED', false],
  ['REJECTED', false],
  ['AUTHORIZED', true],
  ['IN_APPROVAL', true],
  ['APPROVED', true],
  ['APPROVED_BY_NQT', true],
])('lets the quantities of a %s form change: %s', (status, expected) => {
  expect(hasEditableQuantities(status)).toBe(expected);
});

it('covers only the facilities where the right is held', () => {
  const permissions = parsePermissions(['EDIT_BUQ_ANY_STATUS|f1|g1', 'APPROVE_BUQ|f2|g1']);
  expect(mayEditQuantities(permissions, 'f1')).toBe(true);
  expect(mayEditQuantities(permissions, 'f2')).toBe(false);
  expect(mayEditQuantities(undefined, 'f1')).toBe(false);
});

it('sends the changed lines only', () => {
  const line = (id: string) => ({
    id,
    orderableId: id,
    annualAdjustedConsumption: 1,
    verifiedAnnualAdjustedConsumption: 1,
    forecastedDemand: 1,
    totalCost: 1,
    remark: null,
  });
  const forecast: BuqForecast = {
    id: 'b1',
    facilityId: 'f1',
    programId: 'g1',
    processingPeriodId: 'p1',
    targetYear: 2026,
    status: 'APPROVED',
    bottomUpQuantificationLineItems: [line('l1'), line('l2')],
    fundingDetails: null,
  };
  const draft = {
    lines: {
      l1: { verified: '1', forecasted: '1', remarkId: '' },
      l2: { verified: '4', forecasted: '6', remarkId: '' },
    },
    funding: [],
  };
  expect(editedQuantities(forecast, draft, new Set(['l2']))).toEqual([
    { id: 'l2', verifiedAnnualAdjustedConsumption: 4, forecastedDemand: 6 },
  ]);
});

it('copies the verified quantity to the demand and keeps the remark', () => {
  const line = { verified: '1', forecasted: '2', remarkId: 'r1' };
  expect(withQuantity(line, 'verified', '5')).toEqual({
    verified: '5',
    forecasted: '5',
    remarkId: 'r1',
  });
  expect(withQuantity(line, 'forecasted', '7')).toEqual({ ...line, forecasted: '7' });
});

it('needs a reason that is more than spaces', () => {
  expect(editReasonSchema.safeParse({ reason: '   ' }).success).toBe(false);
  expect(editReasonSchema.parse({ reason: ' Wrong pack size ' })).toEqual({
    reason: 'Wrong pack size',
  });
});
