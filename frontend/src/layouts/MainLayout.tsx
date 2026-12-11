import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Ticket,
  User as UserIcon,
  X
} from 'lucide-react';
import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Button } from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EVENT_CATEGORIES } from '../types/api';

export function MainLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setProfileOpen(false);
    setMobileMenuOpen(false);
    showToast('Signed out successfully', 'info');
    navigate('/login');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-[#6D5DFB]' : 'text-[#64748B] hover:text-[#111827]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#111827]">
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link to="/" aria-label="Eventora Home">
              <BrandLogo variant="dark" />
            </Link>

            <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
              <NavLink to="/" end className={navLinkClass}>
                Discover
              </NavLink>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCategoriesOpen((prev) => !prev)}
                  aria-expanded={categoriesOpen}
                  className="inline-flex items-center gap-1 text-sm font-medium text-[#64748B] transition-colors hover:text-[#111827]"
                >
                  Categories
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </button>
                {categoriesOpen && (
                  <div
                    onMouseLeave={() => setCategoriesOpen(false)}
                    className="absolute top-full left-0 mt-2 w-48 rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-lg"
                  >
                    {EVENT_CATEGORIES.map((category) => (
                      <Link
                        key={category}
                        to={`/?category=${encodeURIComponent(category)}#discover`}
                        onClick={() => setCategoriesOpen(false)}
                        className="block rounded-lg px-3 py-2 text-sm text-[#111827] hover:bg-slate-50 hover:text-[#6D5DFB]"
                      >
                        {category}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {isAuthenticated && (
                <NavLink to="/bookings" className={navLinkClass}>
                  My Bookings
                </NavLink>
              )}

              {isAdmin && (
                <NavLink to="/admin" className={navLinkClass}>
                  Admin Dashboard
                </NavLink>
              )}
            </nav>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated && user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((prev) => !prev)}
                  aria-expanded={profileOpen}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E2E8F0] bg-white py-1.5 pr-3 pl-2 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#6D5DFB]/12 text-xs font-bold text-[#6D5DFB]">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-36 truncate">{user.name}</span>
                  <ChevronDown className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                </button>

                {profileOpen && (
                  <div
                    onMouseLeave={() => setProfileOpen(false)}
                    className="absolute right-0 mt-2 w-60 rounded-xl border border-[#E2E8F0] bg-white p-2 shadow-lg"
                  >
                    <div className="border-b border-[#E2E8F0] px-3 py-2">
                      <p className="truncate text-sm font-semibold text-[#111827]">{user.name}</p>
                      <p className="truncate text-xs text-[#64748B]">{user.email}</p>
                    </div>
                    <div className="mt-1 space-y-0.5">
                      <Link
                        to="/bookings"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#111827] hover:bg-slate-50"
                      >
                        <Ticket className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                        My Bookings
                      </Link>
                      {isAdmin && (
                        <Link
                          to="/admin"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#111827] hover:bg-slate-50"
                        >
                          <LayoutDashboard className="h-4 w-4 text-[#6D5DFB]" aria-hidden="true" />
                          Admin Dashboard
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#DC2626] hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Log in
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Register</Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="rounded-lg p-2 text-[#64748B] hover:bg-slate-100 hover:text-[#111827] md:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 md:hidden">
            <nav aria-label="Mobile navigation" className="space-y-1">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="block rounded-lg px-3 py-2 text-sm font-medium text-[#111827] hover:bg-slate-50"
              >
                Discover
              </Link>
              {isAuthenticated && (
                <Link
                  to="/bookings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-[#111827] hover:bg-slate-50"
                >
                  My Bookings
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm font-medium text-[#6D5DFB] hover:bg-slate-50"
                >
                  Admin Dashboard
                </Link>
              )}

              <div className="pt-2">
                <p className="px-3 text-xs font-semibold tracking-wider text-[#64748B] uppercase">
                  Categories
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5 px-3">
                  {EVENT_CATEGORIES.map((category) => (
                    <Link
                      key={category}
                      to={`/?category=${encodeURIComponent(category)}#discover`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="rounded-full border border-[#E2E8F0] px-2.5 py-1 text-xs font-medium text-[#111827] hover:border-[#6D5DFB]"
                    >
                      {category}
                    </Link>
                  ))}
                </div>
              </div>
            </nav>

            <div className="mt-4 border-t border-[#E2E8F0] pt-4">
              {isAuthenticated && user ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#6D5DFB]/12 text-xs font-bold text-[#6D5DFB]">
                      <UserIcon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#111827]">{user.name}</p>
                      <p className="truncate text-xs text-[#64748B]">{user.email}</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleLogout}>
                    Sign out
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="outline" className="w-full">
                      Log in
                    </Button>
                  </Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)}>
                    <Button className="w-full">Register</Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-[#E2E8F0] bg-[#0B1020] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
            <div className="max-w-sm space-y-3">
              <BrandLogo variant="light" />
              <p className="text-sm leading-relaxed text-slate-400">
                Discover experiences. Book effortlessly. Concurrency-safe event discovery and ticket reservation built with PostgreSQL, Express, and React.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 text-sm">
              <div className="space-y-2.5">
                <p className="font-semibold text-white">Explore</p>
                <ul className="space-y-2 text-slate-400">
                  <li>
                    <Link to="/" className="hover:text-white">
                      Upcoming Events
                    </Link>
                  </li>
                  <li>
                    <Link to="/bookings" className="hover:text-white">
                      My Bookings
                    </Link>
                  </li>
                </ul>
              </div>
              <div className="space-y-2.5">
                <p className="font-semibold text-white">Account</p>
                <ul className="space-y-2 text-slate-400">
                  {isAuthenticated ? (
                    <>
                      {isAdmin && (
                        <li>
                          <Link to="/admin" className="hover:text-white">
                            Admin Dashboard
                          </Link>
                        </li>
                      )}
                      <li>
                        <button type="button" onClick={handleLogout} className="hover:text-white">
                          Sign out
                        </button>
                      </li>
                    </>
                  ) : (
                    <>
                      <li>
                        <Link to="/login" className="hover:text-white">
                          Log in
                        </Link>
                      </li>
                      <li>
                        <Link to="/register" className="hover:text-white">
                          Register
                        </Link>
                      </li>
                    </>
                  )}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-800 pt-6 text-xs text-slate-500">
            &copy; {new Date().getFullYear()} Eventora. Built for the Incubyte Software Craftsperson assessment.
          </div>
        </div>
      </footer>
    </div>
  );
}
