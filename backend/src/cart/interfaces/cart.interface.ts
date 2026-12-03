export interface CartItemsGetResponse {
  productId: string;
  name: string;
  price: string;
  stock: number;
  quantity: number;
  isActive: boolean;
}

export interface CartItemRow {
  productId: bigint;
  quantity: number;
}
