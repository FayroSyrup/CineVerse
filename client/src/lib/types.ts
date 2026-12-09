// Shapes of the data the API sends.
export interface AuditRow {
  audit_id: number;
  table_name: string;
  row_id: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  changed_at: string;
  actor: string;
  reason: string | null;
  origin: 'DIRECT' | 'CASCADE';
  caused_by_audit_id: number | null;
  txn_id: string | null;
  changed_columns: string | null;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
}

export interface MovieRow {
  movie_id: number;
  title: string;
  release_date: string | null;
  duration_min: number | null;
  language: string | null;
  avg_rating: number;
  rating_count: number;
  director: string | null;
  production_house: string | null;
}