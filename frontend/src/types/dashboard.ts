import type { OrderStatus, PaymentStatus } from "./order";

export interface DashboardSummary {
  total_customers: number;
  total_products: number;
  active_products: number;
  low_stock_products: number;
  total_orders: number;
  pending_orders: number;
  total_revenue: string | number;
  revenue_rule: string;
}

export interface RecentOrder {
  id: number;
  order_number: string;
  customer_id: number;
  customer_name: string;
  total_amount: string | number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  created_at: string;
}

export interface SalesChartPoint {
  date: string;
  orders_count: number;
  revenue: string | number;
}

export interface OrderStatusStat {
  status: string;
  count: number;
  total_amount: string | number;
}

export interface OrderStatistics {
  by_status: OrderStatusStat[];
  by_payment_status: OrderStatusStat[];
}

export interface LowStockProduct {
  id: number;
  name: string;
  sku: string;
  stock_quantity: number;
  price: string | number;
  category_name: string | null;
}

