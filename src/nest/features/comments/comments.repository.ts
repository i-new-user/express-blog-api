import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { validate as isUuid } from 'uuid';
import { SQL_POOL } from '../../database/sql.module';
import { reactionRows, setReaction, type ReactionStatus } from '../../database/sql-reactions';
import type { CommentEntity } from './domain/comment.schema';

export const COMMENT_COLUMNS = `c.id AS "_id", c.post_id AS "postId", c.content,
  jsonb_build_object('userId', c.user_id, 'userLogin', u.login) AS "commentatorInfo",
  c.created_at AS "createdAt", ${reactionRows('comment', 'c.id')} AS likes`;
export type CommentRow = Omit<CommentEntity, 'createdAt'> & { createdAt: Date };
export const toComment = (row: CommentRow): CommentEntity => ({
  ...row,
  createdAt: row.createdAt.toISOString(),
});

@Injectable()
export class CommentsRepository {
  constructor(@Inject(SQL_POOL) private readonly pool: Pool) {}

  async create(comment: Omit<CommentEntity, '_id'>): Promise<CommentEntity | null> {
    const { rows } = await this.pool.query<CommentRow>(
      `WITH inserted AS (
        INSERT INTO comments (post_id, user_id, content)
        SELECT p.id, u.id, $3 FROM posts p CROSS JOIN users u
        WHERE p.id = $1 AND u.id = $2 FOR KEY SHARE OF p, u
        RETURNING *
      )
      SELECT ${COMMENT_COLUMNS} FROM inserted c JOIN users u ON u.id = c.user_id`,
      [comment.postId, comment.commentatorInfo.userId, comment.content],
    );
    return rows[0] ? toComment(rows[0]) : null;
  }

  async findById(id: string): Promise<CommentEntity | null> {
    if (!isUuid(id)) return null;
    const { rows } = await this.pool.query<CommentRow>(
      `SELECT ${COMMENT_COLUMNS} FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = $1`,
      [id],
    );
    return rows[0] ? toComment(rows[0]) : null;
  }

  async updateContent(id: string, userId: string, content: string): Promise<boolean> {
    const result = await this.pool.query(
      'UPDATE comments SET content = $3 WHERE id = $1 AND user_id = $2',
      [id, userId, content],
    );
    return result.rowCount === 1;
  }

  async deleteById(id: string, userId: string): Promise<boolean> {
    const result = await this.pool.query('DELETE FROM comments WHERE id = $1 AND user_id = $2', [id, userId]);
    return result.rowCount === 1;
  }

  updateLikeStatus(commentId: string, userId: string, status: ReactionStatus): Promise<boolean> {
    return setReaction(this.pool, 'comment', commentId, userId, status);
  }
}
