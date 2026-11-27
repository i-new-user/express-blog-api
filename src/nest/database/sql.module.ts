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
        return pool;
      },
    },
    SqlPoolShutdown,
  ],
  exports: [SQL_POOL],
})
export class SqlModule {}
