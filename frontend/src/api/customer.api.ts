import api from "./axios";
import type { MessageResponse, PaginatedResponse } from "../types/common";
import type { Customer, CustomerPayload } from "../types/customer";
import type { Order } from "../types/order";

export interface CustomersQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  city?: string;
  sort_by?: "name" | "email" | "city" | "created_at" | "id";
  sort_order?: "asc" | "desc";
}

export const getCustomers = async (
  params: CustomersQueryParams = {}
): Promise<PaginatedResponse<Customer>> => {
  const response = await api.get<PaginatedResponse<Customer>>("/customers", {
    params: {
      page: params.page ?? 1,
      page_size: params.page_size ?? 20,
      ...(params.search ? { search: params.search } : {}),
      ...(params.city ? { city: params.city } : {}),
      ...(params.sort_by ? { sort_by: params.sort_by } : {}),
      ...(params.sort_order ? { sort_order: params.sort_order } : {}),
    },
  });
  return response.data;
};

export const getCustomerById = async (id: number): Promise<Customer> => {
  const response = await api.get<Customer>(`/customers/${id}`);
  return response.data;
};

export const getCustomerOrders = async (
  id: number,
  page = 1,
  page_size = 10
): Promise<PaginatedResponse<Order>> => {
  const response = await api.get<PaginatedResponse<Order>>(`/customers/${id}/orders`, {
    params: { page, page_size },
  });
  return response.data;
};

export const createCustomer = async (data: CustomerPayload): Promise<Customer> => {
  const response = await api.post<Customer>("/customers", data);
  return response.data;
};

export const updateCustomer = async (
  id: number,
  data: Partial<CustomerPayload>
): Promise<Customer> => {
  const response = await api.patch<Customer>(`/customers/${id}`, data);
  return response.data;
};

export const deleteCustomer = async (id: number): Promise<MessageResponse> => {
  const response = await api.delete<MessageResponse>(`/customers/${id}`);
  return response.data;
};
