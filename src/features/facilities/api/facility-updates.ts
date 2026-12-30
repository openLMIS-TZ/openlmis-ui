import { queryOptions } from '@tanstack/react-query';
import type { FacilityUpdate, UpdatesQuery } from '@/features/facilities/lib/facility-updates';
import { client } from '@/integrations/axios';
import { queryKeys } from '@/lib/key-factory';
import type { Page } from '@/lib/types';

export const FACILITY_UPDATES_KEY = [...queryKeys.facilities.all, 'msd-updates'] as const;

export const facilityUpdatesOptions = (query: UpdatesQuery) =>
  queryOptions({
    queryKey: [...FACILITY_UPDATES_KEY, query],
    queryFn: async () =>
      (
        await client.get<Page<FacilityUpdate>>('/msd-facilities/pending', {
          params: query,
          paramsSerializer: { indexes: null },
        })
      ).data,
  });

export async function markUpdateApplied(id: string) {
  await client.put(`/msd-facilities/${id}/applied`, {});
}
