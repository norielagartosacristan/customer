import { apiRequest } from "./api";

export const STAFF_PERMISSIONS = [
  "ORDERS_VIEW",
  "ORDERS_ACCEPT",
  "ORDERS_REJECT",
  "ORDERS_UPDATE_STATUS",
  "ORDERS_CANCEL",
  "PRODUCTS_VIEW",
  "PRODUCTS_CREATE",
  "PRODUCTS_UPDATE",
  "PRODUCTS_DELETE",
  "INVENTORY_VIEW",
  "INVENTORY_MANAGE",
  "REPORTS_VIEW",
] as const;

export type StaffPermission = (typeof STAFF_PERMISSIONS)[number];
export type StaffAccountType = "NEW" | "EXISTING";
export type StaffStatus = "ACTIVE" | "INACTIVE";
export type InvitationStatus = "SENT" | "FAILED";

export interface MerchantStaff {
  id: string;
  status: StaffStatus;
  createdAt: string;
  updatedAt?: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string | null;
    role?: string;
    status: string;
  };
  permissions: {
    permission: StaffPermission;
  }[];
  invitations?: {
    sentAt: string | null;
    expiresAt: string;
    acceptedAt: string | null;
    revokedAt: string | null;
  }[];
}

export interface CreateStaffInput {
  accountType: StaffAccountType;
  firstName?: string;
  lastName?: string;
  phone: string;
  email?: string;
  permissions: StaffPermission[];
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

function encode(value: string): string {
  return encodeURIComponent(value);
}

function staffPath(storeId: string): string {
  return `/merchant/stores/${encode(storeId)}/staff`;
}

function assertSuccess<T>(response: ApiResponse<T>): T {
  if (!response.success) {
    throw new Error(response.message || "Unable to complete staff request.");
  }

  return response.data;
}

export async function getMerchantStaff(
  storeId: string,
): Promise<MerchantStaff[]> {
  const response = await apiRequest<
    ApiResponse<{ staff: MerchantStaff[]; total: number }>
  >(staffPath(storeId));

  return assertSuccess(response).staff ?? [];
}

export async function createMerchantStaff(
  storeId: string,
  input: CreateStaffInput,
): Promise<{
  staff: MerchantStaff;
  accountType: StaffAccountType;
  invitation: {
    status: InvitationStatus;
    expiresAt: string;
  } | null;
}> {
  const response = await apiRequest<
    ApiResponse<{
      staff: MerchantStaff;
      accountType: StaffAccountType;
      invitation: {
        status: InvitationStatus;
        expiresAt: string;
      } | null;
    }>
  >(staffPath(storeId), {
    method: "POST",
    body: JSON.stringify(input),
  });

  return assertSuccess(response);
}

export async function updateMerchantStaffPermissions(
  storeId: string,
  staffId: string,
  permissions: StaffPermission[],
): Promise<MerchantStaff> {
  const response = await apiRequest<ApiResponse<{ staff: MerchantStaff }>>(
    `${staffPath(storeId)}/${encode(staffId)}/permissions`,
    {
      method: "PATCH",
      body: JSON.stringify({ permissions }),
    },
  );

  return assertSuccess(response).staff;
}

export async function updateMerchantStaffStatus(
  storeId: string,
  staffId: string,
  status: StaffStatus,
): Promise<MerchantStaff> {
  const response = await apiRequest<ApiResponse<{ staff: MerchantStaff }>>(
    `${staffPath(storeId)}/${encode(staffId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );

  return assertSuccess(response).staff;
}

export async function resendMerchantStaffInvitation(
  storeId: string,
  staffId: string,
): Promise<{
  status: InvitationStatus;
  expiresAt: string;
}> {
  const response = await apiRequest<
    ApiResponse<{
      status: InvitationStatus;
      expiresAt: string;
    }>
  >(`${staffPath(storeId)}/${encode(staffId)}/invitation/resend`, {
    method: "POST",
  });

  return assertSuccess(response);
}
