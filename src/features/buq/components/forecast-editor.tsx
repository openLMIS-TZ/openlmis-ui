import { useStore } from '@tanstack/react-form';
import { useIsMutating, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import type { ParseKeys } from 'i18next';
import { Loader2Icon } from 'lucide-react';
import { type ReactNode, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { DiscardChangesDialog } from '@/components/display/discard-changes-dialog';
import { InvalidSubmitDialog } from '@/components/display/invalid-submit-dialog';
import { useDialogTarget } from '@/components/form-dialog/use-dialog-target';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Workspace, WorkspaceContent, WorkspaceFooter } from '@/components/workspace/workspace';
import {
  approveBuqForecast,
  authorizeBuqForecast,
  BuqMovedError,
  editBuqQuantities,
  type ForecastBody,
  finalApproveBuqForecast,
  saveBuqForecast,
  submitBuqForecast,
} from '@/features/buq/api/api';
import {
  buqForecastOptions,
  buqRejectionOptions,
  buqsForApprovalOptions,
  fetchFinalApprovalIds,
  quantityEditOptions,
} from '@/features/buq/api/queries';
import { AddProductsDialog } from '@/features/buq/components/add-products-dialog';
import { buqStatusBadge } from '@/features/buq/components/buq-status-badge';
import { EditReasonDialog, editQuantitiesKey } from '@/features/buq/components/edit-reason-dialog';
import {
  type ForecastDetails,
  ForecastDetailsList,
} from '@/features/buq/components/forecast-details';
import { ForecastGrid } from '@/features/buq/components/forecast-grid';
import { ForecastNoMatches, ForecastToolbar } from '@/features/buq/components/forecast-toolbar';
import { FundingDialog } from '@/features/buq/components/funding-dialog';
import { LatestEditReason } from '@/features/buq/components/latest-edit-reason';
import { RejectDialog, rejectKey } from '@/features/buq/components/reject-dialog';
import { RejectionDialog } from '@/features/buq/components/rejection-dialog';
import { usePeriodNames } from '@/features/buq/components/use-buq-periods';
import { useForecastForm } from '@/features/buq/components/use-forecast-form';
import {
  type ForecastDraft,
  forecastBody,
  forecastTotals,
  fundingComplete,
  initialDraft,
  type LineDraft,
  lineValid,
  numberError,
  numbersValid,
  type ProductInfo,
  productInfo,
  sortModels,
} from '@/features/buq/lib/forecast';
import {
  canViewRejection,
  type ForecastAction,
  type ForecastMode,
  forecastActions,
} from '@/features/buq/lib/forecast-actions';
import { formatMoney } from '@/features/buq/lib/money';
import {
  editedQuantities,
  hasEditableQuantities,
  mayEditQuantities,
} from '@/features/buq/lib/quantity-edit';
import { regionOf } from '@/features/buq/lib/region';
import type { ForecastSearch } from '@/features/buq/lib/search';
import type { BuqForecast, NamedItem } from '@/features/buq/lib/types';
import {
  addedLineId,
  BLANK_LINE,
  buqCategories,
  isAddedLine,
  matchingModels,
  savedCosts,
  withAddedProducts,
} from '@/features/buq/lib/tz-forecast';
import {
  buqRemarksOptions,
  buqSourcesOfFundsOptions,
  currencySettingsOptions,
  facilityOptions,
  orderablesByIdsOptions,
  processingPeriodOptions,
} from '@/features/reference-data/api/queries';
import type { CurrencySettings, Orderable } from '@/features/reference-data/lib/types';
import { useCardLayout } from '@/hooks/use-card-view';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useSessionMutation } from '@/hooks/use-session-mutation';
import { apiErrorText } from '@/lib/api-error';
import { decimalMark } from '@/lib/decimal';
import { queryKeys } from '@/lib/key-factory';
import type { Permissions } from '@/lib/permissions';
import { reportApiError } from '@/lib/report-error';
import { revealField } from '@/lib/reveal-field';
import { type SearchChange, toPaginationState } from '@/lib/table-search';

