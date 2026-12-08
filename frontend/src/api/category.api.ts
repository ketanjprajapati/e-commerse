import api from "./axios";
import type { Category, CategoryPayload } from "../types/category";
import type { MessageResponse, PaginatedResponse } from "../types/common";

export interface CategoriesQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  is_active?: boolean;
  sort_by?: "name" | "created_at" | "id";
  sort_order?: "asc" | "desc";
}

export const getCategories = async (
  params: CategoriesQueryParams = {}
): Promise<PaginatedResponse<Category>> => {
  const response = await api.get<PaginatedResponse<Category>>("/categories", {
    params: {
      page: params.page ?? 1,
      page_size: params.page_size ?? 20,
      ...(params.search ? { search: params.search } : {}),
      ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
      ...(params.sort_by ? { sort_by: params.sort_by } : {}),
      ...(params.sort_order ? { sort_order: params.sort_order } : {}),
    },
  });
  return response.data;
};

export const getCategoryById = async (id: number): Promise<Category> => {
  const response = await api.get<Category>(`/categories/${id}`);
  return response.data;
};

export const createCategory = async (data: CategoryPayload): Promise<Category> => {
  const response = await api.post<Category>("/categories", data);
  return response.data;
};

export const updateCategory = async (
  id: number,
  data: Partial<CategoryPayload>
): Promise<Category> => {
  const response = await api.patch<Category>(`/categories/${id}`, data);
  return response.data;
};

export const deleteCategory = async (
  id: number,
  reassignToCategoryId?: number
): Promise<MessageResponse> => {
  const response = await api.delete<MessageResponse>(`/categories/${id}`, {
    params: reassignToCategoryId ? { reassign_to_category_id: reassignToCategoryId } : undefined,
  });
  return response.data;
};

