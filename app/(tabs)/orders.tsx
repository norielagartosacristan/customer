import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../../contexts/AuthContext";
import { CustomerOrder, getOrders } from "../../services/orderService";

const C = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  bg: "#F5F8FC",
  muted: "#8492A6",
  border: "#E7EDF5",
  green: "#159765",
  red: "#D64545",
};

type Filter = "ALL" | "ACTIVE" | "COMPLETED" | "CANCELLED";

const FILTERS: { label: string; value: Filter }[] = [
  { label: "All Orders", value: "ALL" },
  { label: "Active", value: "ACTIVE" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Cancelled", value: "CANCELLED" },
];

function money(value: number | string) {
  const amount = Number(value);
  return `₱${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function orderStatus(status: string) {
  const labels: Record<string, string> = {
    PENDING: "Pending",
    CONFIRMED: "Confirmed",
    PROCESSING: "Preparing",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  return labels[status] || status.replaceAll("_", " ");
}

function deliveryStatus(status: string) {
  const labels: Record<string, string> = {
    PENDING: "Awaiting Rider",
    READY_FOR_PICKUP: "Ready for Pickup",
    ASSIGNED: "Rider Assigned",
    PICKED_UP: "Picked Up",
    IN_TRANSIT: "On the Way",
    DELIVERED: "Delivered",
    FAILED: "Delivery Failed",
    CANCELLED: "Delivery Cancelled",
  };
  return labels[status] || status.replaceAll("_", " ");
}

function statusColor(status: string) {
  if (status === "COMPLETED") return C.green;
  if (status === "CANCELLED") return C.red;
  return C.blue;
}

function matchesFilter(order: CustomerOrder, filter: Filter) {
  if (filter === "ALL") return true;
  if (filter === "ACTIVE") {
    return ["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status);
  }
  if (filter === "COMPLETED") return order.status === "COMPLETED";
  return order.status === "CANCELLED";
}

export default function OrdersScreen() {
  const { user, loading: authLoading } = useAuth();

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadOrders = useCallback(async () => {
    try {
      setError("");
      const result = await getOrders();
      setOrders(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load orders.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        setLoading(true);
        loadOrders();
      } else {
        setOrders([]);
        setLoading(false);
      }
    }, [user, loadOrders]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  const filteredOrders = orders.filter((order) => matchesFilter(order, filter));

  if (authLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={styles.mutedText}>Loading your orders...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.center}>
        <View style={styles.emptyIcon}>
          <Ionicons name="receipt-outline" size={42} color={C.blue} />
        </View>
        <Text style={styles.emptyTitle}>Your Orders</Text>
        <Text style={styles.emptyText}>
          Sign in to view and track your MOVO GO orders.
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
          <Ionicons name="arrow-forward" size={18} color={C.white} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.heading}>My Orders</Text>
        <Text style={styles.subtitle}>View and track your purchases.</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        {FILTERS.map((item) => {
          const selected = filter === item.value;
          return (
            <Pressable
              key={item.value}
              onPress={() => setFilter(item.value)}
              style={[styles.filterButton, selected && styles.filterSelected]}
            >
              <Text
                style={[
                  styles.filterText,
                  selected && styles.filterTextSelected,
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={C.blue}
          />
        }
      >
        {error ? (
          <View style={styles.errorCard}>
            <Ionicons name="alert-circle-outline" size={25} color={C.red} />
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={onRefresh}>
              <Text style={styles.retryText}>Try Again</Text>
            </Pressable>
          </View>
        ) : filteredOrders.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="receipt-outline" size={38} color={C.blue} />
            </View>
            <Text style={styles.emptyTitle}>
              {filter === "ALL" ? "No orders yet" : "No orders found"}
            </Text>
            <Text style={styles.emptyText}>
              {filter === "ALL"
                ? "Your orders will appear here once you place your first purchase."
                : "There are no orders in this category yet."}
            </Text>
          </View>
        ) : (
          filteredOrders.map((order) => {
            const expanded = expandedId === order.id;
            const color = statusColor(order.status);

            return (
              <View key={order.id} style={styles.orderCard}>
                <View style={styles.orderTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderNumber}>#{order.orderNumber}</Text>
                    <Text style={styles.orderDate}>
                      {new Date(order.createdAt).toLocaleString("en-PH", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: `${color}15` },
                    ]}
                  >
                    <Text style={[styles.statusText, { color }]}>
                      {orderStatus(order.status)}
                    </Text>
                  </View>
                </View>

                {order.storeOrders.map((storeOrder) => (
                  <View key={storeOrder.id} style={styles.storeSection}>
                    <View style={styles.storeHeader}>
                      {storeOrder.store.logo ? (
                        <Image
                          source={{ uri: storeOrder.store.logo }}
                          style={styles.storeLogo}
                        />
                      ) : (
                        <View style={styles.storeLogoPlaceholder}>
                          <Ionicons
                            name="storefront-outline"
                            size={20}
                            color={C.blue}
                          />
                        </View>
                      )}
                      <Text style={styles.storeName}>
                        {storeOrder.store.name}
                      </Text>
                    </View>

                    {storeOrder.items.map((item) => (
                      <View key={item.id} style={styles.productRow}>
                        {item.product?.image ? (
                          <Image
                            source={{ uri: item.product.image }}
                            style={styles.productImage}
                          />
                        ) : (
                          <View style={styles.productPlaceholder}>
                            <Ionicons
                              name="image-outline"
                              size={20}
                              color={C.muted}
                            />
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={styles.productName}>
                            {item.productName ||
                              item.product?.name ||
                              "Product"}
                          </Text>
                          <Text style={styles.productQuantity}>
                            Qty: {item.quantity}
                          </Text>
                        </View>
                        <Text style={styles.productPrice}>
                          {money(item.customerLineTotal)}
                        </Text>
                      </View>
                    ))}

                    {storeOrder.delivery && (
                      <View style={styles.deliveryBox}>
                        <Ionicons
                          name="bicycle-outline"
                          size={19}
                          color={C.blue}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.deliveryTitle}>
                            {deliveryStatus(storeOrder.delivery.status)}
                          </Text>
                          {storeOrder.delivery.rider && (
                            <Text style={styles.deliverySubtitle}>
                              Rider: {storeOrder.delivery.rider.user.firstName}{" "}
                              {storeOrder.delivery.rider.user.lastName}
                            </Text>
                          )}
                        </View>
                      </View>
                    )}
                  </View>
                ))}

                <View style={styles.totalSection}>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Items Subtotal</Text>
                    <Text style={styles.totalValue}>
                      {money(
                        Number(order.grandTotal) - Number(order.deliveryFee),
                      )}
                    </Text>
                  </View>
                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Delivery Fee</Text>
                    <Text style={styles.totalValue}>
                      {money(order.deliveryFee)}
                    </Text>
                  </View>
                  <View style={[styles.totalRow, styles.grandTotalRow]}>
                    <Text style={styles.grandTotalLabel}>Total</Text>
                    <Text style={styles.grandTotalValue}>
                      {money(order.grandTotal)}
                    </Text>
                  </View>
                </View>

                <View style={styles.paymentRow}>
                  <View>
                    <Text style={styles.paymentLabel}>Payment Method</Text>
                    <Text style={styles.paymentValue}>
                      {order.paymentMethod}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={styles.paymentLabel}>COD Status</Text>
                    <Text style={styles.paymentValue}>
                      {order.storeOrders
                        .map((item) => item.codPayment?.status || "PENDING")
                        .join(", ")}
                    </Text>
                  </View>
                </View>

                <Pressable
                  style={styles.detailsButton}
                  onPress={() => setExpandedId(expanded ? null : order.id)}
                >
                  <Text style={styles.detailsText}>
                    {expanded ? "Hide Details" : "View Details"}
                  </Text>
                  <Ionicons
                    name={expanded ? "chevron-up" : "chevron-down"}
                    size={17}
                    color={C.blue}
                  />
                </Pressable>

                {expanded && (
                  <View style={styles.extraDetails}>
                    <Text style={styles.extraTitle}>Order Information</Text>
                    <Text style={styles.extraText}>Order ID: {order.id}</Text>
                    <Text style={styles.extraText}>
                      Order Status: {orderStatus(order.status)}
                    </Text>
                    {order.notes ? (
                      <Text style={styles.extraText}>Notes: {order.notes}</Text>
                    ) : null}
                    {order.storeOrders.map((item) =>
                      item.delivery?.rider ? (
                        <View key={item.id}>
                          <Text style={styles.extraText}>
                            Rider Contact:{" "}
                            {item.delivery.rider.user.phone || "Not available"}
                          </Text>
                        </View>
                      ) : null,
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  center: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  header: {
    backgroundColor: C.white,
    paddingHorizontal: 20,
    paddingTop: 38,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  heading: { fontSize: 27, fontWeight: "900", color: C.navy },
  subtitle: { fontSize: 13, color: C.muted, marginTop: 5 },
  mutedText: { color: C.muted, marginTop: 12, fontSize: 13 },
  filters: { paddingHorizontal: 18, paddingVertical: 12, gap: 8 },
  filterButton: {
    paddingHorizontal: 17,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  filterSelected: { backgroundColor: C.navy, borderColor: C.navy },
  filterText: { color: C.muted, fontSize: 12, fontWeight: "700" },
  filterTextSelected: { color: C.white },
  listContent: { padding: 16, paddingBottom: 35 },
  orderCard: {
    backgroundColor: C.white,
    borderRadius: 19,
    padding: 16,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: C.border,
  },
  orderTop: {
    flexDirection: "row",
    alignItems: "center",
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  orderNumber: { color: C.navy, fontSize: 15, fontWeight: "900" },
  orderDate: { color: C.muted, fontSize: 11, marginTop: 5 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 20 },
  statusText: { fontSize: 10, fontWeight: "800" },
  storeSection: { paddingTop: 15 },
  storeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  storeLogo: { width: 36, height: 36, borderRadius: 11 },
  storeLogoPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  storeName: { color: C.navy, fontSize: 14, fontWeight: "800" },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  productImage: { width: 49, height: 49, borderRadius: 11 },
  productPlaceholder: {
    width: 49,
    height: 49,
    borderRadius: 11,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
  },
  productName: { fontSize: 12, fontWeight: "700", color: C.navy },
  productQuantity: { fontSize: 10, color: C.muted, marginTop: 5 },
  productPrice: { fontSize: 12, fontWeight: "800", color: C.navy },
  deliveryBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 11,
    backgroundColor: "#EEF5FF",
    borderRadius: 12,
    marginTop: 3,
  },
  deliveryTitle: { color: C.navy, fontSize: 11, fontWeight: "800" },
  deliverySubtitle: { color: C.muted, fontSize: 10, marginTop: 3 },
  totalSection: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    marginTop: 13,
    paddingTop: 12,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  totalLabel: { fontSize: 11, color: C.muted },
  totalValue: { fontSize: 11, color: C.navy, fontWeight: "700" },
  grandTotalRow: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 11,
    marginTop: 3,
  },
  grandTotalLabel: { color: C.navy, fontWeight: "900", fontSize: 13 },
  grandTotalValue: { color: C.blue, fontWeight: "900", fontSize: 16 },
  paymentRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 13,
    marginTop: 5,
  },
  paymentLabel: { color: C.muted, fontSize: 10 },
  paymentValue: {
    color: C.navy,
    fontWeight: "800",
    fontSize: 11,
    marginTop: 4,
  },
  detailsButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    paddingTop: 15,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  detailsText: { color: C.blue, fontWeight: "800", fontSize: 12 },
  extraDetails: {
    backgroundColor: C.bg,
    padding: 13,
    borderRadius: 12,
    marginTop: 12,
  },
  extraTitle: {
    fontSize: 12,
    fontWeight: "900",
    color: C.navy,
    marginBottom: 7,
  },
  extraText: { fontSize: 11, color: C.muted, marginTop: 4 },
  emptyCard: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    marginTop: 20,
  },
  emptyIcon: {
    width: 82,
    height: 82,
    borderRadius: 27,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 17,
  },
  emptyTitle: {
    color: C.navy,
    fontSize: 19,
    fontWeight: "900",
    textAlign: "center",
  },
  emptyText: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    textAlign: "center",
    marginTop: 9,
    marginBottom: 18,
  },
  primaryButton: {
    backgroundColor: C.blue,
    borderRadius: 13,
    height: 49,
    paddingHorizontal: 25,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  primaryButtonText: { color: C.white, fontWeight: "800", fontSize: 13 },
  errorCard: {
    backgroundColor: C.white,
    padding: 20,
    borderRadius: 16,
    alignItems: "center",
    gap: 10,
  },
  errorText: { color: C.red, fontSize: 12, textAlign: "center" },
  retryText: { color: C.blue, fontSize: 12, fontWeight: "800" },
});
