import { canSkipLine } from '@/features/requisitions/lib/draft';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';

/** A new requisition opens with its blank lines skipped; once any line is skipped, the user's choices stand. */
export function skipBlankLines(record: RequisitionRecord): RequisitionRecord {
  const { template, status, emergency, requisitionLineItems: lines } = record;
  if (
    status !== 'INITIATED' ||
    emergency ||
    !template?.columnsMap.skipped?.isDisplayed ||
    lines.some((line) => line.skipped)
  )
    return record;
  return {
    ...record,
    requisitionLineItems: lines.map((line) =>
      canSkipLine(line, template, { tab: 'fullSupply', status })
        ? { ...line, skipped: true }
        : line,
    ),
  };
}
