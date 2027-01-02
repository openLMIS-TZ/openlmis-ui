import { z } from 'zod';
import type { CorrectiveAction, RejectionStage } from '@/features/buq-rejections/lib/types';
import {
  type DefaultSort,
  tableSearchSchema,
  textFilterSchema,
  toPaginationState,
  toSortParam,
} from '@/lib/table-search';

export const REJECTION_STAGES = [
  'AUTHORIZED',
  'IN_APPROVAL',
  'APPROVED',
] as const satisfies readonly RejectionStage[];

export const CORRECTIVE_ACTIONS = [
  'PENDING_CORRECTION',
  'RESUBMITTED',
  'RESOLVED',
  'REJECTED_AGAIN',
] as const satisfies readonly CorrectiveAction[];

export const REJECTION_COLUMNS = [
  { id: 'facilityName', labelKey: 'buq-rejections.facility' },
  { id: 'facilityCode', labelKey: 'buq-rejections.facility-code', hideBelow: 1500 },
  { id: 'regionName', labelKey: 'buq-rejections.region', hideBelow: '5xl' },
  { id: 'districtName', labelKey: 'buq-rejections.district', hideBelow: '5xl' },
  { id: 'processingPeriodName', labelKey: 'buq-rejections.period', hideBelow: 1200 },
  { id: 'rejectedDate', labelKey: 'buq-rejections.rejected-on' },
  { id: 'rejectedByName', labelKey: 'buq-rejections.rejected-by', hideBelow: 1200 },
  { id: 'reasons', labelKey: 'buq-rejections.reasons', hideBelow: '4xl' },
  { id: 'currentStatus', labelKey: 'buq-rejections.current-status', hideBelow: 1500 },
  { id: 'correctiveActionStatus', labelKey: 'buq-rejections.corrective-action' },
] as const;
export type RejectionColumnId = (typeof REJECTION_COLUMNS)[number]['id'];
export const REJECTION_HIDEABLE_COLUMNS = REJECTION_COLUMNS.filter(
  ({ id }) => id !== 'facilityName',
);

const SORT_FIELDS = [
  'rejectedDate',
  'regionName',
  'districtName',
  'facilityName',
  'correctiveActionStatus',
] as const;
export const isRejectionSortField = (id: string) => SORT_FIELDS.some((field) => field === id);
export const DEFAULT_REJECTIONS_SORT: DefaultSort = { id: 'rejectedDate', desc: true };

export const rejectionsSearchSchema = tableSearchSchema(SORT_FIELDS).extend({
  period: textFilterSchema,
  region: textFilterSchema,
  district: textFilterSchema,
  facility: textFilterSchema,
  reason: textFilterSchema,
  stage: z.enum(REJECTION_STAGES).optional().catch(undefined),
  action: z.enum(CORRECTIVE_ACTIONS).optional().catch(undefined),
  latest: z.literal(true).optional().catch(undefined),
  /** The BUQ whose history is open, and the rejection it was opened from. */
  history: textFilterSchema,
  rejection: textFilterSchema,
});
export type RejectionsSearch = z.infer<typeof rejectionsSearchSchema>;

export const REJECTIONS_DIALOGS: Partial<RejectionsSearch> = {
  history: undefined,
  rejection: undefined,
};

export const CLEARED_REJECTION_FILTERS = {
  period: undefined,
  region: undefined,
  district: undefined,
  facility: undefined,
  reason: undefined,
  stage: undefined,
  action: undefined,
  latest: undefined,
  page: undefined,
} satisfies Partial<RejectionsSearch>;

export const activeRejectionFilters = (search: RejectionsSearch) =>
  [
    search.period,
    search.region,
    search.district,
    search.facility,
    search.reason,
    search.stage,
    search.action,
    search.latest,
  ].filter(Boolean).length;

export function toRejectionFilters(search: RejectionsSearch) {
  return {
    processingPeriodId: search.period,
    geographicZoneId: search.district ?? search.region,
    facilityId: search.facility,
    rejectionReasonId: search.reason,
    rejectedFromStatus: search.stage,
    correctiveActionStatus: search.action,
    latestOnly: search.latest,
  };
}
export type RejectionFilters = ReturnType<typeof toRejectionFilters>;

export function toRejectionsQuery(search: RejectionsSearch) {
  const { pageIndex, pageSize } = toPaginationState(search);
  return {
    ...toRejectionFilters(search),
    page: pageIndex,
    size: pageSize,
    sort: toSortParam(search, DEFAULT_REJECTIONS_SORT),
  };
}
export type RejectionsQuery = ReturnType<typeof toRejectionsQuery>;