type WriteAction = Exclude<ForecastAction, 'reject'>;
type SendAction = Exclude<WriteAction, 'save'>;

const NO_PRODUCTS: readonly Orderable[] = [];
const noop = () => {};

const orderableIdsOf = (forecast: BuqForecast) =>
  forecast.bottomUpQuantificationLineItems.map(({ orderableId }) => orderableId);

type ForecastPageProps = {
  header: ReactNode;
  search: ForecastSearch;
  onSearchChange: SearchChange<ForecastSearch>;
  onOpenDialog: (dialog: NonNullable<ForecastSearch['dialog']>) => void;
  onCloseDialog: () => void;
  onDone: () => void;
};

const sameLine = (a: LineDraft | undefined, b: LineDraft | undefined) =>
  a?.verified === b?.verified && a?.forecasted === b?.forecasted && a?.remarkId === b?.remarkId;

const invalidPart = (line: LineDraft) =>
  numberError(line.verified)
    ? 'verified'
    : numberError(line.forecasted)
      ? 'forecasted'
      : 'remarkId';

const FUNDING_TARGET = 'funding';

const WRITE: Record<WriteAction, (body: ForecastBody) => Promise<BuqForecast>> = {
  save: saveBuqForecast,
  submit: submitBuqForecast,
  authorize: authorizeBuqForecast,
  submitAndAuthorize: authorizeBuqForecast,
  approve: approveBuqForecast,
  finalApprove: finalApproveBuqForecast,
};

const ACTION_LABEL: Record<SendAction, ParseKeys> = {
  submit: 'buq.forecast.submit',
  authorize: 'buq.forecast.authorize',
  submitAndAuthorize: 'buq.forecast.submit-and-authorize',
  approve: 'buq.approve.approve',
  finalApprove: 'buq.national.approve',
};

const CONFIRM: Record<SendAction, ParseKeys> = {
  submit: 'buq.forecast.confirm-submit',
  authorize: 'buq.forecast.confirm-authorize',
  submitAndAuthorize: 'buq.forecast.confirm-submit-and-authorize',
  approve: 'buq.approve.confirm-approve',
  finalApprove: 'buq.national.confirm-one',
};

type Message = { title: ParseKeys; description: ParseKeys };

const DONE: Record<ForecastAction, Message> = {
  save: { title: 'buq.forecast.saved-title', description: 'buq.forecast.saved' },
  submit: { title: 'buq.forecast.submitted-title', description: 'buq.forecast.submitted' },
  authorize: { title: 'buq.forecast.authorized-title', description: 'buq.forecast.authorized' },
  submitAndAuthorize: {
    title: 'buq.forecast.authorized-title',
    description: 'buq.forecast.submitted-and-authorized',
  },
  approve: { title: 'buq.approve.approved-title', description: 'buq.approve.approved' },
  finalApprove: { title: 'buq.national.approved-title', description: 'buq.national.approved-one' },
  reject: { title: 'buq.approve.rejected-title', description: 'buq.approve.rejected' },
};

const FAILURE_TITLES: Record<WriteAction, ParseKeys> = {
  save: 'buq.forecast.send-error-title',
  submit: 'buq.forecast.send-error-title',
  authorize: 'buq.forecast.send-error-title',
  submitAndAuthorize: 'buq.forecast.send-error-title',
  approve: 'buq.approve.approve-error-title',
  finalApprove: 'buq.national.approve-error-title',
};

