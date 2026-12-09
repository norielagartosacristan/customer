import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { API_URL } from "@/services/api";
import { addCartItem } from "@/services/cartService";
import { getProducts, Product } from "@/services/productService";
import { getStores, Store } from "@/services/storeService";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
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

function formatPrice(price: number) {
  return `₱${Number(price).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function HomeScreen() {
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [productsError, setProductsError] = useState("");
  const { user } = useAuth();
  const { refreshCartCount } = useCart();
  const [addingProductId, setAddingProductId] = useState<string | null>(null);

  const loadStores = useCallback(async () => {
    try {
      setError("");
      const result = await getStores();
      setStores(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load stores.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      setProductsError("");
      const result = await getProducts();
      setProducts(result);
    } catch (err) {
      setProductsError(
        err instanceof Error ? err.message : "Unable to load products.",
      );
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStores();
    loadProducts();
  }, [loadStores, loadProducts]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    const availableProducts = products.filter((product) => product.stock > 0);

    if (!query) return availableProducts;

    return availableProducts.filter((product) =>
      `${product.name} ${product.category || ""} ${product.storeName}`
        .toLowerCase()
        .includes(query),
    );
  }, [products, search]);

  const filteredStores = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return stores;

    return stores.filter((store) =>
      `${store.name} ${store.address || ""}`.toLowerCase().includes(query),
    );
  }, [stores, search]);

  const onRefresh = () => {
    setRefreshing(true);
    loadStores();
    loadProducts();
  };

  const handleAddToCart = async (productId: string, buyNow = false) => {
    if (!user) {
      Alert.alert(
        "Sign in required",
        "Please sign in to add products to your cart.",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Sign In",
            onPress: () => router.push("/login"),
          },
        ],
      );
      return;
    }

    try {
      setAddingProductId(productId);

      await addCartItem(productId, 1);
      await refreshCartCount();

      if (buyNow) {
        router.push("/(tabs)/cart");
      } else {
        Alert.alert("Added to Cart", "Product added successfully.");
      }
    } catch (err) {
      Alert.alert(
        "Unable to Add Product",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setAddingProductId(null);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.blue}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.brand}>
                MOVO <Text style={styles.brandAccent}>GO</Text>
              </Text>
              <Text style={styles.tagline}>Your town. Delivered.</Text>
            </View>

            <View style={styles.locationIcon}>
              <Ionicons name="location" size={23} color="#FFFFFF" />
            </View>
          </View>

          <View style={styles.locationSection}>
            <Text style={styles.locationLabel}>YOUR DELIVERY LOCATION</Text>
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={18} color="#FFFFFF" />
              <Text style={styles.locationText}>Ragay, Camarines Sur</Text>
              <Ionicons name="chevron-down" size={17} color="#FFFFFF" />
            </View>
          </View>

          <View style={styles.searchContainer}>
            <Ionicons name="search" size={21} color={COLORS.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search products or stores..."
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

        <View style={styles.content}>
          <View style={styles.welcomeCard}>
            <View style={styles.welcomeTextContainer}>
              <Text style={styles.welcomeEyebrow}>WELCOME TO MOVO GO</Text>
              <Text style={styles.welcomeTitle}>
                Local favorites,{"\n"}delivered to you.
              </Text>
              <Text style={styles.welcomeSubtitle}>
                Discover products from your local stores.
              </Text>
            </View>
            <Ionicons name="bicycle" size={65} color={COLORS.orange} />
          </View>

          {/* PRODUCTS */}
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Discover Products</Text>
              <Text style={styles.sectionSubtitle}>
                Shop local products in Ragay
              </Text>
            </View>
            <View style={styles.storeCount}>
              <Text style={styles.storeCountText}>
                {products.length} PRODUCTS
              </Text>
            </View>
          </View>

          {productsLoading ? (
            <View style={styles.stateContainer}>
              <ActivityIndicator size="large" color={COLORS.blue} />
              <Text style={styles.stateText}>Loading products...</Text>
            </View>
          ) : productsError ? (
            <View style={styles.stateContainer}>
              <Ionicons
                name="cloud-offline-outline"
                size={42}
                color={COLORS.muted}
              />
              <Text style={styles.stateTitle}>Unable to load products</Text>
              <Text style={styles.stateText}>{productsError}</Text>
              <Text style={styles.retryText} onPress={loadProducts}>
                Try again
              </Text>
            </View>
          ) : filteredProducts.length === 0 ? (
            <View style={styles.stateContainer}>
              <Ionicons name="cube-outline" size={42} color={COLORS.muted} />
              <Text style={styles.stateTitle}>No products found</Text>
              <Text style={styles.stateText}>Try another search term.</Text>
            </View>
          ) : (
            <View style={styles.productGrid}>
              {filteredProducts.map((product) => {
                const imageUrl = getImageUrl(product.image);
                const isAdding = addingProductId === product.id;
                const isOutOfStock = product.stock <= 0;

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
                        <View style={styles.productPlaceholder}>
                          <Ionicons
                            name="image-outline"
                            size={38}
                            color={COLORS.blue}
                          />
                        </View>
                      )}
                    </View>

                    <View style={styles.productInfo}>
                      <Text style={styles.productName} numberOfLines={2}>
                        {product.name}
                      </Text>

                      <Text style={styles.productPrice}>
                        {formatPrice(product.price)}
                      </Text>

                      <Text style={styles.productStore} numberOfLines={1}>
                        {product.storeName}
                      </Text>

                      <Text style={styles.productStock}>
                        {product.stock} available
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* STORES */}
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Stores Near You</Text>
              <Text style={styles.sectionSubtitle}>
                Discover local businesses in Ragay
              </Text>
            </View>
            <View style={styles.storeCount}>
              <Text style={styles.storeCountText}>{stores.length} STORES</Text>
            </View>
          </View>

          {loading ? (
            <View style={styles.stateContainer}>
              <ActivityIndicator size="large" color={COLORS.blue} />
              <Text style={styles.stateText}>Loading stores...</Text>
            </View>
          ) : error ? (
            <View style={styles.stateContainer}>
              <Ionicons
                name="cloud-offline-outline"
                size={42}
                color={COLORS.muted}
              />
              <Text style={styles.stateTitle}>Unable to load stores</Text>
              <Text style={styles.stateText}>{error}</Text>
              <Text style={styles.retryText} onPress={loadStores}>
                Try again
              </Text>
            </View>
          ) : filteredStores.length === 0 ? (
            <View style={styles.stateContainer}>
              <Ionicons
                name="storefront-outline"
                size={42}
                color={COLORS.muted}
              />
              <Text style={styles.stateTitle}>No matching stores</Text>
              <Text style={styles.stateText}>Try another search term.</Text>
            </View>
          ) : (
            <View style={styles.storeList}>
              {filteredStores.map((store) => {
                const imageUrl = getImageUrl(store.coverImage || store.logo);

                return (
                  <View key={store.id} style={styles.storeCard}>
                    <View style={styles.storeImageContainer}>
                      {imageUrl ? (
                        <Image
                          source={{ uri: imageUrl }}
                          style={styles.storeImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.imagePlaceholder}>
                          <Ionicons
                            name="storefront"
                            size={42}
                            color={COLORS.blue}
                          />
                        </View>
                      )}
                    </View>

                    <View style={styles.storeInfo}>
                      <Text style={styles.storeName}>{store.name}</Text>

                      <View style={styles.addressRow}>
                        <Ionicons
                          name="location-outline"
                          size={15}
                          color={COLORS.muted}
                        />
                        <Text style={styles.storeAddress} numberOfLines={2}>
                          {store.address || "Ragay, Camarines Sur"}
                        </Text>
                      </View>

                      {store.description ? (
                        <Text style={styles.storeDescription} numberOfLines={2}>
                          {store.description}
                        </Text>
                      ) : null}

                      <View style={styles.storeFooter}>
                        <View style={styles.activeBadge}>
                          <View style={styles.activeDot} />
                          <Text style={styles.activeText}>Available</Text>
                        </View>

                        <Ionicons
                          name="chevron-forward-circle"
                          size={25}
                          color={COLORS.blue}
                        />
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              MOVO GO • Supporting local businesses in Ragay
            </Text>
          </View>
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
  header: {
    backgroundColor: COLORS.navy,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: {
    color: "#FFFFFF",
    fontSize: 27,
    fontWeight: "900",
    letterSpacing: 1,
  },
  brandAccent: {
    color: COLORS.orange,
  },
  tagline: {
    color: "#C7D5E7",
    fontSize: 12,
    marginTop: 2,
  },
  locationIcon: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: "#294565",
    alignItems: "center",
    justifyContent: "center",
  },
  locationSection: {
    marginTop: 25,
  },
  locationLabel: {
    color: "#AFC2D9",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 5,
  },
  locationText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    flex: 1,
  },
  searchContainer: {
    height: 51,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    gap: 10,
    marginTop: 21,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
  },
  content: {
    padding: 18,
  },
  welcomeCard: {
    backgroundColor: COLORS.navy,
    borderRadius: 18,
    padding: 19,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  welcomeTextContainer: {
    flex: 1,
  },
  welcomeEyebrow: {
    color: COLORS.orange,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 9,
  },
  welcomeTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 28,
  },
  welcomeSubtitle: {
    color: "#C7D5E7",
    fontSize: 11,
    marginTop: 8,
    lineHeight: 16,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 27,
    marginBottom: 15,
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
  storeCount: {
    backgroundColor: "#EAF2FF",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  storeCountText: {
    color: COLORS.blue,
    fontSize: 10,
    fontWeight: "800",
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
    borderRadius: 15,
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
  productPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  productInfo: {
    padding: 11,
  },
  productName: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: "800",
    minHeight: 36,
  },
  productPrice: {
    color: COLORS.blue,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 6,
  },
  productStore: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },
  productStock: {
    color: "#267A4B",
    fontSize: 10,
    fontWeight: "700",
    marginTop: 5,
  },
  storeList: {
    gap: 14,
  },
  storeCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  storeImageContainer: {
    height: 155,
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
  storeInfo: {
    padding: 15,
  },
  storeName: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: "800",
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
    marginTop: 7,
  },
  storeAddress: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  storeDescription: {
    color: COLORS.text,
    fontSize: 12,
    marginTop: 7,
  },
  storeFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 13,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#EDF8F1",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 20,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#269B5B",
  },
  activeText: {
    color: "#267A4B",
    fontSize: 11,
    fontWeight: "700",
  },
  stateContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 45,
    gap: 10,
  },
  stateTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: "800",
  },
  stateText: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: "center",
  },
  retryText: {
    color: COLORS.blue,
    fontSize: 14,
    fontWeight: "800",
    padding: 8,
  },
  footer: {
    alignItems: "center",
    paddingVertical: 28,
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 10,
    textAlign: "center",
  },

  productActions: {
    marginTop: 10,
    gap: 7,
  },

  addToCartButton: {
    minHeight: 37,
    borderRadius: 8,
    backgroundColor: COLORS.blue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  addToCartText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },

  buyNowButton: {
    minHeight: 35,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.orange,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF7EE",
  },

  buyNowText: {
    color: COLORS.navy,
    fontSize: 11,
    fontWeight: "800",
  },

  disabledButton: {
    opacity: 0.6,
  },
});
