import api from "./axios";
import type { User, UserRole } from "../types/auth";
import type { PaginatedResponse } from "../types/common";

export interface UsersQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  role?: UserRole | "";
  is_active?: boolean;
}

export const getUsers = async (params: UsersQueryParams = {}): Promise<PaginatedResponse<User>> => {
  const response = await api.get<PaginatedResponse<User>>("/users", {
    params: {
      page: params.page ?? 1,
      page_size: params.page_size ?? 20,
      ...(params.search ? { search: params.search } : {}),
      ...(params.role ? { role: params.role } : {}),
      ...(params.is_active !== undefined ? { is_active: params.is_active } : {}),
    },
  });
  return response.data;
};

export const updateUserStatus = async (userId: number, is_active: boolean): Promise<User> => {
  const response = await api.patch<User>(`/users/${userId}/status`, { is_active });
  return response.data;
};

export const updateUserRole = async (userId: number, role: UserRole): Promise<User> => {
  const response = await api.patch<User>(`/users/${userId}/role`, { role });
  return response.data;
};

