import type { Specialization, SpecializationBody } from '@/features/buq-specializations/lib/types';
import { client } from '@/integrations/axios';
import type { Page } from '@/lib/types';

export async function fetchSpecializations(query: { page: number; size: number }) {
  const { data } = await client.get<Page<Specialization>>('/specializations', {
    params: { ...query, sort: 'name,asc' },
  });
  return data;
}

export async function fetchSpecialization(id: string) {
  const { data } = await client.get<Specialization>(`/specializations/${id}`);
  return data;
}

export async function saveSpecialization(body: SpecializationBody) {
  const { data } = body.id
    ? await client.put<Specialization>(`/specializations/${body.id}`, body)
    : await client.post<Specialization>('/specializations', body);
  return data;
}
