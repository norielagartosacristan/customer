import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { Address, getAddresses } from "@/services/addressService";
import { API_URL } from "@/services/api";
import { addCartItem } from "@/services/cartService";
import { getProducts, Product } from "@/services/productService";
import { getStores, Store } from "@/services/storeService";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo, useState } from "react";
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
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [productsError, setProductsError] = useState("");
  const { user } = useAuth();
  const [deliveryAddress, setDeliveryAddress] = useState<Address | null>(null);

  const loadCatalog = useCallback(
    async (addressId: string | null, isActive: () => boolean = () => true) => {
      if (user && !addressId) {
        if (isActive()) {
          setStores([]);
          setProducts([]);
          setError("");
          setProductsError("");
          setLoading(false);
          setProductsLoading(false);
          setRefreshing(false);
        }
        return;
      }

      if (isActive()) {
        setLoading(true);
        setProductsLoading(true);
        setError("");
        setProductsError("");
      }

      const productsPromise = getProducts(addressId);

      const storesPromise = addressId
        ? getStores(addressId)
        : Promise.resolve([] as Store[]);

      const [storesResult, productsResult] = await Promise.allSettled([
        storesPromise,
        productsPromise,
      ]);

      if (!isActive()) return;

      if (storesResult.status === "fulfilled") {
        setStores(storesResult.value);
        setError("");
      } else {
        setStores([]);
        setError(
          storesResult.reason instanceof Error
            ? storesResult.reason.message
            : "Unable to load stores.",
        );
      }

      if (productsResult.status === "fulfilled") {
        setProducts(productsResult.value);
        setProductsError("");
      } else {
        setProducts([]);
        setProductsError(
          productsResult.reason instanceof Error
            ? productsResult.reason.message
            : "Unable to load products.",
        );
      }

      setLoading(false);
      setProductsLoading(false);
      setRefreshing(false);
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadHome = async () => {
        setDeliveryAddress(null);
        setStores([]);
        setProducts([]);
        setLoading(true);
        setProductsLoading(true);

        if (!user) {
          await loadCatalog(null, () => isActive);
          return;
        }

        try {
          const addresses = await getAddresses();

          if (!isActive) return;

          const defaultAddress =
            addresses.find((address) => address.isDefault) ??
            addresses[0] ??
            null;

          setDeliveryAddress(defaultAddress);

          await loadCatalog(defaultAddress?.id ?? null, () => isActive);
        } catch (err) {
          if (!isActive) return;

          setDeliveryAddress(null);
          setStores([]);
          setProducts([]);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load delivery address.",
          );
          setProductsError(
            err instanceof Error
              ? err.message
              : "Unable to load delivery address.",
          );
          setLoading(false);
          setProductsLoading(false);
        }
      };

      void loadHome();

      return () => {
        isActive = false;
      };
    }, [user?.id, loadCatalog]),
  );

  const deliveryLocationText =
    user && deliveryAddress
      ? [
          deliveryAddress.streetAddress,
          deliveryAddress.barangay?.name,
          deliveryAddress.barangay?.municipality?.name,
          deliveryAddress.barangay?.municipality?.province,
        ]
          .filter(Boolean)
          .join(", ")
      : "Select delivery location";

  const { refreshCartCount } = useCart();
  const [addingProductId, setAddingProductId] = useState<string | null>(null);

  const categories = useMemo(() => {
    const categoryMap = new Map<string, string>();

    products.forEach((product) => {
      if (product.categoryId && product.category?.trim()) {
        categoryMap.set(product.categoryId, product.category.trim());
      }
    });

    return Array.from(categoryMap.values()).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    return products.filter((product) => {
      const isAvailable = product.stock > 0;

      const matchesCategory =
        selectedCategory === null || product.category === selectedCategory;

      const matchesSearch =
        !query ||
        `${product.name} ${product.category || ""} ${product.storeName}`
          .toLowerCase()
          .includes(query);

      return isAvailable && matchesCategory && matchesSearch;
    });
  }, [products, search, selectedCategory]);

  const filteredStores = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return stores;

    return stores.filter((store) =>
      `${store.name} ${store.address || ""}`.toLowerCase().includes(query),
    );
  }, [stores, search]);

  const onRefresh = () => {
    setRefreshing(true);
    void loadCatalog(deliveryAddress?.id ?? null);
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
              <Text style={styles.brand}>MOVO</Text>
              <Text style={styles.tagline}>YOUR TOWN. DELIVERED.</Text>
            </View>

            <Pressable
              style={styles.locationIcon}
              onPress={() => router.push("/addresses")}
            >
              <Ionicons name="location-outline" size={23} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.locationSection}>
            <Text style={styles.locationLabel}>DELIVERING TO</Text>
            <Pressable
              style={styles.locationRow}
              onPress={() => router.push("/addresses")}
            >
              <Ionicons name="location" size={18} color={COLORS.orange} />
              <Text style={styles.locationText} numberOfLines={2}>
                {deliveryLocationText}
              </Text>
              <Ionicons name="chevron-down" size={17} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.searchContainer}>
            <Ionicons name="search" size={21} color={COLORS.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="What are you looking for?"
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

        {/* CATEGORIES */}
        <View style={styles.categorySection}>
          <View style={styles.categoryHeader}>
            <View>
              <Text style={styles.sectionTitle}>Categories</Text>
              <Text style={styles.sectionSubtitle}>
                Find products by category
              </Text>
            </View>

            {selectedCategory !== null && (
              <Pressable onPress={() => setSelectedCategory(null)}>
                <Text style={styles.clearCategoryText}>Clear</Text>
              </Pressable>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryList}
          >
            <Pressable
              style={styles.categoryItem}
              onPress={() => setSelectedCategory(null)}
            >
              <View
                style={[
                  styles.categoryIcon,
                  selectedCategory === null && styles.categoryIconActive,
                ]}
              >
                <Ionicons
                  name="apps-outline"
                  size={23}
                  color={selectedCategory === null ? "#FFFFFF" : COLORS.blue}
                />
              </View>
              <Text
                style={[
                  styles.categoryText,
                  selectedCategory === null && styles.categoryTextActive,
                ]}
              >
                All
              </Text>
            </Pressable>

            {categories.map((category) => {
              const active = selectedCategory === category;

              let icon: keyof typeof Ionicons.glyphMap = "grid-outline";

              switch (category.toLowerCase()) {
                case "food & beverages":
                  icon = "fast-food-outline";
                  break;
                case "electronics":
                  icon = "phone-portrait-outline";
                  break;
                case "fruits & vegetables":
                  icon = "nutrition-outline";
                  break;
                case "personal care":
                  icon = "heart-outline";
                  break;
              }

              return (
                <Pressable
                  key={category}
                  style={styles.categoryItem}
                  onPress={() => setSelectedCategory(category)}
                >
                  <View
                    style={[
                      styles.categoryIcon,
                      active && styles.categoryIconActive,
                    ]}
                  >
                    <Ionicons
                      name={icon}
                      size={23}
                      color={active ? "#FFFFFF" : COLORS.blue}
                    />
                  </View>

                  <Text
                    style={[
                      styles.categoryText,
                      active && styles.categoryTextActive,
                    ]}
                    numberOfLines={2}
                  >
                    {category}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.content}>
          <View style={styles.welcomeCard}>
            <View style={styles.welcomeTextContainer}>
              <View style={styles.heroBadge}>
                <View style={styles.heroBadgeDot} />
                <Text style={styles.welcomeEyebrow}>LOCAL MARKETPLACE</Text>
              </View>

              <Text style={styles.welcomeTitle}>
                Everything local.{"\n"}Delivered to you.
              </Text>

              <Text style={styles.welcomeSubtitle}>
                Discover your favorite products from stores around your
                community.
              </Text>
            </View>

            <View style={styles.heroIllustration}>
              <Ionicons name="bicycle" size={66} color={COLORS.orange} />
              <View style={styles.heroIllustrationCircle} />
            </View>
          </View>

          {/* PRODUCTS */}
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Discover Products</Text>
              <Text style={styles.sectionSubtitle}>
                Shop local products in your delivery area
              </Text>
            </View>
            <View style={styles.storeCount}>
              <Text style={styles.storeCountText}>
                {filteredProducts.length} PRODUCTS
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
              <Text style={styles.retryText} onPress={onRefresh}>
                Try again
              </Text>
            </View>
          ) : filteredProducts.length === 0 ? (
            <View style={styles.stateContainer}>
              <Ionicons name="cube-outline" size={42} color={COLORS.muted} />
              <Text style={styles.stateTitle}>No products found</Text>
              <Text style={styles.stateText}>
                {selectedCategory
                  ? `No available products in ${selectedCategory}.`
                  : "Try another search term."}
              </Text>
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
                Discover stores in your delivery area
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
              <Text style={styles.retryText} onPress={onRefresh}>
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
                  <Pressable
                    key={store.id}
                    style={styles.storeCard}
                    onPress={() => {
                      const storePath = `/store/${store.id}`;

                      console.log("OPENING STORE:", storePath);

                      router.push(storePath as any);
                    }}
                  >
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
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              MOVO GO • Supporting local businesses near you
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
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 14,
  },
  storeCard: {
    width: "48.5%",
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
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
  categorySection: {
    marginTop: 25,
    marginBottom: 2,
  },

  categoryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },

  categoryList: {
    gap: 16,
    paddingBottom: 5,
  },

  categoryItem: {
    width: 76,
    alignItems: "center",
    gap: 7,
  },

  categoryIcon: {
    width: 58,
    height: 58,
    borderRadius: 19,
    backgroundColor: "#EAF2FF",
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

  clearCategoryText: {
    color: COLORS.blue,
    fontSize: 12,
    fontWeight: "800",
  },

  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 13,
  },

  heroBadgeDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: COLORS.orange,
  },

  heroIllustration: {
    width: 76,
    height: 76,
    borderRadius: 25,
    backgroundColor: "#294565",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 5,
  },

  heroIllustrationCircle: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 8,
    backgroundColor: COLORS.orange,
    top: 7,
    right: 7,
  },
});
