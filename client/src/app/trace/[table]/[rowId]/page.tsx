'use client';
// A visual trace. For a record: all its changes in time order.
// For /trace/txn/<id>: everything changed in one transaction.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/Badge';
import Diff from '@/components/Diff';
import { api } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { fmtTime } from '@/lib/format';
import type { AuditRow } from '@/lib/types';

export default function TracePage() {
  const params = useParams<{ table: string; rowId: string }>();
  const table = decodeURIComponent(params.table);
  const rowId = decodeURIComponent(params.rowId);
  const isTxn = table === 'txn';

  const { ready } = useRequireLogin(true);
  const [events, setEvents] = useState<AuditRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    const path = isTxn
      ? `/api/audit/txn/${encodeURIComponent(rowId)}`
      : `/api/audit/record/${encodeURIComponent(table)}/${encodeURIComponent(rowId)}`;
    api<AuditRow[]>(path).then(setEvents).catch((e) => setError(e.message));
  }, [ready, isTxn, table, rowId]);

  if (!ready) return <p className="muted">Loading...</p>;
  if (error) return <div className="msg error">{error}</div>;
  if (!events) return <p className="muted">Loading...</p>;

  return (
    <>
      <h1>{isTxn ? `Transaction ${rowId}` : `History of ${table.toUpperCase()} ${rowId}`}</h1>
      <p className="muted">
        {isTxn
          ? 'All changes that were saved together, in the order they happened.'
          : 'Every change to this record, oldest first. Rows loaded before auditing started have no history until someone changes them.'}
      </p>
      {events.length === 0 && <p>No changes recorded.</p>}
      <div className="timeline">
        {events.map((e) => (
          <div className="event" key={e.audit_id}>
            <div>
              <Badge text={e.operation} /> <Badge text={e.origin} />{' '}
              <b>{isTxn ? `${e.table_name} ${e.row_id}` : fmtTime(e.changed_at)}</b>
            </div>
            <div className="muted">
              {isTxn && <>{fmtTime(e.changed_at)}. </>}
              By {e.actor}. Reason: {e.reason ?? '(none given)'}.{' '}
              <Link href={`/audit/${e.audit_id}`}>Open #{e.audit_id}</Link>
              {e.caused_by_audit_id && <> Caused by <Link href={`/audit/${e.caused_by_audit_id}`}>#{e.caused_by_audit_id}</Link>.</>}
            </div>
            <div style={{ marginTop: '0.5rem' }}>
              <Diff oldValues={e.old_values} newValues={e.new_values} onlyChanged={e.operation === 'UPDATE'} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}