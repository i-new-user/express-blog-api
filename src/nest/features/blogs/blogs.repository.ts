import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { validate as isUuid } from 'uuid';
import { SQL_POOL } from '../../database/sql.module';
import { CreateBlogDto } from './dto/blog.dto';
import { Blog } from './domain/blog.schema';

export const BLOG_COLUMNS = 'id AS "_id", name, description, website_url AS "websiteUrl", created_at AS "createdAt", is_membership AS "isMembership"';
export type BlogRow = Omit<Blog, 'createdAt'> & { createdAt: Date };
export const toBlog = (row: BlogRow): Blog => ({ ...row, createdAt: row.createdAt.toISOString() });

@Injectable()
export class BlogsRepository {
  constructor(@Inject(SQL_POOL) private readonly pool: Pool) {}

  async create(blog: Omit<Blog, '_id'>): Promise<Blog> {
    const { rows } = await this.pool.query<BlogRow>(
      `INSERT INTO blogs (name, description, website_url, created_at, is_membership)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${BLOG_COLUMNS}`,
      [blog.name, blog.description, blog.websiteUrl, blog.createdAt, blog.isMembership],
    );
    return toBlog(rows[0]);
  }

  async findById(id: string): Promise<Blog | null> {
    if (!isUuid(id)) return null;
    const { rows } = await this.pool.query<BlogRow>(
      `SELECT ${BLOG_COLUMNS} FROM blogs WHERE id = $1`, [id],
    );
    return rows[0] ? toBlog(rows[0]) : null;
  }

  async updateById(id: string, dto: CreateBlogDto): Promise<boolean> {
    if (!isUuid(id)) return false;
    const result = await this.pool.query(
      'UPDATE blogs SET name = $2, description = $3, website_url = $4 WHERE id = $1',
      [id, dto.name, dto.description, dto.websiteUrl],
    );
    return result.rowCount === 1;
  }

  async deleteById(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    const result = await this.pool.query('DELETE FROM blogs WHERE id = $1', [id]);
    return result.rowCount === 1;
  }
}
