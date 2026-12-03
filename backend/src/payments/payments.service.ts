import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { ordersStatusesMap } from '../orders/interfaces/orders.interface.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { PaymentProviderOperationType } from './interfaces/payment-provider.interface.js';
import { MockPaymentService } from './mock-payment.service.js';
import { paymentsStatusesMap } from './interfaces/payments.interface.js';
import type { PaymentOrderRow } from './interfaces/payments.interface.js';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly usersService: UsersService,
    private readonly paymentProviderService: MockPaymentService,
    private readonly prisma: PrismaService,
  ) {}

  async createPayment(
    orderId: string,
    operationType: PaymentProviderOperationType,
    idempotencyKey: string,
    sessionToken?: string,
  ) {
    const user = await this.usersService.getCurrentUser(sessionToken);

    const createdPayment = await this.prisma.client.$transaction(async (tx) => {
      const order: PaymentOrderRow[] = await tx.$queryRaw`
                SELECT 
                    total_sum as "totalSum",
                    status
                FROM shop.orders
                WHERE id = ${orderId}
                    AND user_id = ${user.id}
                FOR UPDATE
            `;

      if (order.length === 0) {
        throw new NotFoundException('Заказ не найден');
      }

      const existingPayment = await tx.payment.findUnique({
        where: {
          orderId: BigInt(orderId),
          idempotencyKey,
        },
        select: {
          id: true,
          paymentSum: true,
          paymentProviderId: true,
          orderId: true,
          status: true,
        },
      });

      if (existingPayment) {
        return existingPayment;
      }

      if (order[0].status !== ordersStatusesMap.pending) {
        throw new ConflictException('Заказ нельзя оплатить');
      }

      const paymentProviderMock =
        this.paymentProviderService.createMockPayment(operationType);

      const createdPayment = await tx.payment.create({
        data: {
          paymentSum: order[0].totalSum,
          status: paymentProviderMock.status,
          paymentProviderId: paymentProviderMock.paymentProviderId,
          orderId: BigInt(orderId),
          idempotencyKey,
        },
        select: {
          id: true,
          paymentSum: true,
          paymentProviderId: true,
          orderId: true,
          status: true,
        },
      });

      if (paymentProviderMock.status === paymentsStatusesMap.succeeded) {
        await tx.order.update({
          where: {
            id: BigInt(orderId),
          },
          data: {
            status: 'completed',
          },
        });
      }

      return createdPayment;
    });

    return {
      ...createdPayment,
      id: createdPayment.id.toString(),
      orderId: createdPayment.orderId.toString(),
      paymentSum: createdPayment.paymentSum.toFixed(2),
    };
  }
}
