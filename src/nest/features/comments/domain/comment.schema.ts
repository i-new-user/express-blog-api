import type { SqlReaction } from '../../../database/sql-reactions';

export type CommentEntity = {
  _id: string;
  postId: string;
  content: string;
  commentatorInfo: { userId: string; userLogin: string };
  createdAt: string;
  likes: SqlReaction[];
};
