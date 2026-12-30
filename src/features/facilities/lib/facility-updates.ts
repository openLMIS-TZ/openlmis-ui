import type { z } from 'zod';
import type { FacilityBody } from '@/features/facilities/lib/types';
import type { FacilityType, GeographicZone } from '@/features/reference-data/lib/types';
import {
  type DefaultSort,
  tableSearchSchema,
  toPaginationState,
  toSortParam,
} from '@/lib/table-search';

/** A facility sent by MSD that the server could not match to one in eLMIS. */
export type FacilityUpdate = {
  id: string;
  facilityNumber: string;
  facilityCode: string;
  facilityName: string;
  facilityType: string | null;
  region: string | null;
  council: string | null;
  hfrCode: string | null;
  status: boolean | null;
};

export const UPDATE_COLUMNS = [
  { id: 'facilityName', labelKey: 'facility-updates.name' },
  { id: 'facilityNumber', labelKey: 'facility-updates.number' },
  { id: 'facilityCode', labelKey: 'facility-updates.code' },
  { id: 'hfrCode', labelKey: 'facility-updates.hfr-code', hideBelow: 1200 },
  { id: 'facilityType', labelKey: 'facility-updates.type', hideBelow: '3xl' },
  { id: 'region', labelKey: 'facility-updates.region', hideBelow: '3xl' },
  { id: 'council', labelKey: 'facility-updates.council', hideBelow: '4xl' },
  { id: 'status', labelKey: 'facility-updates.status' },
] as const;
export const UPDATE_HIDEABLE_COLUMNS = UPDATE_COLUMNS.filter(({ id }) => id !== 'facilityName');

const SORT_FIELDS = [
  'facilityName',
  'facilityNumber',
  'facilityCode',
  'hfrCode',
  'facilityType',
  'region',
  'council',
] as const;
export const isUpdateSortField = (id: string) => SORT_FIELDS.some((field) => field === id);
export const DEFAULT_UPDATES_SORT: DefaultSort = { id: 'facilityName', desc: false };

export const updatesSearchSchema = tableSearchSchema(SORT_FIELDS);
export type UpdatesSearch = z.infer<typeof updatesSearchSchema>;

export function toUpdatesQuery(search: UpdatesSearch) {
  const { pageIndex, pageSize } = toPaginationState(search);
  return {
    page: pageIndex,
    size: pageSize,
    sort: [toSortParam(search, DEFAULT_UPDATES_SORT), 'id,asc'],
  };
}
export type UpdatesQuery = ReturnType<typeof toUpdatesQuery>;

// MSD sends its own type and region names, so a new facility starts with these, as in the old UI.
const DEFAULT_TYPE = 'dhos';
const DEFAULT_ZONE = 'tanz';

export function toNewFacility(
  update: FacilityUpdate,
  types: readonly FacilityType[],
  zones: readonly GeographicZone[],
): FacilityBody {
  const type = types.find(({ code }) => code === DEFAULT_TYPE);
  const zone = zones.find(({ code }) => code === DEFAULT_ZONE);
  if (!type || !zone) throw new Error('The default facility type or geographic zone is missing');
  const active = Boolean(update.status);
  return {
    code: update.facilityCode,
    name: update.facilityName,
    description: null,
    active,
    enabled: active,
    goLiveDate: null,
    type: { id: type.id },
    geographicZone: { id: zone.id },
    operator: null,
    supportedPrograms: [],
    extraData: {
      ...(update.hfrCode && { hfrCode: update.hfrCode }),
      msdFacilityId: update.facilityNumber,
    },
  };
}
