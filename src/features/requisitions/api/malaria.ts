import { queryOptions } from '@tanstack/react-query';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';
import { client } from '@/integrations/axios';
import { isNotFound } from '@/lib/http';
import { queryKeys } from '@/lib/key-factory';

export type MalariaRow = {
  productId: string;
  productCode: string;
  fullProductName: string;
  dispensingUnit: string | null;
  totalPatient: number | null;
  totalConsumption: number | null;
};

/** `refresh` works the rows out again from the latest DHIS2 patients; the server does it only before submission. */
export async function fetchMalariaRows(
  { id, facility }: Pick<RequisitionRecord, 'id' | 'facility'>,
  refresh: boolean,
) {
  const url = `/patient-data/${id}/${facility.id}`;
  const read = async () => (await client.get<MalariaRow[]>(url)).data;
  const recalculate = async () => {
    try {
      return (await client.post<MalariaRow[]>(`${url}/refresh`, {})).data;
    } catch (error) {
      if (isNotFound(error)) return read();
      throw error;
    }
  };
  const rows = await (refresh ? recalculate() : read());
  return rows.toSorted((a, b) => a.productCode.localeCompare(b.productCode));
}

export const malariaRowsOptions = (record: RequisitionRecord, editable = false) =>
  queryOptions({
    queryKey: [...queryKeys.requisitions.all, 'malaria', record.id] as const,
    queryFn: () =>
      fetchMalariaRows(record, editable && ['INITIATED', 'REJECTED'].includes(record.status)),
    staleTime: Infinity,
    retry: false,
  });
