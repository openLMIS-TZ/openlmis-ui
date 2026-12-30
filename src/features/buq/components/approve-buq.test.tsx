import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import {
  buqApproveStatsOptions,
  buqPeriodsOptions,
  buqsForApprovalOptions,
} from '@/features/buq/api/queries';
import { ApproveBuq } from '@/features/buq/components/approve-buq';
import type { ApproveSearch } from '@/features/buq/lib/search';
import type { BuqForApproval } from '@/features/buq/lib/types';
import {
  deploymentTimeZoneOptions,
  facilitiesByIdsOptions,
} from '@/features/reference-data/api/queries';
import type { Facility } from '@/features/reference-data/lib/types';
import { renderPage } from '@/test-utils/render-page';

const PERIODS = ['2024', '2025', '2026'].map((name) => ({
  id: `p${name}`,
  name,
  startDate: `${name}-07-01`,
  endDate: `${name}-12-31`,
}));

const waiting = (id: string, processingPeriodId: string): BuqForApproval => ({
  id,
  facilityId: `f-${id}`,
  programId: 'g1',
  processingPeriodId,
  targetYear: 2025,
  status: 'AUTHORIZED',
  statusChanges: [],
});
const BUQS = [waiting('one', 'p2024'), waiting('two', 'p2025')];

const facility = (id: string) =>
  ({
    id: `f-${id}`,
    code: id,
    name: `Facility ${id}`,
    type: { id: 't1', code: 't1', name: 'Dispensary' },
    geographicZone: { id: 'z1', code: 'z1', name: 'Hanang', level: { name: 'District' } },
  }) as unknown as Facility;

const onSearch = vi.fn();

function Page() {
  const [search, setSearch] = useState<ApproveSearch>({ page: 2 });
  return (
    <ApproveBuq
      onSearchChange={(change) => {
        onSearch(change);
        setSearch((previous) => ({ ...previous, ...change }));
      }}
      programId="g1"
      search={search}
    />
  );
}

it('narrows the reports waiting for approval to one forecasting period', async () => {
  const user = userEvent.setup();
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
  });
  queryClient.setQueryData(buqsForApprovalOptions('g1').queryKey, BUQS);
  queryClient.setQueryData(buqPeriodsOptions().queryKey, PERIODS);
  queryClient.setQueryData(deploymentTimeZoneOptions().queryKey, { zone: 'UTC', read: true });
  queryClient.setQueryData(buqApproveStatsOptions('g1').queryKey, {
    totalFacilities: 2,
    totalSubmitted: 2,
    percentageSubmitted: 100,
  });
  queryClient.setQueryData(
    facilitiesByIdsOptions(['f-one', 'f-two']).queryKey,
    ['one', 'two'].map(facility),
  );
  await renderPage(<Page />, { queryClient });
  expect(await screen.findByText('Facility one')).toBeInTheDocument();
  expect(screen.getByText('Facility two')).toBeInTheDocument();

  const choose = async (name: string) => {
    await user.click(screen.getByRole('combobox', { name: 'buq.approve.period' }));
    await user.click(await screen.findByRole('option', { name }));
  };
  await choose('2025');
  await waitFor(() => expect(screen.queryByText('Facility one')).not.toBeInTheDocument());
  expect(screen.getByText('Facility two')).toBeInTheDocument();
  expect(onSearch).toHaveBeenLastCalledWith({ period: 'p2025', page: undefined });

  await choose('2026');
  expect(await screen.findByText('buq.approve.empty-period')).toBeInTheDocument();
});
