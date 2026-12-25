import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { Address, getAddresses } from "@/services/addressService";
import { API_URL } from "@/services/api";
import { addCartItem } from "@/services/cartService";
import { getProducts, Product } from "@/services/productService";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Modal,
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
  white: "#FFFFFF",
  text: "#24364B",
  muted: "#7B8798",
  border: "#E9EDF2",
  bg: "#F7F8FA",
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

const HERO_SLIDES = [
  {
    eyebrow: "WELCOME TO MOVO",
    title: "Your community,\njust a tap away.",
    subtitle:
      "Discover products from local stores and enjoy convenient delivery.",
    icon: "storefront-outline" as const,
    background: "#EAF1FA",
    accent: "#2878E5",
    iconBackground: "#102A4C",
  },
  {
    eyebrow: "SUPPORT LOCAL",
    title: "Shop local.\nGrow together.",
    subtitle:
      "Find everyday favorites from businesses right in your community.",
    icon: "heart-outline" as const,
    background: "#FFF2E6",
    accent: "#E8892F",
    iconBackground: "#FF9F43",
  },
  {
    eyebrow: "CONVENIENT DELIVERY",
    title: "Your favorites,\non the way.",
    subtitle: "A simpler way to order from the stores you already love.",
    icon: "bicycle-outline" as const,
    background: "#EAF5EF",
    accent: "#26845B",
    iconBackground: "#246B50",
  },
];

const HERO_WIDTH = Dimensions.get("window").width - 36;

