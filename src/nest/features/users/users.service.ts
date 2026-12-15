import { BadRequestException, Injectable } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { add } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import { UserViewDto } from '../../../modules/users/dto/user.view-dto';
import { appConfig } from '../../config/app.config';
import { User } from './domain/user.schema';
import { CreateUserDto } from './dto/create-user.dto';
import { mapUserToView } from './users.mapper';
import { UsersRepository } from './users.repository';

@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  async create(dto: CreateUserDto): Promise<UserViewDto> {
    const user = await this.createUser(dto, true);
    return mapUserToView(user);
  }

  createForRegistration(dto: CreateUserDto): Promise<User> {
    return this.createUser(dto, false);
  }

  private async createUser(
    dto: CreateUserDto,
    isConfirmed: boolean,
  ): Promise<User> {
    const passwordHash = await bcrypt.hash(
      dto.password,
      appConfig.bcryptSaltRounds,
    );

    try {
      const user = await this.usersRepository.create({
        login: dto.login,
        email: dto.email,
        passwordHash,
        createdAt: new Date().toISOString(),
        emailConfirmation: {
          confirmationCode: uuidv4(),
          expirationDate: add(new Date(), { hours: 1 }),
          isConfirmed,
          recoveryCode: null,
          recoveryCodeExpirationDate: null,
        },
      });

      return user;
    } catch (error) {
      const failure = error as { code?: string; constraint?: string; driverError?: { code?: string; constraint?: string } };
      const driverError = failure?.driverError ?? failure;
      if (driverError?.code === '23505') {
        const constraint = driverError.constraint || '';
        const field = constraint.includes('email') ? 'email' : 'login';
        throw new BadRequestException({
          errorsMessages: [
            { message: `User with this ${field} already exists`, field },
          ],
        });
      }

      throw error;
    }
  }

  delete(id: string): Promise<boolean> {
    return this.usersRepository.deleteById(id);
  }
}
