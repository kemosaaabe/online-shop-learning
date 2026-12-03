import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service.js';
import { AddProductDto } from './schemas/add-product.schema.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CartItemRow,
  CartItemsGetResponse,
} from './interfaces/cart.interface.js';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';

@Injectable()
export class CartService {
  constructor(
    private readonly usersService: UsersService,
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

    const currentProduct = await this.prisma.client.product.findUnique({
      where: {
        isActive: true,
        id: BigInt(productId),
      },
    });

    if (!currentProduct) {
      throw new NotFoundException('Товар не найден');
    }

    const cartItems: CartItemRow[] = await this.prisma.client.$queryRaw`
        INSERT INTO shop.cart_items AS item (cart_id, product_id, products_count)
        SELECT ${user.id}::bigint, ${productId}::bigint, ${addProductDto.quantity}::integer
        WHERE ${addProductDto.quantity}::integer <= ${currentProduct.stock}::integer
        ON CONFLICT (cart_id, product_id) DO UPDATE
        SET products_count = item.products_count + EXCLUDED.products_count
        WHERE EXCLUDED.products_count <= ${currentProduct.stock}::integer - item.products_count
        RETURNING product_id as "productId", products_count::integer as quantity
    `;

    if (cartItems.length === 0) {
      throw new ConflictException('Недостаточно товара на складе');
    }

    return {
      productId: cartItems[0].productId.toString(),
      quantity: cartItems[0].quantity,
    };
  }

  async updateProductItems(
    productId: number,
    updateProductDto: AddProductDto,
    sessionToken?: string,
  ) {
    const user = await this.usersService.getCurrentUser(sessionToken);

    try {
      const currentProduct = await this.prisma.client.cartItem.findUnique({
        where: {
          cartId_productId: {
            cartId: BigInt(user.id),
            productId: BigInt(productId),
          },
          product: {
            isActive: true,
          },
        },
        select: {
          product: {
            select: {
              stock: true,
            },
          },
        },
      });

      if (!currentProduct) {
        throw new NotFoundException('Товар не найден');
      }

      if (updateProductDto.quantity > currentProduct.product.stock) {
        throw new ConflictException('Недостаточно товара на складе');
      }

      const cartItems = await this.prisma.client.cartItem.update({
        where: {
          cartId_productId: {
            cartId: BigInt(user.id),
            productId: BigInt(productId),
          },
        },
        data: {
          productsCount: updateProductDto.quantity,
        },
        select: {
          productId: true,
          productsCount: true,
        },
      });

      return {
        productId: cartItems.productId.toString(),
        quantity: cartItems.productsCount,
      };
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new ConflictException('Недостаточно товара на складе');
      }

      throw error;
    }
  }

  async deleteProductItems(productId: number, sessionToken?: string) {
    const user = await this.usersService.getCurrentUser(sessionToken);

    try {
      const removedItems = await this.prisma.client.cartItem.delete({
        where: {
          cartId_productId: {
            cartId: BigInt(user.id),
            productId: BigInt(productId),
          },
        },
      });

      return {
        cartId: removedItems.cartId.toString(),
        productId: removedItems.productId.toString(),
        productsCount: removedItems.productsCount,
      };
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        return;
      }

      throw error;
    }
  }
}
