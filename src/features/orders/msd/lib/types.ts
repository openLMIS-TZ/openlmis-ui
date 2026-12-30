export type MsdOrderStatus =
  'NONE' | 'STOCK_OUT_NOTIFIED' | 'INVOICED' | 'PARTIALLY_DELIVERED' | 'DELIVERED';

export type MsdLine = Record<string, unknown>;

export type MsdOrder = {
  orderNumber: string;
  status: MsdOrderStatus;
  msdOrderNumbers?: string[] | null;
  stockOutNotificationId?: string | null;
  stockOutNotificationDate?: string | null;
  stockOutItems?: MsdLine[] | null;
  rationingItems?: MsdLine[] | null;
  insufficientFundingItems?: MsdLine[] | null;
  invoices?: MsdInvoice[] | null;
  proofsOfDelivery?: MsdProofOfDelivery[] | null;
  erpSystem?: string | null;
  erpCorrelationId?: string | null;
  erpTransmitStatus?: string | null;
  erpTransmitMessage?: string | null;
  erpMissingProducts?: string | null;
};

type MsdInvoice = {
  invoiceNumber?: string | null;
  invoiceDate?: string | null;
  msdOrderNumber?: string | null;
  lineItems?: MsdLine[] | null;
};

type MsdProofOfDelivery = {
  invoiceNumber?: string | null;
  deliveredStatus?: string | null;
  receivedDate?: string | null;
  receivedBy?: string | null;
  lineItems?: MsdLine[] | null;
};
