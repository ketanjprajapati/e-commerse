import { forwardRef, type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ hasError = false, className = "", ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`w-full rounded-lg border px-3.5 py-2 text-sm text-slate-900 bg-white placeholder:text-slate-400 outline-none transition focus:ring-2 ${
          hasError
            ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
            : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
        } disabled:bg-slate-50 disabled:text-slate-500 ${className}`}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";

export default Input;

