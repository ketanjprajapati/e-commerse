import { NavLink } from "react-router-dom";
import {
  BarChart3,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface MenuItem {
  name: string;
  path: string;
  icon: typeof LayoutDashboard;
  adminOnly?: boolean;
}

const menuItems: MenuItem[] = [
  { name: "Dashboard", path: "/", icon: LayoutDashboard, adminOnly: true },
  { name: "Customers", path: "/customers", icon: Users },
  { name: "Categories", path: "/categories", icon: FolderTree },
  { name: "Products", path: "/products", icon: Package },
  { name: "Orders", path: "/orders", icon: ShoppingCart },
  { name: "Users", path: "/users", icon: ShieldCheck, adminOnly: true },
  { name: "Reports", path: "/reports", icon: BarChart3, adminOnly: true },
  { name: "Settings", path: "/settings", icon: Settings },
];

export default function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { logout, isAdmin, user } = useAuth();

  const visibleItems = menuItems.filter((item) => !item.adminOnly || isAdmin);

  const navContent = (
    <div className="flex flex-col h-full bg-slate-950 text-white w-64 p-5">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
            <Store size={19} />
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight tracking-tight">ShopAdmin</h1>
            <p className="text-[11px] text-slate-400">E-Commerce Suite</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <X size={18} />
        </button>
      </div>

      <nav className="space-y-1 flex-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-400 hover:bg-slate-800/80 hover:text-white"
                }`
              }
            >
              <Icon size={18} />
              {item.name}
            </NavLink>
          );
        })}
      </nav>

      <div className="pt-4 mt-4 border-t border-slate-800/90">
        {user && (
          <div className="px-3 py-2 mb-2 rounded-xl bg-slate-900/90 border border-slate-800">
            <p className="text-xs font-semibold text-white truncate">{user.name}</p>
            <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
        >
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:block shrink-0 min-h-screen sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
