import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';

export async function createServer() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { abortOnError: false, logger: ['error', 'warn'] });
  const serverDirectory = resolve(__dirname, '..');
  app.setBaseViewsDir(resolve(serverDirectory, 'views'));
  app.setViewEngine('ejs');
  app.useStaticAssets(resolve(serverDirectory, 'public'));
  app.set('x-powered-by', false);
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',').map(value => value.trim()).filter(Boolean) ?? '*',
    methods: ['GET', 'POST', 'OPTIONS'],
  });
  try {
    const dataSource = app.get(DataSource);
    if (await dataSource.showMigrations()) throw new Error('Run npm run backend:setup before starting the server.');
    return app;
  } catch (error) {
    await app.close();
    throw error;
  }
}

if (require.main === module) {
  void (async () => {
    const app = await createServer();
    app.enableShutdownHooks();
    const host = process.env.HOST ?? '0.0.0.0';
    const port = Number(process.env.PORT ?? 8000);
    await app.listen(port, host);
    console.log('SpinForGood API at http://' + host + ':' + port);
  })().catch(error => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
