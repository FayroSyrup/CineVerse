// Login, register and "who am I".
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import oracledb from 'oracledb';
import { currentUser, requireAuth, signToken, type AuthUser } from '../auth';
import { query, withAudit } from '../db';
import { HttpError, str } from '../http';

export const authRouter = Router();

authRouter.post('/login', async (req, res) => {
  const email = str(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) {
    throw new HttpError(400, 'Email and password are required');
  }

  const rows = await query(
    'SELECT user_id, name, email, password_hash, role FROM users WHERE LOWER(email) = LOWER(:email)',
    { email },
  );
  const row = rows[0];
  const ok = row ? await bcrypt.compare(password, row.password_hash) : false;
  if (!row || !ok) {
    throw new HttpError(401, 'Wrong email or password');
  }

  const user: AuthUser = { userId: row.user_id, email: row.email, name: row.name, role: row.role };
  res.json({ token: signToken(user), user });
});

authRouter.post('/register', async (req, res) => {
  const name = str(req.body?.name);
  const email = str(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name || !email || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new HttpError(400, 'A name and a valid email are required');
  }
  if (password.length < 8) {
    throw new HttpError(400, 'Password must be at least 8 characters');
  }

  const hash = await bcrypt.hash(password, 10);
  // The new user is the actor of their own sign up.
  const userId = await withAudit(email, 'Registered through the web app', async (conn) => {
    const result = await conn.execute(
      `INSERT INTO users (name, email, password_hash)
       VALUES (:name, :email, :hash)
       RETURNING user_id INTO :new_id`,
      { name, email, hash, new_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER } },
    );
    return (result.outBinds as { new_id: number[] }).new_id[0];
  });

  const user: AuthUser = { userId, email, name, role: 'USER' };
  res.status(201).json({ token: signToken(user), user });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: currentUser(req) });
});