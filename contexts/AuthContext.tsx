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
    CustomerUser,
    LoginInput,
    RegisterInput,
    getCustomerProfile,
    loginCustomer,
    logoutCustomer,
    registerCustomer,
} from "../services/authService";

import { ApiError, getAuthToken } from "../services/api";

interface AuthContextType {
  user: CustomerUser | null;
  loading: boolean;
  signIn: (input: LoginInput) => Promise<void>;
  signUp: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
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
    } catch (error) {
      if (isUnauthorized(error)) {
        await logoutCustomer();
        setUser(null);
        return;
      }

      // Preserve the saved session during network/server errors.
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
        }
      } catch (error) {
        if (isUnauthorized(error)) {
          await logoutCustomer();

          if (mounted) {
            setUser(null);
          }
        }
        // Keep the token if the server is temporarily unavailable.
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

  const signIn = useCallback(async (input: LoginInput) => {
    const customer = await loginCustomer(input);
    setUser(customer);
  }, []);

  const signUp = useCallback(async (input: RegisterInput) => {
    const customer = await registerCustomer(input);
    setUser(customer);
  }, []);

  const signOut = useCallback(async () => {
    await logoutCustomer();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      signIn,
      signUp,
      signOut,
      refreshUser,
    }),
    [user, loading, signIn, signUp, signOut, refreshUser],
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
