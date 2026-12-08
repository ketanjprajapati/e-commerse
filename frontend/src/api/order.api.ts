import api from "./axios";
import type { PaginatedResponse } from "../types/common";
import type {
  Order,
  OrderCreatePayload,
  OrderStatus,
  OrderStatusUpdatePayload,
  PaymentStatus,
} from "../types/order";

export interface OrdersQueryParams {
  page?: number;
  page_size?: number;
  search?: string;
  status?: OrderStatus | "";
  payment_status?: PaymentStatus | "";
  customer_id?: number;
  date_from?: string;
  date_to?: string;
  sort_by?: "created_at" | "total_amount" | "status" | "order_number" | "id";
  sort_order?: "asc" | "desc";
}

export const getOrders = async (
  params: OrdersQueryParams = {}
): Promise<PaginatedResponse<Order>> => {
  const response = await api.get<PaginatedResponse<Order>>("/orders", {
    params: {
      page: params.page ?? 1,
      page_size: params.page_size ?? 20,
      ...(params.search ? { search: params.search } : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.payment_status ? { payment_status: params.payment_status } : {}),
      ...(params.customer_id ? { customer_id: params.customer_id } : {}),
      ...(params.date_from ? { date_from: params.date_from } : {}),
      ...(params.date_to ? { date_to: params.date_to } : {}),
      ...(params.sort_by ? { sort_by: params.sort_by } : {}),
      ...(params.sort_order ? { sort_order: params.sort_order } : {}),
    },
  });
  return response.data;
};

export const getOrderById = async (id: number): Promise<Order> => {
  const response = await api.get<Order>(`/orders/${id}`);
  return response.data;
};

export const createOrder = async (data: OrderCreatePayload): Promise<Order> => {
  const response = await api.post<Order>("/orders", data);
  return response.data;
};

export const updateOrderStatus = async (
  id: number,
  data: OrderStatusUpdatePayload
): Promise<Order> => {
  const response = await api.patch<Order>(`/orders/${id}/status`, data);
  return response.data;
};

export const cancelOrder = async (id: number, reason?: string): Promise<Order> => {
  const response = await api.post<Order>(`/orders/${id}/cancel`, reason ? { reason } : {});
  return response.data;
};
