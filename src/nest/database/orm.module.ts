import { Global, Inject, Injectable, Module, OnApplicationShutdown } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UserEntity } from '../features/users/domain/user.entity';
import { SecurityDeviceEntity } from '../features/security/domain/security-device.entity';
import { AuthRateLimitEntity } from '../features/auth/domain/auth-rate-limit.entity';
import { BlogOrmEntity } from '../features/blogs/domain/blog.entity';
import { PostOrmEntity } from '../features/posts/domain/post.entity';
import { SqlModule } from './sql.module';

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
      // With synchronization disabled, ORM initialization can run in
      // parallel with SQL schema initialization. Nest awaits all providers
      // before accepting the first request.
      useFactory: async (): Promise<DataSource> => {
        const startedAt = Date.now();
        const source = new DataSource({
          type: 'postgres',
          url: process.env.DATABASE_URL,
          ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
          entities: [UserEntity, SecurityDeviceEntity, AuthRateLimitEntity, BlogOrmEntity, PostOrmEntity],
          synchronize: false,
          migrationsRun: false,
          extra: { connectionTimeoutMillis: 4000, max: 3 },
          // Avoid installing PostgreSQL extensions at each cold start.
          installExtensions: false,
        });
        await source.initialize();
        console.log(JSON.stringify({ event: 'orm.ready', durationMs: Date.now() - startedAt }));
        return source;
      },
    },
    OrmShutdown,
  ],
  exports: [ORM_DATA_SOURCE],
})
export class OrmModule {}
