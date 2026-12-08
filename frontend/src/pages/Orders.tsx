import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Minus, Plus, Trash2, XCircle } from "lucide-react";
import { getApiErrorMessage } from "../api/axios";
import { getCustomers } from "../api/customer.api";
import {
  cancelOrder,
  createOrder,
  getOrderById,
  getOrders,
  updateOrderStatus,
} from "../api/order.api";
import { getProducts } from "../api/product.api";
import Button from "../components/common/Button";
import ConfirmDialog from "../components/common/ConfirmDialog";
import DataTable, { type ColumnDef } from "../components/common/DataTable";
import FilterDropdown from "../components/common/FilterDropdown";
import FormInput from "../components/common/FormInput";
import FormSelect from "../components/common/FormSelect";
import FormTextarea from "../components/common/FormTextarea";
import LoadingSpinner from "../components/common/LoadingSpinner";
import Modal from "../components/common/Modal";
import PageHeader from "../components/common/PageHeader";
import Pagination from "../components/common/Pagination";
import SearchInput from "../components/common/SearchInput";
import StatusBadge from "../components/common/StatusBadge";
import { useToast } from "../context/toast-context";
import { useAuth } from "../hooks/useAuth";
import type { Order, OrderStatus, PaymentStatus } from "../types/order";
import { formatCurrency, formatDateTime } from "../utils/format";

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "processing", "cancelled"],
  confirmed: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

const CANCELLABLE_STATUSES: OrderStatus[] = ["pending", "confirmed", "processing"];

interface DraftOrderLine {
  productId: number;
  quantity: number;
}

