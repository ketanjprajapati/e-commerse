export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "unpaid" | "paid" | "refunded" | "failed";

export interface OrderCustomerBrief {
  id: number;
  name: string;
  email: string;
  phone: string | null;
}

export interface OrderProductBrief {
  id: number;
  name: string;
  sku: string;
  image_url: string | null;
}

export interface OrderItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: string | number;
  line_total: string | number;
  product: OrderProductBrief | null;
}

export interface Order {
  id: number;
  customer_id: number;
  user_id: number | null;
  order_number: string;
  subtotal: string | number;
  tax: string | number;
  discount: string | number;
  total_amount: string | number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  notes: string | null;
  stock_restored: boolean;
  created_at: string;
  updated_at: string;
  customer: OrderCustomerBrief | null;
  items: OrderItem[];
}

export interface OrderItemCreatePayload {
  product_id: number;
  quantity: number;
}

export interface OrderCreatePayload {
  customer_id: number;
  items: OrderItemCreatePayload[];
  discount?: number;
  tax_rate?: number;
  payment_status?: PaymentStatus;
  notes?: string | null;
}

export interface OrderStatusUpdatePayload {
  status: OrderStatus;
  payment_status?: PaymentStatus;
}

