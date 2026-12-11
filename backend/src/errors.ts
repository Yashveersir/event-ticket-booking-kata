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
  res.status(500).json({ error: 'Internal server error' });
}
