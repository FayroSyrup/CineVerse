// Login tokens and the checks that protect routes.
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from './env';
import { HttpError } from './http';

export interface AuthUser {
  userId: number;
  email: string;
  name: string;
  role: 'ADMIN' | 'USER';
}

export function signToken(user: AuthUser): string {
  return jwt.sign(user, env.jwtSecret, { expiresIn: '8h' });
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  try {
    req.user = jwt.verify(token, env.jwtSecret) as AuthUser;
  } catch {
    throw new HttpError(401, 'Please log in');
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (req.user?.role !== 'ADMIN') {
    throw new HttpError(403, 'Admin access only');
  }
  next();
}

// Returns the logged in user. Use after requireAuth.
export function currentUser(req: Request): AuthUser {
  if (!req.user) {
    throw new HttpError(401, 'Please log in');
  }
  return req.user;
}