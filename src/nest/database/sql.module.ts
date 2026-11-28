import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { Pool } from 'pg';

export const SQL_POOL = Symbol('SQL_POOL');

@Injectable()
class SqlPoolShutdown implements OnApplicationShutdown {
  constructor(@Inject(SQL_POOL) private readonly pool: Pool) {}
  async onApplicationShutdown(): Promise<void> { await this.pool.end(); }
}

@Global()
@Module({
  providers: [
    {
      provide: SQL_POOL,
      useFactory: async (): Promise<Pool> => {
        const connectionString = process.env.DATABASE_URL;
        if (!connectionString) {
          throw new Error('Missing required environment variable: DATABASE_URL');
        }
        const pool = new Pool({ connectionString, ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined });
        await pool.query(`
          CREATE TABLE IF NOT EXISTS users (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            login VARCHAR(10) NOT NULL UNIQUE,
            email VARCHAR(254) NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            confirmation_code UUID NOT NULL,
            confirmation_expires_at TIMESTAMPTZ NOT NULL,
            is_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
            recovery_code UUID,
            recovery_expires_at TIMESTAMPTZ
          );
        `);
        await pool.query(`
          CREATE TABLE IF NOT EXISTS security_devices (
            device_id UUID PRIMARY KEY,
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            ip TEXT NOT NULL,
            title TEXT NOT NULL,
            last_active_date TIMESTAMPTZ NOT NULL,
            expires_at TIMESTAMPTZ NOT NULL
          );
          CREATE INDEX IF NOT EXISTS security_devices_user_id_idx ON security_devices (user_id);
          CREATE INDEX IF NOT EXISTS security_devices_expires_at_idx ON security_devices (expires_at);
        `);
        await pool.query(`
          ALTER TABLE security_devices ADD COLUMN IF NOT EXISTS refresh_id UUID;
          CREATE TABLE IF NOT EXISTS auth_rate_limits (
            ip TEXT NOT NULL,
            endpoint TEXT NOT NULL,
            attempts TIMESTAMPTZ[] NOT NULL,
            PRIMARY KEY (ip, endpoint)
          );
        `);
        await pool.query(`
          CREATE TABLE IF NOT EXISTS blogs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            name VARCHAR(15) NOT NULL,
            description VARCHAR(500) NOT NULL,
            website_url VARCHAR(100) NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            is_membership BOOLEAN NOT NULL DEFAULT FALSE
          );
          CREATE TABLE IF NOT EXISTS posts (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            blog_id UUID NOT NULL REFERENCES blogs(id) ON DELETE CASCADE,
            title VARCHAR(30) NOT NULL,
            short_description VARCHAR(100) NOT NULL,
            content VARCHAR(1000) NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          );
          CREATE INDEX IF NOT EXISTS posts_blog_created_idx ON posts (blog_id, created_at DESC);
        `);
        return pool;
      },
    },
    SqlPoolShutdown,
  ],
  exports: [SQL_POOL],
})
export class SqlModule {}
