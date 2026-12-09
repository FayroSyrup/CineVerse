import Link from 'next/link';
import { fmtTime } from '@/lib/format';
import type { AuditRow } from '@/lib/types';
import { Badge } from './Badge';

// One table used by the audit log and the provenance pages.
export default function AuditTable({ rows }: { rows: AuditRow[] }) {
  if (rows.length === 0) return <p className="muted">No records found.</p>;

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Time</th>
            <th>Table</th>
            <th>Row</th>
            <th>Action</th>
            <th>Changed columns</th>
            <th>Actor</th>
            <th>Reason</th>
            <th>Origin</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.audit_id}>
              <td><Link href={`/audit/${r.audit_id}`}>#{r.audit_id}</Link></td>
              <td>{fmtTime(r.changed_at)}</td>
              <td>{r.table_name}</td>
              <td><Link href={`/trace/${r.table_name.toLowerCase()}/${encodeURIComponent(r.row_id)}`}>{r.row_id}</Link></td>
              <td><Badge text={r.operation} /></td>
              <td>{r.changed_columns ?? ''}</td>
              <td>{r.actor}</td>
              <td>{r.reason ?? ''}</td>
              <td>
                <Badge text={r.origin} />
                {r.caused_by_audit_id && <> from <Link href={`/audit/${r.caused_by_audit_id}`}>#{r.caused_by_audit_id}</Link></>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}