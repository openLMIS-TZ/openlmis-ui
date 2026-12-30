import { isAxiosError } from 'axios';
import type { ParseKeys } from 'i18next';
import {
  apiErrorText,
  apiFieldMessages,
  isApiTimeout,
  keyedApiErrorText,
  serverMessage,
} from '@/lib/api-error';
import { isOfflineError } from '@/lib/http';

export class RequisitionRetryConflict extends Error {}
export class ApprovalInProgress extends Error {}
export type RequisitionFailure =
  | { kind: 'server'; message: string }
  | { kind: 'request'; error: unknown; write: boolean; save?: boolean }
  | { kind: 'reconciling' }
  | { kind: 'forbidden' }
  | { kind: 'conflict' }
  | { kind: 'key-used' };

export function toRequisitionFailure(error: unknown, write = true): RequisitionFailure {
  if (error instanceof ApprovalInProgress) return { kind: 'server', message: error.message };
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === 409) {
    const keyUsed =
      isAxiosError(error) &&
      error.response?.data?.messageKey ===
        'requisition.error.validation.idempotencyKey.alreadyUsed';
    return { kind: keyUsed ? 'key-used' : 'conflict' };
  }
  if (error instanceof RequisitionRetryConflict) return { kind: 'conflict' };
  if (status === 403) return { kind: 'forbidden' };
  return { kind: 'request', error, write };
}

/** The requisition itself was not saved: says why, and that the changes are still on the device. */
export function toSaveFailure(error: unknown, write = true): RequisitionFailure {
  const failure = toRequisitionFailure(error, write);
  return failure.kind === 'request' ? { ...failure, save: true } : failure;
}

function saveFailureKey(error: unknown): ParseKeys | undefined {
  if (isApiTimeout(error)) return undefined;
  if (isOfflineError(error)) return 'requisitions.edit.save-error.unreachable';
  const status = isAxiosError(error) ? error.response?.status : undefined;
  if (status === undefined) return undefined;
  if (status === 413) return 'requisitions.edit.save-error.too-large';
  if (status >= 502 && status <= 504) return 'requisitions.edit.save-error.busy';
  return status >= 500 ? 'requisitions.edit.save-error.server' : undefined;
}

export function requisitionFailureText(
  failure: Extract<RequisitionFailure, { kind: 'server' | 'request' }>,
  fallback: ParseKeys,
  t: (key: ParseKeys) => string,
) {
  if (failure.kind === 'server') return failure.message;
  const { error, write, save } = failure;
  const description = apiErrorText(error, () => (save && serverMessage(error)) || t(fallback), t, {
    write,
  });
  if (description === null) return null;
  const saveKey = save && saveFailureKey(error);
  if (saveKey) return t(saveKey);
  const fields = apiFieldMessages(error)
    .map(({ key, message }) => keyedApiErrorText(key, message, t))
    .filter(Boolean);
  return fields.length ? fields.join('\n') : description;
}
