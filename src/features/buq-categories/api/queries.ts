import { queryOptions } from '@tanstack/react-query';
import { fetchBuqCategories } from '@/features/buq-categories/api/api';
import { queryKeys } from '@/lib/key-factory';

export const buqCategoriesOptions = (query: { page: number; size: number }) =>
  queryOptions({
    queryKey: [...queryKeys.buq.all, 'categories', query] as const,
    queryFn: () => fetchBuqCategories(query),
  });
