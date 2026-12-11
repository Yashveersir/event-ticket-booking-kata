import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  if (err instanceof ZodError) {
    const details = err.errors.map((issue) => `${issue.path.join('.') || 'field'}: ${issue.message}`).join('; ');
    res.status(400).json({ error: details });
    return;
  }
  if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
    res.status(400).json({ error: 'Invalid JSON request body' });
    return;
  }
  if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    res.status(409).json({ error: 'Resource already exists' });
    return;
  }
  res.status(500).json({ error: 'Internal server error' });
}
