import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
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

import { useAuth } from "../../../../contexts/AuthContext";
import {
    getMerchantAccess,
    type MerchantAccess,
} from "../../../../services/merchantAccessService";
import {
    adjustMerchantProductStock,
    getMerchantMode,
    getMerchantProductImageUrl,
    getMerchantProductInventoryHistory,
    getMerchantProducts,
    type AdjustMerchantStockInput,
    type InventoryHistory,
    type MerchantMode,
    type MerchantProduct,
} from "../../../../services/merchantProductService";

const C = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  bg: "#F5F8FC",
  muted: "#8492A6",
  border: "#E7EDF5",
  green: "#16865B",
  red: "#D64545",
};

type StockAction = AdjustMerchantStockInput["type"];

const ACTIONS: {
  type: StockAction;
  title: string;
  description: string;
}[] = [
  {
    type: "STOCK_IN",
    title: "Stock In",
    description: "Add new stock to inventory.",
  },
  {
    type: "STOCK_OUT",
    title: "Stock Out",
    description: "Remove stock from inventory.",
  },
  {
    type: "ADJUSTMENT",
    title: "Stock Adjustment",
    description: "Set the actual counted stock.",
  },
];

function getStockStatus(stock: number) {
  if (stock <= 0) {
    return {
      label: "OUT OF STOCK",
      color: C.red,
      background: "#FDECEC",
    };
  }

  if (stock <= 5) {
    return {
      label: "LOW STOCK",
      color: "#B76A13",
      background: "#FFF3E3",
    };
  }

  return {
    label: "IN STOCK",
    color: C.green,
    background: "#E6F5EE",
  };
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function MerchantInventoryScreen() {
  const { storeId } = useLocalSearchParams<{ storeId?: string }>();
  const { user } = useAuth();

  const [access, setAccess] = useState<MerchantAccess | null>(null);
  const [mode, setMode] = useState<MerchantMode | null>(null);
  const [products, setProducts] = useState<MerchantProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [selectedProduct, setSelectedProduct] =
    useState<MerchantProduct | null>(null);
  const [stockModalVisible, setStockModalVisible] = useState(false);
  const [stockAction, setStockAction] = useState<StockAction>("STOCK_IN");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [savingStock, setSavingStock] = useState(false);

  const [historyVisible, setHistoryVisible] = useState(false);
  const [history, setHistory] = useState<InventoryHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const loadInventory = useCallback(
    async (isRefresh = false) => {
      if (!user || !storeId) {
        setError("Store information is unavailable.");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError("");

        const result = await getMerchantAccess(user);
        const currentMode = getMerchantMode(result);

        if (!currentMode) {
          throw new Error("Merchant access is unavailable.");
        }

        if (result.mode === "OWNER") {
          const ownsStore = result.stores.some((store) => store.id === storeId);

          if (!ownsStore) {
            throw new Error("You do not have access to this store.");
          }
        } else if (result.mode === "STAFF") {
          const membership = result.stores.find(
            (item) => item.store.id === storeId,
          );

          if (!membership) {
            throw new Error("You are not assigned to this store.");
          }

          if (!membership.permissions.includes("INVENTORY_VIEW")) {
            throw new Error("You do not have permission to view inventory.");
          }
        } else {
          throw new Error("Merchant access is unavailable.");
        }

        setAccess(result);
        setMode(currentMode);

        const list = await getMerchantProducts(currentMode, storeId);
        setProducts(list);
      } catch (err) {
        setProducts([]);
        setAccess(null);
        setMode(null);
        setError(
          err instanceof Error ? err.message : "Unable to load inventory.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, storeId],
  );

  useFocusEffect(
    useCallback(() => {
      loadInventory();
    }, [loadInventory]),
  );

  const canManageInventory =
    access?.mode === "OWNER" ||
    (access?.mode === "STAFF" &&
      access.stores.some(
        (item) =>
          item.store.id === storeId &&
          item.permissions.includes("INVENTORY_MANAGE"),
      ));

  const summary = useMemo(() => {
    return {
      total: products.length,
      out: products.filter((item) => item.stock <= 0).length,
      low: products.filter((item) => item.stock > 0 && item.stock <= 5).length,
      inStock: products.filter((item) => item.stock > 5).length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return products;

    return products.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        (item.sku || "").toLowerCase().includes(term) ||
        (item.barcode || "").toLowerCase().includes(term),
    );
  }, [products, search]);

  const openStockModal = (product: MerchantProduct, action: StockAction) => {
    if (!canManageInventory) return;

    setSelectedProduct(product);
    setStockAction(action);
    setQuantity("");
    setReason("");
    setStockModalVisible(true);
  };

  const closeStockModal = () => {
    if (savingStock) return;

    setStockModalVisible(false);
    setSelectedProduct(null);
    setQuantity("");
    setReason("");
  };

  const submitStockAdjustment = async () => {
    if (!selectedProduct || !storeId || !mode) return;

    const parsedQuantity = Number(quantity);

    if (
      !quantity.trim() ||
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity <= 0 ||
      parsedQuantity > 1000000
    ) {
      Alert.alert(
        "Invalid Quantity",
        "Enter a whole number greater than zero.",
      );
      return;
    }

    const input: AdjustMerchantStockInput = {
      type: stockAction,
      quantity: parsedQuantity,
      reason: reason.trim() || undefined,
    };

    try {
      setSavingStock(true);

      await adjustMerchantProductStock(
        mode,
        storeId,
        selectedProduct.id,
        input,
      );

      setStockModalVisible(false);
      setSelectedProduct(null);
      setQuantity("");
      setReason("");

      await loadInventory(true);

      Alert.alert("Inventory Updated", "The stock has been updated.");
    } catch (err) {
      Alert.alert(
        "Unable to Update Stock",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setSavingStock(false);
    }
  };

  const openHistory = async (product: MerchantProduct) => {
    if (!storeId || !mode) return;

    setSelectedProduct(product);
    setHistory(null);
    setHistoryError("");
    setHistoryVisible(true);
    setHistoryLoading(true);

    try {
      const result = await getMerchantProductInventoryHistory(
        mode,
        storeId,
        product.id,
        1,
        20,
      );

      setHistory(result);
    } catch (err) {
      setHistoryError(
        err instanceof Error
          ? err.message
          : "Unable to load inventory history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const renderProduct = ({ item }: { item: MerchantProduct }) => {
    const imageUrl = getMerchantProductImageUrl(item.image);
    const status = getStockStatus(item.stock);

    return (
      <View style={styles.productCard}>
        <View style={styles.productTop}>
          <View style={styles.productImage}>
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={styles.image}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="cube-outline" size={29} color={C.muted} />
            )}
          </View>

          <View style={styles.productInfo}>
            <Text style={styles.productName} numberOfLines={2}>
              {item.name}
            </Text>

            <Text style={styles.productMeta}>
              SKU: {item.sku || "Not assigned"}
            </Text>

            <View
              style={[
                styles.statusBadge,
                { backgroundColor: status.background },
              ]}
            >
              <Text style={[styles.statusText, { color: status.color }]}>
                {status.label}
              </Text>
            </View>
          </View>

          <View style={styles.stockValue}>
            <Text style={styles.stockNumber}>{item.stock}</Text>
            <Text style={styles.stockLabel}>UNITS</Text>
          </View>
        </View>

        <View style={styles.productActions}>
          <Pressable
            style={styles.historyButton}
            onPress={() => openHistory(item)}
          >
            <Ionicons name="time-outline" size={16} color={C.navy} />
            <Text style={styles.historyButtonText}>History</Text>
          </Pressable>

          {canManageInventory && (
            <View style={styles.stockActionGroup}>
              <Pressable
                style={styles.stockInButton}
                onPress={() => openStockModal(item, "STOCK_IN")}
              >
                <Ionicons name="add" size={16} color={C.white} />
                <Text style={styles.stockInText}>Stock In</Text>
              </Pressable>

              <Pressable
                style={styles.stockOutButton}
                onPress={() => openStockModal(item, "STOCK_OUT")}
              >
                <Ionicons name="remove" size={16} color={C.red} />
                <Text style={styles.stockOutText}>Stock Out</Text>
              </Pressable>
            </View>
          )}
        </View>

        {canManageInventory && (
          <Pressable
            style={styles.adjustButton}
            onPress={() => openStockModal(item, "ADJUSTMENT")}
          >
            <Ionicons name="create-outline" size={15} color={C.blue} />
            <Text style={styles.adjustButtonText}>Set Actual Stock Count</Text>
          </Pressable>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={styles.muted}>Loading inventory...</Text>
      </View>
    );
  }

  if (error && !access) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={42} color={C.red} />
        <Text style={styles.errorTitle}>Unable to Open Inventory</Text>
        <Text style={styles.errorText}>{error}</Text>

        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Go Back</Text>
        </Pressable>

        <Pressable style={styles.retryButton} onPress={() => loadInventory()}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={21} color={C.navy} />
          </Pressable>

          <Text style={styles.headerCaption}>MOVO MERCHANT</Text>

          <View style={{ width: 40 }} />
        </View>

        <Text style={styles.heading}>Inventory</Text>

        <Text style={styles.subheading}>
          Monitor and manage your store stock.
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadInventory(true)}
            tintColor={C.blue}
          />
        }
      >
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{summary.total}</Text>
            <Text style={styles.summaryLabel}>Products</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={[styles.summaryNumber, { color: C.green }]}>
              {summary.inStock}
            </Text>
            <Text style={styles.summaryLabel}>In Stock</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={[styles.summaryNumber, { color: "#B76A13" }]}>
              {summary.low}
            </Text>
            <Text style={styles.summaryLabel}>Low Stock</Text>
          </View>

          <View style={styles.summaryCard}>
            <Text style={[styles.summaryNumber, { color: C.red }]}>
              {summary.out}
            </Text>
            <Text style={styles.summaryLabel}>Out of Stock</Text>
          </View>
        </View>

        <View style={styles.thresholdNote}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={C.blue}
          />
          <Text style={styles.thresholdText}>
            Low stock is defined as 1–5 units. Zero units means out of stock.
          </Text>
        </View>

        {!canManageInventory && (
          <View style={styles.permissionNote}>
            <Ionicons name="eye-outline" size={18} color={C.blue} />
            <Text style={styles.permissionText}>
              You have view-only inventory access. Stock adjustments require
              INVENTORY_MANAGE permission.
            </Text>
          </View>
        )}

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={19} color={C.muted} />

          <TextInput
            style={styles.searchInput}
            placeholder="Search product, SKU or barcode..."
            placeholderTextColor={C.muted}
            value={search}
            onChangeText={setSearch}
            autoCapitalize="none"
            returnKeyType="search"
          />

          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={19} color={C.muted} />
            </Pressable>
          )}
        </View>

        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>Product Inventory</Text>
          <Text style={styles.listCount}>{filteredProducts.length} items</Text>
        </View>

        {filteredProducts.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="file-tray-outline" size={44} color={C.muted} />
            <Text style={styles.emptyTitle}>
              {search ? "No matching products" : "No inventory records"}
            </Text>
            <Text style={styles.emptyText}>
              {search
                ? "Try another product name, SKU or barcode."
                : "Products added to this store will appear here."}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredProducts}
            keyExtractor={(item) => item.id}
            renderItem={renderProduct}
            scrollEnabled={false}
          />
        )}
      </ScrollView>

      <Modal
        visible={stockModalVisible}
        transparent
        animationType="slide"
        onRequestClose={closeStockModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Update Stock</Text>

              <Pressable onPress={closeStockModal} disabled={savingStock}>
                <Ionicons name="close-circle" size={26} color={C.muted} />
              </Pressable>
            </View>

            <Text style={styles.modalProductName}>{selectedProduct?.name}</Text>

            <Text style={styles.currentStock}>
              Current stock: {selectedProduct?.stock ?? 0} units
            </Text>

            <Text style={styles.fieldLabel}>Adjustment Type</Text>

            {ACTIONS.map((action) => (
              <Pressable
                key={action.type}
                style={[
                  styles.actionOption,
                  stockAction === action.type && styles.actionOptionActive,
                ]}
                onPress={() => {
                  setStockAction(action.type);
                  setQuantity("");
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.actionTitle,
                      stockAction === action.type && styles.actionTitleActive,
                    ]}
                  >
                    {action.title}
                  </Text>
                  <Text style={styles.actionDescription}>
                    {action.description}
                  </Text>
                </View>

                <Ionicons
                  name={
                    stockAction === action.type
                      ? "radio-button-on"
                      : "radio-button-off"
                  }
                  size={20}
                  color={stockAction === action.type ? C.blue : C.muted}
                />
              </Pressable>
            ))}

            <Text style={styles.fieldLabel}>
              {stockAction === "ADJUSTMENT"
                ? "Actual Counted Stock"
                : "Quantity"}
            </Text>

            <TextInput
              style={styles.quantityInput}
              value={quantity}
              onChangeText={setQuantity}
              placeholder="Enter quantity"
              placeholderTextColor={C.muted}
              keyboardType="number-pad"
              editable={!savingStock}
            />

            <Text style={styles.fieldLabel}>Reason (Optional)</Text>

            <TextInput
              style={styles.reasonInput}
              value={reason}
              onChangeText={setReason}
              placeholder="Enter reason for this adjustment..."
              placeholderTextColor={C.muted}
              multiline
              maxLength={500}
              editable={!savingStock}
            />

            <Pressable
              style={[
                styles.submitButton,
                savingStock && styles.disabledButton,
              ]}
              onPress={submitStockAdjustment}
              disabled={savingStock}
            >
              {savingStock ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <Text style={styles.submitButtonText}>
                  Confirm Stock Update
                </Text>
              )}
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={closeStockModal}
              disabled={savingStock}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={historyVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setHistoryVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.historyModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Inventory History</Text>

              <Pressable onPress={() => setHistoryVisible(false)}>
                <Ionicons name="close-circle" size={26} color={C.muted} />
              </Pressable>
            </View>

            <Text style={styles.modalProductName}>{selectedProduct?.name}</Text>

            {historyLoading ? (
              <View style={styles.historyLoading}>
                <ActivityIndicator size="large" color={C.blue} />
                <Text style={styles.muted}>Loading history...</Text>
              </View>
            ) : historyError ? (
              <View style={styles.empty}>
                <Ionicons name="alert-circle-outline" size={35} color={C.red} />
                <Text style={styles.errorText}>{historyError}</Text>
              </View>
            ) : !history?.transactions.length ? (
              <View style={styles.empty}>
                <Ionicons name="time-outline" size={38} color={C.muted} />
                <Text style={styles.emptyTitle}>No history yet</Text>
                <Text style={styles.emptyText}>
                  Stock transactions will appear here.
                </Text>
              </View>
            ) : (
              <FlatList
                data={history.transactions}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{ paddingBottom: 20 }}
                renderItem={({ item }) => (
                  <View style={styles.historyItem}>
                    <View style={styles.historyItemTop}>
                      <Text style={styles.historyType}>
                        {item.type.replace(/_/g, " ")}
                      </Text>
                      <Text style={styles.historyDate}>
                        {formatDate(item.createdAt)}
                      </Text>
                    </View>

                    <View style={styles.historyStockRow}>
                      <Text style={styles.historyStock}>
                        {item.previousStock} → {item.newStock} units
                      </Text>
                      <Text
                        style={[
                          styles.historyQuantity,
                          {
                            color:
                              item.newStock >= item.previousStock
                                ? C.green
                                : C.red,
                          },
                        ]}
                      >
                        {item.type === "ADJUSTMENT"
                          ? "Adjusted"
                          : `${item.type === "STOCK_IN" ? "+" : "-"}${item.quantity}`}
                      </Text>
                    </View>

                    <Text style={styles.historyReason}>
                      Reason: {item.reason || "No reason provided"}
                    </Text>

                    <Text style={styles.historyPerformer}>
                      By:{" "}
                      {item.performedBy
                        ? `${item.performedBy.firstName} ${item.performedBy.lastName}`
                        : "Unknown user"}
                    </Text>
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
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
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
    backgroundColor: C.bg,
  },
  header: {
    backgroundColor: C.white,
    paddingTop: 55,
    paddingHorizontal: 20,
    paddingBottom: 23,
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
    backgroundColor: "#EEF2F7",
    justifyContent: "center",
    alignItems: "center",
  },
  headerCaption: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
  heading: {
    color: C.navy,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 24,
  },
  subheading: {
    color: C.muted,
    fontSize: 12,
    marginTop: 6,
  },
  content: {
    padding: 17,
    paddingBottom: 35,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  summaryCard: {
    width: "48%",
    flexGrow: 1,
    backgroundColor: C.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.border,
    padding: 15,
  },
  summaryNumber: {
    color: C.navy,
    fontSize: 23,
    fontWeight: "900",
  },
  summaryLabel: {
    color: C.muted,
    fontSize: 10,
    marginTop: 4,
    fontWeight: "600",
  },
  thresholdNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    backgroundColor: "#EAF2FF",
    padding: 12,
    borderRadius: 12,
    marginTop: 13,
  },
  thresholdText: {
    flex: 1,
    color: C.navy,
    fontSize: 10,
    lineHeight: 15,
  },
  permissionNote: {
    flexDirection: "row",
    gap: 9,
    backgroundColor: "#FFF3E3",
    padding: 12,
    borderRadius: 12,
    marginTop: 10,
  },
  permissionText: {
    flex: 1,
    color: C.navy,
    fontSize: 10,
    lineHeight: 15,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderRadius: 13,
    marginTop: 17,
    paddingHorizontal: 13,
    height: 49,
    borderWidth: 1,
    borderColor: C.border,
    gap: 9,
  },
  searchInput: {
    flex: 1,
    color: C.navy,
    fontSize: 12,
  },
  listHeader: {
    marginTop: 23,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  listTitle: {
    color: C.navy,
    fontSize: 16,
    fontWeight: "900",
  },
  listCount: {
    color: C.muted,
    fontSize: 11,
  },
  productCard: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 13,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: C.border,
  },
  productTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  productImage: {
    width: 65,
    height: 65,
    borderRadius: 12,
    backgroundColor: "#EEF2F7",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "800",
  },
  productMeta: {
    color: C.muted,
    fontSize: 9,
    marginTop: 4,
  },
  statusBadge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    marginTop: 7,
  },
  statusText: {
    fontSize: 8,
    fontWeight: "900",
  },
  stockValue: {
    alignItems: "center",
    minWidth: 45,
  },
  stockNumber: {
    color: C.navy,
    fontSize: 22,
    fontWeight: "900",
  },
  stockLabel: {
    color: C.muted,
    fontSize: 8,
    fontWeight: "800",
    marginTop: 2,
  },
  productActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 8,
  },
  historyButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 8,
  },
  historyButtonText: {
    color: C.navy,
    fontSize: 10,
    fontWeight: "800",
  },
  stockActionGroup: {
    flexDirection: "row",
    gap: 7,
  },
  stockInButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: C.blue,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
  },
  stockInText: {
    color: C.white,
    fontSize: 9,
    fontWeight: "800",
  },
  stockOutButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "#FDECEC",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
  },
  stockOutText: {
    color: C.red,
    fontSize: 9,
    fontWeight: "800",
  },
  adjustButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 9,
    padding: 9,
    borderRadius: 9,
    backgroundColor: "#EAF2FF",
  },
  adjustButtonText: {
    color: C.blue,
    fontSize: 10,
    fontWeight: "800",
  },
  empty: {
    alignItems: "center",
    paddingTop: 45,
    paddingHorizontal: 25,
  },
  emptyTitle: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 12,
  },
  emptyText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
    marginTop: 7,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "#00000070",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: C.white,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    padding: 20,
    paddingBottom: 30,
    maxHeight: "92%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    color: C.navy,
    fontSize: 18,
    fontWeight: "900",
  },
  modalProductName: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 15,
  },
  currentStock: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5,
    marginBottom: 14,
  },
  fieldLabel: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 13,
    marginBottom: 7,
  },
  actionOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 11,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 11,
    marginBottom: 7,
  },
  actionOptionActive: {
    borderColor: C.blue,
    backgroundColor: "#F1F6FF",
  },
  actionTitle: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
  },
  actionTitleActive: {
    color: C.blue,
  },
  actionDescription: {
    color: C.muted,
    fontSize: 9,
    marginTop: 3,
  },
  quantityInput: {
    height: 46,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    color: C.navy,
    fontSize: 14,
  },
  reasonInput: {
    minHeight: 65,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: C.navy,
    fontSize: 11,
    textAlignVertical: "top",
  },
  submitButton: {
    backgroundColor: C.blue,
    paddingVertical: 14,
    borderRadius: 11,
    alignItems: "center",
    marginTop: 20,
  },
  disabledButton: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "900",
  },
  cancelButton: {
    paddingVertical: 12,
    alignItems: "center",
  },
  cancelButtonText: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "800",
  },
  historyModal: {
    backgroundColor: C.white,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    padding: 20,
    paddingBottom: 30,
    height: "75%",
  },
  historyLoading: {
    alignItems: "center",
    justifyContent: "center",
    padding: 35,
  },
  historyItem: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
  },
  historyItemTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  historyType: {
    color: C.navy,
    fontSize: 10,
    fontWeight: "900",
  },
  historyDate: {
    color: C.muted,
    fontSize: 9,
    flexShrink: 1,
    textAlign: "right",
  },
  historyStockRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
  },
  historyStock: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "800",
  },
  historyQuantity: {
    fontSize: 11,
    fontWeight: "900",
  },
  historyReason: {
    color: C.muted,
    fontSize: 10,
    marginTop: 9,
  },
  historyPerformer: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
  },
  muted: {
    color: C.muted,
    fontSize: 12,
    marginTop: 12,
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
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 8,
  },
  retryButtonText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
  },
});
