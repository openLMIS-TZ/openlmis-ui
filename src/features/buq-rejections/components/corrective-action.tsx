import {
  CheckIcon,
  CircleAlertIcon,
  type LucideIcon,
  RotateCcwIcon,
  SendIcon,
  TimerIcon,
} from 'lucide-react';
import { createContext, use } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { ACTION_LABELS, isOverdue } from '@/features/buq-rejections/lib/labels';
import type { BuqRejectionItem, CorrectiveAction } from '@/features/buq-rejections/lib/types';

const STYLES: Record<
  CorrectiveAction,
  { tone: 'warning' | 'info' | 'success' | 'secondary'; icon: LucideIcon }
> = {
  PENDING_CORRECTION: { tone: 'warning', icon: TimerIcon },
  RESUBMITTED: { tone: 'info', icon: SendIcon },
  RESOLVED: { tone: 'success', icon: CheckIcon },
  REJECTED_AGAIN: { tone: 'secondary', icon: RotateCcwIcon },
};

/** The server's limit, which arrives with the summary. */
export const OverdueDaysContext = createContext<number | undefined>(undefined);

export function CorrectiveActionBadge({ item }: { item: BuqRejectionItem }) {
  const { t } = useTranslation();
  const overdueDays = use(OverdueDaysContext);
  const overdue = isOverdue(item, overdueDays);
  const { tone, icon } = STYLES[item.correctiveActionStatus];
  const Icon = overdue ? CircleAlertIcon : icon;
  return (
    <Badge variant={overdue ? 'destructive' : tone}>
      <Icon data-icon="inline-start" />
      {t(ACTION_LABELS[item.correctiveActionStatus])}
    </Badge>
  );
}
