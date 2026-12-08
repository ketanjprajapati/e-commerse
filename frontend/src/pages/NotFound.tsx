import { FileQuestion } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export default function NotFound() {
  const { isAuthenticated, isAdmin } = useAuth();
  const target = isAuthenticated ? (isAdmin ? "/" : "/orders") : "/login";

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-10 max-w-md w-full text-center shadow-sm">
        <div className="w-12 h-12 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-4">
          <FileQuestion size={24} />
        </div>
        <h1 className="text-3xl font-bold text-slate-900">404</h1>
        <p className="text-base font-medium text-slate-700 mt-1">Page not found</p>
        <p className="text-sm text-slate-500 mt-2">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          to={target}
          className="inline-flex items-center justify-center mt-6 px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition"
        >
          Return to Workspace
        </Link>
      </div>
    </div>
  );
}

