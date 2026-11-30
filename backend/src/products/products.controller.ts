import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PositiveIntPipe } from '../common/pipes/positive-int.pipe.js';
import { PositiveBigintPipe } from '../common/pipes/positive-bigint.pipe.js';
import { AdminGuard } from '../auth/guards/admin.guard.js';
import { ProductsService } from './products.service.js';
import {
  type CreateProductDto,
  createProductSchema,
} from './schemas/create-product.schema.js';
import {
  updateProductSchema,
  type UpdateProductDto,
} from './schemas/update-product.schema.js';
import {
  type GetProductsDto,
  getProductsSchema,
} from './schemas/get-products.schema.js';
import {
  type GetProductsCursorDto,
  getProductsCursorSchema,
} from './schemas/get-products-cursor.schema.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  getProducts(@Query({ schema: getProductsSchema }) query: GetProductsDto) {
    return this.productsService.getProducts(query);
  }

  @Get('cursor')
  getProductsCursor(
    @Query({ schema: getProductsCursorSchema }) query: GetProductsCursorDto,
  ) {
    return this.productsService.getProductsCursor(query);
  }

  @Get(':id')
  getProduct(@Param('id', PositiveBigintPipe) productId: string) {
    return this.productsService.getProduct(productId);
  }

  @UseGuards(AdminGuard)
  @Post()
  createProduct(
    @Body({ schema: createProductSchema }) productDto: CreateProductDto,
  ) {
    return this.productsService.createProduct(productDto);
  }

  @UseGuards(AdminGuard)
  @Patch(':id')
  updateProduct(
    @Param('id', PositiveIntPipe) productId: number,
    @Body({ schema: updateProductSchema }) productDto: UpdateProductDto,
  ) {
    return this.productsService.updateProduct(productId, productDto);
  }
}
