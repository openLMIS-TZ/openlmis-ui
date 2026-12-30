import { expect, it } from 'vitest';
import { applyRequisitionDraft, buildRequisitionDraft } from '@/features/requisitions/lib/draft';
import { column, line, product, record } from '@/features/requisitions/lib/fixtures/builders';
import { withInactiveQuantities } from '@/features/requisitions/lib/inactive-products';
import { buildLines } from '@/features/requisitions/lib/lines';
import { transformRequisition } from '@/features/requisitions/lib/transform';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';
import { validateLine } from '@/features/requisitions/lib/validation';

const userInput = { source: 'USER_INPUT' as const };
const columnsMap = {
  skipped: column('skipped', 0, userInput),
  calculatedOrderQuantity: column('calculatedOrderQuantity', 1),
  requestedQuantity: column('requestedQuantity', 2, userInput),
  requestedQuantityExplanation: column('requestedQuantityExplanation', 3, userInput),
  approvedQuantity: column('approvedQuantity', 4, userInput),
};
const quantities = { requestedQuantity: 5, approvedQuantity: 7 };
const requisition = (overrides: Partial<RequisitionRecord> = {}) =>
  ({
    ...record({ template: { columnsMap }, inactiveOrderableIds: ['product'] }),
    facility: { id: 'facility' },
    requisitionLineItems: [
      line(quantities),
      line({ ...quantities, id: 'active', orderable: { id: 'other', versionNumber: 1 } }),
    ],
    ...overrides,
  }) as RequisitionRecord;
const read = (value: RequisitionRecord) =>
  value.requisitionLineItems.map((item) => [item.requestedQuantity, item.approvedQuantity]);

it.each([
  ['INITIATED', [0, 7]],
  ['REJECTED', [0, 7]],
  ['SUBMITTED', [0, 7]],
  ['AUTHORIZED', [5, 0]],
  ['IN_APPROVAL', [5, 0]],
  ['APPROVED', [5, 7]],
  ['RELEASED', [5, 7]],
] as const)('sets the order quantity of an inactive product to 0 while %s', (status, expected) => {
  expect(read(withInactiveQuantities(requisition({ status })))).toEqual([expected, [5, 7]]);
});

it('leaves report-only requisitions and skipped lines alone', () => {
  const reportOnly = requisition({ reportOnly: true });
  expect(withInactiveQuantities(reportOnly)).toBe(reportOnly);
  const skipped = requisition({
    requisitionLineItems: [line({ ...quantities, skipped: true })],
  } as Partial<RequisitionRecord>);
  expect(withInactiveQuantities(skipped)).toBe(skipped);
});

it('sets the quantity to 0 for unskipped and added lines and over an older draft', () => {
  const base = requisition({
    requisitionLineItems: [line({ ...quantities, skipped: true })],
  } as Partial<RequisitionRecord>);
  const added = line({ id: 'added', orderable: { id: 'new', versionNumber: 1 } });
  const result = applyRequisitionDraft(
    { ...base, inactiveOrderableIds: ['product', 'new'] },
    {
      ...buildRequisitionDraft(base),
      addedLines: [added] as unknown as RequisitionRecord['requisitionLineItems'][number][],
      lines: { line: { skipped: false, requestedQuantity: '9' } },
    },
  );
  expect(result.requisitionLineItems.map((item) => item.requestedQuantity)).toEqual([0, 0]);
});

it('needs no explanation for the 0 and does not send the inactive list back', () => {
  const inactive = withInactiveQuantities(requisition());
  const errors = (value: RequisitionRecord) => {
    const model = buildLines(value, [product()]).find((item) => item.line.id === 'line');
    if (!model?.fullSupply) throw new Error('Expected the full supply line');
    return validateLine(model, value, 1, {}, undefined, undefined, {
      ...model.line,
      calculatedOrderQuantity: 30,
    });
  };
  expect(errors(inactive)).toEqual({});
  expect(errors({ ...inactive, inactiveOrderableIds: [] })).toHaveProperty(
    'requestedQuantityExplanation',
  );
  expect(transformRequisition(inactive)).not.toHaveProperty('inactiveOrderableIds');
});
