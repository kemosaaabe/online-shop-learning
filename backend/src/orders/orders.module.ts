import { Module } from '@nestjs/common';
import { OrdersService } from './orders.service.js';
import { OrdersController } from './orders.controller.js';
import { UsersModule } from '../users/users.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  imports: [UsersModule, PaymentsModule, PrismaModule],
  providers: [OrdersService],
  controllers: [OrdersController],
})
export class OrdersModule {}
