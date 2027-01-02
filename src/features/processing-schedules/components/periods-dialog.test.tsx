import { QueryClient } from '@tanstack/react-query';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createProcessingPeriod,
  createProcessingPeriodFromAnyDate,
  deleteProcessingPeriod,
  fetchLatestPeriod,
  fetchProcessingPeriodsPage,
  fetchProcessingSchedule,
} from '@/features/processing-schedules/api/api';
import { PeriodsDialog } from '@/features/processing-schedules/components/periods-dialog';
import type { SchedulesSearch } from '@/features/processing-schedules/lib/search';
import { httpError } from '@/test-utils/http-error';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/processing-schedules/api/api', () => ({
  createProcessingPeriod: vi.fn(),
  createProcessingPeriodFromAnyDate: vi.fn(),
  deleteProcessingPeriod: vi.fn(),
  fetchLatestPeriod: vi.fn(),
  fetchProcessingSchedule: vi.fn(),
  fetchProcessingPeriodsPage: vi.fn(),
  fetchProcessingSchedulesPage: vi.fn(),
}));

const schedule = { id: 's1', code: 'M', name: 'Monthly' };
const period = {
  id: 'p1',
  name: 'January',
  startDate: '2026-01-01',
  endDate: '2026-01-31',
  processingSchedule: schedule,
};
const latest = { content: [period], totalElements: 1, totalPages: 1, number: 0, size: 1 };

function renderDialog() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onAdded = vi.fn();
  const onClose = vi.fn();
  renderPage(
    <PeriodsDialog
      target={schedule.id}
      search={{}}
      onSearchChange={vi.fn()}
      onAdded={onAdded}
      onClose={onClose}
    />,
    { queryClient },
  );
  return { onAdded, onClose, queryClient };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(1000);
  vi.mocked(fetchLatestPeriod).mockResolvedValue(latest);
  vi.mocked(fetchProcessingSchedule).mockResolvedValue(schedule);
  vi.mocked(fetchProcessingPeriodsPage).mockResolvedValue(latest);
});

