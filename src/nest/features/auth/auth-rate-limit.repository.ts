import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { AuthRateLimitEntity } from './domain/auth-rate-limit.entity';

@Injectable()
export class AuthRateLimitRepository {
  constructor(@Inject(ORM_DATA_SOURCE) private readonly source: DataSource) {}

  async consume(ip: string, endpoint: string): Promise<boolean> {
    return this.source.transaction(async (manager) => {
      const repository = manager.getRepository(AuthRateLimitEntity);

      // Insert the key once, including when parallel requests arrive at once.
      await repository.createQueryBuilder()
        .insert()
        .values({ ip, endpoint, attempts: [] })
        .orIgnore()
        .execute();

      // Serialize all attempts for the same IP and endpoint across instances.
      const record = await repository.findOneOrFail({
        where: { ip, endpoint },
        lock: { mode: 'pessimistic_write' },
      });

      const now = Date.now();
      const recent = record.attempts.filter((date) =>
        new Date(date).getTime() > now - 10000,
      );
      if (recent.length >= 5) return false;

      await repository.update({ ip, endpoint }, {
        attempts: [...recent, new Date(now)],
      });
      return true;
    });
  }
}