export default function HomeScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [productsLoading, setProductsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [productsError, setProductsError] = useState("");
  const [categoryMenuVisible, setCategoryMenuVisible] = useState(false);
  const [activeHeroSlide, setActiveHeroSlide] = useState(0);
  const heroScrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  const { user } = useAuth();
  const [deliveryAddress, setDeliveryAddress] = useState<Address | null>(null);

  const loadCatalog = useCallback(
    async (addressId: string | null, isActive: () => boolean = () => true) => {
      if (user && !addressId) {
        if (isActive()) {
          setProducts([]);
          setProductsError("");
          setProductsLoading(false);
          setRefreshing(false);
        }
        return;
      }

      if (isActive()) {
        setProductsLoading(true);
        setProductsError("");
      }

      try {
        const result = await getProducts(addressId);

        if (!isActive()) return;

        setProducts(result);
        setProductsError("");
      } catch (err) {
        if (!isActive()) return;

        setProducts([]);
        setProductsError(
          err instanceof Error ? err.message : "Unable to load products.",
        );
      } finally {
        if (isActive()) {
          setProductsLoading(false);
          setRefreshing(false);
        }
      }
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      const loadHome = async () => {
        setDeliveryAddress(null);
        setProducts([]);
        setProductsLoading(true);
        setProductsError("");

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
          setProducts([]);
          setProductsError(
            err instanceof Error
              ? err.message
              : "Unable to load delivery address.",
          );
          setProductsLoading(false);
        }
      };

      void loadHome();

      return () => {
        isActive = false;
      };
    }, [user?.id, loadCatalog]),
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveHeroSlide((current) => {
        const next = (current + 1) % HERO_SLIDES.length;
        heroScrollRef.current?.scrollTo({
          x: next * HERO_WIDTH,
          animated: true,
        });
        return next;
      });
    }, 4500);

    return () => clearInterval(timer);
  }, []);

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

  const exploreProducts = filteredProducts;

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
      <StatusBar style="dark" />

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
        {/* PREMIUM HEADER */}
        <View style={styles.premiumHeader}>
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.brand}>MOVO</Text>
              <Text style={styles.tagline}>Your local marketplace</Text>
            </View>

            <Pressable
              style={styles.headerIconButton}
              onPress={() => router.push("/notifications" as any)}
            >
              <Ionicons
                name="notifications-outline"
                size={23}
                color={COLORS.navy}
              />
            </Pressable>
          </View>

          <Pressable
            style={styles.deliveryLocation}
            onPress={() => router.push("/addresses" as any)}
          >
            <View style={styles.locationIconBox}>
              <Ionicons name="location" size={19} color={COLORS.orange} />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.locationLabel}>DELIVERING TO</Text>
              <Text style={styles.locationValue} numberOfLines={1}>
                {deliveryLocationText || "Select your delivery address"}
              </Text>
            </View>

            <Ionicons name="chevron-down" size={19} color={COLORS.navy} />
          </Pressable>

          {/* SEARCH BAR */}
          <View style={styles.premiumSearchRow}>
            <View style={styles.premiumSearchContainer}>
              <Ionicons name="search" size={21} color={COLORS.muted} />

              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search products, brands..."
                placeholderTextColor={COLORS.muted}
                style={styles.searchInput}
                returnKeyType="search"
              />

              {search.length > 0 && (
                <Pressable onPress={() => setSearch("")}>
                  <Ionicons
                    name="close-circle"
                    size={20}
                    color={COLORS.muted}
                  />
                </Pressable>
              )}
            </View>

            <Pressable
              style={styles.menuButton}
              onPress={() => setCategoryMenuVisible(true)}
            >
              <Ionicons name="options-outline" size={25} color={COLORS.white} />
            </Pressable>
          </View>
        </View>

        <Modal
          visible={categoryMenuVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setCategoryMenuVisible(false)}
        >
          <View style={styles.categoryModalOverlay}>
            <Pressable
              style={styles.categoryModalBackdrop}
              onPress={() => setCategoryMenuVisible(false)}
            />

            <View style={styles.categoryDrawer}>
              <View style={styles.categoryDrawerHeader}>
                <View>
                  <Text style={styles.categoryDrawerTitle}>
                    Explore Categories
                  </Text>
                  <Text style={styles.categoryDrawerSubtitle}>
                    Discover products from local stores
                  </Text>
                </View>

                <Pressable
                  onPress={() => setCategoryMenuVisible(false)}
                  style={styles.categoryCloseButton}
                >
                  <Ionicons name="close" size={24} color={COLORS.navy} />
                </Pressable>
              </View>

              <Pressable
                style={styles.categoryMenuItem}
                onPress={() => {
                  setSelectedCategory(null);
                  setCategoryMenuVisible(false);
                }}
              >
                <Text style={styles.categoryMenuText}>All Products</Text>
                <Ionicons
                  name="chevron-forward"
                  size={19}
                  color={COLORS.muted}
                />
              </Pressable>

              {categories.map((category) => (
                <Pressable
                  key={category}
                  style={styles.categoryMenuItem}
                  onPress={() => {
                    setSelectedCategory(category);
                    setCategoryMenuVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.categoryMenuText,
                      selectedCategory === category && {
                        color: COLORS.blue,
                        fontWeight: "800",
                      },
                    ]}
                  >
                    {category}
                  </Text>

                  <Ionicons
                    name="chevron-forward"
                    size={19}
                    color={COLORS.muted}
                  />
                </Pressable>
              ))}
            </View>
          </View>
        </Modal>

        {/* MOVO HERO SLIDESHOW */}
        <View style={styles.heroSection}>
          <ScrollView
            ref={heroScrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            onMomentumScrollEnd={(event) => {
              const index = Math.round(
                event.nativeEvent.contentOffset.x / HERO_WIDTH,
              );
              setActiveHeroSlide(index);
            }}
          >
            {HERO_SLIDES.map((slide) => (
              <View
                key={slide.eyebrow}
                style={[
                  styles.heroSlide,
                  { width: HERO_WIDTH, backgroundColor: slide.background },
                ]}
              >
                <View style={styles.heroSlideText}>
                  <View style={styles.heroSlideEyebrowRow}>
                    <View
                      style={[
                        styles.heroSlideDot,
                        { backgroundColor: slide.accent },
                      ]}
                    />
                    <Text
                      style={[styles.heroSlideEyebrow, { color: slide.accent }]}
                    >
                      {slide.eyebrow}
                    </Text>
                  </View>
                  <Text style={styles.heroSlideTitle}>{slide.title}</Text>
                  <Text style={styles.heroSlideSubtitle}>{slide.subtitle}</Text>
                </View>
                <View
                  style={[
                    styles.heroSlideIconWrap,
                    { backgroundColor: slide.iconBackground },
                  ]}
                >
                  <Ionicons name={slide.icon} size={54} color={COLORS.white} />
                  <View
                    style={[
                      styles.heroSlideIconAccent,
                      { backgroundColor: slide.accent },
                    ]}
                  />
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.heroPagination}>
            {HERO_SLIDES.map((slide, index) => (
              <Pressable
                key={slide.eyebrow}
                accessibilityRole="button"
                accessibilityLabel={`Go to banner ${index + 1}`}
                onPress={() => {
                  setActiveHeroSlide(index);
                  heroScrollRef.current?.scrollTo({
                    x: index * HERO_WIDTH,
                    animated: true,
                  });
                }}
                style={[
                  styles.heroPaginationDot,
                  activeHeroSlide === index && styles.heroPaginationDotActive,
                ]}
              />
            ))}
          </View>
        </View>

        <View style={styles.content}>
          {/* EXPLORE ALL PRODUCTS */}
          <View style={styles.sectionHeader}>
            <View>
              <Text style={styles.sectionTitle}>Explore Products</Text>
              <Text style={styles.sectionSubtitle}>
                Find more products from local stores
              </Text>
            </View>

            <View style={styles.storeCount}>
              <Text style={styles.storeCountText}>
                {exploreProducts.length} PRODUCTS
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
          ) : exploreProducts.length === 0 ? (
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
              {exploreProducts.map((product) => {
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
          <View style={styles.footer}>
            <Text style={styles.footerText}>
              MOVO • Supporting local businesses near you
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
    backgroundColor: COLORS.bg,
  },
  header: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: {
    color: COLORS.navy,
    fontSize: 29,
    fontWeight: "900",
    letterSpacing: -1.2,
  },
  brandAccent: {
    color: COLORS.orange,
  },
  tagline: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.8,
    marginTop: 2,
  },
  locationIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: "#F1F4F8",
    alignItems: "center",
    justifyContent: "center",
  },
  locationSection: {
    marginTop: 20,
  },
  locationLabel: {
    color: COLORS.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.3,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 6,
  },
  locationText: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
  },
  searchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F3F5F8",
    borderRadius: 15,
    paddingHorizontal: 15,
    height: 52,
    borderWidth: 1,
    borderColor: "#E9EDF2",
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 30,
  },
  welcomeCard: {
    backgroundColor: "#EAF1FA",
    borderRadius: 24,
    minHeight: 205,
    padding: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#DFE8F3",
  },
  welcomeTextContainer: {
    flex: 1,
    paddingRight: 5,
  },
  welcomeEyebrow: {
    color: COLORS.blue,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  welcomeTitle: {
    color: COLORS.navy,
    fontSize: 25,
    fontWeight: "900",
    lineHeight: 31,
    letterSpacing: -0.8,
  },
  welcomeSubtitle: {
    color: "#64758B",
    fontSize: 12,
    marginTop: 10,
    lineHeight: 18,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 30,
    marginBottom: 16,
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: 21,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 5,
  },
  storeCount: {
    backgroundColor: "#EAF1FA",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  storeCountText: {
    color: COLORS.navy,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 16,
  },
  productCard: {
    width: "48.5%",
    backgroundColor: COLORS.white,
    borderRadius: 19,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#EAEFF4",
  },
  productImageContainer: {
    width: "100%",
    aspectRatio: 0.95,
    backgroundColor: "#F0F3F7",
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
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 15,
  },

  productName: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    minHeight: 38,
  },

  productPrice: {
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: -0.4,
    marginTop: 2,
  },
  productStore: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 6,
  },
  productStock: {
    color: "#26845B",
    fontSize: 10,
    fontWeight: "700",
    marginTop: 7,
  },
  storeList: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 16,
  },
  storeCard: {
    width: "48.5%",
    backgroundColor: COLORS.white,
    borderRadius: 19,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#EAEFF4",
  },

  storeImageContainer: {
    height: 145,
    backgroundColor: "#F0F3F7",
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
    padding: 13,
  },
  storeName: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 19,
  },

  addressRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
    marginTop: 8,
  },

  storeAddress: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 10,
    lineHeight: 15,
  },
  storeDescription: {
    color: COLORS.text,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
  },
  storeFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  activeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#EDF8F1",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: "#269B5B",
  },
  activeText: {
    color: "#267A4B",
    fontSize: 10,
    fontWeight: "800",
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
  heroSection: {
    marginTop: 16,
    marginBottom: 2,
    paddingHorizontal: 18,
  },
  heroSlide: {
    minHeight: 205,
    borderRadius: 23,
    paddingHorizontal: 20,
    paddingVertical: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  heroSlideText: {
    flex: 1,
    paddingRight: 6,
  },
  heroSlideEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 12,
  },
  heroSlideDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  heroSlideEyebrow: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  heroSlideTitle: {
    color: COLORS.navy,
    fontSize: 23,
    lineHeight: 28,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  heroSlideSubtitle: {
    color: "#64758B",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 9,
    maxWidth: 215,
  },
  heroSlideIconWrap: {
    width: 86,
    height: 86,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 5,
  },
  heroSlideIconAccent: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    top: 7,
    right: 7,
  },
  heroPagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 12,
  },
  heroPaginationDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#CBD3DE",
  },
  heroPaginationDotActive: {
    width: 22,
    backgroundColor: COLORS.blue,
  },

  featuredSection: {
    marginTop: 28,
  },

  featuredHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 15,
  },

  featuredList: {
    paddingRight: 18,
    gap: 14,
  },

  featuredCard: {
    width: 178,
    backgroundColor: COLORS.white,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#EAEFF4",
  },

  featuredImageContainer: {
    width: "100%",
    height: 155,
    backgroundColor: "#F0F3F7",
  },

  featuredImage: {
    width: "100%",
    height: "100%",
  },

  featuredInfo: {
    paddingHorizontal: 12,
    paddingVertical: 13,
  },

  featuredName: {
    color: COLORS.navy,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
    minHeight: 38,
  },

  featuredPrice: {
    color: COLORS.navy,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 8,
  },

  featuredStore: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: COLORS.white,
  },

  menuButton: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: COLORS.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  categoryModalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
  },

  categoryModalBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(16, 42, 76, 0.45)",
  },

  categoryDrawer: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 40,
  },

  categoryDrawerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 22,
  },

  categoryDrawerTitle: {
    fontSize: 21,
    fontWeight: "900",
    color: COLORS.navy,
  },

  categoryDrawerSubtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 5,
  },

  categoryCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F3F5F8",
    alignItems: "center",
    justifyContent: "center",
  },

  categoryMenuItem: {
    minHeight: 54,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },

  categoryMenuText: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.text,
  },

  premiumHeader: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 18,
  },

  headerIconButton: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },

  deliveryLocation: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bg,
    borderRadius: 16,
    padding: 12,
    marginBottom: 16,
    gap: 11,
  },

  locationIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },

  locationValue: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.navy,
    marginTop: 3,
  },

  premiumSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  premiumSearchContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bg,
    borderRadius: 15,
    paddingHorizontal: 14,
    height: 52,
    gap: 10,
  },
});
