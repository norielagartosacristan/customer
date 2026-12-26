import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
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

function money(value: number | string) {
  const amount = Number(value);
  return `₱${(Number.isFinite(amount) ? amount : 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "Pending",
    CONFIRMED: "Confirmed",
    PROCESSING: "Preparing",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };
  return labels[status] || status.replaceAll("_", " ");
}

function getStatusColor(status: string) {
  if (status === "COMPLETED") return C.green;
  if (status === "CANCELLED") return C.red;
  return C.blue;
}

export default function AccountScreen() {
  const { user, loading: authLoading, signOut, refreshUser } = useAuth();

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [showPersonalInfo, setShowPersonalInfo] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }

    try {
      setOrdersError("");
      const result = await getOrders();
      setOrders(result);
    } catch (error) {
      setOrdersError(
        error instanceof Error ? error.message : "Unable to load orders.",
      );
    } finally {
      setOrdersLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      if (user) {
        setOrdersLoading(true);
        loadOrders();
      } else {
        setOrders([]);
        setOrdersLoading(false);
      }
    }, [user, loadOrders]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshUser();
      await loadOrders();
    } catch {
      setRefreshing(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to logout from MOVO GO?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut();
          } catch {
            Alert.alert("Error", "Unable to logout. Please try again.");
          }
        },
      },
    ]);
  };

  if (authLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.guestContainer}>
        <View style={styles.guestIcon}>
          <Ionicons name="person-outline" size={42} color={C.blue} />
        </View>
        <Text style={styles.guestTitle}>Welcome to MOVO GO</Text>
        <Text style={styles.guestSubtitle}>
          Sign in to view your orders, manage your account, and enjoy convenient
          local delivery.
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
          <Ionicons name="arrow-forward" size={18} color={C.white} />
        </Pressable>
        <Pressable
          style={styles.registerButton}
          onPress={() => router.push("/register")}
        >
          <Text style={styles.registerText}>Create Account</Text>
        </Pressable>
      </View>
    );
  }

  const initials =
    `${user.firstName?.charAt(0) || ""}${user.lastName?.charAt(0) || ""}`.toUpperCase();

  const activeOrders = orders.filter((order) =>
    ["PENDING", "CONFIRMED", "PROCESSING"].includes(order.status),
  );

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={C.blue}
          />
        }
      >
        {/* PREMIUM PROFILE HEADER */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.brand}>MOVO GO</Text>
              <Text style={styles.heroCaption}>MY ACCOUNT</Text>
            </View>

            <Pressable
              style={styles.personalButton}
              onPress={() => setShowPersonalInfo(true)}
            >
              <Ionicons
                name="person-circle-outline"
                size={23}
                color={C.white}
              />
              <Text style={styles.personalButtonText}>My Info</Text>
            </Pressable>
          </View>

          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials || "M"}</Text>
            </View>

            <View style={styles.profileText}>
              <Text style={styles.greeting}>Hello,</Text>
              <Text style={styles.customerName}>
                {user.firstName} {user.lastName}
              </Text>
              <View style={styles.memberBadge}>
                <View style={styles.onlineDot} />
                <Text style={styles.memberText}>MOVO GO Customer</Text>
              </View>
            </View>
          </View>

          <View style={styles.heroStats}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{orders.length}</Text>
              <Text style={styles.statLabel}>Total Orders</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{activeOrders.length}</Text>
              <Text style={styles.statLabel}>Active Orders</Text>
            </View>
            <View style={styles.statDivider} />
            <Pressable
              style={styles.statItem}
              onPress={() => router.push("/addresses")}
            >
              <Ionicons name="location-outline" size={21} color={C.orange} />
              <Text style={styles.statLabel}>Addresses</Text>
            </Pressable>
          </View>
        </View>

        {/* ORDERS SECTION */}
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.sectionTitle}>My Orders</Text>
            <Text style={styles.sectionSubtitle}>Your recent purchases</Text>
          </View>

          <Pressable
            style={styles.viewAllButton}
            onPress={() => router.push("/(tabs)/orders")}
          >
            <Text style={styles.viewAllText}>View All</Text>
            <Ionicons name="arrow-forward" size={15} color={C.blue} />
          </Pressable>
        </View>

        {ordersLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={C.blue} />
            <Text style={styles.loadingText}>Loading your orders...</Text>
          </View>
        ) : ordersError ? (
          <View style={styles.emptyCard}>
            <Ionicons name="cloud-offline-outline" size={35} color={C.muted} />
            <Text style={styles.emptyTitle}>Unable to load orders</Text>
            <Text style={styles.emptySubtitle}>{ordersError}</Text>
            <Pressable style={styles.retryButton} onPress={loadOrders}>
              <Text style={styles.retryText}>Try Again</Text>
            </Pressable>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="receipt-outline" size={34} color={C.blue} />
            </View>
            <Text style={styles.emptyTitle}>No orders yet</Text>
            <Text style={styles.emptySubtitle}>
              Your purchases will appear here when you place your first order.
            </Text>
            <Pressable
              style={styles.shopButton}
              onPress={() => router.push("/(tabs)/stores")}
            >
              <Text style={styles.shopButtonText}>Explore Stores</Text>
              <Ionicons name="arrow-forward" size={16} color={C.white} />
            </Pressable>
          </View>
        ) : (
          orders
            .slice(0, 5)
            .map((order) => (
              <OrderPreview
                key={order.id}
                order={order}
                onPress={() => router.push("/(tabs)/orders")}
              />
            ))
        )}

        {/* ACCOUNT SHORTCUTS */}
        <Text style={[styles.sectionTitle, styles.shortcutsHeading]}>More</Text>

        <Pressable
          style={styles.menuCard}
          onPress={() => router.push("/addresses")}
        >
          <View style={styles.menuIcon}>
            <Ionicons name="location-outline" size={21} color={C.blue} />
          </View>
          <View style={styles.menuDetails}>
            <Text style={styles.menuTitle}>Delivery Addresses</Text>
            <Text style={styles.menuSubtitle}>Manage your saved locations</Text>
          </View>
          <Ionicons name="chevron-forward" size={19} color={C.muted} />
        </Pressable>

        {/* MERCHANT APPLICATION */}
        <Pressable
          style={styles.menuCard}
          onPress={() =>
            router.push(
              user.merchant?.applicationStatus === "APPROVED"
                ? "/merchant"
                : "/merchant-application",
            )
          }
        >
          <View style={[styles.menuIcon, { backgroundColor: "#FFF2E3" }]}>
            <Ionicons name="storefront-outline" size={21} color={C.orange} />
          </View>

          <View style={styles.menuDetails}>
            <Text style={styles.menuTitle}>
              {user.merchant?.applicationStatus === "APPROVED"
                ? "Merchant Dashboard"
                : user.merchant?.applicationStatus === "PENDING"
                  ? "Merchant Application"
                  : user.merchant?.applicationStatus === "REJECTED"
                    ? "Resubmit Merchant Application"
                    : "Become a Merchant"}
            </Text>

            <Text style={styles.menuSubtitle}>
              {user.merchant?.applicationStatus === "APPROVED"
                ? "Manage your merchant account"
                : user.merchant?.applicationStatus === "PENDING"
                  ? "Your application is under review"
                  : user.merchant?.applicationStatus === "REJECTED"
                    ? "Review feedback and apply again"
                    : "Start selling on MOVO GO"}
            </Text>
          </View>

          <Ionicons name="chevron-forward" size={19} color={C.muted} />
        </Pressable>

        <Pressable style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={C.red} />
          <Text style={styles.logoutText}>Logout</Text>
        </Pressable>

        <Text style={styles.footer}>MOVO GO · Local delivery made easy.</Text>
      </ScrollView>

      {/* PERSONAL INFORMATION MODAL */}
      <Modal
        visible={showPersonalInfo}
        transparent
        animationType="slide"
        onRequestClose={() => setShowPersonalInfo(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Personal Information</Text>
                <Text style={styles.modalSubtitle}>
                  Your registered account details
                </Text>
              </View>
              <Pressable
                style={styles.closeButton}
                onPress={() => setShowPersonalInfo(false)}
              >
                <Ionicons name="close" size={22} color={C.navy} />
              </Pressable>
            </View>

            <View style={styles.modalAvatar}>
              <Text style={styles.modalAvatarText}>{initials || "M"}</Text>
            </View>

            <Text style={styles.modalName}>
              {user.firstName} {user.lastName}
            </Text>
            <Text style={styles.modalRole}>MOVO GO Customer</Text>

            <View style={styles.personalInfoCard}>
              <InfoRow
                icon="person-outline"
                label="Full Name"
                value={`${user.firstName} ${user.lastName}`}
              />
              <InfoRow
                icon="call-outline"
                label="Phone Number"
                value={user.phone || "Not provided"}
              />
              <InfoRow
                icon="mail-outline"
                label="Email Address"
                value={user.email || "Not provided"}
              />
              <InfoRow
                icon="shield-checkmark-outline"
                label="Account Status"
                value={user.status || "Active"}
                last
              />
            </View>
            {user.merchant?.applicationStatus !== "PENDING" &&
              user.merchant?.applicationStatus !== "APPROVED" && (
                <Pressable
                  style={[styles.doneButton, styles.deleteAccountButton]}
                  onPress={() => {
                    setShowPersonalInfo(false);
                    router.push("/delete-account");
                  }}
                >
                  <Ionicons name="trash-outline" size={19} color={C.red} />
                  <Text style={styles.deleteAccountButtonText}>
                    Delete Account
                  </Text>
                </Pressable>
              )}
            <Pressable
              style={styles.doneButton}
              onPress={() => setShowPersonalInfo(false)}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function OrderPreview({
  order,
  onPress,
}: {
  order: CustomerOrder;
  onPress: () => void;
}) {
  const firstStore = order.storeOrders[0];
  const firstItem = firstStore?.items[0];
  const image = firstItem?.product?.image;
  const color = getStatusColor(order.status);
  const itemCount = order.storeOrders.reduce(
    (total, storeOrder) =>
      total + storeOrder.items.reduce((sum, item) => sum + item.quantity, 0),
    0,
  );

  const storeNames = order.storeOrders
    .map((storeOrder) => storeOrder.store.name)
    .join(", ");

  return (
    <Pressable style={styles.orderCard} onPress={onPress}>
      <View style={styles.orderImageWrap}>
        {image ? (
          <Image source={{ uri: image }} style={styles.orderImage} />
        ) : (
          <View style={styles.imagePlaceholder}>
            <Ionicons name="storefront-outline" size={30} color={C.blue} />
          </View>
        )}
        <View style={styles.itemCountBadge}>
          <Text style={styles.itemCountText}>{itemCount}</Text>
        </View>
      </View>

      <View style={styles.orderInfo}>
        <View style={styles.orderTopRow}>
          <Text style={styles.orderNumber} numberOfLines={1}>
            #{order.orderNumber}
          </Text>
          <View style={[styles.statusBadge, { backgroundColor: `${color}15` }]}>
            <Text style={[styles.statusText, { color }]}>
              {statusLabel(order.status)}
            </Text>
          </View>
        </View>

        <Text style={styles.storeName} numberOfLines={1}>
          {storeNames || "MOVO GO Store"}
        </Text>

        <Text style={styles.orderDate}>
          {new Date(order.createdAt).toLocaleDateString("en-PH", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
          {"  ·  "}
          {itemCount} {itemCount === 1 ? "item" : "items"}
        </Text>

        <View style={styles.orderBottomRow}>
          <Text style={styles.orderTotal}>{money(order.grandTotal)}</Text>
          <Ionicons name="chevron-forward" size={17} color={C.muted} />
        </View>
      </View>
    </Pressable>
  );
}

function InfoRow({
  icon,
  label,
  value,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.infoRow, !last && styles.infoBorder]}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={20} color={C.blue} />
      </View>
      <View style={styles.infoDetails}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  scrollContent: { paddingBottom: 35 },
  center: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: "center",
    justifyContent: "center",
  },

  hero: {
    backgroundColor: C.white,
    paddingTop: 48,
    paddingHorizontal: 22,
    paddingBottom: 20,
    borderBottomLeftRadius: 27,
    borderBottomRightRadius: 27,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: {
    color: C.navy,
    fontSize: 21,
    fontWeight: "900",
    letterSpacing: 2,
  },
  heroCaption: {
    color: C.muted,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: "800",
    marginTop: 4,
  },
  personalButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#F0F4F9",
  },
  personalButtonText: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
  },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 27,
    gap: 15,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 23,
    backgroundColor: C.orange,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#FFFFFF40",
  },
  avatarText: {
    color: C.navy,
    fontSize: 27,
    fontWeight: "900",
  },
  profileText: { flex: 1 },
  greeting: {
    color: C.muted,
    fontSize: 12,
  },
  customerName: {
    color: C.navy,
    fontSize: 21,
    fontWeight: "900",
    marginTop: 2,
  },
  memberBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 7,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: "#65D6A0",
  },
  memberText: {
    color: "#D5E3F2",
    fontSize: 10,
    fontWeight: "600",
  },
  heroStats: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    marginTop: 23,
    paddingTop: 17,
    borderTopWidth: 1,
    borderTopColor: "#FFFFFF25",
  },
  statItem: { alignItems: "center", flex: 1, gap: 4 },
  statNumber: { color: C.white, fontSize: 19, fontWeight: "900" },
  statLabel: { color: "#B9CBE0", fontSize: 10 },
  statDivider: {
    height: 30,
    width: 1,
    backgroundColor: "#FFFFFF30",
  },

  sectionHeader: {
    paddingHorizontal: 20,
    marginTop: 27,
    marginBottom: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: C.navy,
    fontSize: 18,
    fontWeight: "900",
  },
  sectionSubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 4,
  },
  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    padding: 8,
  },
  viewAllText: { color: C.blue, fontSize: 12, fontWeight: "800" },

  orderCard: {
    flexDirection: "row",
    backgroundColor: C.white,
    marginHorizontal: 17,
    marginBottom: 12,
    padding: 12,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.border,
    gap: 13,
  },
  orderImageWrap: {
    width: 94,
    height: 104,
    borderRadius: 13,
    overflow: "hidden",
    backgroundColor: "#EAF2FF",
  },
  orderImage: { width: "100%", height: "100%", resizeMode: "cover" },
  imagePlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF2FF",
  },
  itemCountBadge: {
    position: "absolute",
    right: 6,
    bottom: 6,
    backgroundColor: C.navy,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  itemCountText: { color: C.white, fontSize: 9, fontWeight: "900" },
  orderInfo: { flex: 1, justifyContent: "space-between" },
  orderTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 5,
  },
  orderNumber: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "900",
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusText: { fontSize: 9, fontWeight: "900" },
  storeName: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 7,
  },
  orderDate: { color: C.muted, fontSize: 10, marginTop: 5 },
  orderBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 7,
  },
  orderTotal: { color: C.blue, fontSize: 15, fontWeight: "900" },

  loadingCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 28,
    marginHorizontal: 17,
    alignItems: "center",
  },
  loadingText: { color: C.muted, fontSize: 11, marginTop: 10 },
  emptyCard: {
    backgroundColor: C.white,
    borderRadius: 18,
    padding: 25,
    marginHorizontal: 17,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  emptyIcon: {
    width: 65,
    height: 65,
    borderRadius: 22,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 10,
  },
  emptySubtitle: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 18,
    marginTop: 7,
  },
  shopButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.blue,
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 11,
    marginTop: 17,
  },
  shopButtonText: { color: C.white, fontSize: 11, fontWeight: "900" },
  retryButton: {
    marginTop: 13,
    paddingHorizontal: 18,
    paddingVertical: 9,
    backgroundColor: "#EAF2FF",
    borderRadius: 10,
  },
  retryText: { color: C.blue, fontSize: 11, fontWeight: "900" },

  shortcutsHeading: { marginHorizontal: 20, marginTop: 23, marginBottom: 12 },
  menuCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    marginHorizontal: 17,
    padding: 14,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  menuIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  menuDetails: { flex: 1 },
  menuTitle: { color: C.navy, fontSize: 12, fontWeight: "900" },
  menuSubtitle: { color: C.muted, fontSize: 10, marginTop: 4 },
  logoutButton: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
    height: 49,
    marginHorizontal: 17,
    marginTop: 20,
    backgroundColor: C.white,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#F2DADA",
  },
  logoutText: { color: C.red, fontSize: 12, fontWeight: "900" },
  footer: {
    textAlign: "center",
    color: C.muted,
    fontSize: 10,
    marginTop: 23,
  },

  guestContainer: {
    flex: 1,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  guestIcon: {
    width: 85,
    height: 85,
    borderRadius: 27,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },
  guestTitle: { color: C.navy, fontSize: 23, fontWeight: "900" },
  guestSubtitle: {
    color: C.muted,
    textAlign: "center",
    fontSize: 12,
    lineHeight: 20,
    marginTop: 10,
    marginBottom: 25,
  },
  primaryButton: {
    height: 52,
    width: "100%",
    backgroundColor: C.blue,
    borderRadius: 14,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },
  primaryButtonText: { color: C.white, fontSize: 13, fontWeight: "900" },
  registerButton: {
    height: 52,
    width: "100%",
    borderWidth: 1,
    borderColor: C.blue,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 12,
  },
  registerText: { color: C.blue, fontSize: 13, fontWeight: "900" },

  modalBackdrop: {
    flex: 1,
    backgroundColor: "#07182ECC",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: C.bg,
    borderTopLeftRadius: 27,
    borderTopRightRadius: 27,
    paddingHorizontal: 22,
    paddingTop: 12,
    paddingBottom: 35,
    alignItems: "center",
  },
  modalHandle: {
    width: 42,
    height: 5,
    borderRadius: 5,
    backgroundColor: "#CCD5E1",
    marginBottom: 22,
  },
  modalHeader: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: { color: C.navy, fontSize: 19, fontWeight: "900" },
  modalSubtitle: { color: C.muted, fontSize: 11, marginTop: 5 },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: C.white,
    justifyContent: "center",
    alignItems: "center",
  },
  modalAvatar: {
    width: 68,
    height: 68,
    borderRadius: 23,
    backgroundColor: C.orange,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 22,
  },
  modalAvatarText: { color: C.navy, fontSize: 25, fontWeight: "900" },
  modalName: {
    color: C.navy,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 10,
  },
  modalRole: { color: C.muted, fontSize: 11, marginTop: 4, marginBottom: 20 },
  personalInfoCard: {
    width: "100%",
    backgroundColor: C.white,
    borderRadius: 17,
    paddingHorizontal: 15,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 13,
    gap: 12,
  },
  infoBorder: { borderBottomWidth: 1, borderBottomColor: C.border },
  infoIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  infoDetails: { flex: 1 },
  infoLabel: { color: C.muted, fontSize: 10 },
  infoValue: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 4,
  },
  doneButton: {
    width: "100%",
    height: 49,
    borderRadius: 13,
    backgroundColor: C.navy,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
  },
  doneButtonText: { color: C.white, fontSize: 13, fontWeight: "900" },
  deleteAccountButton: {
    backgroundColor: "#FCEBEC",
    borderWidth: 1,
    borderColor: "#F3D1D1",
    marginTop: 12,
  },

  deleteAccountButtonText: {
    color: C.red,
    fontSize: 13,
    fontWeight: "800",
  },
});
