import { apiRequest } from "./api";

export interface Product {
  id: string;
  storeId: string;
  name: string;
  price: number;
  stock: number;
  image?: string | null;
  description?: string | null;
  category?: string | null;
  categoryId?: string | null;
  storeName: string;
}

interface ProductsResponse {
  success: boolean;
  data: {
    products: Product[];
  };
}

export async function getProducts(): Promise<Product[]> {
  const response = await apiRequest<ProductsResponse>("/products");

  if (!response.success) {
    throw new Error("Unable to load products.");
  }

  return response.data.products;
}
