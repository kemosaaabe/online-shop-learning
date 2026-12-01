import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ProductCursorResponse } from './interfaces/product.interface.js';
import type { CreateProductDto } from './schemas/create-product.schema.js';
import type { UpdateProductDto } from './schemas/update-product.schema.js';
import type { GetProductsDto } from './schemas/get-products.schema.js';
import {
  productSortColumns,
  productSortDirections,
} from './constants/index.js';
import type { GetProductsCursorDto } from './schemas/get-products-cursor.schema.js';
import { getProductsCursorItems } from './libs/index.js';
import { Prisma } from '../generated/prisma/client.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async getProducts(query: GetProductsDto) {
    const offset = (query.page - 1) * query.limit;

    const sortCol = productSortColumns[query.sortBy];
    const sortDirection = productSortDirections[query.sortOrder];

    const productsList = await this.prisma.client.product.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        price: true,
        stock: true,
      },
      orderBy: [{ [sortCol]: sortDirection }, { id: 'asc' }],
      take: query.limit,
      skip: offset,
    });

    return productsList.map((product) => ({
      ...product,
      id: product.id.toString(),
      price: product.price.toFixed(2),
    }));
  }

  async getProductsCursor(
    query: GetProductsCursorDto,
  ): Promise<ProductCursorResponse> {
    const where: Prisma.ProductWhereInput = {
      isActive: true,
      categoryId: query.categoryId ?? Prisma.skip,
    };

    if (query.afterId && query.afterPrice) {
      where.OR = [
        {
          price: {
            gt: query.afterPrice,
          },
        },
        {
          price: query.afterPrice,
          id: {
            gt: BigInt(query.afterId),
          },
        },
      ];
    }

    const productsList = await this.prisma.client.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        price: true,
        stock: true,
      },
      orderBy: [{ price: 'asc' }, { id: 'asc' }],
      take: query.limit + 1,
    });

    return getProductsCursorItems(productsList, query.limit);
  }

  async getProduct(productId: string) {
    const product = await this.prisma.client.product.findUnique({
      where: {
        id: BigInt(productId),
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        price: true,
        stock: true,
      },
    });

    if (!product) {
      throw new NotFoundException();
    }

    return {
      ...product,
      id: product.id.toString(),
      price: product.price.toFixed(2),
    };
  }

  async createProduct(productDto: CreateProductDto) {
    try {
      const createdProduct = await this.prisma.client.product.create({
        data: {
          name: productDto.name,
          description: productDto.description ?? Prisma.skip,
          price: productDto.price,
          stock: productDto.stock,
          categoryId: productDto.categoryId,
        },
        select: {
          id: true,
          name: true,
          price: true,
          stock: true,
        },
      });

      return {
        ...createdProduct,
        id: createdProduct.id.toString(),
        price: createdProduct.price.toFixed(2),
      };
    } catch (error: unknown) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new BadRequestException('Указанная категория не существует');
      }

      throw error;
    }
  }

  async updateProduct(productId: string, productDto: UpdateProductDto) {
    try {
      const updatedProduct = await this.prisma.client.product.update({
        data: {
          name: productDto.name ?? Prisma.skip,
          description:
            productDto.description === null
              ? null
              : (productDto.description ?? Prisma.skip),
          price: productDto.price ?? Prisma.skip,
          stock: productDto.stock ?? Prisma.skip,
          categoryId: productDto.categoryId ?? Prisma.skip,
        },
        where: {
          id: BigInt(productId),
          isActive: true,
        },
        select: {
          id: true,
          name: true,
          price: true,
          stock: true,
        },
      });

      return {
        ...updatedProduct,
        id: updatedProduct.id.toString(),
        price: updatedProduct.price.toFixed(2),
      };
    } catch (error: unknown) {
      if (error instanceof PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException();
        }

        if (error.code === 'P2003') {
          throw new BadRequestException('Указанная категория не существует');
        }
      }

      throw error;
    }
  }
}
