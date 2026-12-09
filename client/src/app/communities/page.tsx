'use client';
// Joining or leaving a community makes a trigger update its member count.
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useRequireLogin } from '@/lib/auth';
import { fmtDate } from '@/lib/format';

interface Community {
  community_id: number;
  platform: string | null;
  creation_date: string | null;
  total_members: number;
  joined: boolean;
}

export default function CommunitiesPage() {
  const { ready } = useRequireLogin();
  const [items, setItems] = useState<Community[]>([]);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(() => {
    api<Community[]>('/api/communities')
      .then(setItems)
      .catch((e) => setMsg({ type: 'error', text: e.message }));
  }, []);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  async function toggle(c: Community) {
    setMsg(null);
    try {
      await api(`/api/communities/${c.community_id}/join`, { method: c.joined ? 'DELETE' : 'POST', reason });
      setMsg({ type: 'ok', text: c.joined ? 'You left the community' : 'You joined the community' });
      load();
    } catch (e) {
      setMsg({ type: 'error', text: e instanceof Error ? e.message : 'Something went wrong' });
    }
  }

  if (!ready) return <p className="muted">Loading...</p>;

  return (
    <>
      <h1>Fan communities</h1>
      {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
      <div className="card" style={{ maxWidth: 420 }}>
        <label htmlFor="reason">Reason (saved in the audit log)</label>
        <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional" />
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Platform</th><th>Created</th><th>Members</th><th></th></tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.community_id}>
                <td>{c.platform}</td>
                <td>{fmtDate(c.creation_date)}</td>
                <td>{c.total_members}</td>
                <td>
                  <button className={c.joined ? 'secondary' : ''} onClick={() => toggle(c)}>
                    {c.joined ? 'Leave' : 'Join'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}