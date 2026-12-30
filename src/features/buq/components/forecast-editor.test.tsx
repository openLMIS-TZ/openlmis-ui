import { QueryClient, useQuery } from '@tanstack/react-query';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  approveBuqForecast,
  authorizeBuqForecast,
  editBuqQuantities,
  fetchBuqForecast,
  fetchBuqsForApproval,
  fetchBuqsForFinalApproval,
  fetchEveryOrderable,
  fetchLatestQuantityEdit,
  finalApproveBuqForecast,
  rejectBuqForecast,
  saveBuqForecast,
  submitBuqForecast,
} from '@/features/buq/api/api';
import { buqForecastOptions, buqsForFinalApprovalOptions } from '@/features/buq/api/queries';
import { ForecastForm } from '@/features/buq/components/forecast-editor';
import { type ProductInfo, productInfo } from '@/features/buq/lib/forecast';
import type { ForecastMode } from '@/features/buq/lib/forecast-actions';
import type { ForecastSearch } from '@/features/buq/lib/search';
import type { BuqForecast, BuqLineItem } from '@/features/buq/lib/types';
import { withAddedProducts } from '@/features/buq/lib/tz-forecast';
import { rejectionReasonsOptions } from '@/features/reference-data/api/queries';
import type { Orderable } from '@/features/reference-data/lib/types';
import { httpError } from '@/test-utils/http-error';
import { renderPage } from '@/test-utils/render-page';

vi.mock('@/features/buq/api/api', () => ({
  BuqMovedError: class extends Error {},
  fetchBuqForecast: vi.fn(),
  fetchBuqsForApproval: vi.fn(),
  fetchBuqsForFinalApproval: vi.fn(),
  fetchEveryOrderable: vi.fn(),
  fetchLatestQuantityEdit: vi.fn(),
  editBuqQuantities: vi.fn(),
  downloadForecast: vi.fn(),
  finalApproveBuqForecast: vi.fn(),
  saveBuqForecast: vi.fn(),
  submitBuqForecast: vi.fn(),
  authorizeBuqForecast: vi.fn(),
  approveBuqForecast: vi.fn(),
  rejectBuqForecast: vi.fn(),
}));

const NAMES = 'ABCDEFGHIJKL'.split('').map((letter) => `Product ${letter}`);

const line = (index: number, overrides: Partial<BuqLineItem> = {}): BuqLineItem => ({
  id: `l${index}`,
  orderableId: `o${index}`,
  annualAdjustedConsumption: 10,
  verifiedAnnualAdjustedConsumption: null,
  forecastedDemand: null,
  totalCost: null,
  remark: null,
  ...overrides,
});

const FORECAST: BuqForecast = {
  id: 'b1',
  facilityId: 'f1',
  programId: 'g1',
  processingPeriodId: 'p1',
  targetYear: 2018,
  status: 'DRAFT',
  bottomUpQuantificationLineItems: NAMES.map((_, index) =>
    index === 11
      ? line(index, { verifiedAnnualAdjustedConsumption: 5, forecastedDemand: 7 })
      : line(index),
  ),
  fundingDetails: {
    sourcesOfFunds: [
      {
        sourceOfFund: { id: 's1', name: 'User fee' },
        amountUsedInLastFinancialYear: 1,
        projectedFund: 2,
      },
    ],
  },
};

const PRODUCTS: Record<string, ProductInfo> = Object.fromEntries(
  NAMES.map((name, index) => [
    `l${index}`,
    {
      consumption: 10,
      code: `C${index}`,
      name,
      unit: 'each',
      price: 1,
      category: 'Vaccines',
      buqCategory: index < 6 ? 'Pharmaceuticals' : 'Medical Supplies',
      buqClass: '',
    },
  ]),
);

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchBuqForecast).mockResolvedValue(FORECAST);
  vi.mocked(fetchLatestQuantityEdit).mockResolvedValue(null);
  vi.mocked(fetchBuqsForApproval).mockResolvedValue([{ ...AUTHORIZED, statusChanges: [] }]);
});

