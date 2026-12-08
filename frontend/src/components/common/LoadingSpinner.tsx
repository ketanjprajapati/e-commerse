import { Loader2 } from "lucide-react";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  label?: string;
}

const sizeMap = {
  sm: 16,
  md: 24,
  lg: 36,
};

export default function LoadingSpinner({ size = "md", label }: LoadingSpinnerProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 text-slate-500 py-4">
      <Loader2 size={sizeMap[size]} className="animate-spin text-indigo-600" />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  );
}

