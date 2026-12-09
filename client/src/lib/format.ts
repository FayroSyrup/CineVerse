// Small helpers to show dates and values.
export function fmtTime(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleString() : '';
}

export function fmtDate(value: string | null | undefined): string {
  return value ? new Date(value).toLocaleDateString() : '';
}

export function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return '(empty)';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}