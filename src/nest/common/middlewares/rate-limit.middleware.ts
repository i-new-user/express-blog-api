import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { AuthRateLimitRepository } from '../../features/auth/auth-rate-limit.repository';

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  constructor(private readonly limits: AuthRateLimitRepository) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    const forwarded = process.env.VERCEL === '1' ? req.get('x-vercel-forwarded-for') : undefined;
    const ip = forwarded?.split(',')[0].trim() || req.ip || 'unknown';
    const endpoint = req.originalUrl.split('?')[0].replace(/\/+$/, '').toLowerCase();

    try {
      if (!(await this.limits.consume(ip, endpoint))) {
        res.sendStatus(429);
        return;
      }
      next();
    } catch (error) {
      next(error);
    }
  }
}
