import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { getApiErrorMessage } from "../api/axios";
import {
  createCustomer,
  deleteCustomer,
  getCustomerOrders,
  getCustomers,
  updateCustomer,
} from "../api/customer.api";
import Button from "../components/common/Button";
import ConfirmDialog from "../components/common/ConfirmDialog";
import DataTable, { type ColumnDef } from "../components/common/DataTable";
import FormInput from "../components/common/FormInput";
import LoadingSpinner from "../components/common/LoadingSpinner";
import Modal from "../components/common/Modal";
import PageHeader from "../components/common/PageHeader";
import Pagination from "../components/common/Pagination";
import SearchInput from "../components/common/SearchInput";
import StatusBadge from "../components/common/StatusBadge";
import { useToast } from "../context/toast-context";
import type { Customer, CustomerPayload } from "../types/customer";
import { formatCurrency, formatDate } from "../utils/format";

const customerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  city: z.string().trim().max(100).optional().or(z.literal("")),
  state: z.string().trim().max(100).optional().or(z.literal("")),
  postal_code: z.string().trim().max(20).optional().or(z.literal("")),
});

type CustomerFormValues = z.infer<typeof customerSchema>;

export default function Customers() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "email" | "city" | "created_at">("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<Customer | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["customers", page, pageSize, search, sortBy, sortOrder],
    queryFn: () =>
      getCustomers({
        page,
        page_size: pageSize,
        search: search || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      }),
  });

  const { data: customerOrders, isLoading: loadingOrders } = useQuery({
    queryKey: ["customer-orders", viewingCustomer?.id],
    queryFn: () => getCustomerOrders(viewingCustomer!.id, 1, 10),
    enabled: Boolean(viewingCustomer),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: CustomerPayload }) =>
      id ? updateCustomer(id, payload) : createCustomer(payload),
    onSuccess: (_res, vars) => {
      toast.success(
        vars.id ? "Customer updated" : "Customer created",
        vars.id
          ? "Customer details saved successfully."
          : "New customer added to your directory."
      );
      setFormModalOpen(false);
      setEditingCustomer(null);
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      toast.error("Unable to save customer", getApiErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteCustomer(id),
    onSuccess: () => {
      toast.success("Customer deleted");
      setDeletingCustomer(null);
      void queryClient.invalidateQueries({ queryKey: ["customers"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      toast.error("Unable to delete customer", getApiErrorMessage(err));
    },
  });

  const openCreateModal = () => {
    setEditingCustomer(null);
    reset({
      name: "",
      email: "",
      phone: "",
      address: "",
      city: "",
      state: "",
      postal_code: "",
    });
    setFormModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditingCustomer(customer);
    reset({
      name: customer.name,
      email: customer.email,
      phone: customer.phone || "",
      address: customer.address || "",
      city: customer.city || "",
      state: customer.state || "",
      postal_code: customer.postal_code || "",
    });
    setFormModalOpen(true);
  };

  const onSubmit = (values: CustomerFormValues) => {
    const payload: CustomerPayload = {
      name: values.name,
      email: values.email,
      phone: values.phone || null,
      address: values.address || null,
      city: values.city || null,
      state: values.state || null,
      postal_code: values.postal_code || null,
    };
    saveMutation.mutate({ id: editingCustomer?.id, payload });
  };

  const handleSortChange = (key: string) => {
    const typedKey = key as "name" | "email" | "city" | "created_at";
    if (sortBy === typedKey) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(typedKey);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const columns: ColumnDef<Customer>[] = [
    {
      key: "name",
      header: "Customer",
      sortKey: "name",
      render: (c) => (
        <div>
          <p className="font-medium text-slate-900">{c.name}</p>
          <p className="text-xs text-slate-500">{c.email}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (c) => <span>{c.phone || "—"}</span>,
    },
    {
      key: "city",
      header: "Location",
      sortKey: "city",
      render: (c) => (
        <span>
          {[c.city, c.state].filter(Boolean).join(", ") || "—"}
        </span>
      ),
    },
    {
      key: "order_count",
      header: "Orders",
      render: (c) => <span className="font-medium">{c.order_count}</span>,
    },
    {
      key: "total_spent",
      header: "Total Spent",
      render: (c) => (
        <span className="font-medium text-slate-900">
          {formatCurrency(c.total_spent)}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Created",
      sortKey: "created_at",
      render: (c) => <span className="text-slate-500">{formatDate(c.created_at)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (c) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="ghost"
            aria-label="View customer"
            onClick={() => setViewingCustomer(c)}
            icon={<Eye size={15} />}
          />
          <Button
            size="sm"
            variant="ghost"
            aria-label="Edit customer"
            onClick={() => openEditModal(c)}
            icon={<Pencil size={15} />}
          />
          <Button
            size="sm"
            variant="ghost"
            aria-label="Delete customer"
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            onClick={() => setDeletingCustomer(c)}
            icon={<Trash2 size={15} />}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Manage customer profiles, contact addresses, and purchase history."
        actions={
          <Button onClick={openCreateModal} icon={<Plus size={16} />}>
            Add Customer
          </Button>
        }
      />

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search by name, email, phone, or city..."
          className="sm:w-96"
        />
        <span className="text-xs text-slate-500">
          {data ? `${data.total} total customers` : ""}
        </span>
      </div>

      <div>
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(c) => c.id}
          isLoading={isLoading}
          isError={isError}
          errorMessage={getApiErrorMessage(error)}
          onRetry={() => void refetch()}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
          onRowClick={(c) => setViewingCustomer(c)}
          emptyTitle="No customers yet"
          emptyDescription="Add your first customer to start recording orders."
          emptyAction={
            <Button onClick={openCreateModal} icon={<Plus size={16} />}>
              Add Customer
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

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingCustomer(null);
        }}
        title={editingCustomer ? "Edit Customer" : "Add Customer"}
        subtitle="Enter customer contact and shipping details."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFormModalOpen(false)}
              disabled={saveMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="customer-form"
              loading={saveMutation.isPending}
            >
              {editingCustomer ? "Save Changes" : "Create Customer"}
            </Button>
          </>
        }
      >
        <form
          id="customer-form"
          onSubmit={handleSubmit(onSubmit)}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <FormInput
            label="Full Name"
            required
            placeholder="Jane Doe"
            error={errors.name?.message}
            {...register("name")}
          />
          <FormInput
            label="Email Address"
            type="email"
            required
            placeholder="jane@example.com"
            error={errors.email?.message}
            {...register("email")}
          />
          <FormInput
            label="Phone"
            placeholder="+91 98765 43210"
            error={errors.phone?.message}
            {...register("phone")}
          />
          <FormInput
            label="City"
            placeholder="Bengaluru"
            error={errors.city?.message}
            {...register("city")}
          />
          <FormInput
            label="State"
            placeholder="Karnataka"
            error={errors.state?.message}
            {...register("state")}
          />
          <FormInput
            label="Postal Code"
            placeholder="560001"
            error={errors.postal_code?.message}
            {...register("postal_code")}
          />
          <FormInput
            label="Street Address"
            placeholder="123 MG Road"
            className="sm:col-span-2"
            error={errors.address?.message}
            {...register("address")}
          />
        </form>
      </Modal>

      {/* Customer Details Modal */}
      <Modal
        isOpen={Boolean(viewingCustomer)}
        onClose={() => setViewingCustomer(null)}
        title={viewingCustomer?.name || "Customer Details"}
        subtitle={viewingCustomer?.email}
        size="lg"
      >
        {viewingCustomer && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">Phone</p>
                <p className="text-sm font-medium text-slate-900 mt-0.5">
                  {viewingCustomer.phone || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Location</p>
                <p className="text-sm font-medium text-slate-900 mt-0.5">
                  {[viewingCustomer.city, viewingCustomer.state, viewingCustomer.postal_code]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Orders</p>
                <p className="text-sm font-semibold text-slate-900 mt-0.5">
                  {viewingCustomer.order_count}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Total Spent</p>
                <p className="text-sm font-semibold text-indigo-600 mt-0.5">
                  {formatCurrency(viewingCustomer.total_spent)}
                </p>
              </div>
              {viewingCustomer.address && (
                <div className="col-span-2 sm:col-span-4">
                  <p className="text-xs text-slate-500">Street Address</p>
                  <p className="text-sm text-slate-800 mt-0.5">
                    {viewingCustomer.address}
                  </p>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Recent Order History
              </h3>
              {loadingOrders ? (
                <LoadingSpinner label="Loading orders..." />
              ) : !customerOrders || customerOrders.items.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 text-center border border-dashed rounded-xl">
                  This customer has not placed any orders yet.
                </p>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                      <tr>
                        <th className="px-3.5 py-2.5">Order #</th>
                        <th className="px-3.5 py-2.5">Date</th>
                        <th className="px-3.5 py-2.5">Status</th>
                        <th className="px-3.5 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customerOrders.items.map((ord) => (
                        <tr key={ord.id}>
                          <td className="px-3.5 py-2.5 font-medium text-slate-900">
                            {ord.order_number}
                          </td>
                          <td className="px-3.5 py-2.5 text-slate-500">
                            {formatDate(ord.created_at)}
                          </td>
                          <td className="px-3.5 py-2.5">
                            <StatusBadge status={ord.status} />
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-medium">
                            {formatCurrency(ord.total_amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deletingCustomer)}
        onClose={() => setDeletingCustomer(null)}
        onConfirm={() => {
          if (deletingCustomer) {
            deleteMutation.mutate(deletingCustomer.id);
          }
        }}
        title="Delete Customer"
        message={`Are you sure you want to delete "${deletingCustomer?.name}"? Customers with existing orders cannot be deleted.`}
        confirmLabel="Delete Customer"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
