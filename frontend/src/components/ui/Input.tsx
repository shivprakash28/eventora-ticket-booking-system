import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightAdornment?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, rightAdornment, id, className = '', ...props }, ref) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;

    return (
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="block text-sm font-medium text-[#111827]">
          {label}
        </label>
        <div className="relative">
          {leftIcon && (
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#64748B]">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className={`block w-full rounded-[11px] border bg-white py-2.5 text-sm text-[#111827] placeholder:text-[#64748B]/70 transition-all focus:border-[#6C5CE7] focus:ring-3 focus:ring-[#6C5CE7]/15 focus:outline-none ${
              error ? 'border-[#DC2626]' : 'border-[#E2E8F0] hover:border-slate-300'
            } ${leftIcon ? 'pl-10' : 'px-3.5'} ${rightAdornment ? 'pr-10' : 'pr-3.5'} ${className}`}
            {...props}
          />
          {rightAdornment && (
            <div className="absolute inset-y-0 right-0 flex items-center pr-2.5">
              {rightAdornment}
            </div>
          )}
        </div>
        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-[#DC2626]">
            {error}
          </p>
        ) : hint ? (
          <p className="text-xs text-[#64748B]">{hint}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
