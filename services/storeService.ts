import { apiRequest } from "./api";

export interface Store {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  logo?: string | null;
  coverImage?: string | null;
  phone?: string | null;
  address?: string | null;
  createdAt?: string;
}

interface StoresResponse {
  success: boolean;
  data: {
    stores: Store[];
  };
}

export async function getStores(addressId: string): Promise<Store[]> {
  const response = await apiRequest<StoresResponse>(
    `/stores?addressId=${encodeURIComponent(addressId)}`,
  );

  if (!response.success) {
    throw new Error("Unable to load stores.");
  }

  return response.data.stores;
}