const AUTHORIZED: BuqForecast = {
  ...FORECAST,
  status: 'AUTHORIZED',
  bottomUpQuantificationLineItems: NAMES.map((_, index) =>
    line(index, { verifiedAnnualAdjustedConsumption: 10, forecastedDemand: 10, totalCost: 99 }),
  ),
};

const extra = (id: string, name: string): Orderable => ({
  id,
  productCode: id,
  fullProductName: name,
  description: null,
});

const ADDED = [extra('o20', 'Added One'), extra('o21', 'Added Two')];

const VIEW_ONLY: ForecastMode = {
  kind: 'create',
  rights: { create: false, authorize: false },
  skipAuthorization: false,
};

const CREATE: ForecastMode = {
  kind: 'create',
  rights: { create: true, authorize: false },
  skipAuthorization: false,
};

function Harness({
  forecast = FORECAST,
  mode = CREATE,
  mayEdit = false,
  onDone = vi.fn(),
}: {
  forecast?: BuqForecast;
  mode?: ForecastMode;
  mayEdit?: boolean;
  onDone?: () => void;
}) {
  const [search, setSearch] = useState<ForecastSearch>({});
  const [added, setAdded] = useState<Orderable[]>([]);
  const { data: current = forecast } = useQuery({
    ...buqForecastOptions(forecast.id),
    enabled: false,
  });
  return (
    <ForecastForm
      currency={{
        currencyCode: 'USD',
        currencySymbol: '$',
        currencySymbolSide: 'left',
        currencyDecimalPlaces: 2,
        groupingSize: 3,
        groupingSeparator: ',',
        decimalSeparator: '.',
      }}
      details={{
        region: 'Niassa',
        council: 'Cuamba',
        facilityType: 'Health Center',
        facilityCode: 'N003',
        facilityName: 'Cuamba, Cuamba',
        period: 'July 2017 - June 2018',
      }}
      forecast={withAddedProducts(current, added)}
      onAddProducts={setAdded}
      header={null}
      onCloseDialog={() => setSearch((previous) => ({ ...previous, dialog: undefined }))}
      mayEdit={mayEdit}
      mode={mode}
      onDone={onDone}
      onOpenDialog={(dialog) => setSearch((previous) => ({ ...previous, dialog }))}
      onSearchChange={(update) =>
        setSearch((previous) => ({
          ...previous,
          ...(typeof update === 'function' ? update(previous) : update),
        }))
      }
      products={{
        ...PRODUCTS,
        ...Object.fromEntries(
          [...added.map(({ id }) => `new-${id}`), 'l20', 'l21'].map((lineId, index) => [
            lineId,
            productInfo(ADDED[index % 2], 'g1', 0),
          ]),
        ),
      }}
      remarks={[{ id: 'r1', name: 'Outbreaks' }]}
      search={search}
      sources={[]}
    />
  );
}

const renderEditor = async (props: Parameters<typeof Harness>[0] = {}) => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Number.POSITIVE_INFINITY } },
  });
  const category = { id: 'c1', code: 'BUQ', name: 'BUQ', active: true };
  queryClient.setQueryData(rejectionReasonsOptions().queryKey, [
    {
      id: 'x1',
      code: 'x1',
      name: 'Wrong quantities',
      active: true,
      rejectionReasonCategory: category,
    },
  ]);
  renderPage(<Harness {...props} />, { queryClient });
  await screen.findByText('Product A');
  return queryClient;
};

const card = (name: string) => {
  const item = screen.getByText(name).closest('li');
  if (!item) throw new Error(`No card for ${name}`);
  return within(item);
};

const verified = (name: string) =>
  card(name).getByRole('textbox', { name: 'buq.forecast.verified' });

