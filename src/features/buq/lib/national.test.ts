import { describe, expect, it } from 'vitest';
import { costTotals, groupOptions, nationalRows } from '@/features/buq/lib/national';
import type { ZoneCosts } from '@/features/buq/lib/types';

const zone = (id: string, name: string, level: string) => ({ id, name, level: { name: level } });

const ZONES = [
  zone('mz', 'Mozambique', 'Country'),
  zone('ni', 'Niassa', 'Region'),
  zone('ca', 'Cabo Delgado', 'Region'),
  zone('cu', 'Cuamba', 'District'),
  zone('li', 'Lichinga', 'District'),
  zone('ta', 'Tanzania', 'Country'),
];

describe('groupOptions', () => {
  it('lists the supervised tree to depth three, parents first and names sorted', () => {
    const tree = {
      ta: {},
      mz: { ni: { li: ['x'], cu: [] }, ca: {} },
    };
    expect(groupOptions(tree, ZONES)).toEqual([
      { value: 'mz', label: 'Mozambique (Country)' },
      { value: 'ca', label: 'Cabo Delgado (Region)' },
      { value: 'ni', label: 'Niassa (Region)' },
      { value: 'cu', label: 'Cuamba (District)' },
      { value: 'li', label: 'Lichinga (District)' },
      { value: 'ta', label: 'Tanzania (Country)' },
    ]);
  });

  it('keeps a zone the zone list does not name, under its id', () => {
    expect(groupOptions({ gone: {} }, ZONES)).toEqual([{ value: 'gone', label: 'gone' }]);
  });
});

const costs = (
  dataSourceId: string,
  dataSourceName: string | null,
  facilityType: string,
  bottomUpQuantificationIds: string[],
  calculatedGroupsCosts: Record<string, string> = {},
): ZoneCosts => ({
  calculatedGroupsCosts,
  bottomUpQuantificationIds,
  dataSourceId,
  dataSourceName,
  facilityType,
});

it('gives a facility a row of its own form and reads the five legacy groups', () => {
  const facility = costs('f1', 'Cuamba', 'Health Center', ['b1'], {
    Pharmaceuticals: '194.70 USD',
    'Dental supplies': '0.00 USD',
  });
  expect(nationalRows([{ ...facility, dataSourceFacility: true }], ZONES)).toEqual([
    {
      id: 'b1',
      buqIds: ['b1'],
      zoneId: undefined,
      facilityName: 'Cuamba',
      facilityType: 'Health Center',
      status: 'APPROVED',
      costs: {
        pharmaceuticals: 194.7,
        medical: null,
        radiology: null,
        diagnostics: null,
        dental: 0,
      },
    },
  ]);
});

it('sums every forecast exactly, with any other group in Others', () => {
  const totals = costTotals([
    costs('f1', 'Cuamba', 'Hospital', ['b1'], {
      Pharmaceuticals: '0.10 USD',
      'Medical supplies': '582.80 USD',
      Others: '1834.06 USD',
    }),
    costs('f2', 'Lichinga', 'Hospital', ['b2'], {
      Pharmaceuticals: '0.20 USD',
      Vaccines: '10.01 USD',
      Others: '0.00 USD',
    }),
  ]);
  expect(totals).toEqual({
    pharmaceuticals: 0.3,
    medical: 582.8,
    radiology: 0,
    diagnostics: 0,
    dental: 0,
    others: 1844.07,
  });
});

it('gives each zone and facility type a row with all its forms, sorted by name', () => {
  const rows = nationalRows(
    [
      costs('ni', 'Niassa', 'Hospital', ['b1']),
      costs('ni', 'Niassa', 'Dispensary', ['b2', 'b3']),
      costs('ca', null, 'Dispensary', ['b4']),
    ],
    ZONES,
  );
  expect(rows.map((row) => [row.facilityName, row.facilityType, row.buqIds, row.zoneId])).toEqual([
    ['Cabo Delgado', 'Dispensary', ['b4'], 'ca'],
    ['Niassa', 'Dispensary', ['b2', 'b3'], 'ni'],
    ['Niassa', 'Hospital', ['b1'], 'ni'],
  ]);
  expect(new Set(rows.map(({ id }) => id)).size).toBe(3);
});
