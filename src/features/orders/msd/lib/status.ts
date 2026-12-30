import type { ParseKeys } from 'i18next';
import type { MsdOrderStatus } from '@/features/orders/msd/lib/types';

export const MSD_STATUS = {
  NONE: { label: 'msd-status.status.none', tone: 'secondary' },
  STOCK_OUT_NOTIFIED: { label: 'msd-status.status.stock-out', tone: 'warning' },
  INVOICED: { label: 'msd-status.status.invoiced', tone: 'info' },
  PARTIALLY_DELIVERED: { label: 'msd-status.status.partially-delivered', tone: 'warning' },
  DELIVERED: { label: 'msd-status.status.delivered', tone: 'success' },
} as const satisfies Record<
  MsdOrderStatus,
  { label: ParseKeys; tone: 'secondary' | 'warning' | 'info' | 'success' }
>;