it('keeps an edit on page 1 after moving to page 2 and back', async () => {
  const user = userEvent.setup();
  await renderEditor();

  await user.clear(verified('Product A'));
  await user.type(verified('Product A'), '30');
  await user.click(screen.getByRole('button', { name: 'Page 2' }));
  expect(await screen.findByText('Product L')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Page 1' }));

  expect(verified('Product A')).toHaveValue('30');
  expect(card('Product A').getByRole('textbox', { name: 'buq.forecast.forecasted' })).toHaveValue(
    '30',
  );
});

it('keeps each added product with its own quantity and takes the ids of the save reply', async () => {
  const user = userEvent.setup();
  vi.mocked(fetchEveryOrderable).mockResolvedValue([extra('o0', 'Product A'), ...ADDED]);
  vi.mocked(saveBuqForecast).mockImplementation(async (body) => ({
    ...FORECAST,
    bottomUpQuantificationLineItems: body.bottomUpQuantificationLineItems.map((sent) => ({
      ...sent,
      id: sent.id ?? sent.orderableId.replace('o', 'l'),
      totalCost: sent.totalCost,
    })),
  }));
  await renderEditor();

  await user.click(screen.getByRole('button', { name: 'requisitions.edit.products.add-products' }));
  const dialog = within(await screen.findByRole('dialog'));
  expect(await dialog.findByText('Added One')).toBeInTheDocument();
  expect(dialog.queryByText('Product A')).not.toBeInTheDocument();
  for (const box of dialog.getAllByRole('checkbox', { name: /Added/ })) await user.click(box);
  await user.click(dialog.getByRole('button', { name: 'requisitions.edit.products.add-picked' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

  await user.type(verified('Added One'), '11');
  await user.type(verified('Added Two'), '22');
  expect(verified('Added One')).toHaveValue('11');
  await user.click(screen.getByRole('button', { name: 'buq.forecast.save' }));

  await waitFor(() => expect(saveBuqForecast).toHaveBeenCalledTimes(1));
  const sent = (call: number) =>
    vi
      .mocked(saveBuqForecast)
      .mock.calls[call]?.[0].bottomUpQuantificationLineItems.filter(({ orderableId }) =>
        ['o20', 'o21'].includes(orderableId),
      )
      .map(({ id, forecastedDemand }) => [id, forecastedDemand]);
  expect(sent(0)).toEqual([
    [null, 11],
    [null, 22],
  ]);

  await waitFor(() => expect(verified('Added Two')).toHaveValue('22'));
  await user.clear(verified('Added Two'));
  await user.type(verified('Added Two'), '25');
  await user.click(screen.getByRole('button', { name: 'buq.forecast.save' }));
  await waitFor(() => expect(saveBuqForecast).toHaveBeenCalledTimes(2));
  expect(sent(1)).toEqual([
    ['l20', 11],
    ['l21', 25],
  ]);
});

it('shows only the saved costs, and no way to edit, on a form the user can only read', async () => {
  await renderEditor({
    forecast: AUTHORIZED,
    mode: { ...CREATE, rights: { create: false, authorize: false } },
  });
  expect(card('Product A').getByText('$99.00')).toBeInTheDocument();
  expect(card('Product A').queryByRole('textbox')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'requisitions.edit.products.add-products' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'buq.forecast.save' })).not.toBeInTheDocument();
});

it('refuses Submit for an untouched invalid line on another page and marks that page', async () => {
  const user = userEvent.setup();
  await renderEditor();

  await user.click(screen.getByRole('button', { name: 'buq.forecast.submit' }));

  const dialog = await screen.findByRole('alertdialog');
  expect(dialog).toHaveTextContent('buq.forecast.invalid-title');
  expect(submitBuqForecast).not.toHaveBeenCalled();
  await user.click(within(dialog).getByRole('button', { name: 'dialog.close' }));

  expect(
    await screen.findByRole('button', { name: 'Page 2: Contains Invalid Rows' }),
  ).toBeInTheDocument();
  expect(card('Product L').getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
});

it('keeps the draft and shows the server message when Submit is refused', async () => {
  const user = userEvent.setup();
  vi.mocked(submitBuqForecast).mockRejectedValue(
    httpError(400, { messageKey: 'buq.error', message: 'Supervisory node is missing' }),
  );
  await renderEditor();

  await user.click(screen.getByRole('button', { name: 'Page 2' }));
  await screen.findByText('Product L');
  await user.click(card('Product L').getByRole('combobox'));
  await user.click(await screen.findByRole('option', { name: 'Outbreaks' }));
  await user.click(screen.getByRole('button', { name: 'buq.forecast.submit' }));
  const confirm = await screen.findByRole('alertdialog');
  await user.click(within(confirm).getByRole('button', { name: 'buq.forecast.submit' }));

  const failure = await screen.findByRole('alertdialog');
  expect(failure).toHaveTextContent('Supervisory node is missing');
  await waitFor(() => expect(submitBuqForecast).toHaveBeenCalledTimes(1));
  await user.click(within(failure).getByRole('button', { name: 'dialog.close' }));
  expect(card('Product L').getByRole('combobox')).toHaveTextContent('Outbreaks');
});

const completeLastLine = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: 'Page 2' }));
  await screen.findByText('Product L');
  await user.click(card('Product L').getByRole('combobox'));
  await user.click(await screen.findByRole('option', { name: 'Outbreaks' }));
};

