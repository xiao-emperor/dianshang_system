import { useState, useEffect, useCallback } from 'react';
import api from '@/lib/api';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuthStore } from '@/store/auth';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard, Package, ShoppingCart, Users, MessageSquare,
  LogOut, Menu, ChevronRight, UserCircle, Settings,
  Search, Bell, Calendar, Shield, Sun, Moon, Monitor, X, Palette, Gavel, ShieldAlert, Trophy
} from 'lucide-react';
import ErrorBoundary from '@/components/ErrorBoundary';
import { usePermissionStore } from '@/store/permission';
import { useThemeStore, themeColors } from '@/store/theme';
import Breadcrumb from '@/components/Breadcrumb';
import GlobalLoading from '@/components/GlobalLoading';

interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  permName: string;
}

interface TabItem {
  path: string;
  label: string;
}

const allNavItems: NavItem[] = [
  { label: '仪表盘', path: '/dashboard', icon: <LayoutDashboard size={20} />, permName: 'dashboard' },
  { label: '商品管理', path: '/products', icon: <Package size={20} />, permName: 'products' },
  { label: '订单管理', path: '/orders', icon: <ShoppingCart size={20} />, permName: 'orders' },
  { label: '用户管理', path: '/users', icon: <Users size={20} />, permName: 'users' },
  { label: '社区', path: '/community', icon: <MessageSquare size={20} />, permName: 'community' },
  { label: '消息通知', path: '/notifications', icon: <Bell size={20} />, permName: 'notifications' },
  { label: '角色管理', path: '/roles', icon: <Shield size={20} />, permName: 'roles' },
  { label: '系统设置', path: '/settings', icon: <Settings size={20} />, permName: 'settings' },
  { label: '版主后台', path: '/moderator', icon: <Gavel size={20} />, permName: 'moderator' },
  { label: '内容审核', path: '/audit', icon: <ShieldAlert size={20} />, permName: 'audit' },
  { label: '社区中心', path: '/gamification', icon: <Trophy size={20} />, permName: 'gamification' },
];

