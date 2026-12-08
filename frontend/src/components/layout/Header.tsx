import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Package,
  Settings,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { getLowStockProducts } from "../../api/dashboard.api";
import { useAuth } from "../../hooks/useAuth";
import StatusBadge from "../common/StatusBadge";

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

const routeTitles: Record<string, string> = {
  "/": "Dashboard",
  "/customers": "Customers",
  "/categories": "Categories",
  "/products": "Products",
  "/orders": "Orders",
  "/users": "Users",
  "/reports": "Reports",
  "/settings": "Settings",
};

export default function Header({ onOpenMobileMenu }: HeaderProps) {
  const { user, isAdmin, logout } = useAuth();
  const location = useLocation();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const pageTitle = routeTitles[location.pathname] || "Workspace";

  const { data: lowStockItems = [] } = useQuery({
    queryKey: ["header-low-stock"],
    queryFn: () => getLowStockProducts(10, 5),
    enabled: isAdmin,
    staleTime: 60_000,
  });

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open menu"
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
        >
          <Menu size={20} />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Link to={isAdmin ? "/" : "/orders"} className="hover:text-slate-600">
              Home
            </Link>
            <ChevronRight size={12} />
            <span className="text-slate-600 font-medium truncate">{pageTitle}</span>
          </div>
          <h2 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
            {pageTitle}
          </h2>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifications((prev) => !prev);
              setShowProfileMenu(false);
            }}
            aria-label="Notifications"
            className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer"
          >
            <Bell size={19} />
            {isAdmin && lowStockItems.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl border border-slate-200 shadow-lg p-3 z-40">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Notifications
                </span>
                {isAdmin && (
                  <span className="text-xs text-indigo-600 font-medium">
                    {lowStockItems.length} low stock
                  </span>
                )}
              </div>

              {!isAdmin ? (
                <p className="text-xs text-slate-500 py-3 text-center">
                  No new notifications.
                </p>
              ) : lowStockItems.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 text-center">
                  All active products are well stocked.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {lowStockItems.map((item) => (
                    <Link
                      key={item.id}
                      to="/products"
                      onClick={() => setShowNotifications(false)}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-slate-50 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Package size={15} className="text-amber-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-800 truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-400">SKU: {item.sku}</p>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-rose-600 shrink-0">
                        {item.stock_quantity} left
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profile dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu((prev) => !prev);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center justify-center">
              {user?.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-slate-800 leading-tight">
                {user?.name || "Account"}
              </p>
              <p className="text-[11px] text-slate-400 leading-tight capitalize">
                {user?.role || "user"}
              </p>
            </div>
            <ChevronDown size={14} className="text-slate-400" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-slate-200 shadow-lg p-2 z-40">
              <div className="px-3 py-2 border-b border-slate-100 mb-1">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {user?.name}
                </p>
                <p className="text-xs text-slate-500 truncate mb-1.5">{user?.email}</p>
                {user && <StatusBadge status={user.role} />}
              </div>

              <Link
                to="/settings"
                onClick={() => setShowProfileMenu(false)}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-50 transition"
              >
                <Settings size={15} />
                Settings
              </Link>
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  void logout();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut size={15} />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

