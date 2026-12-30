import type { Requisition, RequisitionLineItem } from '@/features/requisitions/lib/requisition';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';
import type { RequisitionStatus } from '@/lib/requisition-status';

const BEFORE_AUTHORIZATION: readonly RequisitionStatus[] = ['INITIATED', 'REJECTED', 'SUBMITTED'];
const DURING_APPROVAL: readonly RequisitionStatus[] = ['AUTHORIZED', 'IN_APPROVAL'];

export const isInactiveAtMsd = (
  requisition: Pick<Requisition, 'inactiveOrderableIds'>,
  line: Pick<RequisitionLineItem, 'orderable'>,
) => !!requisition.inactiveOrderableIds?.includes(line.orderable.id);

export const locksOrderQuantity = (model: { inactive?: boolean }, column: string) =>
  !!model.inactive && (column === 'requestedQuantity' || column === 'approvedQuantity');

// Products MSD has made inactive cannot be ordered, so their quantity is 0 until the R&R is processed.
export function withInactiveQuantities(record: RequisitionRecord): RequisitionRecord {
  if (!record.inactiveOrderableIds?.length || record.reportOnly) return record;
  const { columnsMap } = record.template;
  const field =
    BEFORE_AUTHORIZATION.includes(record.status) && columnsMap.requestedQuantity?.isDisplayed
      ? 'requestedQuantity'
      : DURING_APPROVAL.includes(record.status) && columnsMap.approvedQuantity
        ? 'approvedQuantity'
        : undefined;
  if (!field) return record;
  const applies = (line: RequisitionLineItem) =>
    !line.skipped && line[field] !== 0 && isInactiveAtMsd(record, line);
  if (!record.requisitionLineItems.some(applies)) return record;
  return {
    ...record,
    requisitionLineItems: record.requisitionLineItems.map((line) =>
      applies(line) ? { ...line, [field]: 0 } : line,
    ),
  };
}
