import { expect, it, vi } from 'vitest';
import {
  createProcessingPeriodFromAnyDate,
  deleteProcessingPeriod,
  fetchLatestPeriod,
} from '@/features/processing-schedules/api/api';
import { client } from '@/integrations/axios';

vi.mock('@/integrations/axios', () => ({
  client: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

it('reads the latest period by start date with its total count', async () => {
  const page = { content: [{ endDate: '2026-01-31' }], totalElements: 11 };
  vi.mocked(client.get).mockResolvedValueOnce({ data: page });
  await expect(fetchLatestPeriod('s1')).resolves.toEqual(page);
  expect(client.get).toHaveBeenCalledWith('/processingPeriods', {
    params: { processingScheduleId: 's1', page: 0, size: 1, sort: 'startDate,desc' },
  });
});

it('adds a period with a chosen start date, and deletes one, through the Tanzania endpoints', async () => {
  const body = {
    processingSchedule: { id: 's1', code: 'M', name: 'Monthly' },
    name: 'March',
    startDate: '2026-03-15',
    endDate: '2026-03-31',
  };
  vi.mocked(client.post).mockResolvedValueOnce({ data: body });
  await createProcessingPeriodFromAnyDate(body);
  expect(client.post).toHaveBeenCalledWith('/tzProcessingPeriods/create', body);
  await deleteProcessingPeriod('p1');
  expect(client.delete).toHaveBeenCalledWith('/tzProcessingPeriods/p1');
});
