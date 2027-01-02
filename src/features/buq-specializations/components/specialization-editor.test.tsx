import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { saveSpecialization } from '@/features/buq-specializations/api/api';
import { SpecializationEditor } from '@/features/buq-specializations/components/specialization-editor';
import type { SpecializationEditorSearch } from '@/features/buq-specializations/lib/search';
import type { Specialization } from '@/features/buq-specializations/lib/types';
import { minimalFacilitiesOptions } from '@/features/reference-data/api/queries';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/components/app-shell/app-breadcrumbs', () => ({ AppBreadcrumbs: () => null }));
vi.mock('@/features/buq-specializations/api/api', () => ({
  saveSpecialization: vi.fn(),
  fetchSpecialization: vi.fn(),
  fetchSpecializations: vi.fn(),
}));

const saved: Specialization = {
  id: 's1',
  code: 'EYE',
  name: 'Eye Care',
  description: '',
  orderableIds: ['p1', 'p2'],
  facilityIds: ['f1'],
  orderables: [
    { id: 'p1', productCode: 'P1', fullProductName: 'Product One' },
    { id: 'p2', productCode: 'P2', fullProductName: 'Product Two' },
  ],
  facilities: [{ id: 'f1', code: 'F1', name: 'First Facility' }],
};
const onSaved = vi.fn();

function Editor({ initialSearch = {} }: { initialSearch?: SpecializationEditorSearch }) {
  const [search, setSearch] = useState(initialSearch);
  return (
    <SpecializationEditor
      onCancel={vi.fn()}
      onSaved={onSaved}
      onSearchChange={(update) =>
        setSearch((previous) => ({
          ...previous,
          ...(typeof update === 'function' ? update(previous) : update),
        }))
      }
      saved={saved}
      search={search}
    />
  );
}

function renderEditor(initialSearch?: SpecializationEditorSearch) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false }, mutations: { retry: false } },
  });
  queryClient.setQueryData(minimalFacilitiesOptions().queryKey, [
    { id: 'f1', code: 'F1', name: 'First Facility', active: true },
    { id: 'f2', code: 'F2', name: 'Second Facility', active: true },
  ]);
  renderPage(<Editor initialSearch={initialSearch} />, { queryClient });
  return userEvent.setup();
}

const button = (name: string) => screen.findByRole('button', { name });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000);
  vi.mocked(saveSpecialization).mockResolvedValue(saved);
});

it('removes a product and saves the other lists unchanged', async () => {
  const user = renderEditor();
  const row = (await screen.findByText('Product One')).closest('tr') as HTMLElement;
  await user.click(within(row).getByRole('button', { name: 'buq-specializations.form.remove' }));
  expect(screen.queryByText('Product One')).toBeNull();
  await user.click(await button('buq-specializations.form.save'));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(saveSpecialization).toHaveBeenCalledExactlyOnceWith({
    id: 's1',
    code: 'EYE',
    name: 'Eye Care',
    description: '',
    orderableIds: ['p2'],
    facilityIds: ['f1'],
  });
});

it('adds a facility that is not listed yet', async () => {
  const user = renderEditor({ tab: 'facilities' });
  await user.click(await button('buq-specializations.form.add-facility'));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('combobox'));
  expect(screen.queryByRole('option', { name: /First Facility/ })).toBeNull();
  await user.click(await screen.findByRole('option', { name: /Second Facility/ }));
  await user.click(within(dialog).getByRole('button', { name: 'buq-specializations.form.add' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await user.click(await button('buq-specializations.form.save'));
  await waitFor(() => expect(saveSpecialization).toHaveBeenCalled());
  expect(vi.mocked(saveSpecialization).mock.calls[0]?.[0].facilityIds).toEqual(['f1', 'f2']);
});

it('shows a taken name on its field until the name changes', async () => {
  const config = { headers: new AxiosHeaders(), method: 'put' };
  vi.mocked(saveSpecialization).mockRejectedValue(
    new AxiosError('refused', undefined, config, undefined, {
      status: 400,
      statusText: '',
      headers: {},
      config,
      data: { messageKey: 'constraint [unq_specialization_name]; nested exception' },
    }),
  );
  const user = renderEditor();
  await user.click(await button('buq-specializations.form.save'));
  expect(await screen.findByText('buq-specializations.form.name-taken')).toBeVisible();
  expect(screen.queryByText('buq-specializations.form.save-error-title')).toBeNull();
  await user.type(screen.getByRole('textbox', { name: 'buq-specializations.name' }), ' 2');
  await waitFor(() => expect(screen.queryByText('buq-specializations.form.name-taken')).toBeNull());
  expect(onSaved).not.toHaveBeenCalled();
});
