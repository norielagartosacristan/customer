import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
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
  getMerchantMode,
  getMerchantProductImageUrl,
  getMerchantProducts,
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

export default function MerchantProductsScreen() {
  const params = useLocalSearchParams<{ storeId?: string }>();
  const storeId = params.storeId;
  const { user } = useAuth();

  const [access, setAccess] = useState<MerchantAccess | null>(null);
  const [products, setProducts] = useState<MerchantProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Validate the current user's access to this specific store.
  const loadProducts = useCallback(
    async (isRefresh = false) => {
      if (!user || !storeId) {
        setAccess(null);
        setProducts([]);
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

          if (!membership.permissions.includes("PRODUCTS_VIEW")) {
            throw new Error("You do not have permission to view products.");
          }
        } else {
          throw new Error("Merchant access is unavailable.");
        }

        const mode = getMerchantMode(result);

        if (!mode) {
          throw new Error("Merchant access is unavailable.");
        }

        // Save validated access before rendering permission-based controls.
        setAccess(result);

        const productList = await getMerchantProducts(mode, storeId);
        setProducts(productList);
      } catch (err) {
        setProducts([]);
        setAccess(null);
        setError(
          err instanceof Error ? err.message : "Unable to load products.",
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
      loadProducts();
    }, [loadProducts]),
  );

  // Determine whether the current user can create products.
  // Owners can create products in their own stores.
  // Staff must have PRODUCTS_CREATE for this specific store.
  const canCreateProducts =
    access?.mode === "OWNER" ||
    (access?.mode === "STAFF" &&
      access.stores.some(
        (item) =>
          item.store.id === storeId &&
          item.permissions.includes("PRODUCTS_CREATE"),
      ));

  // Search products by name, SKU, or barcode.
  const filteredProducts = products.filter((product) => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return true;
    }

    return (
      product.name.toLowerCase().includes(term) ||
      (product.sku || "").toLowerCase().includes(term) ||
      (product.barcode || "").toLowerCase().includes(term)
    );
  });

  const handleAddProduct = () => {
    if (!storeId || !canCreateProducts) {
      return;
    }

    router.push(`/merchant/store/${storeId}/product/add` as never);
  };

  const handleOpenProduct = (productId: string) => {
    if (!storeId) {
      return;
    }

    router.push(`/merchant/store/${storeId}/product/${productId}` as never);
  };

  const renderProduct = ({ item }: { item: MerchantProduct }) => {
    const imageUrl = getMerchantProductImageUrl(item.image);
    const isActive = item.status === "ACTIVE";

    return (
      <Pressable
        style={styles.productCard}
        onPress={() => handleOpenProduct(item.id)}
      >
        <View style={styles.productImage}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.image}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="image-outline" size={30} color={C.muted} />
          )}
        </View>

        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={2}>
            {item.name}
          </Text>

          <Text style={styles.productMeta}>
            SKU: {item.sku || "Not assigned"}
          </Text>

          <Text style={styles.productPrice}>
            ₱
            {Number(item.price).toLocaleString("en-PH", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </Text>

          <View style={styles.productFooter}>
            <Text style={styles.stockText}>Stock: {item.stock}</Text>

            <View
              style={[
                styles.statusBadge,
                isActive ? styles.activeBadge : styles.inactiveBadge,
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  isActive ? styles.activeText : styles.inactiveText,
                ]}
              >
                {item.status.replace(/_/g, " ")}
              </Text>
            </View>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={20} color={C.muted} />
      </Pressable>
    );
  };

  // Initial loading state.
  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={C.blue} />
        <Text style={styles.muted}>Loading products...</Text>
      </View>
    );
  }

  // Access or loading error.
  if (error && !access) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={42} color={C.red} />

        <Text style={styles.errorTitle}>Unable to Open Products</Text>

        <Text style={styles.errorText}>{error}</Text>

        <Pressable style={styles.primaryButton} onPress={() => router.back()}>
          <Text style={styles.primaryButtonText}>Go Back</Text>
        </Pressable>

        <Pressable style={styles.retryButton} onPress={() => loadProducts()}>
          <Text style={styles.retryButtonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={21} color={C.navy} />
          </Pressable>

          <Text style={styles.headerCaption}>MOVO MERCHANT</Text>

          <View style={{ width: 40 }} />
        </View>

        <Text style={styles.heading}>Products</Text>

        <Text style={styles.subheading}>
          Manage your store product catalog.
        </Text>
      </View>

      {/* Product summary */}
      <View style={styles.summary}>
        <View style={styles.summaryIcon}>
          <Ionicons name="cube-outline" size={25} color={C.blue} />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.summaryNumber}>{products.length}</Text>

          <Text style={styles.summaryLabel}>Total Products</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={20} color={C.muted} />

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

      {/* Product catalog heading and Add Product action */}
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>Product Catalog</Text>

        {canCreateProducts ? (
          <Pressable style={styles.addButton} onPress={handleAddProduct}>
            <Ionicons name="add" size={18} color={C.white} />

            <Text style={styles.addButtonText}>Add Product</Text>
          </Pressable>
        ) : (
          <Text style={styles.listCount}>{filteredProducts.length} items</Text>
        )}
      </View>

      {/* Product list */}
      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.id}
        renderItem={renderProduct}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadProducts(true)}
            tintColor={C.blue}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="cube-outline" size={45} color={C.muted} />

            <Text style={styles.emptyTitle}>
              {search ? "No matching products" : "No products yet"}
            </Text>

            <Text style={styles.emptyText}>
              {search
                ? "Try another product name, SKU or barcode."
                : "Products added to this store will appear here."}
            </Text>

            {canCreateProducts && !search && (
              <Pressable
                style={styles.emptyAddButton}
                onPress={handleAddProduct}
              >
                <Ionicons name="add-circle-outline" size={19} color={C.blue} />

                <Text style={styles.emptyAddButtonText}>
                  Add your first product
                </Text>
              </Pressable>
            )}
          </View>
        }
      />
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
    paddingBottom: 25,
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
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.border,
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

  summary: {
    marginHorizontal: 17,
    marginTop: 17,
    padding: 15,
    borderRadius: 16,
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },

  summaryIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },

  summaryNumber: {
    color: C.navy,
    fontSize: 21,
    fontWeight: "900",
  },

  summaryLabel: {
    color: C.muted,
    fontSize: 11,
    marginTop: 2,
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderRadius: 13,
    marginHorizontal: 17,
    marginTop: 16,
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
    marginHorizontal: 18,
    marginTop: 23,
    marginBottom: 11,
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

  addButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.blue,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    gap: 4,
  },

  addButtonText: {
    color: C.white,
    fontSize: 10,
    fontWeight: "800",
  },

  listContent: {
    paddingHorizontal: 17,
    paddingBottom: 35,
    flexGrow: 1,
  },

  productCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    borderRadius: 15,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
    gap: 11,
  },

  productImage: {
    width: 76,
    height: 76,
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

  productPrice: {
    color: C.blue,
    fontSize: 14,
    fontWeight: "900",
    marginTop: 5,
  },

  productFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },

  stockText: {
    color: C.muted,
    fontSize: 10,
  },

  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },

  activeBadge: {
    backgroundColor: "#E6F5EE",
  },

  inactiveBadge: {
    backgroundColor: "#FDECEC",
  },

  statusText: {
    fontSize: 8,
    fontWeight: "900",
  },

  activeText: {
    color: C.green,
  },

  inactiveText: {
    color: C.red,
  },

  empty: {
    alignItems: "center",
    paddingTop: 55,
    paddingHorizontal: 25,
  },

  emptyTitle: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 14,
  },

  emptyText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
    marginTop: 7,
  },

  emptyAddButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 18,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "#EAF2FF",
  },

  emptyAddButtonText: {
    color: C.blue,
    fontSize: 12,
    fontWeight: "800",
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
