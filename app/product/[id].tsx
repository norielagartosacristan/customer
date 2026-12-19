import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { getAddresses } from "@/services/addressService";
import { API_URL } from "@/services/api";
import { addCartItem } from "@/services/cartService";
import { getProducts, Product } from "@/services/productService";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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

export default function ProductDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { refreshCartCount } = useCart();
  const insets = useSafeAreaInsets();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  useFocusEffect(
    useCallback(() => {
      let mounted = true;

      async function loadProduct() {
        try {
          setLoading(true);
          setError("");

          if (!user) {
            setProduct(null);
            setError("Please sign in to browse products.");
            return;
          }

          const addresses = await getAddresses();
          const selectedAddress =
            addresses.find((address) => address.isDefault) ??
            addresses[0] ??
            null;

          if (!selectedAddress) {
            setProduct(null);
            setError("Please select a delivery address first.");
            return;
          }

          const products = await getProducts(selectedAddress.id);
          const selectedProduct = products.find((item) => item.id === id);

          if (!mounted) return;

          if (!selectedProduct) {
            setProduct(null);
            setError(
              "This product is not available in your selected delivery area.",
            );
            return;
          }

          setProduct(selectedProduct);
        } catch (err) {
          if (!mounted) return;

          setProduct(null);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load product details.",
          );
        } finally {
          if (mounted) setLoading(false);
        }
      }

      if (id) {
        void loadProduct();
      } else {
        setProduct(null);
        setError("Invalid product.");
        setLoading(false);
      }

      return () => {
        mounted = false;
      };
    }, [id, user]),
  );

  const handleAddToCart = async (buyNow = false) => {
    if (!product) return;

    if (!user) {
      Alert.alert(
        "Sign in required",
        "Please sign in before adding products to your cart.",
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

    if (product.stock <= 0) {
      Alert.alert("Out of Stock", "This product is currently unavailable.");
      return;
    }

    try {
      setAdding(true);

      await addCartItem(product.id, quantity);
      await refreshCartCount();

      if (buyNow) {
        router.push("/(tabs)/cart");
      } else {
        Alert.alert(
          "Added to Cart",
          `${quantity} item(s) of ${product.name} added successfully.`,
        );
      }
    } catch (err) {
      Alert.alert(
        "Unable to Add Product",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.stateText}>Loading product...</Text>
      </View>
    );
  }

  if (error || !product) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={55} color={COLORS.muted} />
        <Text style={styles.errorTitle}>Product unavailable</Text>
        <Text style={styles.stateText}>{error || "Product not found."}</Text>

        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const imageUrl = getImageUrl(product.image);
  const isOutOfStock = product.stock <= 0;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.topBar}>
        <Pressable style={styles.iconButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={23} color={COLORS.navy} />
        </Pressable>

        <Text style={styles.topBarTitle}>Product Details</Text>

        <Pressable
          style={styles.iconButton}
          onPress={() => router.push("/(tabs)/cart")}
        >
          <Ionicons name="cart-outline" size={23} color={COLORS.navy} />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 25,
        }}
      >
        <View style={styles.imageContainer}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.productImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="image-outline" size={75} color={COLORS.blue} />
            </View>
          )}
        </View>

        <View style={styles.content}>
          <View style={styles.categoryBadge}>
            <Text style={styles.categoryText}>
              {product.category || "Local Product"}
            </Text>
          </View>

          <Text style={styles.productName}>{product.name}</Text>

          <Text style={styles.price}>{formatPrice(product.price)}</Text>

          <View style={styles.storeRow}>
            <Ionicons
              name="storefront-outline"
              size={18}
              color={COLORS.muted}
            />
            <Text style={styles.storeName}>{product.storeName}</Text>
          </View>

          <View style={styles.stockRow}>
            <View
              style={[styles.stockDot, isOutOfStock && styles.outOfStockDot]}
            />
            <Text
              style={[styles.stockText, isOutOfStock && styles.outOfStockText]}
            >
              {isOutOfStock ? "Out of Stock" : `${product.stock} available`}
            </Text>
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>Product Description</Text>

          <Text style={styles.description}>
            {product.description || "No product description available."}
          </Text>

          <View style={styles.divider} />

          <Text style={styles.sectionTitle}>Quantity</Text>

          <View style={styles.quantityRow}>
            <View style={styles.quantityControl}>
              <Pressable
                style={styles.quantityButton}
                disabled={quantity <= 1}
                onPress={() =>
                  setQuantity((current) => Math.max(1, current - 1))
                }
              >
                <Ionicons
                  name="remove"
                  size={21}
                  color={quantity <= 1 ? COLORS.muted : COLORS.navy}
                />
              </Pressable>

              <Text style={styles.quantityText}>{quantity}</Text>

              <Pressable
                style={styles.quantityButton}
                disabled={quantity >= product.stock}
                onPress={() =>
                  setQuantity((current) => Math.min(product.stock, current + 1))
                }
              >
                <Ionicons
                  name="add"
                  size={21}
                  color={quantity >= product.stock ? COLORS.muted : COLORS.navy}
                />
              </Pressable>
            </View>

            <Text style={styles.availableText}>{product.stock} available</Text>
          </View>

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text style={styles.totalPrice}>
              {formatPrice(Number(product.price) * quantity)}
            </Text>
          </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <Pressable
          style={[
            styles.addButton,
            (adding || isOutOfStock) && styles.disabledButton,
          ]}
          disabled={adding || isOutOfStock}
          onPress={() => handleAddToCart(false)}
        >
          {adding ? (
            <ActivityIndicator size="small" color={COLORS.blue} />
          ) : (
            <>
              <Ionicons name="cart-outline" size={19} color={COLORS.blue} />
              <Text style={styles.addButtonText}>Add to Cart</Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={[
            styles.buyButton,
            (adding || isOutOfStock) && styles.disabledButton,
          ]}
          disabled={adding || isOutOfStock}
          onPress={() => handleAddToCart(true)}
        >
          <Text style={styles.buyButtonText}>Buy Now</Text>
          <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
        </Pressable>
      </View>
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
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  topBarTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.navy,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  imageContainer: {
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
  content: {
    padding: 20,
  },
  categoryBadge: {
    alignSelf: "flex-start",
    backgroundColor: "#EAF2FF",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  categoryText: {
    color: COLORS.blue,
    fontSize: 11,
    fontWeight: "800",
  },
  productName: {
    color: COLORS.navy,
    fontSize: 23,
    fontWeight: "900",
    marginTop: 13,
    lineHeight: 30,
  },
  price: {
    color: COLORS.blue,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 9,
  },
  storeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 14,
  },
  storeName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 12,
  },
  stockDot: {
    width: 8,
    height: 8,
    borderRadius: 5,
    backgroundColor: "#269B5B",
  },
  outOfStockDot: {
    backgroundColor: "#D64545",
  },
  stockText: {
    color: "#267A4B",
    fontSize: 12,
    fontWeight: "700",
  },
  outOfStockText: {
    color: "#D64545",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 20,
  },
  sectionTitle: {
    color: COLORS.navy,
    fontSize: 16,
    fontWeight: "900",
  },
  description: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 21,
    marginTop: 9,
  },
  quantityRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  quantityControl: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    overflow: "hidden",
  },
  quantityButton: {
    width: 42,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  quantityText: {
    minWidth: 38,
    textAlign: "center",
    color: COLORS.navy,
    fontSize: 15,
    fontWeight: "900",
  },
  availableText: {
    color: COLORS.muted,
    fontSize: 12,
  },
  totalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 22,
    padding: 14,
    backgroundColor: "#EAF2FF",
    borderRadius: 12,
  },
  totalLabel: {
    color: COLORS.navy,
    fontSize: 14,
    fontWeight: "800",
  },
  totalPrice: {
    color: COLORS.blue,
    fontSize: 19,
    fontWeight: "900",
  },
  bottomBar: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    elevation: 12,
  },
  addButton: {
    flex: 1,
    minHeight: 51,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.blue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  addButtonText: {
    color: COLORS.blue,
    fontSize: 13,
    fontWeight: "800",
  },
  buyButton: {
    flex: 1,
    minHeight: 51,
    borderRadius: 11,
    backgroundColor: COLORS.blue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  buyButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.5,
  },
  stateText: {
    color: COLORS.muted,
    fontSize: 13,
    textAlign: "center",
  },
  errorTitle: {
    color: COLORS.navy,
    fontSize: 19,
    fontWeight: "900",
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
});
