import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma/client.js';

describe('Order relation filters', () => {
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

    await pool.query(`
      INSERT INTO "${schema}".orders
        (id, status, total_sum, address, user_id)
      OVERRIDING SYSTEM VALUE
      VALUES
        (1, 'pending', 250.00, 'A', 1),
        (2, 'pending', 200.00, 'B', 1),
        (3, 'pending', 70.00, 'C', 1),
        (4, 'pending', 1.00, 'D', 1),
        (5, 'pending', 200.00, 'E', 2);

      INSERT INTO "${schema}".order_items
        (order_id, product_id, product_count, product_name, product_cost)
      VALUES
        (1, 1, 1, 'A1', 100.00),
        (1, 2, 1, 'A2', 150.00),
        (2, 1, 1, 'B1', 50.00),
        (2, 2, 1, 'B2', 150.00),
        (3, 1, 1, 'C1', 20.00),
        (3, 2, 1, 'C2', 50.00),
        (5, 1, 1, 'E1', 200.00);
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

  it('creates five isolated orders', async () => {
    const orders = await prisma.order.findMany({
      select: {
        id: true,
      },
      orderBy: {
        id: 'asc',
      },
    });

    expect(orders.map((order) => order.id)).toEqual([1n, 2n, 3n, 4n, 5n]);
  });

  it('select some orders with expensive positions', async () => {
    const orders = await prisma.order.findMany({
      where: {
        userId: 1n,
        orderItems: {
          some: {
            productCost: {
              gte: '100',
            },
          },
        },
      },
      select: {
        id: true,
        orderItems: {
          select: {
            productCost: true,
          },
          orderBy: [{ productCost: 'asc' }],
        },
      },
      orderBy: [{ id: 'asc' }],
    });

    expect(
      orders.map((order) => ({
        id: order.id,
        orderItems: order.orderItems.map(({ productCost }) =>
          productCost.toFixed(2),
        ),
      })),
    ).toEqual([
      { id: 1n, orderItems: ['100.00', '150.00'] },
      { id: 2n, orderItems: ['50.00', '150.00'] },
    ]);
  });

  it('select every order with expensive positions', async () => {
    const orders = await prisma.order.findMany({
      where: {
        userId: 1n,
        orderItems: {
          every: {
            productCost: {
              gte: '100',
            },
          },
        },
      },
      select: { id: true },
      orderBy: [{ id: 'asc' }],
    });

    expect(orders.map(({ id }) => id)).toEqual([1n, 4n]);
  });

  it('select every order with expensive positions and some position', async () => {
    const orders = await prisma.order.findMany({
      where: {
        userId: 1n,
        orderItems: {
          some: {},
          every: {
            productCost: {
              gte: '100',
            },
          },
        },
      },
      select: { id: true },
      orderBy: [{ id: 'asc' }],
    });

    expect(orders.map(({ id }) => id)).toEqual([1n]);
  });

  it('select orders without expensive positions', async () => {
    const orders = await prisma.order.findMany({
      where: {
        userId: 1n,
        orderItems: {
          none: {
            productCost: {
              gte: '100',
            },
          },
        },
      },
      select: { id: true },
      orderBy: [{ id: 'asc' }],
    });

    expect(orders.map(({ id }) => id)).toEqual([3n, 4n]);
  });
});
