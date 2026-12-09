import type { Pool } from 'pg';
import { validate as isUuid } from 'uuid';

export type ReactionStatus = 'None' | 'Like' | 'Dislike';
export type SqlReaction = {
  userId: string;
  userLogin: string;
  status: Exclude<ReactionStatus, 'None'>;
  addedAt: string;
};

const targets = {
  post: { entities: 'posts', likes: 'post_likes', key: 'post_id' },
  comment: { entities: 'comments', likes: 'comment_likes', key: 'comment_id' },
} as const;
type Target = keyof typeof targets;

// ownerId is a SQL column reference supplied by the repository.
export function reactionRows(target: Target, ownerId: string): string {
  const { likes, key } = targets[target];
  return `COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'userId', l.user_id, 'userLogin', u.login, 'status', l.status,
      'addedAt', to_char(l.added_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ) ORDER BY l.added_at DESC, l.user_id)
    FROM ${likes} l JOIN users u ON u.id = l.user_id
    WHERE l.${key} = ${ownerId}
  ), '[]'::jsonb)`;
}

export async function setReaction(
  pool: Pool, target: Target, id: string, userId: string, status: ReactionStatus,
): Promise<boolean> {
  if (!isUuid(id) || !isUuid(userId)) return false;
  const { entities, likes, key } = targets[target];
  if (status === 'None') {
    const result = await pool.query(
      `WITH removed AS (DELETE FROM ${likes} WHERE ${key} = $1 AND user_id = $2)
       SELECT 1 FROM ${entities} WHERE id = $1`,
      [id, userId],
    );
    return result.rowCount === 1;
  }

  const result = await pool.query(
    `INSERT INTO ${likes} (${key}, user_id, status)
     SELECT e.id, u.id, $3 FROM ${entities} e CROSS JOIN users u
     WHERE e.id = $1 AND u.id = $2 FOR KEY SHARE OF e, u
     ON CONFLICT (${key}, user_id) DO UPDATE SET
       status = EXCLUDED.status,
       added_at = CASE WHEN ${likes}.status = EXCLUDED.status
                       THEN ${likes}.added_at ELSE EXCLUDED.added_at END`,
    [id, userId, status],
  );
  return result.rowCount === 1;
}
