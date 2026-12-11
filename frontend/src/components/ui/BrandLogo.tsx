interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
}

export function BrandLogo({ variant = 'dark', size = 'md' }: BrandLogoProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-[#0B1020]';
  const iconSize = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 36 36"
        className={`${iconSize} shrink-0`}
        fill="none"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="#6D5DFB" />
        <path
          d="M10 12.5C10 11.3954 10.8954 10.5 12 10.5H24C25.1046 10.5 26 11.3954 26 12.5V15.5C24.6193 15.5 23.5 16.6193 23.5 18C23.5 19.3807 24.6193 20.5 26 20.5V23.5C26 24.6046 25.1046 25.5 24 25.5H12C10.8954 25.5 10 24.6046 10 23.5V20.5C11.3807 20.5 12.5 19.3807 12.5 18C12.5 16.6193 11.3807 15.5 10 15.5V12.5Z"
          fill="#FFFFFF"
        />
        <circle cx="18" cy="18" r="2.2" fill="#6D5DFB" />
      </svg>
      <span className={`${textSize} font-bold tracking-tight ${textColor}`}>
        Eventora
      </span>
    </span>
  );
}
