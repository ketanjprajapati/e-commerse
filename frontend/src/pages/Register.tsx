import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Store } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { z } from "zod";
import { registerUser } from "../api/auth.api";
import { getApiErrorMessage } from "../api/axios";
import Button from "../components/common/Button";
import FormInput from "../components/common/FormInput";
import { useToast } from "../context/toast-context";
import { useAuth } from "../hooks/useAuth";

const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters").max(150),
    email: z.string().email("Please enter a valid email address"),
    password: z.string().min(8, "Password must be at least 8 characters").max(128),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function Register() {
  const navigate = useNavigate();
  const { isAuthenticated, isAdmin } = useAuth();
  const toast = useToast();
  const [apiError, setApiError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  if (isAuthenticated) {
    return <Navigate to={isAdmin ? "/" : "/orders"} replace />;
  }

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      setApiError("");
      await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      toast.success("Account created", "You can now sign in with your credentials.");
      navigate("/login");
    } catch (err) {
      setApiError(getApiErrorMessage(err, "Registration failed"));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="bg-white w-full max-w-md p-8 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Store size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">ShopAdmin</h1>
            <p className="text-xs text-slate-500">E-Commerce Management System</p>
          </div>
        </div>

        <h2 className="text-2xl font-bold text-slate-900">Create an account</h2>
        <p className="text-sm text-slate-500 mt-1 mb-6">
          Register as a standard user to manage your customers and orders.
        </p>

        {apiError && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-lg mb-5 text-sm">
            {apiError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <FormInput
            label="Full Name"
            placeholder="Alex Morgan"
            required
            error={errors.name?.message}
            {...register("name")}
          />

          <FormInput
            label="Email Address"
            type="email"
            placeholder="alex@example.com"
            required
            error={errors.email?.message}
            {...register("email")}
          />

          <FormInput
            label="Password"
            type="password"
            placeholder="Minimum 8 characters"
            required
            error={errors.password?.message}
            {...register("password")}
          />

          <FormInput
            label="Confirm Password"
            type="password"
            placeholder="Re-enter password"
            required
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />

          <Button type="submit" loading={isSubmitting} className="w-full py-2.5">
            {isSubmitting ? "Creating account..." : "Create Account"}
          </Button>
        </form>

        <p className="text-center text-sm text-slate-500 mt-6">
          Already have an account?{" "}
          <Link to="/login" className="text-indigo-600 font-medium hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
