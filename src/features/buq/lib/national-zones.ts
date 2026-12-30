import type { SupervisedZones } from '@/features/buq/lib/types';

/** Country, zone, region and district ids from the top of the tree down to the given one. */
export function zonePath(tree: SupervisedZones, id: string): string[] {
  for (const [country, zones] of Object.entries(tree)) {
    if (country === id) return [country];
    for (const [zone, regions] of Object.entries(zones)) {
      if (zone === id) return [country, zone];
      for (const [region, districts] of Object.entries(regions)) {
        if (region === id) return [country, zone, region];
        if (districts.includes(id)) return [country, zone, region, id];
      }
    }
  }
  return [];
}

export type ZoneLevel = 'regions' | 'districts' | 'facilities';

/** What the summary of a zone lists. */
export function listedLevel(tree: SupervisedZones, id: string): ZoneLevel {
  const [country = '', zone = '', region = '', district] = zonePath(tree, id);
  if (district) return 'facilities';
  if (region) return tree[country]?.[zone]?.[region]?.length ? 'districts' : 'facilities';
  const below = zone ? tree[country]?.[zone] : tree[country];
  return below && Object.keys(below).length ? 'regions' : 'facilities';
}

/** The zones opened one inside the other, from the searched one to the shown one. */
export function openedZones(tree: SupervisedZones, searched: string, at?: string): string[] {
  const path = at ? zonePath(tree, at) : [];
  const start = path.indexOf(searched);
  return start < 0 ? [searched] : path.slice(start);
}
