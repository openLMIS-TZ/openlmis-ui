import { AxiosError, AxiosHeaders } from 'axios';
import { expect, it } from 'vitest';
import {
  takenField,
  toFormValues,
  toSpecializationBody,
} from '@/features/buq-specializations/lib/specialization-form';
import type { Specialization } from '@/features/buq-specializations/lib/types';

const saved: Specialization = {
  id: 's1',
  code: 'EYE',
  name: 'Eye Care',
  description: null,
  orderableIds: ['p1', 'p2', 'gone'],
  facilityIds: ['f1', 'closed'],
  orderables: [
    { id: 'p1', productCode: 'P1', fullProductName: 'Product One' },
    { id: 'p2', productCode: 'P2', fullProductName: null },
  ],
  facilities: [{ id: 'f1', code: 'F1', name: 'First' }],
};

function refusal(messageKey: string) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('refused', undefined, config, undefined, {
    status: 400,
    statusText: '',
    headers: {},
    config,
    data: { messageKey },
  });
}

it('sends a new specialization with trimmed texts and an empty description', () => {
  const values = { ...toFormValues(), code: ' EYE ', name: ' Eye Care ' };
  expect(toSpecializationBody(values)).toEqual({
    code: 'EYE',
    name: 'Eye Care',
    description: '',
    orderableIds: [],
    facilityIds: [],
  });
});

it('keeps saved ids the server could not name and drops the removed ones', () => {
  const values = toFormValues(saved);
  const body = toSpecializationBody(
    { ...values, products: [...values.products.slice(1), { id: 'p3', code: 'P3', name: 'New' }] },
    saved,
  );
  expect(body.orderableIds).toEqual(['gone', 'p2', 'p3']);
  expect(body.facilityIds).toEqual(['closed', 'f1']);
});

it.each([
  ['constraint [unq_specialization_code]; nested', 'code'],
  ['constraint [unq_specialization_name]; nested', 'name'],
  ['constraint [description]; nested', undefined],
])('reads the taken field from %s', (key, field) => {
  expect(takenField(refusal(key))?.field).toBe(field);
});
