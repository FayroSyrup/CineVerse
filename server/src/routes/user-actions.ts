// What a logged in user can do: rate movies and join fan communities.
import { Router } from 'express';
import { currentUser, requireAuth } from '../auth';
import { query, withAudit } from '../db';
import { HttpError, idParam, reasonOf } from '../http';

export const userActionsRouter = Router();
userActionsRouter.use(requireAuth);

userActionsRouter.get('/movies/:id/rating', async (req, res) => {
  const user = currentUser(req);
  const rows = await query(
    'SELECT rating_id, rating_value, rating_date FROM ratings WHERE movie_id = :id AND user_id = :uid',
    { id: idParam(req.params.id), uid: user.userId },
  );
  res.json(rows[0] ?? null);
});

// Adds or changes the rating. The ratings trigger updates the movie average.
userActionsRouter.put('/movies/:id/rating', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const value = req.body?.value;
  if (typeof value !== 'number' || value < 0 || value > 10) {
    throw new HttpError(400, 'Rating must be a number from 0 to 10');
  }

  await withAudit(user.email, reasonOf(req, 'Rated a movie through the web app'), async (conn) => {
    const update = await conn.execute(
      'UPDATE ratings SET rating_value = :value WHERE movie_id = :id AND user_id = :uid',
      { value, id, uid: user.userId },
    );
    if ((update.rowsAffected ?? 0) === 0) {
      await conn.execute(
        'INSERT INTO ratings (movie_id, user_id, rating_value) VALUES (:id, :uid, :value)',
        { id, uid: user.userId, value },
      );
    }
  });
  res.json({ saved: true });
});

userActionsRouter.delete('/movies/:id/rating', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const removed = await withAudit(user.email, reasonOf(req, 'Removed a rating through the web app'), async (conn) => {
    const result = await conn.execute(
      'DELETE FROM ratings WHERE movie_id = :id AND user_id = :uid',
      { id, uid: user.userId },
    );
    return result.rowsAffected ?? 0;
  });
  if (removed === 0) throw new HttpError(404, 'You have not rated this movie');
  res.json({ deleted: true });
});

userActionsRouter.get('/communities', async (req, res) => {
  const user = currentUser(req);
  const rows = await query(
    `SELECT c.community_id, c.platform, c.creation_date, c.total_members,
            CASE WHEN u.user_id IS NULL THEN 0 ELSE 1 END AS joined
     FROM fan_communities c
     LEFT JOIN user_fan_communities u ON u.community_id = c.community_id AND u.user_id = :uid
     ORDER BY c.community_id`,
    { uid: user.userId },
  );
  res.json(rows.map((r) => ({ ...r, joined: r.joined === 1 })));
});

// Joining or leaving makes a trigger update total_members.
userActionsRouter.post('/communities/:id/join', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  await withAudit(user.email, reasonOf(req, 'Joined a community through the web app'), async (conn) => {
    await conn.execute(
      'INSERT INTO user_fan_communities (user_id, community_id) VALUES (:uid, :id)',
      { uid: user.userId, id },
    );
  });
  res.status(201).json({ joined: true });
});

userActionsRouter.delete('/communities/:id/join', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  const left = await withAudit(user.email, reasonOf(req, 'Left a community through the web app'), async (conn) => {
    const result = await conn.execute(
      'DELETE FROM user_fan_communities WHERE user_id = :uid AND community_id = :id',
      { uid: user.userId, id },
    );
    return result.rowsAffected ?? 0;
  });
  if (left === 0) throw new HttpError(404, 'You are not a member of this community');
  res.json({ left: true });
});