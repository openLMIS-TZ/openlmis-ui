import { queryOptions } from '@tanstack/react-query';
import { fetchMsdOrder, fetchMsdOrderStatuses } from '@/features/orders/msd/api/api';
import { queryKeys } from '@/lib/key-factory';

export const msdOrderStatusesOptions = (orderNumbers: readonly string[]) =>
  queryOptions({
    queryKey: [...queryKeys.orders.all, 'msd-statuses', orderNumbers],
    enabled: orderNumbers.length > 0,
    queryFn: () => fetchMsdOrderStatuses(orderNumbers),
  });

export const msdOrderOptions = (orderNumber: string) =>
  queryOptions({
    queryKey: [...queryKeys.orders.all, 'msd-order', orderNumber],
    queryFn: () => fetchMsdOrder(orderNumber),
  });
