import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { Pool } from 'pg';

export const SQL_POOL = Symbol('SQL_POOL');

async function initializeSchema(pool: Pool): Promise<void> {
  const client = await pool.connect();
  let discardClient = false;
  let transactionStarted = false;
  try {
    // Existing deployments do not need a transaction or advisory lock
    // on every cold start. Both markers are committed atomically.
    const { rows: schema } = await client.query<{ ready: boolean }>(
      "SELECT to_regclass('h18_schema_v1') IS NOT NULL AND to_regclass('h19_schema_v1') IS NOT NULL AS ready",
    );
    if (schema[0].ready) return;

    await client.query('BEGIN');
    transactionStarted = true;
    await client.query("SET LOCAL lock_timeout = '3s'");
    await client.query("SET LOCAL statement_timeout = '4s'");
    // Serialize migrations when multiple Vercel instances start together.
    await client.query('SELECT pg_advisory_xact_lock(180018, 1)');
    const { rows } = await client.query<{ ready: boolean }>(
      "SELECT to_regclass('h18_schema_v1') IS NOT NULL AS ready",
    );
    if (!rows[0].ready) {
      await client.query(`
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
          ALTER TABLE security_devices ADD COLUMN IF NOT EXISTS refresh_id UUID;
          CREATE TABLE IF NOT EXISTS auth_rate_limits (
            ip TEXT NOT NULL,
            endpoint TEXT NOT NULL,
            attempts TIMESTAMPTZ[] NOT NULL,
            PRIMARY KEY (ip, endpoint)
          );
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

          CREATE TABLE h18_schema_v1 (version INTEGER PRIMARY KEY CHECK (version = 1));
          INSERT INTO h18_schema_v1 (version) VALUES (1);
      `);
    }
    const migration = await client.query<{ ready: boolean }>(
      "SELECT to_regclass('h19_schema_v1') IS NOT NULL AS ready",
    );
    if (!migration.rows[0].ready) {
      await client.query(`
        CREATE TABLE comments (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          content VARCHAR(300) NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX comments_post_created_idx ON comments (post_id, created_at DESC);
        CREATE TABLE post_likes (
          post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          status TEXT NOT NULL CHECK (status IN ('Like', 'Dislike')),
          added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (post_id, user_id)
        );
        CREATE TABLE comment_likes (
          comment_id UUID NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          status TEXT NOT NULL CHECK (status IN ('Like', 'Dislike')),
          added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (comment_id, user_id)
        );
        CREATE TABLE h19_schema_v1 (version INTEGER PRIMARY KEY CHECK (version = 1));
        INSERT INTO h19_schema_v1 (version) VALUES (1);
      `);
    }
    await client.query('COMMIT');
    transactionStarted = false;
  } catch (error) {
    try {
      if (transactionStarted) await client.query('ROLLBACK');
    } catch {
      discardClient = true;
    }
    throw error;
  } finally {
    client.release(discardClient);
  }
}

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
        const pool = new Pool({
          connectionString,
          connectionTimeoutMillis: 4000,
          ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
        });
        pool.on('error', (error) => {
          console.error('Idle PostgreSQL connection failed', { code: (error as NodeJS.ErrnoException).code });
        });
        const startedAt = Date.now();
        try {
          await initializeSchema(pool);
        } catch (error) {
          await pool.end();
          throw error;
        }
        console.log(JSON.stringify({ event: 'sql.ready', durationMs: Date.now() - startedAt }));
        return pool;
      },
    },
    SqlPoolShutdown,
  ],
  exports: [SQL_POOL],
})
export class SqlModule {}
