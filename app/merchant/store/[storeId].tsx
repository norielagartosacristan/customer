import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "../../../contexts/AuthContext";
import {
  getMerchantAccess,
  type MerchantAccess,
  type MerchantStore,
} from "../../../services/merchantAccessService";

const C = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  bg: "#F5F8FC",
  muted: "#8492A6",
  border: "#E7EDF5",
};

type Feature = {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  permission?: string;
  ownerOnly?: boolean;
  route?: string;
};

const FEATURES: Feature[] = [
  {
    title: "Products",
    description: "Add, edit and manage store products.",
    icon: "cube-outline",
    permission: "PRODUCTS_VIEW",
    route: "products",
  },
  {
    title: "Orders",
    description: "View and process customer orders.",
    icon: "receipt-outline",
    permission: "ORDERS_VIEW",
    route: "orders",
  },
  {
    title: "Inventory",
    description: "Manage stock and inventory records.",
    icon: "layers-outline",
    permission: "INVENTORY_VIEW",
    route: "inventory",
  },
  {
    title: "Staff Management",
    description: "Manage store staff and permissions.",
    icon: "people-outline",
    ownerOnly: true,
    route: "staff",
  },
];

export default function MerchantStoreScreen() {
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const { user } = useAuth();

  const [access, setAccess] = useState<MerchantAccess | null>(null);
  const [store, setStore] = useState<MerchantStore | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStoreAccess = useCallback(async () => {
    if (!user || !storeId) {
      setError("Store information is unavailable.");
      setLoading(false);
      return;
    }

    try {
      setError("");

      const result = await getMerchantAccess(user);

      if (result.mode === "OWNER") {
        const selectedStore = result.stores.find((item) => item.id === storeId);

        if (!selectedStore) {
          throw new Error("You do not have access to this store.");
        }

        setStore(selectedStore);
      } else if (result.mode === "STAFF") {
        const membership = result.stores.find(
          (item) => item.store.id === storeId,
        );

        if (!membership) {
          throw new Error("You are not assigned to this store.");
        }

        setStore(membership.store);
      } else {
        throw new Error("You do not have merchant access.");
      }

      setAccess(result);
    } catch (err) {
      setAccess(null);
      setStore(null);
      setError(
        err instanceof Error ? err.message : "Unable to verify store access.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, storeId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadStoreAccess();
    }, [loadStoreAccess]),
  );

  const isOwner = access?.mode === "OWNER";

  const permissions =
    access?.mode === "STAFF"
      ? (access.stores.find((item) => item.store.id === storeId)?.permissions ??
        [])
      : [];

  const canAccessFeature = (feature: Feature) => {
    if (isOwner) return true;
    if (feature.ownerOnly) return false;
    if (!feature.permission) return false;

    return permissions.includes(feature.permission);
  };

  const openFeature = (feature: Feature) => {
    if (!feature.route || !storeId) return;

    if (!canAccessFeature(feature)) return;

    router.push(`/merchant/store/${storeId}/${feature.route}` as never);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={styles.muted}>Verifying store access...</Text>
      </View>
    );
  }

  if (error || !store || !access) {
    return (
      <View style={styles.center}>
        <Ionicons name="shield-outline" size={44} color={C.muted} />
        <Text style={styles.errorTitle}>Store Access Unavailable</Text>
        <Text style={styles.errorText}>
          {error || "Unable to verify store access."}
        </Text>
        <Pressable
          style={styles.primaryButton}
          onPress={() => router.replace("/merchant")}
        >
          <Text style={styles.primaryButtonText}>Back to Merchant Home</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={21} color={C.white} />
          </Pressable>

          <Text style={styles.headerCaption}>MOVO MERCHANT</Text>

          <View style={{ width: 40 }} />
        </View>

        <Text style={styles.heading} numberOfLines={2}>
          {store.name}
        </Text>

        <Text style={styles.subheading}>
          {isOwner ? "Merchant Owner" : "Store Staff"} Workspace
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.storeCard}>
          <View style={styles.storeIcon}>
            <Ionicons name="storefront-outline" size={26} color={C.blue} />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.storeName}>{store.name}</Text>
            <Text style={styles.storeAddress}>
              {store.address || "No address available"}
            </Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Store Operations</Text>
          <Text style={styles.sectionSubtitle}>
            Select a feature to manage this store.
          </Text>
        </View>

        {FEATURES.filter(canAccessFeature).map((feature) => (
          <Pressable
            key={feature.title}
            style={styles.featureCard}
            onPress={() => openFeature(feature)}
          >
            <View style={styles.featureIcon}>
              <Ionicons name={feature.icon} size={25} color={C.blue} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.featureTitle}>{feature.title}</Text>
              <Text style={styles.featureDescription}>
                {feature.description}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={20} color={C.muted} />
          </Pressable>
        ))}

        {!isOwner && (
          <View style={styles.permissionNote}>
            <Ionicons
              name="shield-checkmark-outline"
              size={19}
              color={C.blue}
            />
            <Text style={styles.permissionText}>
              Features shown here depend on your assigned store permissions. The
              MOVO server independently verifies every operation.
            </Text>
          </View>
        )}
      </ScrollView>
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
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 27,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F0F4F9",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCaption: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
  heading: {
    color: C.navy,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 26,
  },
  subheading: {
    color: C.muted,
    fontSize: 12,
    marginTop: 7,
  },
  content: {
    padding: 17,
    paddingBottom: 35,
  },
  storeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderRadius: 17,
    padding: 15,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  storeIcon: {
    width: 49,
    height: 49,
    borderRadius: 14,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  storeName: {
    color: C.navy,
    fontSize: 14,
    fontWeight: "900",
  },
  storeAddress: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
  },
  sectionHeader: {
    marginTop: 26,
    marginBottom: 14,
  },
  sectionTitle: {
    color: C.navy,
    fontSize: 18,
    fontWeight: "900",
  },
  sectionSubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5,
  },
  featureCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 15,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: C.border,
    gap: 12,
  },
  featureIcon: {
    width: 47,
    height: 47,
    borderRadius: 14,
    backgroundColor: "#EAF2FF",
    justifyContent: "center",
    alignItems: "center",
  },
  featureTitle: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "900",
  },
  featureDescription: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
    lineHeight: 15,
  },
  permissionNote: {
    flexDirection: "row",
    gap: 9,
    backgroundColor: "#EAF2FF",
    borderRadius: 13,
    padding: 13,
    marginTop: 12,
  },
  permissionText: {
    flex: 1,
    color: C.navy,
    fontSize: 10,
    lineHeight: 17,
  },
  muted: {
    color: C.muted,
    marginTop: 12,
    fontSize: 12,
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
});
