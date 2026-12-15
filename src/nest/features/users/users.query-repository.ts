import { Inject, Injectable } from '@nestjs/common';
import { DataSource, FindOptionsWhere, ILike, Repository } from 'typeorm';
import { buildPaginatedView, getPaginationParams } from '../../../common/helpers/pagination.helper';
import { UserViewDto } from '../../../modules/users/dto/user.view-dto';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { UserEntity } from './domain/user.entity';
import { UsersQueryDto } from './dto/create-user.dto';

@Injectable()
export class UsersQueryRepository {
  private readonly repo: Repository<UserEntity>;
  constructor(@Inject(ORM_DATA_SOURCE) source: DataSource) {
    this.repo = source.getRepository(UserEntity);
  }

  async findAll(query: UsersQueryDto) {
    const pagination = getPaginationParams(query);
    const sortBy = pagination.sortBy === 'login' || pagination.sortBy === 'email'
      ? pagination.sortBy : 'createdAt';
    const where: FindOptionsWhere<UserEntity>[] = [];
    if (query.searchLoginTerm) where.push({ login: ILike('%' + query.searchLoginTerm + '%') });
    if (query.searchEmailTerm) where.push({ email: ILike('%' + query.searchEmailTerm + '%') });
    const [rows, totalCount] = await this.repo.findAndCount({
      where: where.length ? where : undefined,
      order: { [sortBy]: pagination.sortDirection === 'asc' ? 'ASC' : 'DESC' },
      skip: pagination.skip,
      take: pagination.pageSize,
    });
    const items: UserViewDto[] = rows.map(row => ({
      id: row.id, login: row.login, email: row.email, createdAt: row.createdAt.toISOString(),
    }));
    return buildPaginatedView<UserViewDto>({
      totalCount,
      pageNumber: pagination.pageNumber,
      pageSize: pagination.pageSize,
      items,
    });
  }
}
