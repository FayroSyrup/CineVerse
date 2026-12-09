// Adds the logged in user to the Express request object.
declare global {
  namespace Express {
    interface Request {
      user?: { userId: number; email: string; name: string; role: 'ADMIN' | 'USER' };
    }
  }
}

export {};