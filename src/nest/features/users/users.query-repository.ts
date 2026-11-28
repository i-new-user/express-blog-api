import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { buildPaginatedView, getPaginationParams } from '../../../common/helpers/pagination.helper';
import { UserViewDto } from '../../../modules/users/dto/user.view-dto';
import { SQL_POOL } from '../../database/sql.module';
import { UsersQueryDto } from './dto/create-user.dto';
import { mapSqlUserRow } from './users.repository';

const SORT_COLUMNS: Record<string, string> = { createdAt: 'created_at', login: 'login', email: 'email' };

@Injectable()
export class UsersQueryRepository {
  constructor(@Inject(SQL_POOL) private readonly pool: Pool) {}

  async findAll(query: UsersQueryDto) {
    const pagination = getPaginationParams(query);
    const sortColumn = Object.hasOwn(SORT_COLUMNS, pagination.sortBy)
      ? SORT_COLUMNS[pagination.sortBy]
      : 'created_at';
    const direction = pagination.sortDirection === 'asc' ? 'ASC' : 'DESC';
    const terms: string[] = [];
    const values: unknown[] = [];
    if (query.searchLoginTerm) {
      values.push(`%${query.searchLoginTerm}%`);
      terms.push(`login ILIKE $${values.length}`);
    }
    if (query.searchEmailTerm) {
      values.push(`%${query.searchEmailTerm}%`);
      terms.push(`email ILIKE $${values.length}`);
    }
    const where = terms.length ? `WHERE (${terms.join(' OR ')})` : '';
    const count = await this.pool.query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM users ${where}`, values);
    const pageValues = [...values, pagination.pageSize, pagination.skip];
    const result = await this.pool.query(
      `SELECT * FROM users ${where} ORDER BY ${sortColumn} ${direction} LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      pageValues,
    );
    const items: UserViewDto[] = result.rows.map((row) => {
      const user = mapSqlUserRow(row as Parameters<typeof mapSqlUserRow>[0]);
      return { id: user._id, login: user.login, email: user.email, createdAt: user.createdAt };
    });
    return buildPaginatedView<UserViewDto>({
      totalCount: Number(count.rows[0].count),
      pageNumber: pagination.pageNumber,
      pageSize: pagination.pageSize,
      items,
    });
  }
}
