import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { AuthRateLimitEntity } from './domain/auth-rate-limit.entity';

@Injectable()
export class AuthRateLimitRepository {
  constructor(@Inject(ORM_DATA_SOURCE) private readonly source: DataSource) {}

  async consume(ip: string, endpoint: string): Promise<boolean> {
    // A single atomic ORM insert/upsert avoids transaction round trips and
    // serializes concurrent attempts for the same composite primary key.
    // PostgreSQL's clock is shared by all Vercel instances.
    const result = await this.source.getRepository(AuthRateLimitEntity)
      .createQueryBuilder()
      .insert()
      .values({ ip, endpoint, attempts: () => 'ARRAY[statement_timestamp()]' })
      .onConflict(`("ip", "endpoint") DO UPDATE
        SET "attempts" = ARRAY(
          SELECT attempt FROM unnest(auth_rate_limits.attempts) AS recent(attempt)
          WHERE attempt > statement_timestamp() - INTERVAL '10 seconds'
        ) || statement_timestamp()
        WHERE (
          SELECT count(*) FROM unnest(auth_rate_limits.attempts) AS recent(attempt)
          WHERE attempt > statement_timestamp() - INTERVAL '10 seconds'
        ) < 5`)
      .updateEntity(false)
      .returning(['ip'])
      .execute();

    return result.raw.length === 1;
  }
}
