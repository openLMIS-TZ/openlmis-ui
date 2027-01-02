import { client } from '@/integrations/axios';
import type { Page } from '@/lib/types';

export type BuqCategory = { id: string; code: string; name: string };

export async function fetchBuqCategories(query: { page: number; size: number }) {
  const { data } = await client.get<Page<BuqCategory>>('/buqOrderables/categories', {
    params: { ...query, sort: 'name,asc' },
  });
  return data;
}
