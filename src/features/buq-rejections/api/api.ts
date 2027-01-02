import type { RejectionFilters, RejectionsQuery } from '@/features/buq-rejections/lib/search';
import type { BuqRejectionItem, BuqRejectionSummary } from '@/features/buq-rejections/lib/types';
import { client } from '@/integrations/axios';
import { fetchReportFile } from '@/lib/fetch-report';
import type { Page } from '@/lib/types';

const PATH = '/bottomUpQuantifications/rejections';
const PERIODS_PAGE_SIZE = 1000;

export async function fetchRejections(params: RejectionsQuery) {
  const { data } = await client.get<Page<BuqRejectionItem>>(PATH, { params });
  return data;
}

export async function fetchRejectionSummary(params: RejectionFilters) {
  const { data } = await client.get<BuqRejectionSummary>(`${PATH}/summary`, { params });
  return data;
}

/** Every rejection of one BUQ, oldest first. */
export async function fetchRejectionHistory(buqId: string) {
  const { data } = await client.get<BuqRejectionItem[]>(
    `/bottomUpQuantifications/${buqId}/rejections`,
  );
  return data;
}

export async function exportRejections(params: RejectionFilters & { sort: string }) {
  const { blob, filename } = await fetchReportFile(`${PATH}/export`, { ...params, format: 'csv' });
  return { blob, filename: filename ?? 'buq_rejection_report.csv' };
}

export async function fetchForecastingPeriods(scheduleId: string) {
  const { data } = await client.get<Page<{ id: string; name: string }>>('/processingPeriods', {
    params: {
      processingScheduleId: scheduleId,
      sort: 'startDate,desc',
      page: 0,
      size: PERIODS_PAGE_SIZE,
    },
  });
  return data.content;
}
