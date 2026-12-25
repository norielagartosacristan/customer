import { apiRequest } from "./api";

export interface OrderAddress {
  id: string;
  addressLine: string;
  barangay?: {
    name: string;
    municipality?: {
      name: string;
      province?: string;
    } | null;
  } | null;
}

export interface OrderProduct {
  id: string;
  name: string;
  image: string | null;
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number | string;
  lineTotal: number | string;
  customerLineTotal: number | string;
  product: OrderProduct | null;
}

export interface OrderStore {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
}

export interface OrderRider {
  id: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string | null;
  };
}

export interface OrderDelivery {
  id: string;
  status: string;
  pickupTime: string | null;
  deliveredAt: string | null;
  deliveryNotes: string | null;
  rider: OrderRider | null;
}

export interface OrderCodPayment {
  storeOrderId: string;
  amount: number | string;
  status: string;
  collectedAt: string | null;
  remittedAt: string | null;
  reference: string | null;
}

export interface OrderStoreOrder {
  id: string;
  storeId: string;
  subtotal: number | string;
  deliveryFee: number | string;
  total: number | string;
  status: string;
  store: OrderStore;
  items: OrderItem[];
  delivery: OrderDelivery | null;
  codPayment: OrderCodPayment | null;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  subtotal: number | string;
  deliveryFee: number | string;
  grandTotal: number | string;
  paymentMethod: string;
  status: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  address: OrderAddress | null;
  storeOrders: OrderStoreOrder[];
}

interface OrdersResponse {
  success: boolean;
  message?: string;
  data: CustomerOrder[];
}

interface OrderResponse {
  success: boolean;
  message?: string;
  data: CustomerOrder;
}

export async function getOrders(): Promise<CustomerOrder[]> {
  const response = await apiRequest<OrdersResponse>("/orders");

  if (!response.success) {
    throw new Error(response.message || "Unable to load your orders.");
  }

  return response.data;
}

export async function getOrderById(orderId: string): Promise<CustomerOrder> {
  const response = await apiRequest<OrderResponse>(
    `/orders/${encodeURIComponent(orderId)}`,
  );

  if (!response.success) {
    throw new Error(response.message || "Unable to load order details.");
  }

  return response.data;
}
