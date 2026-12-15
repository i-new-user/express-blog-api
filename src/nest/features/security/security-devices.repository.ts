import { Inject, Injectable } from '@nestjs/common';
import { validate as isUuid } from 'uuid';
import { DataSource, MoreThan, Not, Repository } from 'typeorm';
import { ORM_DATA_SOURCE } from '../../database/orm.module';
import { SecurityDeviceEntity } from './domain/security-device.entity';

export type SecurityDeviceRecord = {
  userId: string;
  deviceId: string;
  ip: string;
  title: string;
  lastActiveDate: string;
  expiresAt: Date;
};

const mapRow = (row: SecurityDeviceEntity): SecurityDeviceRecord => ({
  userId: row.userId, deviceId: row.deviceId, ip: row.ip, title: row.title,
  lastActiveDate: row.lastActiveDate.toISOString(), expiresAt: row.expiresAt,
});

@Injectable()
export class SecurityDevicesRepository {
  private readonly repo: Repository<SecurityDeviceEntity>;
  constructor(@Inject(ORM_DATA_SOURCE) source: DataSource) {
    this.repo = source.getRepository(SecurityDeviceEntity);
  }

  async create(device: SecurityDeviceRecord & { refreshId: string }): Promise<SecurityDeviceRecord> {
    const row = this.repo.create({ ...device, lastActiveDate: new Date(device.lastActiveDate) });
    await this.repo.insert(row);
    return mapRow(row);
  }

  async findByDeviceId(deviceId: string): Promise<SecurityDeviceRecord | null> {
    if (!isUuid(deviceId)) return null;
    const row = await this.repo.findOneBy({ deviceId, expiresAt: MoreThan(new Date()) });
    return row ? mapRow(row) : null;
  }
  async findCurrent(deviceId: string, refreshId: string): Promise<SecurityDeviceRecord | null> {
    const row = await this.repo.findOneBy({ deviceId, refreshId, expiresAt: MoreThan(new Date()) });
    return row ? mapRow(row) : null;
  }
  async findByUserId(userId: string): Promise<SecurityDeviceRecord[]> {
    return (await this.repo.findBy({ userId, expiresAt: MoreThan(new Date()) })).map(mapRow);
  }
  async rotate(deviceId: string, previousId: string, refreshId: string, lastActiveDate: string, expiresAt: Date): Promise<boolean> {
    const result = await this.repo.update(
      { deviceId, refreshId: previousId, expiresAt: MoreThan(new Date()) },
      { refreshId, lastActiveDate: new Date(lastActiveDate), expiresAt },
    );
    return result.affected === 1;
  }
  async deleteCurrent(deviceId: string, refreshId: string): Promise<boolean> {
    return (await this.repo.delete({ deviceId, refreshId, expiresAt: MoreThan(new Date()) })).affected === 1;
  }
  deleteOne(deviceId: string) {
    return this.repo.delete({ deviceId });
  }
  deleteOthers(userId: string, deviceId: string) {
    return this.repo.delete({ userId, deviceId: Not(deviceId) });
  }
}
