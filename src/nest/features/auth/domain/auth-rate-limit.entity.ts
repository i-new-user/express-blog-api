import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('auth_rate_limits')
export class AuthRateLimitEntity {
  @PrimaryColumn({ type: 'text' })
  ip!: string;

  @PrimaryColumn({ type: 'text' })
  endpoint!: string;

  @Column({ type: 'timestamptz', array: true })
  attempts!: Date[];
}
