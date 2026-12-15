import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { User } from './user.schema';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 10, unique: true })
  login!: string;

  @Column({ type: 'varchar', length: 254, unique: true })
  email!: string;

  @Column({ name: 'password_hash', type: 'text' })
  passwordHash!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'confirmation_code', type: 'uuid' })
  confirmationCode!: string;

  @Column({ name: 'confirmation_expires_at', type: 'timestamptz' })
  confirmationExpiresAt!: Date;

  @Column({ name: 'is_confirmed', type: 'boolean', default: false })
  isConfirmed!: boolean;

  @Column({ name: 'recovery_code', type: 'uuid', nullable: true })
  recoveryCode!: string | null;

  @Column({ name: 'recovery_expires_at', type: 'timestamptz', nullable: true })
  recoveryExpiresAt!: Date | null;
}

export function toDomainUser(row: UserEntity): User {
  return {
    _id: row.id,
    login: row.login,
    email: row.email,
    passwordHash: row.passwordHash,
    createdAt: row.createdAt.toISOString(),
    emailConfirmation: {
      confirmationCode: row.confirmationCode,
      expirationDate: row.confirmationExpiresAt,
      isConfirmed: row.isConfirmed,
      recoveryCode: row.recoveryCode,
      recoveryCodeExpirationDate: row.recoveryExpiresAt,
    },
  };
}
