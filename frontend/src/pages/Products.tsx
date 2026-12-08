import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, ImageOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { getApiErrorMessage } from "../api/axios";
import { getCategories } from "../api/category.api";
import {
  createProduct,
  deleteProduct,
  getProducts,
  updateProduct,
} from "../api/product.api";
import Button from "../components/common/Button";
import ConfirmDialog from "../components/common/ConfirmDialog";
import DataTable, { type ColumnDef } from "../components/common/DataTable";
import FilterDropdown from "../components/common/FilterDropdown";
import FormInput from "../components/common/FormInput";
import FormSelect from "../components/common/FormSelect";
import FormTextarea from "../components/common/FormTextarea";
import Modal from "../components/common/Modal";
import PageHeader from "../components/common/PageHeader";
import Pagination from "../components/common/Pagination";
import SearchInput from "../components/common/SearchInput";
import StatusBadge from "../components/common/StatusBadge";
import { useToast } from "../context/toast-context";
import { useAuth } from "../hooks/useAuth";
import type { Product, ProductPayload, StockStatusFilter } from "../types/product";
import { formatCurrency, formatDate } from "../utils/format";

const productSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(150),
  sku: z.string().trim().min(2, "SKU is required").max(64),
  category_id: z.string().optional(),
  price: z.coerce.number().positive("Price must be greater than 0"),
  stock_quantity: z.coerce.number().int("Stock must be a whole number").min(0, "Stock cannot be negative"),
  image_url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || /^https?:\/\/.+/.test(val),
      "Enter a valid http(s) image URL"
    ),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  is_active: z.boolean(),
});

type ProductFormValues = z.infer<typeof productSchema>;

const LOW_STOCK_LIMIT = 10;

function getStockBadge(stock: number) {
  if (stock === 0) return <StatusBadge status="out_of_stock" />;
  if (stock <= LOW_STOCK_LIMIT) return <StatusBadge status="low_stock" />;
  return <StatusBadge status="in_stock" />;
}