it('sends nothing when the report moved on since the page opened', async () => {
  const user = userEvent.setup();
  vi.mocked(fetchBuqForecast).mockResolvedValue({ ...FORECAST, status: 'AUTHORIZED' });
  await renderEditor();

  await user.click(screen.getByRole('button', { name: 'buq.forecast.save' }));

  const failure = await screen.findByRole('alertdialog');
  expect(failure).toHaveTextContent('buq.forecast.moved');
  expect(saveBuqForecast).not.toHaveBeenCalled();
});

it('sends Submit & Authorize to authorize when the program skips authorization', async () => {
  const user = userEvent.setup();
  vi.mocked(authorizeBuqForecast).mockResolvedValue({ ...FORECAST, status: 'AUTHORIZED' });
  await renderEditor({ mode: { ...CREATE, skipAuthorization: true } });
  await completeLastLine(user);

  await user.click(screen.getByRole('button', { name: 'buq.forecast.submit-and-authorize' }));
  const confirm = await screen.findByRole('alertdialog');
  await user.click(
    within(confirm).getByRole('button', { name: 'buq.forecast.submit-and-authorize' }),
  );

  await waitFor(() => expect(authorizeBuqForecast).toHaveBeenCalledTimes(1));
  expect(submitBuqForecast).not.toHaveBeenCalled();
});

it('approves the loaded quantities with costs recalculated, without letting the approver edit', async () => {
  const user = userEvent.setup();
  const onDone = vi.fn();
  vi.mocked(fetchBuqForecast).mockResolvedValue(AUTHORIZED);
  vi.mocked(approveBuqForecast).mockResolvedValue({ ...AUTHORIZED, status: 'IN_APPROVAL' });
  await renderEditor({ forecast: AUTHORIZED, mode: { kind: 'approve', programId: 'g1' }, onDone });

  expect(card('Product A').queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'buq.forecast.save' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'buq.approve.approve' }));
  const confirm = await screen.findByRole('alertdialog');
  await user.click(within(confirm).getByRole('button', { name: 'buq.approve.approve' }));

  await waitFor(() => expect(onDone).toHaveBeenCalled());
  const body = vi.mocked(approveBuqForecast).mock.calls[0]?.[0];
  expect(body?.bottomUpQuantificationLineItems).toHaveLength(NAMES.length);
  expect(body?.bottomUpQuantificationLineItems[0]).toMatchObject({
    verifiedAnnualAdjustedConsumption: 10,
    forecastedDemand: 10,
    totalCost: 10,
  });
});

