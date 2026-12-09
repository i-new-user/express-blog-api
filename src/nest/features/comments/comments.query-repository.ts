import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { buildPaginatedView, getPaginationParams } from '../../../common/helpers/pagination.helper';
import { getAllowedSortBy } from '../../../common/helpers/query.helper';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { SQL_POOL } from '../../database/sql.module';
import { mapCommentToView } from './comments.mapper';
import { COMMENT_COLUMNS, CommentsRepository, toComment, type CommentRow } from './comments.repository';

const sortColumns = { createdAt: 'c.created_at', content: 'c.content' } as const;

@Injectable()
export class CommentsQueryRepository {
  constructor(
    @Inject(SQL_POOL) private readonly pool: Pool,
    private readonly comments: CommentsRepository,
  ) {}

  async findById(id: string, userId?: string) {
    const comment = await this.comments.findById(id);
    return comment ? mapCommentToView(comment, userId) : null;
  }

  async findByPostId(postId: string, query: PaginationQueryDto, userId?: string) {
    const { pageNumber, pageSize, skip, sortBy, sortDirection } = getPaginationParams(query);
    const column = sortColumns[getAllowedSortBy<keyof typeof sortColumns>(
      sortBy, ['createdAt', 'content'], 'createdAt',
    )];
    const direction = sortDirection === 'asc' ? 'ASC' : 'DESC';
    const [count, page] = await Promise.all([
      this.pool.query<{ count: string }>('SELECT count(*) FROM comments WHERE post_id = $1', [postId]),
      this.pool.query<CommentRow>(
        `SELECT ${COMMENT_COLUMNS} FROM comments c JOIN users u ON u.id = c.user_id
         WHERE c.post_id = $1 ORDER BY ${column} ${direction}, c.id ASC LIMIT $2 OFFSET $3`,
        [postId, pageSize, skip],
      ),
    ]);

    return buildPaginatedView({
      pageNumber, pageSize, totalCount: Number(count.rows[0].count),
      items: page.rows.map((row) => mapCommentToView(toComment(row), userId)),
    });
  }
}