const pathToLabel: Record<string, string> = {
  '/dashboard': '仪表盘', '/products': '商品管理', '/orders': '订单管理',
  '/users': '用户管理', '/community': '社区', '/notifications': '消息通知',
  '/roles': '角色管理', '/settings': '系统设置', '/moderator': '版主后台', '/audit': '内容审核', '/gamification': '社区中心', '/profile': '个人中心',
};

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [tabs, setTabs] = useState<TabItem[]>([{ path: '/dashboard', label: '仪表盘' }]);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { confirm } = useConfirm();
  const { hasMenu, fetchPermissions } = usePermissionStore();
  const { mode, color, setMode, setColor, init: initTheme } = useThemeStore();

  useEffect(() => { initTheme(); }, []);
  useEffect(() => { fetchPermissions(); }, []);

  useEffect(() => {
    const fetchUnread = () => {
      api.get('/notifications/unread-count').then(res => {
        setUnreadCount(res.data.total || 0);
      }).catch(() => {});
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 30000);
    return () => clearInterval(timer);
  }, []);

  // ── Tab cache management ───────────────────────────────────────────
  useEffect(() => {
    const basePath = '/' + location.pathname.split('/').filter(Boolean)[0];
    const label = pathToLabel[basePath] || basePath.replace('/', '');
    if (!label) return;
    setTabs(prev => {
      if (prev.some(t => t.path === basePath)) return prev;
      return [...prev, { path: basePath, label }];
    });
  }, [location.pathname]);

  const closeTab = useCallback((path: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTabs(prev => {
      const next = prev.filter(t => t.path !== path);
      if (next.length === 0) return [{ path: '/dashboard', label: '仪表盘' }];
      if (location.pathname.startsWith(path)) {
        const lastTab = next[next.length - 1];
        navigate(lastTab.path);
      }
      return next;
    });
  }, [location.pathname, navigate]);

  const filteredNav = allNavItems.filter(item => hasMenu(item.permName));

  const handleLogout = async () => {
    const ok = await confirm({
      title: '确认退出',
      description: '确定要退出登录吗？',
      confirmText: '退出',
      variant: 'destructive',
    });
    if (ok) { logout(); navigate('/login'); }
  };

  const roleLabels: Record<string, string> = {
    super_admin: '超级管理员', operations: '运营', finance: '财务',
    customer_service: '客服', warehouse: '仓库管理员',
    admin: '管理员', editor: '编辑员', user: '普通用户',
  };

  const pageTitle = filteredNav.find(i => location.pathname === i.path || (i.path !== '/' && location.pathname.startsWith(i.path)))?.label || '概览';

  const modeIcons = { light: <Sun size={15} />, dark: <Moon size={15} />, system: <Monitor size={15} /> };
  const modeLabels = { light: '浅色', dark: '深色', system: '跟随系统' };

  return (
    <div className="flex h-screen" style={{ backgroundColor: 'var(--page-bg)' }}>
      <GlobalLoading pathname={location.pathname} />

      {/* ── Sidebar ─────────────────────────────────────────── */}
      <aside
        className={cn('shrink-0 transition-all duration-300 hidden lg:block border-r border-gray-100')}
        style={{ width: collapsed ? 72 : 240, backgroundColor: 'var(--sidebar-bg)' }}
      >
        <div className="flex flex-col h-full overflow-hidden">
          <div className="flex items-center h-[72px] px-5">
            <Link to="/" className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm shadow-md shadow-emerald-200 shrink-0">EC</div>
              {!collapsed && (
                <div className="overflow-hidden">
                  <p className="font-bold text-gray-900 text-sm leading-tight">Pixel</p>
                  <p className="font-bold text-gray-900 text-sm leading-tight">Commerce</p>
                </div>
              )}
            </Link>
          </div>

          <nav className="flex-1 px-3 py-2 overflow-y-auto space-y-1">
            {filteredNav.map((item) => {
              const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
              return (
                <Link key={item.path} to={item.path} title={item.label}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 group',
                    isActive ? 'bg-gradient-to-r from-emerald-400 to-teal-500 text-white shadow-md shadow-emerald-200/50'
                      : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900',
                    collapsed && 'justify-center px-0'
                  )}>
                  <span className={cn(isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-600')}>{item.icon}</span>
                  {!collapsed && <span>{item.label}</span>}
                  {!collapsed && isActive && <ChevronRight size={16} className="ml-auto text-white/70" />}
                </Link>
              );
            })}
          </nav>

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

      {/* ── Mobile Sidebar ─────────────────────────────────── */}
      {mobileOpen && <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setMobileOpen(false)} />}
      <div className={cn(
        'fixed inset-y-0 left-0 z-50 w-[240px] shadow-2xl flex flex-col transition-transform duration-300 lg:hidden',
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      )} style={{ backgroundColor: 'var(--sidebar-bg)' }}>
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
        <header className="h-[64px] flex items-center px-6 gap-4 shrink-0 border-b border-gray-100" style={{ backgroundColor: 'var(--topbar-bg)' }}>
          <button onClick={() => setMobileOpen(!mobileOpen)} className="lg:hidden p-2 rounded-xl hover:bg-gray-50 text-gray-500">
            <Menu size={20} />
          </button>
          <button onClick={() => setCollapsed(!collapsed)} className="hidden lg:block p-2 rounded-xl hover:bg-gray-50 text-gray-500 transition-colors">
            <Menu size={20} />
          </button>

          <h1 className="text-lg font-bold text-gray-900 hidden sm:block">{pageTitle}</h1>

          <div className="flex-1 max-w-md mx-auto">
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input type="text" placeholder="搜索..."
                className="w-full h-9 pl-10 pr-4 rounded-xl bg-gray-50 border border-gray-100 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-300 transition-all" />
            </div>
          </div>

          {/* Right icons */}
          <div className="flex items-center gap-1">
            {/* Theme toggle */}
            <div className="relative">
              <button onClick={() => setThemeDropdownOpen(!themeDropdownOpen)} className="p-2 rounded-xl hover:bg-gray-50 text-gray-500 transition-colors" title="主题切换">
                {mode === 'dark' ? <Moon size={17} /> : mode === 'system' ? <Monitor size={17} /> : <Sun size={17} />}
              </button>
              {themeDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setThemeDropdownOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white rounded-2xl border border-gray-100 shadow-xl z-50 p-3 space-y-3">
                    <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider px-1">外观模式</p>
                    <div className="flex gap-1.5">
                      {(['light', 'dark', 'system'] as const).map(m => (
                        <button key={m} onClick={() => setMode(m)}
                          className={cn('flex-1 flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-medium transition-all',
                            mode === m ? 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200' : 'text-gray-500 hover:bg-gray-50'
                          )}>
                          {modeIcons[m]}
                          <span>{modeLabels[m]}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider px-1 pt-1">主题色</p>
                    <div className="flex gap-2 px-1">
                      {(Object.keys(themeColors) as Array<keyof typeof themeColors>).map(c => (
                        <button key={c} onClick={() => setColor(c)} title={themeColors[c].label}
                          className={cn('w-7 h-7 rounded-full transition-all',
                            color === c ? 'ring-2 ring-offset-2 ring-gray-300 scale-110' : 'hover:scale-105'
                          )}
                          style={{ background: themeColors[c].primary }} />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
            <button className="p-2 rounded-xl hover:bg-gray-50 text-gray-500 transition-colors"><Calendar size={17} /></button>
            <button onClick={() => navigate('/notifications')} className="p-2 rounded-xl hover:bg-gray-50 text-gray-500 transition-colors relative">
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] flex items-center justify-center bg-red-500 text-white text-[9px] font-bold rounded-full px-1">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
          </div>

          {/* User dropdown */}
          <div className="relative">
            <button onClick={() => setUserMenuOpen(!userMenuOpen)}
              className="flex items-center gap-2.5 pl-3 pr-2 py-1.5 rounded-xl hover:bg-gray-50 transition-colors border border-transparent hover:border-gray-100">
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
                  <Link to="/settings" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-50 transition-colors">
                    <Settings size={16} /> 系统设置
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

        {/* ── Tab Bar ──────────────────────────────────────── */}
        <div className="h-[38px] flex items-center px-4 gap-0.5 border-b border-gray-100 overflow-x-auto scrollbar-hide shrink-0" style={{ backgroundColor: 'var(--topbar-bg)' }}>
          {tabs.map(tab => {
            const isActive = location.pathname.startsWith(tab.path);
            return (
              <div key={tab.path} onClick={() => navigate(tab.path)}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all shrink-0 group',
                  isActive ? 'bg-emerald-50 text-emerald-700' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
                )}>
                <span>{tab.label}</span>
                {tabs.length > 1 && (
                  <button onClick={(e) => closeTab(tab.path, e)}
                    className={cn('rounded p-0.5 transition-colors',
                      isActive ? 'hover:bg-emerald-100 text-emerald-500' : 'opacity-0 group-hover:opacity-100 hover:bg-gray-100 text-gray-400'
                    )}>
                    <X size={11} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* ── Breadcrumb + Content ─────────────────────────── */}
        <main className="flex-1 overflow-auto p-6">
          <div className="mb-4">
            <Breadcrumb />
          </div>
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
