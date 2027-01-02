import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogLoadError } from '@/components/display/dialog-parts';
import { formatTimestamp } from '@/components/form/date-value';
import { SettingsItem, SettingsList } from '@/components/form/settings-list';
import {
  FormDialog,
  FormDialogBody,
  FormDialogCancel,
  FormDialogDescription,
  FormDialogFooter,
  FormDialogHeader,
  FormDialogTitle,
} from '@/components/form-dialog/form-dialog';
import { useDialogTarget } from '@/components/form-dialog/use-dialog-target';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { rejectionHistoryOptions } from '@/features/buq-rejections/api/queries';
import { CorrectiveActionBadge } from '@/features/buq-rejections/components/corrective-action';
import {
  type DateOptions,
  followUpText,
  STAGE_LABELS,
  statusLabel,
} from '@/features/buq-rejections/lib/labels';
import type { BuqRejectionItem } from '@/features/buq-rejections/lib/types';
import { deploymentTimeZoneOptions } from '@/features/reference-data/api/queries';
import { orEmpty } from '@/lib/empty-value';

type HistoryDialogProps = {
  buqId: string | undefined;
  rejectionId: string | undefined;
  onClose: () => void;
};

export function HistoryDialog({ buqId, rejectionId, onClose }: HistoryDialogProps) {
  const target = buqId ? `${buqId}:${rejectionId ?? ''}` : undefined;
  const { shown, dialogProps } = useDialogTarget(target, onClose);
  const [shownBuq = '', shownRejection] = (shown ?? '').split(':');
  return (
    <FormDialog {...dialogProps()}>
      {shown && <HistoryContent buqId={shownBuq} key={shown} rejectionId={shownRejection} />}
    </FormDialog>
  );
}

function HistoryContent({
  buqId,
  rejectionId,
}: {
  buqId: string;
  rejectionId: string | undefined;
}) {
  const { t, i18n } = useTranslation();
  const history = useQuery(rejectionHistoryOptions(buqId));
  const zone = useQuery(deploymentTimeZoneOptions());
  const title = t('buq-rejections.history-title');
  const dates = { language: i18n.language, timeZone: zone.data?.zone };
  const [first] = history.data ?? [];
  const multiple = (history.data?.length ?? 0) > 1;

  if (history.error)
    return (
      <DialogLoadError
        error={history.error}
        errorTitle={t('buq-rejections.history-error')}
        onRetry={() => void history.refetch()}
        title={title}
      />
    );
  return (
    <>
      <FormDialogHeader>
        <FormDialogTitle>{title}</FormDialogTitle>
        {first && (
          <FormDialogDescription>
            <bdi>
              {[first.facilityName, first.facilityCode, first.processingPeriodName]
                .filter(Boolean)
                .join(' · ')}
            </bdi>
          </FormDialogDescription>
        )}
      </FormDialogHeader>
      <FormDialogBody>
        {history.isPending || zone.isPending ? (
          <div aria-busy className="h-64">
            <Skeleton fill />
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {first && (
              <SettingsList density="compact">
                <SettingsItem label={t('buq-rejections.region')}>
                  {orEmpty(first.regionName)}
                </SettingsItem>
                <SettingsItem label={t('buq-rejections.district')}>
                  {orEmpty(first.districtName)}
                </SettingsItem>
                <SettingsItem label={t('buq-rejections.current-status')}>
                  {orEmpty(statusLabel(t, first.currentStatus))}
                </SettingsItem>
              </SettingsList>
            )}
            {history.data?.map((item) => (
              <HistoryEntry
                dates={dates}
                item={item}
                key={item.rejectionId}
                selected={multiple && item.rejectionId === rejectionId}
              />
            ))}
            {!first && (
              <p className="text-muted-foreground text-sm">{t('buq-rejections.history-empty')}</p>
            )}
          </div>
        )}
      </FormDialogBody>
      <FormDialogFooter>
        <FormDialogCancel>{t('dialog.close')}</FormDialogCancel>
      </FormDialogFooter>
    </>
  );
}

function HistoryEntry({
  item,
  dates,
  selected,
}: {
  item: BuqRejectionItem;
  dates: DateOptions;
  selected: boolean;
}) {
  const { t } = useTranslation();
  const reasons = item.reasons.map(({ id, name }) => name ?? id);
  return (
    <section
      aria-current={selected || undefined}
      aria-labelledby={`rejection-${item.rejectionId}`}
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold text-sm" id={`rejection-${item.rejectionId}`}>
          {t('buq-rejections.number-of', {
            number: item.rejectionNumber,
            count: item.rejectionCount,
          })}
        </h3>
        <CorrectiveActionBadge item={item} />
        {selected && <Badge variant="outline">{t('buq-rejections.selected')}</Badge>}
      </div>
      <SettingsList density="compact">
        <Entry label={t('buq-rejections.rejected-on')}>
          {formatTimestamp(item.rejectedDate, dates.language, {
            time: 'short',
            timeZone: dates.timeZone,
          })}
        </Entry>
        <Entry label={t('buq-rejections.rejected-by')}>
          {item.rejectedByName ?? item.rejectedByUsername}
        </Entry>
        <Entry label={t('buq-rejections.rejected-at')}>
          {item.rejectedFromStatus && t(STAGE_LABELS[item.rejectedFromStatus])}
        </Entry>
        <Entry label={t('buq-rejections.supervisory-node')}>{item.supervisoryNodeName}</Entry>
        <Entry label={t('buq-rejections.reasons')}>
          {reasons.length > 0 && reasons.join(', ')}
        </Entry>
        <Entry label={t('buq-rejections.comments')}>
          {item.generalComments && (
            <span className="whitespace-pre-line" dir="auto">
              {item.generalComments}
            </span>
          )}
        </Entry>
        <Entry label={t('buq-rejections.follow-up')}>{followUpText(t, item, dates)}</Entry>
      </SettingsList>
    </section>
  );
}

function Entry({ label, children }: { label: string; children: ReactNode }) {
  return <SettingsItem label={label}>{children || orEmpty(null)}</SettingsItem>;
}
