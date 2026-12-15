import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { validate as isUuid } from 'uuid';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { BlogOrmEntity } from '../blogs/domain/blog.entity';
import { CreateBlogPostDto, CreatePostDto } from './dto/post.dto';
import { PostEntity } from './domain/post.schema';
import { PostOrmEntity, toPost } from './domain/post.entity';

function isForeignKeyViolation(error: unknown): boolean {
  const failure = error as { code?: string; driverError?: { code?: string } };
  return (failure?.driverError?.code ?? failure?.code) === '23503';
}

@Injectable()
export class PostsRepository {
  private readonly repo: Repository<PostOrmEntity>;
  private readonly blogs: Repository<BlogOrmEntity>;
  constructor(@Inject(ORM_DATA_SOURCE) source: DataSource) {
    this.repo = source.getRepository(PostOrmEntity);
    this.blogs = source.getRepository(BlogOrmEntity);
  }

  async create(dto: CreatePostDto): Promise<PostEntity | null> {
    if (!isUuid(dto.blogId)) return null;
    const blog = await this.blogs.findOneBy({ id: dto.blogId });
    if (!blog) return null;
    const row = this.repo.create({ ...dto, id: randomUUID(), createdAt: new Date(), blog });
    try {
      await this.repo.insert(row);
      return toPost(row);
    } catch (error) {
      if (isForeignKeyViolation(error)) return null;
      throw error;
    }
  }

  async findById(id: string): Promise<PostEntity | null> {
    if (!isUuid(id)) return null;
    const row = await this.repo.findOne({ where: { id }, relations: { blog: true } });
    return row ? toPost(row) : null;
  }

  async exists(id: string): Promise<boolean> {
    return isUuid(id) && await this.repo.existsBy({ id });
  }

  async updateById(id: string, dto: CreatePostDto): Promise<boolean> {
    if (!isUuid(id) || !isUuid(dto.blogId)) return false;
    try {
      return (await this.repo.update(id, dto)).affected === 1;
    } catch (error) {
      if (isForeignKeyViolation(error)) return false;
      throw error;
    }
  }

  async updateForBlog(blogId: string, postId: string, dto: CreateBlogPostDto): Promise<boolean> {
    if (!isUuid(blogId) || !isUuid(postId)) return false;
    return (await this.repo.update({ id: postId, blogId }, dto)).affected === 1;
  }

  async deleteForBlog(blogId: string, postId: string): Promise<boolean> {
    if (!isUuid(blogId) || !isUuid(postId)) return false;
    return (await this.repo.delete({ id: postId, blogId })).affected === 1;
  }

  async deleteById(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    return (await this.repo.delete(id)).affected === 1;
  }
}
