import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { followUpText, formatDays, isOverdue } from '@/features/buq-rejections/lib/labels';
import {
  activeRejectionFilters,
  rejectionsSearchSchema,
  toRejectionsQuery,
} from '@/features/buq-rejections/lib/search';
import type { BuqRejectionItem } from '@/features/buq-rejections/lib/types';

const t = ((key: string, values?: object) =>
  `${key} ${JSON.stringify(values)}`) as unknown as TFunction;
const item = (values: Partial<BuqRejectionItem>) => values as BuqRejectionItem;

describe('toRejectionsQuery', () => {
  it('asks for the newest rejections first', () => {
    expect(toRejectionsQuery({})).toMatchObject({ page: 0, sort: 'rejectedDate,desc' });
  });

  it('narrows to the district when one is picked, else to the region', () => {
    expect(toRejectionsQuery({ region: 'r' }).geographicZoneId).toBe('r');
    expect(toRejectionsQuery({ region: 'r', district: 'd' }).geographicZoneId).toBe('d');
  });
});

it('drops filter values the report does not know', () => {
  const search = rejectionsSearchSchema.parse({ stage: 'DRAFT', action: 'RESOLVED', latest: 'x' });
  expect(search).toMatchObject({ stage: undefined, action: 'RESOLVED', latest: undefined });
  expect(activeRejectionFilters(search)).toBe(1);
});

describe('isOverdue', () => {
  it('counts only pending corrections past the limit', () => {
    const pending = { correctiveActionStatus: 'PENDING_CORRECTION', daysPending: 15 } as const;
    expect(isOverdue(pending)).toBe(true);
    expect(isOverdue(pending, 15)).toBe(false);
    expect(isOverdue({ ...pending, correctiveActionStatus: 'RESUBMITTED' })).toBe(false);
  });
});

describe('followUpText', () => {
  const dates = { language: 'en', timeZone: 'UTC' };

  it('formats the days for the language', () => {
    expect(formatDays(1, 'en')).toBe('1 day');
    expect(formatDays(3, 'fr')).toMatch(/^3\sjours$/);
  });

  it.each([
    [{ correctiveActionStatus: 'PENDING_CORRECTION', daysPending: 1 }, 'waiting {"days":"1 day"}'],
    [
      {
        correctiveActionStatus: 'RESUBMITTED',
        resubmittedDate: '2026-12-03T10:00:00Z',
        daysToCorrect: 2,
      },
      'resubmitted {"date":"Dec 3, 2026","days":"2 days"}',
    ],
    [
      { correctiveActionStatus: 'RESOLVED', resolvedDate: '2026-12-04T10:00:00Z' },
      'approved {"date":"Dec 4, 2026"}',
    ],
    [
      { correctiveActionStatus: 'REJECTED_AGAIN', nextRejectedDate: '2026-12-05T10:00:00Z' },
      'rejected-again {"date":"Dec 5, 2026"}',
    ],
  ] as const)('tells what happened after the rejection: %j', (values, text) => {
    expect(followUpText(t, item(values), dates)).toBe(`buq-rejections.follow-up.${text}`);
  });
});
