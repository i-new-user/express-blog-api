import { Inject, Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { Pool } from 'pg';
import { SQL_POOL } from '../../database/sql.module';

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  constructor(@Inject(SQL_POOL) private readonly pool: Pool) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    const forwarded = process.env.VERCEL === '1' ? req.get('x-vercel-forwarded-for') : undefined;
    const ip = forwarded?.split(',')[0].trim() || req.ip || 'unknown';
    const endpoint = req.originalUrl.split('?')[0].replace(/\/+$/, '').toLowerCase();

    try {
      const result = await this.pool.query(
        `INSERT INTO auth_rate_limits (ip, endpoint, attempts)
         VALUES ($1, $2, ARRAY[statement_timestamp()])
         ON CONFLICT (ip, endpoint) DO UPDATE
         SET attempts = ARRAY(
           SELECT attempt FROM unnest(auth_rate_limits.attempts) AS recent(attempt)
           WHERE attempt > statement_timestamp() - INTERVAL '10 seconds'
         ) || statement_timestamp()
         WHERE (
           SELECT count(*) FROM unnest(auth_rate_limits.attempts) AS recent(attempt)
           WHERE attempt > statement_timestamp() - INTERVAL '10 seconds'
         ) < 5`,
        [ip, endpoint],
      );

      if (result.rowCount === 0) {
        res.sendStatus(429);
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  }
}
