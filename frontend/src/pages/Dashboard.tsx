import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  IndianRupee,
  Package,
  RotateCcw,
  ShoppingCart,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getApiErrorMessage } from "../api/axios";
import {
  getDashboardSummary,
  getLowStockProducts,
  getOrderStatistics,
  getRecentOrders,
  getSalesChart,
} from "../api/dashboard.api";
import Button from "../components/common/Button";
import ErrorState from "../components/common/ErrorState";
import LoadingSpinner from "../components/common/LoadingSpinner";
import PageHeader from "../components/common/PageHeader";
import StatCard from "../components/common/StatCard";
import StatusBadge from "../components/common/StatusBadge";
import { formatCurrency, formatDate } from "../utils/format";

export default function Dashboard() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const rangeParams = {
    ...(dateFrom ? { date_from: dateFrom } : {}),
    ...(dateTo ? { date_to: dateTo } : {}),
  };

  const summaryQuery = useQuery({
    queryKey: ["dashboard", "summary", dateFrom, dateTo],
    queryFn: () => getDashboardSummary(rangeParams),
  });

  const salesChartQuery = useQuery({
    queryKey: ["dashboard", "sales-chart", dateFrom, dateTo],
    queryFn: () => getSalesChart(rangeParams),
  });

  const orderStatsQuery = useQuery({
    queryKey: ["dashboard", "order-stats", dateFrom, dateTo],
    queryFn: () => getOrderStatistics(rangeParams),
  });

  const recentOrdersQuery = useQuery({
    queryKey: ["dashboard", "recent-orders"],
    queryFn: () => getRecentOrders(6),
  });

  const lowStockQuery = useQuery({
    queryKey: ["dashboard", "low-stock"],
    queryFn: () => getLowStockProducts(10, 6),
  });

  const summary = summaryQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Real-time overview of revenue, orders, customers, and inventory health."
        actions={
          <div className="flex flex-wrap items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="text-xs text-slate-700 outline-none"
              aria-label="Date from"
            />
            <span className="text-slate-400 text-xs">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="text-xs text-slate-700 outline-none"
              aria-label="Date to"
            />
            {(dateFrom || dateTo) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                icon={<RotateCcw size={13} />}
              >
                Reset
              </Button>
            )}
          </div>
        }
      />

      {summaryQuery.isError ? (
        <div className="bg-white rounded-xl border border-slate-200">
          <ErrorState
            message={getApiErrorMessage(summaryQuery.error)}
            onRetry={() => void summaryQuery.refetch()}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          <StatCard
            title="Total Revenue"
            value={summary ? formatCurrency(summary.total_revenue) : "—"}
            subtitle="Paid or delivered (non-cancelled)"
            icon={<IndianRupee size={18} />}
            accentColor="emerald"
          />
          <StatCard
            title="Total Orders"
            value={summary ? summary.total_orders : "—"}
            subtitle={summary ? `${summary.pending_orders} pending fulfillment` : undefined}
            icon={<ShoppingCart size={18} />}
            accentColor="indigo"
          />
          <StatCard
            title="Customers"
            value={summary ? summary.total_customers : "—"}
            subtitle="Registered customer records"
            icon={<Users size={18} />}
            accentColor="sky"
          />
          <StatCard
            title="Products"
            value={summary ? summary.total_products : "—"}
            subtitle={
              summary
                ? `${summary.active_products} active • ${summary.low_stock_products} low stock`
                : undefined
            }
            icon={<Package size={18} />}
            accentColor="amber"
          />
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Revenue Trend
              </h2>
              <p className="text-xs text-slate-500">
                Daily recognized revenue across selected date range
              </p>
            </div>
          </div>

          {salesChartQuery.isLoading ? (
            <LoadingSpinner label="Loading sales chart..." />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={(salesChartQuery.data ?? []).map((pt) => ({
                    ...pt,
                    revenueNum: Number(pt.revenue),
                  }))}
                >
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value) => formatCurrency(Number(value ?? 0))}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenueNum"
                    name="Revenue"
                    stroke="#4f46e5"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#revGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <h2 className="text-base font-semibold text-slate-900">
            Orders by Status
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Breakdown of current order lifecycle stages
          </p>

          {orderStatsQuery.isLoading ? (
            <LoadingSpinner label="Loading statistics..." />
          ) : (orderStatsQuery.data?.by_status ?? []).length === 0 ? (
            <p className="text-sm text-slate-500 py-16 text-center">
              No orders recorded in this period.
            </p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={orderStatsQuery.data?.by_status ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    name="Orders"
                    fill="#4f46e5"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Recent orders & Low-stock products */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Orders</h2>
            <Link
              to="/orders"
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              View all orders
            </Link>
          </div>

          {recentOrdersQuery.isLoading ? (
            <LoadingSpinner />
          ) : (recentOrdersQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No recent orders yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 pr-3">Order #</th>
                    <th className="py-2.5 pr-3">Customer</th>
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentOrdersQuery.data?.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 font-mono font-medium text-slate-900">
                        {o.order_number}
                      </td>
                      <td className="py-3 pr-3 text-slate-700">{o.customer_name}</td>
                      <td className="py-3 pr-3 text-slate-500 text-xs">
                        {formatDate(o.created_at)}
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge status={o.status} />
                      </td>
                      <td className="py-3 text-right font-semibold text-slate-900">
                        {formatCurrency(o.total_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Low Stock Alerts
              </h2>
            </div>
            <Link
              to="/products"
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Manage
            </Link>
          </div>

          {lowStockQuery.isLoading ? (
            <LoadingSpinner />
          ) : (lowStockQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              All active products are sufficiently stocked.
            </p>
          ) : (
            <div className="space-y-3">
              {lowStockQuery.data?.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {p.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {p.sku} {p.category_name ? `• ${p.category_name}` : ""}
                    </p>
                  </div>
                  <StatusBadge
                    status={p.stock_quantity === 0 ? "out_of_stock" : "low_stock"}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
