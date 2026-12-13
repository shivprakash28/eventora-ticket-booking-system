import {
  ArrowLeft,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  ShieldCheck,
  X
} from 'lucide-react';
import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/ui/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleLogout = () => {
    logout();
    showToast('Signed out', 'info');
    navigate('/login');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
      isActive
        ? 'bg-[#6C5CE7] text-white shadow-sm shadow-[#6C5CE7]/30'
        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
    } ${collapsed ? 'lg:justify-center lg:px-2.5' : ''}`;

  const renderNavContent = (isMobile = false) => {
    const isCompact = collapsed && !isMobile;

    return (
      <div className="flex h-full flex-col justify-between p-4">
        <div>
          <div className="mb-7 flex items-center justify-between gap-2 px-1">
            {!isCompact ? (
              <Link
                to="/admin"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2"
              >
                <BrandLogo variant="light" size="sm" />
                <span className="rounded-md bg-[#6C5CE7]/20 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-indigo-300 uppercase">
                  Admin
                </span>
              </Link>
            ) : (
              <Link
                to="/admin"
                title="Eventora Admin"
                className="mx-auto flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#6C5CE7] text-sm font-bold text-white"
              >
                E
              </Link>
            )}

            {isMobile ? (
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close admin sidebar"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCollapsed((c) => !c)}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white lg:inline-flex"
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          {!isCompact && (
            <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Console
            </p>
          )}

          <nav aria-label="Admin navigation" className="space-y-1.5">
            <NavLink
              to="/admin"
              end
              title={isCompact ? 'Overview' : undefined}
              onClick={() => setSidebarOpen(false)}
              className={linkClass}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!isCompact && <span>Overview</span>}
            </NavLink>
            <NavLink
              to="/admin/events"
              end
              title={isCompact ? 'Event Management' : undefined}
              onClick={() => setSidebarOpen(false)}
              className={linkClass}
            >
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!isCompact && <span>Event Management</span>}
            </NavLink>
            <NavLink
              to="/admin/events/new"
              title={isCompact ? 'Create Event' : undefined}
              onClick={() => setSidebarOpen(false)}
              className={linkClass}
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!isCompact && <span>Create Event</span>}
            </NavLink>
          </nav>
        </div>

        <div className="space-y-2 border-t border-slate-800/90 pt-4">
          {!isCompact && (
            <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-800/50 px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#6C5CE7]/25 text-xs font-bold text-indigo-200">
                {user?.name?.charAt(0).toUpperCase() ?? 'A'}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">{user?.name}</p>
                <p className="inline-flex items-center gap-1 text-[11px] text-indigo-300">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Administrator
                </p>
              </div>
            </div>
          )}

          <Link
            to="/"
            title={isCompact ? 'Back to Eventora' : undefined}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white ${
              isCompact ? 'lg:justify-center lg:px-2.5' : ''
            }`}
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Back to Eventora</span>}
          </Link>

          <button
            type="button"
            title={isCompact ? 'Logout' : undefined}
            onClick={handleLogout}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-rose-300 transition-colors hover:bg-rose-500/15 hover:text-rose-200 ${
              isCompact ? 'lg:justify-center lg:px-2.5' : ''
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Logout</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-slate-800 bg-[#0F172A] transition-all duration-200 lg:block ${
          collapsed ? 'w-[76px]' : 'w-60'
        }`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/70 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#0F172A] shadow-2xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-[#E2E8F0] bg-white px-4 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open admin menu"
            className="rounded-lg p-2 text-[#64748B] hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <span className="text-sm font-bold text-[#0F172A]">Eventora Admin</span>
          <Link to="/" className="text-xs font-semibold text-[#6C5CE7]">
            Storefront
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
