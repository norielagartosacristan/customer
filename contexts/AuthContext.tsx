import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  changeCustomerPassword,
  ChangePasswordInput,
  CustomerUser,
  deleteCustomerAccount,
  DeleteCustomerAccountInput,
  getCustomerProfile,
  loginCustomer,
  LoginInput,
  loginMerchant,
  logoutCustomer,
  registerCustomer,
  RegisterInput,
} from "../services/authService";

import {
  registerDevicePushToken,
  unregisterDevicePushToken,
} from "../services/notificationService";

import { ApiError, getAuthToken } from "../services/api";
import { getMerchantAccess } from "../services/merchantAccessService";

export type LoginMode = "CUSTOMER" | "MERCHANT";

interface AuthContextType {
  user: CustomerUser | null;
  loading: boolean;
  signIn: (input: LoginInput, mode?: LoginMode) => Promise<CustomerUser>;
  changePassword: (input: ChangePasswordInput) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (input: DeleteCustomerAccountInput) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = await getAuthToken();

    if (!token) {
      setUser(null);
      return;
    }

    try {
      const profile = await getCustomerProfile();
      setUser(profile);

      if (!profile.mustChangePassword) {
        void registerDevicePushToken();
      }
    } catch (error) {
      if (isUnauthorized(error)) {
        await logoutCustomer();
        setUser(null);
        return;
      }

      throw error;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    async function restoreSession() {
      try {
        const token = await getAuthToken();

        if (!token) {
          if (mounted) setUser(null);
          return;
        }

        const profile = await getCustomerProfile();

        if (mounted) {
          setUser(profile);

          if (!profile.mustChangePassword) {
            void registerDevicePushToken();
          }
        }
      } catch (error) {
        if (isUnauthorized(error)) {
          await logoutCustomer();

          if (mounted) {
            setUser(null);
          }
        }

        // Keep the token during temporary server/network errors.
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(
    async (
      input: LoginInput,
      mode: LoginMode = "CUSTOMER",
    ): Promise<CustomerUser> => {
      const authenticatedUser =
        mode === "MERCHANT"
          ? await loginMerchant(input)
          : await loginCustomer(input);

      setUser(authenticatedUser);

      if (!authenticatedUser.mustChangePassword) {
        void registerDevicePushToken();
      }

      return authenticatedUser;
    },
    [],
  );

  const changePassword = useCallback(async (input: ChangePasswordInput) => {
    await changeCustomerPassword(input);

    const profile = await getCustomerProfile();

    if (profile.mustChangePassword) {
      throw new Error("Your password change has not been completed.");
    }

    const access = await getMerchantAccess(profile);

    if (access.mode === "NONE") {
      throw new Error(
        "Your password was changed, but no active Merchant Owner or Store Staff access was found. Please contact your administrator.",
      );
    }

    setUser(profile);
    void registerDevicePushToken();
  }, []);

  const signUp = useCallback(async (input: RegisterInput) => {
    const customer = await registerCustomer(input);
    setUser(customer);

    void registerDevicePushToken();
  }, []);

  const signOut = useCallback(async () => {
    await unregisterDevicePushToken();
    await logoutCustomer();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(
    async (input: DeleteCustomerAccountInput) => {
      await deleteCustomerAccount(input);
      await logoutCustomer();
      setUser(null);
    },
    [],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      signIn,
      changePassword,
      signUp,
      signOut,
      deleteAccount,
      refreshUser,
    }),
    [
      user,
      loading,
      signIn,
      changePassword,
      signUp,
      signOut,
      deleteAccount,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
