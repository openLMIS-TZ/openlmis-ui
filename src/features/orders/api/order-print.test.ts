import { expect, it, vi } from 'vitest';
import { fetchOrderPdf } from '@/features/orders/api/api';
import { fetchReport } from '@/lib/fetch-report';

vi.mock('@/lib/fetch-report', () => ({ fetchReport: vi.fn(), fetchReportFile: vi.fn() }));

it('prints the Tanzanian order form', () => {
  fetchOrderPdf('order');
  expect(fetchReport).toHaveBeenCalledWith('/orders/order/print-order', { format: 'pdf' });
});
