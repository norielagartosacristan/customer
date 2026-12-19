import { API_URL, ApiError, apiRequest, getAuthToken } from "./api";
import type { MerchantStore } from "./merchantAccessService";

export interface CreateMerchantStoreInput {
  name: string;
  description?: string;
  phone?: string;
  provinceCode: string;
  municipalityCode: string;
  barangayCode: string;
  streetAddress: string;
  landmark?: string;
  permitNumber: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface StoreFileInput {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
}

interface CreateStoreResponse {
  success: boolean;
  message?: string;
  data: {
    store: MerchantStore;
  };
}

interface UploadResponse {
  success: boolean;
  message?: string;
  data: {
    store: MerchantStore;
    imageUrl?: string | null;
  };
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

// Create a new store application.
export async function createMerchantStore(
  input: CreateMerchantStoreInput,
): Promise<MerchantStore> {
  const response = await apiRequest<CreateStoreResponse>("/merchant/stores", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!response.success || !response.data?.store) {
    throw new Error(response.message || "Unable to submit store application.");
  }

  return response.data.store;
}

// Upload business permit after store creation.
export async function uploadMerchantStorePermit(
  storeId: string,
  document: StoreFileInput,
): Promise<MerchantStore> {
  const token = await getAuthToken();
  const formData = new FormData();

  formData.append("document", {
    uri: document.uri,
    name: document.fileName || `business-permit-${Date.now()}.pdf`,
    type: document.mimeType || "application/pdf",
  } as unknown as Blob);

  const response = await fetch(
    `${API_URL}/merchant/stores/${encode(storeId)}/permit`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    },
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.message || "Unable to upload business permit.",
      response.status,
    );
  }

  if (!data?.success || !data?.data?.store) {
    throw new Error(
      data?.message || "Invalid business permit upload response.",
    );
  }

  return data.data.store as MerchantStore;
}

// Upload store logo or cover image.
export async function uploadMerchantStoreImage(
  storeId: string,
  imageType: "logo" | "coverImage",
  image: StoreFileInput,
): Promise<string | null> {
  const token = await getAuthToken();
  const formData = new FormData();

  formData.append("image", {
    uri: image.uri,
    name: image.fileName || `store-${imageType}-${Date.now()}.jpg`,
    type: image.mimeType || "image/jpeg",
  } as unknown as Blob);

  const response = await fetch(
    `${API_URL}/merchant/stores/${encode(storeId)}/${imageType}`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    },
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.message || "Unable to upload store image.",
      response.status,
    );
  }

  if (!data?.success || !data?.data?.store) {
    throw new Error(data?.message || "Invalid store image upload response.");
  }

  return data.data.imageUrl ?? null;
}
