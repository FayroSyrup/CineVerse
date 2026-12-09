'use client';
// The audit log with filters by table, user, date range and more. Admin only.
import { useEffect, useState } from 'react';
import AuditTable from '@/components/AuditTable';
import { api } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import type { AuditRow } from '@/lib/types';

interface Filters {
  table: string;
  actor: string;
  operation: string;
  origin: string;
  from: string;
  to: string;
  row: string;
}

const EMPTY: Filters = { table: '', actor: '', operation: '', origin: '', from: '', to: '', row: '' };
const LIMIT = 15;

export default function AuditPage() {
  const { ready } = useRequireLogin(true);
  const [form, setForm] = useState<Filters>(EMPTY);   // what is typed
  const [applied, setApplied] = useState<Filters>(EMPTY); // what was searched
  const [page, setPage] = useState(1);
  const [options, setOptions] = useState<{ tables: string[]; actors: string[] }>({ tables: [], actors: [] });
  const [data, setData] = useState<{ total: number; rows: AuditRow[] }>({ total: 0, rows: [] });
  const [error, setError] = useState('');

  useEffect(() => {
    if (ready) api<{ tables: string[]; actors: string[] }>('/api/audit/filters').then(setOptions).catch(() => undefined);
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    for (const [key, value] of Object.entries(applied)) {
      if (value) params.set(key, value);
    }
    api<{ total: number; rows: AuditRow[] }>(`/api/audit?${params}`)
      .then((d) => { setData(d); setError(''); })
      .catch((e) => setError(e.message));
  }, [ready, applied, page]);

  function set(key: keyof Filters, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  if (!ready) return <p className="muted">Loading...</p>;
  const pages = Math.max(1, Math.ceil(data.total / LIMIT));

  return (
    <>
      <h1>Audit log</h1>
      {error && <div className="msg error">{error}</div>}
      <div className="card">
        <div className="grid">
          <div>
            <label htmlFor="table">Table</label>
            <select id="table" value={form.table} onChange={(e) => set('table', e.target.value)}>
              <option value="">All tables</option>
              {options.tables.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="actor">User (actor)</label>
            <select id="actor" value={form.actor} onChange={(e) => set('actor', e.target.value)}>
              <option value="">All users</option>
              {options.actors.map((a) => <option key={a}>{a}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="operation">Action</label>
            <select id="operation" value={form.operation} onChange={(e) => set('operation', e.target.value)}>
              <option value="">All actions</option>
              <option>INSERT</option><option>UPDATE</option><option>DELETE</option>
            </select>
          </div>
          <div>
            <label htmlFor="origin">Origin</label>
            <select id="origin" value={form.origin} onChange={(e) => set('origin', e.target.value)}>
              <option value="">All</option>
              <option value="DIRECT">DIRECT (user action)</option>
              <option value="CASCADE">CASCADE (automatic)</option>
            </select>
          </div>
          <div><label htmlFor="from">From date</label><input id="from" type="date" value={form.from} onChange={(e) => set('from', e.target.value)} /></div>
          <div><label htmlFor="to">To date</label><input id="to" type="date" value={form.to} onChange={(e) => set('to', e.target.value)} /></div>
          <div><label htmlFor="row">Row id</label><input id="row" value={form.row} onChange={(e) => set('row', e.target.value)} placeholder="for example 4" /></div>
        </div>
        <div className="row" style={{ marginTop: '0.75rem' }}>
          <button onClick={() => { setPage(1); setApplied(form); }}>Search</button>
          <button className="secondary" onClick={() => { setForm(EMPTY); setApplied(EMPTY); setPage(1); }}>Clear</button>
        </div>
      </div>

      <p className="muted">{data.total} records found</p>
      <AuditTable rows={data.rows} />
      <div className="row" style={{ marginTop: '1rem', alignItems: 'center' }}>
        <button className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page} of {pages}</span>
        <button className="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>
  );
}