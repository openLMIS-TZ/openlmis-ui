import { useQuery } from '@tanstack/react-query';
import { startedPeriodsOptions } from '@/features/orders/api/pod-periods';
import { orderRequestingFacilitiesOptions } from '@/features/orders/api/queries';
import { minimalFacilitiesOptions } from '@/features/reference-data/api/queries';

type Facility = { id: string; name: string | null };

/** The periods, and the facilities to offer: those a chosen depot serves, else the user's own. */
export function usePodFilterOptions(own: Facility[], supplyingFacilityId?: string) {
  const periods = useQuery(startedPeriodsOptions());
  const served = useQuery(
    orderRequestingFacilitiesOptions(supplyingFacilityId ? [supplyingFacilityId] : []),
  );
  const facilities = useQuery({ ...minimalFacilitiesOptions(), enabled: !!supplyingFacilityId });
  const servedIds = new Set(served.data);
  const servedLoaded = served.isSuccess && facilities.isSuccess;
  const servedFacilities: Facility[] = servedLoaded
    ? facilities.data
        .filter(({ id }) => servedIds.has(id))
        .map(({ id, name }) => ({ id, name: name ?? null }))
        .toSorted((a, b) => (a.name ?? a.id).localeCompare(b.name ?? b.id))
    : [];
  return {
    requesting: supplyingFacilityId ? servedFacilities : own,
    requestingState: lookupState(
      !supplyingFacilityId || servedLoaded,
      served.isError || facilities.isError,
    ),
    periods: (periods.data ?? []).map(({ id, name, processingSchedule }) => ({
      id,
      name: processingSchedule?.name ? `${name} (${processingSchedule.name})` : name,
    })),
    periodsState: lookupState(periods.isSuccess, periods.isError),
  };
}

export type LookupState = 'loading' | 'ready' | 'failed';
const lookupState = (ready: boolean, failed: boolean): LookupState =>
  ready ? 'ready' : failed ? 'failed' : 'loading';
