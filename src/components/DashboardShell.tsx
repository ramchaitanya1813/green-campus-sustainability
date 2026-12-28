import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LogOut,
  Menu,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './ui/Primitives';

export interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface DashboardShellProps {
  roleLabel: string;
  navItems: NavItem[];
  pageTitle: string;
  headerSearch?: React.ReactNode;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export const DashboardShell: React.FC<DashboardShellProps> = ({
  roleLabel,
  navItems,
  pageTitle,
  headerSearch,
  headerAction,
  children,
}) => {
  const { profile, user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex flex-col h-full">
      <div className="px-5 h-16 flex items-center justify-between border-b border-[#E3EAE4] shrink-0">
        <Link to="/" onClick={onNavigate} className="focus:outline-none">
          <BrandMark className="text-xl" />
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#526059] hover:bg-[#EEF4EF] lg:hidden cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="px-5 pt-5 pb-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#526059]">
          {roleLabel === 'Admin Console' ? (
            <ShieldCheck className="w-3.5 h-3.5 text-[#14532D]" />
          ) : roleLabel !== 'Student Workspace' ? (
            <Wrench className="w-3.5 h-3.5 text-[#14532D]" />
          ) : null}
          <span>{roleLabel}</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to ||
            (item.to !== '/student' &&
              item.to !== '/admin' &&
              item.to !== '/worker' &&
              location.pathname.startsWith(`${item.to}/`));
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={onNavigate}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#EEF4EF] text-[#14532D]'
                  : 'text-[#526059] hover:text-[#17231C] hover:bg-[#F3F6F3]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#14532D]' : 'text-[#718078]'}`} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#E3EAE4] p-4 space-y-3 shrink-0">
        <div className="px-2">
          <div className="text-sm font-semibold text-[#17231C] truncate">
            {profile?.name || user?.displayName || 'Campus Member'}
          </div>
          <div className="text-xs text-[#526059] truncate">
            {profile?.email || user?.email || ''}
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-[#526059] hover:text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAF7] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#E3EAE4] z-20">
        {renderSidebarContent()}
      </aside>

      {/* Mobile sidebar drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-[#17231C]/40 lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-white border-r border-[#E3EAE4] z-50 lg:hidden"
            >
              {renderSidebarContent(() => setMobileOpen(false))}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main viewport */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 h-16 bg-[#F8FAF7]/90 backdrop-blur-md border-b border-[#E3EAE4] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="w-10 h-10 rounded-lg border border-[#E3EAE4] bg-white flex items-center justify-center text-[#17231C] lg:hidden shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-[#526059] truncate">{roleLabel}</div>
              <h1 className="text-base sm:text-lg font-semibold text-[#17231C] truncate">
                {pageTitle}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {headerSearch}
            {headerAction}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto space-y-6">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
};
