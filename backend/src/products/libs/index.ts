import type {
  ProductCursorResponse,
  ProductCursorParams,
} from '../interfaces/product.interface.js';

export const getProductsCursorItems = (
  productItems: ProductCursorParams[],
  limit: number,
): ProductCursorResponse => {
  const hasMore = productItems.length === limit + 1;

  return {
    items: productItems
      .map((product) => ({
        ...product,
        id: product.id.toString(),
        price: product.price.toFixed(2),
      }))
      .slice(0, limit),
    hasMore,
    nextCursor: hasMore
      ? {
          afterId: productItems[limit - 1].id.toString(),
          afterPrice: productItems[limit - 1].price.toFixed(2),
        }
      : null,
  };
};
