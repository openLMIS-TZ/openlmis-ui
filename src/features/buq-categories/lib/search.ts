import type { z } from 'zod';
import { tableSearchSchema, toPaginationState } from '@/lib/table-search';

export const buqCategoriesSearchSchema = tableSearchSchema(['name']).omit({
  sort: true,
  dir: true,
});

export type BuqCategoriesSearch = z.infer<typeof buqCategoriesSearchSchema>;

export function toBuqCategoriesQuery(search: BuqCategoriesSearch) {
  const { pageIndex, pageSize } = toPaginationState(search);
  return { page: pageIndex, size: pageSize };
}
