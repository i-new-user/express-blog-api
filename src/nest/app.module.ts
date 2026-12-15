import { BlogsModule } from './features/blogs/blogs.module';
import { PostsModule } from './features/posts/posts.module';
import { Module } from '@nestjs/common';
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
    TestingModule,
    SecurityModule,
  ],
})
export class AppModule {}
