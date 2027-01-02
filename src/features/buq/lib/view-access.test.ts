import { expect, it } from 'vitest';
import type { Buq, BuqStatus } from '@/features/buq/lib/types';
import { coversFacility, viewableForms, viewScope } from '@/features/buq/lib/view-access';
import { parsePermissions } from '@/lib/permissions';

it.each([
  ['a user who only prepares', ['PREPARE_BUQ|f1|g1'], ['f1']],
  [
    'each facility once',
    ['CREATE_FORECASTING|f1|g1', 'AUTHORIZE_FORECASTING|f1|g1', 'EDIT_BUQ_ANY_STATUS|f2|g1'],
    ['f1', 'f2'],
  ],
  ['a right held without a facility', ['EDIT_BUQ_ANY_STATUS', 'PREPARE_BUQ|f1|g1'], 'all'],
  ['other rights', ['REQUISITION_VIEW|f1|g1'], []],
])('covers %s', (_, permissions, scope) => {
  expect(viewScope(parsePermissions(permissions))).toEqual(scope);
});

const form = (status: BuqStatus): Buq => ({
  id: status,
  facilityId: 'f1',
  programId: 'g1',
  processingPeriodId: 'p1',
  targetYear: 2025,
  status,
});

it('shows drafts only to those who fill them in at that facility', () => {
  const forms = [form('DRAFT'), form('SUBMITTED')];
  const ids = (permission: string) =>
    viewableForms(forms, parsePermissions([permission]), 'f1').map(({ id }) => id);
  expect(ids('CREATE_FORECASTING|f1|g1')).toEqual(['DRAFT', 'SUBMITTED']);
  expect(ids('CREATE_FORECASTING|f2|g1')).toEqual(['SUBMITTED']);
  expect(ids('PREPARE_BUQ|f1|g1')).toEqual(['SUBMITTED']);
});

it('reads a right for the facility it is held at', () => {
  const permissions = parsePermissions(['CREATE_FORECASTING|f1|g1']);
  expect(coversFacility(permissions, 'CREATE_FORECASTING', 'f1')).toBe(true);
  expect(coversFacility(permissions, 'CREATE_FORECASTING', 'f2')).toBe(false);
  expect(coversFacility(permissions, 'AUTHORIZE_FORECASTING', 'f1')).toBe(false);
});
