import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { BlogOrmEntity } from '../../blogs/domain/blog.entity';
import { PostEntity } from './post.schema';

@Entity('posts')
export class PostOrmEntity {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;
  @Column({ type: 'varchar', length: 30 })
  title!: string;
  @Column({ name: 'short_description', type: 'varchar', length: 100 })
  shortDescription!: string;
  @Column({ type: 'varchar', length: 1000 })
  content!: string;
  @Column({ name: 'blog_id', type: 'uuid' })
  blogId!: string;
  @ManyToOne(() => BlogOrmEntity, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'blog_id' })
  blog!: BlogOrmEntity;
  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

export function toPost(row: PostOrmEntity): PostEntity {
  return {
    _id: row.id, title: row.title, shortDescription: row.shortDescription,
    content: row.content, blogId: row.blogId, blogName: row.blog.name,
    createdAt: row.createdAt.toISOString(), likes: [],
  };
}