it('rejects with the chosen reasons and comment once a reason is picked', async () => {
  const user = userEvent.setup();
  const onDone = vi.fn();
  vi.mocked(fetchBuqForecast).mockResolvedValue(AUTHORIZED);
  vi.mocked(rejectBuqForecast).mockResolvedValue({ ...AUTHORIZED, status: 'REJECTED' });
  await renderEditor({ forecast: AUTHORIZED, mode: { kind: 'approve', programId: 'g1' }, onDone });

  await user.click(screen.getByRole('button', { name: 'buq.approve.reject' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'buq.approve.reject' }));
  expect(await within(dialog).findByText('buq.approve.reject-reasons-required')).toBeVisible();
  expect(rejectBuqForecast).not.toHaveBeenCalled();

  await user.click(within(dialog).getByRole('combobox', { name: /buq.approve.reject-reasons/ }));
  await user.click(await screen.findByRole('option', { name: 'Wrong quantities' }));
  await user.type(screen.getByLabelText('buq.approve.reject-comments'), 'Too high');
  await user.click(within(dialog).getByRole('button', { name: 'buq.approve.reject' }));

  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(rejectBuqForecast).toHaveBeenCalledWith('b1', {
    rejectionReasons: ['x1'],
    generalComments: 'Too high',
  });
});

it('keeps Approve locked while a rejection is being sent', async () => {
  const user = userEvent.setup();
  vi.mocked(fetchBuqForecast).mockResolvedValue(AUTHORIZED);
  vi.mocked(rejectBuqForecast).mockReturnValue(new Promise(() => {}));
  await renderEditor({ forecast: AUTHORIZED, mode: { kind: 'approve', programId: 'g1' } });

  await user.click(screen.getByRole('button', { name: 'buq.approve.reject' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('combobox', { name: /buq.approve.reject-reasons/ }));
  await user.click(await screen.findByRole('option', { name: 'Wrong quantities' }));
  await user.click(screen.getByLabelText('buq.approve.reject-comments'));
  await user.click(within(dialog).getByRole('button', { name: 'buq.approve.reject' }));

  await waitFor(() => expect(rejectBuqForecast).toHaveBeenCalled());
  expect(screen.getByRole('button', { name: 'buq.approve.approve', hidden: true })).toBeDisabled();
});

it("approves nothing once the forecast left this approver's list", async () => {
  const user = userEvent.setup();
  vi.mocked(fetchBuqForecast).mockResolvedValue({ ...AUTHORIZED, status: 'IN_APPROVAL' });
  vi.mocked(fetchBuqsForApproval).mockResolvedValue([]);
  await renderEditor({ forecast: AUTHORIZED, mode: { kind: 'approve', programId: 'g1' } });

  await user.click(screen.getByRole('button', { name: 'buq.approve.approve' }));
  const confirm = await screen.findByRole('alertdialog');
  await user.click(within(confirm).getByRole('button', { name: 'buq.approve.approve' }));

  expect(await screen.findByText('buq.forecast.moved')).toBeInTheDocument();
  expect(approveBuqForecast).not.toHaveBeenCalled();
});

it('rejects nothing once the forecast was approved elsewhere', async () => {
  const user = userEvent.setup();
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(fetchBuqForecast).mockResolvedValue({ ...AUTHORIZED, status: 'APPROVED' });
  await renderEditor({ forecast: AUTHORIZED, mode: { kind: 'approve', programId: 'g1' } });

  await user.click(screen.getByRole('button', { name: 'buq.approve.reject' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('combobox', { name: /buq.approve.reject-reasons/ }));
  await user.click(await screen.findByRole('option', { name: 'Wrong quantities' }));
  await user.click(screen.getByLabelText('buq.approve.reject-comments'));
  await user.click(within(dialog).getByRole('button', { name: 'buq.approve.reject' }));

  expect(await within(dialog).findByText('buq.forecast.moved')).toBeInTheDocument();
  expect(rejectBuqForecast).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
});

const APPROVED: BuqForecast = { ...AUTHORIZED, status: 'APPROVED' };
const NATIONAL: ForecastMode = { kind: 'national', programId: 'g1', zoneIds: ['z1'] };

const giveFinalApproval = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: 'buq.national.approve' }));
  const confirm = await screen.findByRole('alertdialog');
  await user.click(within(confirm).getByRole('button', { name: 'buq.national.approve' }));
};

