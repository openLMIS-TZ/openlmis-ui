import type { Buq } from '@/features/buq/lib/types';
import type { Permissions } from '@/lib/permissions';
import { RIGHTS } from '@/lib/rights';

export const VIEW_BUQ_RIGHTS = [
  RIGHTS.prepareBuq,
  RIGHTS.createForecasting,
  RIGHTS.authorizeForecasting,
  RIGHTS.editBuqAnyStatus,
] as const;

export type ViewScope = 'all' | string[];

const facilityIdsOf = ({ grants, facilityGrants = [] }: Permissions, right: string) =>
  [...grants, ...facilityGrants]
    .filter((grant) => grant.right === right)
    .map(({ facilityId }) => facilityId);

/** A right held without any facility reaches every facility. */
const holdsEverywhere = (permissions: Permissions, right: string) =>
  permissions.rights.has(right) && facilityIdsOf(permissions, right).length === 0;

/** The facilities whose BUQ forms the user may open. */
export function viewScope(permissions: Permissions): ViewScope {
  if (VIEW_BUQ_RIGHTS.some((right) => holdsEverywhere(permissions, right))) return 'all';
  return [...new Set(VIEW_BUQ_RIGHTS.flatMap((right) => facilityIdsOf(permissions, right)))];
}

export const coversFacility = (permissions: Permissions, right: string, facilityId: string) =>
  holdsEverywhere(permissions, right) || facilityIdsOf(permissions, right).includes(facilityId);

/** Drafts are shown only to those who fill them in. */
export const viewableForms = <Form extends Buq>(
  forms: readonly Form[],
  permissions: Permissions,
  facilityId: string,
) =>
  coversFacility(permissions, RIGHTS.createForecasting, facilityId)
    ? forms
    : forms.filter(({ status }) => status !== 'DRAFT');
