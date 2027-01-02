import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  exportRejections,
  fetchRejectionHistory,
  fetchRejectionSummary,
  fetchRejections,
} from '@/features/buq-rejections/api/api';
import { ExportButton } from '@/features/buq-rejections/components/export-button';
import { HistoryDialog } from '@/features/buq-rejections/components/history-dialog';
import { RejectionsTable } from '@/features/buq-rejections/components/rejections-table';
import type { BuqRejectionItem } from '@/features/buq-rejections/lib/types';
import { deploymentTimeZoneOptions } from '@/features/reference-data/api/queries';
import { downloadFile } from '@/lib/download-file';
import type { Page } from '@/lib/types';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/buq-rejections/api/api', () => ({
  exportRejections: vi.fn(),
  fetchForecastingPeriods: vi.fn(),
  fetchRejectionHistory: vi.fn(),
  fetchRejectionSummary: vi.fn(),
  fetchRejections: vi.fn(),
}));
vi.mock('@/lib/download-file', () => ({ downloadFile: vi.fn() }));

const FIRST: BuqRejectionItem = {
  rejectionId: 'first',
  bottomUpQuantificationId: 'buq',
  rejectionNumber: 1,
  rejectionCount: 2,
  rejectedDate: '2026-12-01T10:00:00Z',
  rejectedByName: 'Asha Juma',
  rejectedByUsername: 'asha',
  rejectedFromStatus: 'AUTHORIZED',
  supervisoryNodeName: null,
  facilityCode: 'F1',
  facilityName: 'Lushoto Hospital',
  regionName: 'Tanga',
  districtName: 'Lushoto',
  processingPeriodName: '2027/2028',
  currentStatus: 'REJECTED',
  reasons: [{ id: 'r1', name: 'Wrong quantities' }],
  generalComments: 'Check item 4',
  correctiveActionStatus: 'REJECTED_AGAIN',
  resubmittedDate: null,
  resolvedDate: null,
  nextRejectedDate: '2026-12-05T10:00:00Z',
  daysPending: null,
  daysToCorrect: null,
};
const SECOND: BuqRejectionItem = {
  ...FIRST,
  rejectionId: 'second',
  rejectionNumber: 2,
  reasons: [],
  generalComments: null,
  correctiveActionStatus: 'PENDING_CORRECTION',
  daysPending: 20,
};
const SUMMARY = {
  totalRejections: 2,
  overdueDays: 14,
  pendingOverdue: 1,
  byCorrectiveActionStatus: {},
};

function newClient() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(deploymentTimeZoneOptions().queryKey, { zone: 'UTC' } as never);
  return queryClient;
}

const table = (onHistory = vi.fn()) => (
  <RejectionsTable
    cards={false}
    columnVisibility={{}}
    onHistory={onHistory}
    onSearchChange={vi.fn()}
    search={{}}
  />
);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchRejectionSummary).mockResolvedValue(SUMMARY);
});

it('lists each rejection and opens its history', async () => {
  vi.mocked(fetchRejections).mockResolvedValue({
    content: [SECOND, FIRST],
    totalElements: 2,
    totalPages: 1,
  } as Page<BuqRejectionItem>);
  const onHistory = vi.fn();
  renderPage(table(onHistory), { queryClient: newClient() });
  expect(await screen.findByText('Wrong quantities')).toBeInTheDocument();
  expect(screen.getByText('“Check item 4”')).toBeInTheDocument();
  await waitFor(() => expect(screen.getAllByRole('row')).toHaveLength(3));
  const [button] = screen.getAllByRole('button', { name: 'buq-rejections.history-of' });
  await userEvent.click(button as HTMLElement);
  expect(onHistory).toHaveBeenCalledWith(SECOND);
});

it('says when nothing was rejected', async () => {
  vi.mocked(fetchRejections).mockResolvedValue({
    content: [],
    totalElements: 0,
    totalPages: 0,
  } as unknown as Page<BuqRejectionItem>);
  renderPage(table(), { queryClient: newClient() });
  expect(await screen.findByText('buq-rejections.empty-title')).toBeInTheDocument();
});

it('marks the rejection the history was opened from', async () => {
  vi.mocked(fetchRejectionHistory).mockResolvedValue([FIRST, SECOND]);
  renderPage(<HistoryDialog buqId="buq" onClose={vi.fn()} rejectionId="second" />, {
    queryClient: newClient(),
  });
  const dialog = await screen.findByRole('dialog');
  const entries = await within(dialog).findAllByRole('region');
  expect(entries).toHaveLength(2);
  expect(entries[0]).not.toHaveAttribute('aria-current');
  expect(entries[1]).toHaveAttribute('aria-current', 'true');
});

it('exports what the filters match', async () => {
  const blob = new Blob(['csv']);
  vi.mocked(exportRejections).mockResolvedValue({ blob, filename: 'report.csv' });
  renderPage(<ExportButton search={{ action: 'RESOLVED', page: 3 }} />, {
    queryClient: newClient(),
  });
  await userEvent.click(await screen.findByRole('button', { name: 'buq-rejections.export' }));
  await waitFor(() => expect(downloadFile).toHaveBeenCalledWith(blob, 'report.csv'));
  expect(vi.mocked(exportRejections).mock.calls[0]?.[0]).toEqual(
    expect.objectContaining({ correctiveActionStatus: 'RESOLVED', sort: 'rejectedDate,desc' }),
  );
  expect(vi.mocked(exportRejections).mock.calls[0]?.[0]).not.toHaveProperty('page');
});

it('has nothing to export when no rejection matches', async () => {
  vi.mocked(fetchRejectionSummary).mockResolvedValue({ ...SUMMARY, totalRejections: 0 });
  renderPage(<ExportButton search={{}} />, { queryClient: newClient() });
  const button = await screen.findByRole('button', { name: 'buq-rejections.export' });
  await waitFor(() => expect(button).toBeDisabled());
});
