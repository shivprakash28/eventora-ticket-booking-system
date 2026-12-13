import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthSplitShell } from '../features/auth/AuthSplitShell';
import { ApiClientError } from '../services/apiClient';

const adminLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

type AdminLoginFormValues = z.infer<typeof adminLoginSchema>;

export function AdminLoginPage() {
  const { login, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<AdminLoginFormValues>({
    resolver: zodResolver(adminLoginSchema)
  });

  const onSubmit = async (values: AdminLoginFormValues) => {
    setServerError(null);
    try {
      const authenticatedUser = await login(values);
      if (authenticatedUser.role !== 'ADMIN') {
        logout();
        setServerError(
          'Access denied. Administrator privileges are required to sign in to the Admin Console.'
        );
        return;
      }

      showToast(`Signed in as Administrator (${authenticatedUser.name})`, 'success');
      navigate('/admin', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to sign in right now. Please try again.');
      }
    }
  };

  return (
    <AuthSplitShell
      title="Admin Login"
      subtitle="Sign in to manage events and monitor bookings"
      badge={
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#6C5CE7]/25 bg-[#6C5CE7]/10 px-3 py-1 text-xs font-semibold text-[#6C5CE7]">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Administrator Access
        </span>
      }
      footer={
        <div className="border-t border-slate-200 pt-5 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#64748B] transition-colors hover:text-[#111827]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to User Login
          </Link>
        </div>
      }
    >
      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/10 px-3.5 py-2.5 text-sm font-medium text-[#DC2626]"
        >
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Input
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="admin@eventora.local"
          leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter administrator password"
          leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
          error={errors.password?.message}
          rightAdornment={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="rounded-md p-1 text-[#64748B] transition-colors hover:text-[#111827]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          }
          {...register('password')}
        />

        <Button
          type="submit"
          size="lg"
          isLoading={isSubmitting}
          className="w-full bg-[#0F172A] text-white hover:bg-slate-800"
        >
          <ShieldCheck className="h-4 w-4 text-indigo-300" aria-hidden="true" />
          Sign in as Admin
        </Button>
      </form>
    </AuthSplitShell>
  );
}
