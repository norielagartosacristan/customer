import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";

import { useAuth } from "../../contexts/AuthContext";
import {
    getMerchantAccess,
    type MerchantAccess,
    type MerchantStore,
    type StaffStore,
} from "../../services/merchantAccessService";
import {
    calculateMerchantDashboardStats,
    type DashboardPeriod,
    type MerchantDashboardStats,
} from "../../services/merchantDashboardService";
import {
    getMerchantDashboardOrders,
    type MerchantOrder,
} from "../../services/merchantOrderService";

const C = {
  charcoal: "#292A25",
  gold: "#B69A62",
  goldLight: "#F3EDDF",
  ivory: "#F5F1E8",
  white: "#FFFFFF",
  muted: "#89877F",
  border: "#E9E4D9",
  green: "#43836A",
  red: "#C45B50",
  softGreen: "#EAF2EC",
  softRed: "#F8EBE8",
};

const PERIODS: { label: string; value: DashboardPeriod }[] = [
  { label: "Today", value: "TODAY" },
  { label: "This Week", value: "THIS_WEEK" },
  { label: "This Month", value: "THIS_MONTH" },
  { label: "All Time", value: "ALL_TIME" },
];

const EMPTY_STATS: MerchantDashboardStats = {
  totalOrders: 0,
  pending: 0,
  confirmed: 0,
  processing: 0,
  readyForPickup: 0,
  completed: 0,
  cancelled: 0,
  codCollected: 0,
};

