import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors.js';
import type { IUserRepository } from '../repositories/userRepository.js';
import type { PublicUser, User, UserRole } from '../types.js';

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export interface TokenPayload {
  userId: number;
  email: string;
  role: UserRole;
}

function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}

export class AuthService {
  constructor(
    private readonly users: IUserRepository,
    private readonly jwtSecret: string
  ) {}

  async register(name: string, email: string, password: string): Promise<AuthResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = this.users.findByEmail(normalizedEmail);
    if (existing) {
      throw new AppError(409, 'An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    // Public registration always creates a standard 'user' to prevent privilege escalation.
    const user = this.users.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'user'
    });

    return {
      token: this.signToken(user),
      user: toPublicUser(user)
    };
  }

  async login(email: string, password: string): Promise<AuthResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = this.users.findByEmail(normalizedEmail);
    if (!user) {
      throw new AppError(401, 'Invalid email or password');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, 'Invalid email or password');
    }

    return {
      token: this.signToken(user),
      user: toPublicUser(user)
    };
  }

  verifyToken(token: string): TokenPayload {
    let decoded: TokenPayload;
    try {
      decoded = jwt.verify(token, this.jwtSecret) as TokenPayload;
    } catch {
      throw new AppError(401, 'Invalid or expired authentication token');
    }

    if (!decoded || typeof decoded.userId !== 'number' || !decoded.role) {
      throw new AppError(401, 'Invalid authentication token');
    }

    const user = this.users.findById(decoded.userId);
    if (!user) {
      throw new AppError(401, 'User account no longer exists');
    }

    return {
      userId: user.id,
      email: user.email,
      role: user.role
    };
  }

  private signToken(user: User): string {
    const payload: TokenPayload = {
      userId: user.id,
      email: user.email,
      role: user.role
    };
    return jwt.sign(payload, this.jwtSecret, { expiresIn: '24h' });
  }
}
