import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "../../../../../contexts/AuthContext";
import {
  getMerchantAccess,
  type MerchantAccess,
} from "../../../../../services/merchantAccessService";
import {
  activateMerchantProduct,
  adjustMerchantProductStock,
  deactivateMerchantProduct,
  getMerchantMode,
  getMerchantProductImageUrl,
  getMerchantProductInventoryHistory,
  getMerchantProducts,
  updateMerchantProduct,
  uploadMerchantProductImage,
  type AdjustMerchantStockInput,
  type InventoryHistory,
  type MerchantMode,
  type MerchantProduct,
} from "../../../../../services/merchantProductService";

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

export default function MerchantProductDetailsScreen() {
  const { storeId, productId } = useLocalSearchParams<{
    storeId: string;
    productId: string;
  }>();

  const { user } = useAuth();

  const [access, setAccess] = useState<MerchantAccess | null>(null);
  const [mode, setMode] = useState<MerchantMode | null>(null);
  const [product, setProduct] = useState<MerchantProduct | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [stockOpen, setStockOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [price, setPrice] = useState("");
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);

  const [stockAction, setStockAction] = useState<StockAction>("STOCK_IN");
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockReason, setStockReason] = useState("");

  const [history, setHistory] = useState<InventoryHistory | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadProduct = useCallback(async () => {
    if (!user || !storeId || !productId) {
      setError("Product information is unavailable.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const result = await getMerchantAccess(user);

      let validatedMode: MerchantMode | null = null;

      if (result.mode === "OWNER") {
        const ownsStore = result.stores.some((store) => store.id === storeId);

        if (!ownsStore) {
          throw new Error("You do not have access to this store.");
        }

        validatedMode = "OWNER";
      } else if (result.mode === "STAFF") {
        const membership = result.stores.find(
          (item) => item.store.id === storeId,
        );

        if (!membership) {
          throw new Error("You are not assigned to this store.");
        }

        if (!membership.permissions.includes("PRODUCTS_VIEW")) {
          throw new Error("You do not have permission to view products.");
        }

        validatedMode = "STAFF";
      } else {
        throw new Error("Merchant access is unavailable.");
      }

      const resolvedMode = getMerchantMode(result);

      if (!resolvedMode || resolvedMode !== validatedMode) {
        throw new Error("Merchant access is unavailable.");
      }

      const productList = await getMerchantProducts(resolvedMode, storeId);

      const selectedProduct = productList.find((item) => item.id === productId);

      if (!selectedProduct) {
        throw new Error("Product not found in this store.");
      }

      setAccess(result);
      setMode(resolvedMode);
      setProduct(selectedProduct);
    } catch (err) {
      setProduct(null);
      setAccess(null);
      setMode(null);
      setError(err instanceof Error ? err.message : "Unable to load product.");
    } finally {
      setLoading(false);
    }
  }, [user, storeId, productId]);

  useFocusEffect(
    useCallback(() => {
      loadProduct();
    }, [loadProduct]),
  );

  const isOwner = access?.mode === "OWNER";

  const staffPermissions =
    access?.mode === "STAFF"
      ? (access.stores.find((item) => item.store.id === storeId)?.permissions ??
        [])
      : [];

  const canUpdateProducts =
    isOwner || staffPermissions.includes("PRODUCTS_UPDATE");

  const canManageInventory =
    isOwner || staffPermissions.includes("INVENTORY_MANAGE");

  const canViewInventory =
    isOwner || staffPermissions.includes("INVENTORY_VIEW");

  const imageUrl = getMerchantProductImageUrl(product?.image);

  const formatPrice = (value: number) =>
    `₱${Number(value).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const formatDate = (value: string) =>
    new Date(value).toLocaleString("en-PH", {
      dateStyle: "medium",
      timeStyle: "short",
    });

  const openEdit = () => {
    if (!product || !canUpdateProducts) return;

    setName(product.name);
    setDescription(product.description || "");
    setSku(product.sku || "");
    setBarcode(product.barcode || "");
    setPrice(String(product.price));
    setImageUri(null);
    setImageName(null);
    setImageMimeType(null);
    setEditOpen(true);
  };

  const chooseEditImage = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow photo library access to select a product image.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const selected = result.assets[0];

      setImageUri(selected.uri);
      setImageName(selected.fileName || "product-image.jpg");
      setImageMimeType(selected.mimeType || "image/jpeg");
    } catch {
      Alert.alert("Image Error", "Unable to select an image.");
    }
  };

  const handleSaveEdit = async () => {
    if (!product || !mode || !storeId || !canUpdateProducts) {
      return;
    }

    const cleanName = name.trim();
    const cleanPrice = Number(price);

    if (cleanName.length < 2) {
      Alert.alert("Invalid Product", "Please enter a valid product name.");
      return;
    }

    if (!Number.isFinite(cleanPrice) || cleanPrice <= 0) {
      Alert.alert("Invalid Price", "Please enter a valid product price.");
      return;
    }

    if (description.trim().length > 2000) {
      Alert.alert(
        "Description Too Long",
        "Description cannot exceed 2,000 characters.",
      );
      return;
    }

    try {
      setSaving(true);

      let uploadedImage: string | undefined;

      if (imageUri) {
        uploadedImage = await uploadMerchantProductImage(mode, storeId, {
          uri: imageUri,
          fileName: imageName,
          mimeType: imageMimeType,
        });
      }

      const updated = await updateMerchantProduct(mode, storeId, product.id, {
        name: cleanName,
        description: description.trim(),
        sku: sku.trim(),
        barcode: barcode.trim(),
        price: cleanPrice,
        ...(uploadedImage ? { image: uploadedImage } : {}),
      });

      setProduct(updated);
      setEditOpen(false);

      Alert.alert("Success", "Product updated successfully.");
    } catch (err) {
      Alert.alert(
        "Update Failed",
        err instanceof Error ? err.message : "Unable to update product.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleProductStatus = () => {
    if (!product || !mode || !storeId || !canUpdateProducts) return;

    const isActive = product.status === "ACTIVE";

    if (product.status === "OUT_OF_STOCK") {
      Alert.alert(
        "Out of Stock",
        "Add stock first. The product will automatically become active when stock is replenished.",
      );
      return;
    }

    if (!isActive && product.stock <= 0) {
      Alert.alert(
        "Cannot Activate",
        "This product has zero stock. Please add stock before activating it.",
      );
      return;
    }

    const action = isActive ? "deactivate" : "activate";

    Alert.alert(
      isActive ? "Deactivate Product?" : "Activate Product?",
      isActive
        ? "This product will no longer be available for customers to order."
        : "This product will become available to customers, subject to store coverage and availability.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: isActive ? "Deactivate" : "Activate",
          style: isActive ? "destructive" : "default",
          onPress: async () => {
            try {
              setSaving(true);

              const updated = isActive
                ? await deactivateMerchantProduct(mode, storeId, product.id)
                : await activateMerchantProduct(mode, storeId, product.id);

              setProduct(updated);

              Alert.alert(
                "Success",
                isActive
                  ? "Product deactivated successfully."
                  : "Product activated successfully.",
              );
            } catch (err) {
              Alert.alert(
                "Action Failed",
                err instanceof Error
                  ? err.message
                  : `Unable to ${action} product.`,
              );
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  const openStockAdjustment = () => {
    if (!product || !canManageInventory) return;

    setStockAction("STOCK_IN");
    setStockQuantity("");
    setStockReason("");
    setStockOpen(true);
  };

  const handleStockAdjustment = async () => {
    if (!product || !mode || !storeId || !canManageInventory) {
      return;
    }

    const quantity = Number(stockQuantity);

    if (!Number.isInteger(quantity) || quantity <= 0 || quantity > 1000000) {
      Alert.alert(
        "Invalid Quantity",
        "Enter a whole number greater than zero.",
      );
      return;
    }

    if (stockReason.trim().length > 500) {
      Alert.alert("Invalid Reason", "Reason cannot exceed 500 characters.");
      return;
    }

    try {
      setSaving(true);

      const result = await adjustMerchantProductStock(
        mode,
        storeId,
        product.id,
        {
          type: stockAction,
          quantity,
          ...(stockReason.trim() ? { reason: stockReason.trim() } : {}),
        },
      );

      setProduct(result.product);
      setStockOpen(false);

      Alert.alert("Stock Updated", `New stock: ${result.product.stock}`);
    } catch (err) {
      Alert.alert(
        "Stock Adjustment Failed",
        err instanceof Error ? err.message : "Unable to adjust product stock.",
      );
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async () => {
    if (!product || !mode || !storeId || !canViewInventory) return;

    try {
      setHistoryLoading(true);
      setHistoryOpen(true);

      const result = await getMerchantProductInventoryHistory(
        mode,
        storeId,
        product.id,
        1,
        20,
      );

      setHistory(result);
    } catch (err) {
      setHistory(null);
      Alert.alert(
        "Inventory History",
        err instanceof Error
          ? err.message
          : "Unable to load inventory history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const statusColor =
    product?.status === "ACTIVE"
      ? C.green
      : product?.status === "OUT_OF_STOCK"
        ? C.red
        : C.orange;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={styles.muted}>Loading product...</Text>
      </View>
    );
  }

  if (error || !product || !mode) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={44} color={C.red} />
        <Text style={styles.errorTitle}>Unable to Open Product</Text>
        <Text style={styles.errorText}>
          {error || "Product information is unavailable."}
        </Text>

        <Pressable style={styles.primaryButton} onPress={() => loadProduct()}>
          <Text style={styles.primaryButtonText}>Try Again</Text>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={() => router.back()}>
          <Text style={styles.secondaryButtonText}>Go Back</Text>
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

        <Text style={styles.heading}>Product Details</Text>

        <Text style={styles.subheading}>
          Manage your product information and inventory.
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.productCard}>
          <View style={styles.mainImage}>
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={styles.image}
                resizeMode="contain"
              />
            ) : (
              <Ionicons name="image-outline" size={55} color={C.muted} />
            )}
          </View>

          <Text style={styles.productName}>{product.name}</Text>

          <View
            style={[
              styles.statusBadge,
              { backgroundColor: `${statusColor}18` },
            ]}
          >
            <Text style={[styles.statusText, { color: statusColor }]}>
              {product.status.replace(/_/g, " ")}
            </Text>
          </View>

          <Text style={styles.price}>{formatPrice(product.price)}</Text>

          <View style={styles.detailGrid}>
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>AVAILABLE STOCK</Text>
              <Text style={styles.detailValue}>{product.stock}</Text>
            </View>

            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>SKU</Text>
              <Text style={styles.detailValue}>
                {product.sku || "Not assigned"}
              </Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Barcode</Text>
            <Text style={styles.infoValue}>
              {product.barcode || "Not available"}
            </Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Category</Text>
            <Text style={styles.infoValue}>
              {product.category?.name || "Uncategorized"}
            </Text>
          </View>

          <View style={styles.descriptionBox}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>
              {product.description || "No product description."}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionHeading}>Product Actions</Text>

        {canUpdateProducts && (
          <>
            <Pressable
              style={styles.primaryAction}
              onPress={openEdit}
              disabled={saving}
            >
              <Ionicons name="create-outline" size={20} color={C.white} />
              <Text style={styles.primaryActionText}>Edit Product</Text>
            </Pressable>

            {product.status !== "OUT_OF_STOCK" && (
              <Pressable
                style={[
                  styles.statusAction,
                  product.status === "ACTIVE"
                    ? styles.deactivateAction
                    : styles.activateAction,
                ]}
                onPress={handleProductStatus}
                disabled={saving}
              >
                <Ionicons
                  name={
                    product.status === "ACTIVE"
                      ? "eye-off-outline"
                      : "checkmark-circle-outline"
                  }
                  size={20}
                  color={product.status === "ACTIVE" ? C.red : C.green}
                />
                <Text
                  style={[
                    styles.statusActionText,
                    {
                      color: product.status === "ACTIVE" ? C.red : C.green,
                    },
                  ]}
                >
                  {product.status === "ACTIVE"
                    ? "Deactivate Product"
                    : "Activate Product"}
                </Text>
              </Pressable>
            )}
          </>
        )}

        {canManageInventory && (
          <Pressable
            style={styles.secondaryAction}
            onPress={openStockAdjustment}
            disabled={saving}
          >
            <Ionicons name="swap-vertical-outline" size={20} color={C.blue} />
            <Text style={styles.secondaryActionText}>Adjust Stock</Text>
          </Pressable>
        )}

        {canViewInventory && (
          <Pressable
            style={styles.secondaryAction}
            onPress={openHistory}
            disabled={saving}
          >
            <Ionicons name="time-outline" size={20} color={C.blue} />
            <Text style={styles.secondaryActionText}>Inventory History</Text>
          </Pressable>
        )}

        {!canUpdateProducts && !canManageInventory && !canViewInventory && (
          <Text style={styles.permissionNote}>
            You have view-only access to this product.
          </Text>
        )}
      </ScrollView>

      {saving && (
        <View style={styles.savingOverlay}>
          <ActivityIndicator size="large" color={C.white} />
          <Text style={styles.savingText}>Processing...</Text>
        </View>
      )}

      {/* EDIT PRODUCT MODAL */}
      <Modal
        visible={editOpen}
        animationType="slide"
        onRequestClose={() => {
          if (!saving) {
            setEditOpen(false);
          }
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalScreen}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setEditOpen(false)} disabled={saving}>
              <Ionicons name="close" size={25} color={C.navy} />
            </Pressable>
            <Text style={styles.modalTitle}>Edit Product</Text>
            <View style={{ width: 25 }} />
          </View>

          <ScrollView
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            <Pressable
              style={styles.imagePicker}
              onPress={chooseEditImage}
              disabled={saving}
            >
              {imageUri ? (
                <Image
                  source={{ uri: imageUri }}
                  style={styles.editImage}
                  resizeMode="contain"
                />
              ) : (
                <>
                  <Ionicons name="camera-outline" size={30} color={C.blue} />
                  <Text style={styles.imagePickerText}>
                    Change Product Image
                  </Text>
                </>
              )}
            </Pressable>

            <Text style={styles.fieldLabel}>Product Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Product name"
            />

            <Text style={styles.fieldLabel}>Description</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={description}
              onChangeText={setDescription}
              placeholder="Product description"
              multiline
            />

            <Text style={styles.fieldLabel}>SKU</Text>
            <TextInput
              style={styles.input}
              value={sku}
              onChangeText={setSku}
              placeholder="SKU"
              autoCapitalize="characters"
            />

            <Text style={styles.fieldLabel}>Barcode</Text>
            <TextInput
              style={styles.input}
              value={barcode}
              onChangeText={setBarcode}
              placeholder="Barcode"
              keyboardType="numeric"
            />

            <Text style={styles.fieldLabel}>Price *</Text>
            <TextInput
              style={styles.input}
              value={price}
              onChangeText={setPrice}
              placeholder="0.00"
              keyboardType="decimal-pad"
            />

            <Pressable
              style={styles.saveButton}
              onPress={handleSaveEdit}
              disabled={saving}
            >
              <Text style={styles.saveButtonText}>Save Changes</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>

      {/* STOCK ADJUSTMENT MODAL */}
      <Modal
        visible={stockOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!saving) {
            setStockOpen(false);
          }
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.dialog}>
            <Text style={styles.dialogTitle}>Adjust Stock</Text>
            <Text style={styles.dialogSubtitle}>
              Current stock: {product.stock}
            </Text>

            <View style={styles.stockOptions}>
              {(
                [
                  ["STOCK_IN", "Stock In"],
                  ["STOCK_OUT", "Stock Out"],
                  ["ADJUSTMENT", "Set Actual"],
                ] as [StockAction, string][]
              ).map(([value, label]) => (
                <Pressable
                  key={value}
                  style={[
                    styles.stockOption,
                    stockAction === value && styles.stockOptionSelected,
                  ]}
                  onPress={() => setStockAction(value)}
                >
                  <Text
                    style={[
                      styles.stockOptionText,
                      stockAction === value && styles.stockOptionTextSelected,
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>
              {stockAction === "ADJUSTMENT" ? "Actual Stock Count" : "Quantity"}
            </Text>

            <TextInput
              style={styles.input}
              value={stockQuantity}
              onChangeText={setStockQuantity}
              keyboardType="number-pad"
              placeholder="Enter quantity"
            />

            <Text style={styles.fieldLabel}>Reason (Optional)</Text>
            <TextInput
              style={styles.input}
              value={stockReason}
              onChangeText={setStockReason}
              placeholder="Reason for adjustment"
              maxLength={500}
            />

            <Pressable
              style={styles.saveButton}
              onPress={handleStockAdjustment}
              disabled={saving}
            >
              <Text style={styles.saveButtonText}>Save Stock Adjustment</Text>
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setStockOpen(false)}
              disabled={saving}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* INVENTORY HISTORY MODAL */}
      <Modal
        visible={historyOpen}
        animationType="slide"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.modalScreen}>
          <View style={styles.modalHeader}>
            <Pressable onPress={() => setHistoryOpen(false)}>
              <Ionicons name="close" size={25} color={C.navy} />
            </Pressable>
            <Text style={styles.modalTitle}>Inventory History</Text>
            <View style={{ width: 25 }} />
          </View>

          {historyLoading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={C.blue} />
              <Text style={styles.muted}>Loading history...</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.modalContent}>
              <Text style={styles.historyProductName}>
                {history?.product.name || product.name}
              </Text>

              <Text style={styles.historySubtitle}>
                Showing the latest 20 inventory transactions.
              </Text>

              {!history || history.transactions.length === 0 ? (
                <View style={styles.emptyHistory}>
                  <Ionicons
                    name="file-tray-outline"
                    size={40}
                    color={C.muted}
                  />
                  <Text style={styles.muted}>
                    No inventory transactions yet.
                  </Text>
                </View>
              ) : (
                history.transactions.map((transaction) => (
                  <View key={transaction.id} style={styles.transactionCard}>
                    <View style={styles.transactionTop}>
                      <Text style={styles.transactionType}>
                        {transaction.type.replace(/_/g, " ")}
                      </Text>
                      <Text style={styles.transactionQuantity}>
                        {transaction.quantity > 0 ? "+" : ""}
                        {transaction.quantity}
                      </Text>
                    </View>

                    <Text style={styles.transactionStock}>
                      {transaction.previousStock} → {transaction.newStock}
                    </Text>

                    {transaction.reason ? (
                      <Text style={styles.transactionReason}>
                        {transaction.reason}
                      </Text>
                    ) : null}

                    <Text style={styles.transactionDate}>
                      {formatDate(transaction.createdAt)}
                    </Text>

                    {transaction.performedBy && (
                      <Text style={styles.transactionDate}>
                        By: {transaction.performedBy.firstName}{" "}
                        {transaction.performedBy.lastName}
                      </Text>
                    )}
                  </View>
                ))
              )}
            </ScrollView>
          )}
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
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 25,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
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
    paddingBottom: 40,
  },
  productCard: {
    backgroundColor: C.white,
    borderRadius: 17,
    padding: 17,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
  },
  mainImage: {
    width: 190,
    height: 190,
    borderRadius: 15,
    backgroundColor: "#F1F4F8",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  image: {
    width: "100%",
    height: "100%",
  },
  productName: {
    color: C.navy,
    fontSize: 19,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 17,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 10,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "900",
  },
  price: {
    color: C.blue,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 12,
  },
  detailGrid: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
    marginTop: 20,
  },
  detailItem: {
    flex: 1,
    backgroundColor: C.bg,
    borderRadius: 12,
    padding: 13,
  },
  detailLabel: {
    color: C.muted,
    fontSize: 9,
    fontWeight: "800",
  },
  detailValue: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 7,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  infoLabel: {
    color: C.muted,
    fontSize: 11,
  },
  infoValue: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "700",
    maxWidth: "65%",
    textAlign: "right",
  },
  descriptionBox: {
    width: "100%",
    marginTop: 17,
  },
  sectionTitle: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "900",
  },
  description: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8,
  },
  sectionHeading: {
    color: C.navy,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 25,
    marginBottom: 12,
  },
  primaryAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.blue,
    borderRadius: 13,
    padding: 15,
    gap: 9,
    marginBottom: 10,
  },
  primaryActionText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },
  statusAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    padding: 14,
    gap: 9,
    marginBottom: 10,
  },
  activateAction: {
    backgroundColor: "#E6F5EE",
  },
  deactivateAction: {
    backgroundColor: "#FDECEC",
  },
  statusActionText: {
    fontSize: 13,
    fontWeight: "800",
  },
  secondaryAction: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    padding: 14,
    gap: 9,
    marginBottom: 10,
  },
  secondaryActionText: {
    color: C.blue,
    fontSize: 13,
    fontWeight: "800",
  },
  permissionNote: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    padding: 15,
  },
  modalScreen: {
    flex: 1,
    backgroundColor: C.bg,
  },
  modalHeader: {
    backgroundColor: C.white,
    paddingTop: 55,
    paddingHorizontal: 18,
    paddingBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  modalTitle: {
    color: C.navy,
    fontSize: 16,
    fontWeight: "900",
  },
  modalContent: {
    padding: 18,
    paddingBottom: 45,
  },
  imagePicker: {
    height: 155,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    borderStyle: "dashed",
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
    overflow: "hidden",
  },
  editImage: {
    width: "100%",
    height: "100%",
  },
  imagePickerText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 8,
  },
  fieldLabel: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 7,
    marginTop: 12,
  },
  input: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 12,
    color: C.navy,
    fontSize: 13,
  },
  multilineInput: {
    minHeight: 95,
    textAlignVertical: "top",
  },
  saveButton: {
    backgroundColor: C.blue,
    borderRadius: 12,
    padding: 15,
    alignItems: "center",
    marginTop: 22,
  },
  saveButtonText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "900",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "#00000070",
    justifyContent: "center",
    padding: 20,
  },
  dialog: {
    backgroundColor: C.white,
    borderRadius: 18,
    padding: 19,
  },
  dialogTitle: {
    color: C.navy,
    fontSize: 18,
    fontWeight: "900",
  },
  dialogSubtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 6,
  },
  stockOptions: {
    flexDirection: "row",
    gap: 6,
    marginTop: 20,
  },
  stockOption: {
    flex: 1,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: "center",
  },
  stockOptionSelected: {
    backgroundColor: "#EAF2FF",
    borderColor: C.blue,
  },
  stockOptionText: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "700",
  },
  stockOptionTextSelected: {
    color: C.blue,
  },
  cancelButton: {
    padding: 13,
    alignItems: "center",
    marginTop: 5,
  },
  cancelButtonText: {
    color: C.muted,
    fontSize: 12,
    fontWeight: "800",
  },
  historyProductName: {
    color: C.navy,
    fontSize: 17,
    fontWeight: "900",
  },
  historySubtitle: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5,
    marginBottom: 16,
  },
  emptyHistory: {
    alignItems: "center",
    padding: 30,
  },
  transactionCard: {
    backgroundColor: C.white,
    borderRadius: 13,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  transactionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  transactionType: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "900",
  },
  transactionQuantity: {
    color: C.blue,
    fontSize: 15,
    fontWeight: "900",
  },
  transactionStock: {
    color: C.navy,
    fontSize: 12,
    marginTop: 8,
  },
  transactionReason: {
    color: C.muted,
    fontSize: 11,
    marginTop: 6,
  },
  transactionDate: {
    color: C.muted,
    fontSize: 10,
    marginTop: 7,
  },
  savingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#102A4C99",
    justifyContent: "center",
    alignItems: "center",
  },
  savingText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 10,
  },
  muted: {
    color: C.muted,
    fontSize: 12,
    marginTop: 10,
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
  secondaryButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 8,
  },
  secondaryButtonText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
  },
});
