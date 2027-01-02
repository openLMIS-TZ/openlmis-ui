import type { ParseKeys, TFunction } from 'i18next';
import { formatTimestamp } from '@/components/form/date-value';
import type {
  BuqRejectionItem,
  CorrectiveAction,
  RejectionStage,
} from '@/features/buq-rejections/lib/types';

/** The server's own default, used until its summary arrives. */
const DEFAULT_OVERDUE_DAYS = 14;

export const STAGE_LABELS: Record<RejectionStage, ParseKeys> = {
  AUTHORIZED: 'buq-rejections.stage.first-level',
  IN_APPROVAL: 'buq-rejections.stage.higher-level',
  APPROVED: 'buq-rejections.stage.national',
};

export const ACTION_LABELS: Record<CorrectiveAction, ParseKeys> = {
  PENDING_CORRECTION: 'buq-rejections.action.pending',
  RESUBMITTED: 'buq-rejections.action.resubmitted',
  RESOLVED: 'buq-rejections.action.resolved',
  REJECTED_AGAIN: 'buq-rejections.action.rejected-again',
};

const STATUS_LABELS: Partial<Record<string, ParseKeys>> = {
  DRAFT: 'buq.status.draft',
  SUBMITTED: 'buq.status.submitted',
  AUTHORIZED: 'buq.status.authorized',
  IN_APPROVAL: 'buq.status.in-approval',
  APPROVED: 'buq.status.approved',
  APPROVED_BY_NQT: 'buq.status.approved-by-nqt',
  REJECTED: 'buq.status.rejected',
};

export function statusLabel(t: TFunction, status: string | null) {
  const key = status ? STATUS_LABELS[status] : undefined;
  return key ? t(key) : status;
}

export const isOverdue = (
  {
    correctiveActionStatus,
    daysPending,
  }: Pick<BuqRejectionItem, 'correctiveActionStatus' | 'daysPending'>,
  overdueDays = DEFAULT_OVERDUE_DAYS,
) => correctiveActionStatus === 'PENDING_CORRECTION' && (daysPending ?? 0) > overdueDays;

export const formatDays = (days: number, language: string) =>
  new Intl.NumberFormat(language, { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(days);

export type DateOptions = { language: string; timeZone?: string | undefined };

/** What happened after the rejection, such as how long the correction has been waiting. */
export function followUpText(
  t: TFunction,
  item: BuqRejectionItem,
  { language, timeZone }: DateOptions,
) {
  const date = (value: string | null) => formatTimestamp(value, language, { timeZone });
  switch (item.correctiveActionStatus) {
    case 'PENDING_CORRECTION':
      return t('buq-rejections.follow-up.waiting', {
        days: formatDays(item.daysPending ?? 0, language),
      });
    case 'RESUBMITTED':
      return t('buq-rejections.follow-up.resubmitted', {
        date: date(item.resubmittedDate),
        days: formatDays(item.daysToCorrect ?? 0, language),
      });
    case 'RESOLVED':
      return t('buq-rejections.follow-up.approved', { date: date(item.resolvedDate) });
    case 'REJECTED_AGAIN':
      return t('buq-rejections.follow-up.rejected-again', { date: date(item.nextRejectedDate) });
  }
}
