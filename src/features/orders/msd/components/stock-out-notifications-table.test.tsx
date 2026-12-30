import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { fetchStockOutDocument } from '@/features/orders/msd/api/api';
import { StockOutNotificationsTable } from '@/features/orders/msd/components/stock-out-notifications-table';
import type { StockOutNotification } from '@/features/orders/msd/lib/notifications';
import { client } from '@/integrations/axios';
import { openReport } from '@/lib/open-report';

vi.mock('@/integrations/axios', () => ({ client: { get: vi.fn() } }));
vi.mock('@/features/orders/msd/api/api', () => ({ fetchStockOutDocument: vi.fn() }));
vi.mock('@/lib/open-report', () => ({ openReport: vi.fn() }));
vi.mock('@/lib/session-scope', async (original) => ({
  ...(await original<typeof import('@/lib/session-scope')>()),
  getSessionUserId: () => 'user',
}));
vi.mock('@/features/auth/store/login-data', async (original) => {
  const { useLoginData } = await original<typeof import('@/features/auth/store/login-data')>();
  useLoginData.setState({ referenceDataUserId: 'user' });
  return { useLoginData };
});

const notification: StockOutNotification = {
  id: 'n',
  customerId: 'DR230003',
  customerName: 'Kibaha Ddh (Tumbi)',
  hfrCode: '107942-5',
  facilityOrderNumber: 'ORDER-A',
  quoteNumber: null,
  notificationDate: '2024-08-13',
  comment: null,
  facility: { name: 'TUMBI', geographicZone: { name: 'Kibaha TC', parent: { name: 'Pwani' } } },
  program: { name: 'ILS' },
  processingPeriod: { name: 'June - July 2024' },
};
const page = (content: StockOutNotification[]) => ({
  data: { content, totalElements: content.length, totalPages: 1, number: 0, size: 10 },
});
beforeEach(() => vi.clearAllMocks());
function setup(facilityName?: string) {
  const onSearchChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StockOutNotificationsTable
        cards={false}
        columnVisibility={{}}
        onSearchChange={onSearchChange}
        search={{ facilityName }}
      />
    </QueryClientProvider>,
  );
  return { onSearchChange, user: userEvent.setup() };
}

it("lists the user's notifications and opens MSD's document", async () => {
  vi.mocked(client.get).mockResolvedValue(page([notification]));
  const deliver = vi.fn();
  vi.mocked(openReport).mockReturnValue({ deliver, close: vi.fn() });
  const report = new Blob(['<html>']);
  vi.mocked(fetchStockOutDocument).mockResolvedValue(report);
  const { user } = setup();
  for (const text of ['DR230003', 'TUMBI', 'Kibaha TC', 'Pwani', 'ORDER-A', 'June - July 2024'])
    expect(await screen.findByText(text)).toBeVisible();
  expect(client.get).toHaveBeenCalledWith(
    '/stock-out-notifications',
    expect.objectContaining({ params: expect.objectContaining({ userId: 'user' }) }),
  );
  await user.click(screen.getByRole('button', { name: 'orders.action-for' }));
  await vi.waitFor(() => expect(deliver).toHaveBeenCalledWith(report));
  expect(fetchStockOutDocument).toHaveBeenCalledWith('n');
  expect(openReport).toHaveBeenCalledWith('ORDER-A_out-of-stock.html', 'msd-status.msd-document');
});

it('offers to clear a search without matches', async () => {
  vi.mocked(client.get).mockResolvedValue(page([]));
  const { onSearchChange, user } = setup('nowhere');
  await user.click(
    await screen.findByRole('button', { name: 'stock-out-notifications.clear-search' }),
  );
  expect(onSearchChange).toHaveBeenCalledWith({ facilityName: undefined, page: undefined });
});
