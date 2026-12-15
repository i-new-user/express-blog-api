import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { validate as isUuid } from 'uuid';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { CreateBlogDto } from './dto/blog.dto';
import { Blog } from './domain/blog.schema';
import { BlogOrmEntity, toBlog } from './domain/blog.entity';

@Injectable()
export class BlogsRepository {
  private readonly repo: Repository<BlogOrmEntity>;
  constructor(@Inject(ORM_DATA_SOURCE) source: DataSource) {
    this.repo = source.getRepository(BlogOrmEntity);
  }

  async create(blog: Omit<Blog, '_id'>): Promise<Blog> {
    const row = this.repo.create({ ...blog, id: randomUUID(), createdAt: new Date(blog.createdAt) });
    await this.repo.insert(row);
    return toBlog(row);
  }

  async findById(id: string): Promise<Blog | null> {
    if (!isUuid(id)) return null;
    const row = await this.repo.findOneBy({ id });
    return row ? toBlog(row) : null;
  }

  async updateById(id: string, dto: CreateBlogDto): Promise<boolean> {
    if (!isUuid(id)) return false;
    return (await this.repo.update(id, dto)).affected === 1;
  }

  async deleteById(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    return (await this.repo.delete(id)).affected === 1;
  }
}
