import { z } from 'zod';
import type { ForecastDraft, LineDraft } from '@/features/buq/lib/forecast';
import type { BuqForecast, BuqStatus } from '@/features/buq/lib/types';
import { coversFacility } from '@/features/buq/lib/view-access';
import type { Permissions } from '@/lib/permissions';
import { RIGHTS } from '@/lib/rights';
import { toWholeNumber } from '@/lib/whole-number';

const EDITABLE_STATUSES: readonly BuqStatus[] = [
  'AUTHORIZED',
  'IN_APPROVAL',
  'APPROVED',
  'APPROVED_BY_NQT',
];

export const hasEditableQuantities = (status: BuqStatus) => EDITABLE_STATUSES.includes(status);

export const mayEditQuantities = (permissions: Permissions | undefined, facilityId: string) =>
  !!permissions && coversFacility(permissions, RIGHTS.editBuqAnyStatus, facilityId);

export const editReasonSchema = z.object({
  reason: z.string().trim().min(1, 'buq.edit-quantities.reason-required'),
});

export type QuantityEdit = {
  reason: string;
  lineItems: {
    id: string;
    verifiedAnnualAdjustedConsumption: number;
    forecastedDemand: number;
  }[];
};

/** Only the changed lines: the server prices every line it is sent again. */
export const editedQuantities = (
  forecast: BuqForecast,
  draft: ForecastDraft,
  changedIds: ReadonlySet<string>,
): QuantityEdit['lineItems'] =>
  forecast.bottomUpQuantificationLineItems.flatMap(({ id }) => {
    const line = changedIds.has(id) ? draft.lines[id] : undefined;
    return line
      ? [
          {
            id,
            verifiedAnnualAdjustedConsumption: toWholeNumber(line.verified),
            forecastedDemand: toWholeNumber(line.forecasted),
          },
        ]
      : [];
  });

/** The remark stays as saved, since this edit cannot change it. */
export const withQuantity = (
  line: LineDraft,
  part: 'verified' | 'forecasted',
  value: string,
): LineDraft =>
  part === 'verified'
    ? { ...line, verified: value, forecasted: value }
    : { ...line, forecasted: value };
