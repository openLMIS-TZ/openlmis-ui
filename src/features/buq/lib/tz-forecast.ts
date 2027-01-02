import type { GridModel, LineDraft, ProductInfo } from '@/features/buq/lib/forecast';
import type { BuqForecast, BuqLineItem } from '@/features/buq/lib/types';
import type { Orderable } from '@/features/reference-data/lib/types';

const ADDED_PREFIX = 'new-';

export const BLANK_LINE: LineDraft = { verified: '', forecasted: '', remarkId: '' };

/** The server gives an added product its id on Save; until then its row is known by the product. */
export const addedLineId = (orderableId: string) => `${ADDED_PREFIX}${orderableId}`;

export const isAddedLine = (lineId: string) => lineId.startsWith(ADDED_PREFIX);

const addedLine = (orderableId: string): BuqLineItem => ({
  id: addedLineId(orderableId),
  orderableId,
  annualAdjustedConsumption: 0,
  verifiedAnnualAdjustedConsumption: null,
  forecastedDemand: null,
  totalCost: null,
  remark: null,
});

/** The forecast with the added products that it does not hold yet. */
export function withAddedProducts(
  forecast: BuqForecast,
  added: readonly { id: string }[],
): BuqForecast {
  const held = new Set(forecast.bottomUpQuantificationLineItems.map((line) => line.orderableId));
  const lines = added.filter(({ id }) => !held.has(id)).map(({ id }) => addedLine(id));
  if (!lines.length) return forecast;
  return {
    ...forecast,
    bottomUpQuantificationLineItems: [...forecast.bottomUpQuantificationLineItems, ...lines],
  };
}

const NO_CATEGORY = 'other';

export const buqCategoryOf = (orderable: Orderable | undefined) =>
  orderable?.extraData?.BUQ_CATEGORY_NAME || NO_CATEGORY;

export const buqClassOf = (orderable: Orderable | undefined) =>
  orderable?.extraData?.BUQ_ORDERABLE_CLASS ?? '';

export const buqCategories = (products: Record<string, ProductInfo>) =>
  [...new Set(Object.values(products).map(({ buqCategory }) => buqCategory))].toSorted((a, b) =>
    a.localeCompare(b),
  );

export function matchingModels(
  models: readonly GridModel[],
  products: Record<string, ProductInfo>,
  { query, category }: { query?: string | undefined; category?: string | undefined },
) {
  const text = query?.trim().toLocaleLowerCase() ?? '';
  if (!text && !category) return models;
  return models.filter(({ lineId }) => {
    const product = products[lineId];
    if (!product || (category && product.buqCategory !== category)) return false;
    return [product.code, product.name].some((value) => value.toLocaleLowerCase().includes(text));
  });
}

/** The costs saved with a forecast that can no longer change here, so later prices do not alter it. */
export const savedCosts = (forecast: BuqForecast): Record<string, number> =>
  Object.fromEntries(
    forecast.bottomUpQuantificationLineItems.flatMap(({ id, totalCost }) =>
      totalCost === null ? [] : [[id, Number(totalCost)]],
    ),
  );
