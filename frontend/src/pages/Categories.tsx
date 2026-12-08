import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { getApiErrorMessage } from "../api/axios";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../api/category.api";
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
import type { Category, CategoryPayload } from "../types/category";
import { formatDate } from "../utils/format";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  is_active: z.boolean(),
});

type CategoryFormValues = z.infer<typeof categorySchema>;

export default function Categories() {
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"" | "true" | "false">("");
  const [sortBy, setSortBy] = useState<"name" | "created_at">("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [viewing, setViewing] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);
  const [reassignId, setReassignId] = useState<string>("");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["categories", page, pageSize, search, activeFilter, sortBy, sortOrder],
    queryFn: () =>
      getCategories({
        page,
        page_size: pageSize,
        search: search || undefined,
        is_active: activeFilter === "" ? undefined : activeFilter === "true",
        sort_by: sortBy,
        sort_order: sortOrder,
      }),
  });

  const { data: allCategoriesData } = useQuery({
    queryKey: ["categories-all"],
    queryFn: () => getCategories({ page: 1, page_size: 100 }),
    enabled: Boolean(deleting && deleting.product_count > 0),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", description: "", is_active: true },
  });

  const saveMutation = useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: CategoryPayload }) =>
      id ? updateCategory(id, payload) : createCategory(payload),
    onSuccess: (_res, vars) => {
      toast.success(vars.id ? "Category updated" : "Category created");
      setFormOpen(false);
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
      void queryClient.invalidateQueries({ queryKey: ["categories-all"] });
    },
    onError: (err) => {
      toast.error("Failed to save category", getApiErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, reassignTo }: { id: number; reassignTo?: number }) =>
      deleteCategory(id, reassignTo),
    onSuccess: () => {
      toast.success("Category deleted");
      setDeleting(null);
      setReassignId("");
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
    onError: (err) => {
      toast.error("Cannot delete category", getApiErrorMessage(err));
    },
  });

  const openCreate = () => {
    setEditing(null);
    reset({ name: "", description: "", is_active: true });
    setFormOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    reset({
      name: cat.name,
      description: cat.description || "",
      is_active: cat.is_active,
    });
    setFormOpen(true);
  };

  const onSubmit = (values: CategoryFormValues) => {
    saveMutation.mutate({
      id: editing?.id,
      payload: {
        name: values.name,
        description: values.description || null,
        is_active: values.is_active,
      },
    });
  };

  const handleSort = (key: string) => {
    const typed = key as "name" | "created_at";
    if (sortBy === typed) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(typed);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const reassignOptions = (allCategoriesData?.items ?? [])
    .filter((c) => c.id !== deleting?.id)
    .map((c) => ({ label: c.name, value: c.id }));

  const columns: ColumnDef<Category>[] = [
    {
      key: "name",
      header: "Category",
      sortKey: "name",
      render: (c) => (
        <div>
          <p className="font-medium text-slate-900">{c.name}</p>
          {c.description && (
            <p className="text-xs text-slate-500 line-clamp-1 max-w-md">
              {c.description}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "product_count",
      header: "Products",
      render: (c) => (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
          {c.product_count} products
        </span>
      ),
    },
    {
      key: "is_active",
      header: "Status",
      render: (c) => (
        <StatusBadge status={c.is_active ? "active" : "inactive"} />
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
            aria-label="View category"
            onClick={() => setViewing(c)}
            icon={<Eye size={15} />}
          />
          {isAdmin && (
            <>
              <Button
                size="sm"
                variant="ghost"
                aria-label="Edit category"
                onClick={() => openEdit(c)}
                icon={<Pencil size={15} />}
              />
              <Button
                size="sm"
                variant="ghost"
                aria-label="Delete category"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                onClick={() => {
                  setReassignId("");
                  setDeleting(c);
                }}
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
        title="Categories"
        description="Organize products into structured catalog categories."
        actions={
          isAdmin && (
            <Button onClick={openCreate} icon={<Plus size={16} />}>
              Add Category
            </Button>
          )
        }
      />

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search categories..."
          className="sm:w-80"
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
          onSortChange={handleSort}
          onRowClick={(c) => setViewing(c)}
          emptyTitle="No categories found"
          emptyDescription={
            isAdmin
              ? "Create categories to organize your product catalog."
              : "No categories are currently available."
          }
          emptyAction={
            isAdmin && (
              <Button onClick={openCreate} icon={<Plus size={16} />}>
                Add Category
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
        title={editing ? "Edit Category" : "Add Category"}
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
              form="category-form"
              loading={saveMutation.isPending}
            >
              {editing ? "Save Changes" : "Create Category"}
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormInput
            label="Category Name"
            required
            placeholder="Electronics"
            error={errors.name?.message}
            {...register("name")}
          />
          <FormTextarea
            label="Description"
            placeholder="Optional description of products in this category..."
            error={errors.description?.message}
            {...register("description")}
          />
          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              {...register("is_active")}
            />
            Active category
          </label>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        isOpen={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing?.name || "Category Details"}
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
                Edit Category
              </Button>
            </>
          ) : undefined
        }
      >
        {viewing && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <StatusBadge status={viewing.is_active ? "active" : "inactive"} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Associated Products</span>
              <span className="font-semibold text-slate-900">
                {viewing.product_count}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Created</span>
              <span className="text-slate-700">{formatDate(viewing.created_at)}</span>
            </div>
            <div>
              <p className="text-slate-500 mb-1">Description</p>
              <p className="text-slate-800 bg-slate-50 p-3 rounded-lg border border-slate-200">
                {viewing.description || "No description provided."}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => {
          setDeleting(null);
          setReassignId("");
        }}
        onConfirm={() => {
          if (deleting) {
            if (deleting.product_count > 0 && !reassignId) {
              toast.error(
                "Target category required",
                "Select a category to reassign existing products before deleting."
              );
              return;
            }
            deleteMutation.mutate({
              id: deleting.id,
              reassignTo: reassignId ? Number(reassignId) : undefined,
            });
          }
        }}
        title="Delete Category"
        message={
          deleting && deleting.product_count > 0
            ? `"${deleting.name}" still contains ${deleting.product_count} product(s). Select another category to reassign them before deleting.`
            : `Are you sure you want to delete "${deleting?.name}"?`
        }
        confirmLabel="Delete Category"
        loading={deleteMutation.isPending}
      >
        {deleting && deleting.product_count > 0 && (
          <FormSelect
            label="Reassign Products To"
            required
            placeholder="Select target category..."
            value={reassignId}
            onChange={(e) => setReassignId(e.target.value)}
            options={reassignOptions}
          />
        )}
      </ConfirmDialog>
    </div>
  );
}