it('gives final approval to this forecast only and returns to the summary', async () => {
  const user = userEvent.setup();
  const onDone = vi.fn();
  vi.mocked(fetchBuqForecast).mockResolvedValue(APPROVED);
  vi.mocked(fetchBuqsForFinalApproval).mockImplementation(async ({ zoneId }) =>
    zoneId === 'z2' ? [{ bottomUpQuantification: APPROVED, calculatedGroupsCosts: {} }] : [],
  );
  vi.mocked(finalApproveBuqForecast).mockResolvedValue({ ...APPROVED, status: 'APPROVED_BY_NQT' });
  await renderEditor({ forecast: APPROVED, mode: { ...NATIONAL, zoneIds: ['z1', 'z2'] }, onDone });

  expect(card('Product A').queryByRole('textbox')).not.toBeInTheDocument();
  await giveFinalApproval(user);

  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(vi.mocked(finalApproveBuqForecast).mock.calls[0]?.[0]).toMatchObject({ id: 'b1' });
  expect(fetchBuqsForFinalApproval).toHaveBeenCalledWith({
    programId: 'g1',
    periodId: 'p1',
    zoneId: 'z1',
  });
});

it('gives no final approval once the forecast left the final approval list', async () => {
  const user = userEvent.setup();
  vi.mocked(fetchBuqForecast).mockResolvedValue(APPROVED);
  vi.mocked(fetchBuqsForFinalApproval).mockResolvedValue([]);
  const queryClient = await renderEditor({ forecast: APPROVED, mode: NATIONAL });
  queryClient.setQueryData(
    buqsForFinalApprovalOptions({ programId: 'g1', periodId: 'p1', zoneId: 'z1' }).queryKey,
    [{ bottomUpQuantification: APPROVED, calculatedGroupsCosts: {} }],
  );

  await giveFinalApproval(user);

  expect(await screen.findByText('buq.forecast.moved')).toBeInTheDocument();
  expect(finalApproveBuqForecast).not.toHaveBeenCalled();
});

it('sends one final approval when Approve is pressed twice at once', async () => {
  const user = userEvent.setup();
  vi.mocked(fetchBuqForecast).mockResolvedValue(APPROVED);
  vi.mocked(fetchBuqsForFinalApproval).mockResolvedValue([
    { bottomUpQuantification: APPROVED, calculatedGroupsCosts: {} },
  ]);
  vi.mocked(finalApproveBuqForecast).mockResolvedValue({ ...APPROVED, status: 'APPROVED_BY_NQT' });
  await renderEditor({ forecast: APPROVED, mode: NATIONAL });

  await user.click(screen.getByRole('button', { name: 'buq.national.approve' }));
  const confirm = await screen.findByRole('alertdialog');
  const send = within(confirm).getByRole('button', { name: 'buq.national.approve' });
  fireEvent.click(send);
  fireEvent.click(send);

  await waitFor(() => expect(finalApproveBuqForecast).toHaveBeenCalled());
  expect(finalApproveBuqForecast).toHaveBeenCalledTimes(1);
});

const editButton = () => screen.queryByRole('button', { name: 'buq.edit-quantities.edit' });

