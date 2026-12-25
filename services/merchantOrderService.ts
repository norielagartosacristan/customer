import { apiRequest } from "./api";
import type { MerchantMode } from "./merchantProductService";

export type OrderAmount = number | string;

export interface MerchantOrderItem {
  id: string;
  productName: string;
  quantity: number;
  unitPrice: OrderAmount;
  lineTotal: OrderAmount;
  platformMarkupAmount: OrderAmount;
  customerLineTotal: OrderAmount;
  product?: {
    id: string;
    name: string;
    image: string | null;
  } | null;
}

export interface MerchantOrder {
  id: string;
  status: string;
  subtotal: OrderAmount;
  platformMarkupAmount: OrderAmount;
  deliveryFee: OrderAmount;
  total: OrderAmount;
  createdAt: string;
  store: {
    id: string;
    name: string;
    logo: string | null;
  };
  order: {
    id: string;
    orderNumber: string;
    createdAt: string;
    platformMarkupRate: OrderAmount;
    customer: {
      firstName: string;
      lastName: string;
      phone: string;
    };
    address?: {
      recipientName: string;
      recipientPhone: string;
      streetAddress: string;
      landmark: string | null;
      barangay?: {
        name: string;
        municipality?: {
          name: string;
        } | null;
      } | null;
    } | null;
  };
  items: MerchantOrderItem[];
  delivery?: {
    id: string;
    status: string;
  } | null;
  codPayment?: {
    status: string;
    amount: OrderAmount;
    collectedAt: string | null;
  } | null;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

function assertSuccess<T>(response: ApiResponse<T>): T {
  if (!response.success) {
    throw new Error(response.message || "Unable to complete order request.");
  }

  return response.data;
}

/**
 * Owner endpoint returns all orders belonging to the merchant.
 * Staff endpoint returns orders for the selected store only.
 */
export async function getMerchantOrders(
  mode: MerchantMode,
  storeId: string,
): Promise<MerchantOrder[]> {
  const endpoint =
    mode === "OWNER"
      ? "/merchant/orders"
      : `/staff/stores/${encode(storeId)}/orders`;

  const response = await apiRequest<ApiResponse<MerchantOrder[]>>(endpoint);
  const orders = assertSuccess(response) ?? [];

  return orders.filter((order) => order.store?.id === storeId);
}

export async function getMerchantDashboardOrders(
  mode: MerchantMode,
  storeIds: string[],
): Promise<MerchantOrder[]> {
  if (storeIds.length === 0) {
    return [];
  }

  if (mode === "OWNER") {
    const response =
      await apiRequest<ApiResponse<MerchantOrder[]>>("/merchant/orders");

    const orders = assertSuccess(response) ?? [];
    const allowedStoreIds = new Set(storeIds);

    return orders.filter((order) => allowedStoreIds.has(order.store?.id));
  }

  const results = await Promise.all(
    storeIds.map((storeId) => getMerchantOrders("STAFF", storeId)),
  );

  return results.flat();
}

/**
 * Accept a PENDING order.
 */
export async function acceptMerchantOrder(
  mode: MerchantMode,
  storeId: string,
  storeOrderId: string,
): Promise<unknown> {
  const endpoint =
    mode === "OWNER"
      ? `/merchant/orders/${encode(storeOrderId)}/status`
      : `/staff/stores/${encode(storeId)}/orders/${encode(storeOrderId)}/accept`;

  const response =
    mode === "OWNER"
      ? await apiRequest<ApiResponse<unknown>>(endpoint, {
          method: "PATCH",
          body: JSON.stringify({ status: "CONFIRMED" }),
        })
      : await apiRequest<ApiResponse<unknown>>(endpoint, {
          method: "POST",
        });

  return assertSuccess(response);
}

/**
 * Mark a CONFIRMED order as PROCESSING.
 */
export async function markMerchantOrderProcessing(
  mode: MerchantMode,
  storeId: string,
  storeOrderId: string,
): Promise<unknown> {
  const endpoint =
    mode === "OWNER"
      ? `/merchant/orders/${encode(storeOrderId)}/status`
      : `/staff/stores/${encode(storeId)}/orders/${encode(storeOrderId)}/processing`;

  const response =
    mode === "OWNER"
      ? await apiRequest<ApiResponse<unknown>>(endpoint, {
          method: "PATCH",
          body: JSON.stringify({ status: "PROCESSING" }),
        })
      : await apiRequest<ApiResponse<unknown>>(endpoint, {
          method: "POST",
        });

  return assertSuccess(response);
}

/**
 * Mark a PROCESSING order as READY_FOR_PICKUP.
 */
export async function markMerchantOrderReadyForPickup(
  mode: MerchantMode,
  storeId: string,
  storeOrderId: string,
): Promise<unknown> {
  const endpoint =
    mode === "OWNER"
      ? `/merchant/orders/${encode(storeOrderId)}/ready-for-pickup`
      : `/staff/stores/${encode(storeId)}/orders/${encode(storeOrderId)}/ready-for-pickup`;

  const response = await apiRequest<ApiResponse<unknown>>(endpoint, {
    method: mode === "OWNER" ? "PATCH" : "POST",
  });

  return assertSuccess(response);
}

/**
 * Reject is currently available through the Staff API only.
 * A reason is mandatory.
 */
export async function rejectMerchantOrder(
  mode: MerchantMode,
  storeId: string,
  storeOrderId: string,
  reason: string,
): Promise<unknown> {
  if (mode !== "STAFF") {
    throw new Error("Order rejection is not available through the owner API.");
  }

  const response = await apiRequest<ApiResponse<unknown>>(
    `/staff/stores/${encode(storeId)}/orders/${encode(storeOrderId)}/reject`,
    {
      method: "POST",
      body: JSON.stringify({ reason: reason.trim() }),
    },
  );

  return assertSuccess(response);
}

/**
 * Cancellation is currently available through the Staff API only.
 * A reason is mandatory.
 */
export async function cancelMerchantOrder(
  mode: MerchantMode,
  storeId: string,
  storeOrderId: string,
  reason: string,
): Promise<unknown> {
  if (mode !== "STAFF") {
    throw new Error(
      "Order cancellation is not available through the owner API.",
    );
  }

  const response = await apiRequest<ApiResponse<unknown>>(
    `/staff/stores/${encode(storeId)}/orders/${encode(storeOrderId)}/cancel`,
    {
      method: "POST",
      body: JSON.stringify({ reason: reason.trim() }),
    },
  );

  return assertSuccess(response);
}
