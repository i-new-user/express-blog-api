import { Inject, Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { buildPaginatedView, getPaginationParams } from '../../../common/helpers/pagination.helper';
import { getAllowedSortBy } from '../../../common/helpers/query.helper';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { BlogOrmEntity, toBlog } from './domain/blog.entity';
import { BlogsRepository } from './blogs.repository';
import { mapBlogToView } from './blogs.mapper';
import { BlogsQueryDto } from './dto/blog.dto';

const sortColumns = ['createdAt', 'name', 'description', 'websiteUrl', 'isMembership'] as const;

@Injectable()
export class BlogsQueryRepository {
  private readonly repo: Repository<BlogOrmEntity>;
  constructor(
    @Inject(ORM_DATA_SOURCE) source: DataSource,
    private readonly blogs: BlogsRepository,
  ) {
    this.repo = source.getRepository(BlogOrmEntity);
  }

  async findById(id: string) {
    const blog = await this.blogs.findById(id);
    return blog ? mapBlogToView(blog) : null;
  }

  async findAll(query: BlogsQueryDto) {
    const { pageNumber, pageSize, skip, sortBy, sortDirection } = getPaginationParams(query);
    const column = getAllowedSortBy(sortBy, sortColumns, 'createdAt');
    const search = typeof query.searchNameTerm === 'string' ? query.searchNameTerm : '';
    const qb = this.repo.createQueryBuilder('blog');
    if (search) qb.where('strpos(lower(blog.name), lower(:search)) > 0', { search });
    const [rows, totalCount] = await qb
      .orderBy('blog.' + column, sortDirection === 'asc' ? 'ASC' : 'DESC')
      .addOrderBy('blog.id', 'ASC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();
    return buildPaginatedView({ pageNumber, pageSize, totalCount, items: rows.map(row => mapBlogToView(toBlog(row))) });
  }
}
