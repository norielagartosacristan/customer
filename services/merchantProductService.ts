import { API_URL, ApiError, apiRequest, getAuthToken } from "./api";

import type { MerchantAccess } from "./merchantAccessService";

export type MerchantMode = "OWNER" | "STAFF";

export interface MerchantProductCategory {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  isActive?: boolean;
}

export interface MerchantProduct {
  id: string;
  storeId: string;
  categoryId: string | null;
  name: string;
  slug: string;
  description: string | null;
  sku: string | null;
  barcode: string | null;
  price: number;
  stock: number;
  image: string | null;
  status: string;
  createdAt: string;
  updatedAt?: string;
  category?: MerchantProductCategory | null;
}

export interface CreateMerchantProductInput {
  categoryId?: string;
  name: string;
  description?: string;
  sku?: string;
  barcode?: string;
  price: number;
  stock: number;
  image?: string;
}

export type UpdateMerchantProductInput = Partial<CreateMerchantProductInput>;

export interface AdjustMerchantStockInput {
  type: "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT";
  quantity: number;
  reason?: string;
}

export interface InventoryTransaction {
  id: string;
  productId: string;
  performedByUserId: string;
  type: string;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string | null;
  createdAt: string;
  performedBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface InventoryHistory {
  product: {
    id: string;
    name: string;
    sku: string | null;
    stock: number;
    status: string;
  };
  transactions: InventoryTransaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

interface ProductListData {
  products: MerchantProduct[];
}

interface CategoryListData {
  categories: MerchantProductCategory[];
  total?: number;
}

interface InventoryHistoryData {
  product: InventoryHistory["product"];
  transactions: InventoryTransaction[];
  pagination: InventoryHistory["pagination"];
}

interface UploadImageData {
  imageUrl: string;
}

interface StockAdjustmentData {
  product: MerchantProduct;
  transaction: InventoryTransaction;
}

export interface BarcodeLookupProduct {
  barcode: string;
  name: string;
  description: string;
  brand: string;
  quantity: string;
  categories: string;
  image: string;
  source: string;
}

interface BarcodeLookupData {
  product: BarcodeLookupProduct;
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

function getProductBasePath(mode: MerchantMode, storeId: string): string {
  const id = encode(storeId);

  return mode === "OWNER"
    ? `/merchant/products/stores/${id}`
    : `/staff/stores/${id}/products`;
}

function getCategoryPath(mode: MerchantMode, storeId: string): string {
  return mode === "OWNER"
    ? "/merchant/categories"
    : `/staff/stores/${encode(storeId)}/product-categories`;
}

function assertSuccess<T>(response: ApiResponse<T>): T {
  if (!response.success) {
    throw new Error(response.message || "Unable to complete request.");
  }

  return response.data;
}

// Product listing
export async function getMerchantProducts(
  mode: MerchantMode,
  storeId: string,
): Promise<MerchantProduct[]> {
  const response = await apiRequest<ApiResponse<ProductListData>>(
    getProductBasePath(mode, storeId),
  );

  return assertSuccess(response).products ?? [];
}

// Product categories
export async function getMerchantProductCategories(
  mode: MerchantMode,
  storeId: string,
): Promise<MerchantProductCategory[]> {
  const response = await apiRequest<ApiResponse<CategoryListData>>(
    getCategoryPath(mode, storeId),
  );

  return assertSuccess(response).categories ?? [];
}

// Create product
export async function createMerchantProduct(
  mode: MerchantMode,
  storeId: string,
  input: CreateMerchantProductInput,
): Promise<MerchantProduct> {
  const response = await apiRequest<ApiResponse<{ product: MerchantProduct }>>(
    getProductBasePath(mode, storeId),
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );

  return assertSuccess(response).product;
}

// Update product
export async function updateMerchantProduct(
  mode: MerchantMode,
  storeId: string,
  productId: string,
  input: UpdateMerchantProductInput,
): Promise<MerchantProduct> {
  const response = await apiRequest<ApiResponse<{ product: MerchantProduct }>>(
    `${getProductBasePath(mode, storeId)}/${encode(productId)}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );

  return assertSuccess(response).product;
}

// Activate product
export async function activateMerchantProduct(
  mode: MerchantMode,
  storeId: string,
  productId: string,
): Promise<MerchantProduct> {
  const response = await apiRequest<ApiResponse<{ product: MerchantProduct }>>(
    `${getProductBasePath(mode, storeId)}/${encode(productId)}/activate`,
    { method: "PATCH" },
  );

  return assertSuccess(response).product;
}

// Deactivate product
export async function deactivateMerchantProduct(
  mode: MerchantMode,
  storeId: string,
  productId: string,
): Promise<MerchantProduct> {
  const response = await apiRequest<ApiResponse<{ product: MerchantProduct }>>(
    `${getProductBasePath(mode, storeId)}/${encode(productId)}/deactivate`,
    { method: "PATCH" },
  );

  return assertSuccess(response).product;
}

// Adjust stock
export async function adjustMerchantProductStock(
  mode: MerchantMode,
  storeId: string,
  productId: string,
  input: AdjustMerchantStockInput,
): Promise<StockAdjustmentData> {
  const response = await apiRequest<ApiResponse<StockAdjustmentData>>(
    `${getProductBasePath(mode, storeId)}/${encode(productId)}/stock`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );

  return assertSuccess(response);
}

// Inventory history
export async function getMerchantProductInventoryHistory(
  mode: MerchantMode,
  storeId: string,
  productId: string,
  page = 1,
  limit = 20,
): Promise<InventoryHistory> {
  const query = `?page=${page}&limit=${limit}`;

  const response = await apiRequest<ApiResponse<InventoryHistoryData>>(
    `${getProductBasePath(mode, storeId)}/${encode(productId)}/inventory-history${query}`,
  );

  return assertSuccess(response);
}

// Barcode lookup
export async function lookupMerchantProductBarcode(
  mode: MerchantMode,
  storeId: string,
  barcode: string,
): Promise<BarcodeLookupProduct> {
  const endpoint =
    mode === "OWNER"
      ? `/merchant/products/lookup/${encode(barcode)}`
      : `/staff/stores/${encode(storeId)}/products/lookup/${encode(barcode)}`;

  const response = await apiRequest<ApiResponse<BarcodeLookupData>>(endpoint);

  return assertSuccess(response).product;
}

// Product image upload
// Do not use apiRequest here because it sets Content-Type to application/json.
// FormData needs the native fetch multipart boundary.
export async function uploadMerchantProductImage(
  mode: MerchantMode,
  storeId: string,
  image: {
    uri: string;
    fileName?: string | null;
    mimeType?: string | null;
  },
): Promise<string> {
  const token = await getAuthToken();

  const formData = new FormData();

  formData.append("image", {
    uri: image.uri,
    name: image.fileName || `product-${Date.now()}.jpg`,
    type: image.mimeType || "image/jpeg",
  } as unknown as Blob);

  const endpoint =
    mode === "OWNER"
      ? `/merchant/products/stores/${encode(storeId)}/upload-image`
      : `/staff/stores/${encode(storeId)}/upload-image`;

  const response = await fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.message || "Unable to upload product image.",
      response.status,
    );
  }

  if (!data?.success || !data?.data?.imageUrl) {
    throw new Error(data?.message || "Invalid image upload response.");
  }

  return data.data.imageUrl;
}

// Utility: resolve relative image paths returned by the API.
export function getMerchantProductImageUrl(
  image: string | null | undefined,
): string | null {
  if (!image) return null;

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  const serverBaseUrl = API_URL.replace(/\/api\/?$/, "");

  return `${serverBaseUrl}${image.startsWith("/") ? "" : "/"}${image}`;
}

// Utility: derive mode from existing MerchantAccess.
export function getMerchantMode(access: MerchantAccess): MerchantMode | null {
  if (access.mode === "OWNER" || access.mode === "STAFF") {
    return access.mode;
  }

  return null;
}
