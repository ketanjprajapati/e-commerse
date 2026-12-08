import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getApiErrorMessage } from "../api/axios";
import { getUsers, updateUserRole, updateUserStatus } from "../api/user.api";
import Button from "../components/common/Button";
import ConfirmDialog from "../components/common/ConfirmDialog";
import DataTable, { type ColumnDef } from "../components/common/DataTable";
import FilterDropdown from "../components/common/FilterDropdown";
import PageHeader from "../components/common/PageHeader";
import Pagination from "../components/common/Pagination";
import SearchInput from "../components/common/SearchInput";
import StatusBadge from "../components/common/StatusBadge";
import { useToast } from "../context/toast-context";
import { useAuth } from "../hooks/useAuth";
import type { User, UserRole } from "../types/auth";
import { formatDate } from "../utils/format";

export default function Users() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [statusFilter, setStatusFilter] = useState<"" | "true" | "false">("");

  const [statusTarget, setStatusTarget] = useState<User | null>(null);
  const [roleTarget, setRoleTarget] = useState<User | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["users", page, pageSize, search, roleFilter, statusFilter],
    queryFn: () =>
      getUsers({
        page,
        page_size: pageSize,
        search: search || undefined,
        role: roleFilter || undefined,
        is_active:
          statusFilter === "" ? undefined : statusFilter === "true",
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      updateUserStatus(id, is_active),
    onSuccess: (updated) => {
      toast.success(
        "User status updated",
        `${updated.email} is now ${updated.is_active ? "active" : "inactive"}.`
      );
      setStatusTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (err) => {
      toast.error("Failed to update status", getApiErrorMessage(err));
    },
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: number; role: UserRole }) =>
      updateUserRole(id, role),
    onSuccess: (updated) => {
      toast.success(
        "User role updated",
        `${updated.email} role changed to ${updated.role}.`
      );
      setRoleTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (err) => {
      toast.error("Failed to update role", getApiErrorMessage(err));
    },
  });

  const columns: ColumnDef<User>[] = [
    {
      key: "name",
      header: "User",
      render: (u) => (
        <div>
          <p className="font-medium text-slate-900">
            {u.name}{" "}
            {u.id === currentUser?.id && (
              <span className="text-xs text-indigo-600 font-normal">(You)</span>
            )}
          </p>
          <p className="text-xs text-slate-500">{u.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (u) => <StatusBadge status={u.role} />,
    },
    {
      key: "is_active",
      header: "Status",
      render: (u) => (
        <StatusBadge status={u.is_active ? "active" : "inactive"} />
      ),
    },
    {
      key: "created_at",
      header: "Joined",
      render: (u) => <span className="text-slate-500">{formatDate(u.created_at)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      render: (u) => {
        const isSelf = u.id === currentUser?.id;
        return (
          <div className="flex items-center justify-end gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={isSelf}
              onClick={() => setRoleTarget(u)}
            >
              {u.role === "admin" ? "Make User" : "Make Admin"}
            </Button>
            <Button
              size="sm"
              variant={u.is_active ? "danger" : "secondary"}
              disabled={isSelf}
              onClick={() => setStatusTarget(u)}
            >
              {u.is_active ? "Deactivate" : "Activate"}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users & Access"
        description="Admin-only user directory, role assignments, and account status controls."
      />

      <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search users by name or email..."
          className="sm:w-80"
        />

        <div className="flex flex-wrap gap-3">
          <FilterDropdown
            label="Role"
            value={roleFilter}
            onChange={(val) => {
              setRoleFilter(val as UserRole | "");
              setPage(1);
            }}
            placeholder="All roles"
            options={[
              { label: "Admin", value: "admin" },
              { label: "User", value: "user" },
            ]}
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as "" | "true" | "false");
              setPage(1);
            }}
            placeholder="All statuses"
            options={[
              { label: "Active", value: "true" },
              { label: "Inactive", value: "false" },
            ]}
          />
        </div>
      </div>

      <div>
        <DataTable
          columns={columns}
          data={data?.items ?? []}
          rowKey={(u) => u.id}
          isLoading={isLoading}
          isError={isError}
          errorMessage={getApiErrorMessage(error)}
          onRetry={() => void refetch()}
          emptyTitle="No users found"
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

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={() => {
          if (statusTarget) {
            statusMutation.mutate({
              id: statusTarget.id,
              is_active: !statusTarget.is_active,
            });
          }
        }}
        title={
          statusTarget?.is_active ? "Deactivate User" : "Activate User"
        }
        message={`Are you sure you want to ${
          statusTarget?.is_active ? "deactivate" : "activate"
        } ${statusTarget?.email}?`}
        confirmLabel={statusTarget?.is_active ? "Deactivate" : "Activate"}
        variant={statusTarget?.is_active ? "danger" : "primary"}
        loading={statusMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(roleTarget)}
        onClose={() => setRoleTarget(null)}
        onConfirm={() => {
          if (roleTarget) {
            roleMutation.mutate({
              id: roleTarget.id,
              role: roleTarget.role === "admin" ? "user" : "admin",
            });
          }
        }}
        title="Change User Role"
        message={`Change ${roleTarget?.email}'s role to ${
          roleTarget?.role === "admin" ? "user" : "admin"
        }?`}
        confirmLabel="Update Role"
        variant="primary"
        loading={roleMutation.isPending}
      />
    </div>
  );
}
