import type { LineDraft } from '@/features/requisitions/lib/draft';
import type { RequisitionLine } from '@/features/requisitions/lib/lines';

type Edit = { model: RequisitionLine; column: string; approver: boolean };

/** Additional products have no Skip column, so a skipped one stays editable and typing un-skips it. */
export const isLockedBySkip = ({ model, column, approver }: Edit) =>
  !!model.line.skipped && (model.fullSupply || (approver && column !== 'approvedQuantity'));

/** The skip change that goes with a typed value. Clearing a quantity only the approver gave skips again. */
export function skipChange(
  { model, column, approver }: Edit,
  value: string,
  draft: LineDraft = {},
): Pick<LineDraft, 'skipped'> {
  const { skipped, requestedQuantity } = model.line;
  if (model.fullSupply) return {};
  if (!approver) return skipped ? { skipped: false } : {};
  const approverOnly = skipped || draft.skipped !== undefined || requestedQuantity == null;
  return column === 'approvedQuantity' && approverOnly ? { skipped: !value.trim() } : {};
}
