import {
  ExternalLink,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  ShoppingCart,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BRAND_LOGO_SRC } from '../data/product';
import { useAdminAuth } from './AdminAuthContext';

const NAV_ITEMS = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart, end: false },
  { to: '/admin/products', label: 'Products', icon: Package, end: false },
  { to: '/admin/storefront', label: 'Storefront', icon: LayoutTemplate, end: false },
  { to: '/admin/reviews', label: 'Reviews', icon: MessageSquare, end: false },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { isLoading, isAuthorized, adminEmail, signOut } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthorized) {
      navigate('/admin/login', { replace: true });
    }
  }, [isLoading, isAuthorized, navigate]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm text-[#64748B]">
        Verifying admin session &amp; passcode...
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  const currentNav =
    NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || NAV_ITEMS[0];

  const handleLogout = async () => {
    await signOut();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#07234B] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-white border-r border-[#E5E7EB]">
        <div className="h-16 px-5 border-b border-[#E5E7EB] flex items-center justify-between">
          <Link to="/admin" className="flex items-center gap-2">
            <img
              src={BRAND_LOGO_SRC}
              alt="EaseFinds.pk Admin"
              referrerPolicy="no-referrer"
              className="h-10 w-auto object-contain"
            />
          </Link>
        </div>

        <nav aria-label="Admin Navigation" className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#07234B] text-white'
                      : 'text-[#475569] hover:bg-[#F5F6F8] hover:text-[#07234B]'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E5E7EB] space-y-3">
          <div className="text-xs text-[#64748B] truncate" title={adminEmail || ''}>
            Signed in as{' '}
            <span className="font-medium text-[#07234B] block truncate">
              {adminEmail}
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-9 px-3 rounded-md border border-[#E5E7EB] text-xs font-medium text-[#475569] hover:text-[#07234B] hover:bg-[#F5F6F8] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#07234B]/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-60 bg-white h-full flex flex-col border-r border-[#E5E7EB]">
            <div className="h-16 px-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <img
                src={BRAND_LOGO_SRC}
                alt="EaseFinds.pk"
                className="h-9 w-auto object-contain"
              />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="w-9 h-9 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#07234B]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium ${
                        isActive
                          ? 'bg-[#07234B] text-white'
                          : 'text-[#475569] hover:bg-[#F5F6F8]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[#E5E7EB] space-y-2.5">
              <div className="text-xs text-[#64748B] truncate">{adminEmail}</div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full h-10 rounded-md border border-[#E5E7EB] text-xs font-medium text-[#07234B] inline-flex items-center justify-center gap-2"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E5E7EB] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden w-9 h-9 rounded-md flex items-center justify-center text-[#07234B] hover:bg-[#F5F6F8] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#64748B] truncate">
              <span>Admin</span>
              <span className="mx-2 text-[#CBD5E1]">/</span>
              <span className="font-semibold text-[#07234B]">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#E5E7EB] text-xs font-medium text-[#07234B] hover:bg-[#F5F6F8] transition-colors whitespace-nowrap"
            >
              <span>View Storefront</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#008B8B]" aria-hidden="true" />
            </a>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
