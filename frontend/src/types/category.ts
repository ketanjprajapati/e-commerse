export interface Category {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  product_count: number;
  created_at: string;
}

export interface CategoryPayload {
  name: string;
  description?: string | null;
  is_active: boolean;
}

