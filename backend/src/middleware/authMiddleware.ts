import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors.js';
import type { AuthService, TokenPayload } from '../services/authService.js';

export interface AuthenticatedRequest extends Request {
  user?: TokenPayload;
}

export function authenticate(authService: AuthService) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new AppError(401, 'Authentication token required'));
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    if (!token) {
      next(new AppError(401, 'Authentication token required'));
      return;
    }

    try {
      req.user = authService.verifyToken(token);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    next(new AppError(401, 'Authentication required'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new AppError(403, 'Admin privileges required'));
    return;
  }
  next();
}
