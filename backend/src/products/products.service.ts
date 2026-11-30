import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { DatabaseService } from '../database/database.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  ProductCursorResponse,
  ProductResponse,
} from './interfaces/product.interface.js';
import type { CreateProductDto } from './schemas/create-product.schema.js';
import type { UpdateProductDto } from './schemas/update-product.schema.js';
import type { GetProductsDto } from './schemas/get-products.schema.js';
import {
  productSortColumns,
  productSortDirections,
} from './constants/index.js';
import type { GetProductsCursorDto } from './schemas/get-products-cursor.schema.js';
import { getProductsCursorItems } from './libs/index.js';

@Injectable()
export class ProductsService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly prisma: PrismaService,
  ) {}

  async getProducts(query: GetProductsDto) {
    const offset = (query.page - 1) * query.limit;

    const sortCol = productSortColumns[query.sortBy];
    const sortDirection = productSortDirections[query.sortOrder];

    const sortQuery =
      sortCol === productSortColumns.id
        ? `${sortCol} ${sortDirection}`
        : `${sortCol} ${sortDirection}, id ASC`;

    const { rows: productsList } =
      await this.databaseService.makeQuery<ProductResponse>(
        `SELECT
          id,
          name,
          price,
          stock
        FROM shop.products
        WHERE is_active = TRUE
        ORDER BY ${sortQuery}
        LIMIT $1
        OFFSET $2
        `,
        [query.limit, offset],
      );

    return productsList;
  }

  async getProductsCursor(
    query: GetProductsCursorDto,
  ): Promise<ProductCursorResponse> {
    const conditions = ['is_active = TRUE'];
    const params = [String(query.limit + 1)];

    if (query.afterPrice && query.afterId) {
      const afterPriceIdx = params.push(query.afterPrice);
      const afterIdIdx = params.push(query.afterId);

      conditions.push(`(price, id) > ($${afterPriceIdx}, $${afterIdIdx})`);
    }

    if (query.categoryId) {
      const categoryIdx = params.push(String(query.categoryId));

      conditions.push(`category_id = $${categoryIdx}`);
    }

    const { rows: productsList } =
      await this.databaseService.makeQuery<ProductResponse>(
        `SELECT
            id,
            name,
            price,
            stock
            FROM shop.products
          WHERE ${conditions.join(' AND ')}
          ORDER BY price, id
          LIMIT $1
        `,
        params,
      );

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
          description: productDto.description,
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
          name: productDto.name,
          description: productDto.description,
          price: productDto.price,
          stock: productDto.stock,
          categoryId: productDto.categoryId,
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
