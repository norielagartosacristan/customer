import { useAuth } from "@/contexts/AuthContext";
import { getAddresses } from "@/services/addressService";
import { API_URL } from "@/services/api";
import { getProducts, Product } from "@/services/productService";
import { getStores, Store } from "@/services/storeService";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const COLORS = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#F5F8FC",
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

function formatPrice(price: number | string) {
  return `₱${Number(price).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
export default function StoreDetailsScreen() {
  const params = useLocalSearchParams();
  const { user } = useAuth();

  console.log("STORE ROUTE MOUNTED:", params);

  const { id } = params as { id?: string };
  //const { id } = useLocalSearchParams<{ id: string }>();
  console.log("STORE PAGE OPENED - ID:", id);

  const [store, setStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStore = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      if (!user) {
        setStore(null);
        setProducts([]);
        setError("Please sign in to browse stores.");
        return;
      }

      const addresses = await getAddresses();
      const selectedAddress =
        addresses.find((address) => address.isDefault) ?? addresses[0] ?? null;

      if (!selectedAddress) {
        setStore(null);
        setProducts([]);
        setError("Please select a delivery address first.");
        return;
      }

      if (!id) {
        setStore(null);
        setProducts([]);
        setError("Invalid store.");
        return;
      }

      const [storesResult, productsResult] = await Promise.all([
        getStores(selectedAddress.id),
        getProducts(selectedAddress.id),
      ]);

      const selectedStore = storesResult.find((item) => item.id === id);

      if (!selectedStore) {
        setError("This store is not available in your selected delivery area.");
        setStore(null);
        setProducts([]);
        return;
      }

      setStore(selectedStore);
      setProducts(productsResult.filter((product) => product.storeId === id));
    } catch (err) {
      setStore(null);
      setProducts([]);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load store information.",
      );
    } finally {
      setLoading(false);
    }
  }, [id, user]);

  useFocusEffect(
    useCallback(() => {
      void loadStore();
    }, [loadStore]),
  );

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const matchesSearch =
        !query ||
        `${product.name} ${product.category || ""}`
          .toLowerCase()
          .includes(query);

      return matchesSearch && product.stock > 0;
    });
  }, [products, search]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.stateText}>Loading store...</Text>
      </View>
    );
  }

  if (error || !store) {
    return (
      <View style={styles.center}>
        <Ionicons name="storefront-outline" size={55} color={COLORS.muted} />
        <Text style={styles.stateTitle}>Store unavailable</Text>
        <Text style={styles.stateText}>{error || "Store not found."}</Text>

        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const coverImage = getImageUrl(store.coverImage || store.logo);
  const logoImage = getImageUrl(store.logo);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.topBar}>
        <Pressable style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
        </Pressable>

        <Text style={styles.topBarTitle}>Store</Text>

        <Pressable
          style={styles.iconButton}
          onPress={() => router.push("/(tabs)/cart")}
        >
          <Ionicons name="cart-outline" size={23} color="#FFFFFF" />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.coverContainer}>
          {coverImage ? (
            <Image
              source={{ uri: coverImage }}
              style={styles.coverImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.coverPlaceholder}>
              <Ionicons
                name="storefront-outline"
                size={65}
                color={COLORS.blue}
              />
            </View>
          )}
        </View>

        <View style={styles.storeHeader}>
          <View style={styles.storeIdentity}>
            <View style={styles.logoContainer}>
              {logoImage ? (
                <Image
                  source={{ uri: logoImage }}
                  style={styles.logo}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons name="storefront" size={30} color={COLORS.blue} />
              )}
            </View>

            <View style={styles.storeTitleContainer}>
              <Text style={styles.storeName}>{store.name}</Text>
              <Text style={styles.storeAddress}>
                <Ionicons
                  name="location-outline"
                  size={13}
                  color={COLORS.muted}
                />{" "}
                {store.address || "Ragay, Camarines Sur"}
              </Text>
            </View>
          </View>

          {store.description ? (
            <Text style={styles.storeDescription}>{store.description}</Text>
          ) : null}

          <View style={styles.storeStats}>
            <View style={styles.statItem}>
              <Ionicons name="cube-outline" size={17} color={COLORS.blue} />
              <Text style={styles.statText}>{products.length} Products</Text>
            </View>
          </View>
        </View>

        <View style={styles.catalogSection}>
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Shop Products</Text>
              <Text style={styles.sectionSubtitle}>
                Products from {store.name}
              </Text>
            </View>
          </View>

          <View style={styles.searchContainer}>
            <Ionicons name="search" size={20} color={COLORS.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search in this store..."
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

          {filteredProducts.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={45} color={COLORS.muted} />
              <Text style={styles.stateTitle}>
                {search ? "No matching products" : "No products available"}
              </Text>
              <Text style={styles.stateText}>
                {search
                  ? "Try another search term."
                  : "This store has no available products yet."}
              </Text>
            </View>
          ) : (
            <View style={styles.productGrid}>
              {filteredProducts.map((product) => {
                const imageUrl = getImageUrl(product.image);

                return (
                  <Pressable
                    key={product.id}
                    style={styles.productCard}
                    onPress={() =>
                      router.push({
                        pathname: "/product/[id]",
                        params: { id: product.id },
                      })
                    }
                  >
                    <View style={styles.productImageContainer}>
                      {imageUrl ? (
                        <Image
                          source={{ uri: imageUrl }}
                          style={styles.productImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.imagePlaceholder}>
                          <Ionicons
                            name="image-outline"
                            size={35}
                            color={COLORS.blue}
                          />
                        </View>
                      )}
                    </View>

                    <View style={styles.productInfo}>
                      {product.category ? (
                        <Text style={styles.category} numberOfLines={1}>
                          {product.category}
                        </Text>
                      ) : null}

                      <Text style={styles.productName} numberOfLines={2}>
                        {product.name}
                      </Text>

                      <Text style={styles.productPrice}>
                        {formatPrice(product.price)}
                      </Text>

                      <Text style={styles.productStock}>
                        {product.stock} available
                      </Text>

                      <View style={styles.viewProductButton}>
                        <Text style={styles.viewProductText}>View Product</Text>
                        <Ionicons
                          name="arrow-forward"
                          size={14}
                          color="#FFFFFF"
                        />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>MOVO GO • Shop Local</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
    backgroundColor: COLORS.white,
    gap: 12,
  },
  topBar: {
    height: 58,
    backgroundColor: COLORS.navy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  topBarTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "900",
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    paddingBottom: 25,
  },
  coverContainer: {
    height: 190,
    backgroundColor: "#EAF2FF",
  },
  coverImage: {
    width: "100%",
    height: "100%",
  },
  coverPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  storeHeader: {
    padding: 18,
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  storeIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logoContainer: {
    width: 62,
    height: 62,
    borderRadius: 15,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: {
    width: "100%",
    height: "100%",
  },
  storeTitleContainer: {
    flex: 1,
  },
  storeName: {
    color: COLORS.navy,
    fontSize: 20,
    fontWeight: "900",
  },
  storeAddress: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 5,
  },
  storeDescription: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 14,
  },
  storeStats: {
    flexDirection: "row",
    marginTop: 14,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
  },
  catalogSection: {
    paddingHorizontal: 16,
    paddingTop: 22,
  },
  sectionHeader: {
    marginBottom: 14,
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: 21,
    fontWeight: "900",
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },
  searchContainer: {
    height: 48,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    gap: 9,
    marginBottom: 17,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 13,
  },
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  productCard: {
    width: "48.5%",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  productImageContainer: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#EAF2FF",
  },
  productImage: {
    width: "100%",
    height: "100%",
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  productInfo: {
    padding: 10,
  },
  category: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "700",
    marginBottom: 5,
  },
  productName: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: "800",
    minHeight: 35,
  },
  productPrice: {
    color: COLORS.blue,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 7,
  },
  productStock: {
    color: "#267A4B",
    fontSize: 10,
    fontWeight: "700",
    marginTop: 5,
  },
  viewProductButton: {
    minHeight: 34,
    backgroundColor: COLORS.blue,
    borderRadius: 8,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  viewProductText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 45,
    gap: 10,
  },
  stateTitle: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: "900",
    textAlign: "center",
  },
  stateText: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: "center",
  },
  backButton: {
    backgroundColor: COLORS.blue,
    paddingHorizontal: 25,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  backButtonText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  footer: {
    alignItems: "center",
    paddingVertical: 25,
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 11,
  },
});
