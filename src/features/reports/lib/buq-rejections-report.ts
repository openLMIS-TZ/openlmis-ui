import type { ReportCategory } from '@/features/reference-data/lib/types';
import type { CatalogReport } from '@/features/reports/lib/types';

const BUQ_CATEGORY = { id: 'buq', name: 'BUQ' };

/** The one report with a page of its own, listed with the other BUQ reports when there are any. */
export const buqRejectionsReport = (
  name: string,
  categories: readonly ReportCategory[] = [],
): CatalogReport => ({
  id: 'buq-rejections',
  name,
  kind: 'buq-rejections',
  category: categories.find((category) => category.name === BUQ_CATEGORY.name) ?? BUQ_CATEGORY,
});