export default function Orders() {
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | "">("");
  const [sortBy, setSortBy] = useState<"created_at" | "total_amount" | "status" | "order_number">("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const [createOpen, setCreateOpen] = useState(false);
  const [viewingOrderId, setViewingOrderId] = useState<number | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  // Create order draft state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [draftLines, setDraftLines] = useState<DraftOrderLine[]>([]);
  const [productToAdd, setProductToAdd] = useState<string>("");
  const [discountInput, setDiscountInput] = useState<string>("0");
  const [taxRatePct, setTaxRatePct] = useState<string>("0");
  const [paymentStatusInput, setPaymentStatusInput] = useState<PaymentStatus>("unpaid");
  const [notesInput, setNotesInput] = useState<string>("");

  // Detail modal status update state
  const [nextStatus, setNextStatus] = useState<OrderStatus>("pending");
  const [nextPaymentStatus, setNextPaymentStatus] = useState<PaymentStatus>("unpaid");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["orders", page, pageSize, search, statusFilter, paymentFilter, sortBy, sortOrder],
    queryFn: () =>
      getOrders({
        page,
        page_size: pageSize,
        search: search || undefined,
        status: statusFilter || undefined,
        payment_status: paymentFilter || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      }),
  });

  const { data: orderDetail, isLoading: loadingDetail } = useQuery({
    queryKey: ["order-detail", viewingOrderId],
    queryFn: async () => {
      const ord = await getOrderById(viewingOrderId!);
      setNextStatus(ord.status);
      setNextPaymentStatus(ord.payment_status);
      return ord;
    },
    enabled: Boolean(viewingOrderId),
  });

  const { data: customersData } = useQuery({
    queryKey: ["customers-for-order"],
    queryFn: () => getCustomers({ page: 1, page_size: 100 }),
    enabled: createOpen,
  });

  const { data: productsData } = useQuery({
    queryKey: ["products-for-order"],
    queryFn: () => getProducts({ page: 1, page_size: 100, is_active: true }),
    enabled: createOpen,
  });

  const availableProducts = useMemo(
    () => (productsData?.items ?? []).filter((p) => p.is_active && p.stock_quantity > 0),
    [productsData]
  );

  const productById = useMemo(() => {
    const map = new Map<number, (typeof availableProducts)[number]>();
    for (const p of availableProducts) map.set(p.id, p);
    return map;
  }, [availableProducts]);

  const estimatedTotals = useMemo(() => {
    let subtotal = 0;
    for (const line of draftLines) {
      const prod = productById.get(line.productId);
      if (prod) {
        subtotal += Number(prod.price) * line.quantity;
      }
    }
    const taxRate = Math.max(0, Math.min(100, Number(taxRatePct) || 0)) / 100;
    const tax = subtotal * taxRate;
    const discount = Math.max(0, Number(discountInput) || 0);
    const total = Math.max(0, subtotal + tax - discount);
    return { subtotal, tax, discount, total, taxRate };
  }, [draftLines, productById, taxRatePct, discountInput]);

  const invalidateOrderQueries = () => {
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
    void queryClient.invalidateQueries({ queryKey: ["products"] });
    void queryClient.invalidateQueries({ queryKey: ["customers"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    void queryClient.invalidateQueries({ queryKey: ["header-low-stock"] });
    if (viewingOrderId) {
      void queryClient.invalidateQueries({ queryKey: ["order-detail", viewingOrderId] });
    }
  };

  const createMutation = useMutation({
    mutationFn: createOrder,
    onSuccess: (created) => {
      toast.success("Order created", `Order ${created.order_number} placed successfully.`);
      setCreateOpen(false);
      resetCreateDraft();
      invalidateOrderQueries();
    },
    onError: (err) => {
      toast.error("Order creation failed", getApiErrorMessage(err));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
      payment_status,
    }: {
      id: number;
      status: OrderStatus;
      payment_status: PaymentStatus;
    }) => updateOrderStatus(id, { status, payment_status }),
    onSuccess: (updated) => {
      toast.success("Order updated", `${updated.order_number} is now ${updated.status}.`);
      invalidateOrderQueries();
    },
    onError: (err) => {
      toast.error("Status update failed", getApiErrorMessage(err));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason?: string }) =>
      cancelOrder(id, reason),
    onSuccess: (updated) => {
      toast.success(
        "Order cancelled",
        `Stock restored for ${updated.order_number}.`
      );
      setCancelTarget(null);
      setCancelReason("");
      invalidateOrderQueries();
    },
    onError: (err) => {
      toast.error("Cancellation failed", getApiErrorMessage(err));
    },
  });

  const resetCreateDraft = () => {
    setSelectedCustomerId("");
    setDraftLines([]);
    setProductToAdd("");
    setDiscountInput("0");
    setTaxRatePct("0");
    setPaymentStatusInput("unpaid");
    setNotesInput("");
  };

  const handleAddProductLine = () => {
    if (!productToAdd) return;
    const pid = Number(productToAdd);
    if (draftLines.some((l) => l.productId === pid)) {
      toast.warning("Product already added", "Adjust the quantity on the existing row.");
      return;
    }
    setDraftLines((prev) => [...prev, { productId: pid, quantity: 1 }]);
    setProductToAdd("");
  };

  const updateLineQuantity = (productId: number, deltaOrValue: number, isAbsolute = false) => {
    const prod = productById.get(productId);
    const maxStock = prod?.stock_quantity ?? 9999;
    setDraftLines((prev) =>
      prev.map((l) => {
        if (l.productId !== productId) return l;
        const nextQty = isAbsolute ? deltaOrValue : l.quantity + deltaOrValue;
        return {
          ...l,
          quantity: Math.max(1, Math.min(maxStock, nextQty)),
        };
      })
    );
  };

  const handleCreateOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) {
      toast.error("Customer required", "Please select a customer.");
      return;
    }
    if (draftLines.length === 0) {
      toast.error("Items required", "Please add at least one product to the order.");
      return;
    }

    createMutation.mutate({
      customer_id: Number(selectedCustomerId),
      items: draftLines.map((l) => ({
        product_id: l.productId,
        quantity: l.quantity,
      })),
      discount: Number(discountInput) || 0,
      tax_rate: estimatedTotals.taxRate,
      payment_status: paymentStatusInput,
      notes: notesInput.trim() || null,
    });
  };

  const handleSort = (key: string) => {
    const typed = key as "created_at" | "total_amount" | "status" | "order_number";
    if (sortBy === typed) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(typed);
      setSortOrder("desc");
    }
    setPage(1);
  };

  const columns: ColumnDef<Order>[] = [
    {
      key: "order_number",
      header: "Order #",
      sortKey: "order_number",
      render: (o) => (
        <div>
          <p className="font-mono font-semibold text-slate-900">{o.order_number}</p>
          <p className="text-xs text-slate-500">{o.items.length} item(s)</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (o) => (
        <div>
          <p className="font-medium text-slate-900">{o.customer?.name || "Unknown"}</p>
          <p className="text-xs text-slate-500">{o.customer?.email}</p>
        </div>
      ),
    },
    {
      key: "created_at",
      header: "Date",
      sortKey: "created_at",
      render: (o) => (
        <span className="text-slate-600 text-xs sm:text-sm">
          {formatDateTime(o.created_at)}
        </span>
      ),
    },
    {
      key: "total_amount",
      header: "Total",
      sortKey: "total_amount",
      render: (o) => (
        <span className="font-semibold text-slate-900">
          {formatCurrency(o.total_amount)}
        </span>
      ),
    },
    {
      key: "payment_status",
      header: "Payment",
      render: (o) => <StatusBadge status={o.payment_status} />,
    },
    {
      key: "status",
      header: "Status",
      sortKey: "status",
      render: (o) => <StatusBadge status={o.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (o) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="ghost"
            aria-label="View order"
            onClick={() => setViewingOrderId(o.id)}
            icon={<Eye size={15} />}
          />
          {CANCELLABLE_STATUSES.includes(o.status) && (
            <Button
              size="sm"
              variant="ghost"
              aria-label="Cancel order"
              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
              onClick={() => setCancelTarget(o)}
              icon={<XCircle size={15} />}
            />
          )}
        </div>
      ),
    },
  ];

  const customerOptions = (customersData?.items ?? []).map((c) => ({
    label: `${c.name} (${c.email})`,
    value: c.id,
  }));

  const unselectedProductOptions = availableProducts
    .filter((p) => !draftLines.some((l) => l.productId === p.id))
    .map((p) => ({
      label: `${p.name} (${p.sku}) — ${formatCurrency(p.price)} • ${p.stock_quantity} in stock`,
      value: p.id,
    }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description="Create multi-item customer orders, manage fulfillment workflows, and track payment status."
        actions={
          <Button
            onClick={() => {
              resetCreateDraft();
              setCreateOpen(true);
            }}
            icon={<Plus size={16} />}
          >
            Create Order
          </Button>
        }
      />

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search by order #, customer name, or email..."
          className="lg:w-80"
        />

        <div className="flex flex-wrap gap-3">
          <FilterDropdown
            label="Order Status"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as OrderStatus | "");
              setPage(1);
            }}
            placeholder="All statuses"
            options={[
              { label: "Pending", value: "pending" },
              { label: "Confirmed", value: "confirmed" },
              { label: "Processing", value: "processing" },
              { label: "Shipped", value: "shipped" },
              { label: "Delivered", value: "delivered" },
              { label: "Cancelled", value: "cancelled" },
            ]}
          />
          <FilterDropdown
            label="Payment"
            value={paymentFilter}
            onChange={(val) => {
              setPaymentFilter(val as PaymentStatus | "");
              setPage(1);
            }}
            placeholder="All payments"
            options={[
              { label: "Unpaid", value: "unpaid" },
              { label: "Paid", value: "paid" },
              { label: "Refunded", value: "refunded" },
              { label: "Failed", value: "failed" },
            ]}
          />
        </div>
      </div>

      <div>
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(o) => o.id}
          isLoading={isLoading}
          isError={isError}
          errorMessage={getApiErrorMessage(error)}
          onRetry={() => void refetch()}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={handleSort}
          onRowClick={(o) => setViewingOrderId(o.id)}
          emptyTitle="No orders found"
          emptyDescription="Create an order to automatically deduct inventory and generate an order number."
          emptyAction={
            <Button
              onClick={() => {
                resetCreateDraft();
                setCreateOpen(true);
              }}
              icon={<Plus size={16} />}
            >
              Create Order
            </Button>
          }
        />
        {data && (
          <Pagination
            page={data.page}
            pageSize={data.page_size}
            total={data.total}
            totalPages={data.total_pages}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}
      </div>

      {/* Create Order Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Order"
        subtitle="Select a customer and add products. Backend enforces final pricing and atomic stock locking."
        size="xl"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setCreateOpen(false)}
              disabled={createMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="create-order-form"
              loading={createMutation.isPending}
              disabled={draftLines.length === 0 || !selectedCustomerId}
            >
              Place Order
            </Button>
          </>
        }
      >
        <form id="create-order-form" onSubmit={handleCreateOrderSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormSelect
              label="Customer"
              required
              placeholder="Select a customer..."
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              options={customerOptions}
            />
            <FormSelect
              label="Initial Payment Status"
              value={paymentStatusInput}
              onChange={(e) => setPaymentStatusInput(e.target.value as PaymentStatus)}
              options={[
                { label: "Unpaid", value: "unpaid" },
                { label: "Paid", value: "paid" },
              ]}
            />
          </div>

          {/* Product picker */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <label className="block text-sm font-medium text-slate-700">
              Add Products
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={productToAdd}
                onChange={(e) => setProductToAdd(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
              >
                <option value="">Select an active in-stock product...</option>
                {unselectedProductOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddProductLine}
                disabled={!productToAdd}
                icon={<Plus size={15} />}
              >
                Add Item
              </Button>
            </div>

            {draftLines.length > 0 && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden mt-3">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <tr>
                      <th className="px-3.5 py-2.5">Product</th>
                      <th className="px-3.5 py-2.5">Unit Price</th>
                      <th className="px-3.5 py-2.5">Quantity</th>
                      <th className="px-3.5 py-2.5 text-right">Est. Line Total</th>
                      <th className="px-3.5 py-2.5 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {draftLines.map((line) => {
                      const prod = productById.get(line.productId);
                      if (!prod) return null;
                      return (
                        <tr key={line.productId}>
                          <td className="px-3.5 py-2.5">
                            <p className="font-medium text-slate-900">{prod.name}</p>
                            <p className="text-xs text-slate-500">
                              SKU: {prod.sku} • Stock: {prod.stock_quantity}
                            </p>
                          </td>
                          <td className="px-3.5 py-2.5">
                            {formatCurrency(prod.price)}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <div className="inline-flex items-center border border-slate-300 rounded-lg overflow-hidden">
                              <button
                                type="button"
                                onClick={() => updateLineQuantity(line.productId, -1)}
                                className="px-2 py-1 hover:bg-slate-100 cursor-pointer"
                              >
                                <Minus size={13} />
                              </button>
                              <input
                                type="number"
                                min={1}
                                max={prod.stock_quantity}
                                value={line.quantity}
                                onChange={(e) =>
                                  updateLineQuantity(
                                    line.productId,
                                    Number(e.target.value) || 1,
                                    true
                                  )
                                }
                                className="w-12 text-center text-sm py-1 outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => updateLineQuantity(line.productId, 1)}
                                className="px-2 py-1 hover:bg-slate-100 cursor-pointer"
                              >
                                <Plus size={13} />
                              </button>
                            </div>
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-medium">
                            {formatCurrency(Number(prod.price) * line.quantity)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftLines((prev) =>
                                  prev.filter((l) => l.productId !== line.productId)
                                )
                              }
                              className="text-rose-500 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormInput
              label="Tax Rate (%)"
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={taxRatePct}
              onChange={(e) => setTaxRatePct(e.target.value)}
            />
            <FormInput
              label="Discount (₹)"
              type="number"
              min="0"
              step="0.01"
              value={discountInput}
              onChange={(e) => setDiscountInput(e.target.value)}
            />
          </div>

          <FormTextarea
            label="Order Notes"
            placeholder="Delivery instructions or internal notes..."
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
          />

          <div className="bg-slate-900 text-white rounded-xl p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-300">
              <span>Estimated Subtotal</span>
              <span>{formatCurrency(estimatedTotals.subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Estimated Tax ({taxRatePct || 0}%)</span>
              <span>{formatCurrency(estimatedTotals.tax)}</span>
            </div>
            <div className="flex justify-between text-slate-300">
              <span>Discount</span>
              <span>-{formatCurrency(estimatedTotals.discount)}</span>
            </div>
            <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-700">
              <span>Estimated Total</span>
              <span>{formatCurrency(estimatedTotals.total)}</span>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              Totals shown are informational estimates; the backend verifies stock and calculates authoritative order pricing.
            </p>
          </div>
        </form>
      </Modal>

      {/* Order Detail Modal */}
      <Modal
        isOpen={Boolean(viewingOrderId)}
        onClose={() => setViewingOrderId(null)}
        title={orderDetail ? `Order ${orderDetail.order_number}` : "Order Details"}
        subtitle={
          orderDetail ? `Placed on ${formatDateTime(orderDetail.created_at)}` : undefined
        }
        size="xl"
      >
        {loadingDetail || !orderDetail ? (
          <LoadingSpinner label="Loading order details..." />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm">
              <div>
                <p className="text-xs text-slate-500">Customer</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {orderDetail.customer?.name || "Unknown"}
                </p>
                <p className="text-xs text-slate-500">{orderDetail.customer?.email}</p>
                {orderDetail.customer?.phone && (
                  <p className="text-xs text-slate-500">{orderDetail.customer.phone}</p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">Order Status</p>
                <div className="mt-1">
                  <StatusBadge status={orderDetail.status} />
                </div>
                {orderDetail.stock_restored && (
                  <p className="text-xs text-amber-700 mt-1">Stock restored on cancellation</p>
                )}
              </div>
              <div>
                <p className="text-xs text-slate-500">Payment Status</p>
                <div className="mt-1">
                  <StatusBadge status={orderDetail.payment_status} />
                </div>
              </div>
            </div>

            {/* Itemized prices */}
            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-2.5">
                Order Items (Unit Price Snapshots)
              </h3>
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5 text-right">Unit Price</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                      <th className="px-4 py-2.5 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orderDetail.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">
                            {item.product?.name || `Product #${item.product_id}`}
                          </p>
                          {item.product?.sku && (
                            <p className="text-xs font-mono text-slate-500">
                              {item.product.sku}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {formatCurrency(item.unit_price)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatCurrency(item.line_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between gap-4 items-start">
              <div className="flex-1">
                {orderDetail.notes && (
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-700">
                    <span className="font-semibold block text-slate-500 mb-1">Notes</span>
                    {orderDetail.notes}
                  </div>
                )}
              </div>
              <div className="w-full sm:w-64 bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(orderDetail.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Tax</span>
                  <span>{formatCurrency(orderDetail.tax)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span>-{formatCurrency(orderDetail.discount)}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-200 text-base">
                  <span>Total</span>
                  <span>{formatCurrency(orderDetail.total_amount)}</span>
                </div>
              </div>
            </div>

            {/* Admin status controls & cancellation */}
            <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-end justify-between gap-4">
              {isAdmin ? (
                <div className="flex flex-wrap items-end gap-3">
                  <FormSelect
                    label="Order Status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                    options={[
                      orderDetail.status,
                      ...ALLOWED_TRANSITIONS[orderDetail.status],
                    ].map((s) => ({
                      label: s.charAt(0).toUpperCase() + s.slice(1),
                      value: s,
                    }))}
                  />
                  <FormSelect
                    label="Payment Status"
                    value={nextPaymentStatus}
                    onChange={(e) =>
                      setNextPaymentStatus(e.target.value as PaymentStatus)
                    }
                    options={[
                      { label: "Unpaid", value: "unpaid" },
                      { label: "Paid", value: "paid" },
                      { label: "Refunded", value: "refunded" },
                      { label: "Failed", value: "failed" },
                    ]}
                  />
                  <Button
                    loading={statusMutation.isPending}
                    disabled={
                      nextStatus === orderDetail.status &&
                      nextPaymentStatus === orderDetail.payment_status
                    }
                    onClick={() =>
                      statusMutation.mutate({
                        id: orderDetail.id,
                        status: nextStatus,
                        payment_status: nextPaymentStatus,
                      })
                    }
                  >
                    Update Status
                  </Button>
                </div>
              ) : (
                <div />
              )}

              {CANCELLABLE_STATUSES.includes(orderDetail.status) && (
                <Button
                  variant="danger"
                  onClick={() => setCancelTarget(orderDetail)}
                  icon={<XCircle size={15} />}
                >
                  Cancel Order
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Order Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => {
          setCancelTarget(null);
          setCancelReason("");
        }}
        onConfirm={() => {
          if (cancelTarget) {
            cancelMutation.mutate({
              id: cancelTarget.id,
              reason: cancelReason.trim() || undefined,
            });
          }
        }}
        title="Cancel Order"
        message={`Cancel order ${cancelTarget?.order_number}? Stock quantities for all items in this order will be restored automatically.`}
        confirmLabel="Confirm Cancellation"
        loading={cancelMutation.isPending}
      >
        <FormInput
          label="Cancellation Reason (Optional)"
          placeholder="Customer requested cancellation"
          value={cancelReason}
          onChange={(e) => setCancelReason(e.target.value)}
        />
      </ConfirmDialog>
    </div>
  );
}
