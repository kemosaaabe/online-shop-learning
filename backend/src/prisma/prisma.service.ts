import { Injectable } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService {
  public client: PrismaClient;

  async onModuleInit() {
    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      throw new Error('Не задана переменная окружения DATABASE_URL');
    }

    const adapter = new PrismaPg(
      {
        connectionString: databaseUrl,
        options: '-c timezone=UTC',
      },
      { schema: 'shop' },
    );

    this.client = new PrismaClient({ adapter });

    await this.client.$connect();
  }

  async onModuleDestroy() {
    await this.client.$disconnect();
  }
}
