import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { msdOrderStatusesOptions } from '@/features/orders/msd/api/queries';

/** What MSD reported for each order, by order number. The order list never waits for it. */
export function useMsdStatuses(orders: readonly { orderCode: string | null }[]) {
  const orderNumbers = orders.flatMap(({ orderCode }) => (orderCode ? [orderCode] : []));
  const { data, isError } = useQuery(msdOrderStatusesOptions(orderNumbers));
  return useMemo(
    () =>
      data
        ? new Map(data.map(({ orderNumber, status }) => [orderNumber, status]))
        : isError
          ? 'unavailable'
          : 'loading',
    [data, isError],
  );
}
