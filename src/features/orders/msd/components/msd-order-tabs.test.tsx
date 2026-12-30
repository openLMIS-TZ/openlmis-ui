import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { MsdOrderTabs, type MsdTab } from '@/features/orders/msd/components/msd-order-tabs';
import type { MsdOrder } from '@/features/orders/msd/lib/types';
import { downloadFile } from '@/lib/download-file';

vi.mock('@/lib/download-file', () => ({ downloadFile: vi.fn() }));
const order: MsdOrder = {
  orderNumber: 'ORDER-1',
  status: 'INVOICED',
  stockOutItems: [{ itemCode: '10010570', quantity: '0', quantityOrdered: '10' }],
  rationingItems: [{ itemCode: '10010576', quantityOrdered: 10, quantityShipped: 4 }],
  invoices: [{ invoiceNumber: 'INV-1', lineItems: [{ invoiceLine: 1, productCode: '10010229' }] }],
};
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 1440,
  } as DOMRect);
});
function setup(tab: MsdTab, value = order) {
  const onTabChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MsdOrderTabs order={value} tab={tab} onTabChange={onTabChange} />
    </QueryClientProvider>,
  );
  return onTabChange;
}

it('counts out of stock and rationed lines, and has no document without a notice', async () => {
  const onTabChange = setup('stock-out');
  expect(screen.getByRole('tab', { name: 'msd-status.tab.stock-out (2)' })).toBeInTheDocument();
  expect(screen.getByText('10010570')).toBeInTheDocument();
  expect(screen.getByText('msd-status.rationing')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'msd-status.msd-document' })).toBeDisabled();
  await userEvent.click(screen.getByRole('tab', { name: 'msd-status.tab.invoices (1)' }));
  expect(onTabChange).toHaveBeenCalledWith('invoices');
});

it('downloads the invoice lines', async () => {
  setup('invoices');
  await userEvent.click(screen.getByRole('button', { name: 'msd-status.download' }));
  expect(downloadFile).toHaveBeenCalledWith(expect.any(Blob), 'ORDER-1_invoices.csv');
});

it('says when no proof of delivery has come', () => {
  setup('proof-of-delivery');
  expect(screen.getByText('msd-status.no-proof-of-delivery')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'msd-status.download' })).toBeDisabled();
});
