import { z } from 'zod';
import type { BuqStatus } from '@/features/buq/lib/types';
import {
  type DefaultSort,
  type SearchChange,
  tableSearchSchema,
  textFilterSchema,
} from '@/lib/table-search';

export const DEFAULT_BUQ_SORT: DefaultSort = { id: 'targetYear', desc: false };

export const buqListSearchSchema = tableSearchSchema(['targetYear']).omit({
  sort: true,
  dir: true,
});

export type BuqListSearch = z.infer<typeof buqListSearchSchema>;

export const nationalSearchSchema = buqListSearchSchema.extend({
  zone: z.string().optional().catch(undefined),
  period: z.string().optional().catch(undefined),
});

export type NationalSearch = z.infer<typeof nationalSearchSchema>;

export const VIEW_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'AUTHORIZED',
  'IN_APPROVAL',
  'APPROVED',
  'APPROVED_BY_NQT',
  'REJECTED',
] as const satisfies readonly BuqStatus[];

export const viewSearchSchema = buqListSearchSchema.extend({
  facility: z.string().optional().catch(undefined),
  period: z.string().optional().catch(undefined),
  status: z.enum(VIEW_STATUSES).optional().catch(undefined),
});

export type ViewSearch = z.infer<typeof viewSearchSchema>;

export type BuqTableProps = {
  search: BuqListSearch;
  onSearchChange: SearchChange<BuqListSearch>;
  cards: boolean;
};

export type BuqListProps = Omit<BuqTableProps, 'cards'>;

export const FORECAST_SORT: DefaultSort = { id: 'product', desc: false };

export const forecastSearchSchema = tableSearchSchema(['product']).extend({
  query: textFilterSchema,
  category: textFilterSchema,
  dialog: z
    .enum(['add-products', 'edit-reason', 'funding', 'rejection', 'reject'])
    .optional()
    .catch(undefined),
});

export type ForecastSearch = z.infer<typeof forecastSearchSchema>;

export const FORECAST_DIALOGS: Partial<ForecastSearch> = { dialog: undefined };

declare module '@tanstack/react-router' {
  // biome-ignore lint/style/useConsistentTypeDefinitions: extending the router's type needs interface merging.
  interface HistoryState {
    buqListSearch?: NationalSearch & ViewSearch;
  }
}
