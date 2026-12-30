import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { toast } from 'sonner';
import { beforeEach, expect, it, vi } from 'vitest';
import { FacilityUpdatesTable } from '@/features/facilities/components/facility-updates-table';
import type { FacilityUpdate } from '@/features/facilities/lib/facility-updates';
import { client } from '@/integrations/axios';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<typeof import('@tanstack/react-router')>()),
  useNavigate: () => navigate,
}));
vi.mock('@/integrations/axios', () => ({
  client: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));

const update: FacilityUpdate = {
  id: 'u',
  facilityNumber: 'C-100',
  facilityCode: 'DR999',
  facilityName: 'New Dispensary',
  facilityType: 'DISPENSARY',
  region: 'Pwani',
  council: 'Kibaha TC',
  hfrCode: '111-1',
  status: true,
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(client.get).mockImplementation(async (url) => ({
    data: {
      content:
        url === '/msd-facilities/pending'
          ? [update]
          : url === '/facilityTypes'
            ? [{ id: 'type', code: 'dhos' }]
            : [{ id: 'zone', code: 'tanz' }],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 10,
    },
  }));
  vi.mocked(client.post).mockResolvedValue({ data: { id: 'f', name: 'New Dispensary' } });
  vi.mocked(client.put).mockResolvedValue({ data: {} });
});
async function accept() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FacilityUpdatesTable
        cards={false}
        columnVisibility={{}}
        onSearchChange={vi.fn()}
        search={{}}
      />
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'facility-updates.accept-name' }));
  expect(client.post).not.toHaveBeenCalled();
  await user.click(await screen.findByRole('button', { name: 'facility-updates.create' }));
}

it('creates the facility with its MSD number, clears the update and opens the facility', async () => {
  await accept();
  await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
  expect(client.post).toHaveBeenCalledWith(
    '/facilities',
    expect.objectContaining({
      code: 'DR999',
      name: 'New Dispensary',
      active: true,
      enabled: true,
      type: { id: 'type' },
      geographicZone: { id: 'zone' },
      extraData: { hfrCode: '111-1', msdFacilityId: 'C-100' },
    }),
  );
  expect(client.put).toHaveBeenCalledWith('/msd-facilities/u/applied', {});
  expect(navigate).toHaveBeenCalledWith({
    to: '/administration/facilities/$id',
    params: { id: 'f' },
  });
  expect(toast.success).toHaveBeenCalled();
});

it('keeps the update and says why when the facility code is taken', async () => {
  vi.mocked(client.post).mockRejectedValue(
    new AxiosError('', '', undefined, undefined, {
      status: 400,
      data: { messageKey: 'referenceData.error.facility.code.mustBeUnique', message: 'Unique' },
    } as AxiosResponse),
  );
  await accept();
  await vi.waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith('facility-updates.accept-error', {
      description: 'facility-updates.code-exists',
    }),
  );
  expect(client.put).not.toHaveBeenCalled();
  expect(navigate).not.toHaveBeenCalled();
});

it('still opens the new facility when the update could not be cleared', async () => {
  vi.mocked(client.put).mockRejectedValue(new Error('down'));
  await accept();
  await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
  expect(toast.warning).toHaveBeenCalled();
  expect(toast.error).not.toHaveBeenCalled();
});
