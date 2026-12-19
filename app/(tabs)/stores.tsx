import { useAuth } from "@/contexts/AuthContext";
import { Address, getAddresses } from "@/services/addressService";
import { API_URL } from "@/services/api";
import { getStores, Store } from "@/services/storeService";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const COLORS = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  background: "#F5F8FC",
  white: "#FFFFFF",
  text: "#24364B",
  muted: "#8492A6",
  border: "#E7EDF5",
};

const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

function getImageUrl(path?: string | null) {
  if (!path) return null;
  if (path.startsWith("http")) return path;

  return `${API_ORIGIN}${path.startsWith("/") ? "" : "/"}${path}`;
}

export default function StoresScreen() {
  const { user } = useAuth();

  const [stores, setStores] = useState<Store[]>([]);
  const [deliveryAddress, setDeliveryAddress] = useState<Address | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadStores = useCallback(
    async (refresh = false) => {
      try {
        if (refresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError("");

        if (!user) {
          setDeliveryAddress(null);
          setStores([]);
          return;
        }

        const addresses = await getAddresses();
        const selectedAddress =
          addresses.find((address) => address.isDefault) ??
          addresses[0] ??
          null;

        setDeliveryAddress(selectedAddress);

        if (!selectedAddress) {
          setStores([]);
          return;
        }

        const result = await getStores(selectedAddress.id);
        setStores(result);
      } catch (err) {
        setStores([]);
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load stores. Please try again.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      void loadStores();
    }, [loadStores]),
  );

  const filteredStores = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return stores;

    return stores.filter((store) =>
      [store.name, store.address, store.description]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [stores, search]);

  const openStore = (store: Store) => {
    router.push({
      pathname: "/(tabs)/store/[id]",
      params: { id: store.id },
    });
  };

  const renderStore = ({ item }: { item: Store }) => {
    const imageUrl = getImageUrl(item.coverImage || item.logo);

    return (
      <Pressable style={styles.storeCard} onPress={() => openStore(item)}>
        <View style={styles.imageContainer}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.storeImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons
                name="storefront-outline"
                size={45}
                color={COLORS.blue}
              />
            </View>
          )}

          <View style={styles.imageBadge}>
            <Text style={styles.imageBadgeText}>LOCAL STORE</Text>
          </View>
        </View>

        <View style={styles.storeInfo}>
          <Text style={styles.storeName} numberOfLines={2}>
            {item.name}
          </Text>

          <View style={styles.addressRow}>
            <Ionicons name="location-outline" size={14} color={COLORS.muted} />
            <Text style={styles.addressText} numberOfLines={2}>
              {item.address || "Ragay, Camarines Sur"}
            </Text>
          </View>

          {item.description ? (
            <Text style={styles.description} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}

          <View style={styles.cardFooter}>
            <Text style={styles.shopText}>Shop Now</Text>
            <View style={styles.arrowButton}>
              <Ionicons name="arrow-forward" size={17} color={COLORS.white} />
            </View>
          </View>
        </View>
      </Pressable>
    );
  };

  const ListHeader = (
    <View>
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.brandContainer}>
            <Ionicons name="storefront" size={22} color={COLORS.white} />
            <Text style={styles.brand}>MOVO GO</Text>
          </View>

          <View style={styles.locationBadge}>
            <Ionicons name="location" size={13} color={COLORS.white} />
            <Text style={styles.locationBadgeText}>
              {deliveryAddress?.barangay?.municipality?.name ??
                "Select location"}
            </Text>
          </View>
        </View>

        <Text style={styles.heroTitle}>Discover Local Stores</Text>

        <Text style={styles.heroSubtitle}>
          Find what you need from businesses around your community.
        </Text>

        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={COLORS.muted} />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search stores..."
            placeholderTextColor={COLORS.muted}
            style={styles.searchInput}
            returnKeyType="search"
          />

          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={20} color={COLORS.muted} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.sectionHeader}></View>

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Stores Near You</Text>
          <Text style={styles.sectionSubtitle}>
            {deliveryAddress
              ? `Explore businesses in ${deliveryAddress.barangay?.municipality?.name ?? "your area"}`
              : "Select a delivery address to see available stores."}
          </Text>
        </View>

        <View style={styles.countBadge}>
          <Text style={styles.countText}>{filteredStores.length} Stores</Text>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={loading || error ? [] : filteredStores}
        renderItem={renderStore}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.storeRow}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={ListHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadStores(true)}
            tintColor={COLORS.blue}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            {loading ? (
              <>
                <ActivityIndicator size="large" color={COLORS.blue} />
                <Text style={styles.stateText}>Loading local stores...</Text>
              </>
            ) : error ? (
              <>
                <Ionicons
                  name="cloud-offline-outline"
                  size={48}
                  color={COLORS.muted}
                />
                <Text style={styles.stateTitle}>Unable to load stores</Text>
                <Text style={styles.stateText}>{error}</Text>

                <Pressable
                  style={styles.retryButton}
                  onPress={() => loadStores()}
                >
                  <Text style={styles.retryText}>Try Again</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Ionicons
                  name="storefront-outline"
                  size={48}
                  color={COLORS.muted}
                />
                <Text style={styles.stateTitle}>
                  {search
                    ? "No matching stores"
                    : !deliveryAddress
                      ? "Select a delivery address"
                      : "No stores available in your delivery area"}
                </Text>
                <Text style={styles.stateText}>
                  {search
                    ? "Try searching another store name."
                    : !deliveryAddress
                      ? "Please add a delivery address to browse local stores."
                      : "There are currently no active stores in your selected municipality."}
                </Text>
              </>
            )}
          </View>
        }
        ListFooterComponent={
          filteredStores.length > 0 ? (
            <View style={styles.footer}>
              <Ionicons name="heart" size={15} color={COLORS.orange} />
              <Text style={styles.footerText}>
                Supporting local businesses in your community
              </Text>
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

function getCategoryIcon(category: string): keyof typeof Ionicons.glyphMap {
  switch (category.toLowerCase()) {
    case "food & beverages":
      return "fast-food-outline";
    case "electronics":
      return "phone-portrait-outline";
    case "fruits & vegetables":
      return "nutrition-outline";
    case "personal care":
      return "heart-outline";
    default:
      return "grid-outline";
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    paddingBottom: 25,
  },
  hero: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 25,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  brandContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  brand: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 1,
  },
  locationBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#FFFFFF20",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  locationBadgeText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  heroTitle: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "900",
  },
  heroSubtitle: {
    color: "#D5E2F3",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
    maxWidth: 290,
  },
  searchContainer: {
    height: 49,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    gap: 10,
    marginTop: 20,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 23,
    paddingBottom: 15,
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: "900",
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },
  countBadge: {
    backgroundColor: "#E7F0FF",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  countText: {
    color: COLORS.blue,
    fontSize: 11,
    fontWeight: "800",
  },
  storeRow: {
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  storeCard: {
    width: "48.5%",
    backgroundColor: COLORS.white,
    borderRadius: 15,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
  },
  imageContainer: {
    height: 125,
    backgroundColor: "#EAF2FF",
  },
  storeImage: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  imageBadge: {
    position: "absolute",
    top: 9,
    left: 9,
    backgroundColor: COLORS.navy,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  imageBadgeText: {
    color: COLORS.white,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  storeInfo: {
    padding: 11,
  },
  storeName: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: "900",
    minHeight: 38,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
    marginTop: 8,
    minHeight: 34,
  },
  addressText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    flex: 1,
  },
  description: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 7,
    minHeight: 32,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  shopText: {
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: "900",
  },
  arrowButton: {
    width: 31,
    height: 31,
    borderRadius: 16,
    backgroundColor: COLORS.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingVertical: 55,
    gap: 12,
  },
  stateTitle: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: "900",
    textAlign: "center",
  },
  stateText: {
    color: COLORS.muted,
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  retryButton: {
    backgroundColor: COLORS.blue,
    paddingHorizontal: 23,
    paddingVertical: 11,
    borderRadius: 9,
    marginTop: 5,
  },
  retryText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingTop: 20,
    paddingBottom: 10,
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 11,
  },
  categorySection: {
    paddingTop: 20,
  },

  categoryHeading: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: "900",
    paddingHorizontal: 16,
    marginBottom: 13,
  },

  categoryList: {
    paddingHorizontal: 16,
    gap: 18,
    paddingBottom: 5,
  },

  categoryItem: {
    width: 75,
    alignItems: "center",
    gap: 7,
  },

  categoryItemActive: {
    opacity: 1,
  },

  categoryIcon: {
    width: 55,
    height: 55,
    borderRadius: 18,
    backgroundColor: "#E7F0FF",
    alignItems: "center",
    justifyContent: "center",
  },

  categoryIconActive: {
    backgroundColor: COLORS.blue,
  },

  categoryText: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
    minHeight: 28,
  },

  categoryTextActive: {
    color: COLORS.blue,
    fontWeight: "900",
  },
});
