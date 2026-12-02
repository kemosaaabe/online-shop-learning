import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { UsersService } from './users.service.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  providers: [UsersService],
  exports: [UsersService],
  imports: [DatabaseModule, PrismaModule],
})
export class UsersModule {}
