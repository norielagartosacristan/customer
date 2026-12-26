import { apiRequest, removeAuthToken, saveAuthToken } from "./api";

export type MerchantApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface CustomerMerchant {
  id: string;
  businessName: string;
  applicationStatus: MerchantApplicationStatus;
  isVerified: boolean;
  rejectionReason: string | null;
}

export interface CustomerUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  role: string;
  status: string;
  createdAt?: string;
  mustChangePassword?: boolean;
  merchant?: CustomerMerchant | null;
}

interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    user: CustomerUser;
    token: string;
  };
}

interface ProfileResponse {
  success: boolean;
  message: string;
  data: {
    user: CustomerUser;
  };
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  password: string;
}

export interface LoginInput {
  identifier: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface MerchantApplicationInput {
  businessName: string;
  businessPhone?: string;
  businessEmail?: string;
  businessAddress: string;
}

interface MerchantApplicationResponse {
  success: boolean;
  message: string;
  data: {
    merchant: CustomerMerchant;
  };
}

function validateActiveAccount(user: CustomerUser): void {
  if (user.status !== "ACTIVE") {
    throw new Error("Your account is not active.");
  }

  if (user.role !== "CUSTOMER" && user.role !== "MERCHANT") {
    throw new Error(
      "This account cannot access the MOVO Customer application.",
    );
  }
}

function validateCustomerRegistration(user: CustomerUser): void {
  if (user.role !== "CUSTOMER") {
    throw new Error("Customer registration returned an invalid account.");
  }

  validateActiveAccount(user);
}

export async function submitMerchantApplication(
  input: MerchantApplicationInput,
): Promise<CustomerMerchant> {
  const response = await apiRequest<MerchantApplicationResponse>(
    "/auth/merchant-application",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );

  return response.data.merchant;
}

export async function loginCustomer(input: LoginInput): Promise<CustomerUser> {
  const response = await apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });

  validateActiveAccount(response.data.user);

  await saveAuthToken(response.data.token);

  return response.data.user;
}

export async function loginMerchant(input: LoginInput): Promise<CustomerUser> {
  const response = await apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });

  const user = response.data.user;

  validateActiveAccount(user);

  if (user.role === "MERCHANT") {
    if (!user.merchant?.isVerified) {
      throw new Error("Your merchant account is not yet verified.");
    }

    await saveAuthToken(response.data.token);
    return user;
  }

  if (user.role !== "CUSTOMER") {
    throw new Error("This account cannot access Merchant Workspace.");
  }

  await saveAuthToken(response.data.token);

  // Newly created staff accounts must change their temporary password first.
  if (user.mustChangePassword) {
    return user;
  }

  try {
    const staffResponse = await apiRequest<{
      success: boolean;
      data: {
        stores: unknown[];
      };
    }>("/staff/me/stores");

    if (!staffResponse.data.stores?.length) {
      throw new Error("No active store staff access was found.");
    }

    return user;
  } catch (error) {
    await removeAuthToken();
    throw error;
  }
}

export async function changeCustomerPassword(
  input: ChangePasswordInput,
): Promise<void> {
  await apiRequest("/auth/change-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export interface DeleteCustomerAccountInput {
  currentPassword: string;
  confirmation: "DELETE";
}

export async function deleteCustomerAccount(
  input: DeleteCustomerAccountInput,
): Promise<void> {
  await apiRequest("/auth/me", {
    method: "DELETE",
    body: JSON.stringify(input),
  });
}

export async function registerCustomer(
  input: RegisterInput,
): Promise<CustomerUser> {
  const response = await apiRequest<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });

  validateCustomerRegistration(response.data.user);

  await saveAuthToken(response.data.token);

  return response.data.user;
}

export async function getCustomerProfile(): Promise<CustomerUser> {
  const response = await apiRequest<ProfileResponse>("/auth/me");

  validateActiveAccount(response.data.user);

  return response.data.user;
}

export async function logoutCustomer(): Promise<void> {
  await removeAuthToken();
}
