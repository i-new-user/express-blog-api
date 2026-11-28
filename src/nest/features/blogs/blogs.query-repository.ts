import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { buildPaginatedView, getPaginationParams } from '../../../common/helpers/pagination.helper';
import { getAllowedSortBy } from '../../../common/helpers/query.helper';
import { SQL_POOL } from '../../database/sql.module';
import { BLOG_COLUMNS, BlogRow, BlogsRepository, toBlog } from './blogs.repository';
import { mapBlogToView } from './blogs.mapper';
import { BlogsQueryDto } from './dto/blog.dto';

const sortColumns = {
  createdAt: 'created_at', name: 'name', description: 'description',
  websiteUrl: 'website_url', isMembership: 'is_membership',
} as const;
type SortField = keyof typeof sortColumns;

@Injectable()
export class BlogsQueryRepository {
  constructor(
    @Inject(SQL_POOL) private readonly pool: Pool,
    private readonly blogs: BlogsRepository,
  ) {}

  async findById(id: string) {
    const blog = await this.blogs.findById(id);
    return blog ? mapBlogToView(blog) : null;
  }

  async findAll(query: BlogsQueryDto) {
    const { pageNumber, pageSize, skip, sortBy, sortDirection } = getPaginationParams(query);
    const column = sortColumns[getAllowedSortBy<SortField>(sortBy, Object.keys(sortColumns) as SortField[], 'createdAt')];
    const direction = sortDirection === 'asc' ? 'ASC' : 'DESC';
    const search = typeof query.searchNameTerm === 'string' ? query.searchNameTerm : '';
    const filter = 'WHERE strpos(lower(name), lower($1)) > 0';

    const [count, page] = await Promise.all([
      this.pool.query<{ count: string }>(`SELECT count(*) FROM blogs ${filter}`, [search]),
      this.pool.query<BlogRow>(
        `SELECT ${BLOG_COLUMNS} FROM blogs ${filter}
         ORDER BY ${column} ${direction}, id ASC LIMIT $2 OFFSET $3`,
        [search, pageSize, skip],
      ),
    ]);

    return buildPaginatedView({
      pageNumber, pageSize, totalCount: Number(count.rows[0].count),
      items: page.rows.map((row) => mapBlogToView(toBlog(row))),
    });
  }
}
