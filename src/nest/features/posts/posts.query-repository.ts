import { Inject, Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { validate as isUuid } from 'uuid';
import { buildPaginatedView, getPaginationParams } from '../../../common/helpers/pagination.helper';
import { getAllowedSortBy } from '../../../common/helpers/query.helper';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { mapPostToView } from './posts.mapper';
import { PostOrmEntity, toPost } from './domain/post.entity';
import { PostsRepository } from './posts.repository';

const sortColumns = {
  createdAt: 'post.createdAt', title: 'post.title', shortDescription: 'post.shortDescription',
  content: 'post.content', blogId: 'post.blogId', blogName: 'blog.name',
} as const;
type SortField = keyof typeof sortColumns;

@Injectable()
export class PostsQueryRepository {
  private readonly repo: Repository<PostOrmEntity>;
  constructor(
    @Inject(ORM_DATA_SOURCE) source: DataSource,
    private readonly posts: PostsRepository,
  ) {
    this.repo = source.getRepository(PostOrmEntity);
  }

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
    const qb = this.repo.createQueryBuilder('post').innerJoinAndSelect('post.blog', 'blog');
    if (blogId !== null) qb.where('post.blogId = :blogId', { blogId });
    // The many-to-one join returns exactly one row per post.
    const [rows, totalCount] = await qb
      .orderBy(column, sortDirection === 'asc' ? 'ASC' : 'DESC')
      .addOrderBy('post.id', 'ASC')
      .offset(skip)
      .limit(pageSize)
      .getManyAndCount();
    return buildPaginatedView({ pageNumber, pageSize, totalCount, items: rows.map(row => mapPostToView(toPost(row), userId)) });
  }
}