describe('PeriodsDialog', () => {
  it('resets table scrolling on paging while keeping keyboard focus on Next', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchProcessingPeriodsPage).mockImplementation(async ({ page }) => ({
      ...latest,
      content: [{ ...period, id: `p${page}`, name: ['January', 'February', 'March'][page] }],
      totalElements: 30,
      totalPages: 3,
      number: page,
      size: 10,
    }));
    function PagedDialog() {
      const [search, setSearch] = useState<SchedulesSearch>({});
      return (
        <PeriodsDialog
          target={schedule.id}
          search={search}
          onSearchChange={(update) =>
            setSearch((previous) => ({
              ...previous,
              ...(typeof update === 'function' ? update(previous) : update),
            }))
          }
          onAdded={vi.fn()}
          onClose={vi.fn()}
        />
      );
    }
    renderPage(<PagedDialog />);
    await screen.findByRole('cell', { name: 'January' });
    const table = screen.getByRole('table');
    const scroller = table.parentElement;
    if (!scroller) throw new Error('Missing table scroll container');
    scroller.scrollTop = 100;
    scroller.scrollLeft = 50;
    const next = screen.getByRole('button', { name: 'Next Page' });
    act(() => next.focus());
    await user.keyboard('{Enter}');
    await screen.findByRole('cell', { name: 'February' });
    expect(next).toHaveFocus();
    expect(scroller.scrollTop).toBe(0);
    expect(scroller.scrollLeft).toBe(50);
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('cell', { name: 'March' })).toBeInTheDocument();
  });

  it('scrolls phone cards to the top once a slow next page arrives', async () => {
    const user = userEvent.setup();
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400);
    const scroll = vi.fn();
    HTMLElement.prototype.scrollIntoView = scroll;
    let release = () => {};
    vi.mocked(fetchProcessingPeriodsPage).mockImplementation(async ({ page }) => {
      if (page > 0) await new Promise<void>((resolve) => (release = resolve));
      return {
        ...latest,
        content: [{ ...period, id: `p${page}`, name: ['January', 'February'][page] }],
        totalElements: 20,
        totalPages: 2,
        number: page,
        size: 10,
      };
    });
    function PagedDialog() {
      const [search, setSearch] = useState<SchedulesSearch>({});
      return (
        <PeriodsDialog
          target={schedule.id}
          search={search}
          onSearchChange={(update) =>
            setSearch((previous) => ({
              ...previous,
              ...(typeof update === 'function' ? update(previous) : update),
            }))
          }
          onAdded={vi.fn()}
          onClose={vi.fn()}
        />
      );
    }
    renderPage(<PagedDialog />);
    await screen.findByText('January');
    await user.click(screen.getByRole('button', { name: 'Next Page' }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    act(() => release());
    await screen.findByText('February');
    await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
  });

  it('starts the period reads while the schedule detail is still loading', async () => {
    let resolveSchedule!: (value: typeof schedule) => void;
    vi.mocked(fetchProcessingSchedule).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSchedule = resolve;
        }),
    );
    renderDialog();
    await waitFor(() => {
      expect(fetchLatestPeriod).toHaveBeenCalledWith(schedule.id);
      expect(fetchProcessingPeriodsPage).toHaveBeenCalledWith({
        processingScheduleId: schedule.id,
        page: 0,
        size: 10,
        sort: 'startDate,asc',
      });
    });
    await act(async () => resolveSchedule(schedule));
    expect(await screen.findByRole('cell', { name: 'January' })).toBeInTheDocument();
  });

  it('prefills and locks the start from the latest period', async () => {
    renderDialog();
    const start = await screen.findByRole('textbox', {
      name: /processing-schedules.periods.start-date/,
    });
    expect(start).toBeDisabled();
    expect(start).toHaveValue('01/02/2026');
  });

  it('keeps the first start empty and editable with its guidance', async () => {
    vi.mocked(fetchLatestPeriod).mockResolvedValue({ ...latest, content: [], totalElements: 0 });
    renderDialog();
    const start = await screen.findByRole('textbox', {
      name: /processing-schedules.periods.start-date/,
    });
    expect(start).toBeEnabled();
    expect(start).toHaveValue('');
    expect(start).toHaveAccessibleDescription('processing-schedules.periods.start-hint');
  });

  it('rejects a typed end date equal to the locked start date', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.type(await screen.findByLabelText(/processing-schedules.periods.name/), 'February');
    const end = screen.getByRole('textbox', { name: /processing-schedules.periods.end-date/ });
    await user.type(end, '01/02/2026');
    await user.click(screen.getByRole('button', { name: 'processing-schedules.period-form.add' }));

    expect(end).toHaveAccessibleDescription('processing-schedules.period-form.end-after-start');
    expect(createProcessingPeriod).not.toHaveBeenCalled();
  });

  it('keeps a refused draft, shows the server reason and refreshes its locked start', async () => {
    const user = userEvent.setup();
    vi.mocked(createProcessingPeriod).mockRejectedValue(
      httpError(400, {
        messageKey: 'referenceData.error.processingPeriod.gap.between.lastEndDate.and.startDate',
        message: 'Start date should be one day after last added end date',
      }),
    );
    const { onAdded, onClose } = renderDialog();
    await user.type(await screen.findByLabelText(/processing-schedules.periods.name/), 'February');
    await user.type(screen.getByLabelText(/processing-schedules.description/), 'Keep this draft');
    await user.click(
      screen.getByRole('switch', { name: /processing-schedules.periods.report-only/ }),
    );
    await user.click(
      screen.getByRole('button', { name: /Open Calendar processing-schedules.periods.end-date/ }),
    );
    const calendar = await screen.findByRole('dialog', {
      name: /processing-schedules.periods.end-date/,
    });
    await user.click(await within(calendar).findByRole('button', { name: /February 28th, 2026/ }));
    vi.mocked(fetchLatestPeriod).mockResolvedValue({
      ...latest,
      content: [{ ...period, endDate: '2026-02-10' }],
      totalElements: 2,
    });
    await user.click(screen.getByRole('button', { name: 'processing-schedules.period-form.add' }));
    expect(
      await screen.findByText('Start date should be one day after last added end date'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole('textbox', { name: /processing-schedules.periods.start-date/ }),
      ).toHaveValue('11/02/2026'),
    );
    expect(screen.getByDisplayValue('February')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Keep this draft')).toBeInTheDocument();
    expect(
      screen.getByRole('textbox', { name: /processing-schedules.periods.end-date/ }),
    ).toHaveValue('28/02/2026');
    expect(
      screen.getByRole('switch', { name: /processing-schedules.periods.report-only/ }),
    ).toBeChecked();
    expect(createProcessingPeriod).toHaveBeenCalledWith({
      processingSchedule: schedule,
      name: 'February',
      description: 'Keep this draft',
      startDate: '2026-02-01',
      endDate: '2026-02-28',
      extraData: { reportOnly: true },
    });
    expect(onAdded).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not navigate after unmounting during a save', async () => {
    const user = userEvent.setup();
    let resolveCreate!: (saved: typeof period) => void;
    vi.mocked(createProcessingPeriod).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );
    const { onAdded, queryClient } = renderDialog();
    await user.type(await screen.findByLabelText(/processing-schedules.periods.name/), 'February');
    await user.click(
      screen.getByRole('button', { name: /Open Calendar processing-schedules.periods.end-date/ }),
    );
    const calendar = await screen.findByRole('dialog', {
      name: /processing-schedules.periods.end-date/,
    });
    await user.click(await within(calendar).findByRole('button', { name: /February 28th, 2026/ }));
    await user.click(screen.getByRole('button', { name: 'processing-schedules.period-form.add' }));
    await waitFor(() => expect(createProcessingPeriod).toHaveBeenCalled());
    cleanup();
    await act(async () => {
      resolveCreate({ ...period, id: 'p2', name: 'February' });
    });
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(onAdded).not.toHaveBeenCalled();
  });

  it('finishes a saved add even when the refreshed count cannot load', async () => {
    const user = userEvent.setup();
    vi.mocked(createProcessingPeriod).mockResolvedValue({
      ...period,
      id: 'p2',
      name: 'February',
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    });
    const { onAdded } = renderDialog();
    await user.type(await screen.findByLabelText(/processing-schedules.periods.name/), 'February');
    await user.click(
      screen.getByRole('button', { name: /Open Calendar processing-schedules.periods.end-date/ }),
    );
    const calendar = await screen.findByRole('dialog', {
      name: /processing-schedules.periods.end-date/,
    });
    await user.click(await within(calendar).findByRole('button', { name: /February 28th, 2026/ }));
    vi.mocked(fetchLatestPeriod).mockRejectedValue(httpError(503, {}));
    await user.click(screen.getByRole('button', { name: 'processing-schedules.period-form.add' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalledWith(schedule.id, 2));
    expect(screen.getByLabelText(/processing-schedules.periods.name/)).toHaveValue('');
    expect(screen.getByLabelText(/processing-schedules.description/)).toHaveValue('');
    const start = screen.getByRole('textbox', { name: /processing-schedules.periods.start-date/ });
    expect(start).toBeDisabled();
    expect(start).toHaveValue('01/03/2026');
    expect(
      screen.getByRole('textbox', { name: /processing-schedules.periods.end-date/ }),
    ).toHaveValue('');
    expect(
      screen.getByRole('switch', { name: /processing-schedules.periods.report-only/ }),
    ).not.toBeChecked();
  });

  const startField = () =>
    screen.getByRole('textbox', { name: /processing-schedules.periods.start-date/ });
  const chooseStart = () =>
    screen.findByRole('switch', { name: /processing-schedules.period-form.choose-start/ });

  it('adds a period from a chosen start date', async () => {
    const user = userEvent.setup();
    vi.mocked(createProcessingPeriodFromAnyDate).mockResolvedValue({
      ...period,
      id: 'p0',
      name: 'Mid January',
      startDate: '2025-12-15',
      endDate: '2026-01-15',
    });
    const { onAdded } = renderDialog();
    await user.click(await chooseStart());
    expect(startField()).toBeEnabled();
    await user.type(screen.getByLabelText(/processing-schedules.periods.name/), 'Mid January');
    await user.clear(startField());
    await user.type(startField(), '15/12/2025');
    await user.type(
      screen.getByRole('textbox', { name: /processing-schedules.periods.end-date/ }),
      '15/01/2026',
    );
    await user.click(screen.getByRole('button', { name: 'processing-schedules.period-form.add' }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(createProcessingPeriodFromAnyDate).toHaveBeenCalledWith({
      processingSchedule: schedule,
      name: 'Mid January',
      startDate: '2025-12-15',
      endDate: '2026-01-15',
    });
    expect(createProcessingPeriod).not.toHaveBeenCalled();
    await waitFor(() => expect(startField()).toHaveValue('01/02/2026'));
    expect(startField()).toBeDisabled();
  });

  it('puts the start date back when choosing it is turned off', async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(await chooseStart());
    await user.clear(startField());
    await user.type(startField(), '15/12/2025');
    await user.click(await chooseStart());
    expect(startField()).toHaveValue('01/02/2026');
    expect(startField()).toBeDisabled();
  });

  const openDelete = async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(
      await screen.findByRole('button', { name: 'processing-schedules.periods.delete-period' }),
    );
    const dialog = await screen.findByRole('alertdialog');
    return { user, dialog };
  };
  const confirm = { name: 'processing-schedules.periods.delete' };

  it('deletes a period once confirmed and moves the next start back', async () => {
    vi.mocked(deleteProcessingPeriod).mockResolvedValue();
    const { user, dialog } = await openDelete();
    expect(deleteProcessingPeriod).not.toHaveBeenCalled();
    vi.mocked(fetchLatestPeriod).mockResolvedValue({
      ...latest,
      content: [{ ...period, id: 'p0', startDate: '2025-12-01', endDate: '2025-12-31' }],
    });
    await user.click(within(dialog).getByRole('button', confirm));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(vi.mocked(deleteProcessingPeriod).mock.calls[0]?.[0]).toBe('p1');
    await waitFor(() => expect(startField()).toHaveValue('01/01/2026'));
  });

  it('says why a period with requisitions stays', async () => {
    vi.mocked(deleteProcessingPeriod).mockRejectedValue(
      httpError(500, {
        message: 'This processing period  is already used in requisitions : p1',
      }),
    );
    const { user, dialog } = await openDelete();
    await user.click(within(dialog).getByRole('button', confirm));
    expect(
      await within(dialog).findByText('processing-schedules.periods.delete-in-use'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', confirm)).toBeNull();
  });
});
