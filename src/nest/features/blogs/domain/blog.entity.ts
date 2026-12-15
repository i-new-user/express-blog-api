import { Column, Entity, PrimaryColumn } from 'typeorm';
import { Blog } from './blog.schema';

@Entity('blogs')
export class BlogOrmEntity {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;
  @Column({ type: 'varchar', length: 15 })
  name!: string;
  @Column({ type: 'varchar', length: 500 })
  description!: string;
  @Column({ name: 'website_url', type: 'varchar', length: 100 })
  websiteUrl!: string;
  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @Column({ name: 'is_membership', type: 'boolean', default: false })
  isMembership!: boolean;
}

export function toBlog(row: BlogOrmEntity): Blog {
  return {
    _id: row.id, name: row.name, description: row.description,
    websiteUrl: row.websiteUrl, createdAt: row.createdAt.toISOString(),
    isMembership: row.isMembership,
  };
}
