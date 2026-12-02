import { Module } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { UsersModule } from '../users/users.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  providers: [AuthService],
  controllers: [AuthController],
  imports: [UsersModule, PrismaModule],
})
export class AuthModule {}
