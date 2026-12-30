import { afterEach, expect, it, vi } from 'vitest';
import { fetchDepotIds } from '@/features/orders/api/tz-depots';
import { client } from '@/integrations/axios';

const line = (id: string) => ({ supplyingFacility: { id } });
afterEach(() => vi.restoreAllMocks());

it('reads every page of supply lines and lists each depot once', async () => {
  const get = vi
    .spyOn(client, 'get')
    .mockResolvedValueOnce({ data: { content: Array(2000).fill(line('a')), totalPages: 2 } })
    .mockResolvedValueOnce({ data: { content: [line('a'), line('b')], totalPages: 2 } });
  await expect(fetchDepotIds()).resolves.toEqual(['a', 'b']);
  expect(get.mock.calls.map(([, config]) => config?.params)).toEqual([
    { page: 0, size: 2000 },
    { page: 1, size: 2000 },
  ]);
});
