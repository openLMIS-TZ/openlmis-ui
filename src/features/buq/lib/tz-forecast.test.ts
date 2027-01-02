import { expect, it } from 'vitest';
import { forecastBody, forecastTotals, initialDraft } from '@/features/buq/lib/forecast';
import type { BuqForecast } from '@/features/buq/lib/types';
import {
  addedLineId,
  buqCategories,
  matchingModels,
  savedCosts,
  withAddedProducts,
} from '@/features/buq/lib/tz-forecast';

const FORECAST: BuqForecast = {
  id: 'b1',
  facilityId: 'f1',
  programId: 'g1',
  processingPeriodId: 'p1',
  targetYear: 2025,
  status: 'REJECTED',
  bottomUpQuantificationLineItems: [
    {
      id: 'l1',
      orderableId: 'o1',
      annualAdjustedConsumption: 5,
      verifiedAnnualAdjustedConsumption: 5,
      forecastedDemand: 5,
      totalCost: 40,
      remark: null,
    },
  ],
  fundingDetails: {
    sourcesOfFunds: [
      {
        sourceOfFund: { id: 's1', name: 'User fee' },
        amountUsedInLastFinancialYear: 1,
        projectedFund: 2,
      },
    ],
  },
};

const product = (code: string, name: string, buqCategory: string) => ({
  consumption: 0,
  code,
  name,
  unit: '',
  price: 1,
  category: '',
  buqCategory,
  buqClass: '',
});

const PRODUCTS = {
  l1: product('100A', 'Amoxicillin', 'Pharmaceuticals'),
  l2: product('200B', 'Gloves', 'Medical Supplies'),
};
const MODELS = Object.entries(PRODUCTS).map(([lineId, { name }]) => ({
  lineId,
  name,
  category: '',
}));

it('adds each product as its own row, skipping those the form already has', () => {
  const lines = withAddedProducts(FORECAST, [
    { id: 'o1' },
    { id: 'o2' },
    { id: 'o3' },
  ]).bottomUpQuantificationLineItems;
  expect(lines.map(({ id }) => id)).toEqual(['l1', addedLineId('o2'), addedLineId('o3')]);
  expect(withAddedProducts(FORECAST, [{ id: 'o1' }])).toBe(FORECAST);
});

it('sends an added product without an id, so the server creates its line', () => {
  const forecast = withAddedProducts(FORECAST, [{ id: 'o2' }]);
  const draft = initialDraft(FORECAST, []);
  draft.lines[addedLineId('o2')] = { verified: '7', forecasted: '7', remarkId: '' };
  const body = forecastBody(forecast, draft, { [addedLineId('o2')]: 3 });
  expect(
    body.bottomUpQuantificationLineItems.map(({ id, orderableId, forecastedDemand, totalCost }) => [
      id,
      orderableId,
      forecastedDemand,
      totalCost,
    ]),
  ).toEqual([
    ['l1', 'o1', 5, 0],
    [null, 'o2', 7, 21],
  ]);
});

it('sends the saved funding of a rejected form on a first Save', () => {
  const body = forecastBody(FORECAST, initialDraft(FORECAST, []), {});
  expect(body.fundingDetails.sourcesOfFunds).toEqual([
    { sourceOfFund: { id: 's1' }, amountUsedInLastFinancialYear: 1, projectedFund: 2 },
  ]);
});

it('uses the saved cost where there is one, else the current price', () => {
  const draft = initialDraft(FORECAST, []);
  expect(forecastTotals(draft, { l1: 10 }).totalCost).toBe(50);
  expect(forecastTotals(draft, { l1: 10 }, savedCosts(FORECAST)).totalCost).toBe(40);
});

it.each([
  [{ query: ' amox ' }, ['l1']],
  [{ query: '200b' }, ['l2']],
  [{ category: 'Medical Supplies' }, ['l2']],
  [{ query: 'amox', category: 'Medical Supplies' }, []],
  [{}, ['l1', 'l2']],
])('finds products by %o', (search, ids) => {
  expect(matchingModels(MODELS, PRODUCTS, search).map(({ lineId }) => lineId)).toEqual(ids);
});

it('lists each BUQ category once, in order', () => {
  expect(buqCategories({ ...PRODUCTS, l3: PRODUCTS.l1 })).toEqual([
    'Medical Supplies',
    'Pharmaceuticals',
  ]);
});
