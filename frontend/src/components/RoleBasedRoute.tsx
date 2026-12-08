import { ShieldAlert } from "lucide-react";
import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import type { UserRole } from "../types/auth";

interface RoleBasedRouteProps {
  allowedRoles: UserRole[];
}

export default function RoleBasedRoute({ allowedRoles }: RoleBasedRouteProps) {
  const { user } = useAuth();

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 max-w-lg mx-auto mt-10 text-center shadow-sm">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert size={24} />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">Access Restricted</h2>
        <p className="text-sm text-slate-500 mt-2">
          You do not have the required permissions ({allowedRoles.join(", ")}) to view this page.
        </p>
        <Link
          to="/orders"
          className="inline-flex items-center justify-center mt-6 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition"
        >
          Go to Orders
        </Link>
      </div>
    );
  }

  return <Outlet />;
}

