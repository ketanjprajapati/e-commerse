import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, RotateCcw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getDashboardSummary,
  getOrderStatistics,
  getSalesChart,
} from "../api/dashboard.api";
import Button from "../components/common/Button";
import LoadingSpinner from "../components/common/LoadingSpinner";
import PageHeader from "../components/common/PageHeader";
import StatusBadge from "../components/common/StatusBadge";
import { exportToCsv, formatCurrency } from "../utils/format";

export default function Reports() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const rangeParams = {
    ...(dateFrom ? { date_from: dateFrom } : {}),
    ...(dateTo ? { date_to: dateTo } : {}),
  };

  const summaryQuery = useQuery({
    queryKey: ["reports", "summary", dateFrom, dateTo],
    queryFn: () => getDashboardSummary(rangeParams),
  });

  const salesQuery = useQuery({
    queryKey: ["reports", "sales", dateFrom, dateTo],
    queryFn: () => getSalesChart(rangeParams),
  });

  const statsQuery = useQuery({
    queryKey: ["reports", "stats", dateFrom, dateTo],
    queryFn: () => getOrderStatistics(rangeParams),
  });

  const handleExportSalesCsv = () => {
    if (!salesQuery.data?.length) return;
    exportToCsv(
      `sales-report-${dateFrom || "all"}-to-${dateTo || "today"}.csv`,
      salesQuery.data.map((pt) => ({
        date: pt.date,
        orders_count: pt.orders_count,
        revenue: pt.revenue,
      }))
    );
  };

  const handleExportOrderStatsCsv = () => {
    const rows = [
      ...(statsQuery.data?.by_status ?? []).map((s) => ({
        dimension: "order_status",
        status: s.status,
        count: s.count,
        total_amount: s.total_amount,
      })),
      ...(statsQuery.data?.by_payment_status ?? []).map((s) => ({
        dimension: "payment_status",
        status: s.status,
        count: s.count,
        total_amount: s.total_amount,
      })),
    ];
    if (!rows.length) return;
    exportToCsv("order-statistics-report.csv", rows);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Filter sales performance by date range and export financial summaries to CSV."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!salesQuery.data?.length}
              onClick={handleExportSalesCsv}
              icon={<Download size={14} />}
            >
              Export Sales CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!statsQuery.data?.by_status.length}
              onClick={handleExportOrderStatsCsv}
              icon={<Download size={14} />}
            >
              Export Order Stats CSV
            </Button>
          </div>
        }
      />

      {/* Date filter bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-500">From</label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-500">To</label>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
          />
        </div>
        {(dateFrom || dateTo) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setDateFrom("");
              setDateTo("");
            }}
            icon={<RotateCcw size={14} />}
          >
            Reset Dates
          </Button>
        )}
        {summaryQuery.data && (
          <span className="text-xs text-slate-500 ml-auto">
            Revenue rule: {summaryQuery.data.revenue_rule}
          </span>
        )}
      </div>

      {/* Summary highlights */}
      {summaryQuery.data && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <p className="text-xs font-medium text-slate-500">Period Revenue</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {formatCurrency(summaryQuery.data.total_revenue)}
            </p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <p className="text-xs font-medium text-slate-500">Period Orders</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {summaryQuery.data.total_orders}
            </p>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200">
            <p className="text-xs font-medium text-slate-500">Pending Fulfillment</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">
              {summaryQuery.data.pending_orders}
            </p>
          </div>
        </div>
      )}

      {/* Daily revenue chart */}
      <div className="bg-white p-5 rounded-xl border border-slate-200">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Daily Revenue & Order Volume
        </h2>
        {salesQuery.isLoading ? (
          <LoadingSpinner />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={(salesQuery.data ?? []).map((pt) => ({
                  ...pt,
                  revenueNum: Number(pt.revenue),
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatCurrency(Number(val ?? 0))} />
                <Bar
                  dataKey="revenueNum"
                  name="Revenue"
                  fill="#10b981"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Breakdown tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            By Order Status
          </h2>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="py-2">Status</th>
                <th className="py-2 text-right">Orders</th>
                <th className="py-2 text-right">Total Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(statsQuery.data?.by_status ?? []).map((row) => (
                <tr key={row.status}>
                  <td className="py-2.5">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="py-2.5 text-right font-medium">{row.count}</td>
                  <td className="py-2.5 text-right font-semibold">
                    {formatCurrency(row.total_amount)}
                  </td>
                </tr>
              ))}
              {statsQuery.data?.by_status.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-slate-500">
                    No data for selected range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <h2 className="text-base font-semibold text-slate-900 mb-3">
            By Payment Status
          </h2>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="py-2">Payment Status</th>
                <th className="py-2 text-right">Orders</th>
                <th className="py-2 text-right">Total Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(statsQuery.data?.by_payment_status ?? []).map((row) => (
                <tr key={row.status}>
                  <td className="py-2.5">
                    <StatusBadge status={row.status} />
                  </td>
                  <td className="py-2.5 text-right font-medium">{row.count}</td>
                  <td className="py-2.5 text-right font-semibold">
                    {formatCurrency(row.total_amount)}
                  </td>
                </tr>
              ))}
              {statsQuery.data?.by_payment_status.length === 0 && (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-slate-500">
                    No data for selected range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