export function ForecastEditor({
  forecastId,
  mode,
  permissions,
  ...page
}: ForecastPageProps & {
  forecastId: string;
  mode: ForecastMode;
  permissions?: Permissions | undefined;
}) {
  const queryClient = useQueryClient();
  const [added, setAdded] = useState<readonly Orderable[]>(NO_PRODUCTS);
  const { data: stored } = useSuspenseQuery(buqForecastOptions(forecastId));
  const forecast = useMemo(() => withAddedProducts(stored, added), [stored, added]);
  const ids = useMemo(() => orderableIdsOf(stored), [stored]);
  const { data: storedOrderables } = useSuspenseQuery(orderablesByIdsOptions(ids));
  const orderables = useMemo(() => [...storedOrderables, ...added], [storedOrderables, added]);
  const { data: facility } = useSuspenseQuery(facilityOptions(forecast.facilityId));
  const { data: remarks } = useSuspenseQuery(buqRemarksOptions());
  const { data: sources } = useSuspenseQuery(buqSourcesOfFundsOptions());
  const { data: currency } = useSuspenseQuery(currencySettingsOptions());
  const periods = usePeriodNames();
  const period = periods?.find(({ id }) => id === forecast.processingPeriodId);
  const fallback = useQuery({
    ...processingPeriodOptions(forecast.processingPeriodId),
    enabled: !!periods && !period,
  }).data;
  const products = useMemo(() => {
    const byId = new Map(orderables.map((orderable) => [orderable.id, orderable]));
    return Object.fromEntries(
      forecast.bottomUpQuantificationLineItems.map((line) => [
        line.id,
        productInfo(
          byId.get(line.orderableId),
          forecast.programId,
          line.annualAdjustedConsumption ?? 0,
        ),
      ]),
    );
  }, [forecast, orderables]);
  const details: ForecastDetails = {
    region: regionOf(facility.geographicZone),
    council: facility.geographicZone.name,
    facilityType: facility.type.name ?? '',
    facilityCode: facility.code,
    facilityName: facility.name ?? '',
    period: period?.name ?? fallback?.name ?? '',
  };
  return (
    <ForecastForm
      {...page}
      currency={currency}
      details={details}
      forecast={forecast}
      key={forecast.id}
      mayEdit={mayEditQuantities(permissions, forecast.facilityId)}
      mode={mode}
      onAddProducts={(picked) => setAdded((previous) => [...previous, ...picked])}
      onSaved={(saved) => {
        // The added products are already here, so the form does not reload to show them.
        const known = new Set(orderables.map(({ id }) => id));
        const savedIds = orderableIdsOf(saved);
        if (savedIds.every((id) => known.has(id))) {
          queryClient.setQueryData(orderablesByIdsOptions(savedIds).queryKey, orderables);
        }
      }}
      products={products}
      remarks={remarks}
      sources={sources}
    />
  );
}

