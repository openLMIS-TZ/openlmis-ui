import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { msdLinesCsv } from '@/features/orders/msd/lib/csv';
import {
  deliveryLines,
  invoiceLines,
  isDeliveryDifferent,
  SHORT_SUPPLY_COLUMNS,
  STOCK_OUT_COLUMNS,
} from '@/features/orders/msd/lib/lines';
import type { MsdLine, MsdOrder } from '@/features/orders/msd/lib/types';

const t = ((key: string) => key) as TFunction;
const order: MsdOrder = {
  orderNumber: 'ORDER-1',
  status: 'PARTIALLY_DELIVERED',
  invoices: [
    {
      invoiceNumber: 'INV-1',
      invoiceDate: '2026-11-02T00:00:00',
      msdOrderNumber: '900',
      lineItems: [
        { invoiceLine: 2, productCode: 'B', description: 'Second, "large"', substituted: true },
        { invoiceLine: 1, productCode: 'A', description: '=SUM(1)', quantity: -5 },
      ],
    },
  ],
  proofsOfDelivery: [
    {
      invoiceNumber: 'INV-1',
      deliveredStatus: 'Partially Received',
      receivedDate: '2026-11-05T10:20:30.5',
      receivedBy: 'Asha',
      lineItems: [{ productCode: 'A', sku: 'SKU-A', quantityShipped: 5, quantityReceived: 4 }],
    },
  ],
};
const value = (columns: typeof STOCK_OUT_COLUMNS, id: string, line: MsdLine) =>
  columns.find((column) => column.id === id)?.value(line);

describe('MSD order lines', () => {
  it('lists the invoice lines in order with their invoice', () => {
    const { lines, columns } = invoiceLines(order);
    expect(lines).toMatchObject([
      { productCode: 'A', invoiceNumber: 'INV-1', msdOrderNumber: '900' },
      { productCode: 'B', invoiceNumber: 'INV-1', msdOrderNumber: '900' },
    ]);
    expect(columns.map(({ id }) => id)).not.toContain('sku');
  });

  it('shows the SKU after the item code when a line has one', () => {
    const ids = deliveryLines(order).columns.map(({ id }) => id);
    expect(ids.slice(ids.indexOf('productCode'), ids.indexOf('productCode') + 2)).toEqual([
      'productCode',
      'sku',
    ]);
  });

  it('reads quantities sent as text', () => {
    expect(value(STOCK_OUT_COLUMNS, 'quantityMissing', { quantity: '0' })).toBe('0');
    expect(
      value(STOCK_OUT_COLUMNS, 'quantityMissing', { quantity: 9, outOfStockQuantity: 4 }),
    ).toBe(4);
    expect(
      value(SHORT_SUPPLY_COLUMNS, 'quantityShort', { quantityOrdered: '10', quantityShipped: 4 }),
    ).toBe(6);
    expect(isDeliveryDifferent({ quantityShipped: '5', quantityReceived: 4 })).toBe(true);
    expect(isDeliveryDifferent({ quantityShipped: '5', quantityReceived: 5 })).toBe(false);
    expect(isDeliveryDifferent({ quantityShipped: 5, quantityReceived: '' })).toBe(false);
  });

  it('writes a CSV that spreadsheet programs open safely', () => {
    const { lines, columns } = invoiceLines(order);
    const [header, first, second] = msdLinesCsv(columns, lines, t).split('\r\n');
    expect(header?.startsWith('\uFEFFmsd-status.columns.invoice-number,')).toBe(true);
    expect(first).toBe("INV-1,2026-11-02,900,1,,A,'=SUM(1),,,,,-5,");
    expect(second).toBe('INV-1,2026-11-02,900,2,,B,"Second, ""large""",,,,,,orders.yes');
    expect(msdLinesCsv(deliveryLines(order).columns, deliveryLines(order).lines, t)).toContain(
      'INV-1,Partially Received,2026-11-05 10:20:30,Asha',
    );
  });
});
