import { queryOptions } from '@tanstack/react-query';
import type {
  NotificationsQuery,
  StockOutNotification,
} from '@/features/orders/msd/lib/notifications';
import { client } from '@/integrations/axios';
import { queryKeys } from '@/lib/key-factory';
import type { Page } from '@/lib/types';

export const stockOutNotificationsOptions = (query: NotificationsQuery) =>
  queryOptions({
    queryKey: [...queryKeys.orders.all, 'stock-out-notifications', query],
    queryFn: async () =>
      (
        await client.get<Page<StockOutNotification>>('/stock-out-notifications', {
          params: query,
          paramsSerializer: { indexes: null },
        })
      ).data,
  });