it('edits the quantities of an authorized form with a reason, sending the changed line only', async () => {
  const user = userEvent.setup();
  vi.mocked(fetchBuqForecast).mockResolvedValue(AUTHORIZED);
  const saved: BuqForecast = {
    ...AUTHORIZED,
    bottomUpQuantificationLineItems: AUTHORIZED.bottomUpQuantificationLineItems.map((entry) =>
      entry.id === 'l0'
        ? { ...entry, verifiedAnnualAdjustedConsumption: 30, forecastedDemand: 30, totalCost: 30 }
        : entry,
    ),
  };
  vi.mocked(editBuqQuantities).mockResolvedValue(saved);
  await renderEditor({ forecast: AUTHORIZED, mayEdit: true });

  await user.click(screen.getByRole('button', { name: 'buq.edit-quantities.edit' }));
  expect(screen.getByRole('button', { name: 'buq.forecast.save' })).toBeDisabled();
  await user.clear(verified('Product A'));
  await user.type(verified('Product A'), '30');
  await user.click(screen.getByRole('button', { name: 'buq.forecast.save' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'buq.forecast.save' }));
  expect(
    await within(dialog).findByText('buq.edit-quantities.reason-required'),
  ).toBeInTheDocument();
  expect(editBuqQuantities).not.toHaveBeenCalled();
  await user.type(within(dialog).getByRole('textbox'), ' Wrong pack size ');
  await user.click(within(dialog).getByRole('button', { name: 'buq.forecast.save' }));

  await waitFor(() =>
    expect(editBuqQuantities).toHaveBeenCalledWith('b1', {
      reason: 'Wrong pack size',
      lineItems: [{ id: 'l0', verifiedAnnualAdjustedConsumption: 30, forecastedDemand: 30 }],
    }),
  );
  expect(await screen.findByText('Wrong pack size')).toBeInTheDocument();
  await waitFor(() => expect(editButton()).toBeInTheDocument());
  expect(card('Product A').queryByRole('textbox')).not.toBeInTheDocument();
});

it('hides Approve and Reject while the quantities are edited, and asks before dropping them', async () => {
  const user = userEvent.setup();
  await renderEditor({
    forecast: AUTHORIZED,
    mayEdit: true,
    mode: { kind: 'approve', programId: 'g1' },
  });

  await user.click(screen.getByRole('button', { name: 'buq.edit-quantities.edit' }));
  expect(screen.queryByRole('button', { name: 'buq.approve.approve' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'buq.approve.reject' })).not.toBeInTheDocument();
  await user.type(verified('Product A'), '5');
  await user.click(screen.getByRole('button', { name: 'buq.edit-quantities.stop' }));
  const confirm = await screen.findByRole('alertdialog');
  await user.click(within(confirm).getByRole('button', { name: 'discard-changes.discard' }));

  expect(await screen.findByRole('button', { name: 'buq.approve.approve' })).toBeInTheDocument();
  expect(card('Product A').queryByRole('textbox')).not.toBeInTheDocument();
  expect(card('Product A').getAllByText('10').length).toBeGreaterThan(0);
});

it('saves no edit once the form was sent back to the facility', async () => {
  const user = userEvent.setup();
  vi.mocked(fetchBuqForecast).mockResolvedValue({ ...AUTHORIZED, status: 'REJECTED' });
  await renderEditor({ forecast: AUTHORIZED, mayEdit: true, mode: VIEW_ONLY });

  await user.click(screen.getByRole('button', { name: 'buq.edit-quantities.edit' }));
  await user.type(verified('Product A'), '5');
  await user.click(screen.getByRole('button', { name: 'buq.forecast.save' }));
  const dialog = await screen.findByRole('dialog');
  await user.type(within(dialog).getByRole('textbox'), 'Wrong pack size');
  await user.click(within(dialog).getByRole('button', { name: 'buq.forecast.save' }));

  await waitFor(() => expect(editButton()).not.toBeInTheDocument());
  expect(editBuqQuantities).not.toHaveBeenCalled();
});

it.each([
  ['without the right', AUTHORIZED, false],
  ['on a form the facility still fills in', FORECAST, true],
])('offers no quantity edit %s', async (_, forecast, mayEdit) => {
  await renderEditor({ forecast, mayEdit });
  expect(editButton()).not.toBeInTheDocument();
});

it('shows the latest reason to anyone who opens the form', async () => {
  vi.mocked(fetchLatestQuantityEdit).mockResolvedValue({ reason: 'Stock was miscounted' });
  await renderEditor({ forecast: AUTHORIZED });
  expect(await screen.findByText('Stock was miscounted')).toBeInTheDocument();
});
