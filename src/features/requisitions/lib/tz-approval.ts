import { calculateLine } from '@/features/requisitions/lib/calculations';
import { buildLines } from '@/features/requisitions/lib/lines';
import type {
  RequisitionApprovedProduct,
  RequisitionProduct,
} from '@/features/requisitions/lib/requisition';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';

export const approvalReleasesOrder = (record: Pick<RequisitionRecord, 'status' | 'reportOnly'>) =>
  record.status === 'IN_APPROVAL' && !record.reportOnly;

// Fills the calculated order quantity where nothing was requested, unless an approver already saved quantities.
export function withDefaultApprovedQuantities(
  record: RequisitionRecord,
  products: readonly RequisitionProduct[],
  approvedProducts: readonly RequisitionApprovedProduct[],
  monthsInPeriod: number,
): RequisitionRecord {
  const { columnsMap } = record.template;
  if (
    (record.status !== 'AUTHORIZED' && record.status !== 'IN_APPROVAL') ||
    record.emergency ||
    !columnsMap.approvedQuantity?.isDisplayed ||
    !columnsMap.calculatedOrderQuantity?.isDisplayed ||
    columnsMap.calculatedOrderQuantity.source !== 'CALCULATED' ||
    columnsMap.calculatedOrderQuantityIsa?.isDisplayed
  )
    return record;
  const open = buildLines(record, products, approvedProducts).filter(
    ({ line, fullSupply, inactive }) =>
      fullSupply && !inactive && !line.skipped && line.requestedQuantity == null,
  );
  const reviewed = open.some(
    ({ line }) =>
      line.approvedQuantity != null &&
      line.approvedQuantity !== (line.calculatedOrderQuantity ?? null),
  );
  if (reviewed) return record;
  const defaults = new Map(
    open.flatMap((model) => {
      const quantity = calculateLine(model, record, monthsInPeriod).calculatedOrderQuantity;
      return quantity == null || quantity === model.line.approvedQuantity
        ? []
        : [[model.line.id, quantity] as const];
    }),
  );
  if (!defaults.size) return record;
  return {
    ...record,
    requisitionLineItems: record.requisitionLineItems.map((line) =>
      defaults.has(line.id) ? { ...line, approvedQuantity: defaults.get(line.id) } : line,
    ),
  };
}
