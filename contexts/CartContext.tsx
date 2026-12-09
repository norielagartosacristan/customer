import { getCart } from "@/services/cartService";
import {
    createContext,
    ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
} from "react";
import { useAuth } from "./AuthContext";

interface CartContextType {
  cartCount: number;
  refreshCartCount: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [cartCount, setCartCount] = useState(0);

  const refreshCartCount = useCallback(async () => {
    if (!user) {
      setCartCount(0);
      return;
    }

    try {
      const cart = await getCart();

      const total = cart.items.reduce((sum, item) => sum + item.quantity, 0);

      setCartCount(total);
    } catch (error) {
      console.warn("Unable to refresh cart count:", error);
    }
  }, [user]);

  useEffect(() => {
    if (loading) return;

    if (!user) {
      setCartCount(0);
      return;
    }

    refreshCartCount();
  }, [user, loading, refreshCartCount]);

  return (
    <CartContext.Provider value={{ cartCount, refreshCartCount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
