import type { MerchantOrder } from "./merchantOrderService";

export interface MerchantSalesStats {
  totalSales: number;
  salesToday: number;
  salesThisMonth: number;
  dailySales: {
    date: string;
    label: string;
    amount: number;
  }[];
}

function getCollectedSales(orders: MerchantOrder[]) {
  return orders.filter(
    (order) =>
      order.codPayment?.status === "COLLECTED" &&
      order.codPayment.collectedAt &&
      !Number.isNaN(new Date(order.codPayment.collectedAt).getTime()),
  );
}

export function calculateMerchantSalesStats(
  orders: MerchantOrder[],
  now = new Date(),
): MerchantSalesStats {
  const collectedOrders = getCollectedSales(orders);

  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const totalSales = collectedOrders.reduce(
    (sum, order) => sum + Number(order.codPayment?.amount || 0),
    0,
  );

  const salesToday = collectedOrders.reduce((sum, order) => {
    const collectedAt = new Date(order.codPayment!.collectedAt!);

    return collectedAt >= todayStart && collectedAt <= now
      ? sum + Number(order.codPayment?.amount || 0)
      : sum;
  }, 0);

  const salesThisMonth = collectedOrders.reduce((sum, order) => {
    const collectedAt = new Date(order.codPayment!.collectedAt!);

    return collectedAt >= monthStart && collectedAt <= now
      ? sum + Number(order.codPayment?.amount || 0)
      : sum;
  }, 0);

  const dailySales = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));

    const nextDate = new Date(date);
    nextDate.setDate(nextDate.getDate() + 1);

    const amount = collectedOrders.reduce((sum, order) => {
      const collectedAt = new Date(order.codPayment!.collectedAt!);

      return collectedAt >= date && collectedAt < nextDate
        ? sum + Number(order.codPayment?.amount || 0)
        : sum;
    }, 0);

    return {
      date: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString("en-PH", {
        weekday: "short",
      }),
      amount,
    };
  });

  return {
    totalSales,
    salesToday,
    salesThisMonth,
    dailySales,
  };
}
