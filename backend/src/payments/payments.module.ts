import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { MockPaymentService } from './mock-payment.service.js';
import { UsersModule } from '../users/users.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';

@Module({
  providers: [PaymentsService, MockPaymentService],
  exports: [PaymentsService],
  imports: [UsersModule, PrismaModule],
})
export class PaymentsModule {}
