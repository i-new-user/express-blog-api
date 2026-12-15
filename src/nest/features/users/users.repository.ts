import { validate as isUuid } from 'uuid';
import { Inject, Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { UserEntity, toDomainUser } from './domain/user.entity';
import { User } from './domain/user.schema';

@Injectable()
export class UsersRepository {
  private readonly repo: Repository<UserEntity>;

  constructor(@Inject(ORM_DATA_SOURCE) source: DataSource) {
    this.repo = source.getRepository(UserEntity);
  }

  async create(user: Omit<User, '_id'>): Promise<User> {
    const confirmation = user.emailConfirmation;
    const row = this.repo.create({
      login: user.login, email: user.email, passwordHash: user.passwordHash,
      createdAt: new Date(user.createdAt),
      confirmationCode: confirmation.confirmationCode,
      confirmationExpiresAt: confirmation.expirationDate,
      isConfirmed: confirmation.isConfirmed,
      recoveryCode: confirmation.recoveryCode,
      recoveryExpiresAt: confirmation.recoveryCodeExpirationDate,
    });
    return toDomainUser(await this.repo.save(row));
  }

  private map(row: UserEntity | null): User | null {
    return row ? toDomainUser(row) : null;
  }

  async findById(id: string): Promise<User | null> {
    return isUuid(id) ? this.map(await this.repo.findOneBy({ id })) : null;
  }
  async findByLoginOrEmail(value: string): Promise<User | null> {
    return this.map(await this.repo.findOneBy([{ login: value }, { email: value }]));
  }
  async findByEmail(email: string): Promise<User | null> {
    return this.map(await this.repo.findOneBy({ email }));
  }
  async findByConfirmationCode(code: string): Promise<User | null> {
    return isUuid(code) ? this.map(await this.repo.findOneBy({ confirmationCode: code })) : null;
  }
  async confirmEmail(userId: string): Promise<boolean> {
    return (await this.repo.update({ id: userId, isConfirmed: false }, { isConfirmed: true })).affected === 1;
  }
  async updateConfirmationCode(userId: string, code: string, expiresAt: Date): Promise<boolean> {
    return (await this.repo.update(userId, { confirmationCode: code, confirmationExpiresAt: expiresAt })).affected === 1;
  }
  async findByRecoveryCode(code: string): Promise<User | null> {
    return isUuid(code) ? this.map(await this.repo.findOneBy({ recoveryCode: code })) : null;
  }
  async updateRecoveryCode(userId: string, code: string, expiresAt: Date): Promise<boolean> {
    return (await this.repo.update(userId, { recoveryCode: code, recoveryExpiresAt: expiresAt })).affected === 1;
  }
  async updatePassword(userId: string, passwordHash: string): Promise<boolean> {
    return (await this.repo.update(userId, { passwordHash, recoveryCode: null, recoveryExpiresAt: null })).affected === 1;
  }
  async deleteById(id: string): Promise<boolean> {
    return isUuid(id) && (await this.repo.delete(id)).affected === 1;
  }
}
