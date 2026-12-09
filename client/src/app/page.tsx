'use client';
// Home page: the current movie data. Anyone can look at it.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import type { MovieRow } from '@/lib/types';

export default function MoviesPage() {
  const [movies, setMovies] = useState<MovieRow[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    api<MovieRow[]>(`/api/movies${q}`)
      .then(setMovies)
      .catch((e) => setError(e.message));
  }, [search]);

  return (
    <>
      <h1>Movies</h1>
      {error && <div className="msg error">{error}</div>}
      <div className="card" style={{ maxWidth: 360 }}>
        <label htmlFor="search">Search by title</label>
        <input id="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Inception" />
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Title</th><th>Released</th><th>Director</th><th>Production house</th>
              <th>Average rating</th><th>Ratings</th>
            </tr>
          </thead>
          <tbody>
            {movies.map((m) => (
              <tr key={m.movie_id}>
                <td><Link href={`/movies/${m.movie_id}`}>{m.title}</Link></td>
                <td>{fmtDate(m.release_date)}</td>
                <td>{m.director ?? ''}</td>
                <td>{m.production_house ?? ''}</td>
                <td>{m.avg_rating}</td>
                <td>{m.rating_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}