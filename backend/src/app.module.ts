import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ProductsModule } from './products/products.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CartModule } from './cart/cart.module.js';
import { OrdersModule } from './orders/orders.module.js';
import { AllExceptionFilter } from './common/filters/all-exceptions.filter.js';

@Module({
  providers: [{ provide: APP_FILTER, useClass: AllExceptionFilter }],
  imports: [ProductsModule, AuthModule, CartModule, OrdersModule],
})
export class AppModule {}
