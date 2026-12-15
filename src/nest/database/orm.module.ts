import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UserEntity } from '../features/users/domain/user.entity';
import { SecurityDeviceEntity } from '../features/security/domain/security-device.entity';
import { AuthRateLimitEntity } from '../features/auth/domain/auth-rate-limit.entity';
import { SQL_POOL, SqlModule } from './sql.module';

export const ORM_DATA_SOURCE = Symbol('ORM_DATA_SOURCE');

@Injectable()
class OrmShutdown implements OnApplicationShutdown {
  constructor(@Inject(ORM_DATA_SOURCE) private readonly source: DataSource) {}
  async onApplicationShutdown(): Promise<void> {
    if (this.source.isInitialized) await this.source.destroy();
  }
}

@Global()
@Module({
  imports: [SqlModule],
  providers: [
    {
      provide: ORM_DATA_SOURCE,
      // The raw SQL provider initializes the shared schema first.
      inject: [SQL_POOL],
      useFactory: async (): Promise<DataSource> => {
        const source = new DataSource({
          type: 'postgres',
          url: process.env.DATABASE_URL,
          ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
          entities: [UserEntity, SecurityDeviceEntity, AuthRateLimitEntity],
          synchronize: false,
          migrationsRun: false,
          extra: { connectionTimeoutMillis: 4000, max: 3 },
          // Avoid installing PostgreSQL extensions at each cold start.
          installExtensions: false,
        });
        return source.initialize();
      },
    },
    OrmShutdown,
  ],
  exports: [ORM_DATA_SOURCE],
})
export class OrmModule {}
