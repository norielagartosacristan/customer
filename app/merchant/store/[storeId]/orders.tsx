import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { useAuth } from "../../../../contexts/AuthContext";
import {
  getMerchantAccess,
  type MerchantAccess,
} from "../../../../services/merchantAccessService";
import {
  acceptMerchantOrder,
  cancelMerchantOrder,
  getMerchantOrders,
  markMerchantOrderProcessing,
  markMerchantOrderReadyForPickup,
  rejectMerchantOrder,
  type MerchantOrder,
} from "../../../../services/merchantOrderService";
import type { MerchantMode } from "../../../../services/merchantProductService";

const C = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  bg: "#F5F8FC",
  muted: "#8492A6",
  border: "#E7EDF5",
  green: "#16845B",
  red: "#D94848",
  lightGreen: "#E8F7EF",
  lightBlue: "#EAF2FF",
  lightOrange: "#FFF3E5",
  lightRed: "#FDECEC",
};

type OrderFilter =
  | "ACTIVE"
  | "ALL"
  | "PENDING"
  | "CONFIRMED"
  | "PROCESSING"
  | "COMPLETED"
  | "CANCELLED";

type ReasonAction = "REJECT" | "CANCEL";

const FILTERS: { label: string; value: OrderFilter }[] = [
  { label: "Active", value: "ACTIVE" },
  { label: "All", value: "ALL" },
  { label: "Pending", value: "PENDING" },
  { label: "Confirmed", value: "CONFIRMED" },
  { label: "Processing", value: "PROCESSING" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Cancelled", value: "CANCELLED" },
];

function money(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) return "₱0.00";

  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusLabel(status: string): string {
  return status.replace(/_/g, " ");
}

function getStatusColors(status: string) {
  switch (status) {
    case "PENDING":
      return { backgroundColor: C.lightOrange, color: "#A85B12" };
    case "CONFIRMED":
      return { backgroundColor: C.lightBlue, color: C.blue };
    case "PROCESSING":
      return { backgroundColor: "#F0ECFF", color: "#6847B8" };
    case "COMPLETED":
    case "DELIVERED":
      return { backgroundColor: C.lightGreen, color: C.green };
    case "CANCELLED":
    case "REJECTED":
      return { backgroundColor: C.lightRed, color: C.red };
    default:
      return { backgroundColor: "#EEF1F5", color: C.muted };
  }
}

export default function MerchantOrdersScreen() {
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const { user } = useAuth();

  const [access, setAccess] = useState<MerchantAccess | null>(null);
  const [mode, setMode] = useState<MerchantMode | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [storeName, setStoreName] = useState("");

  const [orders, setOrders] = useState<MerchantOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [filter, setFilter] = useState<OrderFilter>("ACTIVE");
  const [search, setSearch] = useState("");
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [reasonAction, setReasonAction] = useState<ReasonAction>("REJECT");
  const [reasonOrder, setReasonOrder] = useState<MerchantOrder | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [submittingReason, setSubmittingReason] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<MerchantOrder | null>(
    null,
  );
  const [detailsVisible, setDetailsVisible] = useState(false);

  const isOwner = mode === "OWNER";

  const hasPermission = useCallback(
    (permission: string) => isOwner || permissions.includes(permission),
    [isOwner, permissions],
  );

  const loadOrders = useCallback(
    async (showLoader = true) => {
      if (!user || !storeId) {
        setError("Store information is unavailable.");
        setLoading(false);
        return;
      }

      if (showLoader) setLoading(true);
      setError("");

      try {
        const result = await getMerchantAccess(user);

        let currentMode: MerchantMode | null = null;
        let currentPermissions: string[] = [];
        let currentStoreName = "";

        if (result.mode === "OWNER") {
          const selectedStore = result.stores.find(
            (item) => item.id === storeId,
          );

          if (!selectedStore) {
            throw new Error("You do not have access to this store.");
          }

          currentMode = "OWNER";
          currentStoreName = selectedStore.name;
        } else if (result.mode === "STAFF") {
          const membership = result.stores.find(
            (item) => item.store.id === storeId,
          );

          if (!membership) {
            throw new Error("You are not assigned to this store.");
          }

          currentMode = "STAFF";
          currentPermissions = membership.permissions ?? [];
          currentStoreName = membership.store.name;

          if (!currentPermissions.includes("ORDERS_VIEW")) {
            throw new Error("You do not have permission to view orders.");
          }
        } else {
          throw new Error("You do not have merchant access.");
        }

        setAccess(result);
        setMode(currentMode);
        setPermissions(currentPermissions);
        setStoreName(currentStoreName);

        const data = await getMerchantOrders(currentMode, storeId);
        setOrders(data);

        setSelectedOrder((currentSelected) => {
          if (!currentSelected) return null;

          const updatedOrder = data.find(
            (item) => item.id === currentSelected.id,
          );

          return updatedOrder ?? currentSelected;
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Unable to load store orders.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, storeId],
  );

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders]),
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadOrders(false);
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return orders.filter((item) => {
      const isCompleted =
        item.status === "COMPLETED" ||
        item.status === "DELIVERED" ||
        item.delivery?.status === "DELIVERED";

      const isCancelled =
        item.status === "CANCELLED" || item.status === "REJECTED";

      const statusMatches =
        filter === "ALL"
          ? true
          : filter === "ACTIVE"
            ? !isCompleted && !isCancelled
            : filter === "COMPLETED"
              ? isCompleted
              : filter === "CANCELLED"
                ? isCancelled
                : item.status === filter;

      const customerName =
        `${item.order.customer.firstName} ${item.order.customer.lastName}`.toLowerCase();

      const searchMatches =
        !query ||
        item.order.orderNumber.toLowerCase().includes(query) ||
        customerName.includes(query) ||
        item.order.customer.phone.includes(query);

      return statusMatches && searchMatches;
    });
  }, [orders, filter, search]);

  const counts = useMemo(() => {
    return {
      all: orders.length,
      pending: orders.filter((item) => item.status === "PENDING").length,
      confirmed: orders.filter((item) => item.status === "CONFIRMED").length,
      processing: orders.filter((item) => item.status === "PROCESSING").length,
    };
  }, [orders]);

  const performAction = async (
    order: MerchantOrder,
    action: "ACCEPT" | "PROCESS" | "READY",
  ) => {
    if (!mode || !storeId) return;

    const labels = {
      ACCEPT: "accept this order",
      PROCESS: "mark this order as processing",
      READY: "mark this order as ready for pickup",
    };

    Alert.alert(
      "Confirm Action",
      `Are you sure you want to ${labels[action]}?`,
      [
        { text: "No", style: "cancel" },
        {
          text: "Yes, Continue",
          onPress: async () => {
            setBusyOrderId(order.id);

            try {
              if (action === "ACCEPT") {
                await acceptMerchantOrder(mode, storeId, order.id);
              } else if (action === "PROCESS") {
                await markMerchantOrderProcessing(mode, storeId, order.id);
              } else {
                await markMerchantOrderReadyForPickup(mode, storeId, order.id);
              }

              Alert.alert("Success", "Order updated successfully.");
              await loadOrders(false);
            } catch (err) {
              Alert.alert(
                "Unable to Update Order",
                err instanceof Error ? err.message : "Please try again.",
              );
            } finally {
              setBusyOrderId(null);
            }
          },
        },
      ],
    );
  };

  const openReasonModal = (order: MerchantOrder, action: ReasonAction) => {
    setReasonOrder(order);
    setReasonAction(action);
    setReasonText("");
    setReasonModalOpen(true);
  };

  const submitReasonAction = async () => {
    if (!mode || !storeId || !reasonOrder) return;

    const reason = reasonText.trim();

    if (!reason) {
      Alert.alert("Reason Required", "Please enter a reason.");
      return;
    }

    if (reason.length > 500) {
      Alert.alert("Too Long", "The reason must not exceed 500 characters.");
      return;
    }

    setSubmittingReason(true);

    try {
      if (reasonAction === "REJECT") {
        await rejectMerchantOrder(mode, storeId, reasonOrder.id, reason);
      } else {
        await cancelMerchantOrder(mode, storeId, reasonOrder.id, reason);
      }

      setReasonModalOpen(false);
      setReasonOrder(null);
      setReasonText("");

      Alert.alert(
        "Success",
        reasonAction === "REJECT"
          ? "Order rejected successfully."
          : "Order cancelled successfully.",
      );

      await loadOrders(false);
    } catch (err) {
      Alert.alert(
        "Unable to Complete Action",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setSubmittingReason(false);
    }
  };

  const renderActionButtons = (order: MerchantOrder) => {
    const busy = busyOrderId === order.id;
    const buttons: {
      label: string;
      icon: keyof typeof Ionicons.glyphMap;
      color: string;
      action: "ACCEPT" | "PROCESS" | "READY";
    }[] = [];

    if (order.status === "PENDING" && hasPermission("ORDERS_ACCEPT")) {
      buttons.push({
        label: "Accept Order",
        icon: "checkmark-circle-outline",
        color: C.green,
        action: "ACCEPT",
      });
    }

    if (order.status === "CONFIRMED" && hasPermission("ORDERS_UPDATE_STATUS")) {
      buttons.push({
        label: "Start Processing",
        icon: "time-outline",
        color: C.blue,
        action: "PROCESS",
      });
    }

    if (
      order.status === "PROCESSING" &&
      order.delivery?.status === "PENDING" &&
      hasPermission("ORDERS_UPDATE_STATUS")
    ) {
      buttons.push({
        label: "Ready for Pickup",
        icon: "bicycle-outline",
        color: C.orange,
        action: "READY",
      });
    }

    const canReject =
      mode === "STAFF" &&
      order.status === "PENDING" &&
      hasPermission("ORDERS_REJECT");

    const canCancel =
      mode === "STAFF" &&
      ["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status) &&
      hasPermission("ORDERS_CANCEL");

    if (buttons.length === 0 && !canReject && !canCancel) return null;

    return (
      <View style={styles.actionsContainer}>
        {buttons.map((button) => (
          <Pressable
            key={button.action}
            disabled={busy}
            style={[
              styles.actionButton,
              { backgroundColor: button.color },
              busy && styles.disabledButton,
            ]}
            onPress={() => performAction(order, button.action)}
          >
            {busy ? (
              <ActivityIndicator size="small" color={C.white} />
            ) : (
              <>
                <Ionicons name={button.icon} size={17} color={C.white} />
                <Text style={styles.actionButtonText}>{button.label}</Text>
              </>
            )}
          </Pressable>
        ))}

        {canReject && (
          <Pressable
            disabled={busy}
            style={[styles.secondaryAction, styles.rejectAction]}
            onPress={() => openReasonModal(order, "REJECT")}
          >
            <Ionicons name="close-circle-outline" size={17} color={C.red} />
            <Text style={[styles.secondaryActionText, { color: C.red }]}>
              Reject
            </Text>
          </Pressable>
        )}

        {canCancel && (
          <Pressable
            disabled={busy}
            style={[styles.secondaryAction, styles.cancelAction]}
            onPress={() => openReasonModal(order, "CANCEL")}
          >
            <Ionicons name="ban-outline" size={17} color={C.red} />
            <Text style={[styles.secondaryActionText, { color: C.red }]}>
              Cancel
            </Text>
          </Pressable>
        )}
      </View>
    );
  };

  const renderOrderCard = (item: MerchantOrder) => {
    const statusColors = getStatusColors(item.status);
    const customerName =
      `${item.order.customer.firstName} ${item.order.customer.lastName}`.trim();
    const address = item.order.address;
    const barangay = address?.barangay?.name;
    const municipality = address?.barangay?.municipality?.name;

    return (
      <View key={item.id} style={styles.orderCard}>
        <View style={styles.orderCardHeader}>
          <View style={styles.orderHeaderTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderNumber}>#{item.order.orderNumber}</Text>
              <Text style={styles.orderDate}>{formatDate(item.createdAt)}</Text>
            </View>

            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColors.backgroundColor },
              ]}
            >
              <Text style={[styles.statusText, { color: statusColors.color }]}>
                {statusLabel(item.status)}
              </Text>
            </View>
          </View>

          <View style={styles.customerRow}>
            <View style={styles.customerIcon}>
              <Ionicons name="person-outline" size={18} color={C.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.customerName}>
                {customerName || "Customer"}
              </Text>
              <Text style={styles.customerPhone}>
                {item.order.customer.phone || "No phone number"}
              </Text>
            </View>
            <Text style={styles.totalAmount}>{money(item.total)}</Text>
          </View>

          <View style={styles.orderFooter}>
            <Text style={styles.itemCount}>
              {item.items.length} {item.items.length === 1 ? "item" : "items"}
            </Text>
            <TouchableOpacity
              onPress={() => {
                setSelectedOrder(item);
                setDetailsVisible(true);
              }}
            >
              <Text>View Details</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={styles.loadingText}>Loading orders...</Text>
      </View>
    );
  }

  if (error && !access) {
    return (
      <View style={styles.center}>
        <Ionicons name="shield-outline" size={46} color={C.muted} />
        <Text style={styles.errorTitle}>Orders Unavailable</Text>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={21} color={C.navy} />
          </Pressable>

          <View style={{ flex: 1 }}>
            <Text style={styles.headerCaption}>MOVO MERCHANT</Text>
            <Text style={styles.headerTitle}>Orders</Text>
          </View>

          <Pressable
            style={styles.refreshButton}
            onPress={onRefresh}
            disabled={refreshing}
          >
            <Ionicons name="refresh-outline" size={21} color={C.blue} />
          </Pressable>
        </View>

        <Text style={styles.headerSubtitle} numberOfLines={1}>
          {storeName || "Store Orders"} · {isOwner ? "Owner" : "Staff"}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={C.blue}
            colors={[C.blue]}
          />
        }
      >
        {error ? (
          <View style={styles.inlineError}>
            <Ionicons name="alert-circle-outline" size={18} color={C.red} />
            <Text style={styles.inlineErrorText}>{error}</Text>
            <Pressable onPress={() => loadOrders()}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.summaryRow}>
          <SummaryCard label="Total Orders" value={counts.all} />
          <SummaryCard label="Pending" value={counts.pending} />
          <SummaryCard label="Processing" value={counts.processing} />
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={19} color={C.muted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search order number or customer..."
            placeholderTextColor={C.muted}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={19} color={C.muted} />
            </Pressable>
          )}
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
                style={[
                  styles.filterButton,
                  selected && styles.filterButtonActive,
                ]}
                onPress={() => setFilter(item.value)}
              >
                <Text
                  style={[
                    styles.filterText,
                    selected && styles.filterTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.listTitle}>Order List</Text>
            <Text style={styles.listSubtitle}>
              {filteredOrders.length}{" "}
              {filteredOrders.length === 1 ? "order" : "orders"} found
            </Text>
          </View>
        </View>

        {filteredOrders.length > 0 ? (
          filteredOrders.map(renderOrderCard)
        ) : (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons name="receipt-outline" size={34} color={C.blue} />
            </View>
            <Text style={styles.emptyTitle}>No Orders Found</Text>
            <Text style={styles.emptyText}>
              {search || filter !== "ALL"
                ? "Try changing your search or selected filter."
                : "Customer orders for this store will appear here."}
            </Text>
            {(search || filter !== "ALL") && (
              <Pressable
                style={styles.clearButton}
                onPress={() => {
                  setSearch("");
                  setFilter("ALL");
                }}
              >
                <Text style={styles.clearButtonText}>Clear Filters</Text>
              </Pressable>
            )}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={reasonModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!submittingReason) setReasonModalOpen(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.reasonModal}>
            <View style={styles.modalHeader}>
              <View
                style={[
                  styles.modalIcon,
                  {
                    backgroundColor:
                      reasonAction === "REJECT" ? C.lightRed : C.lightOrange,
                  },
                ]}
              >
                <Ionicons
                  name={
                    reasonAction === "REJECT"
                      ? "close-circle-outline"
                      : "ban-outline"
                  }
                  size={25}
                  color={C.red}
                />
              </View>
              <Pressable
                onPress={() => {
                  if (!submittingReason) setReasonModalOpen(false);
                }}
                disabled={submittingReason}
              >
                <Ionicons name="close" size={23} color={C.muted} />
              </Pressable>
            </View>

            <Text style={styles.modalTitle}>
              {reasonAction === "REJECT" ? "Reject Order" : "Cancel Order"}
            </Text>
            <Text style={styles.modalDescription}>
              Please provide a reason. This will be recorded in the order audit
              log.
            </Text>

            <TextInput
              style={styles.reasonInput}
              value={reasonText}
              onChangeText={setReasonText}
              placeholder="Enter reason..."
              placeholderTextColor={C.muted}
              multiline
              maxLength={500}
              textAlignVertical="top"
              editable={!submittingReason}
            />

            <Text style={styles.characterCount}>{reasonText.length}/500</Text>

            <View style={styles.modalActions}>
              <Pressable
                style={styles.modalCancelButton}
                onPress={() => setReasonModalOpen(false)}
                disabled={submittingReason}
              >
                <Text style={styles.modalCancelText}>Keep Order</Text>
              </Pressable>

              <Pressable
                style={[
                  styles.modalConfirmButton,
                  submittingReason && styles.disabledButton,
                ]}
                onPress={submitReasonAction}
                disabled={submittingReason}
              >
                {submittingReason ? (
                  <ActivityIndicator color={C.white} size="small" />
                ) : (
                  <Text style={styles.modalConfirmText}>
                    {reasonAction === "REJECT"
                      ? "Reject Order"
                      : "Cancel Order"}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={detailsVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailsVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Order Details</Text>
              <Pressable onPress={() => setDetailsVisible(false)}>
                <Ionicons name="close-circle" size={28} color={C.muted} />
              </Pressable>
            </View>

            {selectedOrder && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <Text style={styles.modalDescription}>
                  {selectedOrder.order.orderNumber}
                </Text>

                <Text style={styles.modalDescription}>
                  Status: {statusLabel(selectedOrder.status)}
                </Text>

                <Text style={styles.modalTitle}>Customer Information</Text>
                <Text>
                  {selectedOrder.order.customer.firstName}{" "}
                  {selectedOrder.order.customer.lastName}
                </Text>
                <Text>{selectedOrder.order.customer.phone}</Text>

                <Text style={styles.modalTitle}>Delivery Address</Text>
                <Text>
                  {selectedOrder.order.address
                    ? [
                        selectedOrder.order.address.streetAddress,
                        selectedOrder.order.address.barangay?.name,
                        selectedOrder.order.address.barangay?.municipality
                          ?.name,
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : "Address unavailable"}
                </Text>

                <Text style={styles.modalTitle}>Order Items</Text>

                {selectedOrder.items.map((item) => (
                  <View
                    key={item.id}
                    style={{
                      paddingVertical: 10,
                      borderBottomWidth: 1,
                      borderBottomColor: C.border,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: C.navy, fontWeight: "700" }}>
                          {item.productName}
                        </Text>
                        <Text style={{ color: C.muted, fontSize: 12 }}>
                          {item.quantity} × {money(item.unitPrice)}
                        </Text>
                      </View>

                      <Text style={{ color: C.navy, fontWeight: "700" }}>
                        {money(item.lineTotal)}
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        marginTop: 5,
                      }}
                    >
                      <Text style={{ color: C.muted, fontSize: 12 }}>
                        MOVO markup
                      </Text>
                      <Text style={{ color: C.muted, fontSize: 12 }}>
                        {money(item.platformMarkupAmount)}
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        marginTop: 3,
                      }}
                    >
                      <Text
                        style={{
                          color: C.navy,
                          fontSize: 12,
                          fontWeight: "700",
                        }}
                      >
                        Customer item total
                      </Text>
                      <Text
                        style={{
                          color: C.navy,
                          fontSize: 12,
                          fontWeight: "700",
                        }}
                      >
                        {money(item.customerLineTotal)}
                      </Text>
                    </View>
                  </View>
                ))}

                <Text style={styles.modalTitle}>Payment Summary</Text>

                <View style={styles.modalHeader}>
                  <Text>Merchant Product Subtotal</Text>
                  <Text>{money(selectedOrder.subtotal)}</Text>
                </View>

                <View style={styles.modalHeader}>
                  <View>
                    <Text>MOVO Platform Markup</Text>
                    <Text style={{ color: C.muted, fontSize: 11 }}>
                      Customer-paid ({selectedOrder.order.platformMarkupRate}%)
                    </Text>
                  </View>
                  <Text>{money(selectedOrder.platformMarkupAmount)}</Text>
                </View>

                <View style={styles.modalHeader}>
                  <Text>Delivery Fee</Text>
                  <Text>{money(selectedOrder.deliveryFee)}</Text>
                </View>

                <View
                  style={[
                    styles.modalHeader,
                    {
                      marginTop: 15,
                      paddingTop: 12,
                      borderTopWidth: 1,
                      borderTopColor: C.border,
                    },
                  ]}
                >
                  <Text style={{ fontWeight: "900", color: C.navy }}>
                    Customer COD Total
                  </Text>
                  <Text
                    style={{ fontWeight: "900", color: C.blue, fontSize: 18 }}
                  >
                    {money(selectedOrder.total)}
                  </Text>
                </View>

                <Text
                  style={{
                    color: C.muted,
                    fontSize: 11,
                    marginTop: 6,
                  }}
                >
                  MOVO markup is paid by the customer and is not deducted from
                  your merchant product earnings.
                </Text>
                <Text style={styles.modalDescription}>
                  Payment Method: Cash on Delivery
                </Text>

                {/* ORDER ACTIONS */}
                <View style={{ marginTop: 20 }}>
                  {renderActionButtons(selectedOrder)}
                </View>

                {/* CLOSE BUTTON */}
                <Pressable
                  style={[styles.primaryButton, { marginTop: 15 }]}
                  onPress={() => setDetailsVisible(false)}
                >
                  <Text style={styles.primaryButtonText}>Close</Text>
                </Pressable>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={17} color={C.muted} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function SummaryRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={styles.summaryLine}>
      <Text style={[styles.summaryLabel, strong && styles.summaryStrong]}>
        {label}
      </Text>
      <Text style={[styles.summaryValue, strong && styles.summaryStrong]}>
        {value}
      </Text>
    </View>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryCardValue}>{value}</Text>
      <Text style={styles.summaryCardLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.bg,
  },
  center: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  header: {
    backgroundColor: C.white,
    paddingTop: 53,
    paddingHorizontal: 19,
    paddingBottom: 17,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  headerCaption: {
    color: C.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  headerTitle: {
    color: C.navy,
    fontSize: 23,
    fontWeight: "900",
    marginTop: 2,
  },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  headerSubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 12,
    marginLeft: 55,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  summaryRow: {
    flexDirection: "row",
    gap: 9,
    marginBottom: 15,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: C.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    paddingVertical: 13,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  summaryCardValue: {
    color: C.navy,
    fontSize: 20,
    fontWeight: "900",
  },
  summaryCardLabel: {
    color: C.muted,
    fontSize: 9,
    fontWeight: "700",
    marginTop: 5,
    textAlign: "center",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    paddingHorizontal: 13,
    height: 48,
    gap: 9,
  },
  searchInput: {
    flex: 1,
    color: C.navy,
    fontSize: 12,
    paddingVertical: 0,
  },
  filters: {
    gap: 8,
    paddingVertical: 15,
  },
  filterButton: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
  },
  filterButtonActive: {
    backgroundColor: C.navy,
    borderColor: C.navy,
  },
  filterText: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "800",
  },
  filterTextActive: {
    color: C.white,
  },
  listHeader: {
    marginTop: 3,
    marginBottom: 12,
  },
  listTitle: {
    color: C.navy,
    fontSize: 17,
    fontWeight: "900",
  },
  listSubtitle: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },
  orderCard: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 17,
    marginBottom: 12,
    overflow: "hidden",
  },
  orderCardHeader: {
    padding: 14,
  },
  orderHeaderTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  orderNumber: {
    color: C.navy,
    fontSize: 14,
    fontWeight: "900",
  },
  orderDate: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 9,
    fontWeight: "900",
  },
  customerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 16,
  },
  customerIcon: {
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: C.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  customerName: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "800",
  },
  customerPhone: {
    color: C.muted,
    fontSize: 10,
    marginTop: 3,
  },
  totalAmount: {
    color: C.navy,
    fontSize: 14,
    fontWeight: "900",
  },
  orderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  itemCount: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "700",
  },
  viewDetails: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  viewDetailsText: {
    color: C.blue,
    fontSize: 10,
    fontWeight: "800",
  },
  orderDetails: {
    paddingHorizontal: 14,
    paddingBottom: 15,
  },
  detailDivider: {
    height: 1,
    backgroundColor: C.border,
    marginVertical: 14,
  },
  detailSectionTitle: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "900",
    marginBottom: 11,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginBottom: 10,
  },
  detailLabel: {
    color: C.muted,
    fontSize: 10,
    width: 65,
  },
  detailValue: {
    flex: 1,
    color: C.navy,
    fontSize: 10,
    fontWeight: "700",
    textAlign: "right",
    lineHeight: 15,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 11,
  },
  productIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  productName: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
  },
  productQuantity: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },
  productTotal: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
  },
  summaryLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  summaryLabel: {
    color: C.muted,
    fontSize: 11,
  },
  summaryValue: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "700",
  },
  summaryStrong: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "900",
  },
  paymentBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.lightGreen,
    borderRadius: 13,
    padding: 12,
    marginTop: 7,
  },
  paymentIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
  },
  paymentTitle: {
    color: C.green,
    fontSize: 11,
    fontWeight: "900",
  },
  paymentSubtitle: {
    color: C.green,
    fontSize: 9,
    marginTop: 3,
  },
  paymentAmount: {
    color: C.green,
    fontSize: 12,
    fontWeight: "900",
  },
  actionsContainer: {
    gap: 8,
    marginTop: 15,
  },
  actionButton: {
    minHeight: 43,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  actionButtonText: {
    color: C.white,
    fontSize: 11,
    fontWeight: "900",
  },
  secondaryAction: {
    minHeight: 40,
    borderRadius: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderWidth: 1,
  },
  rejectAction: {
    backgroundColor: C.lightRed,
    borderColor: "#F6D0D0",
  },
  cancelAction: {
    backgroundColor: C.white,
    borderColor: "#F6D0D0",
  },
  secondaryActionText: {
    fontSize: 11,
    fontWeight: "900",
  },
  disabledButton: {
    opacity: 0.6,
  },
  emptyState: {
    backgroundColor: C.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.border,
    padding: 25,
    alignItems: "center",
    marginTop: 5,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: C.lightBlue,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 15,
  },
  emptyText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
    marginTop: 7,
  },
  clearButton: {
    backgroundColor: C.lightBlue,
    paddingHorizontal: 17,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 15,
  },
  clearButtonText: {
    color: C.blue,
    fontSize: 11,
    fontWeight: "900",
  },
  inlineError: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.lightRed,
    borderRadius: 12,
    padding: 12,
    marginBottom: 13,
  },
  inlineErrorText: {
    flex: 1,
    color: C.red,
    fontSize: 10,
  },
  retryText: {
    color: C.red,
    fontSize: 10,
    fontWeight: "900",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "#00000070",
    justifyContent: "center",
    alignItems: "center",
    padding: 22,
  },
  reasonModal: {
    width: "100%",
    maxWidth: 430,
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: {
    color: C.navy,
    fontSize: 18,
    fontWeight: "900",
    marginTop: 17,
  },
  modalDescription: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 7,
  },
  reasonInput: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 12,
    color: C.navy,
    fontSize: 12,
    marginTop: 17,
  },
  characterCount: {
    color: C.muted,
    fontSize: 9,
    textAlign: "right",
    marginTop: 6,
  },
  modalActions: {
    flexDirection: "row",
    gap: 9,
    marginTop: 17,
  },
  modalCancelButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
  },
  modalConfirmButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 11,
    backgroundColor: C.red,
    alignItems: "center",
    justifyContent: "center",
  },
  modalConfirmText: {
    color: C.white,
    fontSize: 11,
    fontWeight: "900",
  },
  loadingText: {
    color: C.muted,
    fontSize: 12,
    marginTop: 12,
  },
  errorTitle: {
    color: C.navy,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 15,
  },
  errorText: {
    color: C.muted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 18,
  },
  primaryButton: {
    backgroundColor: C.blue,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    maxWidth: 500,
    borderRadius: 20,
    padding: 24,
  },
});
