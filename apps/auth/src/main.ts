import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const port = Number(process.env.PORT_AUTH ?? process.env.PORT ?? 3001);
  await app.listen(port);
  console.log(`[auth] escuchando en http://localhost:${port}`);
}

void bootstrap();
