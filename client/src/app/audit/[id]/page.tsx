'use client';
// One audit record: what changed, the change that caused it, and what it caused.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import AuditTable from '@/components/AuditTable';
import { Badge } from '@/components/Badge';
import Diff from '@/components/Diff';
import { api } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { fmtTime } from '@/lib/format';
import type { AuditRow } from '@/lib/types';

interface Detail {
  change: AuditRow;
  cause: AuditRow | null;
  effects: AuditRow[];
}

export default function AuditDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { ready } = useRequireLogin(true);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    api<Detail>(`/api/audit/${id}`).then(setDetail).catch((e) => setError(e.message));
  }, [ready, id]);

  if (!ready) return <p className="muted">Loading...</p>;
  if (error) return <div className="msg error">{error}</div>;
  if (!detail) return <p className="muted">Loading...</p>;

  const { change, cause, effects } = detail;

  return (
    <>
      <h1>Audit record #{change.audit_id}</h1>
      <div className="card">
        <div className="grid">
          <div><span className="muted">Action</span><br /><Badge text={change.operation} /> <Badge text={change.origin} /></div>
          <div><span className="muted">Time</span><br />{fmtTime(change.changed_at)}</div>
          <div><span className="muted">Table and row</span><br />
            <Link href={`/trace/${change.table_name.toLowerCase()}/${encodeURIComponent(change.row_id)}`}>
              {change.table_name} {change.row_id}
            </Link>
          </div>
          <div><span className="muted">Who</span><br />{change.actor}</div>
          <div><span className="muted">Why (reason)</span><br />{change.reason ?? '(none given)'}</div>
          <div><span className="muted">Transaction</span><br />
            {change.txn_id ? <Link href={`/trace/txn/${encodeURIComponent(change.txn_id)}`}>{change.txn_id}</Link> : ''}
          </div>
        </div>
      </div>

      <h2>Values before and after</h2>
      <Diff oldValues={change.old_values} newValues={change.new_values} />

      {cause && (
        <>
          <h2>This change was caused by</h2>
          <AuditTable rows={[cause]} />
        </>
      )}
      {effects.length > 0 && (
        <>
          <h2>This change caused</h2>
          <AuditTable rows={effects} />
        </>
      )}
    </>
  );
}