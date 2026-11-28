import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Request, Response } from 'express';
import { AppModule } from '../src/nest/app.module';
import { configureApp } from '../src/nest/configure-app';

const expressServer = express();
let initializationPromise: Promise<void> | null = null;

const initialize = (): Promise<void> => {
  if (!initializationPromise) {
    initializationPromise = (async () => {
      const app = await NestFactory.create(
        AppModule,
        new ExpressAdapter(expressServer),
      );
      configureApp(app);
      await app.init();
    })();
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
  res.once('finish', () => log('request.finish', res.statusCode));
  res.once('close', () => {
    if (!res.writableFinished) log('request.closed');
  });

  await initialize();
  log('request.dispatch');
  return expressServer(req, res);
}
