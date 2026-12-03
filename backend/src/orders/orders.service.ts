import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { Prisma } from '../generated/prisma/client.js';
import { UsersService } from '../users/users.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  GetUserOrdersResponse,
  UserOrder,
  UserCartItems,
  UserCartProductItem,
} from './interfaces/orders.interface.js';
import { type CreateOrderDto } from './schemas/create-order.schema.js';

@Injectable()
export class OrdersService {
  constructor(
    public readonly usersService: UsersService,
    private readonly prisma: PrismaService,
  ) {}

  async getUserOrders(sessionToken?: string): Promise<GetUserOrdersResponse[]> {
    const user = await this.usersService.getCurrentUser(sessionToken);

    const userOrders = await this.prisma.client.order.findMany({
      where: {
        userId: BigInt(user.id),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        status: true,
        totalSum: true,
        createdAt: true,
      },
    });

    return userOrders.map((order) => ({
      ...order,
      id: order.id.toString(),
      totalSum: order.totalSum.toFixed(2),
    }));
  }

  async getUserOrder(
    orderId: string,
    sessionToken?: string,
  ): Promise<UserOrder> {
    const user = await this.usersService.getCurrentUser(sessionToken);

    const userOrder = await this.prisma.client.order.findUnique({
      where: {
        id: BigInt(orderId),
        userId: BigInt(user.id),
      },
      select: {
        id: true,
        status: true,
        totalSum: true,
        createdAt: true,
        address: true,
        orderItems: {
          select: {
            productId: true,
            productName: true,
            productCost: true,
            productCount: true,
          },
          orderBy: [{ id: 'asc' }],
        },
      },
    });

    if (!userOrder) {
      throw new NotFoundException('Заказ не найден');
    }

    return {
      id: userOrder.id.toString(),
      status: userOrder.status,
      createdAt: userOrder.createdAt,
      totalSum: userOrder.totalSum.toFixed(2),
      address: userOrder.address,
      items: userOrder.orderItems.map((item) => ({
        productId: item.productId.toString(),
        name: item.productName,
        unitPrice: item.productCost.toFixed(2),
        quantity: item.productCount,
      })),
    };
  }

  async createUserOrder(
    createOrderDto: CreateOrderDto,
    sessionToken?: string,
  ): Promise<UserOrder> {
    // todo: reuse sessionToken (decorator or something else)
    const user = await this.usersService.getCurrentUser(sessionToken);

    const createdUserOrder = await this.prisma.client.$transaction(
      async (tx) => {
        await tx.$queryRaw`
            SELECT user_id
            FROM shop.users_carts
            WHERE user_id = ${user.id}
            FOR UPDATE
          `;

        const cartItems: UserCartItems[] = await tx.$queryRaw`
            SELECT
              product_id as "productId",
              products_count as quantity
            FROM shop.cart_items
            WHERE cart_id = ${user.id}
            ORDER BY product_id
            FOR UPDATE
          `;

        if (cartItems.length === 0) {
          throw new ConflictException('Корзина пуста');
        }

        const productItems: UserCartProductItem[] = [];

        for (const cartItem of cartItems) {
          try {
            const productItem = await tx.product.update({
              where: {
                id: cartItem.productId,
                stock: {
                  gte: cartItem.quantity,
                },
                isActive: true,
              },
              data: {
                stock: {
                  decrement: cartItem.quantity,
                },
              },
              select: {
                id: true,
                name: true,
                price: true,
              },
            });

            productItems.push({ ...productItem, quantity: cartItem.quantity });
          } catch (error) {
            if (
              error instanceof PrismaClientKnownRequestError &&
              error.code === 'P2025'
            ) {
              throw new ConflictException('Товар не найден');
            }

            throw error;
          }
        }

        const totalSum = productItems.reduce(
          (acc, productItem) =>
            acc.plus(productItem.price.mul(productItem.quantity)),
          Prisma.Decimal(0),
        );

        const createdOrder = await tx.order.create({
          data: {
            address: createOrderDto.address,
            userId: BigInt(user.id),
            totalSum,
          },
        });

        await tx.orderItem.createMany({
          data: productItems.map((product) => ({
            productId: BigInt(product.id),
            orderId: createdOrder.id,
            productCount: product.quantity,
            productName: product.name,
            productCost: product.price,
          })),
        });

        await tx.cartItem.deleteMany({
          where: {
            cartId: BigInt(user.id),
          },
        });

        // todo: reuse it
        const userCreatedOrder = await tx.order.findUniqueOrThrow({
          where: {
            id: createdOrder.id,
            userId: BigInt(user.id),
          },
          select: {
            id: true,
            status: true,
            totalSum: true,
            createdAt: true,
            address: true,
            orderItems: {
              select: {
                productId: true,
                productName: true,
                productCost: true,
                productCount: true,
              },
              orderBy: [{ id: 'asc' }],
            },
          },
        });

        const order: UserOrder = {
          id: userCreatedOrder.id.toString(),
          status: userCreatedOrder.status,
          createdAt: userCreatedOrder.createdAt,
          address: userCreatedOrder.address,
          totalSum: userCreatedOrder.totalSum.toFixed(2),
          items: userCreatedOrder.orderItems.map((orderItem) => ({
            productId: orderItem.productId.toString(),
            name: orderItem.productName,
            unitPrice: orderItem.productCost.toFixed(2),
            quantity: orderItem.productCount,
          })),
        };

        return order;
      },
    );

    return createdUserOrder;
  }
}
