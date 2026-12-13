import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthSplitShell } from '../features/auth/AuthSplitShell';
import { ApiClientError } from '../services/apiClient';

const loginFormSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export function LoginPage() {
  const { login, sessionExpired, clearSessionExpired } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const redirectTo = (location.state as { from?: string } | null)?.from || '/';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema)
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    clearSessionExpired();
    try {
      const loggedInUser = await login(values);
      showToast(`Welcome back, ${loggedInUser.name}`, 'success');
      navigate(redirectTo, { replace: true });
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
      title="Welcome back"
      subtitle="Sign in to browse upcoming events and manage your bookings."
      footer={
        <div className="space-y-4">
          <p className="text-center text-sm text-[#64748B]">
            New to Eventora?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#6C5CE7] transition-colors hover:text-[#5A4AD1] hover:underline"
            >
              Create an account
            </Link>
          </p>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 shrink-0 text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
              OR
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <div className="space-y-1.5 text-center">
            <Link
              to="/admin/login"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-[11px] border border-slate-200 bg-white px-4 text-sm font-semibold text-[#111827] transition-all hover:border-[#6C5CE7]/50 hover:bg-[#6C5CE7]/5 hover:text-[#6C5CE7]"
            >
              <ShieldCheck className="h-4 w-4 text-[#6C5CE7]" aria-hidden="true" />
              Admin Login
            </Link>
            <p className="text-xs text-[#64748B]">For authorized administrators only.</p>
          </div>
        </div>
      }
    >
      {sessionExpired && (
        <div
          role="status"
          className="mb-4 rounded-xl border border-[#D97706]/30 bg-[#D97706]/10 px-3.5 py-2.5 text-xs font-medium text-[#B45309]"
        >
          Your session has expired. Please sign in again to continue.
        </div>
      )}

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
          placeholder="you@example.com"
          leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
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
          className="w-full bg-[#6C5CE7] hover:bg-[#5A4AD1]"
        >
          Sign in
        </Button>
      </form>
    </AuthSplitShell>
  );
}
