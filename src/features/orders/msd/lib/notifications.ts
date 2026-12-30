import type { z } from 'zod';
import {
  type DefaultSort,
  tableSearchSchema,
  textFilterSchema,
  toPaginationState,
  toSortParam,
} from '@/lib/table-search';

type Named = { name?: string | null };

export type StockOutNotification = {
  id: string;
  /** The facility's code at MSD. */
  customerId: string | null;
  customerName: string | null;
  hfrCode: string | null;
  /** The eLMIS order number; the server sorts it as `elmisOrderNumber`. */
  facilityOrderNumber: string | null;
  quoteNumber: string | null;
  notificationDate: string | null;
  comment: string | null;
  facility?: (Named & { geographicZone?: (Named & { parent?: Named | null }) | null }) | null;
  program?: Named | null;
  processingPeriod?: Named | null;
};

export const NOTIFICATION_COLUMNS = [
  { id: 'customerId', labelKey: 'stock-out-notifications.facility-code' },
  { id: 'hfrCode', labelKey: 'stock-out-notifications.hfr-code', hideBelow: 1200 },
  { id: 'customerName', labelKey: 'stock-out-notifications.facility' },
  { id: 'district', labelKey: 'stock-out-notifications.district', hideBelow: 1200 },
  { id: 'region', labelKey: 'stock-out-notifications.region', hideBelow: 1200 },
  { id: 'program', labelKey: 'stock-out-notifications.program', hideBelow: '3xl' },
  { id: 'period', labelKey: 'stock-out-notifications.period', hideBelow: '3xl' },
  { id: 'elmisOrderNumber', labelKey: 'stock-out-notifications.order-number' },
  { id: 'quoteNumber', labelKey: 'stock-out-notifications.quote-number', hideBelow: 1200 },
  { id: 'notificationDate', labelKey: 'stock-out-notifications.date' },
  { id: 'comment', labelKey: 'stock-out-notifications.comment', hideBelow: 1200 },
] as const;
export const NOTIFICATION_HIDEABLE_COLUMNS = NOTIFICATION_COLUMNS.filter(
  ({ id }) => id !== 'customerName',
);

const SORT_FIELDS = ['customerId', 'customerName', 'elmisOrderNumber', 'notificationDate'] as const;
export const isNotificationSortField = (id: string) => SORT_FIELDS.some((field) => field === id);
export const DEFAULT_NOTIFICATIONS_SORT: DefaultSort = { id: 'notificationDate', desc: true };

export const notificationsSearchSchema = tableSearchSchema(SORT_FIELDS).extend({
  facilityName: textFilterSchema,
});
export type NotificationsSearch = z.infer<typeof notificationsSearchSchema>;

export function toNotificationsQuery(search: NotificationsSearch, userId: string) {
  const { pageIndex, pageSize } = toPaginationState(search);
  const name = search.facilityName?.trim();
  return {
    userId,
    page: pageIndex,
    size: pageSize,
    sort: [toSortParam(search, DEFAULT_NOTIFICATIONS_SORT), 'id,asc'],
    ...(name && { facilityNameQuery: name }),
  };
}
export type NotificationsQuery = ReturnType<typeof toNotificationsQuery>;