export default function Products() {
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [stockFilter, setStockFilter] = useState<StockStatusFilter | "">("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState<"name" | "price" | "stock_quantity" | "sku" | "created_at">("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [viewing, setViewing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const { data: categoriesData } = useQuery({
    queryKey: ["categories-dropdown"],
    queryFn: () => getCategories({ page: 1, page_size: 100 }),
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      "products",
      page,
      pageSize,
      search,
      categoryFilter,
      stockFilter,
      activeFilter,
      minPrice,
      maxPrice,
      sortBy,
      sortOrder,
    ],
    queryFn: () =>
      getProducts({
        page,
        page_size: pageSize,
        search: search || undefined,
        category_id: categoryFilter ? Number(categoryFilter) : undefined,
        stock_status: stockFilter || undefined,
        is_active: activeFilter === "" ? undefined : activeFilter === "true",
        min_price: minPrice ? Number(minPrice) : undefined,
        max_price: maxPrice ? Number(maxPrice) : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      }),
  });

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as never,
    defaultValues: {
      name: "",
      sku: "",
      category_id: "",
      price: 0,
      stock_quantity: 0,
      image_url: "",
      description: "",
      is_active: true,
    },
  });

  const previewImageUrl = useWatch({ control, name: "image_url" });

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: ProductPayload }) =>
      id ? updateProduct(id, payload) : createProduct(payload),
    onSuccess: (_res, vars) => {
      toast.success(vars.id ? "Product updated" : "Product created");
      setFormOpen(false);
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["header-low-stock"] });
    },
    onError: (err) => {
      toast.error("Failed to save product", getApiErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteProduct(id),
    onSuccess: (res) => {
      toast.success(
        res.soft_deleted ? "Product deactivated" : "Product deleted",
        res.message
      );
      setDeleting(null);
      void queryClient.invalidateQueries({ queryKey: ["products"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err) => {
      toast.error("Failed to delete product", getApiErrorMessage(err));
    },
  });

  const openCreate = () => {
    setEditing(null);
    reset({
      name: "",
      sku: "",
      category_id: "",
      price: 0,
      stock_quantity: 0,
      image_url: "",
      description: "",
      is_active: true,
    });
    setFormOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    reset({
      name: p.name,
      sku: p.sku,
      category_id: p.category_id ? String(p.category_id) : "",
      price: Number(p.price),
      stock_quantity: p.stock_quantity,
      image_url: p.image_url || "",
      description: p.description || "",
      is_active: p.is_active,
    });
    setFormOpen(true);
  };

  const onSubmit = (values: ProductFormValues) => {
    const payload: ProductPayload = {
      name: values.name,
      sku: values.sku,
      category_id: values.category_id ? Number(values.category_id) : null,
      price: Number(values.price),
      stock_quantity: Number(values.stock_quantity),
      image_url: values.image_url || null,
      description: values.description || null,
      is_active: values.is_active,
    };
    saveMutation.mutate({ id: editing?.id, payload });
  };

  const handleSort = (key: string) => {
    const typed = key as "name" | "price" | "stock_quantity" | "sku" | "created_at";
    if (sortBy === typed) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(typed);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const categoryOptions = (categoriesData?.items ?? []).map((c) => ({
    label: c.name,
    value: c.id,
  }));

  const columns: ColumnDef<Product>[] = [
    {
      key: "name",
      header: "Product",
      sortKey: "name",
      render: (p) => (
        <div className="flex items-center gap-3">
          {p.image_url ? (
            <img
              src={p.image_url}
              alt={p.name}
              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
              <ImageOff size={16} />
            </div>
          )}
          <div className="min-w-0">
            <p className="font-medium text-slate-900 truncate max-w-xs">{p.name}</p>
            <p className="text-xs font-mono text-slate-500">{p.sku}</p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (p) => <span>{p.category?.name || "Uncategorized"}</span>,
    },
    {
      key: "price",
      header: "Price",
      sortKey: "price",
      render: (p) => (
        <span className="font-semibold text-slate-900">
          {formatCurrency(p.price)}
        </span>
      ),
    },
    {
      key: "stock_quantity",
      header: "Stock",
      sortKey: "stock_quantity",
      render: (p) => (
        <div className="flex items-center gap-2">
          <span
            className={`font-semibold ${
              p.stock_quantity === 0
                ? "text-rose-600"
                : p.stock_quantity <= LOW_STOCK_LIMIT
                ? "text-amber-600"
                : "text-slate-900"
            }`}
          >
            {p.stock_quantity}
          </span>
          {getStockBadge(p.stock_quantity)}
        </div>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (p) => (
        <StatusBadge status={p.is_active ? "active" : "inactive"} />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (p) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="sm"
            variant="ghost"
            aria-label="View product"
            onClick={() => setViewing(p)}
            icon={<Eye size={15} />}
          />
          {isAdmin && (
            <>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Edit product"
                onClick={() => openEdit(p)}
                icon={<Pencil size={15} />}
              />
              <Button
                size="sm"
                variant="ghost"
                aria-label="Delete product"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => setDeleting(p)}
                icon={<Trash2 size={15} />}
              />
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description="Manage product catalog, SKU pricing, categories, and live stock levels."
        actions={
          isAdmin && (
            <Button onClick={openCreate} icon={<Plus size={16} />}>
              Add Product
            </Button>
          )
        }
      />

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search by product name, SKU, or description..."
          className="lg:w-80"
        />

        <div className="flex flex-wrap items-center gap-3">
          <FilterDropdown
            label="Category"
            value={categoryFilter}
            onChange={(val) => {
              setCategoryFilter(val);
              setPage(1);
            }}
            placeholder="All categories"
            options={categoryOptions}
          />
          <FilterDropdown
            label="Stock"
            value={stockFilter}
            onChange={(val) => {
              setStockFilter(val as StockStatusFilter | "");
              setPage(1);
            }}
            placeholder="All stock"
            options={[
              { label: "In Stock", value: "in_stock" },
              { label: "Low Stock (≤ 10)", value: "low_stock" },
              { label: "Out of Stock", value: "out_of_stock" },
            ]}
          />
          <FilterDropdown
            label="Status"
            value={activeFilter}
            onChange={(val) => {
              setActiveFilter(val as "" | "true" | "false");
              setPage(1);
            }}
            placeholder="All statuses"
            options={[
              { label: "Active", value: "true" },
              { label: "Inactive", value: "false" },
            ]}
          />
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min="0"
              placeholder="Min ₹"
              value={minPrice}
              onChange={(e) => {
                setMinPrice(e.target.value);
                setPage(1);
              }}
              className="w-24 rounded-lg border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <span className="text-slate-400 text-xs">–</span>
            <input
              type="number"
              min="0"
              placeholder="Max ₹"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              className="w-24 rounded-lg border border-slate-300 px-2.5 py-2 text-sm outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      <div>
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(p) => p.id}
          isLoading={isLoading}
          isError={isError}
          errorMessage={getApiErrorMessage(error)}
          onRetry={() => void refetch()}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={handleSort}
          onRowClick={(p) => setViewing(p)}
          emptyTitle="No products found"
          emptyDescription={
            isAdmin
              ? "Add products to your inventory to start fulfilling orders."
              : "No matching products found."
          }
          emptyAction={
            isAdmin && (
              <Button onClick={openCreate} icon={<Plus size={16} />}>
                Add Product
              </Button>
            )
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

      {/* Add / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        title={editing ? "Edit Product" : "Add Product"}
        subtitle="Configure pricing, SKU, category, and stock availability."
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={saveMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="product-form"
              loading={saveMutation.isPending}
            >
              {editing ? "Save Changes" : "Create Product"}
            </Button>
          </>
        }
      >
        <form
          id="product-form"
          onSubmit={handleSubmit(onSubmit)}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <FormInput
            label="Product Name"
            required
            placeholder="Wireless Mechanical Keyboard"
            error={errors.name?.message}
            {...register("name")}
          />
          <FormInput
            label="SKU"
            required
            placeholder="KB-WL-001"
            error={errors.sku?.message}
            {...register("sku")}
          />
          <FormSelect
            label="Category"
            placeholder="Uncategorized"
            options={categoryOptions}
            error={errors.category_id?.message}
            {...register("category_id")}
          />
          <FormInput
            label="Price (₹)"
            type="number"
            step="0.01"
            min="0.01"
            required
            error={errors.price?.message}
            {...register("price")}
          />
          <FormInput
            label="Stock Quantity"
            type="number"
            min="0"
            required
            error={errors.stock_quantity?.message}
            {...register("stock_quantity")}
          />
          <FormInput
            label="Image URL"
            placeholder="https://example.com/product.jpg"
            error={errors.image_url?.message}
            {...register("image_url")}
          />
          {previewImageUrl && /^https?:\/\/.+/.test(previewImageUrl) && (
            <div className="sm:col-span-2 flex items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <img
                src={previewImageUrl}
                alt="Preview"
                className="w-14 h-14 rounded-lg object-cover border border-slate-200"
              />
              <span className="text-xs text-slate-500">Image URL preview</span>
            </div>
          )}
          <FormTextarea
            label="Description"
            className="sm:col-span-2"
            placeholder="Product specifications and highlights..."
            error={errors.description?.message}
            {...register("description")}
          />
          <label className="sm:col-span-2 flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              {...register("is_active")}
            />
            Product is active and available for ordering
          </label>
        </form>
      </Modal>

      {/* Product Details Modal */}
      <Modal
        isOpen={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name || "Product Details"}
        subtitle={viewing ? `SKU: ${viewing.sku}` : undefined}
        size="lg"
        footer={
          viewing && isAdmin ? (
            <>
              <Button variant="outline" onClick={() => setViewing(null)}>
                Close
              </Button>
              <Button
                onClick={() => {
                  const target = viewing;
                  setViewing(null);
                  openEdit(target);
                }}
                icon={<Pencil size={15} />}
              >
                Edit Product
              </Button>
            </>
          ) : undefined
        }
      >
        {viewing && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row gap-5">
              {viewing.image_url ? (
                <img
                  src={viewing.image_url}
                  alt={viewing.name}
                  className="w-32 h-32 rounded-xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-32 h-32 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                  <ImageOff size={28} />
                </div>
              )}
              <div className="flex-1 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Category</p>
                  <p className="font-medium text-slate-900 mt-0.5">
                    {viewing.category?.name || "Uncategorized"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Price</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {formatCurrency(viewing.price)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Stock Quantity</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="font-semibold">{viewing.stock_quantity}</span>
                    {getStockBadge(viewing.stock_quantity)}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Status</p>
                  <div className="mt-0.5">
                    <StatusBadge status={viewing.is_active ? "active" : "inactive"} />
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Added</p>
                  <p className="text-slate-700 mt-0.5">{formatDate(viewing.created_at)}</p>
                </div>
              </div>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">Description</p>
              <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                {viewing.description || "No description provided."}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            deleteMutation.mutate(deleting.id);
          }
        }}
        title="Delete Product"
        message={`Are you sure you want to delete "${deleting?.name}"? If this product has historical orders, it will be safely deactivated instead of permanently removed.`}
        confirmLabel="Delete Product"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}
