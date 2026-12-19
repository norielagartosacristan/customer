import { apiRequest } from "./api";

export type AddressType = "HOME" | "WORK" | "OTHER";

export interface Province {
  code: string;
  name: string;
  region: string;
}

export interface Municipality {
  code: string;
  name: string;
  type: string;
  province: string;
  region: string;
}

export interface Barangay {
  code: string;
  name: string;
  province: string;
  city_municipality: string;
  region: string;
}

export interface Address {
  id: string;
  userId: string;
  label: string | null;
  type: AddressType;
  recipientName: string;
  recipientPhone: string;
  streetAddress: string;
  barangayId: string | null;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  barangay: {
    id: string;
    name: string;
    deliveryFee: number | string;
    estimatedDeliveryMinutes: number | null;
    municipality: {
      id: string;
      name: string;
      province: string;
      isActive: boolean;
    };
  } | null;
}

export interface AddressInput {
  label?: string;
  type: AddressType;
  recipientName: string;
  recipientPhone: string;
  streetAddress: string;
  provinceCode: string;
  municipalityCode: string;
  barangayCode: string;
  landmark?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isDefault?: boolean;
}

export interface DeliveryQuote {
  addressId: string;
  deliveryAvailable: boolean;
  barangay: string;
  municipality: string;
  province: string;
  deliveryFee: number;
  estimatedDeliveryMinutes: number | null;
}

interface ProvincesResponse {
  success: boolean;
  data: {
    provinces: Province[];
  };
}

interface MunicipalitiesResponse {
  success: boolean;
  data: {
    municipalities: Municipality[];
  };
}

interface BarangaysResponse {
  success: boolean;
  data: {
    barangays: Barangay[];
  };
}

interface AddressesResponse {
  success: boolean;
  data: {
    addresses: Address[];
  };
}

interface AddressResponse {
  success: boolean;
  message?: string;
  data: {
    address: Address;
  };
}

interface DeliveryQuoteResponse {
  success: boolean;
  data: {
    quote: DeliveryQuote;
  };
}

export async function getProvinces(): Promise<Province[]> {
  const response = await apiRequest<ProvincesResponse>("/locations/provinces");

  if (!response.success) {
    throw new Error("Unable to load provinces.");
  }

  return response.data.provinces;
}

export async function getMunicipalities(
  provinceCode: string,
): Promise<Municipality[]> {
  const response = await apiRequest<MunicipalitiesResponse>(
    `/locations/provinces/${provinceCode}/municipalities`,
  );

  if (!response.success) {
    throw new Error("Unable to load municipalities.");
  }

  return response.data.municipalities;
}

export async function getBarangays(
  municipalityCode: string,
): Promise<Barangay[]> {
  const response = await apiRequest<BarangaysResponse>(
    `/locations/municipalities/${municipalityCode}/barangays`,
  );

  if (!response.success) {
    throw new Error("Unable to load barangays.");
  }

  return response.data.barangays;
}

export async function getAddresses(): Promise<Address[]> {
  const response = await apiRequest<AddressesResponse>("/addresses");

  if (!response.success) {
    throw new Error("Unable to load saved addresses.");
  }

  return response.data.addresses;
}

export async function createAddress(input: AddressInput): Promise<Address> {
  const response = await apiRequest<AddressResponse>("/addresses", {
    method: "POST",
    body: JSON.stringify(input),
  });

  if (!response.success) {
    throw new Error(response.message || "Unable to save address.");
  }

  return response.data.address;
}

export async function updateAddress(
  addressId: string,
  input: Partial<AddressInput>,
): Promise<Address> {
  const response = await apiRequest<AddressResponse>(
    `/addresses/${addressId}`,
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );

  if (!response.success) {
    throw new Error(response.message || "Unable to update address.");
  }

  return response.data.address;
}

export async function deleteAddress(addressId: string): Promise<void> {
  await apiRequest(`/addresses/${addressId}`, {
    method: "DELETE",
  });
}

export async function setDefaultAddress(addressId: string): Promise<Address> {
  const response = await apiRequest<AddressResponse>(
    `/addresses/${addressId}/default`,
    {
      method: "PATCH",
    },
  );

  if (!response.success) {
    throw new Error(response.message || "Unable to set default address.");
  }

  return response.data.address;
}

export async function getDeliveryQuote(
  addressId: string,
): Promise<DeliveryQuote> {
  const response = await apiRequest<DeliveryQuoteResponse>(
    `/addresses/${addressId}/delivery-quote`,
  );

  if (!response.success) {
    throw new Error("Unable to calculate delivery fee.");
  }

  return response.data.quote;
}
