import { z } from 'zod';
import type {
  Specialization,
  SpecializationBody,
  SpecializationMember,
} from '@/features/buq-specializations/lib/types';
import { serverMessageKey } from '@/lib/api-error';

export const specializationFormSchema = z.object({
  code: z.string().trim().min(1, 'buq-specializations.form.code-required'),
  name: z.string().trim().min(1, 'buq-specializations.form.name-required'),
  description: z.string(),
  products: z.custom<SpecializationMember[]>(),
  facilities: z.custom<SpecializationMember[]>(),
});

export type SpecializationFormValues = z.infer<typeof specializationFormSchema>;

export function toFormValues(saved?: Specialization): SpecializationFormValues {
  return {
    code: saved?.code ?? '',
    name: saved?.name ?? '',
    description: saved?.description ?? '',
    products: (saved?.orderables ?? []).map((product) => ({
      id: product.id,
      code: product.productCode,
      name: product.fullProductName ?? product.productCode,
    })),
    facilities: (saved?.facilities ?? []).map((facility) => ({
      id: facility.id,
      code: facility.code,
      name: facility.name ?? facility.code,
    })),
  };
}

// A save replaces both lists, so ids the server could not name are sent back as they were.
function memberIds(
  members: readonly SpecializationMember[],
  savedIds: readonly string[] = [],
  named: readonly { id: string }[] = [],
) {
  const shown = new Set(named.map(({ id }) => id));
  return [...new Set([...savedIds.filter((id) => !shown.has(id)), ...members.map(({ id }) => id)])];
}

export function toSpecializationBody(
  values: SpecializationFormValues,
  saved?: Specialization,
): SpecializationBody {
  return {
    ...(saved && { id: saved.id }),
    code: values.code.trim(),
    name: values.name.trim(),
    // The server refuses a missing description.
    description: values.description.trim(),
    orderableIds: memberIds(values.products, saved?.orderableIds, saved?.orderables),
    facilityIds: memberIds(values.facilities, saved?.facilityIds, saved?.facilities),
  };
}

/** The field a save was refused for; the server names only the broken database constraint. */
export function takenField(error: unknown) {
  const key = serverMessageKey(error) ?? '';
  if (key.includes('unq_specialization_code'))
    return { field: 'code', key: 'buq-specializations.form.code-taken' } as const;
  if (key.includes('unq_specialization_name'))
    return { field: 'name', key: 'buq-specializations.form.name-taken' } as const;
  return undefined;
}
