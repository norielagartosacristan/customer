import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
    Address,
    DeliveryQuote,
    getAddresses,
    getDeliveryQuote,
} from "@/services/addressService";
import {
    CheckoutOrder,
    CustomerCart,
    checkoutCart,
    getCart,
} from "@/services/cartService";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const COLORS = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#F5F8FC",
  text: "#24364B",
  muted: "#8492A6",
  border: "#E7EDF5",
  red: "#D64545",
  green: "#16865B",
};

function formatPrice(price: number | string) {
  return `₱${Number(price).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatAddress(address: Address) {
  const parts = [
    address.streetAddress,
    address.barangay?.name,
    address.barangay?.municipality.name,
    address.barangay?.municipality.province,
  ].filter(Boolean);

  return parts.join(", ");
}

export default function CheckoutScreen() {
  const { user, loading: authLoading } = useAuth();
  const { refreshCartCount } = useCart();

  const [cart, setCart] = useState<CustomerCart | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [error, setError] = useState("");
  const [quoteError, setQuoteError] = useState("");

  const loadCheckout = useCallback(async () => {
    try {
      setError("");

      const [cartResult, addressResult] = await Promise.all([
        getCart(),
        getAddresses(),
      ]);

      setCart(cartResult);
      setAddresses(addressResult);

      setSelectedAddressId((currentId) => {
        const existing = addressResult.find(
          (address) => address.id === currentId,
        );

        if (existing) return existing.id;

        const defaultAddress = addressResult.find(
          (address) => address.isDefault,
        );

        return defaultAddress?.id ?? addressResult[0]?.id ?? "";
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load checkout information.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (authLoading) return;

      if (!user) {
        setLoading(false);
        return;
      }

      setLoading(true);
      loadCheckout();
    }, [user, authLoading, loadCheckout]),
  );

  useEffect(() => {
    let active = true;

    async function loadQuote() {
      if (!selectedAddressId) {
        setQuote(null);
        setQuoteError("");
        return;
      }

      try {
        setQuoteLoading(true);
        setQuoteError("");
        setQuote(null);

        const result = await getDeliveryQuote(selectedAddressId);

        if (active) {
          setQuote(result);

          if (!result.deliveryAvailable) {
            setQuoteError("Delivery is not available at this address.");
          }
        }
      } catch (err) {
        if (active) {
          setQuote(null);
          setQuoteError(
            err instanceof Error
              ? err.message
              : "Unable to calculate delivery fee.",
          );
        }
      } finally {
        if (active) setQuoteLoading(false);
      }
    }

    loadQuote();

    return () => {
      active = false;
    };
  }, [selectedAddressId]);

  const subtotal = useMemo(() => {
    return (cart?.items ?? []).reduce(
      (total, item) => total + Number(item.product.price) * item.quantity,
      0,
    );
  }, [cart]);

  const deliveryFee = quote ? Number(quote.deliveryFee) : 0;
  const estimatedTotal = subtotal + deliveryFee;

  const selectedAddress = addresses.find(
    (address) => address.id === selectedAddressId,
  );

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      Alert.alert(
        "Delivery address required",
        "Please add or select a delivery address.",
      );
      return;
    }

    if (!quote || !quote.deliveryAvailable || quoteLoading || quoteError) {
      Alert.alert(
        "Delivery unavailable",
        quoteError || "Please wait while we calculate your delivery fee.",
      );
      return;
    }

    if (!cart || cart.items.length === 0) {
      Alert.alert("Empty cart", "Add products before placing an order.");
      return;
    }

    Alert.alert(
      "Confirm Order",
      `Place your order for ${formatPrice(estimatedTotal)} with Cash on Delivery?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Place Order",
          onPress: async () => {
            try {
              setPlacingOrder(true);

              const order: CheckoutOrder = await checkoutCart({
                addressId: selectedAddressId,
                notes: notes.trim() || undefined,
              });

              await refreshCartCount();

              Alert.alert(
                "Order Placed Successfully!",
                `Your order number is ${order.orderNumber}.\n\nTotal: ${formatPrice(order.grandTotal)}\nPayment: Cash on Delivery`,
                [
                  {
                    text: "View My Orders",
                    onPress: () => router.replace("/(tabs)/orders"),
                  },
                ],
                { cancelable: false },
              );
            } catch (err) {
              Alert.alert(
                "Unable to place order",
                err instanceof Error
                  ? err.message
                  : "Something went wrong. Please try again.",
              );
            } finally {
              setPlacingOrder(false);
            }
          },
        },
      ],
    );
  };

  if (authLoading || loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.blue} />
        <Text style={styles.loadingText}>Loading checkout...</Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.center}>
        <Ionicons name="person-circle-outline" size={68} color={COLORS.muted} />
        <Text style={styles.title}>Sign in required</Text>
        <Text style={styles.mutedText}>
          Please sign in to continue with checkout.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.center}>
        <Ionicons name="alert-circle-outline" size={60} color={COLORS.red} />
        <Text style={styles.title}>Unable to load checkout</Text>
        <Text style={styles.mutedText}>{error}</Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => {
            setLoading(true);
            loadCheckout();
          }}
        >
          <Text style={styles.primaryButtonText}>Try Again</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <SafeAreaView style={styles.center}>
        <Ionicons name="cart-outline" size={70} color={COLORS.muted} />
        <Text style={styles.title}>Your cart is empty</Text>
        <Text style={styles.mutedText}>
          Add products before proceeding to checkout.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.replace("/(tabs)")}
        >
          <Text style={styles.primaryButtonText}>Start Shopping</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const canPlaceOrder =
    !!selectedAddress &&
    !!quote &&
    quote.deliveryAvailable &&
    !quoteLoading &&
    !quoteError &&
    !placingOrder;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
        </Pressable>

        <View>
          <Text style={styles.headerTitle}>Checkout</Text>
          <Text style={styles.headerSubtitle}>
            Review your order before placing it
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* DELIVERY ADDRESS */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="location-outline" size={21} color={COLORS.blue} />
            <Text style={styles.sectionTitle}>Delivery Address</Text>
          </View>

          {addresses.length === 0 ? (
            <View style={styles.emptyAddress}>
              <Text style={styles.mutedText}>
                You don't have a saved delivery address yet.
              </Text>

              <Pressable
                style={styles.outlineButton}
                onPress={() => router.push("/address/add")}
              >
                <Ionicons name="add" size={18} color={COLORS.blue} />
                <Text style={styles.outlineButtonText}>
                  Add Delivery Address
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              {addresses.map((address) => {
                const selected = address.id === selectedAddressId;

                return (
                  <Pressable
                    key={address.id}
                    style={[
                      styles.addressCard,
                      selected && styles.selectedAddressCard,
                    ]}
                    onPress={() => setSelectedAddressId(address.id)}
                  >
                    <View style={styles.addressTop}>
                      <View style={styles.addressLabelRow}>
                        <Ionicons
                          name={
                            address.type === "HOME"
                              ? "home-outline"
                              : address.type === "WORK"
                                ? "briefcase-outline"
                                : "location-outline"
                          }
                          size={18}
                          color={COLORS.navy}
                        />
                        <Text style={styles.addressLabel}>
                          {address.label || address.type}
                        </Text>
                        {address.isDefault && (
                          <View style={styles.defaultBadge}>
                            <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                          </View>
                        )}
                      </View>

                      <Ionicons
                        name={selected ? "radio-button-on" : "radio-button-off"}
                        size={22}
                        color={selected ? COLORS.blue : COLORS.muted}
                      />
                    </View>

                    <Text style={styles.recipientName}>
                      {address.recipientName}
                    </Text>
                    <Text style={styles.addressDetail}>
                      {address.recipientPhone}
                    </Text>
                    <Text style={styles.addressDetail}>
                      {formatAddress(address)}
                    </Text>

                    {address.landmark ? (
                      <Text style={styles.addressDetail}>
                        Landmark: {address.landmark}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}

              <Pressable
                style={styles.addAddressButton}
                onPress={() => router.push("/address/add")}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={19}
                  color={COLORS.blue}
                />
                <Text style={styles.outlineButtonText}>
                  Add Another Address
                </Text>
              </Pressable>
            </>
          )}
        </View>

        {/* DELIVERY INFORMATION */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="bicycle-outline" size={21} color={COLORS.blue} />
            <Text style={styles.sectionTitle}>Delivery Information</Text>
          </View>

          {!selectedAddress ? (
            <Text style={styles.mutedText}>
              Select a delivery address to calculate delivery details.
            </Text>
          ) : quoteLoading ? (
            <View style={styles.quoteLoading}>
              <ActivityIndicator color={COLORS.blue} />
              <Text style={styles.mutedText}>Calculating delivery fee...</Text>
            </View>
          ) : quoteError ? (
            <View style={styles.errorBox}>
              <Ionicons
                name="alert-circle-outline"
                size={20}
                color={COLORS.red}
              />
              <Text style={styles.errorText}>{quoteError}</Text>
            </View>
          ) : quote ? (
            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Delivery Area</Text>
                <Text style={styles.infoValue}>
                  {quote.barangay}, {quote.municipality}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Delivery Fee</Text>
                <Text style={styles.infoValue}>
                  {formatPrice(quote.deliveryFee)}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Estimated Delivery</Text>
                <Text style={styles.infoValue}>
                  {quote.estimatedDeliveryMinutes != null
                    ? `${quote.estimatedDeliveryMinutes} minutes`
                    : "To be confirmed"}
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* ORDER NOTES */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={20}
              color={COLORS.blue}
            />
            <Text style={styles.sectionTitle}>Order Notes</Text>
          </View>

          <TextInput
            style={styles.notesInput}
            value={notes}
            onChangeText={setNotes}
            placeholder="Instructions for the rider (optional)"
            placeholderTextColor={COLORS.muted}
            multiline
            maxLength={500}
            textAlignVertical="top"
          />

          <Text style={styles.characterCount}>{notes.length}/500</Text>
        </View>

        {/* PAYMENT METHOD */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="wallet-outline" size={21} color={COLORS.blue} />
            <Text style={styles.sectionTitle}>Payment Method</Text>
          </View>

          <View style={styles.paymentCard}>
            <View style={styles.paymentIcon}>
              <Ionicons name="cash-outline" size={25} color={COLORS.green} />
            </View>

            <View style={styles.paymentDetails}>
              <Text style={styles.paymentTitle}>Cash on Delivery</Text>
              <Text style={styles.paymentSubtitle}>
                Pay when your order arrives
              </Text>
            </View>

            <Ionicons name="checkmark-circle" size={23} color={COLORS.blue} />
          </View>
        </View>

        {/* ORDER SUMMARY */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="receipt-outline" size={21} color={COLORS.blue} />
            <Text style={styles.sectionTitle}>Order Summary</Text>
          </View>

          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                Items ({cart.items.length})
              </Text>
              <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Delivery Fee</Text>
              <Text style={styles.summaryValue}>
                {quote ? formatPrice(quote.deliveryFee) : "Not calculated"}
              </Text>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>Estimated Total</Text>
              <Text style={styles.totalValue}>
                {formatPrice(estimatedTotal)}
              </Text>
            </View>

            <Text style={styles.summaryNote}>
              Final amount will be confirmed by the server when your order is
              placed.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* PLACE ORDER */}
      <View style={styles.bottomBar}>
        <View style={styles.bottomTotal}>
          <Text style={styles.bottomTotalLabel}>Estimated Total</Text>
          <Text style={styles.bottomTotalValue}>
            {formatPrice(estimatedTotal)}
          </Text>
        </View>

        <Pressable
          style={[
            styles.placeOrderButton,
            !canPlaceOrder && styles.disabledButton,
          ]}
          disabled={!canPlaceOrder}
          onPress={handlePlaceOrder}
        >
          {placingOrder ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.placeOrderText}>Place Order</Text>
              <Ionicons name="arrow-forward" size={19} color="#FFFFFF" />
            </>
          )}
        </Pressable>
      </View>
    </SafeAreaView>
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
    padding: 25,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.muted,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 17,
    paddingVertical: 13,
    gap: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: "900",
    color: COLORS.navy,
  },
  headerSubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 2,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 25,
  },
  section: {
    marginBottom: 21,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "900",
    color: COLORS.navy,
  },
  addressCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 9,
  },
  selectedAddressCard: {
    borderColor: COLORS.blue,
    borderWidth: 1.5,
    backgroundColor: "#F5F9FF",
  },
  addressTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  addressLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexWrap: "wrap",
  },
  addressLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.navy,
  },
  defaultBadge: {
    backgroundColor: "#E7F5EE",
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  defaultBadgeText: {
    color: COLORS.green,
    fontSize: 9,
    fontWeight: "900",
  },
  recipientName: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 3,
  },
  addressDetail: {
    fontSize: 12,
    color: COLORS.muted,
    lineHeight: 19,
  },
  addAddressButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingVertical: 10,
  },
  outlineButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.blue,
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  outlineButtonText: {
    color: COLORS.blue,
    fontSize: 13,
    fontWeight: "800",
  },
  emptyAddress: {
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 11,
    gap: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: COLORS.muted,
    flex: 1,
  },
  infoValue: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.navy,
    textAlign: "right",
    flex: 1,
  },
  quoteLoading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 15,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#FFF1F1",
    borderRadius: 10,
    padding: 13,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 12,
    flex: 1,
  },
  notesInput: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 13,
    minHeight: 95,
    fontSize: 13,
    color: COLORS.text,
  },
  characterCount: {
    textAlign: "right",
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 5,
  },
  paymentCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: COLORS.blue,
    borderRadius: 13,
    padding: 13,
    gap: 11,
  },
  paymentIcon: {
    width: 43,
    height: 43,
    borderRadius: 11,
    backgroundColor: "#E7F5EE",
    justifyContent: "center",
    alignItems: "center",
  },
  paymentDetails: {
    flex: 1,
  },
  paymentTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: COLORS.navy,
  },
  paymentSubtitle: {
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 3,
  },
  summaryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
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
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.navy,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 5,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: "900",
    color: COLORS.navy,
  },
  totalValue: {
    fontSize: 19,
    fontWeight: "900",
    color: COLORS.blue,
  },
  summaryNote: {
    fontSize: 10,
    color: COLORS.muted,
    lineHeight: 15,
    marginTop: 4,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 12,
  },
  bottomTotal: {
    flex: 1,
  },
  bottomTotalLabel: {
    fontSize: 10,
    color: COLORS.muted,
  },
  bottomTotalValue: {
    fontSize: 18,
    fontWeight: "900",
    color: COLORS.navy,
    marginTop: 2,
  },
  placeOrderButton: {
    flex: 1.2,
    minHeight: 49,
    borderRadius: 12,
    backgroundColor: COLORS.blue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  disabledButton: {
    opacity: 0.45,
  },
  placeOrderText: {
    fontSize: 13,
    fontWeight: "900",
    color: "#FFFFFF",
  },
  title: {
    fontSize: 20,
    fontWeight: "900",
    color: COLORS.navy,
    marginTop: 15,
  },
  mutedText: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: "center",
    lineHeight: 20,
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: COLORS.blue,
    paddingHorizontal: 25,
    paddingVertical: 13,
    borderRadius: 10,
    marginTop: 20,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
});
