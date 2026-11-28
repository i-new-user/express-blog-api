import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Request, Response } from 'express';
import { AppModule } from '../src/nest/app.module';
import { configureApp } from '../src/nest/configure-app';

let initializationPromise: Promise<ReturnType<typeof express>> | null = null;

const initialize = (): Promise<ReturnType<typeof express>> => {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      const expressServer = express();
      const app = await NestFactory.create(
        AppModule,
        new ExpressAdapter(expressServer),
        { abortOnError: false },
      );
      configureApp(app);
      try {
        await app.init();
        return expressServer;
      } catch (error) {
        await app.close().catch(() => undefined);
        throw error;
      }
    })().catch((error: unknown) => {
      initializationPromise = null;
      throw error;
    });
  }

  return initializationPromise;
};

export default async function handler(req: Request, res: Response) {
  const requestId = randomUUID();
  const startedAt = performance.now();
  const method = req.method;
  const path = (req.url ?? '/').split('?')[0];
  const log = (event: string, status?: number) => {
    console.log(JSON.stringify({
      event, requestId, method, path, status,
      durationMs: Math.round(performance.now() - startedAt),
    }));
  };

  res.setHeader('X-Request-Id', requestId);
  log('request.start');
  const responseCompleted = new Promise<void>((resolve) => {
    const onFinish = () => {
      res.off('close', onClose);
      log('request.finish', res.statusCode);
      resolve();
    };
    const onClose = () => {
      res.off('finish', onFinish);
      log('request.closed');
      resolve();
    };
    res.once('finish', onFinish);
    res.once('close', onClose);
  });

  let expressServer: ReturnType<typeof express>;
  try {
    expressServer = await initialize();
  } catch (error) {
    console.error('H18 initialization failed', {
      requestId,
      code: (error as NodeJS.ErrnoException | null)?.code,
    });
    if (!res.destroyed) {
      res.status(503).json({ statusCode: 503, message: 'Service temporarily unavailable' });
    }
    await responseCompleted;
    return;
  }

  if (!res.destroyed) {
    log('request.dispatch');
    expressServer(req, res);
  }
  await responseCompleted;
}
