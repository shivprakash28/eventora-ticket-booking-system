import { Loader2 } from 'lucide-react';
import React from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#6D5DFB] text-white hover:bg-[#5948E8] shadow-xs disabled:bg-[#6D5DFB]/50',
  secondary:
    'bg-[#0B1020] text-white hover:bg-slate-800 shadow-xs disabled:bg-slate-400',
  outline:
    'border border-[#E2E8F0] bg-white text-[#111827] hover:bg-slate-50 disabled:text-slate-400',
  danger:
    'bg-[#DC2626] text-white hover:bg-red-700 shadow-xs disabled:bg-red-300',
  ghost:
    'bg-transparent text-[#64748B] hover:bg-slate-100 hover:text-[#111827] disabled:text-slate-300'
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-xs rounded-[10px]',
  md: 'h-10 px-4 text-sm rounded-[11px]',
  lg: 'h-11 px-5 text-sm rounded-[12px]'
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      disabled={disabled || isLoading}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 font-semibold transition-colors disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
