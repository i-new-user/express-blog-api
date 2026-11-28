import { validate as isUuid } from 'uuid';
import { Injectable } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { SQL_POOL } from '../../database/sql.module';
import { User } from './domain/user.schema';

type UserRow = {
  id: string; login: string; email: string; password_hash: string; created_at: Date | string;
  confirmation_code: string; confirmation_expires_at: Date | string; is_confirmed: boolean;
  recovery_code: string | null; recovery_expires_at: Date | string | null;
};

const mapRow = (row: UserRow): User => ({
  _id: row.id,
  login: row.login,
  email: row.email,
  passwordHash: row.password_hash,
  createdAt: new Date(row.created_at).toISOString(),
  emailConfirmation: {
    confirmationCode: row.confirmation_code,
    expirationDate: new Date(row.confirmation_expires_at),
    isConfirmed: row.is_confirmed,
    recoveryCode: row.recovery_code,
    recoveryCodeExpirationDate: row.recovery_expires_at ? new Date(row.recovery_expires_at) : null,
  },
});

@Injectable()
export class UsersRepository {
  constructor(@Inject(SQL_POOL) private readonly pool: Pool) {}

  async create(user: Omit<User, '_id'>): Promise<User> {
    const { rows } = await this.pool.query<UserRow>(
      `INSERT INTO users (login,email,password_hash,created_at,confirmation_code,confirmation_expires_at,is_confirmed,recovery_code,recovery_expires_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [user.login, user.email, user.passwordHash, user.createdAt, user.emailConfirmation.confirmationCode,
        user.emailConfirmation.expirationDate, user.emailConfirmation.isConfirmed, user.emailConfirmation.recoveryCode,
        user.emailConfirmation.recoveryCodeExpirationDate],
    );
    return mapRow(rows[0]);
  }

  async findById(id: string): Promise<User | null> {
    if (!isUuid(id)) return null;
    const { rows } = await this.pool.query<UserRow>('SELECT * FROM users WHERE id = $1', [id]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findByLoginOrEmail(value: string): Promise<User | null> {
    const { rows } = await this.pool.query<UserRow>('SELECT * FROM users WHERE login = $1 OR email = $1 LIMIT 1', [value]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const { rows } = await this.pool.query<UserRow>('SELECT * FROM users WHERE email = $1', [email]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findByConfirmationCode(code: string): Promise<User | null> {
    if (!isUuid(code)) return null;
    const { rows } = await this.pool.query<UserRow>('SELECT * FROM users WHERE confirmation_code = $1', [code]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async confirmEmail(userId: string): Promise<boolean> {
    const result = await this.pool.query('UPDATE users SET is_confirmed = TRUE WHERE id = $1 AND is_confirmed = FALSE', [userId]);
    return result.rowCount === 1;
  }

  async updateConfirmationCode(userId: string, code: string, expiresAt: Date): Promise<boolean> {
    const result = await this.pool.query('UPDATE users SET confirmation_code = $2, confirmation_expires_at = $3 WHERE id = $1', [userId, code, expiresAt]);
    return result.rowCount === 1;
  }

  async findByRecoveryCode(code: string): Promise<User | null> {
    if (!isUuid(code)) return null;
    const { rows } = await this.pool.query<UserRow>('SELECT * FROM users WHERE recovery_code = $1', [code]);
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async updateRecoveryCode(userId: string, code: string, expiresAt: Date): Promise<boolean> {
    const result = await this.pool.query('UPDATE users SET recovery_code = $2, recovery_expires_at = $3 WHERE id = $1', [userId, code, expiresAt]);
    return result.rowCount === 1;
  }

  async updatePassword(userId: string, passwordHash: string): Promise<boolean> {
    const result = await this.pool.query('UPDATE users SET password_hash = $2, recovery_code = NULL, recovery_expires_at = NULL WHERE id = $1', [userId, passwordHash]);
    return result.rowCount === 1;
  }

  async deleteById(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    const result = await this.pool.query('DELETE FROM users WHERE id = $1', [id]);
    return result.rowCount === 1;
  }
}

export { mapRow as mapSqlUserRow };
