export interface ProductCategoryBrief {
  id: number;
  name: string;
}

export type StockStatusFilter = "in_stock" | "low_stock" | "out_of_stock";

export interface Product {
  id: number;
  name: string;
  description: string | null;
  sku: string;
  category_id: number | null;
  category: ProductCategoryBrief | null;
  price: string | number;
  stock_quantity: number;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductPayload {
  name: string;
  description?: string | null;
  sku: string;
  category_id?: number | null;
  price: number;
  stock_quantity: number;
  image_url?: string | null;
  is_active: boolean;
}

export interface ProductDeleteResponse {
  message: string;
  soft_deleted: boolean;
}

