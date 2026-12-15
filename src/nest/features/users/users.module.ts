import { Module } from '@nestjs/common';
import { BasicAuthGuard } from '../../common/guards/basic-auth.guard';
import { OrmModule } from '../../database/orm.module';
import { UsersController } from './users.controller';
import { UsersQueryRepository } from './users.query-repository';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

@Module({
  imports: [OrmModule],
  controllers: [UsersController],
  providers: [
    UsersService,
    UsersRepository,
    UsersQueryRepository,
    BasicAuthGuard,
  ],
  exports: [UsersService, UsersRepository],
})
export class UsersModule {}
