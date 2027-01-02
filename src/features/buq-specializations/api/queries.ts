import { queryOptions } from '@tanstack/react-query';
import { fetchSpecialization, fetchSpecializations } from '@/features/buq-specializations/api/api';
import { queryKeys } from '@/lib/key-factory';

export const specializationsKey = [...queryKeys.buq.all, 'specializations'] as const;

export const specializationsOptions = (query: { page: number; size: number }) =>
  queryOptions({
    queryKey: [...specializationsKey, 'list', query] as const,
    queryFn: () => fetchSpecializations(query),
  });

export const specializationOptions = (id: string) =>
  queryOptions({
    queryKey: [...specializationsKey, 'detail', id] as const,
    queryFn: () => fetchSpecialization(id),
  });
