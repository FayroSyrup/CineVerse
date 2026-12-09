'use client';
// Ready made provenance answers. Admin only.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { fmtTime, show } from '@/lib/format';

interface Cascade {
  effect_id: number; changed_at: string; effect_table: string; effect_row: string; changed_columns: string | null;
  cause_id: number; cause_table: string; cause_row: string; cause_op: string; actor: string; reason: string | null;
}
interface Deletion {
  audit_id: number; changed_at: string; table_name: string; row_id: string; actor: string; reason: string | null;
  old_values: Record<string, unknown> | null;
}
interface Activity { actor: string; table_name: string; operation: string; changes: number }

type Tab = 'cascades' | 'deletions' | 'activity';

export default function ProvenancePage() {
  const { ready } = useRequireLogin(true);
  const [tab, setTab] = useState<Tab>('cascades');
  const [cascades, setCascades] = useState<Cascade[]>([]);
  const [deletions, setDeletions] = useState<Deletion[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    Promise.all([
      api<Cascade[]>('/api/provenance/cascades').then(setCascades),
      api<Deletion[]>('/api/provenance/deletions').then(setDeletions),
      api<Activity[]>('/api/provenance/activity').then(setActivity),
    ]).catch((e) => setError(e.message));
  }, [ready]);

  if (!ready) return <p className="muted">Loading...</p>;

  return (
    <>
      <h1>Provenance</h1>
      {error && <div className="msg error">{error}</div>}
      <div className="tabs">
        <button className={tab === 'cascades' ? '' : 'secondary'} onClick={() => setTab('cascades')}>Why: automatic changes</button>
        <button className={tab === 'deletions' ? '' : 'secondary'} onClick={() => setTab('deletions')}>Why: deleted records</button>
        <button className={tab === 'activity' ? '' : 'secondary'} onClick={() => setTab('activity')}>Where: activity by user</button>
      </div>

      {tab === 'cascades' && (
        <>
          <p className="muted">Every change a trigger made on its own, and the user action that caused it.</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Time</th><th>Automatic change</th><th>Columns</th><th>Caused by</th><th>User</th><th>Reason</th></tr></thead>
              <tbody>
                {cascades.map((c) => (
                  <tr key={c.effect_id}>
                    <td>{fmtTime(c.changed_at)}</td>
                    <td><Link href={`/audit/${c.effect_id}`}>#{c.effect_id}</Link> {c.effect_table} {c.effect_row}</td>
                    <td>{c.changed_columns}</td>
                    <td><Link href={`/audit/${c.cause_id}`}>#{c.cause_id}</Link> {c.cause_op} on {c.cause_table} {c.cause_row}</td>
                    <td>{c.actor}</td>
                    <td>{c.reason ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'deletions' && (
        <>
          <p className="muted">The log keeps the data of deleted rows, so removed records can still be explained.</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Time</th><th>Record</th><th>Deleted by</th><th>Reason</th><th>Data that was deleted</th></tr></thead>
              <tbody>
                {deletions.map((d) => (
                  <tr key={d.audit_id}>
                    <td>{fmtTime(d.changed_at)}</td>
                    <td><Link href={`/audit/${d.audit_id}`}>{d.table_name} {d.row_id}</Link></td>
                    <td>{d.actor}</td>
                    <td>{d.reason ?? ''}</td>
                    <td>{show(d.old_values)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'activity' && (
        <>
          <p className="muted">How many changes each person made, on which table, and what kind.</p>
          <div className="table-wrap">
            <table>
              <thead><tr><th>User</th><th>Table</th><th>Action</th><th>Changes</th></tr></thead>
              <tbody>
                {activity.map((a, i) => (
                  <tr key={i}><td>{a.actor}</td><td>{a.table_name}</td><td>{a.operation}</td><td>{a.changes}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}