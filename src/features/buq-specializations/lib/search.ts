import { z } from 'zod';
import type { SpecializationMember } from '@/features/buq-specializations/lib/types';
import { tableSearchSchema, textFilterSchema, toPaginationState } from '@/lib/table-search';
import { fold } from '@/lib/text';

export const specializationsSearchSchema = tableSearchSchema(['name']).omit({
  sort: true,
  dir: true,
});
export type SpecializationsSearch = z.infer<typeof specializationsSearchSchema>;

export function toSpecializationsQuery(search: SpecializationsSearch) {
  const { pageIndex, pageSize } = toPaginationState(search);
  return { page: pageIndex, size: pageSize };
}

export const specializationEditorSearchSchema = tableSearchSchema(['name', 'code']).extend({
  tab: z.literal('facilities').optional().catch(undefined),
  q: textFilterSchema,
});
export type SpecializationEditorSearch = z.infer<typeof specializationEditorSearchSchema>;

export const DEFAULT_MEMBER_SORT = { id: 'name', desc: false };

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

export function memberPage(
  rows: readonly SpecializationMember[],
  search: SpecializationEditorSearch,
) {
  const term = fold(search.q?.trim() ?? '');
  const field = search.sort ?? 'name';
  const matching = rows
    .filter((row) => !term || fold(row.name).includes(term) || fold(row.code).includes(term))
    .sort((a, b) => {
      const order = collator.compare(a[field], b[field]);
      return (search.dir === 'desc' ? -order : order) || collator.compare(a.code, b.code);
    });
  const size = search.size ?? 10;
  const page = Math.min(search.page ?? 1, Math.max(1, Math.ceil(matching.length / size)));
  return { data: matching.slice((page - 1) * size, page * size), total: matching.length, page };
}
