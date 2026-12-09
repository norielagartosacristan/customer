import { apiRequest, removeAuthToken, saveAuthToken } from "./api";

export interface CustomerUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string;
  role: string;
  status: string;
  createdAt?: string;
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

function validateCustomer(user: CustomerUser): void {
  if (user.role !== "CUSTOMER") {
    throw new Error("This account is not registered as a customer.");
  }

  if (user.status !== "ACTIVE") {
    throw new Error("Your account is not active.");
  }
}

export async function loginCustomer(input: LoginInput): Promise<CustomerUser> {
  const response = await apiRequest<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });

  validateCustomer(response.data.user);

  await saveAuthToken(response.data.token);

  return response.data.user;
}

export async function registerCustomer(
  input: RegisterInput,
): Promise<CustomerUser> {
  const response = await apiRequest<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });

  validateCustomer(response.data.user);

  await saveAuthToken(response.data.token);

  return response.data.user;
}

export async function getCustomerProfile(): Promise<CustomerUser> {
  const response = await apiRequest<ProfileResponse>("/auth/me");

  validateCustomer(response.data.user);

  return response.data.user;
}

export async function logoutCustomer(): Promise<void> {
  await removeAuthToken();
}
