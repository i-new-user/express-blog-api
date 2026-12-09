import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { validate as isUuid } from 'uuid';
import { reactionRows, setReaction, type ReactionStatus } from '../../database/sql-reactions';
import { SQL_POOL } from '../../database/sql.module';
import { CreateBlogPostDto, CreatePostDto } from './dto/post.dto';
import { PostEntity } from './domain/post.schema';

export const POST_COLUMNS = `p.id AS "_id", p.title, p.short_description AS "shortDescription",
  p.content, p.blog_id AS "blogId", b.name AS "blogName", p.created_at AS "createdAt",
  ${reactionRows('post', 'p.id')} AS likes`;
export type PostRow = Omit<PostEntity, 'createdAt'> & { createdAt: Date };
export const toPost = (row: PostRow): PostEntity => ({ ...row, createdAt: row.createdAt.toISOString() });

@Injectable()
export class PostsRepository {
  constructor(@Inject(SQL_POOL) private readonly pool: Pool) {}

  async create(dto: CreatePostDto): Promise<PostEntity | null> {
    if (!isUuid(dto.blogId)) return null;
    const { rows } = await this.pool.query<PostRow>(
      `WITH inserted AS (
        INSERT INTO posts (title, short_description, content, blog_id)
        SELECT $1, $2, $3, id FROM blogs WHERE id = $4 FOR KEY SHARE
        RETURNING *
      )
      SELECT ${POST_COLUMNS} FROM inserted p JOIN blogs b ON b.id = p.blog_id`,
      [dto.title, dto.shortDescription, dto.content, dto.blogId],
    );
    return rows[0] ? toPost(rows[0]) : null;
  }

  async findById(id: string): Promise<PostEntity | null> {
    if (!isUuid(id)) return null;
    const { rows } = await this.pool.query<PostRow>(
      `SELECT ${POST_COLUMNS} FROM posts p JOIN blogs b ON b.id = p.blog_id WHERE p.id = $1`,
      [id],
    );
    return rows[0] ? toPost(rows[0]) : null;
  }

  async exists(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    const result = await this.pool.query('SELECT 1 FROM posts WHERE id = $1', [id]);
    return result.rowCount === 1;
  }

  async updateById(id: string, dto: CreatePostDto): Promise<boolean> {
    if (!isUuid(id) || !isUuid(dto.blogId)) return false;
    const result = await this.pool.query(
      `WITH target_blog AS (SELECT id FROM blogs WHERE id = $5 FOR KEY SHARE)
       UPDATE posts SET title = $2, short_description = $3, content = $4, blog_id = target_blog.id
       FROM target_blog WHERE posts.id = $1`,
      [id, dto.title, dto.shortDescription, dto.content, dto.blogId],
    );
    return result.rowCount === 1;
  }

  async updateForBlog(blogId: string, postId: string, dto: CreateBlogPostDto): Promise<boolean> {
    if (!isUuid(blogId) || !isUuid(postId)) return false;
    const result = await this.pool.query(
      `UPDATE posts SET title = $3, short_description = $4, content = $5
       WHERE id = $1 AND blog_id = $2`,
      [postId, blogId, dto.title, dto.shortDescription, dto.content],
    );
    return result.rowCount === 1;
  }

  async deleteForBlog(blogId: string, postId: string): Promise<boolean> {
    if (!isUuid(blogId) || !isUuid(postId)) return false;
    const result = await this.pool.query('DELETE FROM posts WHERE id = $1 AND blog_id = $2', [postId, blogId]);
    return result.rowCount === 1;
  }

  updateLikeStatus(postId: string, userId: string, status: ReactionStatus): Promise<boolean> {
    return setReaction(this.pool, 'post', postId, userId, status);
  }

  async deleteById(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    const result = await this.pool.query('DELETE FROM posts WHERE id = $1', [id]);
    return result.rowCount === 1;
  }
}
