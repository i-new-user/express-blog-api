import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { BlogsModule } from '../blogs/blogs.module';
import { AdminBlogPostsController, BlogPostsController, PostsController } from './posts.controller';
import { PostsQueryRepository } from './posts.query-repository';
import { PostsRepository } from './posts.repository';
import { UsersModule } from '../users/users.module';
import { BasicAuthGuard } from '../../common/guards/basic-auth.guard';
import { AuthModule } from '../auth/auth.module';
import { POST_COMMAND_HANDLERS } from './use-cases/posts.use-cases';

@Module({
  imports: [
    CqrsModule,
    BlogsModule,
    UsersModule,
    AuthModule,
  ],
  controllers: [PostsController, BlogPostsController, AdminBlogPostsController],
  providers: [PostsRepository, PostsQueryRepository, BasicAuthGuard, ...POST_COMMAND_HANDLERS],
  exports: [PostsRepository],
})
export class PostsModule {}
