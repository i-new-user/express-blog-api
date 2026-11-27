import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { SQL_POOL } from '../../database/sql.module';

export type SecurityDeviceRecord = {
  userId: string;
  deviceId: string;
  ip: string;
  title: string;
  lastActiveDate: string;
  expiresAt: Date;
};

type SecurityDeviceRow = {
  user_id: string;
  device_id: string;
  ip: string;
  title: string;
  last_active_date: Date | string;
  expires_at: Date | string;
};

const mapRow = (row: SecurityDeviceRow): SecurityDeviceRecord => ({
  userId: row.user_id,
  deviceId: row.device_id,
  ip: row.ip,
  title: row.title,
  lastActiveDate: new Date(row.last_active_date).toISOString(),
  expiresAt: new Date(row.expires_at),
});

@Injectable()
export class SecurityDevicesRepository {
  constructor(@Inject(SQL_POOL) private readonly pool: Pool) {}

  async create(device: SecurityDeviceRecord): Promise<SecurityDeviceRecord> {
    const { rows } = await this.pool.query<SecurityDeviceRow>(
      `INSERT INTO security_devices (user_id, device_id, ip, title, last_active_date, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [device.userId, device.deviceId, device.ip, device.title, device.lastActiveDate, device.expiresAt],
    );
    return mapRow(rows[0]);
  }

  async findByDeviceId(deviceId: string): Promise<SecurityDeviceRecord | null> {
    const { rows } = await this.pool.query<SecurityDeviceRow>(
      'SELECT * FROM security_devices WHERE device_id = $1 AND expires_at > NOW()',
      [deviceId],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findCurrent(deviceId: string, lastActiveDate: string): Promise<SecurityDeviceRecord | null> {
    const { rows } = await this.pool.query<SecurityDeviceRow>(
      'SELECT * FROM security_devices WHERE device_id = $1 AND last_active_date = $2 AND expires_at > NOW()',
      [deviceId, lastActiveDate],
    );
    return rows[0] ? mapRow(rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<SecurityDeviceRecord[]> {
    const { rows } = await this.pool.query<SecurityDeviceRow>(
      'SELECT * FROM security_devices WHERE user_id = $1 AND expires_at > NOW()',
      [userId],
    );
    return rows.map(mapRow);
  }

  async rotate(deviceId: string, previousDate: string, lastActiveDate: string, expiresAt: Date): Promise<boolean> {
    const result = await this.pool.query(
      `UPDATE security_devices SET last_active_date = $3, expires_at = $4
       WHERE device_id = $1 AND last_active_date = $2 AND expires_at > NOW()`,
      [deviceId, previousDate, lastActiveDate, expiresAt],
    );
    return result.rowCount === 1;
  }

  deleteOne(deviceId: string) {
    return this.pool.query('DELETE FROM security_devices WHERE device_id = $1', [deviceId]);
  }

  deleteOthers(userId: string, deviceId: string) {
    return this.pool.query('DELETE FROM security_devices WHERE user_id = $1 AND device_id <> $2', [userId, deviceId]);
  }
}
