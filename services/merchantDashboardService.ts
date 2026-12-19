import type { MerchantOrder } from "./merchantOrderService";

export type DashboardPeriod = "TODAY" | "THIS_WEEK" | "THIS_MONTH" | "ALL_TIME";

export interface MerchantDashboardStats {
  totalOrders: number;
  pending: number;
  confirmed: number;
  processing: number;
  readyForPickup: number;
  completed: number;
  cancelled: number;
  codCollected: number;
}

function getPeriodStart(period: DashboardPeriod, now: Date): Date | null {
  const start = new Date(now);

  switch (period) {
    case "TODAY":
      start.setHours(0, 0, 0, 0);
      return start;

    case "THIS_WEEK": {
      start.setHours(0, 0, 0, 0);
      const day = start.getDay();
      const daysSinceMonday = (day + 6) % 7;
      start.setDate(start.getDate() - daysSinceMonday);
      return start;
    }

    case "THIS_MONTH":
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      return start;

    case "ALL_TIME":
      return null;
  }
}

export function calculateMerchantDashboardStats(
  orders: MerchantOrder[],
  period: DashboardPeriod,
  now = new Date(),
): MerchantDashboardStats {
  const periodStart = getPeriodStart(period, now);

  const filteredOrders = orders.filter((order) => {
    const createdAt = new Date(order.createdAt);

    if (Number.isNaN(createdAt.getTime())) {
      return false;
    }

    return !periodStart || createdAt >= periodStart;
  });

  return {
    totalOrders: filteredOrders.length,

    pending: filteredOrders.filter((order) => order.status === "PENDING")
      .length,

    confirmed: filteredOrders.filter((order) => order.status === "CONFIRMED")
      .length,

    processing: filteredOrders.filter((order) => order.status === "PROCESSING")
      .length,

    readyForPickup: filteredOrders.filter(
      (order) => order.delivery?.status === "READY_FOR_PICKUP",
    ).length,

    completed: filteredOrders.filter((order) => order.status === "COMPLETED")
      .length,

    cancelled: filteredOrders.filter((order) => order.status === "CANCELLED")
      .length,

    codCollected: filteredOrders.reduce((total, order) => {
      if (order.codPayment?.status !== "COLLECTED") {
        return total;
      }

      return total + Number(order.codPayment.amount || 0);
    }, 0),
  };
}
