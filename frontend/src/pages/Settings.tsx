import { Shield, User as UserIcon } from "lucide-react";
import PageHeader from "../components/common/PageHeader";
import StatusBadge from "../components/common/StatusBadge";
import { useAuth } from "../hooks/useAuth";
import { formatDateTime } from "../utils/format";

export default function Settings() {
  const { user } = useAuth();

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Settings"
        description="Account profile, role permissions, and API environment configuration."
      />

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex items-center gap-3 pb-4 mb-5 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <UserIcon size={20} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Profile Details</h2>
            <p className="text-xs text-slate-500">Authenticated via `/api/auth/me`</p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Full Name
            </dt>
            <dd className="mt-1 font-medium text-slate-900">{user?.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Email Address
            </dt>
            <dd className="mt-1 font-medium text-slate-900">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Role
            </dt>
            <dd className="mt-1">{user && <StatusBadge status={user.role} />}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Account Status
            </dt>
            <dd className="mt-1">
              <StatusBadge status={user?.is_active ? "active" : "inactive"} />
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Member Since
            </dt>
            <dd className="mt-1 text-slate-700">{formatDateTime(user?.created_at)}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium uppercase tracking-wider text-slate-400">
              API Endpoint
            </dt>
            <dd className="mt-1 font-mono text-xs text-slate-700">
              {import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api"}
            </dd>
          </div>
        </dl>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex items-center gap-3 pb-4 mb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Shield size={20} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Security & Session Notes
            </h2>
            <p className="text-xs text-slate-500">
              Production deployment recommendations
            </p>
          </div>
        </div>
        <ul className="space-y-2 text-sm text-slate-600 list-disc pl-5">
          <li>
            Authentication currently uses short-lived JWT Bearer tokens verified on every API call.
          </li>
          <li>
            In production over HTTPS, prefer <code className="text-xs bg-slate-100 px-1.5 py-0.5 rounded">HttpOnly; Secure; SameSite=Lax</code> cookies paired with CSRF tokens to prevent XSS token exfiltration.
          </li>
          <li>
            Authorization for admin actions and customer/order ownership is enforced server-side on every endpoint.
          </li>
        </ul>
      </div>
    </div>
  );
}

