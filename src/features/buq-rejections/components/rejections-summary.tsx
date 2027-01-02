import { useSuspenseQuery } from '@tanstack/react-query';
import { useDeferredValue } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RecordSummary,
  RecordSummaryField,
  RecordSummaryFieldSkeleton,
  RecordSummaryFields,
} from '@/components/display/record-summary';
import { rejectionSummaryOptions } from '@/features/buq-rejections/api/queries';
import { ACTION_LABELS, formatDays } from '@/features/buq-rejections/lib/labels';
import {
  CORRECTIVE_ACTIONS,
  type RejectionsSearch,
  toRejectionFilters,
} from '@/features/buq-rejections/lib/search';

export function RejectionsSummary({ search }: { search: RejectionsSearch }) {
  const { t, i18n } = useTranslation();
  const deferred = useDeferredValue(search);
  const { data } = useSuspenseQuery(rejectionSummaryOptions(toRejectionFilters(deferred)));
  const count = new Intl.NumberFormat(i18n.language);
  return (
    <RecordSummary aria-label={t('buq-rejections.summary')}>
      <RecordSummaryFields>
        <RecordSummaryField label={t('buq-rejections.total')}>
          {count.format(data.totalRejections)}
        </RecordSummaryField>
        {CORRECTIVE_ACTIONS.map((action) => (
          <RecordSummaryField key={action} label={t(ACTION_LABELS[action])}>
            {count.format(data.byCorrectiveActionStatus[action] ?? 0)}
          </RecordSummaryField>
        ))}
        <RecordSummaryField
          label={t('buq-rejections.overdue', {
            days: formatDays(data.overdueDays, i18n.language),
          })}
        >
          {count.format(data.pendingOverdue)}
        </RecordSummaryField>
      </RecordSummaryFields>
    </RecordSummary>
  );
}

export function RejectionsSummarySkeleton() {
  const { t } = useTranslation();
  return (
    <RecordSummary aria-busy>
      <RecordSummaryFields>
        <RecordSummaryFieldSkeleton label={t('buq-rejections.total')} />
        {CORRECTIVE_ACTIONS.map((action) => (
          <RecordSummaryFieldSkeleton key={action} label={t(ACTION_LABELS[action])} />
        ))}
        <RecordSummaryFieldSkeleton />
      </RecordSummaryFields>
    </RecordSummary>
  );
}
