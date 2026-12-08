import api from "./axios";
import type {
  DashboardSummary,
  LowStockProduct,
  OrderStatistics,
  RecentOrder,
  SalesChartPoint,
} from "../types/dashboard";

export interface DateRangeParams {
  date_from?: string;
  date_to?: string;
}

export const getDashboardSummary = async (
  params: DateRangeParams = {}
): Promise<DashboardSummary> => {
  const response = await api.get<DashboardSummary>("/dashboard/summary", { params });
  return response.data;
};

export const getRecentOrders = async (limit = 10): Promise<RecentOrder[]> => {
  const response = await api.get<RecentOrder[]>("/dashboard/recent-orders", {
    params: { limit },
  });
  return response.data;
};

export const getSalesChart = async (
  params: DateRangeParams = {}
): Promise<SalesChartPoint[]> => {
  const response = await api.get<SalesChartPoint[]>("/dashboard/sales-chart", { params });
  return response.data;
};

export const getOrderStatistics = async (
  params: DateRangeParams = {}
): Promise<OrderStatistics> => {
  const response = await api.get<OrderStatistics>("/dashboard/order-statistics", { params });
  return response.data;
};

export const getLowStockProducts = async (
  threshold = 10,
  limit = 10
): Promise<LowStockProduct[]> => {
  const response = await api.get<LowStockProduct[]>("/dashboard/low-stock", {
    params: { threshold, limit },
  });
  return response.data;
};

