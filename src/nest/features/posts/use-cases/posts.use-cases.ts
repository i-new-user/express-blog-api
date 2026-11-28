import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { PostViewDto } from '../../../../modules/posts/dto/post.view-dto';
import { BlogsRepository } from '../../blogs/blogs.repository';
import { CreateBlogPostDto, CreatePostDto } from '../dto/post.dto';
import { mapPostToView } from '../posts.mapper';
import { PostsRepository } from '../posts.repository';

export class CreatePostCommand { constructor(public readonly dto: CreatePostDto, public readonly userId?: string) {} }
export class CreateBlogPostCommand { constructor(public readonly blogId: string, public readonly dto: CreateBlogPostDto, public readonly userId?: string) {} }
export class UpdatePostCommand { constructor(public readonly id: string, public readonly dto: CreatePostDto) {} }
export class DeletePostCommand { constructor(public readonly id: string) {} }

@CommandHandler(CreatePostCommand)
export class CreatePostUseCase implements ICommandHandler<CreatePostCommand> {
  constructor(private readonly posts: PostsRepository, private readonly blogs: BlogsRepository) {}
  async execute({ dto, userId }: CreatePostCommand): Promise<PostViewDto | null> {
    const blog = await this.blogs.findById(dto.blogId);
    if (!blog) return null;
    const post = await this.posts.create({ ...dto, blogId: blog._id });
    return post ? mapPostToView(post, userId) : null;
  }
}

@CommandHandler(CreateBlogPostCommand)
export class CreateBlogPostUseCase implements ICommandHandler<CreateBlogPostCommand> {
  constructor(private readonly createPost: CreatePostUseCase) {}
  execute({ blogId, dto, userId }: CreateBlogPostCommand) { return this.createPost.execute(new CreatePostCommand({ ...dto, blogId }, userId)); }
}

@CommandHandler(UpdatePostCommand)
export class UpdatePostUseCase implements ICommandHandler<UpdatePostCommand> {
  constructor(private readonly posts: PostsRepository, private readonly blogs: BlogsRepository) {}
  async execute({ id, dto }: UpdatePostCommand): Promise<'success' | 'post-not-found' | 'blog-not-found'> {
    if (!(await this.posts.exists(id))) return 'post-not-found';
    const blog = await this.blogs.findById(dto.blogId);
    if (!blog) return 'blog-not-found';
    return await this.posts.updateById(id, dto) ? 'success' : 'post-not-found';
  }
}

@CommandHandler(DeletePostCommand)
export class DeletePostUseCase implements ICommandHandler<DeletePostCommand> {
  constructor(private readonly posts: PostsRepository) {}
  execute({ id }: DeletePostCommand) { return this.posts.deleteById(id); }
}

export const POST_COMMAND_HANDLERS = [CreatePostUseCase, CreateBlogPostUseCase, UpdatePostUseCase, DeletePostUseCase];
