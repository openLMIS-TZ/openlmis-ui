import type { TFunction } from 'i18next';
import type { MsdColumn } from '@/features/orders/msd/lib/lines';
import type { MsdLine } from '@/features/orders/msd/lib/types';

// Spreadsheet programs run a text cell that starts with one of these as a formula.
const FORMULA = /^[=+\-@\t\r]/;
const quote = (text: string) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text);

function csvValue({ type, value }: MsdColumn, line: MsdLine, t: TFunction) {
  const cell = value(line);
  if (cell === null || cell === undefined || cell === '') return '';
  if (type === 'boolean') return t(cell ? 'orders.yes' : 'orders.no');
  const text = String(cell);
  if (type === 'date') return text.slice(0, 10);
  if (type === 'datetime') return text.replace('T', ' ').slice(0, 19);
  return FORMULA.test(text) && !(type === 'number' && Number.isFinite(Number(text)))
    ? `'${text}`
    : text;
}

export function msdLinesCsv(
  columns: readonly MsdColumn[],
  lines: readonly MsdLine[],
  t: TFunction,
): string {
  const rows = [
    columns.map(({ label }) => t(label)),
    ...lines.map((line) => columns.map((column) => csvValue(column, line, t))),
  ];
  return `\uFEFF${rows.map((row) => `${row.map(quote).join(',')}\r\n`).join('')}`;
}