function formatCurrency(value: number): string {
  return `₱${value.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function MetricCard({
  title,
  value,
  icon,
  accent = C.gold,
}: {
  title: string;
  value: string | number;
  icon: keyof typeof Ionicons.glyphMap;
  accent?: string;
}) {
  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricIcon, { backgroundColor: `${accent}18` }]}>
        <Ionicons name={icon} size={21} color={accent} />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricTitle}>{title}</Text>
    </View>
  );
}

export default function MerchantHomeScreen() {
  const { user } = useAuth();

  const [access, setAccess] = useState<MerchantAccess | null>(null);
  const [orders, setOrders] = useState<MerchantOrder[]>([]);
  const [period, setPeriod] = useState<DashboardPeriod>("TODAY");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [dashboardError, setDashboardError] = useState("");

  const loadData = useCallback(async () => {
    if (!user) {
      setAccess(null);
      setOrders([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setError("");
      setDashboardError("");

      const result = await getMerchantAccess(user);
      setAccess(result);

      if (result.mode === "NONE") {
        setOrders([]);
        return;
      }

      let eligibleStores: MerchantStore[] = [];
      let canViewOrders = false;

      if (result.mode === "OWNER") {
        eligibleStores = result.stores.filter(
          (store) => store.status === "ACTIVE",
        );
        canViewOrders = true;
      } else {
        const permittedEntries = result.stores.filter(
          (item) =>
            item.permissions.includes("ORDERS_VIEW") &&
            item.store.status === "ACTIVE",
        );

        eligibleStores = permittedEntries.map((item) => item.store);
        canViewOrders = eligibleStores.length > 0;
      }

      if (!canViewOrders || eligibleStores.length === 0) {
        setOrders([]);
        return;
      }

      try {
        const resultOrders = await getMerchantDashboardOrders(
          result.mode,
          eligibleStores.map((store) => store.id),
        );

        setOrders(resultOrders);
      } catch (err) {
        setOrders([]);
        setDashboardError(
          err instanceof Error
            ? err.message
            : "Unable to load dashboard statistics.",
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load merchant access.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadData();
    }, [loadData]),
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
  };

  const stores: MerchantStore[] =
    access?.mode === "OWNER"
      ? access.stores
      : access?.mode === "STAFF"
        ? access.stores.map((item) => item.store)
        : [];

  const isOwner = access?.mode === "OWNER";

  const staffCanViewOrders =
    access?.mode === "STAFF" &&
    access.stores.some(
      (item) =>
        item.permissions.includes("ORDERS_VIEW") &&
        item.store.status === "ACTIVE",
    );

  const showDashboard =
    isOwner || (access?.mode === "STAFF" && staffCanViewOrders);

  const activeStoreCount = stores.filter(
    (store) => store.status === "ACTIVE",
  ).length;

  const stats = showDashboard
    ? calculateMerchantDashboardStats(orders, period)
    : EMPTY_STATS;

  const handleStorePress = (store: MerchantStore) => {
    router.push(`/merchant/store/${store.id}` as never);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.gold} />
        <Text style={styles.loadingText}>Loading merchant workspace...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={42} color={C.muted} />
        <Text style={styles.errorTitle}>Unable to load Merchant Mode</Text>
        <Text style={styles.errorText}>{error}</Text>
        <Pressable style={styles.primaryButton} onPress={loadData}>
          <Text style={styles.primaryButtonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  if (!access || access.mode === "NONE") {
    return (
      <View style={styles.center}>
        <Ionicons name="storefront-outline" size={45} color={C.muted} />
        <Text style={styles.errorTitle}>No Merchant Access</Text>
        <Text style={styles.errorText}>
          Your account has no active merchant owner or staff access.
        </Text>
        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.replace("/(tabs)/account")}
        >
          <Text style={styles.secondaryButtonText}>Back to Account</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.brand}>MOVO</Text>
            <Text style={styles.caption}>MERCHANT WORKSPACE</Text>
          </View>

          <Pressable
            style={styles.closeButton}
            onPress={() => router.replace("/(tabs)/account")}
          >
            <Ionicons name="close" size={21} color="#333333" />
          </Pressable>
        </View>

        <View style={styles.headerContent}>
          <Text style={styles.heading}>
            {isOwner ? "Business Overview" : "Staff Workspace"}
          </Text>

          <Text style={styles.subheading}>
            {isOwner
              ? "Monitor your stores and daily operations."
              : "Manage your assigned store operations."}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={C.gold}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.summaryCard}>
          <View style={styles.summaryIcon}>
            <Ionicons
              name={isOwner ? "business-outline" : "people-outline"}
              size={25}
              color={C.gold}
            />
          </View>

          <View style={styles.summaryDetails}>
            <Text style={styles.summaryTitle}>
              {isOwner ? "Merchant Owner" : "Store Staff"}
            </Text>
            <Text style={styles.summarySubtitle}>
              {stores.length} {stores.length === 1 ? "store" : "stores"}{" "}
              available · {activeStoreCount} active
            </Text>
          </View>

          <View style={styles.countBadge}>
            <Text style={styles.countText}>{stores.length}</Text>
          </View>
        </View>

        {showDashboard && (
          <>
            <View style={styles.dashboardHeading}>
              <View>
                <Text style={styles.sectionTitle}>Order Performance</Text>
                <Text style={styles.sectionSubtitle}>
                  {isOwner
                    ? "Combined performance of your active stores"
                    : "Performance of your assigned stores"}
                </Text>
              </View>
              <Ionicons name="analytics-outline" size={23} color={C.gold} />
            </View>

            <View style={styles.periodContainer}>
              {PERIODS.map((item) => {
                const selected = period === item.value;

                return (
                  <Pressable
                    key={item.value}
                    style={[
                      styles.periodButton,
                      selected && styles.periodButtonActive,
                    ]}
                    onPress={() => setPeriod(item.value)}
                  >
                    <Text
                      style={[
                        styles.periodText,
                        selected && styles.periodTextActive,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {dashboardError ? (
              <View style={styles.dashboardError}>
                <Ionicons name="alert-circle-outline" size={20} color={C.red} />
                <Text style={styles.dashboardErrorText}>{dashboardError}</Text>
              </View>
            ) : (
              <>
                <View style={styles.metricGrid}>
                  <MetricCard
                    title="Total Orders"
                    value={stats.totalOrders}
                    icon="receipt-outline"
                  />
                  <MetricCard
                    title="Pending"
                    value={stats.pending}
                    icon="time-outline"
                    accent={C.gold}
                  />
                  <MetricCard
                    title="Confirmed"
                    value={stats.confirmed}
                    icon="checkmark-circle-outline"
                    accent={C.green}
                  />
                  <MetricCard
                    title="Processing"
                    value={stats.processing}
                    icon="sync-outline"
                    accent="#8B8066"
                  />
                  <MetricCard
                    title="Ready for Pickup"
                    value={stats.readyForPickup}
                    icon="bicycle-outline"
                    accent={C.gold}
                  />
                  <MetricCard
                    title="Completed"
                    value={stats.completed}
                    icon="checkmark-done-outline"
                    accent={C.green}
                  />
                  <MetricCard
                    title="Cancelled"
                    value={stats.cancelled}
                    icon="close-circle-outline"
                    accent={C.red}
                  />
                </View>

                <View style={styles.codCard}>
                  <View style={styles.codIcon}>
                    <Ionicons name="wallet-outline" size={25} color={C.gold} />
                  </View>
                  <View style={styles.codDetails}>
                    <Text style={styles.codLabel}>COD Collected</Text>
                    <Text style={styles.codAmount}>
                      {formatCurrency(stats.codCollected)}
                    </Text>
                    <Text style={styles.codCaption}>
                      Based on collected COD payment records
                    </Text>
                  </View>
                </View>
              </>
            )}
          </>
        )}

        {isOwner && (
          <Pressable
            style={styles.addStoreButton}
            onPress={() => router.push("/merchant/add-store" as never)}
          >
            <View style={styles.addStoreIcon}>
              <Ionicons name="add" size={23} color={C.white} />
            </View>

            <View style={styles.addStoreDetails}>
              <Text style={styles.addStoreTitle}>Add New Store</Text>
              <Text style={styles.addStoreSubtitle}>
                Register another business
              </Text>
            </View>

            <Ionicons name="arrow-forward-circle" size={25} color={C.gold} />
          </Pressable>
        )}

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Store List</Text>
          <Text style={styles.sectionSubtitle}>
            {isOwner ? "All your stores" : "Your active assignments"}
          </Text>
        </View>

        {stores.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="storefront-outline" size={38} color={C.muted} />
            <Text style={styles.emptyTitle}>No stores yet</Text>
            <Text style={styles.emptyText}>
              {isOwner
                ? "You have no store applications yet."
                : "You currently have no active store assignments."}
            </Text>
          </View>
        ) : (
          stores.map((store) => {
            const staffEntry: StaffStore | undefined =
              access.mode === "STAFF"
                ? access.stores.find((item) => item.store.id === store.id)
                : undefined;

            return (
              <Pressable
                key={store.id}
                style={styles.storeCard}
                onPress={() => handleStorePress(store)}
              >
                <View style={styles.storeIcon}>
                  <Ionicons
                    name="storefront-outline"
                    size={25}
                    color={C.gold}
                  />
                </View>

                <View style={styles.storeDetails}>
                  <Text style={styles.storeName} numberOfLines={1}>
                    {store.name}
                  </Text>
                  <Text style={styles.storeAddress} numberOfLines={2}>
                    {store.address || "No address available"}
                  </Text>

                  {isOwner ? (
                    <Text
                      style={[
                        styles.storeStatus,
                        store.status === "ACTIVE"
                          ? styles.activeStatus
                          : styles.pendingStatus,
                      ]}
                    >
                      {store.status || "Status unavailable"}
                    </Text>
                  ) : (
                    <Text style={styles.storeStatus}>
                      {staffEntry?.permissions.length || 0} assigned permissions
                    </Text>
                  )}
                </View>

                <Ionicons name="chevron-forward" size={20} color={C.muted} />
              </Pressable>
            );
          })
        )}

        <View style={styles.noteCard}>
          <Ionicons name="shield-checkmark-outline" size={20} color={C.gold} />
          <Text style={styles.noteText}>
            Store access and permissions are verified by the MOVO server.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.ivory,
  },
  center: {
    flex: 1,
    backgroundColor: C.ivory,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },
  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: "#EEEEEE",
  },

  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  brand: {
    fontSize: 25,
    fontWeight: "800",
    letterSpacing: 1.2,
    color: "#252525",
  },

  caption: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 2,
    color: "#929292",
    marginTop: 4,
  },

  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#F4F4F4",
    alignItems: "center",
    justifyContent: "center",
  },

  headerContent: {
    marginTop: 30,
  },

  heading: {
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: -0.7,
    color: "#252525",
  },

  subheading: {
    fontSize: 14,
    lineHeight: 21,
    color: "#777777",
    marginTop: 7,
  },
  content: {
    padding: 17,
    paddingBottom: 35,
  },
  summaryCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    padding: 16,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.border,
  },
  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: C.goldLight,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryDetails: {
    flex: 1,
    marginLeft: 12,
  },
  summaryTitle: {
    color: C.charcoal,
    fontSize: 14,
    fontWeight: "900",
  },
  summarySubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 4,
  },
  countBadge: {
    backgroundColor: C.goldLight,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  countText: {
    color: C.gold,
    fontSize: 13,
    fontWeight: "900",
  },
  dashboardHeading: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 27,
    marginBottom: 13,
  },
  sectionHeading: {
    marginTop: 25,
    marginBottom: 13,
  },
  sectionTitle: {
    color: C.charcoal,
    fontSize: 17,
    fontWeight: "900",
  },
  sectionSubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 4,
  },
  periodContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 15,
  },
  periodButton: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  periodButtonActive: {
    backgroundColor: C.charcoal,
    borderColor: C.charcoal,
  },
  periodText: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
  },
  periodTextActive: {
    color: C.white,
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    columnGap: 0,
  },
  metricCard: {
    width: "31.5%",
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#EEEEEE",
    padding: 10,
    minHeight: 100,
  },
  metricIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  metricValue: {
    color: C.charcoal,
    fontSize: 23,
    fontWeight: "900",
    marginTop: 10,
  },
  metricTitle: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 3,
  },
  codCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.charcoal,
    borderRadius: 17,
    padding: 17,
    marginTop: 12,
  },
  codIcon: {
    width: 47,
    height: 47,
    borderRadius: 14,
    backgroundColor: "#FFFFFF15",
    alignItems: "center",
    justifyContent: "center",
  },
  codDetails: {
    flex: 1,
    marginLeft: 13,
  },
  codLabel: {
    color: "#D3D0C6",
    fontSize: 11,
    fontWeight: "700",
  },
  codAmount: {
    color: C.white,
    fontSize: 23,
    fontWeight: "900",
    marginTop: 4,
  },
  codCaption: {
    color: "#BDB9AE",
    fontSize: 9,
    marginTop: 4,
  },
  dashboardError: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: C.softRed,
    padding: 14,
    borderRadius: 13,
  },
  dashboardErrorText: {
    flex: 1,
    color: C.red,
    fontSize: 11,
  },
  addStoreButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.goldLight,
    borderWidth: 1,
    borderColor: "#D8C69F",
    borderRadius: 16,
    padding: 15,
    marginTop: 18,
    gap: 12,
  },
  addStoreIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: C.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  addStoreDetails: {
    flex: 1,
  },
  addStoreTitle: {
    color: C.charcoal,
    fontSize: 13,
    fontWeight: "900",
  },
  addStoreSubtitle: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
  },
  storeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  storeIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: C.goldLight,
    alignItems: "center",
    justifyContent: "center",
  },
  storeDetails: {
    flex: 1,
  },
  storeName: {
    color: C.charcoal,
    fontSize: 13,
    fontWeight: "900",
  },
  storeAddress: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 5,
  },
  storeStatus: {
    fontSize: 10,
    fontWeight: "800",
    marginTop: 7,
  },
  activeStatus: {
    color: C.green,
  },
  pendingStatus: {
    color: C.gold,
  },
  emptyCard: {
    backgroundColor: C.white,
    borderRadius: 17,
    padding: 25,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
  },
  emptyTitle: {
    color: C.charcoal,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 12,
  },
  emptyText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 18,
    marginTop: 6,
  },
  noteCard: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: C.goldLight,
    padding: 14,
    borderRadius: 13,
    marginTop: 17,
  },
  noteText: {
    flex: 1,
    color: C.charcoal,
    fontSize: 10,
    lineHeight: 17,
  },
  loadingText: {
    color: C.muted,
    fontSize: 12,
    marginTop: 12,
  },
  errorTitle: {
    color: C.charcoal,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 14,
  },
  errorText: {
    color: C.muted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 8,
    marginBottom: 18,
  },
  primaryButton: {
    backgroundColor: C.gold,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "900",
  },
  secondaryButton: {
    backgroundColor: C.white,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  secondaryButtonText: {
    color: C.charcoal,
    fontSize: 12,
    fontWeight: "800",
  },
});
