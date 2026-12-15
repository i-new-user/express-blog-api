import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('security_devices')
export class SecurityDeviceEntity {
  @PrimaryColumn({ name: 'device_id', type: 'uuid' })
  deviceId!: string;
  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;
  @Column({ type: 'text' })
  ip!: string;
  @Column({ type: 'text' })
  title!: string;
  @Column({ name: 'last_active_date', type: 'timestamptz' })
  lastActiveDate!: Date;
  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt!: Date;
  @Column({ name: 'refresh_id', type: 'uuid', nullable: true })
  refreshId!: string | null;
}
