import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { API_URL } from "@/services/api";
import {
  CartItem,
  CustomerCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from "@/services/cartService";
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
  red: "#D64545",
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

export default function CartScreen() {
  const { user, loading: authLoading } = useAuth();
  const { refreshCartCount } = useCart();
  const [cart, setCart] = useState<CustomerCart | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadCart = useCallback(async () => {
    try {
      setError("");
      const result = await getCart();
      setCart(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load your cart.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (authLoading) return;

      if (!user) {
        setCart(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      loadCart();
    }, [user, authLoading, loadCart]),
  );

  const groupedItems = useMemo(() => {
    const groups = new Map<string, CartItem[]>();

    for (const item of cart?.items ?? []) {
      const storeId = item.product.store.id;
      const existing = groups.get(storeId) ?? [];

      existing.push(item);
      groups.set(storeId, existing);
    }

    return Array.from(groups.entries()).map(([storeId, items]) => ({
      storeId,
      storeName: items[0].product.store.name,
      items,
    }));
  }, [cart]);

  const subtotal = useMemo(() => {
    return (cart?.items ?? []).reduce(
      (total, item) => total + Number(item.product.price) * item.quantity,
      0,
    );
  }, [cart]);

  const handleQuantity = async (item: CartItem, change: number) => {
    const newQuantity = item.quantity + change;

    if (newQuantity < 1) return;

    if (newQuantity > item.product.stock) {
      Alert.alert(
        "Stock limit",
        `Only ${item.product.stock} item(s) available.`,
      );
      return;
    }

    try {
      setBusyItem(item.id);

      const updatedCart = await updateCartItem(item.id, newQuantity);

      setCart(updatedCart);
      await refreshCartCount();
    } catch (err) {
      Alert.alert(
        "Unable to update",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setBusyItem(null);
    }
  };

  const handleRemove = (item: CartItem) => {
    Alert.alert(
      "Remove product",
      `Remove ${item.product.name} from your cart?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            try {
              setBusyItem(item.id);

              const updatedCart = await removeCartItem(item.id);
              setCart(updatedCart);
              await refreshCartCount();
            } catch (err) {
              Alert.alert(
                "Unable to remove",
                err instanceof Error ? err.message : "Please try again.",
              );
            } finally {
              setBusyItem(null);
            }
          },
        },
      ],
    );
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadCart();
  };

  if (authLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading your cart...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={styles.center}>
        <Ionicons name="cart-outline" size={72} color={COLORS.muted} />
        <Text style={styles.emptyTitle}>Your cart awaits</Text>
        <Text style={styles.emptyText}>
          Sign in to view and manage your shopping cart.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  if (error && !cart) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={56} color={COLORS.red} />
        <Text style={styles.emptyTitle}>Unable to load cart</Text>
        <Text style={styles.emptyText}>{error}</Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => {
            setLoading(true);
            loadCart();
          }}
        >
          <Text style={styles.primaryButtonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  const isEmpty = !cart || cart.items.length === 0;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Cart</Text>
        <Text style={styles.headerSubtitle}>
          {cart?.items.length ?? 0} item(s) in your cart
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[COLORS.blue]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {isEmpty ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="cart-outline" size={76} color={COLORS.muted} />
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Text style={styles.emptyText}>
              Discover products from local stores in Ragay.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={() => router.push("/(tabs)")}
            >
              <Text style={styles.primaryButtonText}>Start Shopping</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {error ? <Text style={styles.warningText}>{error}</Text> : null}

            {groupedItems.map((group) => (
              <View key={group.storeId} style={styles.storeSection}>
                <View style={styles.storeHeader}>
                  <Ionicons
                    name="storefront-outline"
                    size={19}
                    color={COLORS.navy}
                  />
                  <Text style={styles.storeName}>{group.storeName}</Text>
                </View>

                {group.items.map((item) => {
                  const imageUrl = getImageUrl(item.product.image);
                  const itemSubtotal =
                    Number(item.product.price) * item.quantity;
                  const isBusy = busyItem === item.id;

                  return (
                    <View key={item.id} style={styles.itemCard}>
                      <View style={styles.productImage}>
                        {imageUrl ? (
                          <Image
                            source={{ uri: imageUrl }}
                            style={styles.image}
                            resizeMode="cover"
                          />
                        ) : (
                          <Ionicons
                            name="image-outline"
                            size={32}
                            color={COLORS.muted}
                          />
                        )}
                      </View>

                      <View style={styles.productDetails}>
                        <Text style={styles.productName} numberOfLines={2}>
                          {item.product.name}
                        </Text>

                        <Text style={styles.unitPrice}>
                          {formatPrice(item.product.price)}
                        </Text>

                        <Text style={styles.itemSubtotal}>
                          {formatPrice(itemSubtotal)}
                        </Text>

                        <View style={styles.itemActions}>
                          <View style={styles.quantityControl}>
                            <Pressable
                              style={styles.quantityButton}
                              disabled={isBusy || item.quantity <= 1}
                              onPress={() => handleQuantity(item, -1)}
                            >
                              <Ionicons
                                name="remove"
                                size={17}
                                color={COLORS.navy}
                              />
                            </Pressable>

                            {isBusy ? (
                              <ActivityIndicator
                                size="small"
                                color={COLORS.blue}
                                style={styles.quantityLoading}
                              />
                            ) : (
                              <Text style={styles.quantityText}>
                                {item.quantity}
                              </Text>
                            )}

                            <Pressable
                              style={styles.quantityButton}
                              disabled={
                                isBusy || item.quantity >= item.product.stock
                              }
                              onPress={() => handleQuantity(item, 1)}
                            >
                              <Ionicons
                                name="add"
                                size={17}
                                color={COLORS.navy}
                              />
                            </Pressable>
                          </View>

                          <Pressable
                            style={styles.removeButton}
                            disabled={isBusy}
                            onPress={() => handleRemove(item)}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={17}
                              color={COLORS.red}
                            />
                            <Text style={styles.removeText}>Remove</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}

            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>Order Summary</Text>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Delivery Fee</Text>
                <Text style={styles.deliveryPending}>
                  Calculated at checkout
                </Text>
              </View>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryRow}>
                <Text style={styles.totalLabel}>Items Subtotal</Text>
                <Text style={styles.totalValue}>{formatPrice(subtotal)}</Text>
              </View>

              <Text style={styles.codNote}>
                <Ionicons name="cash-outline" size={15} /> Cash on Delivery
                available
              </Text>

              <Pressable
                style={styles.checkoutButton}
                onPress={() =>
                  Alert.alert(
                    "Coming Next",
                    "Address selection and COD checkout will be added in the next step.",
                  )
                }
              >
                <Text style={styles.checkoutButtonText}>
                  Proceed to Checkout
                </Text>
                <Ionicons name="arrow-forward" size={19} color="#FFFFFF" />
              </Pressable>
            </View>
          </>
        )}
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
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "900",
    color: COLORS.navy,
  },
  headerSubtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 4,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 35,
  },
  storeSection: {
    marginBottom: 18,
  },
  storeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 3,
  },
  storeName: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.navy,
  },
  itemCard: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 12,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  productImage: {
    width: 92,
    height: 105,
    borderRadius: 11,
    backgroundColor: "#EDF2F8",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  productDetails: {
    flex: 1,
    marginLeft: 12,
    justifyContent: "space-between",
  },
  productName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.navy,
  },
  unitPrice: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 4,
  },
  itemSubtotal: {
    fontSize: 15,
    fontWeight: "900",
    color: COLORS.blue,
    marginTop: 3,
  },
  itemActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 9,
  },
  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    overflow: "hidden",
  },
  quantityButton: {
    width: 29,
    height: 29,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F8FC",
  },
  quantityText: {
    minWidth: 27,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.navy,
  },
  quantityLoading: {
    width: 27,
    height: 29,
  },
  removeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    padding: 4,
  },
  removeText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.red,
  },
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 17,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 2,
  },
  summaryTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: COLORS.navy,
    marginBottom: 15,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  summaryLabel: {
    fontSize: 13,
    color: COLORS.muted,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.navy,
  },
  deliveryPending: {
    fontSize: 11,
    color: COLORS.muted,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 5,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.navy,
  },
  totalValue: {
    fontSize: 19,
    fontWeight: "900",
    color: COLORS.blue,
  },
  codNote: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 5,
    marginBottom: 15,
  },
  checkoutButton: {
    backgroundColor: COLORS.blue,
    borderRadius: 12,
    minHeight: 51,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  checkoutButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 75,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: COLORS.navy,
    marginTop: 16,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  loadingText: {
    color: COLORS.muted,
    marginTop: 12,
  },
  primaryButton: {
    backgroundColor: COLORS.blue,
    paddingHorizontal: 25,
    paddingVertical: 13,
    borderRadius: 10,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
  warningText: {
    color: COLORS.red,
    fontSize: 12,
    marginBottom: 12,
  },
});
