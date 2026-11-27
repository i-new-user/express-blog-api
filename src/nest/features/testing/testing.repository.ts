import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { Inject } from '@nestjs/common';
import { Pool } from 'pg';
import { SQL_POOL } from '../../database/sql.module';

@Injectable()
export class TestingRepository {
  constructor(
    @InjectConnection()
    private readonly connection: Connection,
    @Inject(SQL_POOL)
    private readonly sqlPool: Pool,
  ) {}

  async clearAllData(): Promise<void> {
    if (this.connection.readyState === 1) {
      const collections = Object.values(this.connection.collections);
      await Promise.all(collections.map((collection) => collection.deleteMany({})));
    }
    await this.sqlPool.query('TRUNCATE TABLE security_devices, users');
  }
}
