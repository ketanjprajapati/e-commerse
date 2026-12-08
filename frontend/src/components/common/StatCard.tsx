import type { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  accentColor?: "indigo" | "emerald" | "amber" | "sky" | "rose";
}

const accentBg = {
  indigo: "bg-indigo-50 text-indigo-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  sky: "bg-sky-50 text-sky-600",
  rose: "bg-rose-50 text-rose-600",
};

export default function StatCard({
  title,
  value,
  subtitle,
  icon,
  accentColor = "indigo",
}: StatCardProps) {
  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs hover:shadow-sm transition">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-slate-500">{title}</span>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${accentBg[accentColor]}`}>
          {icon}
        </div>
      </div>
      <div className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
        {value}
      </div>
      {subtitle && <p className="text-xs text-slate-500 mt-1.5">{subtitle}</p>}
    </div>
  );
}

