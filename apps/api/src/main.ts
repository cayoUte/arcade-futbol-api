import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  const port = Number(process.env.PORT_API ?? process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`[api] escuchando en http://localhost:${port}/api`);
}

void bootstrap();
