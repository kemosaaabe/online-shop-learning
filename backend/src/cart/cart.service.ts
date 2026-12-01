import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { DatabaseService } from '../database/database.service.js';
import { AddProductDto } from './schemas/add-product.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type CartItemsGetResponse } from './interfaces/cart.interface.js';

@Injectable()
export class CartService {
  constructor(
    private readonly usersService: UsersService,
    private readonly databaseService: DatabaseService,
    private readonly prisma: PrismaService,
  ) {}

  async getCartItems(sessionToken?: string): Promise<CartItemsGetResponse[]> {
    const user = await this.usersService.getCurrentUser(sessionToken);

    const cartItems = await this.prisma.client.cartItem.findMany({
      where: {
        cartId: BigInt(user.id),
      },
      select: {
        productsCount: true,
        product: {
          select: {
            id: true,
            name: true,
            price: true,
            stock: true,
            isActive: true,
          },
        },
      },
    });

    return cartItems.map((item) => ({
      productId: item.product.id.toString(),
      name: item.product.name,
      price: item.product.price.toFixed(2),
      stock: item.product.stock,
      isActive: item.product.isActive,
      quantity: item.productsCount,
    }));
  }

  async addProductToCart(
    productId: number,
    addProductDto: AddProductDto,
    sessionToken?: string,
  ) {
    const user = await this.usersService.getCurrentUser(sessionToken);

    const { rows: currentProduct } = await this.databaseService.makeQuery<{
      stock: number;
    }>(
      `
        SELECT stock
        FROM shop.products
        WHERE id = $1
          AND is_active = TRUE
    `,
      [productId],
    );

    if (currentProduct.length === 0) {
      throw new NotFoundException('Товар не найден');
    }

    const { rows: cartItems } = await this.databaseService.makeQuery(
      `
        INSERT INTO shop.cart_items AS item (cart_id, product_id, products_count)
        SELECT $1::bigint, $2::bigint, $3::integer
        WHERE $3::integer <= $4::integer
        ON CONFLICT (cart_id, product_id) DO UPDATE
        SET products_count = item.products_count + EXCLUDED.products_count
        WHERE EXCLUDED.products_count <= $4::integer - item.products_count
        RETURNING product_id as "productId", products_count as quantity
    `,
      [user.id, productId, addProductDto.quantity, currentProduct[0].stock],
    );

    if (cartItems.length === 0) {
      throw new ConflictException('Недостаточно товара на складе');
    }

    return cartItems[0];
  }

  async updateProductItems(
    productId: number,
    updateProductDto: AddProductDto,
    sessionToken?: string,
  ) {
    const user = await this.usersService.getCurrentUser(sessionToken);

    const { rows: currentProduct } = await this.databaseService.makeQuery<{
      stock: number;
    }>(
      `
        SELECT p.stock
        FROM shop.products as p
        JOIN shop.cart_items as ci
          ON ci.product_id = p.id
        WHERE ci.cart_id = $1
          AND ci.product_id = $2
          AND is_active = TRUE
    `,
      [user.id, productId],
    );

    if (currentProduct.length === 0) {
      throw new NotFoundException('Товар не найден');
    }

    const { rows: cartItems } = await this.databaseService.makeQuery(
      `
        UPDATE shop.cart_items
        SET products_count = $3
        WHERE cart_id = $1
          AND product_id = $2
          AND $3::integer <= $4::integer
        RETURNING product_id as "productId", products_count as quantity
    `,
      [user.id, productId, updateProductDto.quantity, currentProduct[0].stock],
    );

    if (cartItems.length === 0) {
      throw new ConflictException('Недостаточно товара на складе');
    }

    return cartItems[0];
  }

  async deleteProductItems(productId: number, sessionToken?: string) {
    const user = await this.usersService.getCurrentUser(sessionToken);

    const { rows: removedItems } = await this.databaseService.makeQuery(
      `
        DELETE FROM shop.cart_items
        WHERE cart_id = $1
          AND product_id = $2
    `,
      [user.id, productId],
    );

    return removedItems[0];
  }
}
