import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { facilityOptions, processingPeriodOptions } from '@/features/reference-data/api/queries';
import { RequisitionHeader } from '@/features/requisitions/components/requisition-header';
import { record } from '@/features/requisitions/lib/fixtures/builders';
import type { RequisitionRecord } from '@/features/requisitions/lib/types';

it.each([
  [{ hfrCode: '111826-4' }, '111826-4'],
  [{ hfrCode: '' }, 'requisitions.requisition.hfr-code-missing'],
  [null, 'requisitions.requisition.hfr-code-missing'],
])('shows the HFR code of a facility with extra data %j as %s', (extraData, expected) => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(facilityOptions('f').queryKey, {
    id: 'f',
    code: 'HC01',
    name: 'Comfort',
    extraData,
  } as never);
  client.setQueryData(processingPeriodOptions('p').queryKey, {
    id: 'p',
    startDate: '2024-07-01',
    endDate: '2024-08-31',
  } as never);
  render(
    <QueryClientProvider client={client}>
      <RequisitionHeader
        record={
          {
            ...record(),
            facility: { id: 'f' },
            processingPeriod: { id: 'p' },
          } as RequisitionRecord
        }
      />
    </QueryClientProvider>,
  );
  expect(screen.getByText(expected)).toBeInTheDocument();
});
