import { apiRequest } from "./api";
import type { CustomerUser } from "./authService";

export interface MerchantStore {
  id: string;
  name: string;
  logo: string | null;
  address: string;
  status?: string;
  storeCode?: string;
  slug?: string;
}

export interface StaffStore {
  membershipId: string;
  store: MerchantStore;
  permissions: string[];
}

export type MerchantAccess =
  | {
      mode: "OWNER";
      stores: MerchantStore[];
    }
  | {
      mode: "STAFF";
      stores: StaffStore[];
    }
  | {
      mode: "NONE";
      stores: [];
    };

interface OwnerStoresResponse {
  success: boolean;
  data: {
    stores: MerchantStore[];
  };
}

interface StaffStoresResponse {
  success: boolean;
  data: {
    stores: StaffStore[];
    total: number;
  };
}

export async function getMerchantAccess(
  user: CustomerUser,
): Promise<MerchantAccess> {
  // Verified merchant owners can manage all their stores.
  if (user.merchant?.isVerified) {
    const response = await apiRequest<OwnerStoresResponse>("/merchant/stores");

    return {
      mode: "OWNER",
      stores: response.data.stores ?? [],
    };
  }

  // Store staff accounts use the CUSTOMER role.
  if (user.role === "CUSTOMER") {
    const response = await apiRequest<StaffStoresResponse>("/staff/me/stores");

    const stores = response.data.stores ?? [];

    if (stores.length > 0) {
      return {
        mode: "STAFF",
        stores,
      };
    }
  }

  return {
    mode: "NONE",
    stores: [],
  };
}