export function ForecastForm({
  forecast,
  products,
  remarks,
  sources,
  currency,
  mode,
  mayEdit = false,
  details,
  header,
  search,
  onSearchChange,
  onOpenDialog,
  onCloseDialog,
  onDone,
  onAddProducts = noop,
  onSaved = noop,
}: ForecastPageProps & {
  forecast: BuqForecast;
  products: Record<string, ProductInfo>;
  remarks: readonly NamedItem[];
  sources: readonly NamedItem[];
  currency: CurrencySettings;
  mode: ForecastMode;
  /** Whether the user may change the quantities once the form is past authorization. */
  mayEdit?: boolean;
  details: ForecastDetails;
  onAddProducts?: (products: Orderable[]) => void;
  onSaved?: (saved: BuqForecast) => void;
}) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const { measure, cards } = useCardLayout<HTMLDivElement>();
  const mark = decimalMark(i18n.language);
  const [baseline, setBaseline] = useState(() => initialDraft(forecast, sources, mark));
  const form = useForecastForm(baseline);
  const values = useStore(form.store, (state) => state.values);
  const [attempted, setAttempted] = useState(false);
  const [confirming, setConfirming] = useState<SendAction | null>(null);
  const [invalid, setInvalid] = useState<ParseKeys | null>(null);
  const [failure, setFailure] = useState<{ title: string; description: string } | null>(null);
  const failureDialog = useDialogTarget(failure ?? undefined, () => setFailure(null));
  const invalidTarget = useRef<string | null>(null);
  const leaving = useRef(false);
  const sending = useRef(false);
  const [rejectRefused, setRejectRefused] = useState(false);
  const [editStarted, setEditStarted] = useState(false);
  const [abandoning, setAbandoning] = useState(false);

  const actions = forecastActions(forecast.status, mode);
  const editable = actions.includes('save');
  const canEdit = mayEdit && !editable && hasEditableQuantities(forecast.status);
  const editing = canEdit && editStarted;
  const send = actions.find(
    (action): action is SendAction => action !== 'save' && action !== 'reject',
  );
  const prices = useMemo(
    () => Object.fromEntries(Object.entries(products).map(([id, info]) => [id, info.price])),
    [products],
  );
  const models = useMemo(
    () =>
      sortModels(
        forecast.bottomUpQuantificationLineItems.map((line) => ({
          lineId: line.id,
          category: products[line.id]?.category ?? '',
          name: products[line.id]?.name ?? '',
        })),
      ),
    [forecast, products],
  );
  const kept = useMemo(
    () => (mode.kind === 'create' && !editable ? savedCosts(forecast) : undefined),
    [mode.kind, editable, forecast],
  );
  const { query, category } = search;
  const shownModels = useMemo(
    () => matchingModels(models, products, { query, category }),
    [models, products, query, category],
  );
  const categories = useMemo(() => buqCategories(products), [products]);
  const heldIds = useMemo(() => orderableIdsOf(forecast), [forecast]);
  const changedIds = useMemo(
    () =>
      new Set(
        models
          .filter(
            ({ lineId }) => !sameLine(values.lines[lineId], baseline.lines[lineId] ?? BLANK_LINE),
          )
          .map(({ lineId }) => lineId),
      ),
    [models, values.lines, baseline.lines],
  );
  // An edited line is priced as it will be saved; the others keep their saved cost.
  const shownCosts = useMemo(
    () => kept && Object.fromEntries(Object.entries(kept).filter(([id]) => !changedIds.has(id))),
    [kept, changedIds],
  );
  const totals = forecastTotals(values, prices, shownCosts);
  const invalidIds = useMemo(
    () =>
      new Set(
        models
          .filter(({ lineId }) => {
            const line = values.lines[lineId];
            return line ? !(editing ? numbersValid(line) : lineValid(line)) : false;
          })
          .map(({ lineId }) => lineId),
      ),
    [models, values.lines, editing],
  );
  const shown = (lineId: string) => attempted || changedIds.has(lineId);
  const isLineInvalid = (lineId: string) => shown(lineId) && invalidIds.has(lineId);
  const fundingMissing = attempted && !!send && !fundingComplete(values.funding);
  const { pageSize } = toPaginationState(search);
  const isPageInvalid = (page: number) =>
    shownModels
      .slice(page * pageSize, (page + 1) * pageSize)
      .some(({ lineId }) => isLineInvalid(lineId));
  const dirty =
    changedIds.size > 0 ||
    models.some(({ lineId }) => isAddedLine(lineId)) ||
    JSON.stringify(values.funding) !== JSON.stringify(baseline.funding);

  const waitingIds = async () => {
    if (mode.kind === 'approve') {
      const waiting = await queryClient.fetchQuery({
        ...buqsForApprovalOptions(mode.programId),
        staleTime: 0,
      });
      return waiting.map(({ id }) => id);
    }
    if (mode.kind === 'national') {
      return fetchFinalApprovalIds(queryClient, {
        programId: mode.programId,
        periodId: forecast.processingPeriodId,
        zoneIds: mode.zoneIds,
      });
    }
    return undefined;
  };
  const ensureStillOpen = async (action: ForecastAction) => {
    const [current, waiting] = await Promise.all([
      queryClient.fetchQuery({ ...buqForecastOptions(forecast.id), staleTime: 0 }),
      waitingIds(),
    ]);
    const listed = !waiting || waiting.includes(forecast.id);
    if (!listed || !forecastActions(current.status, mode).includes(action)) {
      throw new BuqMovedError();
    }
  };
  const refreshForecast = () => {
    void queryClient.invalidateQueries({ queryKey: buqForecastOptions(forecast.id).queryKey });
    refreshLists();
  };
  const mutation = useSessionMutation({
    mutationFn: async ({ action, body }: { action: WriteAction; body: ForecastBody }) => {
      await ensureStillOpen(action);
      return WRITE[action](body);
    },
    onSuccess: async (saved, { action }) => {
      setConfirming(null);
      onSaved(saved);
      queryClient.setQueryData(buqForecastOptions(saved.id).queryKey, saved);
      if (action !== 'save') return finish(action);
      toast.success(t(DONE.save.title), { description: t(DONE.save.description) });
      const next = initialDraft(saved, sources, mark);
      setBaseline(next);
      form.reset(next);
      setAttempted(false);
      refreshLists();
    },
    onError: (error, { action }) => {
      setConfirming(null);
      if (!(error instanceof BuqMovedError)) reportApiError(error);
      const description =
        error instanceof BuqMovedError
          ? t('buq.forecast.moved')
          : apiErrorText(error, 'error.description', t);
      if (description !== null) setFailure({ title: t(FAILURE_TITLES[action]), description });
      refreshForecast();
    },
    onSettled: () => {
      sending.current = false;
    },
  });
  const refreshLists = () =>
    queryClient.removeQueries({ queryKey: [...queryKeys.buq.all, 'list'] });
  const finish = (action: Exclude<ForecastAction, 'save'>) => {
    toast.success(t(DONE[action].title), { description: t(DONE[action].description) });
    leaving.current = true;
    refreshLists();
    onDone();
  };
  const rejecting = useIsMutating({ mutationKey: rejectKey(forecast.id) }) > 0;
  const savingEdit = useIsMutating({ mutationKey: editQuantitiesKey(forecast.id) }) > 0;
  const pending = mutation.isPending || rejecting || savingEdit;
  const guard = useDiscardGuard(dirty, { pending, allowLeave: () => leaving.current });

  const showInvalid = (description: ParseKeys, lineId?: string) => {
    if (lineId) {
      const index = models.findIndex((model) => model.lineId === lineId);
      const page = Math.floor(index / pageSize);
      // The line may be outside the search or category in use.
      onSearchChange(
        { page: page ? page + 1 : undefined, query: undefined, category: undefined },
        true,
      );
      const line = values.lines[lineId];
      invalidTarget.current = `lines.${lineId}.${line ? invalidPart(line) : 'verified'}`;
    } else invalidTarget.current = FUNDING_TARGET;
    setInvalid(description);
  };
  const write = (action: WriteAction) => {
    if (sending.current) return;
    const body = forecastBody(forecast, values, prices);
    sending.current = true;
    mutation.mutate({ action, body });
  };
  const stopEditing = () => {
    form.reset(baseline);
    setAttempted(false);
    setEditStarted(false);
    setAbandoning(false);
  };
  const saveEdit = async (reason: string) => {
    const { status } = await queryClient.fetchQuery({
      ...buqForecastOptions(forecast.id),
      staleTime: 0,
    });
    if (!hasEditableQuantities(status)) throw new BuqMovedError();
    return editBuqQuantities(forecast.id, {
      reason,
      lineItems: editedQuantities(forecast, values, changedIds),
    });
  };
  const onEditSaved = (saved: BuqForecast, reason: string) => {
    queryClient.setQueryData(buqForecastOptions(saved.id).queryKey, saved);
    queryClient.setQueryData(quantityEditOptions(saved.id).queryKey, { reason });
    const next = initialDraft(saved, sources, mark);
    setBaseline(next);
    form.reset(next);
    setAttempted(false);
    setEditStarted(false);
    refreshLists();
    onCloseDialog();
    toast.success(t('buq.edit-quantities.saved-title'), {
      description: t('buq.edit-quantities.saved'),
    });
  };
  const onSave = () => {
    setAttempted(true);
    const bad = models.find(({ lineId }) => {
      const line = values.lines[lineId];
      return line ? !numbersValid(line) : false;
    });
    if (bad) showInvalid('buq.forecast.invalid-lines', bad.lineId);
    else if (editing) onOpenDialog('edit-reason');
    else write('save');
  };
  const onSend = (action: SendAction) => {
    setAttempted(true);
    const bad =
      mode.kind === 'create' ? models.find(({ lineId }) => invalidIds.has(lineId)) : undefined;
    if (bad) showInvalid('buq.forecast.invalid-lines', bad.lineId);
    else if (!fundingComplete(values.funding)) showInvalid('buq.forecast.invalid-funding');
    else setConfirming(action);
  };
  const addProducts = (picked: Orderable[]) => {
    const lines = Object.fromEntries(picked.map(({ id }) => [addedLineId(id), BLANK_LINE]));
    form.setFieldValue('lines', { ...values.lines, ...lines });
    onAddProducts(picked);
    onCloseDialog();
    toast.success(t('buq.forecast.products-added-title'), {
      description: t('buq.forecast.products-added', { count: picked.length }),
    });
  };
  const money = (value: number) => formatMoney(value, currency);
  const setFunding = (funding: ForecastDraft['funding']) => form.setFieldValue('funding', funding);

  return (
    <>
      <Workspace width="wide">
        {header}
        <WorkspaceContent>
          <div className="flex flex-col gap-4 @4xl/main:gap-6" ref={measure}>
            <div className="flex flex-wrap items-center gap-2">
              {buqStatusBadge(t, forecast.status)}
            </div>
            <LatestEditReason forecastId={forecast.id} />
            <ForecastDetailsList details={details} />
            <ForecastToolbar
              categories={categories}
              forecastId={forecast.id}
              onAddProducts={editable ? () => onOpenDialog('add-products') : undefined}
              onSearchChange={onSearchChange}
              pending={pending}
              search={search}
            />
            <ForecastGrid
              empty={
                models.length > 0 && !shownModels.length ? (
                  <ForecastNoMatches onSearchChange={onSearchChange} />
                ) : undefined
              }
              savedCosts={shownCosts}
              cards={cards}
              currency={currency}
              disabled={!(editable || editing) || pending}
              quantitiesOnly={editing}
              readOnly={!(editable || editing)}
              form={form}
              isLineInvalid={isLineInvalid}
              isPageInvalid={isPageInvalid}
              models={shownModels}
              onSearchChange={onSearchChange}
              products={products}
              remarks={remarks}
              search={search}
              shown={shown}
            />
          </div>
        </WorkspaceContent>
      </Workspace>
      <WorkspaceFooter width="wide">
        <div className="flex flex-wrap gap-2">
          {editing ? (
            <Button
              disabled={pending}
              onClick={() => (dirty ? setAbandoning(true) : stopEditing())}
              size="lg"
              variant="outline"
            >
              {t('buq.edit-quantities.stop')}
            </Button>
          ) : (
            <Button disabled={pending} onClick={onDone} size="lg" variant="outline">
              {t('buq.forecast.cancel')}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="font-medium text-sm tabular-nums">
            {t('buq.forecast.total-cost', { total: money(totals.totalCost) })}
          </span>
          <Button
            disabled={pending}
            onClick={() => onOpenDialog('funding')}
            size="lg"
            variant={fundingMissing ? 'destructive-outline' : 'outline'}
          >
            {t('buq.forecast.funding')}
          </Button>
          {canViewRejection(forecast.status, mode) && (
            <Button
              disabled={pending}
              onClick={() => onOpenDialog('rejection')}
              size="lg"
              variant="outline"
            >
              {t('buq.forecast.rejection')}
            </Button>
          )}
          {canEdit && !editing && (
            <Button
              disabled={pending}
              onClick={() => setEditStarted(true)}
              size="lg"
              variant="outline"
            >
              {t('buq.edit-quantities.edit')}
            </Button>
          )}
          {editing && (
            <Button disabled={pending || !dirty} onClick={onSave} size="lg">
              {t('buq.forecast.save')}
            </Button>
          )}
          {actions.includes('save') && (
            <Button
              disabled={pending}
              focusableWhenDisabled={pending}
              onClick={onSave}
              size="lg"
              variant="outline"
            >
              {pending && mutation.variables?.action === 'save' && (
                <Loader2Icon className="animate-spin" data-icon="inline-start" />
              )}
              {t('buq.forecast.save')}
            </Button>
          )}
          {actions.includes('reject') && !editing && (
            <Button
              disabled={pending}
              onClick={() => onOpenDialog('reject')}
              size="lg"
              variant="destructive"
            >
              {t('buq.approve.reject')}
            </Button>
          )}
          {send && !editing && (
            <Button disabled={pending} onClick={() => onSend(send)} size="lg">
              {t(ACTION_LABEL[send])}
            </Button>
          )}
        </div>
      </WorkspaceFooter>
      {editable && (
        <AddProductsDialog
          heldIds={heldIds}
          onClose={onCloseDialog}
          onSave={addProducts}
          open={search.dialog === 'add-products'}
        />
      )}
      <FundingDialog
        currency={currency}
        editable={editable && !pending}
        onClose={onCloseDialog}
        onSave={setFunding}
        open={search.dialog === 'funding'}
        required={fundingMissing}
        rows={values.funding}
        totalCost={totals.totalCost}
      />
      {canEdit && (
        <EditReasonDialog
          forecastId={forecast.id}
          onClose={onCloseDialog}
          onFailed={refreshForecast}
          onSaved={onEditSaved}
          open={editing && search.dialog === 'edit-reason'}
          save={saveEdit}
        />
      )}
      <RejectionDialog
        forecastId={forecast.id}
        onClose={onCloseDialog}
        open={search.dialog === 'rejection' && canViewRejection(forecast.status, mode)}
      />
      {(actions.includes('reject') || rejectRefused) && (
        <RejectDialog
          forecastId={forecast.id}
          onClose={() => {
            setRejectRefused(false);
            onCloseDialog();
          }}
          ensureStillOpen={() => ensureStillOpen('reject')}
          onFailed={() => {
            setRejectRefused(true);
            refreshForecast();
          }}
          onRejected={(rejected) => {
            queryClient.setQueryData(buqForecastOptions(rejected.id).queryKey, rejected);
            void queryClient.invalidateQueries({
              queryKey: buqRejectionOptions(rejected.id).queryKey,
            });
            return finish('reject');
          }}
          open={search.dialog === 'reject'}
        />
      )}
      <AlertDialog
        onOpenChange={(open) => !open && !pending && setConfirming(null)}
        open={confirming !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirming && t(ACTION_LABEL[confirming])}</AlertDialogTitle>
            <AlertDialogDescription>{confirming && t(CONFIRM[confirming])}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t('dialog.cancel')}</AlertDialogCancel>
            <Button
              disabled={pending}
              focusableWhenDisabled
              onClick={() => confirming && write(confirming)}
            >
              {pending && <Loader2Icon className="animate-spin" data-icon="inline-start" />}
              {confirming && t(ACTION_LABEL[confirming])}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <InvalidSubmitDialog
        closeLabel={t('dialog.close')}
        description={invalid ? t(invalid) : undefined}
        onOpenChange={(open) => !open && setInvalid(null)}
        onOpenChangeComplete={(open) => {
          const target = invalidTarget.current;
          if (open || !target) return;
          if (target === FUNDING_TARGET) {
            onOpenDialog('funding');
            return;
          }
          const field = document.querySelector<HTMLElement>(`[id="${target}"]`);
          if (field) revealField(field, !!field.closest('li'));
        }}
        open={invalid !== null}
        title={t('buq.forecast.invalid-title')}
      />
      <InvalidSubmitDialog
        {...failureDialog.dialogProps()}
        closeLabel={t('dialog.close')}
        description={failureDialog.shown?.description}
        title={failureDialog.shown?.title}
      />
      <DiscardChangesDialog {...guard.dialog} description={t('buq.forecast.discard')} />
      <DiscardChangesDialog
        description={t('buq.edit-quantities.discard')}
        onDiscard={stopEditing}
        onKeepEditing={() => setAbandoning(false)}
        open={abandoning}
        signingOut={false}
      />
    </>
  );
}
