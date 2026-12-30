import { queryOptions } from '@tanstack/react-query';
import { LOOKUP_STALE_TIME } from '@/features/reference-data/api/queries';
import { client } from '@/integrations/axios';
import { queryKeys } from '@/lib/key-factory';
import type { Page } from '@/lib/types';

const PAGE_SIZE = 2000;

/** The facilities that supply orders: those with a supply line. */
export async function fetchDepotIds(signal?: AbortSignal) {
  const ids = new Set<string>();
  for (let page = 0; ; page += 1) {
    const { data } = await client.get<Page<{ supplyingFacility: { id: string } }>>('/supplyLines', {
      signal,
      params: { page, size: PAGE_SIZE },
    });
    for (const line of data.content) ids.add(line.supplyingFacility.id);
    if (data.content.length < PAGE_SIZE || page + 1 >= data.totalPages) return [...ids];
  }
}

export const depotIdsOptions = () =>
  queryOptions({
    queryKey: [...queryKeys.supplyLines.all, 'depots'],
    queryFn: ({ signal }) => fetchDepotIds(signal),
    staleTime: LOOKUP_STALE_TIME,
  });
