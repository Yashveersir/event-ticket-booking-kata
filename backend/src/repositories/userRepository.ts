import type Database from 'better-sqlite3';
import type { User, UserRole } from '../types.js';

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  role?: UserRole;
}

export interface IUserRepository {
  create(input: CreateUserInput): User;
  findByEmail(email: string): User | undefined;
  findById(id: number): User | undefined;
}

interface UserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: string;
}

function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at
  };
}

export class SqliteUserRepository implements IUserRepository {
  constructor(private readonly db: Database.Database) {}

  create(input: CreateUserInput): User {
    const createdAt = new Date().toISOString();
    const role: UserRole = input.role ?? 'user';
    const result = this.db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(input.name, input.email, input.passwordHash, role, createdAt);

    return this.findById(Number(result.lastInsertRowid))!;
  }

  findByEmail(email: string): User | undefined {
    const row = this.db
      .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?')
      .get(email) as UserRow | undefined;
    return row ? mapUserRow(row) : undefined;
  }

  findById(id: number): User | undefined {
    const row = this.db
      .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE id = ?')
      .get(id) as UserRow | undefined;
    return row ? mapUserRow(row) : undefined;
  }
}
