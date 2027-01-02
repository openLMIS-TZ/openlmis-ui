import {
  BUQ_PRODUCT_TYPE,
  buqImportResponseSchema,
  type FileResult,
  importResponseSchema,
} from '@/features/data-import/lib/types';
import { client } from '@/integrations/axios';

/** Large imports outlast the shared client's default timeout. */
const IMPORT_TIMEOUT = 300_000;

/** Uploads the archive; the server picks what to import from the CSV names inside it. */
export async function importData({
  file,
  type,
}: {
  file: File;
  type: string;
}): Promise<FileResult[]> {
  const body = new FormData();
  // The server's extension check is case-sensitive.
  body.append('file', file, file.name.replace(/\.zip$/i, '.zip'));
  const buq = type === BUQ_PRODUCT_TYPE;
  const { data } = await client.post<unknown>(buq ? '/importTzData' : '/importData', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: IMPORT_TIMEOUT,
  });
  if (buq) return buqImportResponseSchema.parse(data);
  return importResponseSchema.parse(data).results ?? [];
}
