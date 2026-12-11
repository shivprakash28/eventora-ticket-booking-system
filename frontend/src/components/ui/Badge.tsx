import React from 'react';

type BadgeTone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral';

interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  primary: 'bg-[#6D5DFB]/10 text-[#5948E8] border-[#6D5DFB]/20',
  success: 'bg-[#16A34A]/10 text-[#15803D] border-[#16A34A]/20',
  warning: 'bg-[#D97706]/10 text-[#B45309] border-[#D97706]/20',
  danger: 'bg-[#DC2626]/10 text-[#B91C1C] border-[#DC2626]/20',
  neutral: 'bg-slate-100 text-[#64748B] border-slate-200'
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
