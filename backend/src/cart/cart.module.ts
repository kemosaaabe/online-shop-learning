import { Module } from '@nestjs/common';
import { CartService } from './cart.service.js';
import { UsersModule } from '../users/users.module.js';
import { CartController } from './cart.controller.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  providers: [CartService],
  controllers: [CartController],
  imports: [UsersModule, PrismaModule],
})
export class CartModule {}
