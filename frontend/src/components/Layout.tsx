import { useState } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Package, ShoppingCart, Users, MessageSquare,
  LogOut, Menu, ChevronRight, UserCircle, Settings,
  Search, Bell, Calendar
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import ErrorBoundary from '@/components/ErrorBoundary';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  roles?: string[];
}

const navItems: NavItem[] = [
  { label: '仪表盘', path: '/dashboard', icon: <LayoutDashboard size={20} />, roles: ['admin'] },
  { label: '商品管理', path: '/products', icon: <Package size={20} />, roles: ['admin', 'editor'] },
  { label: '订单管理', path: '/orders', icon: <ShoppingCart size={20} />, roles: ['admin'] },
  { label: '用户管理', path: '/users', icon: <Users size={20} />, roles: ['admin'] },
  { label: '社区', path: '/community', icon: <MessageSquare size={20} /> },
];

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { confirm } = useConfirm();

  const filteredNav = navItems.filter(item => {
    if (!item.roles) return true;
    return user && item.roles.includes(user.role);
  });

  const handleLogout = async () => {
    const ok = await confirm({
      title: '确认退出',
      description: '确定要退出登录吗？',
      confirmText: '退出',
      variant: 'destructive',
    });
    if (ok) { logout(); navigate('/login'); }
  };

  const roleLabels: Record<string, string> = { admin: '管理员', editor: '编辑员', user: '普通用户' };

  // Page title from current route
  const pageTitle = filteredNav.find(i => location.pathname === i.path || (i.path !== '/' && location.pathname.startsWith(i.path)))?.label || '概览';

  return (
    <div className="flex h-screen bg-[#f8f9fc]">
      {/* ── Sidebar ─────────────────────────────────────────── */}
      <aside
        className={cn(
          'shrink-0 bg-white transition-all duration-300 hidden lg:block border-r border-gray-100',
        )}
        style={{ width: collapsed ? 72 : 240 }}
      >
        <div className="flex flex-col h-full overflow-hidden">
          {/* Logo */}
          <div className="flex items-center h-[72px] px-5">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm shadow-md shadow-emerald-200 shrink-0">
                EC
              </div>
              {!collapsed && (
                <div className="overflow-hidden">
                  <p className="font-bold text-gray-900 text-sm leading-tight">Pixel</p>
                  <p className="font-bold text-gray-900 text-sm leading-tight">Commerce</p>
                </div>
              )}
            </Link>
          </div>

          {/* Nav */}
          <nav className="flex-1 px-3 py-2 overflow-y-auto space-y-1">
            {filteredNav.map((item) => {
              const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={item.label}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 group',
                    isActive
                      ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-md shadow-emerald-200/50'
                      : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900',
                    collapsed && 'justify-center px-0'
                  )}
                >
                  <span className={cn(isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-600')}>
                    {item.icon}
                  </span>
                  {!collapsed && <span>{item.label}</span>}
                  {!collapsed && isActive && <ChevronRight size={16} className="ml-auto text-white/70" />}
                </Link>
              );
            })}
          </nav>

          {/* Bottom User */}
          <div className={cn('p-3 border-t border-gray-100', collapsed && 'flex justify-center')}>
            {collapsed ? (
              <button onClick={handleLogout} title="退出登录" className="p-2 rounded-xl text-gray-400 hover:bg-gray-50 hover:text-red-500 transition-colors">
                <LogOut size={18} />
              </button>
            ) : (
              <div className="flex items-center gap-3 px-2">
                <Link to="/profile" className="flex items-center gap-3 flex-1 min-w-0 group">
                  {user?.avatar ? (
                    <img src={user.avatar} alt="" className="w-9 h-9 rounded-xl object-cover border border-gray-100 shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-sm shrink-0">
                      {user?.nickname?.charAt(0) || 'U'}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate group-hover:text-emerald-600 transition-colors">{user?.nickname || user?.username}</p>
                    <p className="text-[11px] text-gray-400">{roleLabels[user?.role || ''] || user?.role}</p>
                  </div>
                </Link>
                <button onClick={handleLogout} title="退出登录" className="p-1.5 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors shrink-0">
                  <LogOut size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ── Mobile Sidebar (fixed overlay) ─────────────────── */}
      {mobileOpen && <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <div className={cn(
        'fixed inset-y-0 left-0 z-50 w-[240px] bg-white shadow-2xl flex flex-col transition-transform duration-300 lg:hidden',
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        <div className="flex items-center h-[72px] px-5">
          <Link to="/" className="flex items-center gap-3" onClick={() => setMobileOpen(false)}>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm shadow-md">EC</div>
            <div>
              <p className="font-bold text-gray-900 text-sm leading-tight">Pixel</p>
              <p className="font-bold text-gray-900 text-sm leading-tight">Commerce</p>
            </div>
          </Link>
        </div>
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {filteredNav.map(item => {
            const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
            return (
              <Link key={item.path} to={item.path} onClick={() => setMobileOpen(false)}
                className={cn('flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all',
                  isActive ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-md shadow-emerald-200/50' : 'text-gray-500 hover:bg-gray-50'
                )}>
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* ── Main Area ───────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-[72px] bg-white flex items-center px-6 gap-4 shrink-0 border-b border-gray-100">
          {/* Mobile hamburger */}
          <button onClick={() => setMobileOpen(!mobileOpen)} className="lg:hidden p-2 rounded-xl hover:bg-gray-50 text-gray-500">
            <Menu size={20} />
          </button>
          {/* Desktop collapse toggle */}
          <button onClick={() => setCollapsed(!collapsed)} className="hidden lg:block p-2 rounded-xl hover:bg-gray-50 text-gray-500 transition-colors">
            <Menu size={20} />
          </button>

          {/* Page Title */}
          <h1 className="text-xl font-bold text-gray-900 hidden sm:block">{pageTitle}</h1>

          {/* Search */}
          <div className="flex-1 max-w-md mx-auto">
            <div className="relative">
              <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="搜索..."
                className="w-full h-10 pl-10 pr-4 rounded-xl bg-gray-50 border border-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-300 transition-all"
              />
            </div>
          </div>

          {/* Right icons */}
          <div className="flex items-center gap-1">
            <button className="p-2.5 rounded-xl hover:bg-gray-50 text-gray-500 transition-colors relative">
              <Calendar size={18} />
            </button>
            <button className="p-2.5 rounded-xl hover:bg-gray-50 text-gray-500 transition-colors relative">
              <Bell size={18} />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
            </button>
          </div>

          {/* User dropdown */}
          <div className="relative">
            <button
              onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2.5 pl-3 pr-2 py-1.5 rounded-xl hover:bg-gray-50 transition-colors border border-transparent hover:border-gray-100"
            >
              {user?.avatar ? (
                <img src={user.avatar} alt="" className="w-8 h-8 rounded-xl object-cover border border-gray-100" />
              ) : (
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-semibold text-xs">
                  {user?.nickname?.charAt(0) || 'U'}
                </div>
              )}
              <span className="text-sm font-medium text-gray-700 hidden md:block">{user?.nickname || user?.username}</span>
            </button>
            {userMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-2 w-52 bg-white rounded-2xl border border-gray-100 shadow-xl shadow-gray-200/50 z-50 py-2 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-gray-50">
                    <p className="text-sm font-semibold text-gray-900">{user?.nickname || user?.username}</p>
                    <p className="text-xs text-gray-400">{user?.email || roleLabels[user?.role || '']}</p>
                  </div>
                  <Link to="/profile" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
                    <UserCircle size={16} /> 个人中心
                  </Link>
                  <Link to="/profile" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
                    <Settings size={16} /> 账号设置
                  </Link>
                  <div className="border-t border-gray-50 my-1" />
                  <button onClick={() => { setUserMenuOpen(false); handleLogout(); }} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors w-full">
                    <LogOut size={16} /> 退出登录
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-auto p-6">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
