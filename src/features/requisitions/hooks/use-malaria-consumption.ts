import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { malariaRowsOptions } from '@/features/requisitions/api/malaria';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';
import { useOnline } from '@/lib/online';

/** DHIS2 consumption by product, for the users who fill in the requisition; approvers see the server's quantities. */
export function useMalariaConsumption(record: RequisitionRecord, filling: boolean) {
  const online = useOnline();
  const { data } = useQuery({
    ...malariaRowsOptions(record, filling),
    enabled: online && filling && !record.emergency,
  });
  return useMemo(
    () =>
      filling && data?.length
        ? Object.fromEntries(data.map((row) => [row.productId, row.totalConsumption ?? 0]))
        : undefined,
    [filling, data],
  );
}
