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

import { CameraView, useCameraPermissions } from "expo-camera";
import { useAuth } from "../../../../../contexts/AuthContext";
import {
  getMerchantAccess,
  type MerchantAccess,
} from "../../../../../services/merchantAccessService";
import {
  createMerchantProduct,
  getMerchantMode,
  getMerchantProductCategories,
  lookupMerchantProductBarcode,
  uploadMerchantProductImage,
  type BarcodeLookupProduct,
  type MerchantMode,
  type MerchantProductCategory,
} from "../../../../../services/merchantProductService";

const C = {
  navy: "#102A4C",
  blue: "#2878E5",
  orange: "#FF9F43",
  white: "#FFFFFF",
  bg: "#F5F8FC",
  muted: "#8492A6",
  border: "#E7EDF5",
  red: "#D64545",
  green: "#16865B",
};

export default function AddMerchantProductScreen() {
  const { storeId } = useLocalSearchParams<{ storeId: string }>();
  const { user } = useAuth();

  const [access, setAccess] = useState<MerchantAccess | null>(null);
  const [mode, setMode] = useState<MerchantMode | null>(null);
  const [categories, setCategories] = useState<MerchantProductCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [barcodeSearching, setBarcodeSearching] = useState(false);
  const [barcodeResult, setBarcodeResult] =
    useState<BarcodeLookupProduct | null>(null);
  const [lookupImage, setLookupImage] = useState<string | null>(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadFormData = useCallback(async () => {
    if (!user || !storeId) {
      setError("Store information is unavailable.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const result = await getMerchantAccess(user);
      const currentMode = getMerchantMode(result);

      if (result.mode === "OWNER") {
        const allowed = result.stores.some((store) => store.id === storeId);

        if (!allowed) {
          throw new Error("You do not have access to this store.");
        }
      } else if (result.mode === "STAFF") {
        const membership = result.stores.find(
          (item) => item.store.id === storeId,
        );

        if (!membership) {
          throw new Error("You are not assigned to this store.");
        }

        if (!membership.permissions.includes("PRODUCTS_CREATE")) {
          throw new Error("You do not have permission to create products.");
        }
      } else {
        throw new Error("Merchant access is unavailable.");
      }

      if (!currentMode) {
        throw new Error("Merchant access is unavailable.");
      }

      setAccess(result);
      setMode(currentMode);

      const resultCategories = await getMerchantProductCategories(
        currentMode,
        storeId,
      );

      setCategories(resultCategories);
    } catch (err) {
      setAccess(null);
      setMode(null);
      setError(
        err instanceof Error ? err.message : "Unable to load product form.",
      );
    } finally {
      setLoading(false);
    }
  }, [user, storeId]);

  useFocusEffect(
    useCallback(() => {
      loadFormData();
    }, [loadFormData]),
  );

  const chooseImage = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Photo Permission Required",
          "Please allow MOVO to access your photos to select a product image.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (result.canceled || !result.assets.length) return;

      const asset = result.assets[0];

      setImageUri(asset.uri);
      setImageName(asset.fileName ?? null);
      setImageMimeType(asset.mimeType ?? "image/jpeg");
    } catch {
      Alert.alert("Image Error", "Unable to select the product image.");
    }
  };

  const openBarcodeScanner = async () => {
    if (!cameraPermission?.granted) {
      const permission = await requestCameraPermission();

      if (!permission.granted) {
        Alert.alert(
          "Camera Permission Required",
          "Please allow MOVO to access your camera to scan product barcodes.",
        );
        return;
      }
    }

    setScanned(false);
    setScannerOpen(true);
  };

  const handleBarcodeScanned = ({ data }: { data: string; type: string }) => {
    if (scanned) return;

    setScanned(true);
    setBarcode(data);
    setScannerOpen(false);

    Alert.alert("Barcode Scanned", `Barcode: ${data}`);
  };

  const handleSave = async () => {
    if (!storeId || !mode || !access) {
      Alert.alert("Unavailable", "Store access has not been verified.");
      return;
    }

    const trimmedName = name.trim();
    const parsedPrice = Number(price);
    const parsedStock = Number(stock);

    if (trimmedName.length < 2) {
      Alert.alert("Product Name Required", "Enter at least 2 characters.");
      return;
    }

    if (!price.trim() || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      Alert.alert("Invalid Price", "Enter a valid price greater than zero.");
      return;
    }

    if (
      !stock.trim() ||
      !Number.isInteger(parsedStock) ||
      parsedStock < 0 ||
      parsedStock > 1000000
    ) {
      Alert.alert(
        "Invalid Stock",
        "Stock must be a whole number from 0 to 1,000,000.",
      );
      return;
    }

    if (description.trim().length > 2000) {
      Alert.alert(
        "Description Too Long",
        "Description must not exceed 2,000 characters.",
      );
      return;
    }

    setSaving(true);

    try {
      let uploadedImage: string | undefined;

      if (imageUri) {
        uploadedImage = await uploadMerchantProductImage(mode, storeId, {
          uri: imageUri,
          fileName: imageName,
          mimeType: imageMimeType,
        });
      }

      await createMerchantProduct(mode, storeId, {
        ...(selectedCategory ? { categoryId: selectedCategory } : {}),
        name: trimmedName,
        ...(description.trim() ? { description: description.trim() } : {}),
        ...(sku.trim() ? { sku: sku.trim() } : {}),
        ...(barcode.trim() ? { barcode: barcode.trim() } : {}),
        price: parsedPrice,
        stock: parsedStock,
        ...(uploadedImage || lookupImage
          ? { image: uploadedImage || lookupImage! }
          : {}),
      });

      Alert.alert(
        "Product Created",
        "Your product was saved as a draft and is awaiting publication.",
        [
          {
            text: "OK",
            onPress: () => {
              router.replace(`/merchant/store/${storeId}/products` as never);
            },
          },
        ],
      );
    } catch (err) {
      Alert.alert(
        "Unable to Save Product",
        err instanceof Error ? err.message : "Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={styles.muted}>Verifying access...</Text>
      </View>
    );
  }

  const handleBarcodeSearch = async () => {
    const normalizedBarcode = barcode.trim();

    if (!normalizedBarcode) {
      Alert.alert("Barcode Required", "Please scan or enter a barcode first.");
      return;
    }

    if (!/^\d{8,14}$/.test(normalizedBarcode)) {
      Alert.alert(
        "Invalid Barcode",
        "Please enter a valid barcode containing 8 to 14 digits.",
      );
      return;
    }

    if (!mode || !storeId) {
      Alert.alert("Unavailable", "Store access has not been verified.");
      return;
    }

    try {
      setBarcodeSearching(true);
      setBarcodeResult(null);
      setLookupImage(null);

      const product = await lookupMerchantProductBarcode(
        mode,
        storeId,
        normalizedBarcode,
      );

      const descriptionParts = [
        product.description,
        product.brand ? `Brand: ${product.brand}` : "",
        product.quantity ? `Quantity: ${product.quantity}` : "",
      ].filter(Boolean);

      setBarcodeResult(product);
      setBarcode(product.barcode || normalizedBarcode);
      setName(product.name);
      setDescription(descriptionParts.join(" | "));
      setLookupImage(product.image || null);

      Alert.alert(
        "Product Found",
        `Product: ${product.name}\nSource: ${product.source}`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to search barcode.";

      setBarcodeResult(null);
      setLookupImage(null);

      Alert.alert(
        "Barcode Lookup",
        message.toLowerCase().includes("not found")
          ? "Product not found in Open Food Facts. You can enter the product details manually."
          : message,
      );
    } finally {
      setBarcodeSearching(false);
    }
  };

  if (error || !access || !mode) {
    return (
      <View style={styles.center}>
        <Ionicons name="shield-outline" size={44} color={C.muted} />
        <Text style={styles.errorTitle}>Access Unavailable</Text>
        <Text style={styles.errorText}>
          {error || "Unable to verify store access."}
        </Text>
        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
            disabled={saving}
          >
            <Ionicons name="arrow-back" size={21} color={C.white} />
          </Pressable>

          <Text style={styles.headerCaption}>MOVO MERCHANT</Text>
          <View style={{ width: 40 }} />
        </View>

        <Text style={styles.heading}>Add Product</Text>
        <Text style={styles.subheading}>
          Enter the details of your new product.
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.sectionTitle}>Product Image</Text>

        <Pressable
          style={styles.imagePicker}
          onPress={chooseImage}
          disabled={saving}
        >
          {imageUri || lookupImage ? (
            <Image
              source={{ uri: imageUri || lookupImage! }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : (
            <>
              <Ionicons name="camera-outline" size={35} color={C.blue} />
              <Text style={styles.imagePickerTitle}>Choose Product Image</Text>
              <Text style={styles.imagePickerHint}>
                JPEG, PNG or WebP. Maximum 5 MB.
              </Text>
            </>
          )}
        </Pressable>

        {(imageUri || lookupImage) && (
          <Pressable
            style={styles.removeImage}
            onPress={() => {
              setImageUri(null);
              setImageName(null);
              setImageMimeType(null);
              setLookupImage(null);
            }}
            disabled={saving}
          >
            <Ionicons name="trash-outline" size={16} color={C.red} />
            <Text style={styles.removeImageText}>Remove Image</Text>
          </Pressable>
        )}

        <Text style={styles.sectionTitle}>Basic Information</Text>

        <Text style={styles.label}>Product Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter product name"
          placeholderTextColor={C.muted}
          value={name}
          onChangeText={setName}
          maxLength={150}
          editable={!saving}
        />

        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Describe your product..."
          placeholderTextColor={C.muted}
          value={description}
          onChangeText={setDescription}
          multiline
          textAlignVertical="top"
          maxLength={2000}
          editable={!saving}
        />
        <Text style={styles.helperText}>
          {description.length}/2000 characters
        </Text>

        <Text style={styles.label}>Product Category</Text>
        <Pressable
          style={styles.selectInput}
          onPress={() => setCategoryOpen((value) => !value)}
          disabled={saving}
        >
          <Text
            style={[styles.selectText, !selectedCategory && styles.placeholder]}
          >
            {categories.find((item) => item.id === selectedCategory)?.name ||
              "Select a category (optional)"}
          </Text>
          <Ionicons
            name={categoryOpen ? "chevron-up" : "chevron-down"}
            size={19}
            color={C.muted}
          />
        </Pressable>

        {categoryOpen && (
          <View style={styles.categoryList}>
            <Pressable
              style={styles.categoryOption}
              onPress={() => {
                setSelectedCategory("");
                setCategoryOpen(false);
              }}
            >
              <Text style={styles.categoryOptionText}>No Category</Text>
            </Pressable>

            {categories.map((category) => (
              <Pressable
                key={category.id}
                style={styles.categoryOption}
                onPress={() => {
                  setSelectedCategory(category.id);
                  setCategoryOpen(false);
                }}
              >
                <Text style={styles.categoryOptionText}>{category.name}</Text>
                {selectedCategory === category.id && (
                  <Ionicons name="checkmark" size={18} color={C.blue} />
                )}
              </Pressable>
            ))}

            {categories.length === 0 && (
              <Text style={styles.noCategories}>
                No active categories are available.
              </Text>
            )}
          </View>
        )}

        <Text style={styles.sectionTitle}>Pricing and Inventory</Text>

        <Text style={styles.label}>Price (PHP) *</Text>
        <TextInput
          style={styles.input}
          placeholder="0.00"
          placeholderTextColor={C.muted}
          value={price}
          onChangeText={setPrice}
          keyboardType="decimal-pad"
          editable={!saving}
        />

        <Text style={styles.label}>Initial Stock *</Text>
        <TextInput
          style={styles.input}
          placeholder="0"
          placeholderTextColor={C.muted}
          value={stock}
          onChangeText={setStock}
          keyboardType="number-pad"
          editable={!saving}
        />

        <Text style={styles.label}>Barcode</Text>

        <View style={styles.barcodeRow}>
          <TextInput
            style={[styles.input, styles.barcodeInput]}
            placeholder="Scan or enter barcode"
            placeholderTextColor={C.muted}
            value={barcode}
            onChangeText={setBarcode}
            maxLength={50}
            autoCapitalize="none"
            editable={!saving}
            keyboardType="default"
          />

          <Pressable
            style={styles.scanButton}
            onPress={openBarcodeScanner}
            disabled={saving}
          >
            <Ionicons name="scan-outline" size={20} color={C.white} />
            <Text style={styles.scanButtonText}>Scan</Text>
          </Pressable>
          <Pressable
            style={[
              styles.searchButton,
              (!barcode.trim() || barcodeSearching) && styles.disabledButton,
            ]}
            onPress={handleBarcodeSearch}
            disabled={!barcode.trim() || barcodeSearching || saving}
          >
            {barcodeSearching ? (
              <ActivityIndicator size="small" color={C.white} />
            ) : (
              <Ionicons name="search-outline" size={20} color={C.white} />
            )}
            <Text style={styles.searchButtonText}>
              {barcodeSearching ? "Searching" : "Search"}
            </Text>
          </Pressable>
        </View>

        <View style={styles.draftNotice}>
          <Ionicons
            name="information-circle-outline"
            size={19}
            color={C.blue}
          />
          <Text style={styles.draftNoticeText}>
            New products are saved as DRAFT. They will not be published
            automatically.
          </Text>
        </View>

        <Pressable
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={C.white} />
          ) : (
            <>
              <Ionicons name="save-outline" size={19} color={C.white} />
              <Text style={styles.saveButtonText}>Save Product</Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={styles.cancelButton}
          onPress={() => router.back()}
          disabled={saving}
        >
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </Pressable>
      </ScrollView>
      <Modal
        visible={scannerOpen}
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <View style={styles.scannerContainer}>
          <View style={styles.scannerHeader}>
            <Pressable onPress={() => setScannerOpen(false)}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </Pressable>

            <Text style={styles.scannerTitle}>Scan Product Barcode</Text>

            <View style={{ width: 28 }} />
          </View>

          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: [
                "ean13",
                "ean8",
                "upc_a",
                "upc_e",
                "code128",
                "code39",
                "itf14",
                "qr",
              ],
            }}
            onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
          />

          <View style={styles.scannerFooter}>
            <Text style={styles.scannerInstruction}>
              Position the product barcode inside the camera view.
            </Text>

            <Pressable
              style={styles.cancelButton}
              onPress={() => setScannerOpen(false)}
            >
              <Text style={styles.cancelButtonText}>Cancel Scanning</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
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
  content: { padding: 18, paddingBottom: 45 },
  sectionTitle: {
    color: C.navy,
    fontSize: 16,
    fontWeight: "900",
    marginTop: 22,
    marginBottom: 12,
  },
  imagePicker: {
    height: 180,
    borderRadius: 16,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    padding: 12,
  },
  previewImage: { width: "100%", height: "100%" },
  imagePickerTitle: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 10,
  },
  imagePickerHint: {
    color: C.muted,
    fontSize: 10,
    marginTop: 5,
  },
  removeImage: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  removeImageText: { color: C.red, fontSize: 11, fontWeight: "700" },
  label: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 7,
    marginTop: 14,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    backgroundColor: C.white,
    color: C.navy,
    fontSize: 12,
  },
  textArea: { minHeight: 95, paddingTop: 12 },
  helperText: {
    color: C.muted,
    fontSize: 9,
    textAlign: "right",
    marginTop: 5,
  },
  selectInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    backgroundColor: C.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectText: { color: C.navy, fontSize: 12 },
  placeholder: { color: C.muted },
  categoryList: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    marginTop: 7,
    overflow: "hidden",
  },
  categoryOption: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryOptionText: { color: C.navy, fontSize: 12 },
  noCategories: {
    color: C.muted,
    fontSize: 11,
    padding: 13,
  },
  draftNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    padding: 13,
    backgroundColor: "#EAF2FF",
    borderRadius: 12,
    marginTop: 22,
  },
  draftNoticeText: {
    flex: 1,
    color: C.navy,
    fontSize: 10,
    lineHeight: 16,
  },
  saveButton: {
    minHeight: 51,
    backgroundColor: C.blue,
    borderRadius: 13,
    marginTop: 22,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },
  saveButtonDisabled: { opacity: 0.65 },
  saveButtonText: { color: C.white, fontSize: 13, fontWeight: "900" },
  cancelButton: {
    minHeight: 45,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 7,
  },
  cancelButtonText: { color: C.muted, fontSize: 12, fontWeight: "700" },
  muted: { color: C.muted, fontSize: 12, marginTop: 12 },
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
  barcodeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  barcodeInput: {
    flex: 1,
  },

  scanButton: {
    minHeight: 48,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: C.blue,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  scanButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
  },

  scannerContainer: {
    flex: 1,
    backgroundColor: "#000000",
  },

  scannerHeader: {
    paddingTop: 55,
    paddingHorizontal: 20,
    paddingBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  scannerTitle: {
    color: C.white,
    fontSize: 16,
    fontWeight: "800",
  },

  camera: {
    flex: 1,
  },

  scannerFooter: {
    padding: 24,
    alignItems: "center",
  },

  scannerInstruction: {
    color: C.white,
    fontSize: 13,
    textAlign: "center",
    marginBottom: 15,
  },
  searchButton: {
    minHeight: 48,
    paddingHorizontal: 15,
    borderRadius: 12,
    backgroundColor: C.orange,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  searchButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
  },

  disabledButton: {
    opacity: 0.5,
  },
});
