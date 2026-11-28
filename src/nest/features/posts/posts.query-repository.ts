import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { validate as isUuid } from 'uuid';
import { buildPaginatedView, getPaginationParams } from '../../../common/helpers/pagination.helper';
import { getAllowedSortBy } from '../../../common/helpers/query.helper';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { SQL_POOL } from '../../database/sql.module';
import { mapPostToView } from './posts.mapper';
import { POST_COLUMNS, PostRow, PostsRepository, toPost } from './posts.repository';

const sortColumns = {
  createdAt: 'p.created_at', title: 'p.title', shortDescription: 'p.short_description',
  content: 'p.content', blogId: 'p.blog_id', blogName: 'b.name',
} as const;
type SortField = keyof typeof sortColumns;

@Injectable()
export class PostsQueryRepository {
  constructor(
    @Inject(SQL_POOL) private readonly pool: Pool,
    private readonly posts: PostsRepository,
  ) {}

  async findById(id: string, userId?: string) {
    const post = await this.posts.findById(id);
    return post ? mapPostToView(post, userId) : null;
  }

  findAll(query: PaginationQueryDto, userId?: string) {
    return this.findPage(null, query, userId);
  }

  findByBlogId(blogId: string, query: PaginationQueryDto, userId?: string) {
    return this.findPage(blogId, query, userId);
  }

  private async findPage(blogId: string | null, query: PaginationQueryDto, userId?: string) {
    const { pageNumber, pageSize, skip, sortBy, sortDirection } = getPaginationParams(query);
    if (blogId !== null && !isUuid(blogId)) {
      return buildPaginatedView({ pageNumber, pageSize, totalCount: 0, items: [] });
    }
    const column = sortColumns[getAllowedSortBy<SortField>(sortBy, Object.keys(sortColumns) as SortField[], 'createdAt')];
    const direction = sortDirection === 'asc' ? 'ASC' : 'DESC';
    const from = 'FROM posts p JOIN blogs b ON b.id = p.blog_id WHERE ($1::uuid IS NULL OR p.blog_id = $1)';

    const [count, page] = await Promise.all([
      this.pool.query<{ count: string }>(`SELECT count(*) ${from}`, [blogId]),
      this.pool.query<PostRow>(
        `SELECT ${POST_COLUMNS} ${from}
         ORDER BY ${column} ${direction}, p.id ASC LIMIT $2 OFFSET $3`,
        [blogId, pageSize, skip],
      ),
    ]);

    return buildPaginatedView({
      pageNumber, pageSize, totalCount: Number(count.rows[0].count),
      items: page.rows.map((row) => mapPostToView(toPost(row), userId)),
    });
  }
}
