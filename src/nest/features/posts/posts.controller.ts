import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { BasicAuthGuard } from '../../common/guards/basic-auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { OptionalBearerAuthGuard } from '../auth/optional-bearer-auth.guard';
import type { OptionalAuthenticatedRequest } from '../auth/optional-bearer-auth.guard';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { BlogsRepository } from '../blogs/blogs.repository';
import { createBlogPostSchema, CreateBlogPostDto } from './dto/post.dto';
import { PostsRepository } from './posts.repository';
import { PostsQueryRepository } from './posts.query-repository';
import { CreateBlogPostCommand } from './use-cases/posts.use-cases';

@Controller('posts')
export class PostsController {
  constructor(
    private readonly postsQueryRepository: PostsQueryRepository,
  ) {}

  @Get()
  @UseGuards(OptionalBearerAuthGuard)
  getPosts(@Query() query: PaginationQueryDto, @Req() req: OptionalAuthenticatedRequest) {
    return this.postsQueryRepository.findAll(query, req.userId);
  }

  @Get(':id')
  @UseGuards(OptionalBearerAuthGuard)
  async getPost(@Param('id') id: string, @Req() req: OptionalAuthenticatedRequest) {
    const post = await this.postsQueryRepository.findById(id, req.userId);

    if (!post) {
      throw new NotFoundException();
    }

    return post;
  }
}

@Controller('blogs')
export class BlogPostsController {
  constructor(
    private readonly blogsRepository: BlogsRepository,
    private readonly postsQueryRepository: PostsQueryRepository,
  ) {}

  @Get(':blogId/posts')
  @UseGuards(OptionalBearerAuthGuard)
  async getPostsForBlog(
    @Param('blogId') blogId: string,
    @Query() query: PaginationQueryDto,
    @Req() req: OptionalAuthenticatedRequest,
  ) {
    if (!(await this.blogsRepository.findById(blogId))) {
      throw new NotFoundException();
    }

    return this.postsQueryRepository.findByBlogId(blogId, query, req.userId);
  }

}

@Controller('sa/blogs/:blogId/posts')
@UseGuards(BasicAuthGuard)
export class AdminBlogPostsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly posts: PostsRepository,
    private readonly blogsRepository: BlogsRepository,
    private readonly postsQueryRepository: PostsQueryRepository,
  ) {}

  @Get()
  async getPostsForBlog(
    @Param('blogId') blogId: string,
    @Query() query: PaginationQueryDto,
  ) {
    if (!(await this.blogsRepository.findById(blogId))) {
      throw new NotFoundException();
    }

    return this.postsQueryRepository.findByBlogId(blogId, query);
  }

  @Post()
  async createPostForBlog(
    @Param('blogId') blogId: string,
    @Body(new ZodValidationPipe(createBlogPostSchema)) dto: CreateBlogPostDto,
  ) {
    const post = await this.commandBus.execute(new CreateBlogPostCommand(blogId, dto));
    if (!post) throw new NotFoundException();
    return post;
  }

  @Put(':postId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updatePost(
    @Param('blogId') blogId: string,
    @Param('postId') postId: string,
    @Body(new ZodValidationPipe(createBlogPostSchema)) dto: CreateBlogPostDto,
  ): Promise<void> {
    if (!(await this.posts.updateForBlog(blogId, postId, dto))) throw new NotFoundException();
  }

  @Delete(':postId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deletePost(
    @Param('blogId') blogId: string,
    @Param('postId') postId: string,
  ): Promise<void> {
    if (!(await this.posts.deleteForBlog(blogId, postId))) throw new NotFoundException();
  }
}
