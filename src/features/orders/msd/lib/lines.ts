import type { ParseKeys } from 'i18next';
import type { MsdLine, MsdOrder } from '@/features/orders/msd/lib/types';

export type MsdColumn = {
  id: string;
  label: ParseKeys;
  type: 'text' | 'number' | 'date' | 'datetime' | 'boolean';
  value: (line: MsdLine) => unknown;
};

const column = (
  id: string,
  label: ParseKeys,
  type: MsdColumn['type'] = 'text',
  value: MsdColumn['value'] = (line) => line[id],
): MsdColumn => ({ id, label, type, value });

const toNumber = (value: unknown) =>
  value === null || value === undefined || value === '' || Number.isNaN(Number(value))
    ? undefined
    : Number(value);

const orderLine = column('orderLine', 'msd-status.columns.order-line', 'number');
const description = column('description', 'msd-status.columns.description');
const itemDescription = column('itemDescription', 'msd-status.columns.description');
const itemCode = column('itemCode', 'msd-status.columns.item-code');
const productCode = column('productCode', 'msd-status.columns.item-code');
const uom = column('uom', 'msd-status.columns.uom');
const ordered = column('quantityOrdered', 'msd-status.columns.quantity-ordered', 'number');
const shipped = column('quantityShipped', 'msd-status.columns.quantity-shipped', 'number');
const missingReason = column('missingItemStatus', 'msd-status.columns.reason');
const invoiceNumber = column('invoiceNumber', 'msd-status.columns.invoice-number');
const sku = column('sku', 'msd-status.columns.sku');

export const STOCK_OUT_COLUMNS = [
  orderLine,
  itemCode,
  itemDescription,
  uom,
  ordered,
  column(
    'quantityMissing',
    'msd-status.columns.quantity-missing',
    'number',
    (line) => line.outOfStockQuantity ?? line.quantity,
  ),
  missingReason,
];

export const SHORT_SUPPLY_COLUMNS = [
  orderLine,
  itemCode,
  itemDescription,
  uom,
  ordered,
  shipped,
  column('quantityShort', 'msd-status.columns.quantity-short', 'number', (line) => {
    const asked = toNumber(line.quantityOrdered);
    const sent = toNumber(line.quantityShipped);
    return asked === undefined || sent === undefined ? undefined : asked - sent;
  }),
  missingReason,
];

const INVOICE_COLUMNS = [
  invoiceNumber,
  column('invoiceDate', 'msd-status.columns.invoice-date', 'date'),
  column('msdOrderNumber', 'msd-status.columns.msd-order-number'),
  column('invoiceLine', 'msd-status.columns.invoice-line', 'number'),
  orderLine,
  productCode,
  description,
  uom,
  column('batchNumber', 'msd-status.columns.batch'),
  column('expiryDate', 'msd-status.columns.expiry', 'date'),
  column('manufacturedDate', 'msd-status.columns.manufactured', 'date'),
  column('quantity', 'msd-status.columns.quantity-invoiced', 'number'),
  column('substituted', 'msd-status.columns.substituted', 'boolean'),
];

const DELIVERY_COLUMNS = [
  invoiceNumber,
  column('deliveredStatus', 'msd-status.columns.delivery'),
  column('receivedDate', 'msd-status.columns.received-date', 'datetime'),
  column('receivedBy', 'msd-status.columns.received-by'),
  orderLine,
  productCode,
  column('replacedProductCode', 'msd-status.columns.replaced-by'),
  description,
  uom,
  shipped,
  column('quantityReceived', 'msd-status.columns.quantity-received', 'number'),
  column('quantityReturned', 'msd-status.columns.quantity-returned', 'number'),
  column('reason', 'msd-status.columns.reason'),
  column('comment', 'msd-status.columns.comment'),
];

// New ERP lines carry a SKU; Epicor lines do not.
const withSku = (columns: MsdColumn[], lines: MsdLine[]) =>
  lines.some((line) => line.sku)
    ? columns.flatMap((item) => (item === productCode ? [item, sku] : [item]))
    : columns;

export function invoiceLines(order: MsdOrder) {
  const lines = (order.invoices ?? []).flatMap((invoice) =>
    (invoice.lineItems ?? [])
      .toSorted((a, b) => (toNumber(a.invoiceLine) ?? 0) - (toNumber(b.invoiceLine) ?? 0))
      .map((line) => ({
        ...line,
        invoiceNumber: invoice.invoiceNumber,
        invoiceDate: invoice.invoiceDate,
        msdOrderNumber: invoice.msdOrderNumber,
      })),
  );
  return { lines, columns: withSku(INVOICE_COLUMNS, lines) };
}

export function deliveryLines(order: MsdOrder) {
  const lines = (order.proofsOfDelivery ?? []).flatMap((delivery) =>
    (delivery.lineItems ?? []).map((line) => ({
      ...line,
      invoiceNumber: delivery.invoiceNumber,
      deliveredStatus: delivery.deliveredStatus,
      receivedDate: delivery.receivedDate,
      receivedBy: delivery.receivedBy,
    })),
  );
  return { lines, columns: withSku(DELIVERY_COLUMNS, lines) };
}

export function isDeliveryDifferent(line: MsdLine) {
  const sent = toNumber(line.quantityShipped);
  const received = toNumber(line.quantityReceived);
  return sent !== undefined && received !== undefined && sent !== received;
}
