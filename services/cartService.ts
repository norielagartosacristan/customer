import { apiRequest } from "./api";

export interface CartStore {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  status: string;
}

export interface CartProduct {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description: string | null;
  price: number | string;
  stock: number;
  image: string | null;
  status: string;
  store: CartStore;
}

export interface CartItem {
  id: string;
  cartId: string;
  productId: string;
  quantity: number;
  createdAt: string;
  updatedAt: string;
  product: CartProduct;
}

export interface CustomerCart {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  items: CartItem[];
}

interface CartResponse {
  success: boolean;
  message?: string;
  data: CustomerCart;
}

export interface CheckoutInput {
  addressId: string;
  notes?: string;
}

export interface CheckoutOrder {
  id: string;
  orderNumber: string;
  subtotal: number | string;
  platformMarkupRate: number | string;
  platformMarkupAmount: number | string;
  deliveryFee: number | string;
  grandTotal: number | string;
  paymentMethod: string;
  status: string;
  createdAt: string;
  storeOrders: Array<{
    id: string;
    storeId: string;
    subtotal: number | string;
    platformMarkupAmount: number | string;
    deliveryFee: number | string;
    total: number | string;
    store: CartStore;
  }>;
}

interface CheckoutResponse {
  success: boolean;
  message: string;
  data: CheckoutOrder;
}

export async function getCart(): Promise<CustomerCart> {
  const response = await apiRequest<CartResponse>("/cart");

  if (!response.success) {
    throw new Error("Unable to load your cart.");
  }

  return response.data;
}

export async function addCartItem(
  productId: string,
  quantity: number = 1,
): Promise<CustomerCart> {
  const response = await apiRequest<CartResponse>("/cart/items", {
    method: "POST",
    body: JSON.stringify({ productId, quantity }),
  });

  if (!response.success) {
    throw new Error("Unable to add product to cart.");
  }

  return response.data;
}

export async function updateCartItem(
  itemId: string,
  quantity: number,
): Promise<CustomerCart> {
  const response = await apiRequest<CartResponse>(`/cart/items/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify({ quantity }),
  });

  if (!response.success) {
    throw new Error("Unable to update cart item.");
  }

  return response.data;
}

export async function removeCartItem(itemId: string): Promise<CustomerCart> {
  const response = await apiRequest<CartResponse>(`/cart/items/${itemId}`, {
    method: "DELETE",
  });

  if (!response.success) {
    throw new Error("Unable to remove cart item.");
  }

  return response.data;
}

export async function clearCart(): Promise<void> {
  await apiRequest("/cart", {
    method: "DELETE",
  });
}

export async function checkoutCart(
  input: CheckoutInput,
): Promise<CheckoutOrder> {
  const response = await apiRequest<CheckoutResponse>("/cart/checkout", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!response.success) {
    throw new Error(response.message || "Unable to place your order.");
  }

  return response.data;
}
