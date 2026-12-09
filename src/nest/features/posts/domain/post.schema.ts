import type { SqlReaction } from '../../../database/sql-reactions';

export type PostEntity = {
  _id: string;
  title: string;
  shortDescription: string;
  content: string;
  blogId: string;
  blogName: string;
  createdAt: string;
  likes?: SqlReaction[];
};
