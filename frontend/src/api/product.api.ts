import api from "./axios";
import type { PaginatedResponse } from "../types/common";
import type {
  Product,
  ProductDeleteResponse,
  ProductPayload,
  StockStatusFilter,
} from "../types/product";

export interface ProductsQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  category_id?: number;
  min_price?: number;
  max_price?: number;
  stock_status?: StockStatusFilter | "";
  is_active?: boolean;
  sort_by?: "name" | "price" | "stock_quantity" | "sku" | "created_at" | "id";
  sort_order?: "asc" | "desc";
}

export const getProducts = async (
  params: ProductsQueryParams = {}
): Promise<PaginatedResponse<Product>> => {
  const response = await api.get<PaginatedResponse<Product>>("/products", {
    params: {
      page: params.page ?? 1,
      page_size: params.page_size ?? 20,
      ...(params.search ? { search: params.search } : {}),
      ...(params.category_id ? { category_id: params.category_id } : {}),
      ...(params.min_price !== undefined ? { min_price: params.min_price } : {}),
      ...(params.max_price !== undefined ? { max_price: params.max_price } : {}),
      ...(params.stock_status ? { stock_status: params.stock_status } : {}),
      ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
      ...(params.sort_by ? { sort_by: params.sort_by } : {}),
      ...(params.sort_order ? { sort_order: params.sort_order } : {}),
    },
  });
  return response.data;
};

export const getProductById = async (id: number): Promise<Product> => {
  const response = await api.get<Product>(`/products/${id}`);
  return response.data;
};

export const createProduct = async (data: ProductPayload): Promise<Product> => {
  const response = await api.post<Product>("/products", data);
  return response.data;
};

export const updateProduct = async (
  id: number,
  data: Partial<ProductPayload>
): Promise<Product> => {
  const response = await api.patch<Product>(`/products/${id}`, data);
  return response.data;
};

export const deleteProduct = async (id: number): Promise<ProductDeleteResponse> => {
  const response = await api.delete<ProductDeleteResponse>(`/products/${id}`);
  return response.data;
};
