import { QueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { beforeEach, expect, it, vi } from 'vitest';
import { fetchMalariaRows, malariaRowsOptions } from '@/features/requisitions/api/malaria';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({ client: { get: vi.fn(), post: vi.fn() } }));
beforeEach(() => vi.clearAllMocks());

const rows = [{ productCode: 'B' }, { productCode: 'A' }];
const failure = (status: number) =>
  new AxiosError('failed', undefined, undefined, undefined, { status } as never);

const requisition = { id: 'r', facility: { id: 'f' } };

it('works the rows out again when asked to and sorts them by code', async () => {
  vi.mocked(client.post).mockResolvedValue({ data: rows });
  const result = await fetchMalariaRows(requisition, true);
  expect(result.map((row) => row.productCode)).toEqual(['A', 'B']);
  expect(client.post).toHaveBeenCalledWith('/patient-data/r/f/refresh', {});
  expect(client.get).not.toHaveBeenCalled();
});

it.each([
  ['SUBMITTED', true, 0],
  ['INITIATED', false, 0],
  ['INITIATED', true, 1],
  ['REJECTED', true, 1],
] as const)('for %s with editing %s sends %i refreshes', async (status, editable, refreshes) => {
  vi.mocked(client.get).mockResolvedValue({ data: rows });
  vi.mocked(client.post).mockResolvedValue({ data: rows });
  await new QueryClient().fetchQuery(
    malariaRowsOptions({ ...requisition, status } as RequisitionRecord, editable),
  );
  expect(client.post).toHaveBeenCalledTimes(refreshes);
  expect(client.get).toHaveBeenCalledTimes(1 - refreshes);
});

it('reads the rows when the server cannot refresh them', async () => {
  vi.mocked(client.post).mockRejectedValue(failure(404));
  vi.mocked(client.get).mockResolvedValue({ data: rows });
  expect(await fetchMalariaRows(requisition, true)).toHaveLength(2);
  vi.mocked(client.post).mockRejectedValue(failure(500));
  await expect(fetchMalariaRows(requisition, true)).rejects.toThrow();
});
