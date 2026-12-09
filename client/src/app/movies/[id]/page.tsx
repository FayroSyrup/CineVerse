'use client';
// One movie: details, your rating, and (for admins) edit forms and the average history.
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtDate, fmtTime } from '@/lib/format';

interface MovieDetail {
  movie_id: number;
  title: string;
  release_date: string | null;
  duration_min: number | null;
  language: string | null;
  description: string | null;
  subtitle: string | null;
  avg_rating: number;
  rating_count: number;
  director: string | null;
  production_house: string | null;
  genres: { genre_id: number; name: string }[];
  cast: { cast_id: number; actor: string; cast_name: string | null; role: string | null }[];
  earnings: { stream_earning: number; box_office_earning: number; total_earning: number } | null;
}

interface AverageStep {
  audit_id: number;
  changed_at: string;
  old_avg_rating: number;
  new_avg_rating: number;
  old_rating_count: number;
  new_rating_count: number;
  rating_op: string;
  rating_added: number | null;
  rated_by: string;
}

export default function MovieDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [steps, setSteps] = useState<AverageStep[]>([]);
  const [myRating, setMyRating] = useState('');
  const [reason, setReason] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [duration, setDuration] = useState('');
  const [stream, setStream] = useState('');
  const [boxOffice, setBoxOffice] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const m = await api<MovieDetail>(`/api/movies/${id}`);
      setMovie(m);
      setSubtitle(m.subtitle ?? '');
      setDescription(m.description ?? '');
      setDuration(m.duration_min?.toString() ?? '');
      setStream(m.earnings?.stream_earning?.toString() ?? '');
      setBoxOffice(m.earnings?.box_office_earning?.toString() ?? '');
      if (user) {
        const r = await api<{ rating_value: number } | null>(`/api/movies/${id}/rating`);
        setMyRating(r ? String(r.rating_value) : '');
      }
      if (isAdmin) {
        setSteps(await api<AverageStep[]>(`/api/provenance/movies/${id}/average-history`));
      }
    } catch (e) {
      setMsg({ type: 'error', text: e instanceof Error ? e.message : 'Could not load the movie' });
    }
  }, [id, user, isAdmin]);

  useEffect(() => {
    load();
  }, [load]);

  // Runs a change, shows the result, then reloads the data.
  async function act(text: string, run: () => Promise<unknown>) {
    setMsg(null);
    try {
      await run();
      setMsg({ type: 'ok', text });
      await load();
    } catch (e) {
      setMsg({ type: 'error', text: e instanceof Error ? e.message : 'Something went wrong' });
    }
  }

  if (!movie) return msg ? <div className={`msg ${msg.type}`}>{msg.text}</div> : <p className="muted">Loading...</p>;

  return (
    <>
      <h1>{movie.title}</h1>
      {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}

      <div className="card">
        <div className="grid">
          <div><span className="muted">Released</span><br />{fmtDate(movie.release_date)}</div>
          <div><span className="muted">Duration</span><br />{movie.duration_min ? `${movie.duration_min} min` : ''}</div>
          <div><span className="muted">Language</span><br />{movie.language ?? ''}</div>
          <div><span className="muted">Director</span><br />{movie.director ?? ''}</div>
          <div><span className="muted">Production house</span><br />{movie.production_house ?? ''}</div>
          <div><span className="muted">Average rating</span><br />{movie.avg_rating} ({movie.rating_count} ratings)</div>
          <div><span className="muted">Genres</span><br />{movie.genres.map((g) => g.name).join(', ')}</div>
          <div><span className="muted">Total earning</span><br />{movie.earnings ? movie.earnings.total_earning.toLocaleString() : ''}</div>
        </div>
        <p>{movie.description}</p>
        {movie.subtitle && <p className="muted">Subtitles: {movie.subtitle}</p>}
        <p><b>Cast:</b> {movie.cast.map((c) => `${c.actor} (${c.cast_name ?? ''})`).join(', ')}</p>
        {isAdmin && <Link href={`/trace/movies/${movie.movie_id}`}>See the full change history of this movie</Link>}
      </div>

      {user && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Your rating</h2>
          <div className="grid">
            <div>
              <label htmlFor="rating">Rating (0 to 10)</label>
              <input id="rating" type="number" min={0} max={10} step={0.1} value={myRating} onChange={(e) => setMyRating(e.target.value)} />
            </div>
            <div>
              <label htmlFor="reason">Reason (saved in the audit log)</label>
              <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why are you making this change?" />
            </div>
          </div>
          <div className="row" style={{ marginTop: '0.75rem' }}>
            <button
              disabled={myRating === ''}
              onClick={() => act('Rating saved', () => api(`/api/movies/${id}/rating`, { method: 'PUT', body: { value: Number(myRating) }, reason }))}
            >
              Save rating
            </button>
            <button
              className="secondary"
              onClick={() => act('Rating removed', () => api(`/api/movies/${id}/rating`, { method: 'DELETE', reason }))}
            >
              Remove my rating
            </button>
          </div>
        </div>
      )}

      {isAdmin && (
        <>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Admin: edit details</h2>
            <div className="grid">
              <div><label htmlFor="subtitle">Subtitle</label><input id="subtitle" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} /></div>
              <div><label htmlFor="duration">Duration (minutes)</label><input id="duration" type="number" value={duration} onChange={(e) => setDuration(e.target.value)} /></div>
            </div>
            <label htmlFor="description" style={{ marginTop: '0.75rem' }}>Description</label>
            <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />
            <button
              style={{ marginTop: '0.75rem' }}
              onClick={() => act('Movie updated', () => api(`/api/movies/${id}`, {
                method: 'PUT',
                body: { subtitle, description, duration_min: duration === '' ? null : Number(duration) },
                reason,
              }))}
            >
              Save details
            </button>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0 }}>Admin: earnings</h2>
            <div className="grid">
              <div><label htmlFor="stream">Streaming earning</label><input id="stream" type="number" min={0} value={stream} onChange={(e) => setStream(e.target.value)} /></div>
              <div><label htmlFor="box">Box office earning</label><input id="box" type="number" min={0} value={boxOffice} onChange={(e) => setBoxOffice(e.target.value)} /></div>
            </div>
            <button
              style={{ marginTop: '0.75rem' }}
              disabled={stream === '' && boxOffice === ''}
              onClick={() => act('Earnings updated', () => api(`/api/movies/${id}/earnings`, {
                method: 'PUT',
                body: {
                  ...(stream !== '' && { stream_earning: Number(stream) }),
                  ...(boxOffice !== '' && { box_office_earning: Number(boxOffice) }),
                },
                reason,
              }))}
            >
              Save earnings
            </button>
            <p className="muted">The total earning is worked out by a database trigger.</p>
          </div>

          <h2>How the average rating changed (HOW provenance)</h2>
          {steps.length === 0 ? (
            <p className="muted">No rating changes recorded for this movie yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Time</th><th>Average</th><th>Ratings</th><th>Caused by</th><th>By</th></tr>
                </thead>
                <tbody>
                  {steps.map((s) => (
                    <tr key={s.audit_id}>
                      <td>{fmtTime(s.changed_at)}</td>
                      <td>{s.old_avg_rating} to {s.new_avg_rating}</td>
                      <td>{s.old_rating_count} to {s.new_rating_count}</td>
                      <td>{s.rating_op} of {s.rating_added ?? ''}</td>
                      <td>{s.rated_by}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}