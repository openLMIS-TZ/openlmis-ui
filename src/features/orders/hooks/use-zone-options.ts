import { useQuery } from '@tanstack/react-query';
import { geographicZonesOptions } from '@/features/reference-data/api/queries';

/** Zones for the order filter, with their level: a zone, region and district can share a name. */
export function useZoneOptions(enabled: boolean) {
  const { data, isSuccess } = useQuery({ ...geographicZonesOptions(), enabled });
  return {
    zones: (data ?? []).map(({ id, name, level }) => ({
      value: id,
      label: name,
      description: level.name ?? undefined,
    })),
    zonesDisabled: !isSuccess,
  };
}
