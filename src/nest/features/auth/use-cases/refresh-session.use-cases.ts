import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { SecurityDevicesRepository } from '../../security/security-devices.repository';
import { JwtTokenService } from '../jwt-token.service';
export class RefreshSessionCommand { constructor(public userId: string, public deviceId: string, public refreshId: string) {} }
export class LogoutCommand { constructor(public userId: string, public deviceId: string, public refreshId: string) {} }
@CommandHandler(RefreshSessionCommand)
export class RefreshSessionUseCase implements ICommandHandler<RefreshSessionCommand> {
  constructor(private readonly devices: SecurityDevicesRepository, private readonly jwt: JwtTokenService) {}
  async execute(c: RefreshSessionCommand) {
    const device = await this.devices.findCurrent(c.deviceId, c.refreshId);
    if (!device || device.userId !== c.userId) return null;
    const refreshToken = this.jwt.createRefreshToken(c.userId, c.deviceId);
    const payload = this.jwt.verifyRefreshToken(refreshToken)!;
    const lastActiveDate = new Date(payload.iat * 1000).toISOString();
    if (!(await this.devices.rotate(c.deviceId, c.refreshId, payload.jti, lastActiveDate, new Date(payload.exp * 1000)))) return null;
    return { accessToken: this.jwt.createAccessToken(c.userId), refreshToken };
  }
}
@CommandHandler(LogoutCommand)
export class LogoutUseCase implements ICommandHandler<LogoutCommand> {
  constructor(private readonly devices: SecurityDevicesRepository) {}
  async execute(c: LogoutCommand) {
    return this.devices.deleteCurrent(c.deviceId, c.refreshId);
  }
}
export const SESSION_COMMAND_HANDLERS = [RefreshSessionUseCase, LogoutUseCase];
