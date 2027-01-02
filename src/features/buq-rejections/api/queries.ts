import { queryOptions } from '@tanstack/react-query';
import {
  fetchForecastingPeriods,
  fetchRejectionHistory,
  fetchRejectionSummary,
  fetchRejections,
} from '@/features/buq-rejections/api/api';
import type { RejectionFilters, RejectionsQuery } from '@/features/buq-rejections/lib/search';
import {
  LOOKUP_STALE_TIME,
  processingSchedulesOptions,
} from '@/features/reference-data/api/queries';
import { queryKeys } from '@/lib/key-factory';

export const rejectionsOptions = (query: RejectionsQuery) =>
  queryOptions({
    queryKey: [...queryKeys.buq.all, 'rejections', query] as const,
    queryFn: () => fetchRejections(query),
  });

export const rejectionSummaryOptions = (filters: RejectionFilters) =>
  queryOptions({
    queryKey: [...queryKeys.buq.all, 'rejection-summary', filters] as const,
    queryFn: () => fetchRejectionSummary(filters),
  });

export const rejectionHistoryOptions = (buqId: string) =>
  queryOptions({
    queryKey: [...queryKeys.buq.all, 'rejection-history', buqId] as const,
    queryFn: () => fetchRejectionHistory(buqId),
  });

export const forecastingPeriodsOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.processingPeriods.all, 'buq-rejections'] as const,
    queryFn: async ({ client }) => {
      const schedules = await client.fetchQuery(processingSchedulesOptions());
      const schedule = schedules.find(({ code }) => code === 'BUQ');
      return schedule ? fetchForecastingPeriods(schedule.id) : [];
    },
    staleTime: LOOKUP_STALE_TIME,
  });
