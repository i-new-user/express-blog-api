import { BlogsModule } from './features/blogs/blogs.module';
import { CommentsModule } from './features/comments/comments.module';
import { PostsModule } from './features/posts/posts.module';
import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { RateLimitMiddleware } from './common/middlewares/rate-limit.middleware';
import { AuthRateLimitRepository } from './features/auth/auth-rate-limit.repository';
import { OrmModule } from './database/orm.module';
import { CqrsModule } from '@nestjs/cqrs';
import { AuthModule } from './features/auth/auth.module';
import { TestingModule } from './features/testing/testing.module';
import { UsersModule } from './features/users/users.module';
import { SecurityModule } from './features/security/security.module';

@Module({
  imports: [
    CqrsModule.forRoot(),
    OrmModule,
    UsersModule,
    AuthModule,
    BlogsModule,
    PostsModule,
    CommentsModule,
    TestingModule,
    SecurityModule,
  ],
  providers: [AuthRateLimitRepository],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    const routes = [
      'login',
      'registration',
      'registration-confirmation',
      'registration-email-resending',
      'password-recovery',
      'new-password',
    ].map(path => ({ path: `auth/${path}`, method: RequestMethod.POST }));
    consumer.apply(RateLimitMiddleware).forRoutes(...routes);
  }
}
