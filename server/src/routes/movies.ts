// Movies: public reading, admin only changes.
import { Router } from 'express';
import oracledb from 'oracledb';
import { currentUser, requireAdmin, requireAuth } from '../auth';
import { query, withAudit } from '../db';
import { HttpError, idParam, reasonOf, str } from '../http';

export const moviesRouter = Router();

// Allowed movie fields and their types.
const FIELDS: Record<string, 'text' | 'number' | 'date'> = {
  title: 'text',
  director_id: 'number',
  production_house_id: 'number',
  release_date: 'date',
  duration_min: 'number',
  language: 'text',
  description: 'text',
  subtitle: 'text',
  image_url: 'text',
};

// Checks the body and builds the column list, value expressions and binds.
function collect(body: Record<string, unknown>, needTitle: boolean) {
  const cols: string[] = [];
  const exprs: string[] = [];
  const binds: Record<string, unknown> = {};

  for (const [name, type] of Object.entries(FIELDS)) {
    if (!(name in body)) continue;
    const value = body[name];

    if (value === null || value === '') {
      if (name === 'title') throw new HttpError(400, 'Title cannot be empty');
      binds[name] = { val: null, type: oracledb.STRING };
    } else if (type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        throw new HttpError(400, `${name} must be a number`);
      }
      binds[name] = value;
    } else if (type === 'date') {
      if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new HttpError(400, `${name} must look like 2025-01-31`);
      }
      binds[name] = value;
    } else {
      if (typeof value !== 'string') throw new HttpError(400, `${name} must be text`);
      binds[name] = value;
    }

    cols.push(name);
    exprs.push(type === 'date' ? `TO_DATE(:${name}, 'YYYY-MM-DD')` : `:${name}`);
  }

  if (needTitle && !cols.includes('title')) {
    throw new HttpError(400, 'Title is required');
  }
  if (cols.length === 0) {
    throw new HttpError(400, 'Nothing to change');
  }
  return { cols, exprs, binds };
}

moviesRouter.get('/', async (req, res) => {
  const search = str(req.query.search);
  const binds: Record<string, unknown> = {};
  let where = '';
  if (search) {
    where = 'WHERE LOWER(m.title) LIKE :q';
    binds.q = `%${search.toLowerCase()}%`;
  }
  const rows = await query(
    `SELECT m.movie_id, m.title, m.release_date, m.duration_min, m.language,
            m.avg_rating, m.rating_count, d.name AS director, p.name AS production_house
     FROM movies m
     LEFT JOIN directors d ON d.director_id = m.director_id
     LEFT JOIN production_house p ON p.production_house_id = m.production_house_id
     ${where}
     ORDER BY m.movie_id`,
    binds as oracledb.BindParameters,
  );
  res.json(rows);
});

moviesRouter.get('/:id', async (req, res) => {
  const id = idParam(req.params.id);
  const movies = await query(
    `SELECT m.*, d.name AS director, p.name AS production_house
     FROM movies m
     LEFT JOIN directors d ON d.director_id = m.director_id
     LEFT JOIN production_house p ON p.production_house_id = m.production_house_id
     WHERE m.movie_id = :id`,
    { id },
  );
  if (movies.length === 0) throw new HttpError(404, 'Movie not found');

  const genres = await query(
    `SELECT g.genre_id, g.name FROM movies_genres mg
     JOIN genres g ON g.genre_id = mg.genre_id WHERE mg.movie_id = :id ORDER BY g.name`,
    { id },
  );
  const cast = await query(
    `SELECT mc.cast_id, a.name AS actor, mc.cast_name, mc.role FROM movie_cast mc
     JOIN actors a ON a.actor_id = mc.actor_id WHERE mc.movie_id = :id ORDER BY mc.cast_id`,
    { id },
  );
  const earnings = await query(
    `SELECT earning_id, budget, stream_earning, box_office_earning, total_earning
     FROM movie_earnings WHERE movie_id = :id`,
    { id },
  );
  res.json({ ...movies[0], genres, cast, earnings: earnings[0] ?? null });
});

moviesRouter.post('/', requireAuth, requireAdmin, async (req, res) => {
  const user = currentUser(req);
  const { cols, exprs, binds } = collect(req.body ?? {}, true);
  const movieId = await withAudit(user.email, reasonOf(req, 'Added a movie through the web app'), async (conn) => {
    const result = await conn.execute(
      `INSERT INTO movies (${cols.join(', ')}) VALUES (${exprs.join(', ')}) RETURNING movie_id INTO :new_id`,
      { ...binds, new_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } } as oracledb.BindParameters,
    );
    return (result.outBinds as { new_id: number[] }).new_id[0];
  });
  res.status(201).json({ movie_id: movieId });
});

moviesRouter.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const { cols, exprs, binds } = collect(req.body ?? {}, false);
  const sets = cols.map((c, i) => `${c} = ${exprs[i]}`).join(', ');
  const changed = await withAudit(user.email, reasonOf(req, 'Edited a movie through the web app'), async (conn) => {
    const result = await conn.execute(
      `UPDATE movies SET ${sets} WHERE movie_id = :id`,
      { ...binds, id } as oracledb.BindParameters,
    );
    return result.rowsAffected ?? 0;
  });
  if (changed === 0) throw new HttpError(404, 'Movie not found');
  res.json({ updated: true });
});

moviesRouter.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const removed = await withAudit(user.email, reasonOf(req, 'Removed a movie through the web app'), async (conn) => {
    const result = await conn.execute('DELETE FROM movies WHERE movie_id = :id', { id });
    return result.rowsAffected ?? 0;
  });
  if (removed === 0) throw new HttpError(404, 'Movie not found');
  res.json({ deleted: true });
});

// Admin sets earnings. A trigger works out total_earning.
moviesRouter.put('/:id/earnings', requireAuth, requireAdmin, async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const body = req.body ?? {};
  const names = ['budget', 'stream_earning', 'box_office_earning'].filter((n) => n in body);
  if (names.length === 0) throw new HttpError(400, 'Nothing to change');

  const binds: Record<string, unknown> = {};
  for (const n of names) {
    if (typeof body[n] !== 'number' || body[n] < 0) {
      throw new HttpError(400, `${n} must be a number, zero or more`);
    }
    binds[n] = body[n];
  }

  await withAudit(user.email, reasonOf(req, 'Updated earnings through the web app'), async (conn) => {
    const sets = names.map((n) => `${n} = :${n}`).join(', ');
    const update = await conn.execute(
      `UPDATE movie_earnings SET ${sets} WHERE movie_id = :id`,
      { ...binds, id } as oracledb.BindParameters,
    );
    if ((update.rowsAffected ?? 0) === 0) {
      await conn.execute(
        `INSERT INTO movie_earnings (movie_id, ${names.join(', ')})
         VALUES (:id, ${names.map((n) => `:${n}`).join(', ')})`,
        { ...binds, id } as oracledb.BindParameters,
      );
    }
  });
  res.json({ updated: true });
});