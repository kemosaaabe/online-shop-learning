-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "shop";

-- CreateTable
CREATE TABLE "shop"."cart_items" (
    "cart_id" BIGINT NOT NULL,
    "product_id" BIGINT NOT NULL,
    "products_count" INTEGER NOT NULL,

    CONSTRAINT "cart_items_pkey" PRIMARY KEY ("cart_id","product_id"),
    CONSTRAINT "cart_items_products_count_check" CHECK ("products_count" > 0)
);

-- CreateTable
CREATE TABLE "shop"."categories" (
    "id" INTEGER GENERATED ALWAYS AS IDENTITY,
    "name" VARCHAR(255) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop"."order_items" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY,
    "product_id" BIGINT NOT NULL,
    "order_id" BIGINT NOT NULL,
    "product_count" INTEGER NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "product_cost" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "order_items_product_count_check" CHECK ("product_count" > 0),
    CONSTRAINT "order_items_product_cost_check" CHECK ("product_cost" > 0)
);

-- CreateTable
CREATE TABLE "shop"."orders" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY,
    "status" VARCHAR(50) NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
    "total_sum" DECIMAL(12,2) NOT NULL,
    "address" TEXT NOT NULL,
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "orders_status_check" CHECK ("status" IN ('pending', 'completed', 'failed', 'cancelled', 'returned')),
    CONSTRAINT "orders_total_sum_check" CHECK ("total_sum" > 0)
);

-- CreateTable
CREATE TABLE "shop"."payments" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY,
    "payment_sum" DECIMAL(12,2) NOT NULL,
    "status" VARCHAR(50) NOT NULL DEFAULT 'waiting',
    "payment_provider_id" TEXT NOT NULL,
    "order_id" BIGINT NOT NULL,
    "idempotency_key" UUID NOT NULL,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payments_payment_sum_check" CHECK ("payment_sum" > 0),
    CONSTRAINT "payments_status_check" CHECK ("status" IN ('waiting', 'succeeded', 'failed', 'cancelled')),
    CONSTRAINT "payments_payment_provider_id_key" UNIQUE ("payment_provider_id"),
    CONSTRAINT "payments_order_id_idempotency_key_key" UNIQUE ("order_id", "idempotency_key")
);

-- CreateTable
CREATE TABLE "shop"."products" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "stock" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "category_id" INTEGER NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "products_price_check" CHECK ("price" > 0),
    CONSTRAINT "products_stock_check" CHECK ("stock" >= 0)
);

-- CreateTable
CREATE TABLE "shop"."sessions" (
    "token_hash" TEXT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("token_hash")
);

-- CreateTable
CREATE TABLE "shop"."users" (
    "id" BIGINT GENERATED ALWAYS AS IDENTITY,
    "name" VARCHAR(100),
    "email" VARCHAR(100) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "password_hash" TEXT NOT NULL,
    "delivery_address" TEXT,
    "role" TEXT NOT NULL DEFAULT 'customer',

    CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "users_role_check" CHECK ("role" IN ('customer', 'admin'))
);

-- CreateTable
CREATE TABLE "shop"."users_carts" (
    "user_id" BIGINT NOT NULL,

    CONSTRAINT "users_carts_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payments_status_succeeded_idx" ON "shop"."payments"("order_id") WHERE ((status)::text = 'succeeded'::text);

-- CreateIndex
CREATE INDEX "products_active_price_id_idx" ON "shop"."products"("price", "id") WHERE (is_active = true);

-- CreateIndex
CREATE UNIQUE INDEX "user_active_email_idx" ON "shop"."users"("email") WHERE (is_active = true);

-- AddForeignKey
ALTER TABLE "shop"."cart_items" ADD CONSTRAINT "cart_items_cart_id_fkey" FOREIGN KEY ("cart_id") REFERENCES "shop"."users_carts"("user_id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "shop"."cart_items" ADD CONSTRAINT "cart_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "shop"."products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "shop"."order_items" ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "shop"."orders"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "shop"."order_items" ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "shop"."products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "shop"."orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "shop"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "shop"."payments" ADD CONSTRAINT "payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "shop"."orders"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "shop"."products" ADD CONSTRAINT "products_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "shop"."categories"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "shop"."sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "shop"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "shop"."users_carts" ADD CONSTRAINT "users_carts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "shop"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

