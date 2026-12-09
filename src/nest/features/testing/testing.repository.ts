import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { SQL_POOL } from '../../database/sql.module';

@Injectable()
export class TestingRepository {
  constructor(@Inject(SQL_POOL) private readonly sqlPool: Pool) {}

  async clearAllData(): Promise<void> {
    await this.sqlPool.query('TRUNCATE TABLE comment_likes, post_likes, comments, posts, blogs, auth_rate_limits, security_devices, users');
  }
}
