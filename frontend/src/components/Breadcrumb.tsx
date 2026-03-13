import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const routeNames: Record<string, string> = {
  dashboard: '仪表盘',
  products: '商品管理',
  orders: '订单管理',
  users: '用户管理',
  community: '社区',
  create: '发布',
  profile: '个人中心',
  notifications: '消息通知',
  roles: '角色管理',
  settings: '系统设置',
  moderator: '版主后台',
  audit: '内容审核',
  gamification: '社区中心',
};

export default function Breadcrumb() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  return (
    <nav className="flex items-center gap-1.5 text-xs mb-0">
      <Link to="/dashboard" className="text-gray-400 hover:text-gray-600 transition-colors">
        <Home size={13} />
      </Link>
      {segments.map((seg, i) => {
        const path = '/' + segments.slice(0, i + 1).join('/');
        const isLast = i === segments.length - 1;
        const label = routeNames[seg] || (seg.match(/^\d+$/) ? `详情 #${seg}` : seg);
        return (
          <span key={path} className="flex items-center gap-1.5">
            <ChevronRight size={11} className="text-gray-300" />
            {isLast ? (
              <span className="text-gray-600 font-medium">{label}</span>
            ) : (
              <Link to={path} className="text-gray-400 hover:text-gray-600 transition-colors">{label}</Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
