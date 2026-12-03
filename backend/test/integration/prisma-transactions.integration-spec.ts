import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma/client.js';

describe('Prisma transactions', () => {
  const schema = `test_relations_${randomUUID().replaceAll('-', '')}`;
  const pool = new Pool({
    max: 1,
    options: '-c timezone=UTC',
  });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool, { schema }) });

  beforeAll(async () => {
    await pool.query(`CREATE SCHEMA "${schema}"`);

    await pool.query(`
      CREATE TABLE "${schema}".orders
        (LIKE shop.orders INCLUDING ALL);

      CREATE TABLE "${schema}".order_items
        (LIKE shop.order_items INCLUDING ALL);

      ALTER TABLE "${schema}".order_items
        ADD FOREIGN KEY (order_id)
        REFERENCES "${schema}".orders(id);
    `);
  });

  afterAll(async () => {
    await prisma.$disconnect();

    try {
      await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await pool.end();
    }
  });

  it('successefully create an order with order items', async () => {
    const result = await prisma.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: { totalSum: '250.00', address: 'A', userId: 1n },
      });

      const orderItems = await tx.orderItem.createManyAndReturn({
        data: [
          {
            orderId: createdOrder.id,
            productId: 1n,
            productCount: 1,
            productName: 'A1',
            productCost: '100.00',
          },
          {
            orderId: createdOrder.id,
            productId: 2n,
            productCount: 1,
            productName: 'A2',
            productCost: '150.00',
          },
        ],
        select: {
          orderId: true,
        },
      });

      return orderItems.map((item) => item.orderId);
    });

    expect(result).toEqual([1n, 1n]);
  });

  it('successefully create rollback', async () => {
    let createdOrderId: bigint | null = null;

    const transactionPromise = prisma.$transaction(async (tx) => {
      const createdOrder = await tx.order.create({
        data: { totalSum: '250.00', address: 'A', userId: 1n },
      });

      createdOrderId = createdOrder.id;

      const orderItems = await tx.orderItem.createManyAndReturn({
        data: [
          {
            orderId: createdOrder.id,
            productId: 1n,
            productCount: 1,
            productName: 'A1',
            productCost: '100.00',
          },
          {
            orderId: createdOrder.id,
            productId: 2n,
            productCount: 0,
            productName: 'A2',
            productCost: '150.00',
          },
        ],
        select: {
          orderId: true,
        },
      });

      return orderItems.map((item) => item.orderId);
    });

    await expect(transactionPromise).rejects.toThrow();

    if (createdOrderId === null) {
      throw new Error('Первый шаг транзакции не создал заказ');
    }

    const orderId = await prisma.order.findUnique({
      where: {
        id: createdOrderId,
      },
      select: {
        id: true,
      },
    });

    expect(orderId).toBe(null);
  });
});
