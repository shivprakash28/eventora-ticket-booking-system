import React from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../components/ui/BrandLogo';

interface AuthSplitShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footerPrompt: string;
  footerLinkText: string;
  footerLinkTo: string;
}

const AUTH_PHOTO_URL =
  'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1400&q=80';

export function AuthSplitShell({
  title,
  subtitle,
  children,
  footerPrompt,
  footerLinkText,
  footerLinkTo
}: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-[#0B1020] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src={AUTH_PHOTO_URL}
          alt="Audience enjoying a live concert at an indoor venue"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-[#0B1020]/60" />

        <div className="relative z-10">
          <Link to="/" className="inline-block">
            <BrandLogo variant="light" />
          </Link>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="text-xs font-semibold tracking-widest text-[#8B5CF6] uppercase">
            Discover experiences. Book effortlessly.
          </p>
          <h2 className="text-3xl font-bold leading-tight text-white">
            Curated concerts, summits, theatre, and workshops across your city.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Instant seat confirmation backed by concurrency-safe reservations and printable digital passes.
          </p>
        </div>
      </div>

      <main className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link to="/" className="inline-block">
              <BrandLogo variant="dark" />
            </Link>
          </div>

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-7 shadow-xs sm:p-8">
            <h1 className="text-2xl font-bold tracking-tight text-[#111827]">{title}</h1>
            <p className="mt-1.5 text-sm text-[#64748B]">{subtitle}</p>

            <div className="mt-6">{children}</div>

            <p className="mt-6 text-center text-sm text-[#64748B]">
              {footerPrompt}{' '}
              <Link
                to={footerLinkTo}
                className="font-semibold text-[#6D5DFB] hover:text-[#5948E8] hover:underline"
              >
                {footerLinkText}
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
