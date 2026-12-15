import { randomUUID } from 'node:crypto';
import { validate as isUuid } from 'uuid';
import { Injectable } from '@nestjs/common';
import jwt, { SignOptions } from 'jsonwebtoken';
import { appConfig } from '../../config/app.config';

export type AccessTokenPayload = {
  userId: string;
};

export type RefreshTokenPayload = AccessTokenPayload & {
  deviceId: string;
  jti: string;
  iat: number;
  exp: number;
};

@Injectable()
export class JwtTokenService {
  createAccessToken(userId: string): string {
    const options: SignOptions = {
      jwtid: randomUUID(),
      expiresIn:
        appConfig.accessTokenExpiresIn as SignOptions['expiresIn'],
    };

    return jwt.sign({ userId }, appConfig.accessTokenSecret, options);
  }

  createRefreshToken(userId: string, deviceId: string): string {
    const options: SignOptions = { jwtid: randomUUID(), expiresIn: appConfig.refreshTokenLifetimeSeconds };
    return jwt.sign(
      { userId, deviceId, tokenType: 'refresh' },
      appConfig.accessTokenSecret,
      options,
    );
  }

  verifyRefreshToken(token: string): RefreshTokenPayload | null {
    try {
      const payload = jwt.verify(token, appConfig.accessTokenSecret);
      if (typeof payload === 'string' || payload.tokenType !== 'refresh' ||
          !isUuid(payload.userId) || !isUuid(payload.deviceId) || typeof payload.jti !== 'string' || !isUuid(payload.jti) ||
          typeof payload.iat !== 'number' || typeof payload.exp !== 'number') return null;
      return { userId: payload.userId, deviceId: payload.deviceId, jti: payload.jti, iat: payload.iat, exp: payload.exp };
    } catch {
      return null;
    }
  }

  verifyAccessToken(token: string): AccessTokenPayload | null {
    try {
      const payload = jwt.verify(token, appConfig.accessTokenSecret);
      if (typeof payload === 'string' || payload.tokenType !== undefined || !isUuid(payload.userId)) return null;
      return { userId: payload.userId };
    } catch {
      return null;
    }
  }
}
