import { expect, it, vi } from 'vitest';
import { fetchStartedPeriods } from '@/features/orders/api/pod-periods';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({ client: { get: vi.fn() } }));

it('asks for the newest periods first and leaves out those that have not started', async () => {
  const started = { id: 'started', name: 'May - June', startDate: '2024-05-01' };
  vi.mocked(client.get).mockResolvedValue({
    data: { content: [{ id: 'future', name: 'Later', startDate: '2999-01-01' }, started] },
  });
  await expect(fetchStartedPeriods()).resolves.toEqual([started]);
  expect(client.get).toHaveBeenCalledWith(
    '/processingPeriods',
    expect.objectContaining({ params: { sort: 'startDate,desc', page: 0, size: 2000 } }),
  );
});
