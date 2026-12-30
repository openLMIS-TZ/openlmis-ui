import { queryOptions } from '@tanstack/react-query';
import { LOOKUP_STALE_TIME } from '@/features/reference-data/api/queries';
import { client } from '@/integrations/axios';
import { queryKeys } from '@/lib/key-factory';
import type { Page } from '@/lib/types';

type StartedPeriod = {
  id: string;
  name: string;
  startDate: string;
  processingSchedule?: { name: string | null } | null;
};

/** Periods an order can belong to, newest first: those that have already started. */
export async function fetchStartedPeriods(signal?: AbortSignal) {
  const { data } = await client.get<Page<StartedPeriod>>('/processingPeriods', {
    signal,
    params: { sort: 'startDate,desc', page: 0, size: 2000 },
  });
  const today = new Date().toISOString().slice(0, 10);
  return data.content.filter(({ startDate }) => startDate.slice(0, 10) <= today);
}

export const startedPeriodsOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.processingPeriods.all, 'started'],
    queryFn: ({ signal }) => fetchStartedPeriods(signal),
    staleTime: LOOKUP_STALE_TIME,
  });
