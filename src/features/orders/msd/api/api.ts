import type { MsdOrder, MsdOrderStatus } from '@/features/orders/msd/lib/types';
import { client } from '@/integrations/axios';
import { fetchReport } from '@/lib/fetch-report';

export async function fetchMsdOrderStatuses(orderNumbers: readonly string[]) {
  const { data } = await client.get<{ orderNumber: string; status: MsdOrderStatus }[]>(
    '/msd-orders',
    { params: { orderNumber: orderNumbers }, paramsSerializer: { indexes: null } },
  );
  return data;
}

export async function fetchMsdOrder(orderNumber: string) {
  return (await client.get<MsdOrder>(`/msd-orders/${encodeURIComponent(orderNumber)}`)).data;
}

export function fetchStockOutDocument(notificationId: string) {
  return fetchReport(`/stock-out-notifications/${notificationId}/print`, undefined);
}
