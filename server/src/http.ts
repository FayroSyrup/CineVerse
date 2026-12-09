// Small helpers shared by all routes: errors, id checks, text checks.
import type { NextFunction, Request, Response } from 'express';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Turns Oracle and app errors into clear JSON answers.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }

  const code = (err as { errorNum?: number }).errorNum;
  if (code === 1) {
    res.status(409).json({ error: 'That record already exists' });
  } else if (code === 2291) {
    res.status(400).json({ error: 'A related record does not exist' });
  } else if (code === 2292) {
    res.status(409).json({ error: 'This record is still used by other records' });
  } else if (code === 2290) {
    res.status(400).json({ error: 'A value is outside the allowed range' });
  } else if (code === 20001) {
    res.status(403).json({ error: 'The audit log cannot be changed' });
  } else {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  }
}

// Checks that a value is a positive whole number (used for ids).
export function idParam(value: unknown): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) {
    throw new HttpError(400, 'Invalid id');
  }
  return n;
}

// Returns trimmed text, or undefined when empty or not text.
export function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

// Reads the reason for a change from the X-Change-Reason header.
export function reasonOf(req: Request, fallback: string): string {
  const header = req.headers['x-change-reason'];
  let text = str(Array.isArray(header) ? header[0] : header);
  if (text) {
    // The GUI sends the reason URL encoded, so any language works in a header.
    try {
      text = decodeURIComponent(text);
    } catch {
      // not encoded, keep the text as it is
    }
  }
  return (text ?? fallback).slice(0, 500);
}